using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;

namespace Timesheet.Infrastructure;

public static class DependencyInjection
{
    /// <summary>DbContext su PostgreSQL (connection string "Timesheet"), tabelle e colonne in snake_case.</summary>
    public static IServiceCollection AddTimesheetDatabase(this IServiceCollection services, IConfiguration configuration)
    {
        var cs = configuration.GetConnectionString("Timesheet");
        if (string.IsNullOrWhiteSpace(cs)) throw new InvalidOperationException("Connection string 'Timesheet' mancante (appsettings o user-secrets).");
        services.AddDbContext<TimesheetDbContext>(o => o.UseNpgsql(cs).UseSnakeCaseNamingConvention());
        return services;
    }
}
