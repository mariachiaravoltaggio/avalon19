using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.Data.Sqlite;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Timesheet.Domain;
using Timesheet.Infrastructure;
using Timesheet.Infrastructure.Seed;

namespace Timesheet.Api.Tests;

/// <summary>API su SQLite in memoria: anagrafiche e utenti del seed, nessun timesheet demo.</summary>
public sealed class TimesheetApiFactory : WebApplicationFactory<Program>
{
    private readonly SqliteConnection _connection = new("Data Source=:memory:");

    protected override void ConfigureWebHost(IWebHostBuilder builder)
    {
        builder.UseEnvironment("Testing");
        builder.UseSetting("ConnectionStrings:Timesheet", "Host=unused");
        builder.UseSetting("Auth:DevUser", "");
        builder.ConfigureServices(services =>
        {
            services.RemoveAll<DbContextOptions<TimesheetDbContext>>();
            _connection.Open();
            services.AddDbContext<TimesheetDbContext>(o => o.UseSqlite(_connection).UseSnakeCaseNamingConvention());
        });
    }

    public async Task InitializeAsync(params WorkDay[] days)
    {
        using var scope = Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<TimesheetDbContext>();
        await db.Database.EnsureCreatedAsync();
        await DatabaseSeeder.SeedAsync(db, new DateOnly(2026, 12, 14), demoMonths: 0);
        db.Users.AddRange(TestUsers());
        db.WorkDays.AddRange(days);
        await db.SaveChangesAsync();
    }

    /// <summary>Utenti solo per i test (non nel seed): permessi per contratto e sola lettura.</summary>
    private static IEnumerable<AppUser> TestUsers() =>
    [
        new AppUser
        {
            Id = "contracts", Name = "Test contratti", Role = UserRole.User, CanWrite = true,
            ContractGrants = new[] { "BAD", "CVR", "INT" }.Select(c => new UserContractGrant { UserId = "contracts", ContractId = c }).ToList()
        },
        new AppUser { Id = "reader", Name = "Test lettura", Role = UserRole.User, CanWrite = false, AllContracts = true }
    ];

    public HttpClient As(string user)
    {
        var client = CreateClient();
        client.DefaultRequestHeaders.Add("X-Debug-User", user);
        return client;
    }

    public async Task<T> QueryAsync<T>(Func<TimesheetDbContext, Task<T>> query)
    {
        using var scope = Services.CreateScope();
        return await query(scope.ServiceProvider.GetRequiredService<TimesheetDbContext>());
    }

    protected override void Dispose(bool disposing)
    {
        base.Dispose(disposing);
        if (disposing) _connection.Dispose();
    }
}

internal static class ServiceCollectionExtensions
{
    public static void RemoveAll<T>(this IServiceCollection services)
    {
        foreach (var d in services.Where(d => d.ServiceType == typeof(T)).ToList()) services.Remove(d);
    }
}
