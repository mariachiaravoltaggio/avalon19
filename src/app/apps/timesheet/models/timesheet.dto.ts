/**
 * Contratto REST del timesheet: sono i JSON che il backend deve restituire/accettare.
 *
 * Convenzioni:
 * - date  "yyyy-MM-dd"  (es. "2026-12-11")
 * - mese  "yyyy-MM"     (es. "2026-12")
 * - orari "HH:mm"       (es. "08:45"), 24h, ora locale
 *
 * Endpoint (base URL configurabile con TIMESHEET_API_URL, default "/api/timesheet"):
 *
 *   GET    /me                                -> CurrentUserDto  (utente del token e permessi)
 *   GET    /contracts                         -> ContractDto[]   (solo contratti con almeno un progetto accessibile)
 *   (un progetto può stare in più contratti: le ore si registrano sulla coppia contratto+progetto)
 *   GET    /projects                          -> ProjectDto[]    (solo i progetti per cui l'utente ha il claim)
 *   GET    /employees                         -> EmployeeDto[]   (solo le persone visibili: tutte per admin, sé stesso per il consulente,
 *                                                                  altrimenti chi è assegnato ad almeno un contratto accessibile; contractIds solo accessibili)
 *   (anche /months restituisce solo le persone visibili)
 *   GET    /months/{yyyy-MM}                  -> MonthTimesheetDto
 *   PUT    /employees/{id}/days/{yyyy-MM-dd}  body SaveDayRequest -> DayDto
 *   DELETE /employees/{id}/days/{yyyy-MM-dd}  -> 204 (torna ai dati originali / giornata vuota)
 *   POST   /days/bulk                         body BulkSaveRequest -> BulkSaveResponse
 *
 * Visibilità per coppia contratto+progetto (claim):
 * - nelle risposte gli intervalli delle coppie senza claim arrivano con restricted: true,
 *   projectId e contractId null e solo gli orari (servono al client per segnalare le sovrapposizioni);
 * - PUT e bulk sostituiscono solo gli intervalli dei progetti accessibili: quelli restricted restano;
 * - se gli orari inviati si sovrappongono a intervalli restricted, o si segna come presenza/assenza
 *   una giornata che ne contiene: 409 con body ConflictDto.
 *
 * Scrittura: se l'utente non ha il permesso (canWrite false) PUT, DELETE e bulk rispondono 403.
 */

/** Utente corrente, ricavato dal token. */
export interface CurrentUserDto {
    id: string;
    name: string;
    /** admin = tutti i progetti in lettura e scrittura; consultant = solo il proprio timesheet */
    role: 'admin' | 'user' | 'consultant';
    /**
     * Se valorizzato (utente non admin) l'utente è quella persona: /employees e /months restituiscono solo lei;
     * /contracts i contratti assegnati alla persona, /projects tutti i progetti di quei contratti.
     */
    employeeId?: number | null;
    /** false = sola lettura su tutto il timesheet */
    canWrite: boolean;
}

/** Contratto con un cliente: raccoglie più progetti (es. "Banca Adriatica"). */
export interface ContractDto {
    /** es. "BAD" */
    id: string;
    name: string;
}

export interface ProjectDto {
    id: string;
    /** codice breve, es. "BAD-02" */
    code: string;
    name: string;
    /** contratti del progetto visibili all'utente (almeno uno) */
    contractIds: string[];
    /** colore CSS usato nella UI (opzionale: se assente viene calcolato dal client) */
    color?: string;
}

export interface EmployeeDto {
    id: number;
    firstName: string;
    lastName: string;
    role: string;
    /** contratti a cui la persona è assegnata (solo quelli visibili all'utente): ci lavora su tutti i loro progetti */
    contractIds: string[];
}

/**
 * Intervallo di lavoro. Un intervallo è "incompleto" se manca uno qualsiasi dei tre campi
 * (es. uscita non timbrata): viene mostrato con il bordo giallo e non conta nel totale.
 */
export interface IntervalDto {
    projectId: string | null;
    /**
     * contratto su cui vanno le ore: sempre presente con il progetto nelle risposte.
     * In scrittura si può omettere solo se l'utente vede il progetto su un solo contratto (lo ricava il server).
     */
    contractId?: string | null;
    start: string | null;
    end: string | null;
    /** true = coppia contratto+progetto senza claim: projectId e contractId nascosti (null), visibili solo gli orari. Mai inviato dal client. */
    restricted?: boolean;
}

/** Fascia oraria occupata da un progetto non accessibile. */
export interface TimeRangeDto {
    start: string;
    end: string;
}

/** Body della risposta 409: solo le fasce orarie, mai il progetto che le occupa. */
export interface ConflictDto {
    message: string;
    /** fasce già occupate (progetti non accessibili) che impediscono il salvataggio */
    occupied: TimeRangeDto[];
    /** solo per il bulk: giornate in conflitto */
    days?: { employeeId: number; date: string; occupied: TimeRangeDto[] }[];
}

/**
 * worked  = giornata con orari
 * present / remote / support / absent = giornata segnata senza orari
 */
export type DayStatusDto = 'worked' | 'present' | 'absent' | 'remote' | 'support';

export interface DayDto {
    date: string;
    status: DayStatusDto;
    /** vuoto se status != 'worked' */
    intervals: IntervalDto[];
    /** true se la giornata è stata modificata a mano (abilita "Ripristina") */
    edited?: boolean;
}

export interface EmployeeMonthDto {
    employeeId: number;
    /** solo i giorni con dati: weekend, festivi e giorni vuoti possono essere omessi */
    days: DayDto[];
}

export interface MonthTimesheetDto {
    month: string;
    employees: EmployeeMonthDto[];
}

export interface SaveDayRequest {
    status: DayStatusDto;
    intervals: IntervalDto[];
}

export interface BulkSaveEntryDto extends SaveDayRequest {
    employeeId: number;
    date: string;
}

export interface BulkSaveRequest {
    entries: BulkSaveEntryDto[];
}

export interface BulkSaveResponse {
    saved: number;
}
