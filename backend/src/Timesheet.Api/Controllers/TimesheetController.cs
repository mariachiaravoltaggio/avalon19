using System.Globalization;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Timesheet.Api.Contracts;
using Timesheet.Api.Services;

namespace Timesheet.Api.Controllers;

/// <summary>
/// API del timesheet: /api/timesheet/...
/// Ogni azione carica prima i permessi dell'utente (claim del token, vedi TimesheetClaims): senza permessi 403.
/// Niente filtri: il controller non tocca le richieste degli altri controller.
/// </summary>
[ApiController]
[Route("api/timesheet")]
[Authorize]
[CamelCaseJson]
public class TimesheetController(TimesheetService svc, UserScopeProvider scopes) : ControllerBase
{
    [HttpGet("me")]
    public async Task<ActionResult<CurrentUserDto>> Me(CancellationToken ct)
    {
        if (await scopes.GetAsync(ct) is not { } scope) return Denied();
        return new CurrentUserDto(scope.UserId, scope.Name, scope.Role, scope.CanWrite, scope.EmployeeId);
    }

    [HttpGet("contracts")]
    public async Task<ActionResult<IReadOnlyList<ContractDto>>> Contracts(CancellationToken ct)
    {
        if (await scopes.GetAsync(ct) is not { } scope) return Denied();
        return Ok(await svc.ContractsAsync(scope, ct));
    }

    [HttpGet("projects")]
    public async Task<ActionResult<IReadOnlyList<ProjectDto>>> Projects(CancellationToken ct)
    {
        if (await scopes.GetAsync(ct) is not { } scope) return Denied();
        return Ok(await svc.ProjectsAsync(scope, ct));
    }

    [HttpGet("employees")]
    public async Task<ActionResult<IReadOnlyList<EmployeeDto>>> Employees(CancellationToken ct)
    {
        if (await scopes.GetAsync(ct) is not { } scope) return Denied();
        return Ok(await svc.EmployeesAsync(scope, ct));
    }

    /// <summary>Giornate di tutte le persone visibili nel mese (yyyy-MM).</summary>
    [HttpGet("months/{month}")]
    public async Task<ActionResult<MonthTimesheetDto>> Month(string month, CancellationToken ct)
    {
        if (await scopes.GetAsync(ct) is not { } scope) return Denied();
        if (!DateOnly.TryParseExact(month + "-01", "yyyy-MM-dd", CultureInfo.InvariantCulture, DateTimeStyles.None, out var first))
            return Invalid("month", "Formato atteso yyyy-MM");
        return await svc.MonthAsync(scope, first.Year, first.Month, ct);
    }

    /// <summary>Salva una giornata (yyyy-MM-dd) di una persona.</summary>
    [HttpPut("employees/{id:int}/days/{date}")]
    public async Task<IActionResult> SaveDay(int id, string date, SaveDayRequest body, CancellationToken ct)
    {
        if (await scopes.GetAsync(ct) is not { } scope) return Denied();
        if (!TimesheetService.TryParseDate(date, out var d)) return BadDate();
        return ToResult(await svc.SaveDayAsync(scope, id, d, body, ct));
    }

    /// <summary>Riporta una giornata ai valori originali.</summary>
    [HttpDelete("employees/{id:int}/days/{date}")]
    public async Task<IActionResult> ResetDay(int id, string date, CancellationToken ct)
    {
        if (await scopes.GetAsync(ct) is not { } scope) return Denied();
        if (!TimesheetService.TryParseDate(date, out var d)) return BadDate();
        var result = await svc.ResetDayAsync(scope, id, d, ct);
        return result is WriteResult.Ok ? NoContent() : ToResult(result);
    }

    /// <summary>Salva più giornate (anche di più persone) in un'unica transazione.</summary>
    [HttpPost("days/bulk")]
    public async Task<IActionResult> SaveDays(BulkSaveRequest body, CancellationToken ct)
    {
        if (await scopes.GetAsync(ct) is not { } scope) return Denied();
        return ToResult(await svc.SaveDaysAsync(scope, body, ct));
    }

    /// <summary>Utente senza permessi sul timesheet (motivo in UserScopeProvider.Denied).</summary>
    private ObjectResult Denied() => Problem(scopes.Denied, statusCode: StatusCodes.Status403Forbidden);

    private ActionResult BadDate() => Invalid("date", "Formato atteso yyyy-MM-dd");

    private ActionResult Invalid(string field, string message)
    {
        ModelState.AddModelError(field, message);
        return ValidationProblem(ModelState);
    }

    private IActionResult ToResult(WriteResult r)
    {
        switch (r)
        {
            case WriteResult.Ok ok:
                return Ok(ok.Body);
            case WriteResult.Forbidden f:
                return Problem(f.Message, statusCode: StatusCodes.Status403Forbidden);
            case WriteResult.Invalid i:
                foreach (var (key, errors) in i.Errors)
                    foreach (var error in errors) ModelState.AddModelError(key, error);
                return ValidationProblem(ModelState);
            case WriteResult.Conflict c:
                return Conflict(c.Body);
            default:
                throw new InvalidOperationException();
        }
    }
}
