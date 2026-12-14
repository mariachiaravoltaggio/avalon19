using System.Security.Claims;
using Microsoft.EntityFrameworkCore;
using Timesheet.Domain;
using Timesheet.Infrastructure;

namespace Timesheet.Api.Services;

/// <summary>Cosa può vedere e fare l'utente della richiesta. Calcolato una volta per richiesta.</summary>
public sealed class UserScope
{
    public required AppUser User { get; init; }
    /// <summary>Progetti con claim (lettura; scrittura se CanWrite).</summary>
    public required IReadOnlySet<string> Projects { get; init; }
    /// <summary>Persone visibili.</summary>
    public required IReadOnlySet<int> Employees { get; init; }

    public bool CanWrite => User.CanWrite;
    public bool CanSee(string? projectId) => projectId is null || Projects.Contains(projectId);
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

        var allProjects = await db.Projects.AsNoTracking().Select(p => new { p.Id, p.ContractId }).ToListAsync(ct);
        var assignments = await db.EmployeeProjects.AsNoTracking().Select(x => new { x.EmployeeId, x.ProjectId }).ToListAsync(ct);
        var employeeIds = await db.Employees.AsNoTracking().Select(e => e.Id).ToListAsync(ct);

        HashSet<string> projects;
        HashSet<int> employees;
        switch (user.Role)
        {
            case UserRole.Admin:
                projects = allProjects.Select(p => p.Id).ToHashSet();
                employees = employeeIds.ToHashSet();
                break;
            case UserRole.Consultant:
                // solo se stesso e i progetti a cui è assegnato
                projects = assignments.Where(a => a.EmployeeId == user.EmployeeId).Select(a => a.ProjectId).ToHashSet();
                employees = user.EmployeeId is int self ? [self] : [];
                break;
            default:
                var contracts = user.ContractGrants.Select(g => g.ContractId).ToHashSet();
                projects = allProjects
                    .Where(p => user.AllContracts || contracts.Contains(p.ContractId) || user.ProjectGrants.Any(g => g.ProjectId == p.Id))
                    .Select(p => p.Id)
                    .ToHashSet();
                projects.ExceptWith(user.ProjectDenies.Select(d => d.ProjectId));
                // persone con almeno un progetto visibile
                employees = assignments.Where(a => projects.Contains(a.ProjectId)).Select(a => a.EmployeeId).ToHashSet();
                break;
        }
        // esclusioni esplicite valgono per tutti tranne l'admin
        if (user.Role != UserRole.Admin) projects.ExceptWith(user.ProjectDenies.Select(d => d.ProjectId));

        return _scope = new UserScope { User = user, Projects = projects, Employees = employees };
    }
}
