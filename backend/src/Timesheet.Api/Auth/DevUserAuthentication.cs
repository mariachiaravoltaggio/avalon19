using System.Security.Claims;
using System.Text.Encodings.Web;
using Microsoft.AspNetCore.Authentication;
using Microsoft.Extensions.Options;

namespace Timesheet.Api.Auth;

/// <summary>
/// Solo sviluppo: i claim dell'utente sono presi dall'header X-Debug-User, come lo switcher utenti del frontend.
/// Il valore è un utente demo (admin, editor, viewer) oppure i claim scritti per esteso:
/// <c>sub=mario.rossi;sid=S-1-5-21-1000-1001;canReadContratti=OWN;canWriteContratti=OWN;Progetti=ALL</c>
/// ("sid" è abbreviazione di http://schemas.xmlsoap.org/ws/2005/05/identity/claims/sid).
/// Senza header si usa Auth:DevUser. Mai attivo fuori da Development/Testing.
/// </summary>
public class DevUserAuthenticationHandler(IOptionsMonitor<AuthenticationSchemeOptions> options, ILoggerFactory logger, UrlEncoder encoder, IConfiguration config)
    : AuthenticationHandler<AuthenticationSchemeOptions>(options, logger, encoder)
{
    public const string Scheme = "DevUser";
    public const string Header = "X-Debug-User";

    /// <summary>Utenti demo, con i claim che arriverebbero dal token.</summary>
    public static readonly IReadOnlyDictionary<string, string> Users = new Dictionary<string, string>(StringComparer.OrdinalIgnoreCase)
    {
        // vede e modifica tutto
        ["admin"] = "sub=anna.conti;name=Anna Conti;canReadContratti=ALL;canWriteContratti=ALL",
        // responsabile dei contratti con sid S-1-5-21-1000-1002 (ACM, FNR, GSL, LGI, MML, EVR), tutti i loro progetti
        ["editor"] = "sub=marco.neri;name=Marco Neri;sid=S-1-5-21-1000-1002;canReadContratti=OWN;canWriteContratti=OWN;Progetti=ALL",
        // consulente Paolo Verdi (employees.account = U0021): solo il proprio timesheet
        ["viewer"] = "sub=EXT//U0021;canReadContratti=OWN;canWriteContratti=OWN"
    };

    protected override Task<AuthenticateResult> HandleAuthenticateAsync()
    {
        var user = Request.Headers[Header].FirstOrDefault();
        if (string.IsNullOrWhiteSpace(user)) user = config["Auth:DevUser"];
        if (string.IsNullOrWhiteSpace(user)) return Task.FromResult(AuthenticateResult.NoResult());

        var identity = new ClaimsIdentity(Claims(user), Scheme);
        return Task.FromResult(AuthenticateResult.Success(new AuthenticationTicket(new ClaimsPrincipal(identity), Scheme)));
    }

    /// <summary>Claim di un utente demo, dei claim per esteso (chiave=valore;...) o di un sub senza permessi.</summary>
    public static IEnumerable<Claim> Claims(string user)
    {
        if (Users.TryGetValue(user, out var known)) user = known;
        if (!user.Contains('=')) return [new Claim(TimesheetClaims.Subject, user)];
        return user.Split(';', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries)
            .Select(pair => pair.Split('=', 2))
            .Where(kv => kv.Length == 2)
            .Select(kv => new Claim(kv[0].Trim() is "sid" ? TimesheetClaims.Sid : kv[0].Trim(), kv[1].Trim()));
    }
}
