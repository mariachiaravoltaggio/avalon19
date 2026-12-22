using System.Text.Json;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Mvc.Filters;

namespace Timesheet.Api.Controllers;

/// <summary>
/// Risposte JSON sempre in camelCase (firstName, contractIds...), come si aspetta il frontend,
/// qualunque sia la configurazione JSON globale dell'applicazione (es. PascalCase o Newtonsoft).
/// Vale solo per i controller che hanno l'attributo.
/// </summary>
[AttributeUsage(AttributeTargets.Class)]
public sealed class CamelCaseJsonAttribute : ResultFilterAttribute
{
    private static readonly JsonSerializerOptions Options = new(JsonSerializerDefaults.Web);

    public override void OnResultExecuting(ResultExecutingContext context)
    {
        if (context.Result is ObjectResult { Value: not null } result)
        {
            context.Result = new ContentResult
            {
                Content = JsonSerializer.Serialize(result.Value, result.Value.GetType(), Options),
                ContentType = result.Value is ProblemDetails ? "application/problem+json" : "application/json",
                StatusCode = result.StatusCode ?? StatusCodes.Status200OK
            };
        }
    }
}
