import { IncompleteInterval, Project, TimeRange, WorkInterval, overlaps } from './models/timesheet.model';

/** riga orario in modifica: orari come "HH:mm" (input type=time) */
export interface DraftRow {
    projectId: string;
    start: string;
    end: string;
    /** progetto fuori dal filtro attivo: visibile ma non modificabile (viene comunque salvato) */
    locked?: boolean;
}

export interface ProjectGroup {
    label: string;
    items: (Project & { people?: number })[];
}

/** "HH:mm" -> minuti dalla mezzanotte */
export function toMinutes(value: string): number | null {
    const m = /^(\d{1,2}):(\d{2})/.exec(value ?? '');
    return m ? +m[1] * 60 + +m[2] : null;
}

/** minuti dalla mezzanotte -> "08:45" */
export function clock(minutes: number): string {
    return `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;
}

/** minuti -> "7h 30" */
export function fmt(minutes: number): string {
    const h = Math.floor(minutes / 60);
    const m = minutes % 60;
    return m ? `${h}h ${String(m).padStart(2, '0')}` : `${h}h`;
}

/** Riga con progetto, inizio o fine mancanti. */
export function isIncomplete(row: DraftRow): boolean {
    return !row.projectId || toMinutes(row.start) === null || toMinutes(row.end) === null;
}

/** Riga del tutto vuota (viene ignorata al salvataggio). */
export function isBlank(row: DraftRow): boolean {
    return !row.projectId && !row.start && !row.end;
}

/** Messaggio per riga incompleta: cosa manca. */
export function missingLabel(row: DraftRow): string {
    const missing = [!row.projectId && 'progetto', toMinutes(row.start) === null && 'entrata', toMinutes(row.end) === null && 'uscita'].filter(Boolean);
    return missing.length ? 'Manca: ' + missing.join(', ') : '';
}

/**
 * Un messaggio d'errore bloccante per riga ('' = ok).
 * Con allowIncomplete le righe con dati mancanti non sono errori (diventano "incomplete").
 */
export function validateRows(rows: DraftRow[], allowIncomplete = false, occupied: TimeRange[] = []): string[] {
    const parsed = rows.map((r) => ({ start: toMinutes(r.start), end: toMinutes(r.end) }));
    return parsed.map((p, i) => {
        // fasce già occupate (progetti non visibili all'utente): l'errore riporta solo gli orari
        if (p.start !== null && p.end !== null && p.end > p.start) {
            const busy = occupied.filter((o) => overlaps(o, { start: p.start!, end: p.end! }));
            if (busy.length) return occupiedMessage(busy);
        }
        if (allowIncomplete && isIncomplete(rows[i])) {
            // se ci sono entrambi gli orari devono comunque essere coerenti
            return p.start !== null && p.end !== null && p.end <= p.start ? "L'ora di fine deve essere successiva all'inizio" : '';
        }
        if (!rows[i].projectId) return 'Seleziona un progetto';
        if (p.start === null || p.end === null) return 'Inserisci ora di inizio e di fine';
        if (p.end <= p.start) return "L'ora di fine deve essere successiva all'inizio";
        const overlap = parsed.findIndex((o, j) => j !== i && o.start !== null && o.end !== null && p.start! < o.end && o.start < p.end!);
        return overlap >= 0 ? `Si sovrappone all'intervallo ${overlap + 1}` : '';
    });
}

/** fasce -> "09:00–13:00, 14:00–15:30" */
export function rangesLabel(ranges: TimeRange[]): string {
    return ranges.map((r) => `${clock(r.start)}–${clock(r.end)}`).join(', ');
}

/** Messaggio per orari su fasce già occupate: solo gli orari, nessun riferimento al progetto. */
export function occupiedMessage(ranges: TimeRange[]): string {
    return `Orario già occupato: ${rangesLabel(ranges)}`;
}

/** Righe incomplete (non vuote) -> intervalli incompleti. */
export function rowsToIncomplete(rows: DraftRow[]): IncompleteInterval[] {
    return rows.filter((r) => isIncomplete(r) && !isBlank(r)).map((r) => ({ projectId: r.projectId || null, start: toMinutes(r.start), end: toMinutes(r.end) }));
}

/** Righe valide e complete -> intervalli ordinati. */
export function rowsToIntervals(rows: DraftRow[], errors = validateRows(rows)): WorkInterval[] {
    return rows
        .filter((r, i) => !errors[i] && !isIncomplete(r))
        .map((r) => ({ projectId: r.projectId, start: toMinutes(r.start)!, end: toMinutes(r.end)! }))
        .sort((a, b) => a.start - b.start);
}

export function rowDuration(row: DraftRow): string {
    const a = toMinutes(row.start);
    const b = toMinutes(row.end);
    return a !== null && b !== null && b > a ? fmt(b - a) : '—';
}

/** Progetti divisi in "assegnati" e "altri" per la select progetto. */
export function projectGroupsFor(projects: Project[], assigned: string[], assignedLabel: string): ProjectGroup[] {
    return [
        { label: assignedLabel, items: projects.filter((p) => assigned.includes(p.id)) },
        { label: 'Altri progetti', items: projects.filter((p) => !assigned.includes(p.id)) }
    ].filter((g) => g.items.length);
}

/** minuti -> "hh:mm" (es. 07:30, 152:15) per la griglia */
export function hhmm(minutes: number): string {
    return `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;
}
