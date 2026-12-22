using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.Data.Sqlite;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Timesheet.Domain;
using Timesheet.Infrastructure;
using Timesheet.Infrastructure.Seed;

namespace Timesheet.Api.Tests;

/// <summary>API su SQLite in memoria: anagrafiche del seed, nessun timesheet demo. Utenti = claim (header X-Debug-User).</summary>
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
        db.WorkDays.AddRange(days);
        await db.SaveChangesAsync();
    }

    /// <summary>Utenti solo per i test, oltre a quelli demo (admin, editor, viewer): claim per esteso.</summary>
    private static readonly Dictionary<string, string> TestUsers = new()
    {
        // OWN con il sid dei contratti BAD, CVR, INT (seed), tutti i loro progetti
        ["contracts"] = "sub=test.contracts;sid=S-1-5-21-1000-1001;canReadContratti=OWN;canWriteContratti=OWN;Progetti=ALL",
        // legge tutto, non scrive
        ["reader"] = "sub=test.reader;canReadContratti=ALL",
        // legge tutto, scrive solo sui contratti del sid S-1-5-21-1000-1002 (ACM, FNR, GSL, LGI, MML, EVR)
        ["mixed"] = "sub=test.mixed;sid=S-1-5-21-1000-1002;canReadContratti=ALL;canWriteContratti=OWN;Progetti=ALL",
        // contratti del sid BAD, CVR, INT ma un solo progetto, indicato con il codice in un array JSON
        ["project"] = "sub=test.project;sid=S-1-5-21-1000-1001;canReadContratti=OWN;canWriteContratti=OWN;Progetti=[\"BAD-01\"]",
        // lettura ALL: vince sulla lista dei progetti
        ["all-wins"] = "sub=test.all;canReadContratti=ALL;Progetti=BAD-01",
        // OWN senza sid: niente
        ["no-sid"] = "sub=test.nosid;canReadContratti=OWN;canWriteContratti=OWN;Progetti=ALL",
        // consulente senza scrittura
        ["consultant-ro"] = "sub=EXT//U0021;canReadContratti=OWN",
        // consulente che non è in employees
        ["consultant-unknown"] = "sub=EXT//X9999;canReadContratti=OWN;canWriteContratti=OWN"
    };

    public HttpClient As(string user)
    {
        var client = CreateClient();
        client.DefaultRequestHeaders.Add("X-Debug-User", TestUsers.GetValueOrDefault(user, user));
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
