using System.Security.Claims;
using Microsoft.EntityFrameworkCore;
using Timesheet.Domain;
using Timesheet.Infrastructure;

namespace Timesheet.Api.Services;

/// <summary>Un progetto dentro un contratto: l'unità su cui si registrano le ore e si danno i permessi.</summary>
public readonly record struct WorkItem(string ContractId, string ProjectId);

/// <summary>Cosa può vedere e fare l'utente della richiesta. Calcolato una volta per richiesta.</summary>
public sealed class UserScope
{
    public required AppUser User { get; init; }
    /// <summary>Coppie contratto+progetto con claim (lettura; scrittura se CanWrite).</summary>
    public required IReadOnlySet<WorkItem> Items { get; init; }
    /// <summary>Progetti con almeno una coppia visibile.</summary>
    public required IReadOnlySet<string> Projects { get; init; }
    /// <summary>Persone visibili.</summary>
    public required IReadOnlySet<int> Employees { get; init; }

    public bool CanWrite => User.CanWrite;

    /// <summary>
    /// Intervallo visibile: senza progetto sempre; con progetto e contratto se la coppia ha il claim;
    /// con progetto senza contratto (dato incompleto) se il progetto è visibile.
    /// </summary>
    public bool CanSee(string? contractId, string? projectId) =>
        projectId is null || (contractId is null ? Projects.Contains(projectId) : Items.Contains(new WorkItem(contractId, projectId)));

    public bool CanSee(WorkInterval i) => CanSee(i.ContractId, i.ProjectId);
}

public class UserScopeProvider(TimesheetDbContext db, IHttpContextAccessor http)
{
    private UserScope? _scope;

    /// <summary>Null se l'utente autenticato non è registrato nel database.</summary>
    public async Task<UserScope?> GetAsync(CancellationToken ct = default)
    {
        if (_scope is not null) return _scope;
        var principal = http.HttpContext?.User;
        var subject = principal?.FindFirstValue("sub") ?? principal?.FindFirstValue(ClaimTypes.NameIdentifier);
        if (subject is null) return null;

        var user = await db.Users.AsNoTracking()
            .Include(u => u.ContractGrants).Include(u => u.ProjectGrants).Include(u => u.ProjectDenies)
            .FirstOrDefaultAsync(u => u.Id == subject, ct);
        if (user is null) return null;

        var allItems = (await db.ContractProjects.AsNoTracking().Select(x => new { x.ContractId, x.ProjectId }).ToListAsync(ct))
            .Select(x => new WorkItem(x.ContractId, x.ProjectId)).ToList();
        var assignments = await db.EmployeeProjects.AsNoTracking().Select(x => new { x.EmployeeId, x.ProjectId }).ToListAsync(ct);
        var employeeIds = await db.Employees.AsNoTracking().Select(e => e.Id).ToListAsync(ct);

        HashSet<WorkItem> items;
        switch (user.Role)
        {
            case UserRole.Admin:
                items = allItems.ToHashSet();
                break;
            case UserRole.Consultant:
                // solo se stesso e i progetti a cui è assegnato, su tutti i loro contratti
                var own = assignments.Where(a => a.EmployeeId == user.EmployeeId).Select(a => a.ProjectId).ToHashSet();
                items = allItems.Where(i => own.Contains(i.ProjectId)).ToHashSet();
                break;
            default:
                // contratto concesso: le sue coppie; progetto concesso: il progetto su tutti i suoi contratti
                var contracts = user.ContractGrants.Select(g => g.ContractId).ToHashSet();
                var granted = user.ProjectGrants.Select(g => g.ProjectId).ToHashSet();
                items = allItems.Where(i => user.AllContracts || contracts.Contains(i.ContractId) || granted.Contains(i.ProjectId)).ToHashSet();
                break;
        }
        // esclusioni esplicite (per progetto, su tutti i contratti) valgono per tutti tranne l'admin
        if (user.Role != UserRole.Admin)
        {
            var denied = user.ProjectDenies.Select(d => d.ProjectId).ToHashSet();
            items.RemoveWhere(i => denied.Contains(i.ProjectId));
        }
        var projects = items.Select(i => i.ProjectId).ToHashSet();
        // persone: tutte per l'admin; se stesso per il consulente; altrimenti chi ha almeno un progetto visibile
        HashSet<int> employees = user.Role switch
        {
            UserRole.Admin => employeeIds.ToHashSet(),
            UserRole.Consultant => user.EmployeeId is int self ? [self] : [],
            _ => assignments.Where(a => projects.Contains(a.ProjectId)).Select(a => a.EmployeeId).ToHashSet()
        };

        return _scope = new UserScope { User = user, Items = items, Projects = projects, Employees = employees };
    }
}
