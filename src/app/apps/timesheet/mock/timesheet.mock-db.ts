/**
 * "Database" finto del timesheet: genera mesi plausibili in modo deterministico
 * e salva le modifiche in localStorage. Usato solo da timesheetMockInterceptor.
 */
import { holidayName } from '../holidays';
import { BulkSaveEntryDto, ConflictDto, DayDto, EmployeeDto, IntervalDto, MonthTimesheetDto, SaveDayRequest, TimeRangeDto } from '../models/timesheet.dto';
import { minutesToTime, timeToMinutes, toIsoDate } from '../models/timesheet.mapper';

const STORAGE_KEY = 'avalon.timesheet.mock.v2';
const LEGACY_KEY = 'avalon.timesheet.overrides';

type Override = SaveDayRequest;

/** Regole di accesso dell'utente simulato (calcolate dall'interceptor). */
export interface MockAccess {
    /** intervallo visibile: senza progetto sempre; altrimenti se la coppia contratto+progetto ha il claim */
    canSee(i: { projectId?: string | null; contractId?: string | null }): boolean;
    /** contratti visibili di un progetto */
    contractsOf(projectId: string): string[];
    /** coppie "contratto|progetto" di una persona: tutti i progetti dei suoi contratti (per rigenerare le giornate, comprese le ore non visibili) */
    itemsOf(employee: EmployeeDto): string[];
}

/** Salvataggio rifiutato: orari sovrapposti a progetti senza claim (diventa una risposta 409). */
export class MockConflict extends Error {
    constructor(readonly body: ConflictDto) {
        super(body.message);
    }
}

/** Salvataggio rifiutato: dati non validi, es. contratto non assegnato alla persona (diventa una risposta 400). */
export class MockInvalid extends Error {
    readonly invalid = true;
}

/** PRNG deterministico (mulberry32): stessi dati a ogni ricarica per lo stesso mese. */
function rng(seed: number) {
    return () => {
        seed |= 0;
        seed = (seed + 0x6d2b79f5) | 0;
        let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}

interface Slot {
    start: number;
    end: number;
    /** "contratto|progetto" (nelle modifiche della versione precedente: solo il progetto) */
    projectId: string;
}

export class TimesheetMockDb {
    /** chiave "idDipendente|yyyy-MM-dd" */
    private overrides = new Map<string, Override>(this.load());

    /**
     * Mese "yyyy-MM": giornate generate + modifiche salvate. Weekend, festivi e giorni futuri vuoti sono omessi.
     * itemsOf: coppie "contratto|progetto" della persona (tutti i progetti dei suoi contratti), tra cui si scelgono le ore generate.
     */
    month(month: string, employees: EmployeeDto[], itemsOf: (e: EmployeeDto) => string[], today = new Date()): MonthTimesheetDto {
        // modifiche salvate prima dei contratti sugli intervalli: contratto ricavato se il progetto è su un solo contratto della persona
        const withContract = (items: string[]) => (i: IntervalDto): IntervalDto => {
            const only = i.projectId && !i.contractId ? items.filter((k) => k.endsWith('|' + i.projectId)) : [];
            return only.length === 1 ? { ...i, contractId: only[0].split('|')[0] } : i;
        };
        const [year, m] = month.split('-').map(Number);
        const daysInMonth = new Date(year, m, 0).getDate();
        const todayKey = new Date(today.getFullYear(), today.getMonth(), today.getDate()).getTime();

        return {
            month,
            employees: employees.map((employee) => {
                const items = itemsOf(employee);
                const rand = rng(year * 10000 + m * 100 + employee.id);
                const days: DayDto[] = [];
                for (let d = 1; d <= daysInMonth; d++) {
                    const date = new Date(year, m - 1, d);
                    const iso = toIsoDate(date);
                    const dow = date.getDay();
                    const r = rand(); // consumato sempre, così i dati restano stabili
                    const workday = dow !== 0 && dow !== 6 && !holidayName(date) && date.getTime() <= todayKey;

                    let generated: DayDto | null = null;
                    if (workday && r < 0.09) generated = { date: iso, status: 'absent', intervals: [] };
                    else if (workday) {
                        const slots = this.generateDay(rand, items);
                        const intervals: IntervalDto[] = slots.map((s) => {
                            const [contractId, projectId] = s.projectId.split('|');
                            return { projectId, contractId, start: minutesToTime(s.start), end: minutesToTime(s.end) };
                        });
                        // ~5% delle giornate: uscita non timbrata sull'ultimo intervallo
                        if (rand() < 0.05) intervals[intervals.length - 1].end = null;
                        generated = { date: iso, status: 'worked', intervals };
                    }

                    const override = this.overrides.get(this.key(employee.id, iso));
                    if (override) days.push({ date: iso, ...override, intervals: override.intervals.map(withContract(items)), edited: true });
                    else if (generated) days.push(generated);
                }
                return { employeeId: employee.id, days };
            })
        };
    }

    /**
     * Come farebbe il backend: sostituisce solo gli intervalli dei progetti accessibili,
     * mantiene quelli dei progetti senza claim e rifiuta le sovrapposizioni.
     */
    saveDay(employee: EmployeeDto, date: string, body: SaveDayRequest, access: MockAccess): DayDto {
        const { override, occupied } = this.merge(employee, date, body, access);
        if (occupied.length) throw new MockConflict({ message: 'Orario già occupato', occupied });
        this.overrides.set(this.key(employee.id, date), override);
        this.persist();
        return { date, ...override, edited: true };
    }

    resetDay(employeeId: number, date: string) {
        this.overrides.delete(this.key(employeeId, date));
        this.persist();
    }

    /** tutto o niente: se una giornata è in conflitto non salva nulla */
    saveDays(entries: BulkSaveEntryDto[], employees: EmployeeDto[], access: MockAccess): number {
        const byId = new Map(employees.map((e) => [e.id, e]));
        const merged = entries.map(({ employeeId, date, ...body }) => ({ employeeId, date, ...this.merge(byId.get(employeeId)!, date, body, access) }));
        const conflicts = merged.filter((m) => m.occupied.length);
        if (conflicts.length) {
            throw new MockConflict({
                message: `${conflicts.length} giornate con orari già occupati`,
                occupied: conflicts.reduce<TimeRangeDto[]>((acc, c) => acc.concat(c.occupied), []),
                days: conflicts.map((c) => ({ employeeId: c.employeeId, date: c.date, occupied: c.occupied }))
            });
        }
        for (const m of merged) this.overrides.set(this.key(m.employeeId, m.date), m.override);
        this.persist();
        return entries.length;
    }

    /** giornata salvata = intervalli inviati (solo coppie contratto+progetto accessibili) + intervalli esistenti delle coppie senza claim */
    private merge(employee: EmployeeDto, date: string, body: SaveDayRequest, access: MockAccess): { override: Override; occupied: TimeRangeDto[] } {
        const current = this.day(employee, date, access);
        const kept = current?.status === 'worked' ? current.intervals.filter((i) => !access.canSee(i)) : [];
        // contratto non indicato: ricavato se il progetto è su un solo contratto visibile e assegnato alla persona (come il backend)
        const withContract = (i: IntervalDto): IntervalDto => {
            const candidates = i.projectId && !i.contractId ? access.contractsOf(i.projectId).filter((c) => employee.contractIds.includes(c)) : [];
            return candidates.length === 1 ? { ...i, contractId: candidates[0] } : i;
        };
        const posted = body.status === 'worked' ? (body.intervals ?? []).filter((i) => !i.restricted).map(withContract).filter((i) => access.canSee(i)) : [];
        // le ore della persona vanno solo sui contratti a lei assegnati
        const outside = posted.find((i) => i.projectId && (!i.contractId || !employee.contractIds.includes(i.contractId)));
        if (outside) throw new MockInvalid(outside.contractId ? `Il contratto ${outside.contractId} non è assegnato alla persona` : `Indica il contratto per il progetto ${outside.projectId}`);
        const range = (i: IntervalDto) => ({ start: timeToMinutes(i.start), end: timeToMinutes(i.end) });
        const keptRanges = kept.filter((k) => k.start && k.end);
        const occupied =
            body.status === 'worked'
                ? keptRanges.filter((k) => posted.some((p) => { const a = range(p); const b = range(k); return a.start !== null && a.end !== null && a.start < b.end! && b.start! < a.end; }))
                : keptRanges;
        const intervals = body.status === 'worked' ? [...posted, ...kept].sort((a, b) => (timeToMinutes(a.start) ?? 1e9) - (timeToMinutes(b.start) ?? 1e9)) : [];
        return { override: { status: body.status, intervals }, occupied: occupied.map((k) => ({ start: k.start!, end: k.end! })) };
    }

    /** giornata attuale (modifica salvata o generata), con projectId e contractId reali */
    private day(employee: EmployeeDto, date: string, access: MockAccess): DayDto | undefined {
        return this.month(date.slice(0, 7), [employee], access.itemsOf).employees[0].days.find((d) => d.date === date);
    }

    private key(employeeId: number, date: string) {
        return `${employeeId}|${date}`;
    }

    private load(): [string, Override][] {
        try {
            const current = localStorage.getItem(STORAGE_KEY);
            if (current) return Object.entries(JSON.parse(current));
            return this.migrateLegacy();
        } catch {
            return [];
        }
    }

    /** modifiche salvate dalla versione precedente (orari in minuti, ferie/malattia) */
    private migrateLegacy(): [string, Override][] {
        const legacy = JSON.parse(localStorage.getItem(LEGACY_KEY) ?? '{}') as Record<string, { status: string; intervals: Slot[]; incomplete?: { projectId: string | null; start: number | null; end: number | null }[] }>;
        return Object.entries(legacy).map(([k, o]) => {
            const status = (o.status === 'leave' || o.status === 'sick' ? 'absent' : o.status) as Override['status'];
            const toDto = (i: { projectId: string | null; start: number | null; end: number | null }) => ({ projectId: i.projectId, start: minutesToTime(i.start), end: minutesToTime(i.end) });
            return [k, { status, intervals: status === 'worked' ? [...o.intervals.map(toDto), ...(o.incomplete ?? []).map(toDto)] : [] }];
        });
    }

    private persist() {
        const data: Record<string, Override> = {};
        this.overrides.forEach((o, k) => (data[k] = o));
        localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    }

    /** Una giornata: entrata 8:00-9:30, pausa pranzo, 6-9 ore totali divise su 1, 2 o 3 progetti. */
    private generateDay(rand: () => number, items: string[]): Slot[] {
        const q = (min: number, max: number) => min + Math.floor(rand() * ((max - min) / 15 + 1)) * 15; // passo di 15'
        const start = q(8 * 60, 9 * 60 + 30);
        const lunchStart = q(12 * 60 + 30, 13 * 60 + 30);
        const lunchEnd = lunchStart + q(30, 75);
        const worked = rand() < 0.04 ? q(10 * 60 + 15, 11 * 60) : q(6 * 60, 9 * 60);
        const morning = lunchStart - start;
        const end = lunchEnd + Math.max(60, worked - morning);
        const slots: [number, number][] = [
            [start, lunchStart],
            [lunchEnd, end]
        ];

        // 1, 2 o 3 coppie contratto+progetto diverse per la giornata, scelte tra quelle della persona
        const count = 1 + Math.floor(rand() * Math.min(3, items.length));
        const pool = [...items];
        for (let i = pool.length - 1; i > 0; i--) {
            const j = Math.floor(rand() * (i + 1));
            [pool[i], pool[j]] = [pool[j], pool[i]];
        }
        pool.length = count;

        // tagli casuali (multipli di 15') lungo il tempo lavorato, uno per ogni cambio progetto
        const total = slots.reduce((s, [a, b]) => s + b - a, 0);
        const cuts = new Set<number>();
        while (cuts.size < count - 1) cuts.add(Math.round((total * (0.2 + rand() * 0.6)) / 15) * 15);
        const bounds = [0, ...[...cuts].sort((a, b) => a - b), total];

        // converte gli offset "lavorati" in orari reali, spezzando sulla pausa pranzo
        const startClock = (offset: number) => (offset < morning ? start + offset : lunchEnd + offset - morning);
        const endClock = (offset: number) => (offset <= morning ? start + offset : lunchEnd + offset - morning);
        const intervals: Slot[] = [];
        for (let i = 0; i < count; i++) {
            const a = bounds[i];
            const b = bounds[i + 1];
            const projectId = pool[i];
            if (a < morning && b > morning) intervals.push({ start: startClock(a), end: lunchStart, projectId }, { start: lunchEnd, end: endClock(b), projectId });
            else intervals.push({ start: startClock(a), end: endClock(b), projectId });
        }
        return intervals.filter((i) => i.end > i.start);
    }
}
