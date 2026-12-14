using System.Globalization;
using Timesheet.Api.Contracts;
using Timesheet.Api.Services;

namespace Timesheet.Api.Endpoints;

public static class TimesheetEndpoints
{
    public static RouteGroupBuilder MapTimesheet(this IEndpointRouteBuilder app)
    {
        var api = app.MapGroup("/api/timesheet").RequireAuthorization().WithTags("Timesheet");

        // L'utente del token deve esistere in app_user: altrimenti 403.
        api.AddEndpointFilter(async (ctx, next) =>
        {
            var scope = await ctx.HttpContext.RequestServices.GetRequiredService<UserScopeProvider>().GetAsync(ctx.HttpContext.RequestAborted);
            if (scope is null) return Results.Problem("Utente non registrato", statusCode: StatusCodes.Status403Forbidden);
            ctx.HttpContext.Items[nameof(UserScope)] = scope;
            return await next(ctx);
        });

        api.MapGet("/me", (HttpContext http) =>
        {
            var s = Scope(http);
            return new CurrentUserDto(s.User.Id, s.User.Name, s.User.Role.ToString().ToLowerInvariant(), s.CanWrite, s.User.EmployeeId);
        });

        api.MapGet("/contracts", (HttpContext http, TimesheetService svc, CancellationToken ct) => svc.ContractsAsync(Scope(http), ct));
        api.MapGet("/projects", (HttpContext http, TimesheetService svc, CancellationToken ct) => svc.ProjectsAsync(Scope(http), ct));
        api.MapGet("/employees", (HttpContext http, TimesheetService svc, CancellationToken ct) => svc.EmployeesAsync(Scope(http), ct));

        api.MapGet("/months/{month}", async Task<IResult> (string month, HttpContext http, TimesheetService svc, CancellationToken ct) =>
        {
            if (!DateOnly.TryParseExact(month + "-01", "yyyy-MM-dd", CultureInfo.InvariantCulture, DateTimeStyles.None, out var first))
                return Results.ValidationProblem(new Dictionary<string, string[]> { ["month"] = ["Formato atteso yyyy-MM"] });
            return Results.Ok(await svc.MonthAsync(Scope(http), first.Year, first.Month, ct));
        });

        api.MapPut("/employees/{id:int}/days/{date}", async Task<IResult> (int id, string date, SaveDayRequest body, HttpContext http, TimesheetService svc, CancellationToken ct) =>
        {
            if (!TimesheetService.TryParseDate(date, out var d)) return BadDate();
            return ToResult(await svc.SaveDayAsync(Scope(http), id, d, body, ct));
        });

        api.MapDelete("/employees/{id:int}/days/{date}", async Task<IResult> (int id, string date, HttpContext http, TimesheetService svc, CancellationToken ct) =>
        {
            if (!TimesheetService.TryParseDate(date, out var d)) return BadDate();
            var result = await svc.ResetDayAsync(Scope(http), id, d, ct);
            return result is WriteResult.Ok ? Results.NoContent() : ToResult(result);
        });

        api.MapPost("/days/bulk", async Task<IResult> (BulkSaveRequest body, HttpContext http, TimesheetService svc, CancellationToken ct) =>
            ToResult(await svc.SaveDaysAsync(Scope(http), body, ct)));

        return api;
    }

    private static UserScope Scope(HttpContext http) => (UserScope)http.Items[nameof(UserScope)]!;

    private static IResult BadDate() => Results.ValidationProblem(new Dictionary<string, string[]> { ["date"] = ["Formato atteso yyyy-MM-dd"] });

    private static IResult ToResult(WriteResult r) => r switch
    {
        WriteResult.Ok ok => Results.Ok(ok.Body),
        WriteResult.Forbidden f => Results.Problem(f.Message, statusCode: StatusCodes.Status403Forbidden),
        WriteResult.Invalid i => Results.ValidationProblem(i.Errors),
        WriteResult.Conflict c => Results.Conflict(c.Body),
        _ => throw new InvalidOperationException()
    };
}
