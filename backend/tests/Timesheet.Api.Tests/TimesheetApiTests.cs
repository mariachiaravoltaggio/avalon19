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

    // Silvia Moretti (18) lavora su P7 (escluso per "editor") e P2.
    public Task InitializeAsync() => _factory.InitializeAsync(new WorkDay
    {
        EmployeeId = 18,
        Date = new DateOnly(2026, 12, 1),
        Status = DayStatus.Worked,
        Intervals =
        [
            new WorkInterval { ProjectId = "P7", Start = new TimeOnly(9, 0), End = new TimeOnly(13, 0) },
            new WorkInterval { ProjectId = "P2", Start = new TimeOnly(14, 0), End = new TimeOnly(18, 0) }
        ]
    });

    public Task DisposeAsync()
    {
        _factory.Dispose();
        return Task.CompletedTask;
    }

    private static SaveDayRequest Worked(params (string Project, string Start, string End)[] intervals) =>
        new("worked", intervals.Select(i => new IntervalDto(i.Project, i.Start, i.End)).ToList());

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
        Assert.False(me.GetProperty("canWrite").GetBoolean());
        Assert.Equal(21, me.GetProperty("employeeId").GetInt32());
    }

    [Fact]
    public async Task Unknown_user_is_forbidden()
    {
        var response = await _factory.As("nobody").GetAsync("/api/timesheet/me");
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
    public async Task Editor_does_not_see_denied_projects()
    {
        var projects = await _factory.As("editor").GetFromJsonAsync<List<ProjectDto>>("/api/timesheet/projects");
        var employees = await _factory.As("editor").GetFromJsonAsync<List<EmployeeDto>>("/api/timesheet/employees");
        Assert.DoesNotContain(projects!, p => p.Id is "P7" or "P8" or "P30");
        Assert.DoesNotContain(employees!.SelectMany(e => e.ProjectIds), p => p is "P7" or "P8" or "P30");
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
        var response = await _factory.As("viewer").PutAsJsonAsync($"/api/timesheet/employees/21/days/{Date}", Worked(("P5", "09:00", "13:00")));
        Assert.Equal(HttpStatusCode.Forbidden, response.StatusCode);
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
            new BulkSaveEntryDto(18, "2026-12-02", "worked", [new IntervalDto("P2", "09:00", "13:00")]),
            new BulkSaveEntryDto(18, Date, "worked", [new IntervalDto("P2", "09:00", "13:00")])
        ]);
        var response = await _factory.As("editor").PostAsJsonAsync("/api/timesheet/days/bulk", request);
        Assert.Equal(HttpStatusCode.Conflict, response.StatusCode);
        var conflict = (await response.Content.ReadFromJsonAsync<ConflictDto>())!;
        Assert.Equal(Date, Assert.Single(conflict.Days!).Date);
        Assert.Equal(0, await _factory.QueryAsync(db => db.WorkDays.CountAsync(d => d.Date == new DateOnly(2026, 12, 2))));

        var ok = await _factory.As("editor").PostAsJsonAsync("/api/timesheet/days/bulk", new BulkSaveRequest([request.Entries[0]]));
        Assert.Equal(1, (await ok.Content.ReadFromJsonAsync<BulkSaveResponse>())!.Saved);
    }
}
