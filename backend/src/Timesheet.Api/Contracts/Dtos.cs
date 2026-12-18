// JSON scambiati con il frontend: corrispondono 1:1 a src/app/apps/timesheet/models/timesheet.dto.ts.
// Convenzioni: date "yyyy-MM-dd", mese "yyyy-MM", orari "HH:mm"; enum in minuscolo ("worked", "admin").
using System.Text.Json.Serialization;

namespace Timesheet.Api.Contracts;

public record CurrentUserDto(string Id, string Name, string Role, bool CanWrite, int? EmployeeId);

public record ContractDto(string Id, string Name);

/// <summary>ContractIds: i contratti del progetto visibili all'utente (almeno uno).</summary>
public record ProjectDto(string Id, string Code, string Name, IReadOnlyList<string> ContractIds, string? Color);

/// <summary>ContractIds: contratti assegnati alla persona (solo quelli visibili all'utente).</summary>
public record EmployeeDto(int Id, string FirstName, string LastName, string Role, IReadOnlyList<string> ContractIds);

/// <summary>
/// Intervallo. Incompleto se manca progetto, inizio o fine. ContractId = contratto su cui vanno le ore:
/// obbligatorio con il progetto, salvo che l'utente veda il progetto su un solo contratto (allora lo ricava il server).
/// Restricted = coppia contratto+progetto senza claim: projectId e contractId null, solo gli orari (mai inviato dal client).
/// </summary>
public record IntervalDto(string? ProjectId, string? ContractId, string? Start, string? End,
    [property: JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)] bool? Restricted = null);

public record DayDto(string Date, string Status, IReadOnlyList<IntervalDto> Intervals, bool Edited);

public record EmployeeMonthDto(int EmployeeId, IReadOnlyList<DayDto> Days);

public record MonthTimesheetDto(string Month, IReadOnlyList<EmployeeMonthDto> Employees);

public record SaveDayRequest(string Status, IReadOnlyList<IntervalDto>? Intervals);

public record BulkSaveEntryDto(int EmployeeId, string Date, string Status, IReadOnlyList<IntervalDto>? Intervals);

public record BulkSaveRequest(IReadOnlyList<BulkSaveEntryDto> Entries);

public record BulkSaveResponse(int Saved);

public record TimeRangeDto(string Start, string End);

public record ConflictDayDto(int EmployeeId, string Date, IReadOnlyList<TimeRangeDto> Occupied);

/// <summary>Body della 409: solo le fasce orarie, mai il progetto che le occupa.</summary>
public record ConflictDto(string Message, IReadOnlyList<TimeRangeDto> Occupied,
    [property: JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)] IReadOnlyList<ConflictDayDto>? Days = null);
