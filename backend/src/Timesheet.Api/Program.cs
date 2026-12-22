using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.EntityFrameworkCore;
using Microsoft.OpenApi.Models;
using Timesheet.Api.Auth;
using Timesheet.Api.Services;
using Timesheet.Infrastructure;
using Timesheet.Infrastructure.Seed;

var builder = WebApplication.CreateBuilder(args);
var env = builder.Environment;
// X-Debug-User solo in sviluppo e nei test
var devAuth = env.IsDevelopment() || env.IsEnvironment("Testing");

builder.Services.AddTimesheetDatabase(builder.Configuration);
builder.Services.AddHttpContextAccessor();
builder.Services.AddSingleton(TimeProvider.System);
builder.Services.AddScoped<UserScopeProvider>();
builder.Services.AddScoped<TimesheetService>();
builder.Services.AddControllers();

// Autenticazione: JWT (Auth:Authority / Auth:Audience); in sviluppo anche l'header X-Debug-User.
var auth = builder.Services.AddAuthentication(devAuth ? "Smart" : JwtBearerDefaults.AuthenticationScheme)
    .AddJwtBearer(o =>
    {
        o.Authority = builder.Configuration["Auth:Authority"];
        o.Audience = builder.Configuration["Auth:Audience"];
        o.MapInboundClaims = false; // "sub" resta "sub"
        o.RequireHttpsMetadata = !env.IsDevelopment();
    });
if (devAuth)
{
    auth.AddScheme<AuthenticationSchemeOptions, DevUserAuthenticationHandler>(DevUserAuthenticationHandler.Scheme, null)
        .AddPolicyScheme("Smart", "JWT o X-Debug-User", o => o.ForwardDefaultSelector = ctx =>
            ctx.Request.Headers.Authorization.ToString().StartsWith("Bearer ", StringComparison.OrdinalIgnoreCase)
                ? JwtBearerDefaults.AuthenticationScheme
                : DevUserAuthenticationHandler.Scheme);
}
builder.Services.AddAuthorization();

builder.Services.AddCors(o => o.AddDefaultPolicy(p => p
    .WithOrigins(builder.Configuration.GetSection("Cors:Origins").Get<string[]>() ?? ["http://localhost:4200"])
    .AllowAnyHeader().AllowAnyMethod()));

builder.Services.AddEndpointsApiExplorer();
builder.Services.AddSwaggerGen(o =>
{
    o.SwaggerDoc("v1", new OpenApiInfo { Title = "Timesheet API", Version = "v1" });
    o.AddSecurityDefinition("Bearer", new OpenApiSecurityScheme { Type = SecuritySchemeType.Http, Scheme = "bearer", BearerFormat = "JWT" });
    var refs = new List<string> { "Bearer" };
    if (devAuth)
    {
        o.AddSecurityDefinition("DevUser", new OpenApiSecurityScheme
        {
            Type = SecuritySchemeType.ApiKey, In = ParameterLocation.Header, Name = DevUserAuthenticationHandler.Header,
            Description = "Solo sviluppo: admin, editor, viewer oppure claim per esteso (sub=...;canReadContratti=ALL;...)"
        });
        refs.Add("DevUser");
    }
    var requirement = new OpenApiSecurityRequirement();
    foreach (var id in refs)
        requirement[new OpenApiSecurityScheme { Reference = new OpenApiReference { Type = ReferenceType.SecurityScheme, Id = id } }] = [];
    o.AddSecurityRequirement(requirement);
});

var app = builder.Build();

if (env.IsDevelopment())
{
    app.UseSwagger();
    app.UseSwaggerUI();
    // crea/aggiorna lo schema e carica i dati demo se il database è vuoto
    using var scope = app.Services.CreateScope();
    var db = scope.ServiceProvider.GetRequiredService<TimesheetDbContext>();
    await db.Database.MigrateAsync();
    await DatabaseSeeder.SeedAsync(db, DateOnly.FromDateTime(DateTime.Today));
}

app.UseCors();
app.UseAuthentication();
app.UseAuthorization();

app.MapGet("/", () => Results.Redirect("/swagger")).ExcludeFromDescription();
app.MapControllers();

app.Run();

public partial class Program;
