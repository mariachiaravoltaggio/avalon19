/** Modelli usati dalla UI (orari in minuti, date come Date). Arrivano dai DTO tramite timesheet.mapper. */

export interface Project {
    id: string;
    /** codice breve, es. "ACM-01" */
    code: string;
    name: string;
    /** contratti (commesse cliente) visibili di cui fa parte il progetto: almeno uno */
    contractIds: string[];
    /** nomi dei contratti, separati da virgola (per la ricerca e le etichette) */
    contracts: string;
    color: string;
}

/** Un progetto dentro un contratto: è ciò che si sceglie per registrare le ore. */
export interface WorkItem {
    /** "contratto|progetto", valore delle select */
    key: string;
    contractId: string;
    /** nome del contratto */
    contract: string;
    projectId: string;
    code: string;
    name: string;
    color: string;
}

/** chiave di una coppia contratto+progetto */
export function workItemKey(contractId: string, projectId: string): string {
    return `${contractId}|${projectId}`;
}

/** Contratto con un cliente: raccoglie più progetti (es. "Banca Adriatica"). */
export interface Contract {
    id: string;
    name: string;
}

export interface Employee {
    id: number;
    name: string;
    role: string;
    initials: string;
    firstName: string;
    lastName: string;
    /** contratti a cui la persona è assegnata: le sue ore vanno solo su questi, su qualunque loro progetto */
    contractIds: string[];
}

/** Intervallo di lavoro su un progetto di un contratto, in minuti dalla mezzanotte. */
export interface WorkInterval {
    start: number;
    end: number;
    projectId: string;
    contractId: string;
}

/** Intervallo con dati mancanti (es. uscita non timbrata): non conta nel totale. */
export interface IncompleteInterval {
    projectId: string | null;
    contractId: string | null;
    start: number | null;
    end: number | null;
}

/** Fascia oraria in minuti (usata per gli orari dei progetti non accessibili). */
export interface TimeRange {
    start: number;
    end: number;
}

/** Oltre questa soglia (minuti) la giornata è segnalata. */
export const MAX_DAILY_MINUTES = 10 * 60;

/** Stati impostabili manualmente su una giornata. */
export type EditableStatus = 'worked' | 'present' | 'absent' | 'remote' | 'support';

/** weekend/holiday/future sono calcolati dal client per le giornate senza dati */
export type DayStatus = EditableStatus | 'weekend' | 'holiday' | 'future';

export interface DayEntry {
    date: Date;
    status: DayStatus;
    intervals: WorkInterval[];
    /** intervalli con orari o progetto mancanti */
    incomplete: IncompleteInterval[];
    /** minuti lavorati (solo intervalli completi dei progetti visibili) */
    total: number;
    /** fasce occupate da progetti a cui l'utente non ha accesso: non mostrate, solo per i controlli */
    hidden: TimeRange[];
    /** minuti delle fasce nascoste (non mostrati né conteggiati: l'utente non deve dedurne l'esistenza) */
    hiddenMinutes: number;
    /** minuti di progetti esclusi da un filtro di visualizzazione (contano per la soglia delle 10 ore) */
    filteredOutMinutes?: number;
    /** true se la giornata è stata modificata manualmente */
    edited?: boolean;
}

/** minuti della giornata visibili all'utente, compresi i progetti esclusi dal filtro: usati per la soglia delle 10 ore */
export function fullDayMinutes(d: DayEntry): number {
    return d.total + (d.filteredOutMinutes ?? 0);
}

export interface EmployeeMonth {
    employee: Employee;
    days: DayEntry[];
    total: number;
}

/** true se le due fasce si sovrappongono */
export function overlaps(a: TimeRange, b: TimeRange): boolean {
    return a.start < b.end && b.start < a.end;
}

/** Progetto usato se un id non è (ancora) nell'anagrafica. */
export function unknownProject(id: string): Project {
    return { id, code: id, name: 'Progetto sconosciuto', contractIds: [], contracts: '—', color: '#94a3b8' };
}
