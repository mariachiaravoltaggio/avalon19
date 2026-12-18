import { Injectable, computed, inject, signal } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { Observable, firstValueFrom, forkJoin, map, of } from 'rxjs';
import { TimesheetApi } from '../api/timesheet.api';
import { ConflictDto, MonthTimesheetDto } from '../models/timesheet.dto';
import { toContract, toEmployee, toEmployeeMonths, toIsoDate, toIsoMonth, toIntervalDtos, toProject, toSaveDayRequest } from '../models/timesheet.mapper';
import { Contract, EditableStatus, EmployeeMonth, IncompleteInterval, Project, WorkInterval, WorkItem, unknownProject, workItemKey } from '../models/timesheet.model';

export interface BulkDayInput {
    employeeId: number;
    date: Date;
    status: EditableStatus;
    intervals: WorkInterval[];
}

/**
 * Stato della pagina timesheet: anagrafiche e mese visualizzato caricati con httpResource,
 * salvataggi via HttpClient seguiti dal reload del mese.
 * Fornito dal componente Timesheet (providers), condiviso con i suoi figli.
 */
@Injectable()
export class TimesheetStore {
    private api = inject(TimesheetApi);

    readonly today = new Date();

    /** primo giorno del mese visualizzato */
    readonly monthDate = signal(new Date(this.today.getFullYear(), this.today.getMonth(), 1));

    private readonly meRes = this.api.meResource();

    private readonly contractsRes = this.api.contractsResource();

    private readonly projectsRes = this.api.projectsResource();

    private readonly employeesRes = this.api.employeesResource();

    private readonly monthRes = this.api.monthResource(computed(() => toIsoMonth(this.monthDate())));

    /** salvataggio in corso */
    readonly saving = signal(false);

    /** utente corrente (undefined finché non arriva) */
    readonly me = computed(() => this.meRes.value());

    /** permesso di scrittura: finché /me non risponde si resta in sola lettura */
    readonly canWrite = computed(() => this.me()?.canWrite ?? false);

    readonly contracts = computed<Contract[]>(() => this.contractsRes.value().map(toContract));

    readonly projects = computed<Project[]>(() => {
        const contracts = new Map(this.contracts().map((c) => [c.id, c]));
        return this.projectsRes.value().map((p, i) => toProject(p, i, contracts));
    });

    /** coppie contratto+progetto visibili, ordinate per contratto e codice: le scelte per registrare le ore */
    readonly workItems = computed<WorkItem[]>(() => {
        const contracts = new Map(this.contracts().map((c) => [c.id, c.name]));
        return this.projects()
            .reduce<WorkItem[]>(
                (acc, p) =>
                    acc.concat(
                        p.contractIds.map((c) => ({ key: workItemKey(c, p.id), contractId: c, contract: contracts.get(c) ?? c, projectId: p.id, code: p.code, name: p.name, color: p.color }))
                    ),
                []
            )
            .sort((a, b) => a.contract.localeCompare(b.contract) || a.code.localeCompare(b.code));
    });

    readonly employees = computed(() => this.employeesRes.value().map(toEmployee));

    /** griglia del mese: sempre completa (giorni e persone), vuota finché i dati non arrivano */
    readonly month = computed<EmployeeMonth[]>(() => {
        const d = this.monthDate();
        return toEmployeeMonths(d.getFullYear(), d.getMonth(), this.employees(), this.monthRes.value(), this.today);
    });

    readonly loading = computed(() => [this.meRes, this.contractsRes, this.projectsRes, this.employeesRes, this.monthRes].some((r) => r.isLoading()));

    /** messaggio del primo errore di caricamento, o null */
    readonly loadError = computed(() => {
        const err = [this.meRes, this.contractsRes, this.projectsRes, this.employeesRes, this.monthRes].map((r) => r.error()).find(Boolean);
        return err ? errorMessage(err) : null;
    });

    private projectMap = computed(() => new Map(this.projects().map((p) => [p.id, p])));

    project(id: string): Project {
        return this.projectMap().get(id) ?? unknownProject(id);
    }

    contract(id: string): Contract | undefined {
        return this.contracts().find((c) => c.id === id);
    }

    /** nome del contratto (l'id se non è tra quelli visibili) */
    contractName(id: string | null | undefined): string {
        return id ? (this.contract(id)?.name ?? id) : '';
    }

    /** id dei progetti di un contratto */
    projectsOfContract(contractId: string): string[] {
        return this.projects()
            .filter((p) => p.contractIds.includes(contractId))
            .map((p) => p.id);
    }

    reload() {
        for (const r of [this.meRes, this.contractsRes, this.projectsRes, this.employeesRes, this.monthRes]) r.reload();
    }

    /** Salva (o sostituisce) una giornata. */
    async saveDay(employeeId: number, date: Date, status: EditableStatus, intervals: WorkInterval[], incomplete: IncompleteInterval[] = []) {
        await this.mutate(this.api.saveDay(employeeId, toIsoDate(date), toSaveDayRequest(status, intervals, incomplete)));
    }

    /** Elimina la modifica manuale della giornata. */
    async resetDay(employeeId: number, date: Date) {
        await this.mutate(this.api.resetDay(employeeId, toIsoDate(date)));
    }

    /** Compilazione automatica: salva più giornate in una sola chiamata. Restituisce il numero di giornate salvate. */
    async saveDays(entries: BulkDayInput[]): Promise<number> {
        const res = await this.mutate(
            this.api.saveDays({
                entries: entries.map((e) => ({ employeeId: e.employeeId, date: toIsoDate(e.date), status: e.status, intervals: e.status === 'worked' ? toIntervalDtos(e.intervals) : [] }))
            })
        );
        return res.saved;
    }

    /** Legge più mesi ("yyyy-MM") e restituisce le griglie complete. */
    loadMonths(months: string[]): Observable<EmployeeMonth[][]> {
        if (!months.length) return of([]);
        return forkJoin(months.map((m) => this.api.getMonth(m))).pipe(map((dtos) => dtos.map((dto) => this.toGrid(dto))));
    }

    private toGrid(dto: MonthTimesheetDto) {
        const [y, m] = dto.month.split('-').map(Number);
        return toEmployeeMonths(y, m - 1, this.employees(), dto, this.today);
    }

    private async mutate<T>(request: Observable<T>): Promise<T> {
        this.saving.set(true);
        try {
            const result = await firstValueFrom(request);
            this.monthRes.reload();
            return result;
        } finally {
            this.saving.set(false);
        }
    }
}

export function errorMessage(err: unknown): string {
    if (err instanceof HttpErrorResponse && err.status === 409 && (err.error as ConflictDto)?.occupied) {
        // il server ha rifiutato: orari sovrapposti a progetti senza claim
        const body = err.error as ConflictDto;
        const ranges = [...new Set(body.occupied.map((o) => `${o.start}–${o.end}`))].join(', ');
        return `orario già occupato (${ranges})`;
    }
    if (err instanceof HttpErrorResponse && err.status === 403) return 'non hai i permessi per modificare il timesheet';
    if (err instanceof HttpErrorResponse) return err.status ? `Errore ${err.status}: ${err.statusText || err.message}` : 'Server non raggiungibile';
    return err instanceof Error ? err.message : String(err);
}
