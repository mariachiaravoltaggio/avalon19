using System.Globalization;
using Microsoft.EntityFrameworkCore;
using Timesheet.Api.Contracts;
using Timesheet.Domain;
using Timesheet.Infrastructure;

namespace Timesheet.Api.Services;

/// <summary>Esito di una scrittura.</summary>
public abstract record WriteResult
{
    public sealed record Ok(object? Body) : WriteResult;
    public sealed record Forbidden(string Message) : WriteResult;
    public sealed record Invalid(IDictionary<string, string[]> Errors) : WriteResult;
    public sealed record Conflict(ConflictDto Body) : WriteResult;
}

public class TimesheetService(TimesheetDbContext db, TimeProvider clock)
{
    // ------------------------------------------------------------------ letture

    public async Task<IReadOnlyList<ContractDto>> ContractsAsync(UserScope scope, CancellationToken ct)
    {
        // contratti con almeno una coppia contratto+progetto visibile
        var visible = scope.Items.Select(i => i.ContractId).ToHashSet();
        var contracts = await db.Contracts.AsNoTracking().OrderBy(c => c.Name).ToListAsync(ct);
        return contracts.Where(c => visible.Contains(c.Id)).Select(c => new ContractDto(c.Id, c.Name)).ToList();
    }

    public async Task<IReadOnlyList<ProjectDto>> ProjectsAsync(UserScope scope, CancellationToken ct)
    {
        var projects = await db.Projects.AsNoTracking().ToListAsync(ct);
        var contractsOf = scope.Items.ToLookup(i => i.ProjectId, i => i.ContractId);
        return projects
            .Where(p => scope.Projects.Contains(p.Id))
            .OrderBy(p => NaturalKey(p.Id))
            .Select(p => new ProjectDto(p.Id, p.Code, p.Name, contractsOf[p.Id].Order().ToList(), p.Color))
            .ToList();
    }

    public async Task<IReadOnlyList<EmployeeDto>> EmployeesAsync(UserScope scope, CancellationToken ct)
    {
        var employees = await db.Employees.AsNoTracking().OrderBy(e => e.Id).ToListAsync(ct);
        var visibleContracts = scope.Items.Select(i => i.ContractId).ToHashSet();
        return employees
            .Where(e => scope.Employees.Contains(e.Id))
            .Select(e => new EmployeeDto(e.Id, e.FirstName, e.LastName, e.Role, scope.ContractsOf[e.Id].Where(visibleContracts.Contains).Order().ToList()))
            .ToList();
    }

    /// <summary>Mese "yyyy-MM": solo persone visibili; intervalli dei progetti senza claim restituiti come restricted.</summary>
    public async Task<MonthTimesheetDto> MonthAsync(UserScope scope, int year, int month, CancellationToken ct)
    {
        var from = new DateOnly(year, month, 1);
        var to = from.AddMonths(1);
        var visible = scope.Employees.ToList();
        var days = await db.WorkDays.AsNoTracking().Include(d => d.Intervals)
            .Where(d => d.Date >= from && d.Date < to && visible.Contains(d.EmployeeId))
            .ToListAsync(ct);
        var byEmployee = days.ToLookup(d => d.EmployeeId);
        return new MonthTimesheetDto(
            $"{year:D4}-{month:D2}",
            visible.Order().Select(id => new EmployeeMonthDto(id, byEmployee[id].OrderBy(d => d.Date).Select(d => ToDto(d, scope)).ToList())).ToList());
    }

    // ------------------------------------------------------------------ scritture

    public async Task<WriteResult> SaveDayAsync(UserScope scope, int employeeId, DateOnly date, SaveDayRequest request, CancellationToken ct)
    {
        if (!scope.CanWrite) return new WriteResult.Forbidden("Utente in sola lettura");
        var day = await LoadDayAsync(employeeId, date, ct);
        var plan = Prepare(scope, employeeId, date, request.Status, request.Intervals, day);
        if (plan.Error is not null) return plan.Error;
        if (plan.Occupied.Count > 0) return new WriteResult.Conflict(new ConflictDto("Orario già occupato", plan.Occupied.Select(ToDto).ToList()));
        var saved = Apply(plan, day, scope);
        await db.SaveChangesAsync(ct);
        return new WriteResult.Ok(saved is null ? EmptyDay(date) : ToDto(saved, scope));
    }

    /// <summary>Svuota la giornata, lasciando gli intervalli che l'utente non può modificare.</summary>
    public async Task<WriteResult> ResetDayAsync(UserScope scope, int employeeId, DateOnly date, CancellationToken ct)
    {
        if (!scope.CanWrite) return new WriteResult.Forbidden("Utente in sola lettura");
        if (!scope.Employees.Contains(employeeId)) return new WriteResult.Forbidden("Persona non visibile");
        var day = await LoadDayAsync(employeeId, date, ct);
        if (day is null) return new WriteResult.Ok(null);
        var kept = day.Intervals.Where(i => !scope.CanEdit(i)).ToList();
        if (kept.Count == 0) db.WorkDays.Remove(day);
        else
        {
            db.WorkIntervals.RemoveRange(day.Intervals.Except(kept));
            day.Status = DayStatus.Worked;
            Touch(day, scope);
        }
        await db.SaveChangesAsync(ct);
        return new WriteResult.Ok(null);
    }

    /// <summary>Tutto o niente: se una giornata è in conflitto non salva nulla.</summary>
    public async Task<WriteResult> SaveDaysAsync(UserScope scope, BulkSaveRequest request, CancellationToken ct)
    {
        if (!scope.CanWrite) return new WriteResult.Forbidden("Utente in sola lettura");
        var entries = request.Entries ?? [];
        var parsed = new List<(BulkSaveEntryDto Entry, DateOnly Date)>();
        foreach (var e in entries)
        {
            if (!TryParseDate(e.Date, out var d)) return Invalid("date", $"Data non valida: {e.Date}");
            if (parsed.Any(x => x.Entry.EmployeeId == e.EmployeeId && x.Date == d)) return Invalid("entries", $"Giornata ripetuta: {e.EmployeeId} {e.Date}");
            parsed.Add((e, d));
        }

        var ids = parsed.Select(p => p.Entry.EmployeeId).Distinct().ToList();
        var dates = parsed.Select(p => p.Date).Distinct().ToList();
        var existing = await db.WorkDays.Include(d => d.Intervals)
            .Where(d => ids.Contains(d.EmployeeId) && dates.Contains(d.Date))
            .ToDictionaryAsync(d => (d.EmployeeId, d.Date), ct);

        var plans = new List<(Plan Plan, WorkDay? Day)>();
        var conflicts = new List<ConflictDayDto>();
        foreach (var (e, date) in parsed)
        {
            existing.TryGetValue((e.EmployeeId, date), out var day);
            var plan = Prepare(scope, e.EmployeeId, date, e.Status, e.Intervals, day);
            if (plan.Error is not null) return plan.Error;
            if (plan.Occupied.Count > 0) conflicts.Add(new ConflictDayDto(e.EmployeeId, e.Date, plan.Occupied.Select(ToDto).ToList()));
            else plans.Add((plan, day));
        }
        if (conflicts.Count > 0)
            return new WriteResult.Conflict(new ConflictDto($"{conflicts.Count} giornate con orari già occupati", conflicts.SelectMany(c => c.Occupied).ToList(), conflicts));

        await using var tx = await db.Database.BeginTransactionAsync(ct);
        foreach (var (plan, day) in plans) Apply(plan, day, scope);
        await db.SaveChangesAsync(ct);
        await tx.CommitAsync(ct);
        return new WriteResult.Ok(new BulkSaveResponse(plans.Count));
    }

    // ------------------------------------------------------------------ regole

    private sealed record Plan(int EmployeeId, DateOnly Date, DayStatus Status, List<WorkInterval> Posted, List<WorkInterval> Kept, List<TimeRange> Occupied, WriteResult? Error);

    /// <summary>
    /// Valida una richiesta e calcola il risultato: gli intervalli inviati sostituiscono quelli che l'utente
    /// può modificare; gli altri (senza claim o in sola lettura) restano e non possono essere sovrapposti.
    /// </summary>
    private static Plan Prepare(UserScope scope, int employeeId, DateOnly date, string statusText, IReadOnlyList<IntervalDto>? intervals, WorkDay? day)
    {
        Plan Fail(WriteResult error) => new(employeeId, date, default, [], [], [], error);

        if (!scope.Employees.Contains(employeeId)) return Fail(new WriteResult.Forbidden("Persona non visibile"));
        if (!TryParseStatus(statusText, out var status)) return Fail(Invalid("status", $"Stato non valido: {statusText}"));

        // le ore della persona vanno solo sui contratti a lei assegnati
        var assigned = scope.ContractsOf[employeeId].ToHashSet();
        // intervalli esistenti che l'utente vede ma non può modificare
        var readOnly = day is { Status: DayStatus.Worked } ? day.Intervals.Where(i => scope.CanSee(i) && !scope.CanEdit(i)).ToList() : [];
        var posted = new List<WorkInterval>();
        if (status == DayStatus.Worked)
        {
            foreach (var (iv, i) in (intervals ?? []).Select((iv, i) => (iv, i)))
            {
                if (iv.Restricted == true) continue; // mai dal client: ignorato
                var projectId = string.IsNullOrEmpty(iv.ProjectId) ? null : iv.ProjectId;
                var contractId = string.IsNullOrEmpty(iv.ContractId) ? null : iv.ContractId;
                if (projectId is null && contractId is not null) return Fail(Invalid($"intervals[{i}]", "Contratto senza progetto"));
                if (projectId is not null && contractId is null)
                {
                    // contratto non indicato: lo ricava se il progetto è su un solo contratto visibile e assegnato alla persona
                    var visible = scope.Items.Where(x => x.ProjectId == projectId).Select(x => x.ContractId).ToList();
                    if (visible.Count == 0) return Fail(new WriteResult.Forbidden($"Progetto non accessibile: {projectId}"));
                    var candidates = visible.Where(assigned.Contains).ToList();
                    if (candidates.Count == 0) return Fail(Invalid($"intervals[{i}]", $"Il progetto {projectId} non è su nessun contratto assegnato alla persona"));
                    if (candidates.Count > 1) return Fail(Invalid($"intervals[{i}]", $"Indica il contratto: il progetto {projectId} è su più contratti"));
                    contractId = candidates[0];
                }
                if (projectId is not null && !scope.CanSee(contractId, projectId))
                    // l'admin vede tutte le coppie: se non la vede, la coppia non esiste
                    return Fail(scope.ReadAll
                        ? Invalid($"intervals[{i}]", $"Il progetto {projectId} non fa parte del contratto {contractId}")
                        : new WriteResult.Forbidden($"Progetto non accessibile per il contratto: {contractId} {projectId}"));
                if (contractId is not null && !assigned.Contains(contractId))
                    return Fail(Invalid($"intervals[{i}]", $"Il contratto {contractId} non è assegnato alla persona"));
                if (!TryParseTime(iv.Start, out var start) || !TryParseTime(iv.End, out var end)) return Fail(Invalid($"intervals[{i}]", "Orario non valido (HH:mm)"));
                if (start is not null && end is not null && end <= start) return Fail(Invalid($"intervals[{i}]", "L'ora di fine deve essere successiva all'inizio"));
                if (!scope.CanEdit(contractId, projectId))
                {
                    // coppia visibile ma in sola lettura: accettata solo se rimandata uguale (resta com'era)
                    var same = readOnly.FirstOrDefault(k => k.ContractId == contractId && k.ProjectId == projectId && k.Start == start && k.End == end);
                    if (same is null) return Fail(new WriteResult.Forbidden($"Contratto in sola lettura: {contractId} {projectId}"));
                    readOnly.Remove(same);
                    continue;
                }
                posted.Add(new WorkInterval { ProjectId = projectId, ContractId = contractId, Start = start, End = end });
            }
            var complete = posted.Where(p => p.ProjectId is not null && p.HasTimes).Select(Range).ToList();
            for (var a = 0; a < complete.Count; a++)
                for (var b = a + 1; b < complete.Count; b++)
                    if (complete[a].Overlaps(complete[b])) return Fail(Invalid("intervals", $"Intervalli sovrapposti: {complete[a]} e {complete[b]}"));
        }

        var kept = day is { Status: DayStatus.Worked } ? day.Intervals.Where(i => !scope.CanEdit(i)).ToList() : [];
        var keptRanges = kept.Where(k => k.HasTimes).Select(Range).ToList();
        var occupied = status == DayStatus.Worked
            ? keptRanges.Where(k => posted.Where(p => p.HasTimes).Select(Range).Any(k.Overlaps)).ToList()
            : keptRanges;
        return new Plan(employeeId, date, status, posted, kept, occupied, null);
    }

    private WorkDay? Apply(Plan plan, WorkDay? day, UserScope scope)
    {
        var empty = plan.Status == DayStatus.Worked && plan.Posted.Count == 0 && plan.Kept.Count == 0;
        if (empty)
        {
            if (day is not null) db.WorkDays.Remove(day);
            return null;
        }
        if (day is null)
        {
            day = new WorkDay { EmployeeId = plan.EmployeeId, Date = plan.Date };
            db.WorkDays.Add(day);
        }
        else db.WorkIntervals.RemoveRange(day.Intervals.Except(plan.Kept));

        day.Status = plan.Status;
        day.Intervals = [.. plan.Kept, .. plan.Posted];
        Touch(day, scope);
        return day;
    }

    private void Touch(WorkDay day, UserScope scope)
    {
        day.Edited = true;
        day.UpdatedAt = clock.GetUtcNow();
        day.UpdatedBy = scope.UserId;
    }

    private Task<WorkDay?> LoadDayAsync(int employeeId, DateOnly date, CancellationToken ct) =>
        db.WorkDays.Include(d => d.Intervals).FirstOrDefaultAsync(d => d.EmployeeId == employeeId && d.Date == date, ct);

    // ------------------------------------------------------------------ mapping

    private static DayDto ToDto(WorkDay d, UserScope scope) => new(
        d.Date.ToString("yyyy-MM-dd", CultureInfo.InvariantCulture),
        StatusText(d.Status),
        d.Status == DayStatus.Worked
            ? d.Intervals.OrderBy(i => i.Start ?? TimeOnly.MaxValue).Select(i => scope.CanSee(i)
                ? new IntervalDto(i.ProjectId, i.ContractId, Time(i.Start), Time(i.End))
                : new IntervalDto(null, null, Time(i.Start), Time(i.End), true)).ToList()
            : [],
        d.Edited);

    private static DayDto EmptyDay(DateOnly date) => new(date.ToString("yyyy-MM-dd", CultureInfo.InvariantCulture), "worked", [], false);

    private static TimeRangeDto ToDto(TimeRange r) => new(Time(r.Start)!, Time(r.End)!);

    private static TimeRange Range(WorkInterval i) => new(i.Start!.Value, i.End!.Value);

    private static string? Time(TimeOnly? t) => t?.ToString("HH:mm", CultureInfo.InvariantCulture);

    public static string StatusText(DayStatus s) => s.ToString().ToLowerInvariant();

    private static bool TryParseStatus(string? s, out DayStatus status) =>
        Enum.TryParse(s, ignoreCase: true, out status) && Enum.IsDefined(status) && !int.TryParse(s, out _);

    private static bool TryParseTime(string? s, out TimeOnly? time)
    {
        time = null;
        if (string.IsNullOrEmpty(s)) return true;
        if (!TimeOnly.TryParseExact(s, ["HH:mm", "H:mm", "HH:mm:ss"], CultureInfo.InvariantCulture, DateTimeStyles.None, out var t)) return false;
        time = t;
        return true;
    }

    public static bool TryParseDate(string? s, out DateOnly date) => DateOnly.TryParseExact(s, "yyyy-MM-dd", CultureInfo.InvariantCulture, DateTimeStyles.None, out date);

    private static WriteResult Invalid(string field, string message) => new WriteResult.Invalid(new Dictionary<string, string[]> { [field] = [message] });

    /// <summary>P2 prima di P10.</summary>
    private static string NaturalKey(string id) => new string(id.Where(char.IsLetter).ToArray()) + new string(id.Where(char.IsDigit).ToArray()).PadLeft(6, '0');
}
