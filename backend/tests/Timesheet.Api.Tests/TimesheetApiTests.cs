using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using Microsoft.EntityFrameworkCore;
using Timesheet.Api.Contracts;
using Timesheet.Domain;

namespace Timesheet.Api.Tests;

public class TimesheetApiTests : IAsyncLifetime
{
    private const string Date = "2026-12-01";
    private readonly TimesheetApiFactory _factory = new();

    // Silvia Moretti (18) lavora su P7 (BAD, non tra i contratti del sid di "editor") e P2 (ACM).
    // Sara Romano (4) lavora su P20, che è sia su GSL sia su CVR: "contracts" vede solo la parte CVR.
    public Task InitializeAsync() => _factory.InitializeAsync(
        new WorkDay
        {
            EmployeeId = 18,
            Date = new DateOnly(2026, 12, 1),
            Status = DayStatus.Worked,
            Intervals =
            [
                new WorkInterval { ProjectId = "P7", ContractId = "BAD", Start = new TimeOnly(9, 0), End = new TimeOnly(13, 0) },
                new WorkInterval { ProjectId = "P2", ContractId = "ACM", Start = new TimeOnly(14, 0), End = new TimeOnly(18, 0) }
            ]
        },
        new WorkDay
        {
            EmployeeId = 4,
            Date = new DateOnly(2026, 12, 1),
            Status = DayStatus.Worked,
            Intervals =
            [
                new WorkInterval { ProjectId = "P20", ContractId = "GSL", Start = new TimeOnly(9, 0), End = new TimeOnly(12, 0) },
                new WorkInterval { ProjectId = "P20", ContractId = "CVR", Start = new TimeOnly(14, 0), End = new TimeOnly(16, 0) }
            ]
        });

    public Task DisposeAsync()
    {
        _factory.Dispose();
        return Task.CompletedTask;
    }

    private static SaveDayRequest Worked(params (string Project, string Start, string End)[] intervals) =>
        new("worked", intervals.Select(i => new IntervalDto(i.Project, null, i.Start, i.End)).ToList());

    private static SaveDayRequest WorkedOn(params (string Contract, string Project, string Start, string End)[] intervals) =>
        new("worked", intervals.Select(i => new IntervalDto(i.Project, i.Contract, i.Start, i.End)).ToList());

    private async Task<DayDto?> DayAsync(string user, int employeeId = 18)
    {
        var month = await _factory.As(user).GetFromJsonAsync<MonthTimesheetDto>("/api/timesheet/months/2026-12");
        return month!.Employees.Single(e => e.EmployeeId == employeeId).Days.SingleOrDefault(d => d.Date == Date);
    }

    [Fact]
    public async Task Me_returns_role_in_lowercase()
    {
        var json = await _factory.As("viewer").GetStringAsync("/api/timesheet/me");
        var me = JsonDocument.Parse(json).RootElement;
        Assert.Equal("consultant", me.GetProperty("role").GetString());
        Assert.Equal("Paolo Verdi", me.GetProperty("name").GetString());
        Assert.True(me.GetProperty("canWrite").GetBoolean());
        Assert.Equal(21, me.GetProperty("employeeId").GetInt32());
    }

    [Fact]
    public async Task Unknown_user_is_forbidden()
    {
        var response = await _factory.As("nobody").GetAsync("/api/timesheet/me");
        Assert.Equal(HttpStatusCode.Forbidden, response.StatusCode);
    }

    [Fact]
    public async Task Consultant_not_in_employees_is_forbidden()
    {
        var response = await _factory.As("consultant-unknown").GetAsync("/api/timesheet/me");
        Assert.Equal(HttpStatusCode.Forbidden, response.StatusCode);
    }

    [Fact]
    public async Task Consultant_without_write_claim_is_read_only()
    {
        var me = JsonDocument.Parse(await _factory.As("consultant-ro").GetStringAsync("/api/timesheet/me")).RootElement;
        Assert.False(me.GetProperty("canWrite").GetBoolean());
        var response = await _factory.As("consultant-ro").PutAsJsonAsync($"/api/timesheet/employees/21/days/{Date}", WorkedOn(("BAD", "P5", "09:00", "13:00")));
        Assert.Equal(HttpStatusCode.Forbidden, response.StatusCode);
    }

    [Fact]
    public async Task Missing_user_is_unauthorized()
    {
        var response = await _factory.CreateClient().GetAsync("/api/timesheet/me");
        Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
    }

    [Fact]
    public async Task Admin_sees_all_projects_and_employees()
    {
        var total = await _factory.QueryAsync(db => db.Projects.CountAsync());
        var projects = await _factory.As("admin").GetFromJsonAsync<List<ProjectDto>>("/api/timesheet/projects");
        var employees = await _factory.As("admin").GetFromJsonAsync<List<EmployeeDto>>("/api/timesheet/employees");
        Assert.Equal(total, projects!.Count);
        Assert.Equal(21, employees!.Count);
    }

    [Fact]
    public async Task Own_sees_the_contracts_with_his_sid()
    {
        // editor: sid dei contratti ACM, FNR, GSL, LGI, MML, EVR
        var projects = await _factory.As("editor").GetFromJsonAsync<List<ProjectDto>>("/api/timesheet/projects");
        Assert.DoesNotContain(projects!, p => p.Id is "P7" or "P34");
        Assert.Equal(["GSL"], projects!.Single(p => p.Id == "P20").ContractIds);
        Assert.Equal(["ACM", "EVR", "LGI"], projects!.Single(p => p.Id == "P31").ContractIds.Order());
    }

    [Fact]
    public async Task Project_list_filters_the_projects_of_his_contracts()
    {
        var projects = await _factory.As("project").GetFromJsonAsync<List<ProjectDto>>("/api/timesheet/projects");
        var only = Assert.Single(projects!);
        Assert.Equal(("P5", "BAD"), (only.Id, Assert.Single(only.ContractIds)));
    }

    [Fact]
    public async Task Read_all_wins_over_the_project_list()
    {
        var total = await _factory.QueryAsync(db => db.Projects.CountAsync());
        var projects = await _factory.As("all-wins").GetFromJsonAsync<List<ProjectDto>>("/api/timesheet/projects");
        Assert.Equal(total, projects!.Count);
    }

    [Fact]
    public async Task Own_without_sid_sees_nothing()
    {
        Assert.Empty((await _factory.As("no-sid").GetFromJsonAsync<List<ProjectDto>>("/api/timesheet/projects"))!);
        Assert.Empty((await _factory.As("no-sid").GetFromJsonAsync<List<EmployeeDto>>("/api/timesheet/employees"))!);
    }

    [Fact]
    public async Task Admin_role_and_name_come_from_the_claims()
    {
        var me = JsonDocument.Parse(await _factory.As("admin").GetStringAsync("/api/timesheet/me")).RootElement;
        Assert.Equal(("anna.conti", "Anna Conti", "admin"), (me.GetProperty("id").GetString(), me.GetProperty("name").GetString(), me.GetProperty("role").GetString()));
        Assert.Equal(JsonValueKind.Null, me.GetProperty("employeeId").ValueKind);
    }

    [Fact]
    public async Task Contracts_user_sees_only_granted_contracts()
    {
        var contracts = await _factory.As("contracts").GetFromJsonAsync<List<ContractDto>>("/api/timesheet/contracts");
        Assert.Equal(["BAD", "CVR", "INT"], contracts!.Select(c => c.Id).Order());
    }

    [Fact]
    public async Task Consultant_sees_only_himself()
    {
        var employees = await _factory.As("viewer").GetFromJsonAsync<List<EmployeeDto>>("/api/timesheet/employees");
        var month = await _factory.As("viewer").GetFromJsonAsync<MonthTimesheetDto>("/api/timesheet/months/2026-12");
        Assert.Equal(21, Assert.Single(employees!).Id);
        Assert.Equal(21, Assert.Single(month!.Employees).EmployeeId);
    }

    [Fact]
    public async Task Person_user_sees_all_projects_of_the_contracts_he_works_on()
    {
        // Paolo Verdi (21) è assegnato ai contratti BAD, CVR, INT: vede tutti i loro progetti
        var contracts = await _factory.As("viewer").GetFromJsonAsync<List<ContractDto>>("/api/timesheet/contracts");
        var projects = await _factory.As("viewer").GetFromJsonAsync<List<ProjectDto>>("/api/timesheet/projects");
        Assert.Equal(["BAD", "CVR", "INT"], contracts!.Select(c => c.Id).Order());
        Assert.Contains(projects!, p => p.Id == "P6"); // BAD, non assegnato a lui
        Assert.DoesNotContain(projects!, p => p.Id == "P1"); // solo ACM
        Assert.Equal(["INT"], projects!.Single(p => p.Id == "P16").ContractIds); // FNR non visibile
        Assert.Equal(["BAD", "CVR", "INT"], projects!.Single(p => p.Id == "P34").ContractIds);
    }

    [Fact]
    public async Task Restricted_intervals_are_masked()
    {
        var day = await DayAsync("editor");
        var restricted = Assert.Single(day!.Intervals, i => i.Restricted == true);
        Assert.Null(restricted.ProjectId);
        Assert.Equal(("09:00", "13:00"), (restricted.Start, restricted.End));
        Assert.Contains(day.Intervals, i => i.ProjectId == "P2");

        var adminDay = await DayAsync("admin");
        Assert.All(adminDay!.Intervals, i => Assert.Null(i.Restricted));
    }

    [Fact]
    public async Task Overlap_with_restricted_interval_returns_409_with_ranges_only()
    {
        var response = await _factory.As("editor").PutAsJsonAsync($"/api/timesheet/employees/18/days/{Date}", Worked(("P2", "12:00", "15:00")));
        Assert.Equal(HttpStatusCode.Conflict, response.StatusCode);
        var body = await response.Content.ReadAsStringAsync();
        var conflict = JsonSerializer.Deserialize<ConflictDto>(body, new JsonSerializerOptions(JsonSerializerDefaults.Web))!;
        Assert.Equal([new TimeRangeDto("09:00", "13:00")], conflict.Occupied);
        Assert.DoesNotContain("P7", body);
    }

    [Fact]
    public async Task Marking_presence_over_restricted_interval_returns_409()
    {
        var response = await _factory.As("editor").PutAsJsonAsync($"/api/timesheet/employees/18/days/{Date}", new SaveDayRequest("present", []));
        Assert.Equal(HttpStatusCode.Conflict, response.StatusCode);
    }

    [Fact]
    public async Task Save_keeps_restricted_intervals()
    {
        var response = await _factory.As("editor").PutAsJsonAsync($"/api/timesheet/employees/18/days/{Date}", Worked(("P2", "14:00", "17:00")));
        response.EnsureSuccessStatusCode();

        var day = await DayAsync("admin");
        Assert.True(day!.Edited);
        Assert.Equal(
            ["P2 14:00-17:00", "P7 09:00-13:00"],
            day.Intervals.Select(i => $"{i.ProjectId} {i.Start}-{i.End}").Order());
    }

    [Fact]
    public async Task Reset_keeps_restricted_intervals()
    {
        var response = await _factory.As("editor").DeleteAsync($"/api/timesheet/employees/18/days/{Date}");
        Assert.Equal(HttpStatusCode.NoContent, response.StatusCode);
        var day = await DayAsync("admin");
        Assert.Equal("P7", Assert.Single(day!.Intervals).ProjectId);
    }

    [Fact]
    public async Task Admin_can_replace_everything_and_empty_day_is_removed()
    {
        var client = _factory.As("admin");
        (await client.PutAsJsonAsync($"/api/timesheet/employees/18/days/{Date}", new SaveDayRequest("worked", []))).EnsureSuccessStatusCode();
        Assert.Null(await DayAsync("admin"));
    }

    [Fact]
    public async Task Read_only_user_cannot_write()
    {
        var response = await _factory.As("reader").PutAsJsonAsync($"/api/timesheet/employees/18/days/{Date}", Worked(("P2", "09:00", "13:00")));
        Assert.Equal(HttpStatusCode.Forbidden, response.StatusCode);
    }

    [Fact]
    public async Task Person_user_can_write_only_his_own_days()
    {
        var client = _factory.As("viewer");
        // P34 è su INT, BAD e CVR: il contratto va indicato
        (await client.PutAsJsonAsync($"/api/timesheet/employees/21/days/{Date}", WorkedOn(("BAD", "P5", "09:00", "13:00"), ("CVR", "P34", "14:00", "18:00")))).EnsureSuccessStatusCode();
        var day = await DayAsync("viewer", employeeId: 21);
        Assert.Equal(["BAD", "CVR"], day!.Intervals.Select(i => i.ContractId).ToArray());

        var other = await client.PutAsJsonAsync($"/api/timesheet/employees/18/days/{Date}", Worked(("P2", "09:00", "13:00")));
        Assert.Equal(HttpStatusCode.Forbidden, other.StatusCode);
    }

    [Fact]
    public async Task Writing_a_hidden_employee_is_forbidden()
    {
        // contracts (BAD, CVR, INT) non vede chi lavora solo su altri contratti
        var visible = (await _factory.As("contracts").GetFromJsonAsync<List<EmployeeDto>>("/api/timesheet/employees"))!.Select(e => e.Id).ToHashSet();
        var hidden = Enumerable.Range(1, 21).First(id => !visible.Contains(id));
        var response = await _factory.As("contracts").PutAsJsonAsync($"/api/timesheet/employees/{hidden}/days/{Date}", new SaveDayRequest("present", []));
        Assert.Equal(HttpStatusCode.Forbidden, response.StatusCode);
    }

    [Fact]
    public async Task Invalid_intervals_return_400()
    {
        var client = _factory.As("admin");
        var reversed = await client.PutAsJsonAsync($"/api/timesheet/employees/18/days/{Date}", Worked(("P2", "15:00", "14:00")));
        var overlapping = await client.PutAsJsonAsync($"/api/timesheet/employees/18/days/{Date}", Worked(("P2", "09:00", "12:00"), ("P7", "11:00", "13:00")));
        var badStatus = await client.PutAsJsonAsync($"/api/timesheet/employees/18/days/{Date}", new SaveDayRequest("holiday", []));
        Assert.Equal(HttpStatusCode.BadRequest, reversed.StatusCode);
        Assert.Equal(HttpStatusCode.BadRequest, overlapping.StatusCode);
        Assert.Equal(HttpStatusCode.BadRequest, badStatus.StatusCode);
    }

    [Fact]
    public async Task Incomplete_interval_is_saved()
    {
        var client = _factory.As("admin");
        (await client.PutAsJsonAsync($"/api/timesheet/employees/18/days/{Date}", Worked(("P2", "09:00", "")))).EnsureSuccessStatusCode();
        var interval = Assert.Single((await DayAsync("admin"))!.Intervals);
        Assert.Equal(("P2", "09:00", (string?)null), (interval.ProjectId, interval.Start, interval.End));
    }

    [Fact]
    public async Task Bulk_is_all_or_nothing()
    {
        var request = new BulkSaveRequest(
        [
            new BulkSaveEntryDto(18, "2026-12-02", "worked", [new IntervalDto("P2", null, "09:00", "13:00")]),
            new BulkSaveEntryDto(18, Date, "worked", [new IntervalDto("P2", null, "09:00", "13:00")])
        ]);
        var response = await _factory.As("editor").PostAsJsonAsync("/api/timesheet/days/bulk", request);
        Assert.Equal(HttpStatusCode.Conflict, response.StatusCode);
        var conflict = (await response.Content.ReadFromJsonAsync<ConflictDto>())!;
        Assert.Equal(Date, Assert.Single(conflict.Days!).Date);
        Assert.Equal(0, await _factory.QueryAsync(db => db.WorkDays.CountAsync(d => d.Date == new DateOnly(2026, 12, 2))));

        var ok = await _factory.As("editor").PostAsJsonAsync("/api/timesheet/days/bulk", new BulkSaveRequest([request.Entries[0]]));
        Assert.Equal(1, (await ok.Content.ReadFromJsonAsync<BulkSaveResponse>())!.Saved);
    }

    // ------------------------------------------------------------------ progetti su più contratti

    [Fact]
    public async Task Project_lists_only_visible_contracts()
    {
        var admin = await _factory.As("admin").GetFromJsonAsync<List<ProjectDto>>("/api/timesheet/projects");
        Assert.Equal(["BAD", "CVR", "INT"], admin!.Single(p => p.Id == "P34").ContractIds);

        // "contracts" (BAD, CVR, INT): P20 solo per CVR, P31 (EVR, ACM, LGI) per niente
        var user = await _factory.As("contracts").GetFromJsonAsync<List<ProjectDto>>("/api/timesheet/projects");
        Assert.Equal(["CVR"], user!.Single(p => p.Id == "P20").ContractIds);
        Assert.DoesNotContain(user!, p => p.Id == "P31");
    }

    [Fact]
    public async Task Hours_on_a_contract_without_claim_are_masked()
    {
        var day = await DayAsync("contracts", employeeId: 4);
        var visible = Assert.Single(day!.Intervals, i => i.Restricted is null);
        Assert.Equal(("P20", "CVR", "14:00"), (visible.ProjectId, visible.ContractId, visible.Start));
        var hidden = Assert.Single(day.Intervals, i => i.Restricted == true);
        Assert.Equal(((string?)null, (string?)null, "09:00"), (hidden.ProjectId, hidden.ContractId, hidden.Start));
    }

    [Fact]
    public async Task Writing_on_a_contract_without_claim_is_forbidden()
    {
        var response = await _factory.As("contracts").PutAsJsonAsync($"/api/timesheet/employees/4/days/{Date}", WorkedOn(("GSL", "P20", "14:00", "16:00")));
        Assert.Equal(HttpStatusCode.Forbidden, response.StatusCode);
    }

    [Fact]
    public async Task Save_keeps_hours_of_other_contracts_of_the_same_project()
    {
        var response = await _factory.As("contracts").PutAsJsonAsync($"/api/timesheet/employees/4/days/{Date}", WorkedOn(("CVR", "P20", "13:00", "17:00")));
        response.EnsureSuccessStatusCode();
        var day = await DayAsync("admin", employeeId: 4);
        Assert.Equal(
            ["CVR P20 13:00-17:00", "GSL P20 09:00-12:00"],
            day!.Intervals.Select(i => $"{i.ContractId} {i.ProjectId} {i.Start}-{i.End}").Order());
    }

    [Fact]
    public async Task Contract_is_inferred_when_the_project_has_only_one()
    {
        (await _factory.As("admin").PutAsJsonAsync($"/api/timesheet/employees/18/days/{Date}", Worked(("P2", "09:00", "12:00")))).EnsureSuccessStatusCode();
        Assert.Equal("ACM", Assert.Single((await DayAsync("admin"))!.Intervals).ContractId);
    }

    [Fact]
    public async Task Contract_is_required_when_the_project_has_more_than_one()
    {
        var response = await _factory.As("admin").PutAsJsonAsync($"/api/timesheet/employees/4/days/{Date}", Worked(("P20", "09:00", "12:00")));
        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
    }

    [Fact]
    public async Task Project_outside_the_contract_returns_400()
    {
        var response = await _factory.As("admin").PutAsJsonAsync($"/api/timesheet/employees/18/days/{Date}", WorkedOn(("BAD", "P2", "09:00", "12:00")));
        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
    }

    [Fact]
    public async Task Contract_users_see_only_the_visible_contracts_of_people()
    {
        // Sara Romano (4) è assegnata a CVR, INT, GSL; "contracts" vede BAD, CVR, INT
        var employees = await _factory.As("contracts").GetFromJsonAsync<List<EmployeeDto>>("/api/timesheet/employees");
        Assert.Equal(["CVR", "INT"], employees!.Single(e => e.Id == 4).ContractIds);
        // Silvia Moretti (18): BAD, ACM -> visibile per BAD
        Assert.Equal(["BAD"], employees!.Single(e => e.Id == 18).ContractIds);
        // Federico Giordano (15): solo EVR -> non visibile
        Assert.DoesNotContain(employees!, e => e.Id == 15);
    }

    // ------------------------------------------------------------------ persone assegnate ai contratti

    [Fact]
    public async Task Hours_on_a_contract_not_assigned_to_the_person_return_400()
    {
        // Silvia Moretti (18) è assegnata a BAD e ACM: anche l'admin non può registrarle ore su CVR
        var response = await _factory.As("admin").PutAsJsonAsync($"/api/timesheet/employees/18/days/{Date}", WorkedOn(("CVR", "P9", "09:00", "12:00")));
        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        var withoutContract = await _factory.As("admin").PutAsJsonAsync($"/api/timesheet/employees/18/days/{Date}", Worked(("P9", "09:00", "12:00")));
        Assert.Equal(HttpStatusCode.BadRequest, withoutContract.StatusCode);
    }

    [Fact]
    public async Task Contract_is_inferred_among_the_contracts_of_the_person()
    {
        // P16 è su FNR e INT; Paolo Verdi (21) è assegnato solo a INT dei due
        (await _factory.As("viewer").PutAsJsonAsync($"/api/timesheet/employees/21/days/{Date}", Worked(("P16", "09:00", "12:00")))).EnsureSuccessStatusCode();
        Assert.Equal("INT", Assert.Single((await DayAsync("viewer", employeeId: 21))!.Intervals).ContractId);
    }

    // ------------------------------------------------------------------ lettura ALL, scrittura OWN

    [Fact]
    public async Task Read_all_write_own_sees_everything_but_writes_only_its_contracts()
    {
        // "mixed" legge tutto e scrive solo sui contratti del suo sid (ACM sì, BAD no); Silvia (18) ha P7 su BAD 09-13 e P2 su ACM 14-18
        var day = await DayAsync("mixed");
        Assert.All(day!.Intervals, i => Assert.Null(i.Restricted));

        // P7 rimandato uguale (come fa la UI) e P2 modificato: ok, P7 resta com'era
        var ok = await _factory.As("mixed").PutAsJsonAsync($"/api/timesheet/employees/18/days/{Date}",
            WorkedOn(("BAD", "P7", "09:00", "13:00"), ("ACM", "P2", "14:00", "17:00")));
        ok.EnsureSuccessStatusCode();
        Assert.Equal(["P2 14:00-17:00", "P7 09:00-13:00"], (await DayAsync("admin"))!.Intervals.Select(i => $"{i.ProjectId} {i.Start}-{i.End}").Order());

        // P7 modificato: 403
        var changed = await _factory.As("mixed").PutAsJsonAsync($"/api/timesheet/employees/18/days/{Date}",
            WorkedOn(("BAD", "P7", "09:00", "12:00"), ("ACM", "P2", "14:00", "17:00")));
        Assert.Equal(HttpStatusCode.Forbidden, changed.StatusCode);

        // svuotando la giornata P7 resta
        (await _factory.As("mixed").DeleteAsync($"/api/timesheet/employees/18/days/{Date}")).EnsureSuccessStatusCode();
        Assert.Equal("P7", Assert.Single((await DayAsync("admin"))!.Intervals).ProjectId);
    }

    [Fact]
    public async Task Updated_by_is_the_subject_of_the_token()
    {
        (await _factory.As("viewer").PutAsJsonAsync($"/api/timesheet/employees/21/days/{Date}", WorkedOn(("BAD", "P5", "09:00", "13:00")))).EnsureSuccessStatusCode();
        var by = await _factory.QueryAsync(db => db.WorkDays.Where(d => d.EmployeeId == 21).Select(d => d.UpdatedBy).SingleAsync());
        Assert.Equal("EXT//U0021", by);
    }
}
