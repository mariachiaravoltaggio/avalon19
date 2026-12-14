using System.Security.Claims;
using System.Text.Encodings.Web;
using Microsoft.AspNetCore.Authentication;
using Microsoft.Extensions.Options;

namespace Timesheet.Api.Auth;

/// <summary>
/// Solo sviluppo: l'utente è letto dall'header X-Debug-User (es. "editor"), come lo switcher utenti del frontend.
/// Senza header si usa Auth:DevUser. Mai attivo fuori da Development/Testing.
/// </summary>
public class DevUserAuthenticationHandler(IOptionsMonitor<AuthenticationSchemeOptions> options, ILoggerFactory logger, UrlEncoder encoder, IConfiguration config)
    : AuthenticationHandler<AuthenticationSchemeOptions>(options, logger, encoder)
{
    public const string Scheme = "DevUser";
    public const string Header = "X-Debug-User";

    protected override Task<AuthenticateResult> HandleAuthenticateAsync()
    {
        var user = Request.Headers[Header].FirstOrDefault();
        if (string.IsNullOrWhiteSpace(user)) user = config["Auth:DevUser"];
        if (string.IsNullOrWhiteSpace(user)) return Task.FromResult(AuthenticateResult.NoResult());

        var identity = new ClaimsIdentity([new Claim("sub", user), new Claim(ClaimTypes.NameIdentifier, user)], Scheme);
        return Task.FromResult(AuthenticateResult.Success(new AuthenticationTicket(new ClaimsPrincipal(identity), Scheme)));
    }
}
