/**
 * Statistiche del report timesheet: funzioni pure sui mesi già caricati (EmployeeMonth),
 * con lo stesso filtro della pagina principale (tutti / contratto / progetto).
 */
import { Contract, Employee, EmployeeMonth, MAX_DAILY_MINUTES, Project, fullDayMinutes, workItemKey } from '../models/timesheet.model';
import { WorkFilter, matchesFilter } from '../timesheet.utils';

/** giornata standard: oltre si conta lo straordinario */
export const STANDARD_DAY_MINUTES = 8 * 60;

const PRESENCE_STATUSES = ['worked', 'present', 'remote', 'support'];

export interface PersonStats {
    employee: Employee;
    /** minuti lavorati (nel filtro) */
    minutes: number;
    /** giornate con ore (nel filtro) */
    workedDays: number;
    /** giornate con presenza: lavorato, presente, remoto, supporto */
    presenceDays: number;
    absences: number;
    remoteDays: number;
    supportDays: number;
    /** giornate lavorative trascorse nel periodo (esclusi weekend e festivi) */
    workdays: number;
    /** presenze / giornate lavorative trascorse (0-1) */
    attendance: number;
    /** media minuti per giornata lavorata */
    avgDay: number;
    /** minuti oltre le 8 ore giornaliere */
    overtime: number;
    /** giornate oltre la soglia delle 10 ore */
    overLimitDays: number;
    /** giornate con orari incompleti (es. uscita non timbrata) */
    incompleteDays: number;
    /** giornate modificate a mano */
    editedDays: number;
    /** entrata e uscita medie (minuti dalla mezzanotte), null se non ci sono giornate con orari */
    avgStart: number | null;
    avgEnd: number | null;
}

export interface Bucket {
    label: string;
    minutes: number;
}

export interface ContractStats {
    id: string;
    name: string;
    minutes: number;
    people: number;
    projects: number;
}

export interface WorkItemStats {
    key: string;
    contractId: string;
    contract: string;
    projectId: string;
    code: string;
    name: string;
    color: string;
    minutes: number;
    people: number;
}

export interface ReportStats {
    minutes: number;
    workedDays: number;
    presenceDays: number;
    absences: number;
    remoteDays: number;
    supportDays: number;
    presentDays: number;
    workdays: number;
    attendance: number;
    avgDay: number;
    overtime: number;
    overLimitDays: number;
    incompleteDays: number;
    editedDays: number;
    avgStart: number | null;
    avgEnd: number | null;
    /** persone con almeno un'ora nel periodo */
    activePeople: number;
    people: number;
    persons: PersonStats[];
    byContract: ContractStats[];
    byWorkItem: WorkItemStats[];
    /** media minuti per giornata lavorata, lunedì -> domenica */
    byWeekday: { label: string; minutes: number; days: number; avg: number }[];
    /** giornate per stato */
    byStatus: { status: string; label: string; days: number }[];
    /** andamento nel tempo (per giorno, settimana o mese secondo la lunghezza del periodo) */
    trend: Bucket[];
    trendUnit: 'giorno' | 'settimana' | 'mese';
}

export interface ReportInput {
    /** righe di tutti i mesi del periodo (una per persona e mese) */
    rows: EmployeeMonth[];
    filter: WorkFilter | null;
    projects: Project[];
    contracts: Contract[];
    from: Date;
    to: Date;
}

const WEEKDAYS = ['Lunedì', 'Martedì', 'Mercoledì', 'Giovedì', 'Venerdì', 'Sabato', 'Domenica'];

const STATUS_LABELS: Record<string, string> = {
    worked: 'Lavorato con orari',
    present: 'Presente',
    remote: 'Remoto',
    support: 'Supporto',
    absent: 'Assente'
};

/** persone che rientrano nel filtro: assegnate al contratto, o a un contratto del progetto */
export function inFilter(e: Employee, filter: WorkFilter | null, projects: Project[]): boolean {
    if (!filter) return true;
    if (filter.contractId) return e.contractIds.includes(filter.contractId);
    const contracts = projects.find((p) => p.id === filter.projectId)?.contractIds ?? [];
    return e.contractIds.some((c) => contracts.includes(c));
}

export function computeReport({ rows, filter, projects, contracts, from, to }: ReportInput): ReportStats {
    const contractName = new Map(contracts.map((c) => [c.id, c.name]));
    const project = new Map(projects.map((p) => [p.id, p]));
    const persons = new Map<number, PersonStats & { starts: number[]; ends: number[] }>();
    const items = new Map<string, WorkItemStats & { who: Set<number> }>();
    const byContract = new Map<string, { minutes: number; who: Set<number>; projects: Set<string> }>();
    const weekday = WEEKDAYS.map((label) => ({ label, minutes: 0, days: 0, avg: 0 }));
    const status = new Map<string, number>();
    const unit = trendUnit(from, to);
    const trend = new Map<string, Bucket>();

    for (const row of rows) {
        const e = row.employee;
        if (!inFilter(e, filter, projects)) continue;
        let p = persons.get(e.id);
        if (!p) {
            p = { ...emptyPerson(e), starts: [], ends: [] };
            persons.set(e.id, p);
        }
        for (const d of row.days) {
            if (d.date < from || d.date > to) continue;
            if (d.status === 'future') continue;
            const workday = d.status !== 'weekend' && d.status !== 'holiday';
            if (workday) p.workdays++;

            // ore del filtro
            const intervals = d.intervals.filter((i) => matchesFilter(filter, i));
            const minutes = intervals.reduce((s, i) => s + i.end - i.start, 0);
            const incomplete = d.incomplete.some((i) => matchesFilter(filter, i));
            const worked = d.status === 'worked' && (minutes > 0 || incomplete);

            if (worked || (d.status !== 'worked' && d.status in STATUS_LABELS)) {
                const s = worked ? 'worked' : d.status;
                status.set(s, (status.get(s) ?? 0) + 1);
            }
            if (worked || (PRESENCE_STATUSES.includes(d.status) && d.status !== 'worked')) p.presenceDays++;
            if (d.status === 'absent') p.absences++;
            if (d.status === 'remote') p.remoteDays++;
            if (d.status === 'support') p.supportDays++;
            if (d.edited && (worked || d.status !== 'worked')) p.editedDays++;
            if (!worked) continue;

            p.workedDays++;
            p.minutes += minutes;
            if (incomplete) p.incompleteDays++;
            // straordinario e soglia: sulla giornata intera (anche le ore fuori filtro)
            const full = fullDayMinutes(d);
            if (full > STANDARD_DAY_MINUTES) p.overtime += full - STANDARD_DAY_MINUTES;
            if (full > MAX_DAILY_MINUTES) p.overLimitDays++;
            // entrata/uscita: prima e ultima timbratura della giornata
            if (d.intervals.length) {
                p.starts.push(Math.min(...d.intervals.map((i) => i.start)));
                p.ends.push(Math.max(...d.intervals.map((i) => i.end)));
            }

            const w = weekday[(d.date.getDay() + 6) % 7];
            w.minutes += minutes;
            w.days++;

            const b = bucketOf(d.date, unit);
            const bucket = trend.get(b.key) ?? { label: b.label, minutes: 0 };
            bucket.minutes += minutes;
            trend.set(b.key, bucket);

            for (const i of intervals) {
                const len = i.end - i.start;
                const key = workItemKey(i.contractId, i.projectId);
                const pr = project.get(i.projectId);
                const it = items.get(key) ?? {
                    key,
                    contractId: i.contractId,
                    contract: contractName.get(i.contractId) ?? i.contractId,
                    projectId: i.projectId,
                    code: pr?.code ?? i.projectId,
                    name: pr?.name ?? i.projectId,
                    color: pr?.color ?? '#94a3b8',
                    minutes: 0,
                    people: 0,
                    who: new Set<number>()
                };
                it.minutes += len;
                it.who.add(e.id);
                items.set(key, it);
                const c = byContract.get(i.contractId) ?? { minutes: 0, who: new Set<number>(), projects: new Set<string>() };
                c.minutes += len;
                c.who.add(e.id);
                c.projects.add(i.projectId);
                byContract.set(i.contractId, c);
            }
        }
    }

    // tutti i bucket del periodo fino a oggi, anche quelli senza ore
    const today = new Date();
    const last = to < today ? to : today;
    const trendAll: Bucket[] = [];
    const seen = new Set<string>();
    for (let d = new Date(from); d <= last; d = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1)) {
        const b = bucketOf(d, unit);
        if (seen.has(b.key)) continue;
        seen.add(b.key);
        trendAll.push(trend.get(b.key) ?? { label: b.label, minutes: 0 });
    }

    const list: PersonStats[] = [...persons.values()].map(({ starts, ends, ...p }) => ({
        ...p,
        avgDay: p.workedDays ? Math.round(p.minutes / p.workedDays) : 0,
        attendance: p.workdays ? Math.min(1, p.presenceDays / p.workdays) : 0,
        avgStart: avg(starts),
        avgEnd: avg(ends)
    }));
    const sum = (f: (p: PersonStats) => number) => list.reduce((s, p) => s + f(p), 0);
    const allStarts = [...persons.values()].reduce<number[]>((acc, p) => acc.concat(p.starts), []);
    const allEnds = [...persons.values()].reduce<number[]>((acc, p) => acc.concat(p.ends), []);
    const minutes = sum((p) => p.minutes);
    const workedDays = sum((p) => p.workedDays);
    const workdays = sum((p) => p.workdays);
    const presenceDays = sum((p) => p.presenceDays);

    return {
        minutes,
        workedDays,
        presenceDays,
        absences: sum((p) => p.absences),
        remoteDays: sum((p) => p.remoteDays),
        supportDays: sum((p) => p.supportDays),
        presentDays: status.get('present') ?? 0,
        workdays,
        attendance: workdays ? Math.min(1, presenceDays / workdays) : 0,
        avgDay: workedDays ? Math.round(minutes / workedDays) : 0,
        overtime: sum((p) => p.overtime),
        overLimitDays: sum((p) => p.overLimitDays),
        incompleteDays: sum((p) => p.incompleteDays),
        editedDays: sum((p) => p.editedDays),
        avgStart: avg(allStarts),
        avgEnd: avg(allEnds),
        activePeople: list.filter((p) => p.minutes > 0).length,
        people: list.length,
        persons: list.sort((a, b) => b.minutes - a.minutes || a.employee.name.localeCompare(b.employee.name)),
        byContract: [...byContract.entries()]
            .map(([id, c]) => ({ id, name: contractName.get(id) ?? id, minutes: c.minutes, people: c.who.size, projects: c.projects.size }))
            .sort((a, b) => b.minutes - a.minutes),
        byWorkItem: [...items.values()].map(({ who, ...i }) => ({ ...i, people: who.size })).sort((a, b) => b.minutes - a.minutes),
        byWeekday: weekday.map((w) => ({ ...w, avg: w.days ? Math.round(w.minutes / w.days) : 0 })),
        byStatus: Object.keys(STATUS_LABELS).map((s) => ({ status: s, label: STATUS_LABELS[s], days: status.get(s) ?? 0 })),
        trend: trendAll,
        trendUnit: unit
    };
}

function emptyPerson(employee: Employee): PersonStats {
    return {
        employee,
        minutes: 0,
        workedDays: 0,
        presenceDays: 0,
        absences: 0,
        remoteDays: 0,
        supportDays: 0,
        workdays: 0,
        attendance: 0,
        avgDay: 0,
        overtime: 0,
        overLimitDays: 0,
        incompleteDays: 0,
        editedDays: 0,
        avgStart: null,
        avgEnd: null
    };
}

function avg(values: number[]): number | null {
    return values.length ? Math.round(values.reduce((s, v) => s + v, 0) / values.length) : null;
}

/** fino a 2 mesi: per giorno; fino a ~6 mesi: per settimana; oltre: per mese */
function trendUnit(from: Date, to: Date): ReportStats['trendUnit'] {
    const days = Math.round((to.getTime() - from.getTime()) / 86400000) + 1;
    return days <= 62 ? 'giorno' : days <= 190 ? 'settimana' : 'mese';
}

const MONTHS = ['gen', 'feb', 'mar', 'apr', 'mag', 'giu', 'lug', 'ago', 'set', 'ott', 'nov', 'dic'];

function bucketOf(d: Date, unit: ReportStats['trendUnit']): { key: string; label: string } {
    if (unit === 'giorno') return { key: d.toDateString(), label: `${d.getDate()} ${MONTHS[d.getMonth()]}` };
    if (unit === 'mese') return { key: `${d.getFullYear()}-${d.getMonth()}`, label: `${MONTHS[d.getMonth()]} ${d.getFullYear()}` };
    // settimana: dal lunedì
    const monday = new Date(d.getFullYear(), d.getMonth(), d.getDate() - ((d.getDay() + 6) % 7));
    return { key: monday.toDateString(), label: `sett. ${monday.getDate()} ${MONTHS[monday.getMonth()]}` };
}
