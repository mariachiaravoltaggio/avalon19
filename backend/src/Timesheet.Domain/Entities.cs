namespace Timesheet.Domain;

/// <summary>Contratto con un cliente: raccoglie più progetti (es. "Banca Adriatica").</summary>
public class Contract
{
    /// <summary>Codice breve, es. "BAD".</summary>
    public required string Id { get; set; }
    public required string Name { get; set; }
    /// <summary>Sid del responsabile: chi ha canReadContratti/canWriteContratti = OWN e questo sid vede il contratto.</summary>
    public string? Sid { get; set; }
    public List<ContractProject> Projects { get; set; } = [];
}

/// <summary>Progetto: può far parte di più contratti (vedi <see cref="ContractProject"/>).</summary>
public class Project
{
    public required string Id { get; set; }
    /// <summary>Codice breve, es. "BAD-02".</summary>
    public required string Code { get; set; }
    public required string Name { get; set; }
    /// <summary>Colore CSS usato dalla UI (opzionale).</summary>
    public string? Color { get; set; }
    public List<ContractProject> Contracts { get; set; } = [];
}

/// <summary>
/// Un progetto dentro un contratto (molti a molti). Le ore si registrano su questa coppia
/// e i permessi sui contratti valgono per coppia.
/// </summary>
public class ContractProject
{
    public required string ContractId { get; set; }
    public Contract? Contract { get; set; }
    public required string ProjectId { get; set; }
    public Project? Project { get; set; }
}

public class Employee
{
    public int Id { get; set; }
    public required string FirstName { get; set; }
    public required string LastName { get; set; }
    public required string Role { get; set; }
    /// <summary>
    /// Account con cui la persona accede (consulenti): il claim "sub" del token senza il prefisso "EXT//".
    /// Chi accede con l'account di una persona vede e compila solo il proprio timesheet.
    /// </summary>
    public string? Account { get; set; }
    /// <summary>Contratti a cui la persona è assegnata: può lavorare su tutti i loro progetti.</summary>
    public List<EmployeeContract> Contracts { get; set; } = [];
}

/// <summary>Assegnazione persona -> contratto. Le ore della persona si registrano solo sui suoi contratti.</summary>
public class EmployeeContract
{
    public int EmployeeId { get; set; }
    public required string ContractId { get; set; }
    public Contract? Contract { get; set; }
}

/// <summary>Worked = giornata con orari; le altre sono giornate segnate senza orari.</summary>
public enum DayStatus
{
    Worked,
    Present,
    Absent,
    Remote,
    Support
}

/// <summary>Una giornata di una persona. Le giornate senza dati non sono salvate.</summary>
public class WorkDay
{
    public long Id { get; set; }
    public int EmployeeId { get; set; }
    public Employee? Employee { get; set; }
    public DateOnly Date { get; set; }
    public DayStatus Status { get; set; }
    /// <summary>True se la giornata è stata modificata a mano (dalla UI).</summary>
    public bool Edited { get; set; }
    public DateTimeOffset UpdatedAt { get; set; }
    public string? UpdatedBy { get; set; }
    public List<WorkInterval> Intervals { get; set; } = [];
}

/// <summary>
/// Intervallo di lavoro. Se manca progetto, inizio o fine è "incompleto":
/// viene salvato ma non conta nel totale (la UI lo segnala in giallo).
/// Con il progetto c'è sempre il contratto per cui si lavora: la coppia deve esistere in contract_projects.
/// </summary>
public class WorkInterval
{
    public long Id { get; set; }
    public long WorkDayId { get; set; }
    public string? ProjectId { get; set; }
    public Project? Project { get; set; }
    /// <summary>Contratto su cui vanno le ore (null solo se manca anche il progetto).</summary>
    public string? ContractId { get; set; }
    public TimeOnly? Start { get; set; }
    public TimeOnly? End { get; set; }

    public bool HasTimes => Start is not null && End is not null && End > Start;
}
