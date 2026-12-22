using System.Security.Claims;
using System.Text.Json;

namespace Timesheet.Api.Auth;

/// <summary>
/// Claim del token usati dal timesheet. Gli utenti non sono salvati nel database:
/// i permessi arrivano tutti dal token, solo i consulenti esistono come persone (employees.account).
/// <list type="bullet">
/// <item><c>sub</c>: utente; per i consulenti "EXT//" + account della persona.</item>
/// <item><c>canReadContratti</c> / <c>canWriteContratti</c>: ALL = tutti i contratti e tutti i progetti (vince su Progetti);
/// OWN = i contratti con contracts.sid uguale al claim sid (consulente: i contratti a cui è assegnato).
/// Senza canWriteContratti l'utente è in sola lettura; senza canReadContratti non accede.</item>
/// <item><c>sid</c> (<see cref="ClaimTypes.Sid"/>): per OWN, chiave dei contratti dell'utente.</item>
/// <item><c>Progetti</c>: per OWN, ALL oppure la lista dei progetti (id, codice o nome) visibili nei contratti dell'utente.
/// Un claim per valore, valori separati da virgola oppure array JSON.</item>
/// </list>
/// </summary>
public static class TimesheetClaims
{
    public const string Subject = "sub";
    /// <summary>http://schemas.xmlsoap.org/ws/2005/05/identity/claims/sid</summary>
    public const string Sid = ClaimTypes.Sid;
    public const string CanRead = "canReadContratti";
    public const string CanWrite = "canWriteContratti";
    public const string Projects = "Progetti";
    /// <summary>Prefisso del sub dei consulenti: il resto è employees.account.</summary>
    public const string ExternalPrefix = "EXT//";

    public const string All = "ALL";
    public const string Own = "OWN";

    public static string? SubjectOf(ClaimsPrincipal? principal) =>
        principal?.FindFirstValue(Subject) ?? principal?.FindFirstValue(ClaimTypes.NameIdentifier);

    /// <summary>Account della persona: il sub senza "EXT//".</summary>
    public static string AccountOf(string subject) =>
        subject.StartsWith(ExternalPrefix, StringComparison.OrdinalIgnoreCase) ? subject[ExternalPrefix.Length..] : subject;

    /// <summary>ALL, OWN oppure null (claim assente o valore sconosciuto).</summary>
    public static string? Level(ClaimsPrincipal principal, string type)
    {
        var values = Values(principal, type);
        if (values.Contains(All, StringComparer.OrdinalIgnoreCase)) return All;
        if (values.Contains(Own, StringComparer.OrdinalIgnoreCase)) return Own;
        return null;
    }

    /// <summary>Valori di un claim: più claim con lo stesso nome, valori separati da , ; | oppure array JSON.</summary>
    public static IReadOnlyList<string> Values(ClaimsPrincipal principal, string type) =>
        principal.FindAll(c => string.Equals(c.Type, type, StringComparison.OrdinalIgnoreCase))
            .SelectMany(c => Split(c.Value))
            .Distinct(StringComparer.OrdinalIgnoreCase)
            .ToList();

    private static IEnumerable<string> Split(string value)
    {
        value = value.Trim();
        if (value.StartsWith('['))
        {
            try { return JsonSerializer.Deserialize<string[]>(value)?.Select(v => v.Trim()).Where(v => v.Length > 0) ?? []; }
            catch (JsonException) { /* non è JSON: separatori */ }
        }
        return value.Split([',', ';', '|'], StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries);
    }

    /// <summary>Nome da mostrare: claim name, oppure nome e cognome, oppure il sub.</summary>
    public static string DisplayName(ClaimsPrincipal principal, string subject)
    {
        var name = principal.FindFirstValue("name") ?? principal.FindFirstValue(ClaimTypes.Name);
        if (!string.IsNullOrWhiteSpace(name)) return name;
        var full = $"{principal.FindFirstValue("given_name")} {principal.FindFirstValue("family_name")}".Trim();
        return full.Length > 0 ? full : subject;
    }
}
