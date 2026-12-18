using Microsoft.EntityFrameworkCore;
using Timesheet.Domain;

namespace Timesheet.Infrastructure.Seed;

/// <summary>
/// Popola un database vuoto con anagrafiche, utenti demo e (opzionale) timesheet generati,
/// con lo stesso algoritmo dei mock Angular: dati deterministici, uguali a ogni esecuzione.
/// </summary>
public static class DatabaseSeeder
{
    public static async Task SeedAsync(TimesheetDbContext db, DateOnly today, int demoMonths = 3, CancellationToken ct = default)
    {
        if (await db.Contracts.AnyAsync(ct)) return;

        db.Contracts.AddRange(SeedCatalog.Contracts.Select(c => new Contract { Id = c.Id, Name = c.Name }));
        db.Projects.AddRange(SeedCatalog.Projects.Select(p => new Project
        {
            Id = p.Id,
            Code = p.Code,
            Name = p.Name,
            Color = p.Color,
            Contracts = p.ContractIds.Select(c => new ContractProject { ContractId = c, ProjectId = p.Id }).ToList()
        }));
        db.Employees.AddRange(SeedCatalog.Employees.Select(e => new Employee
        {
            Id = e.Id,
            FirstName = e.FirstName,
            LastName = e.LastName,
            Role = e.Role,
            Projects = e.ProjectIds.Select(p => new EmployeeProject { EmployeeId = e.Id, ProjectId = p }).ToList()
        }));
        db.Users.AddRange(SeedCatalog.Users.Select(u => new AppUser
        {
            Id = u.Id,
            Name = u.Name,
            Role = Enum.Parse<UserRole>(u.Role),
            CanWrite = u.CanWrite,
            EmployeeId = u.EmployeeId,
            AllContracts = u.AllContracts,
            ContractGrants = u.ContractIds.Select(c => new UserContractGrant { UserId = u.Id, ContractId = c }).ToList(),
            ProjectDenies = u.DeniedProjectIds.Select(p => new UserProjectDeny { UserId = u.Id, ProjectId = p }).ToList()
        }));
        await db.SaveChangesAsync(ct);

        var contractsOf = SeedCatalog.Projects.ToDictionary(p => p.Id, p => p.ContractIds);

        // timesheet demo: dal primo giorno di (oggi - demoMonths + 1) fino a oggi
        var first = new DateOnly(today.Year, today.Month, 1).AddMonths(-(demoMonths - 1));
        for (var m = first; m <= today; m = m.AddMonths(1))
        {
            foreach (var e in SeedCatalog.Employees)
                db.WorkDays.AddRange(DemoTimesheetGenerator.Month(e.Id, e.ProjectIds, contractsOf, m.Year, m.Month, today));
        }
        await db.SaveChangesAsync(ct);
    }
}

/// <summary>Port C# del generatore dei mock (timesheet.mock-db.ts).</summary>
public static class DemoTimesheetGenerator
{
    /// <param name="contractsOf">contratti di ogni progetto: le ore di un progetto su più contratti vanno a uno di questi, a rotazione per giorno</param>
    public static IEnumerable<WorkDay> Month(int employeeId, string[] projectIds, IReadOnlyDictionary<string, string[]> contractsOf, int year, int month, DateOnly today)
    {
        var rand = Rng(year * 10000 + month * 100 + employeeId);
        var days = DateTime.DaysInMonth(year, month);
        for (var d = 1; d <= days; d++)
        {
            var date = new DateOnly(year, month, d);
            var r = rand(); // consumato sempre, così i dati restano stabili
            var workday = date.DayOfWeek is not (DayOfWeek.Saturday or DayOfWeek.Sunday) && !Holidays.IsHoliday(date) && date <= today;
            if (!workday) continue;
            if (r < 0.09)
            {
                yield return new WorkDay { EmployeeId = employeeId, Date = date, Status = DayStatus.Absent, UpdatedAt = DateTimeOffset.UtcNow, UpdatedBy = "seed" };
                continue;
            }
            var intervals = GenerateDay(rand, projectIds);
            foreach (var iv in intervals)
            {
                var contracts = contractsOf[iv.ProjectId!];
                iv.ContractId = contracts[(d + employeeId) % contracts.Length];
            }
            // ~5% delle giornate: uscita non timbrata sull'ultimo intervallo
            if (rand() < 0.05) intervals[^1].End = null;
            yield return new WorkDay { EmployeeId = employeeId, Date = date, Status = DayStatus.Worked, Intervals = intervals, UpdatedAt = DateTimeOffset.UtcNow, UpdatedBy = "seed" };
        }
    }

    /// <summary>mulberry32, identico alla versione JS.</summary>
    private static Func<double> Rng(int seed)
    {
        return () =>
        {
            seed = unchecked(seed + 0x6d2b79f5);
            var t = unchecked((int)((uint)(seed ^ (int)((uint)seed >> 15)) * (uint)(1 | seed)));
            t = unchecked((t + (int)((uint)(t ^ (int)((uint)t >> 7)) * (uint)(61 | t))) ^ t);
            return (uint)(t ^ (int)((uint)t >> 14)) / 4294967296.0;
        };
    }

    /// <summary>Entrata 8:00-9:30, pausa pranzo, 6-9 ore divise su 1, 2 o 3 progetti.</summary>
    private static List<WorkInterval> GenerateDay(Func<double> rand, string[] projectIds)
    {
        int Q(int min, int max) => min + (int)Math.Floor(rand() * ((max - min) / 15 + 1)) * 15;
        var start = Q(8 * 60, 9 * 60 + 30);
        var lunchStart = Q(12 * 60 + 30, 13 * 60 + 30);
        var lunchEnd = lunchStart + Q(30, 75);
        var worked = rand() < 0.04 ? Q(10 * 60 + 15, 11 * 60) : Q(6 * 60, 9 * 60);
        var morning = lunchStart - start;
        var end = lunchEnd + Math.Max(60, worked - morning);
        var total = morning + (end - lunchEnd);

        var count = 1 + (int)Math.Floor(rand() * Math.Min(3, projectIds.Length));
        var pool = projectIds.ToArray();
        for (var i = pool.Length - 1; i > 0; i--)
        {
            var j = (int)Math.Floor(rand() * (i + 1));
            (pool[i], pool[j]) = (pool[j], pool[i]);
        }

        var cuts = new HashSet<int>();
        var order = new List<int>();
        while (cuts.Count < count - 1)
        {
            var c = (int)Math.Round(total * (0.2 + rand() * 0.6) / 15, MidpointRounding.AwayFromZero) * 15;
            if (cuts.Add(c)) order.Add(c);
        }
        var bounds = new List<int> { 0 };
        bounds.AddRange(order.OrderBy(x => x));
        bounds.Add(total);

        int StartClock(int o) => o < morning ? start + o : lunchEnd + o - morning;
        int EndClock(int o) => o <= morning ? start + o : lunchEnd + o - morning;
        var list = new List<WorkInterval>();
        for (var i = 0; i < count; i++)
        {
            int a = bounds[i], b = bounds[i + 1];
            var p = pool[i];
            if (a < morning && b > morning)
            {
                list.Add(Interval(p, StartClock(a), lunchStart));
                list.Add(Interval(p, lunchEnd, EndClock(b)));
            }
            else list.Add(Interval(p, StartClock(a), EndClock(b)));
        }
        return list.Where(i => i.End > i.Start).ToList();
    }

    private static WorkInterval Interval(string projectId, int start, int end) =>
        new() { ProjectId = projectId, Start = TimeOnly.FromTimeSpan(TimeSpan.FromMinutes(start)), End = TimeOnly.FromTimeSpan(TimeSpan.FromMinutes(Math.Min(end, 24 * 60 - 1))) };
}
