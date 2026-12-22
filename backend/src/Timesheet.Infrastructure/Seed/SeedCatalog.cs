// Dati iniziali: gli stessi dei mock Angular (public/mock/timesheet).
namespace Timesheet.Infrastructure.Seed;

internal static class SeedCatalog
{
    public static readonly (string Id, string Name)[] Contracts =
    [
        ("ACM", "Acme Retail"),
        ("BAD", "Banca Adriatica"),
        ("CVR", "Comune di Verona"),
        ("FNR", "Ferrovie Nord"),
        ("GSL", "Gruppo Salute"),
        ("LGI", "Logistica Italia"),
        ("MML", "Moda Milano"),
        ("EVR", "Energia Verde"),
        ("INT", "Interno")
    ];

    /// <summary>Progetti con i loro contratti: P16, P20, P31 e P34 sono su più contratti.</summary>
    public static readonly (string Id, string Code, string Name, string[] ContractIds, string Color)[] Projects =
    [
        ("P1", "ACM-01", "Portale Clienti", ["ACM"], "hsl(0 65% 50%)"),
        ("P2", "ACM-02", "E-commerce B2C", ["ACM"], "hsl(137 65% 50%)"),
        ("P3", "ACM-03", "App Fidelity", ["ACM"], "hsl(274 65% 50%)"),
        ("P4", "ACM-04", "Migrazione ERP", ["ACM"], "hsl(51 65% 50%)"),
        ("P5", "BAD-01", "Home Banking", ["BAD"], "hsl(188 65% 50%)"),
        ("P6", "BAD-02", "Antifrode", ["BAD"], "hsl(325 65% 50%)"),
        ("P7", "BAD-03", "Onboarding Digitale", ["BAD"], "hsl(102 65% 50%)"),
        ("P8", "BAD-04", "Data Warehouse", ["BAD"], "hsl(239 65% 50%)"),
        ("P9", "CVR-01", "Sportello Online", ["CVR"], "hsl(16 65% 50%)"),
        ("P10", "CVR-02", "Portale Turismo", ["CVR"], "hsl(153 65% 50%)"),
        ("P11", "CVR-03", "Gestione Tributi", ["CVR"], "hsl(290 65% 50%)"),
        ("P12", "CVR-04", "Open Data", ["CVR"], "hsl(67 65% 50%)"),
        ("P13", "FNR-01", "Biglietteria Mobile", ["FNR"], "hsl(204 65% 50%)"),
        ("P14", "FNR-02", "Infomobilità", ["FNR"], "hsl(341 65% 50%)"),
        ("P15", "FNR-03", "Manutenzione Predittiva", ["FNR"], "hsl(118 65% 50%)"),
        ("P16", "FNR-04", "Intranet", ["FNR", "INT"], "hsl(255 65% 50%)"),
        ("P17", "GSL-01", "Prenotazioni CUP", ["GSL"], "hsl(32 65% 50%)"),
        ("P18", "GSL-02", "Fascicolo Sanitario", ["GSL"], "hsl(169 65% 50%)"),
        ("P19", "GSL-03", "Telemedicina", ["GSL"], "hsl(306 65% 50%)"),
        ("P20", "GSL-04", "Analytics Clinici", ["GSL", "CVR"], "hsl(83 65% 50%)"),
        ("P21", "LGI-01", "Tracking Spedizioni", ["LGI"], "hsl(220 65% 50%)"),
        ("P22", "LGI-02", "WMS Magazzini", ["LGI"], "hsl(357 65% 50%)"),
        ("P23", "LGI-03", "App Corrieri", ["LGI"], "hsl(134 65% 50%)"),
        ("P24", "LGI-04", "Ottimizzazione Rotte", ["LGI"], "hsl(271 65% 50%)"),
        ("P25", "MML-01", "Shop Online", ["MML"], "hsl(48 65% 50%)"),
        ("P26", "MML-02", "PIM Prodotti", ["MML"], "hsl(185 65% 50%)"),
        ("P27", "MML-03", "Configuratore 3D", ["MML"], "hsl(322 65% 50%)"),
        ("P28", "MML-04", "CRM Negozi", ["MML"], "hsl(99 65% 50%)"),
        ("P29", "EVR-01", "Area Clienti", ["EVR"], "hsl(236 65% 50%)"),
        ("P30", "EVR-02", "Smart Metering", ["EVR"], "hsl(13 65% 50%)"),
        ("P31", "EVR-03", "Migrazione Cloud", ["EVR", "ACM", "LGI"], "hsl(150 65% 50%)"),
        ("P32", "EVR-04", "Portale Installatori", ["EVR"], "hsl(287 65% 50%)"),
        ("P33", "INT-01", "Supporto Interno", ["INT"], "hsl(64 65% 50%)"),
        ("P34", "INT-02", "Formazione", ["INT", "BAD", "CVR"], "hsl(201 65% 50%)"),
        ("P35", "INT-03", "R&D Prodotto", ["INT"], "hsl(338 65% 50%)"),
        ("P36", "INT-04", "Presales", ["INT"], "hsl(115 65% 50%)")
    ];

    public static readonly (int Id, string FirstName, string LastName, string Role, string[] ContractIds)[] Employees =
    [
        (1, "Marco", "Rossi", "Frontend Developer", ["EVR", "MML", "ACM"]),
        (2, "Giulia", "Bianchi", "UX Designer", ["CVR", "ACM"]),
        (3, "Luca", "Ferrari", "Backend Developer", ["GSL", "FNR"]),
        (4, "Sara", "Romano", "Project Manager", ["CVR", "INT", "GSL"]),
        (5, "Alessandro", "Colombo", "DevOps Engineer", ["CVR", "GSL"]),
        (6, "Francesca", "Ricci", "QA Engineer", ["MML", "GSL", "LGI"]),
        (7, "Matteo", "Marino", "Full Stack Developer", ["BAD", "INT"]),
        (8, "Chiara", "Greco", "Business Analyst", ["CVR", "ACM", "FNR", "BAD"]),
        (9, "Davide", "Bruno", "Backend Developer", ["MML", "GSL", "EVR"]),
        (10, "Elena", "Gallo", "Frontend Developer", ["LGI", "FNR", "MML"]),
        (11, "Simone", "Conti", "Data Engineer", ["EVR", "FNR"]),
        (12, "Martina", "De Luca", "UI Designer", ["MML", "INT", "EVR", "CVR"]),
        (13, "Andrea", "Mancini", "Mobile Developer", ["GSL"]),
        (14, "Valentina", "Costa", "Scrum Master", ["BAD", "MML"]),
        (15, "Federico", "Giordano", "Cloud Architect", ["EVR"]),
        (16, "Alessia", "Rizzo", "QA Engineer", ["INT", "FNR"]),
        (17, "Lorenzo", "Lombardi", "Full Stack Developer", ["INT", "CVR", "MML"]),
        (18, "Silvia", "Moretti", "Data Analyst", ["BAD", "ACM"]),
        (19, "Riccardo", "Barbieri", "Security Engineer", ["EVR", "FNR", "LGI"]),
        (20, "Paola", "Fontana", "Tech Lead", ["INT", "MML"]),
        (21, "Paolo", "Verdi", "Consulente", ["BAD", "CVR", "INT"])
    ];

    /// <summary>Sid demo dei responsabili dei contratti (claim sid con canReadContratti = OWN).</summary>
    public const string SidBanking = "S-1-5-21-1000-1001";
    public const string SidOthers = "S-1-5-21-1000-1002";

    /// <summary>BAD, CVR e INT a un responsabile, gli altri contratti a un secondo.</summary>
    public static string SidOf(string contractId) => contractId is "BAD" or "CVR" or "INT" ? SidBanking : SidOthers;

    /// <summary>Account demo delle persone: claim "sub" = "EXT//" + account (es. Paolo Verdi = EXT//U0021).</summary>
    public static string AccountOf(int employeeId) => $"U{employeeId:D4}";
}
