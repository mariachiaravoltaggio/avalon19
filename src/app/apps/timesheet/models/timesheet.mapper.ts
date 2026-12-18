import { holidayName } from '../holidays';
import { ContractDto, DayDto, EmployeeDto, IntervalDto, MonthTimesheetDto, ProjectDto, SaveDayRequest } from './timesheet.dto';
import { Contract, DayEntry, DayStatus, EditableStatus, Employee, EmployeeMonth, IncompleteInterval, Project, TimeRange, WorkInterval } from './timesheet.model';

const pad = (n: number) => String(n).padStart(2, '0');

/** Date -> "yyyy-MM-dd" (ora locale) */
export function toIsoDate(date: Date): string {
    return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** "yyyy-MM-dd" -> Date a mezzanotte locale */
export function fromIsoDate(value: string): Date {
    const [y, m, d] = value.split('-').map(Number);
    return new Date(y, m - 1, d);
}

/** Date -> "yyyy-MM" */
export function toIsoMonth(date: Date): string {
    return `${date.getFullYear()}-${pad(date.getMonth() + 1)}`;
}

/** "HH:mm" -> minuti; null se assente o non valido */
export function timeToMinutes(value: string | null | undefined): number | null {
    const m = /^(\d{1,2}):(\d{2})/.exec(value ?? '');
    return m ? +m[1] * 60 + +m[2] : null;
}

/** minuti -> "HH:mm" */
export function minutesToTime(minutes: number | null): string | null {
    return minutes === null ? null : `${pad(Math.floor(minutes / 60))}:${pad(minutes % 60)}`;
}

export function toContract(dto: ContractDto): Contract {
    return { id: dto.id, name: dto.name };
}

export function toProject(dto: ProjectDto, index: number, contracts: Map<string, Contract>): Project {
    return {
        id: dto.id,
        code: dto.code,
        name: dto.name,
        contractIds: dto.contractIds,
        contracts: dto.contractIds.map((id) => contracts.get(id)?.name ?? id).join(', ') || '—',
        color: dto.color ?? `hsl(${(index * 137) % 360} 65% 50%)`
    };
}

export function toEmployee(dto: EmployeeDto): Employee {
    const name = `${dto.firstName} ${dto.lastName}`.trim();
    return {
        id: dto.id,
        name,
        firstName: dto.firstName,
        lastName: dto.lastName,
        role: dto.role,
        initials: (dto.firstName[0] ?? '') + (dto.lastName[0] ?? ''),
        contractIds: dto.contractIds
    };
}

/** Divide gli intervalli del backend in completi (contano nel totale), incompleti e nascosti (coppie contratto+progetto senza claim). */
export function splitIntervals(list: IntervalDto[]): { intervals: WorkInterval[]; incomplete: IncompleteInterval[]; hidden: TimeRange[] } {
    const intervals: WorkInterval[] = [];
    const incomplete: IncompleteInterval[] = [];
    const hidden: TimeRange[] = [];
    for (const i of list) {
        const start = timeToMinutes(i.start);
        const end = timeToMinutes(i.end);
        if (i.restricted) {
            if (start !== null && end !== null && end > start) hidden.push({ start, end });
        } else if (i.projectId && i.contractId && start !== null && end !== null && end > start) intervals.push({ projectId: i.projectId, contractId: i.contractId, start, end });
        else incomplete.push({ projectId: i.projectId || null, contractId: i.contractId || null, start, end });
    }
    intervals.sort((a, b) => a.start - b.start);
    hidden.sort((a, b) => a.start - b.start);
    return { intervals, incomplete, hidden };
}

export function toIntervalDtos(intervals: WorkInterval[], incomplete: IncompleteInterval[] = []): IntervalDto[] {
    return [
        ...[...intervals].sort((a, b) => a.start - b.start).map((i) => ({ projectId: i.projectId, contractId: i.contractId, start: minutesToTime(i.start), end: minutesToTime(i.end) })),
        ...incomplete.map((i) => ({ projectId: i.projectId, contractId: i.contractId, start: minutesToTime(i.start), end: minutesToTime(i.end) }))
    ];
}

export function toSaveDayRequest(status: EditableStatus, intervals: WorkInterval[], incomplete: IncompleteInterval[] = []): SaveDayRequest {
    return { status, intervals: status === 'worked' ? toIntervalDtos(intervals, incomplete) : [] };
}

/** Stato di una giornata senza dati: weekend, festivo, futura o (passata) vuota. */
function emptyStatus(date: Date, todayKey: number): DayStatus {
    const dow = date.getDay();
    if (dow === 0 || dow === 6) return 'weekend';
    if (holidayName(date)) return 'holiday';
    return date.getTime() > todayKey ? 'future' : 'worked';
}

function toDay(date: Date, dto: DayDto | undefined, todayKey: number): DayEntry {
    if (!dto) return { date, status: emptyStatus(date, todayKey), intervals: [], incomplete: [], total: 0, hidden: [], hiddenMinutes: 0 };
    const { intervals, incomplete, hidden } = dto.status === 'worked' ? splitIntervals(dto.intervals) : { intervals: [], incomplete: [], hidden: [] };
    // giornata "con orari" ma senza nulla di visibile: appare come una giornata vuota (le fasce nascoste non devono trasparire)
    const status: DayStatus = dto.status === 'worked' && !intervals.length && !incomplete.length ? emptyStatus(date, todayKey) : dto.status;
    const minutes = (list: TimeRange[]) => list.reduce((s, i) => s + i.end - i.start, 0);
    return { date, status, intervals, incomplete, total: minutes(intervals), hidden, hiddenMinutes: minutes(hidden), edited: !!dto.edited };
}

/**
 * Costruisce la griglia completa del mese (tutti i giorni, tutte le persone).
 * Con dto null (dati in caricamento) restituisce la griglia vuota, così la pagina mantiene le dimensioni.
 */
export function toEmployeeMonths(year: number, month: number, employees: Employee[], dto: MonthTimesheetDto | null | undefined, today: Date): EmployeeMonth[] {
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const todayKey = new Date(today.getFullYear(), today.getMonth(), today.getDate()).getTime();
    const byEmployee = new Map((dto?.employees ?? []).map((e) => [e.employeeId, new Map(e.days.map((d) => [d.date, d]))]));
    return employees.map((employee) => {
        const recorded = byEmployee.get(employee.id);
        const days: DayEntry[] = [];
        for (let d = 1; d <= daysInMonth; d++) {
            const date = new Date(year, month, d);
            days.push(toDay(date, recorded?.get(toIsoDate(date)), todayKey));
        }
        return { employee, days, total: days.reduce((s, x) => s + x.total, 0) };
    });
}
