using Microsoft.EntityFrameworkCore;
using Timesheet.Api.Auth;
using Timesheet.Domain;
using Timesheet.Infrastructure;

namespace Timesheet.Api.Services;

/// <summary>Un progetto dentro un contratto: l'unità su cui si registrano le ore e si danno i permessi.</summary>
public readonly record struct WorkItem(string ContractId, string ProjectId);

/// <summary>Cosa può vedere e fare l'utente della richiesta, ricavato dai claim. Calcolato una volta per richiesta.</summary>
public sealed class UserScope
{
    /// <summary>Claim "sub": salvato in work_days.updated_by.</summary>
    public required string UserId { get; init; }
    public required string Name { get; init; }
    /// <summary>"consultant" (persona), "admin" (lettura ALL) oppure "user".</summary>
    public required string Role { get; init; }
    /// <summary>Persona dell'utente (consulente): vede e compila solo il proprio timesheet.</summary>
    public int? EmployeeId { get; init; }
    /// <summary>canReadContratti = ALL: vede tutte le coppie contratto+progetto.</summary>
    public required bool ReadAll { get; init; }
    /// <summary>Coppie contratto+progetto visibili.</summary>
    public required IReadOnlySet<WorkItem> Items { get; init; }
    /// <summary>Coppie su cui può registrare ore (sottoinsieme di <see cref="Items"/>).</summary>
    public required IReadOnlySet<WorkItem> WriteItems { get; init; }
    /// <summary>Progetti con almeno una coppia visibile.</summary>
    public required IReadOnlySet<string> Projects { get; init; }
    /// <summary>Persone visibili.</summary>
    public required IReadOnlySet<int> Employees { get; init; }
    /// <summary>Contratti assegnati a ogni persona (tutti, anche quelli non visibili all'utente).</summary>
    public required ILookup<int, string> ContractsOf { get; init; }

    public bool CanWrite => WriteItems.Count > 0;

    /// <summary>
    /// Intervallo visibile: senza progetto sempre; con progetto e contratto se la coppia è visibile;
    /// con progetto senza contratto (dato incompleto) se il progetto è visibile.
    /// </summary>
    public bool CanSee(string? contractId, string? projectId) =>
        projectId is null || (contractId is null ? Projects.Contains(projectId) : Items.Contains(new WorkItem(contractId, projectId)));

    public bool CanSee(WorkInterval i) => CanSee(i.ContractId, i.ProjectId);

    /// <summary>Intervallo modificabile: come <see cref="CanSee(string?, string?)"/> ma sulle coppie in scrittura.</summary>
    public bool CanEdit(string? contractId, string? projectId) =>
        CanWrite && (projectId is null || (contractId is null
            ? WriteItems.Any(w => w.ProjectId == projectId)
            : WriteItems.Contains(new WorkItem(contractId, projectId))));

    public bool CanEdit(WorkInterval i) => CanEdit(i.ContractId, i.ProjectId);
}

public class UserScopeProvider(TimesheetDbContext db, IHttpContextAccessor http)
{
    private UserScope? _scope;

    /// <summary>Motivo per cui <see cref="GetAsync"/> ha restituito null (403).</summary>
    public string Denied { get; private set; } = "Utente non autorizzato";

    /// <summary>
    /// Null se l'utente non può accedere: niente sub, niente canReadContratti,
    /// oppure sub "EXT//..." di un consulente che non è in employees.
    /// </summary>
    public async Task<UserScope?> GetAsync(CancellationToken ct = default)
    {
        if (_scope is not null) return _scope;
        var principal = http.HttpContext?.User;
        var subject = TimesheetClaims.SubjectOf(principal);
        if (principal is null || string.IsNullOrWhiteSpace(subject)) return Deny("Utente non autenticato");

        var read = TimesheetClaims.Level(principal, TimesheetClaims.CanRead);
        var write = TimesheetClaims.Level(principal, TimesheetClaims.CanWrite);
        if (read is null) return Deny($"Manca il claim {TimesheetClaims.CanRead}");

        // consulente: la persona con lo stesso account (sub senza "EXT//")
        var account = TimesheetClaims.AccountOf(subject);
        var person = await db.Employees.AsNoTracking()
            .Where(e => e.Account == account)
            .Select(e => new { e.Id, e.FirstName, e.LastName })
            .FirstOrDefaultAsync(ct);
        if (person is null && subject.StartsWith(TimesheetClaims.ExternalPrefix, StringComparison.OrdinalIgnoreCase))
            return Deny($"Consulente non registrato: {account}");

        var allItems = (await db.ContractProjects.AsNoTracking().Select(x => new { x.ContractId, x.ProjectId }).ToListAsync(ct))
            .Select(x => new WorkItem(x.ContractId, x.ProjectId)).ToList();
        var assignments = (await db.EmployeeContracts.AsNoTracking().Select(x => new { x.EmployeeId, x.ContractId }).ToListAsync(ct))
            .ToLookup(a => a.EmployeeId, a => a.ContractId);

        HashSet<WorkItem> items, writeItems;
        HashSet<int> employees;
        if (person is not null)
        {
            // il consulente vede (OWN o ALL) solo se stesso, con tutti i progetti dei contratti a cui è assegnato
            var own = assignments[person.Id].ToHashSet();
            items = allItems.Where(i => own.Contains(i.ContractId)).ToHashSet();
            writeItems = write is null ? [] : [.. items];
            employees = [person.Id];
        }
        else
        {
            // ALL: tutto (vince su Progetti); OWN: i contratti con il sid dell'utente, filtrati dal claim Progetti
            var own = await OwnAsync(principal, allItems, ct);
            items = read == TimesheetClaims.All ? [.. allItems] : own;
            writeItems = write switch
            {
                TimesheetClaims.All => [.. items],
                TimesheetClaims.Own => own.Where(items.Contains).ToHashSet(),
                _ => []
            };
            var visibleContracts = items.Select(i => i.ContractId).ToHashSet();
            var employeeIds = await db.Employees.AsNoTracking().Select(e => e.Id).ToListAsync(ct);
            // ALL: tutte le persone; OWN: chi è assegnato ad almeno un contratto con coppie visibili
            employees = read == TimesheetClaims.All
                ? [.. employeeIds]
                : employeeIds.Where(id => assignments[id].Any(visibleContracts.Contains)).ToHashSet();
        }

        return _scope = new UserScope
        {
            UserId = subject,
            Name = person is not null ? $"{person.FirstName} {person.LastName}" : TimesheetClaims.DisplayName(principal, subject),
            Role = person is not null ? "consultant" : read == TimesheetClaims.All ? "admin" : "user",
            EmployeeId = person?.Id,
            ReadAll = person is null && read == TimesheetClaims.All,
            Items = items,
            WriteItems = writeItems,
            Projects = items.Select(i => i.ProjectId).ToHashSet(),
            Employees = employees,
            ContractsOf = assignments
        };
    }

    /// <summary>
    /// Coppie OWN: contratti con contracts.sid = claim sid; dentro questi, tutti i progetti (Progetti=ALL)
    /// o solo quelli elencati in Progetti (id, codice o nome). Senza sid o senza Progetti: nessuna.
    /// </summary>
    private async Task<HashSet<WorkItem>> OwnAsync(System.Security.Claims.ClaimsPrincipal principal, List<WorkItem> allItems, CancellationToken ct)
    {
        var sid = principal.FindFirst(TimesheetClaims.Sid)?.Value;
        var projectNames = TimesheetClaims.Values(principal, TimesheetClaims.Projects);
        if (string.IsNullOrWhiteSpace(sid) || projectNames.Count == 0) return [];

        var contracts = (await db.Contracts.AsNoTracking().Where(c => c.Sid == sid).Select(c => c.Id).ToListAsync(ct)).ToHashSet();
        var mine = allItems.Where(i => contracts.Contains(i.ContractId));
        if (projectNames.Contains(TimesheetClaims.All, StringComparer.OrdinalIgnoreCase)) return mine.ToHashSet();

        var wanted = projectNames.Select(n => n.ToLowerInvariant()).ToHashSet();
        var projects = (await db.Projects.AsNoTracking().Select(p => new { p.Id, p.Code, p.Name }).ToListAsync(ct))
            .Where(p => wanted.Contains(p.Id.ToLowerInvariant()) || wanted.Contains(p.Code.ToLowerInvariant()) || wanted.Contains(p.Name.ToLowerInvariant()))
            .Select(p => p.Id).ToHashSet();
        return mine.Where(i => projects.Contains(i.ProjectId)).ToHashSet();
    }

    private UserScope? Deny(string reason)
    {
        Denied = reason;
        return null;
    }
}
