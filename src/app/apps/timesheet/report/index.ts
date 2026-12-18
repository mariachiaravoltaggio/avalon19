import { Component, computed, inject, signal } from '@angular/core';
import { DatePipe, PercentPipe, registerLocaleData } from '@angular/common';
import localeIt from '@angular/common/locales/it';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { rxResource } from '@angular/core/rxjs-interop';
import { ButtonModule } from 'primeng/button';
import { ChartModule } from 'primeng/chart';
import { DatePickerModule } from 'primeng/datepicker';
import { SelectModule } from 'primeng/select';
import { SelectButtonModule } from 'primeng/selectbutton';
import { TableModule } from 'primeng/table';
import { TooltipModule } from 'primeng/tooltip';
import { LayoutService } from '../../../layout/service/layout.service';
import { toIsoMonth } from '../models/timesheet.mapper';
import { MAX_DAILY_MINUTES } from '../models/timesheet.model';
import { TimesheetStore } from '../service/timesheet.store';
import { ProjectGroup, WorkFilter, clock, fmt } from '../timesheet.utils';
import { STANDARD_DAY_MINUTES, computeReport } from './report.stats';

registerLocaleData(localeIt);

type FilterMode = 'all' | 'contract' | 'project';
type Preset = 'month' | 'quarter' | 'year' | 'twelve';

/** colori dei grafici (una sola serie per grafico: niente legenda, il colore non codifica categorie) */
const CHART = {
    light: { bar: '#257de0', text: '#64748b', grid: '#e2e8f0' },
    dark: { bar: '#338ced', text: '#94a3b8', grid: '#334155' }
};

/**
 * Report del timesheet (solo amministratori): statistiche su un periodo di uno o più mesi,
 * con lo stesso filtro della pagina principale (tutti / contratto / progetto).
 */
@Component({
    selector: 'app-timesheet-report',
    standalone: true,
    providers: [TimesheetStore],
    imports: [DatePipe, PercentPipe, FormsModule, RouterLink, ButtonModule, ChartModule, DatePickerModule, SelectModule, SelectButtonModule, TableModule, TooltipModule],
    template: `
        @if (store.me() && !isAdmin()) {
            <div class="card flex items-center gap-3">
                <i class="pi pi-lock text-2xl text-surface-500"></i>
                <div>
                    <div class="font-semibold text-lg">Report riservato agli amministratori</div>
                    <a routerLink="/apps/timesheet" class="text-primary">Torna al timesheet</a>
                </div>
            </div>
        } @else {
            <!-- intestazione: periodo e filtro -->
            <div class="card">
                <div class="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                    <div class="flex items-center gap-2">
                        <p-button icon="pi pi-arrow-left" text rounded routerLink="/apps/timesheet" pTooltip="Torna al timesheet" tooltipPosition="bottom" ariaLabel="Torna al timesheet" />
                        <div>
                            <div class="text-3xl font-bold text-surface-900 dark:text-surface-0">Report timesheet</div>
                            <div class="text-surface-500 dark:text-surface-400 mt-1">
                                {{ from() | date: 'd MMMM yyyy' : '' : 'it' }} – {{ to() | date: 'd MMMM yyyy' : '' : 'it' }}
                                @if (isPartial()) {
                                    <span>(dati fino a oggi)</span>
                                }
                            </div>
                        </div>
                    </div>
                    <div class="flex flex-wrap items-center gap-2">
                        <i class="pi pi-spin pi-spinner text-primary w-4" [class.invisible]="!loading()" pTooltip="Caricamento..." tooltipPosition="bottom"></i>
                        <p-selectbutton [options]="presets" [ngModel]="preset()" (ngModelChange)="applyPreset($event)" optionLabel="label" optionValue="value" [allowEmpty]="true" />
                        <p-datepicker
                            [ngModel]="range()"
                            (ngModelChange)="setRange($event)"
                            selectionMode="range"
                            view="month"
                            dateFormat="mm/yy"
                            [readonlyInput]="true"
                            [showIcon]="true"
                            placeholder="Periodo (mesi)"
                            inputStyleClass="w-44"
                        />
                    </div>
                </div>

                @if (store.loadError() || monthsRes.error()) {
                    <div class="flex items-center gap-3 mt-4 p-3 rounded-border bg-red-50 text-red-700 dark:bg-red-950/40 dark:text-red-300">
                        <i class="pi pi-exclamation-triangle"></i>
                        <span>Impossibile caricare i dati del report.</span>
                        <p-button label="Riprova" icon="pi pi-refresh" size="small" severity="danger" text (onClick)="reload()" />
                    </div>
                }

                <div class="flex flex-wrap items-center gap-3 mt-6 pt-6 border-t border-surface">
                    <span class="font-semibold">Filtro</span>
                    <p-selectbutton [options]="filterModes" [ngModel]="filterMode()" (ngModelChange)="setFilterMode($event)" optionLabel="label" optionValue="value" [allowEmpty]="false" />
                    @if (filterMode() === 'contract') {
                        <p-select
                            class="w-full sm:w-72"
                            [options]="store.contracts()"
                            optionLabel="name"
                            optionValue="id"
                            placeholder="Scegli il contratto"
                            [ngModel]="contractId()"
                            (ngModelChange)="contractId.set($event)"
                            [showClear]="true"
                            [filter]="true"
                            filterBy="name,id"
                            filterPlaceholder="Cerca contratto"
                        />
                    }
                    @if (filterMode() === 'project') {
                        <p-select
                            class="w-full sm:w-96"
                            [options]="projectGroups()"
                            [group]="true"
                            optionGroupLabel="label"
                            optionGroupChildren="items"
                            optionLabel="name"
                            optionValue="id"
                            [filter]="true"
                            filterBy="code,name,contracts"
                            filterPlaceholder="Nome, codice o contratto"
                            [virtualScroll]="true"
                            [virtualScrollItemSize]="44"
                            scrollHeight="22rem"
                            placeholder="Scegli il progetto"
                            [ngModel]="projectId()"
                            (ngModelChange)="projectId.set($event)"
                            [showClear]="true"
                        >
                            <ng-template #item let-p>
                                <div class="flex items-center gap-2">
                                    <span class="w-3 h-3 rounded-full shrink-0" [style.background]="p.color"></span>
                                    <span class="text-surface-500 font-mono text-xs w-14 shrink-0">{{ p.code }}</span>
                                    <span class="truncate">{{ p.name }}</span>
                                </div>
                            </ng-template>
                        </p-select>
                    }
                    <span class="text-sm text-surface-500 lg:ml-auto">
                        {{ stats().people }} persone · {{ months().length }} {{ months().length === 1 ? 'mese' : 'mesi' }}
                        @if (filter()) {
                            · <i class="pi pi-filter text-xs"></i> ore solo del {{ filterMode() === 'contract' ? 'contratto' : 'progetto' }} selezionato
                        }
                    </span>
                </div>
            </div>

            <!-- indicatori -->
            <div class="grid grid-cols-12 gap-4 mb-4">
                @for (kpi of kpis(); track kpi.label) {
                    <div class="col-span-12 sm:col-span-6 xl:col-span-3">
                        <div class="card mb-0 h-full flex items-center gap-4" [pTooltip]="kpi.hint" tooltipPosition="top">
                            <div class="flex items-center justify-center rounded-border w-12 h-12 shrink-0 bg-primary-50 dark:bg-primary-900/40">
                                <i [class]="kpi.icon + ' text-primary text-xl'"></i>
                            </div>
                            <div class="min-w-0">
                                <div class="text-surface-500 dark:text-surface-400 text-sm font-medium">{{ kpi.label }}</div>
                                <div class="text-2xl font-bold text-surface-900 dark:text-surface-0">{{ kpi.value }}</div>
                                @if (kpi.sub) {
                                    <div class="text-xs text-surface-500 truncate">{{ kpi.sub }}</div>
                                }
                            </div>
                        </div>
                    </div>
                }
            </div>

            <!-- grafici -->
            <div class="grid grid-cols-12 gap-4 mb-4">
                <div class="col-span-12">
                    <div class="card mb-0">
                        <div class="font-semibold text-lg">Andamento delle ore</div>
                        <div class="text-sm text-surface-500 mb-4">Ore lavorate per {{ stats().trendUnit }}</div>
                        <p-chart type="bar" [data]="trendChart().data" [options]="trendChart().options" height="16rem" />
                    </div>
                </div>
                <div class="col-span-12 xl:col-span-6">
                    <div class="card mb-0 h-full">
                        <div class="font-semibold text-lg">Ore per contratto</div>
                        <div class="text-sm text-surface-500 mb-4">Totale del periodo</div>
                        @if (stats().byContract.length) {
                            <p-chart type="bar" [data]="contractChart().data" [options]="contractChart().options" [height]="barsHeight(stats().byContract.length)" />
                        } @else {
                            <div class="text-surface-500 py-8 text-center">Nessuna ora nel periodo</div>
                        }
                    </div>
                </div>
                <div class="col-span-12 xl:col-span-6">
                    <div class="card mb-0 h-full">
                        <div class="font-semibold text-lg">Progetti con più ore</div>
                        <div class="text-sm text-surface-500 mb-4">Primi {{ topItems().length }} su {{ stats().byWorkItem.length }} (progetto · contratto)</div>
                        @if (topItems().length) {
                            <p-chart type="bar" [data]="projectChart().data" [options]="projectChart().options" [height]="barsHeight(topItems().length)" />
                        } @else {
                            <div class="text-surface-500 py-8 text-center">Nessuna ora nel periodo</div>
                        }
                    </div>
                </div>
                <div class="col-span-12 xl:col-span-6">
                    <div class="card mb-0 h-full">
                        <div class="font-semibold text-lg">Media per giorno della settimana</div>
                        <div class="text-sm text-surface-500 mb-4">Ore medie per giornata lavorata</div>
                        <p-chart type="bar" [data]="weekdayChart().data" [options]="weekdayChart().options" height="14rem" />
                    </div>
                </div>
                <div class="col-span-12 xl:col-span-6">
                    <div class="card mb-0 h-full">
                        <div class="font-semibold text-lg">Giornate per stato</div>
                        <div class="text-sm text-surface-500 mb-4">Numero di giornate nel periodo</div>
                        <p-chart type="bar" [data]="statusChart().data" [options]="statusChart().options" [height]="barsHeight(stats().byStatus.length)" />
                    </div>
                </div>
            </div>

            <!-- dettaglio per persona -->
            <div class="card">
                <div class="font-semibold text-lg mb-4">Prestazioni per persona</div>
                <p-table [value]="stats().persons" sortField="minutes" [sortOrder]="-1" [scrollable]="true" styleClass="p-datatable-sm" [rowHover]="true">
                    <ng-template #header>
                        <tr>
                            <th pSortableColumn="employee.name" style="min-width: 12rem">Persona <p-sortIcon field="employee.name" /></th>
                            <th pSortableColumn="minutes" class="text-right whitespace-nowrap">Ore <p-sortIcon field="minutes" /></th>
                            <th pSortableColumn="workedDays" class="text-right whitespace-nowrap">Giornate <p-sortIcon field="workedDays" /></th>
                            <th pSortableColumn="avgDay" class="text-right whitespace-nowrap">Media/giorno <p-sortIcon field="avgDay" /></th>
                            <th pSortableColumn="attendance" class="text-right whitespace-nowrap">Presenza <p-sortIcon field="attendance" /></th>
                            <th pSortableColumn="absences" class="text-right whitespace-nowrap">Assenze <p-sortIcon field="absences" /></th>
                            <th pSortableColumn="remoteDays" class="text-right whitespace-nowrap">Remoto <p-sortIcon field="remoteDays" /></th>
                            <th pSortableColumn="overtime" class="text-right whitespace-nowrap">Straord. <p-sortIcon field="overtime" /></th>
                            <th pSortableColumn="overLimitDays" class="text-right whitespace-nowrap" pTooltip="Giornate oltre 10 ore">&gt; 10h <p-sortIcon field="overLimitDays" /></th>
                            <th pSortableColumn="incompleteDays" class="text-right whitespace-nowrap" pTooltip="Giornate con orari incompleti">Incompl. <p-sortIcon field="incompleteDays" /></th>
                            <th pSortableColumn="avgStart" class="text-right whitespace-nowrap">Entrata <p-sortIcon field="avgStart" /></th>
                            <th pSortableColumn="avgEnd" class="text-right whitespace-nowrap">Uscita <p-sortIcon field="avgEnd" /></th>
                        </tr>
                    </ng-template>
                    <ng-template #body let-p>
                        <tr>
                            <td>
                                <a [routerLink]="['/apps/timesheet', p.employee.id]" [queryParams]="personParams()" class="font-medium hover:text-primary hover:underline">{{ p.employee.name }}</a>
                                <div class="text-xs text-surface-500">{{ p.employee.role }}</div>
                            </td>
                            <td class="text-right whitespace-nowrap font-semibold">{{ fmt(p.minutes) }}</td>
                            <td class="text-right whitespace-nowrap">{{ p.workedDays }}</td>
                            <td class="text-right whitespace-nowrap">{{ fmt(p.avgDay) }}</td>
                            <td class="text-right whitespace-nowrap">{{ p.attendance | percent: '1.0-0' : 'it' }}</td>
                            <td class="text-right whitespace-nowrap">{{ p.absences }}</td>
                            <td class="text-right whitespace-nowrap">{{ p.remoteDays }}</td>
                            <td class="text-right whitespace-nowrap">{{ fmt(p.overtime) }}</td>
                            <td class="text-right whitespace-nowrap" [class.text-red-500]="p.overLimitDays > 0">{{ p.overLimitDays }}</td>
                            <td class="text-right whitespace-nowrap" [class.text-yellow-600]="p.incompleteDays > 0">{{ p.incompleteDays }}</td>
                            <td class="text-right whitespace-nowrap">{{ time(p.avgStart) }}</td>
                            <td class="text-right whitespace-nowrap">{{ time(p.avgEnd) }}</td>
                        </tr>
                    </ng-template>
                    <ng-template #emptymessage>
                        <tr>
                            <td colspan="12" class="text-center text-surface-500">Nessuna persona nel filtro</td>
                        </tr>
                    </ng-template>
                </p-table>
            </div>

            <!-- dettaglio per progetto e contratto -->
            <div class="card">
                <div class="font-semibold text-lg mb-4">Ore per progetto e contratto</div>
                <p-table [value]="stats().byWorkItem" sortField="minutes" [sortOrder]="-1" [scrollable]="true" styleClass="p-datatable-sm" [rowHover]="true" [paginator]="stats().byWorkItem.length > 15" [rows]="15">
                    <ng-template #header>
                        <tr>
                            <th pSortableColumn="code" style="min-width: 14rem">Progetto <p-sortIcon field="code" /></th>
                            <th pSortableColumn="contract">Contratto <p-sortIcon field="contract" /></th>
                            <th pSortableColumn="people" class="text-right whitespace-nowrap">Persone <p-sortIcon field="people" /></th>
                            <th pSortableColumn="minutes" class="text-right whitespace-nowrap">Ore <p-sortIcon field="minutes" /></th>
                            <th style="min-width: 12rem">Quota sul totale</th>
                        </tr>
                    </ng-template>
                    <ng-template #body let-i>
                        <tr>
                            <td>
                                <div class="flex items-center gap-2">
                                    <span class="w-3 h-3 rounded-full shrink-0" [style.background]="i.color"></span>
                                    <span class="text-surface-500 font-mono text-xs w-14 shrink-0">{{ i.code }}</span>
                                    <span>{{ i.name }}</span>
                                </div>
                            </td>
                            <td>{{ i.contract }}</td>
                            <td class="text-right whitespace-nowrap">{{ i.people }}</td>
                            <td class="text-right whitespace-nowrap font-semibold">{{ fmt(i.minutes) }}</td>
                            <td>
                                <div class="flex items-center gap-2">
                                    <div class="flex-1 h-2 rounded bg-surface-100 dark:bg-surface-800 overflow-hidden">
                                        <div class="h-full rounded bg-primary" [style.width.%]="share(i.minutes) * 100"></div>
                                    </div>
                                    <span class="text-xs text-surface-500 w-10 text-right">{{ share(i.minutes) | percent: '1.0-1' : 'it' }}</span>
                                </div>
                            </td>
                        </tr>
                    </ng-template>
                    <ng-template #emptymessage>
                        <tr>
                            <td colspan="5" class="text-center text-surface-500">Nessuna ora nel periodo</td>
                        </tr>
                    </ng-template>
                </p-table>
            </div>
        }
    `
})
export class TimesheetReport {
    readonly store = inject(TimesheetStore);

    private layout = inject(LayoutService);

    readonly fmt = fmt;

    readonly isAdmin = computed(() => this.store.me()?.role === 'admin');

    // --- periodo (mesi interi) ---
    readonly presets: { label: string; value: Preset }[] = [
        { label: 'Mese', value: 'month' },
        { label: 'Trimestre', value: 'quarter' },
        { label: 'Anno', value: 'year' },
        { label: '12 mesi', value: 'twelve' }
    ];

    preset = signal<Preset | null>('quarter');

    /** primo mese e ultimo mese del periodo (primo giorno di ciascuno) */
    range = signal<Date[]>(this.presetRange('quarter'));

    from = computed(() => this.range()[0]);

    /** ultimo giorno del periodo */
    to = computed(() => {
        const last = this.range()[1] ?? this.range()[0];
        return new Date(last.getFullYear(), last.getMonth() + 1, 0);
    });

    isPartial = computed(() => this.to() >= this.store.today);

    months = computed(() => {
        const out: string[] = [];
        for (let d = new Date(this.from()); d <= this.to(); d = new Date(d.getFullYear(), d.getMonth() + 1, 1)) out.push(toIsoMonth(d));
        return out;
    });

    applyPreset(p: Preset | null) {
        this.preset.set(p);
        if (p) this.range.set(this.presetRange(p));
    }

    setRange(value: (Date | null)[] | null) {
        const [a, b] = value ?? [];
        if (!a) return;
        this.preset.set(null);
        const first = new Date(a.getFullYear(), a.getMonth(), 1);
        this.range.set(b ? [first, new Date(b.getFullYear(), b.getMonth(), 1)] : [first]);
    }

    private presetRange(p: Preset): Date[] {
        const t = this.store.today;
        const month = (offset: number) => new Date(t.getFullYear(), t.getMonth() + offset, 1);
        switch (p) {
            case 'month':
                return [month(0)];
            case 'quarter':
                return [month(-2), month(0)];
            case 'year':
                return [new Date(t.getFullYear(), 0, 1), month(0)];
            case 'twelve':
                return [month(-11), month(0)];
        }
    }

    /** mesi del periodo: si caricano quando l'anagrafica persone è pronta (le griglie si costruiscono su quella) */
    readonly monthsRes = rxResource({
        request: () => (this.isAdmin() && this.store.employees().length ? this.months().join(',') : undefined),
        loader: ({ request }) => this.store.loadMonths(request.split(','))
    });

    loading = computed(() => this.store.loading() || this.monthsRes.isLoading());

    reload() {
        this.store.reload();
        this.monthsRes.reload();
    }

    // --- filtro (come la pagina principale) ---
    readonly filterModes: { label: string; value: FilterMode }[] = [
        { label: 'Tutti', value: 'all' },
        { label: 'Per contratto', value: 'contract' },
        { label: 'Per progetto', value: 'project' }
    ];

    filterMode = signal<FilterMode>('all');

    contractId = signal<string | null>(null);

    projectId = signal<string | null>(null);

    setFilterMode(mode: FilterMode) {
        this.filterMode.set(mode);
        if (mode !== 'contract') this.contractId.set(null);
        if (mode !== 'project') this.projectId.set(null);
    }

    filter = computed<WorkFilter | null>(() =>
        this.filterMode() === 'contract' && this.contractId() ? { contractId: this.contractId()! } : this.filterMode() === 'project' && this.projectId() ? { projectId: this.projectId()! } : null
    );

    /** progetti raggruppati per contratto (un progetto su più contratti compare in ognuno) */
    projectGroups = computed<ProjectGroup[]>(() => {
        const groups = new Map<string, ProjectGroup>();
        for (const p of this.store.projects()) {
            for (const c of p.contractIds) {
                const label = this.store.contractName(c);
                if (!groups.has(label)) groups.set(label, { label, items: [] });
                groups.get(label)!.items.push(p);
            }
        }
        return [...groups.values()].sort((a, b) => a.label.localeCompare(b.label));
    });

    /** filtro e ultimo mese del periodo per i link al timesheet della persona */
    personParams = computed(() => {
        const mode = this.filterMode();
        const m = toIsoMonth(this.to() > this.store.today ? this.store.today : this.to());
        return {
            m,
            f: this.filter() ? mode : undefined,
            c: mode === 'contract' ? (this.contractId() ?? undefined) : undefined,
            p: mode === 'project' ? (this.projectId() ?? undefined) : undefined
        };
    });

    // --- statistiche ---
    stats = computed(() =>
        computeReport({
            rows: (this.monthsRes.value() ?? []).reduce((acc, grid) => acc.concat(grid), []),
            filter: this.filter(),
            projects: this.store.projects(),
            contracts: this.store.contracts(),
            from: this.from(),
            to: this.to()
        })
    );

    kpis = computed(() => {
        const s = this.stats();
        const pct = (v: number) => `${Math.round(v * 100)}%`;
        return [
            { icon: 'pi pi-clock', label: 'Ore totali', value: fmt(s.minutes), sub: `${s.workedDays} giornate con ore`, hint: 'Ore lavorate nel periodo (con il filtro attivo)' },
            { icon: 'pi pi-chart-line', label: 'Media per giornata', value: fmt(s.avgDay), sub: `standard ${fmt(STANDARD_DAY_MINUTES)}`, hint: 'Ore medie per giornata lavorata' },
            { icon: 'pi pi-users', label: 'Persone attive', value: `${s.activePeople} / ${s.people}`, sub: s.activePeople ? `${fmt(Math.round(s.minutes / s.activePeople))} a persona` : '', hint: 'Persone con almeno un\'ora nel periodo, sul totale del filtro' },
            { icon: 'pi pi-calendar-plus', label: 'Tasso di presenza', value: pct(s.attendance), sub: `${s.presenceDays} presenze su ${s.workdays} giornate lavorative`, hint: 'Giornate con presenza (lavorato, presente, remoto, supporto) sulle giornate lavorative trascorse' },
            { icon: 'pi pi-calendar-times', label: 'Giorni di assenza', value: String(s.absences), sub: s.workdays ? `${pct(s.absences / s.workdays)} delle giornate lavorative` : '', hint: 'Giornate segnate come assenza' },
            { icon: 'pi pi-home', label: 'Remoto', value: String(s.remoteDays), sub: s.presenceDays ? `${pct(s.remoteDays / s.presenceDays)} delle presenze` : '', hint: 'Giornate da remoto' },
            { icon: 'pi pi-wrench', label: 'Supporto', value: String(s.supportDays), sub: `${s.presentDays} giornate "presente" senza orari`, hint: 'Giornate di supporto' },
            { icon: 'pi pi-bolt', label: 'Straordinario', value: fmt(s.overtime), sub: `oltre ${fmt(STANDARD_DAY_MINUTES)} al giorno`, hint: 'Somma delle ore oltre le 8 giornaliere (sulla giornata intera)' },
            { icon: 'pi pi-exclamation-circle', label: `Giornate oltre ${fmt(MAX_DAILY_MINUTES)}`, value: String(s.overLimitDays), sub: 'da verificare', hint: 'Giornate sopra la soglia delle 10 ore' },
            { icon: 'pi pi-question-circle', label: 'Orari incompleti', value: String(s.incompleteDays), sub: 'es. uscita non timbrata', hint: 'Giornate con intervalli senza inizio, fine o progetto' },
            { icon: 'pi pi-pencil', label: 'Modificate a mano', value: String(s.editedDays), sub: s.presenceDays ? `${pct(s.editedDays / Math.max(1, s.presenceDays + s.absences))} delle giornate` : '', hint: 'Giornate inserite o corrette manualmente' },
            { icon: 'pi pi-sign-in', label: 'Entrata / uscita media', value: `${this.time(s.avgStart)} – ${this.time(s.avgEnd)}`, sub: 'prima e ultima timbratura', hint: 'Media della prima entrata e dell\'ultima uscita delle giornate con orari' }
        ];
    });

    /** progetti nel grafico: i primi 10 */
    topItems = computed(() => this.stats().byWorkItem.slice(0, 10));

    share(minutes: number) {
        return this.stats().minutes ? minutes / this.stats().minutes : 0;
    }

    time(minutes: number | null) {
        return minutes === null ? '—' : clock(minutes);
    }

    /** altezza dei grafici a barre orizzontali: una riga ogni ~32px */
    barsHeight(n: number) {
        return `${Math.max(120, n * 32 + 40)}px`;
    }

    // --- grafici (chart.js) ---
    trendChart = computed(() => {
        const t = this.stats().trend;
        return this.bars(
            t.map((b) => b.label),
            t.map((b) => b.minutes),
            false
        );
    });

    contractChart = computed(() => {
        const c = this.stats().byContract;
        return this.bars(
            c.map((x) => x.name),
            c.map((x) => x.minutes),
            true,
            (i) => `${c[i].people} persone · ${c[i].projects} progetti`
        );
    });

    projectChart = computed(() => {
        const items = this.topItems();
        return this.bars(
            items.map((x) => `${x.code} ${x.name} · ${x.contract}`),
            items.map((x) => x.minutes),
            true,
            (i) => `${items[i].people} persone`
        );
    });

    weekdayChart = computed(() => {
        // sabato e domenica solo se ci sono ore
        const w = this.stats().byWeekday.filter((d, i) => i < 5 || d.days > 0);
        return this.bars(
            w.map((d) => d.label),
            w.map((d) => d.avg),
            false,
            (i) => `${w[i].days} giornate`
        );
    });

    statusChart = computed(() => {
        const s = this.stats().byStatus;
        return this.bars(
            s.map((x) => x.label),
            s.map((x) => x.days),
            true,
            undefined,
            false
        );
    });

    /** grafico a barre con una sola serie; time = valori in minuti, mostrati in ore (altrimenti giornate) */
    private bars(labels: string[], values: number[], horizontal: boolean, extra?: (i: number) => string, time = true) {
        const c = this.layout.isDarkTheme() ? CHART.dark : CHART.light;
        const format = (v: number) => (time ? fmt(v) : `${v} giornate`);
        const valueAxis = {
            beginAtZero: true,
            ticks: { color: c.text, callback: (v: number | string) => (time ? `${v}h` : v), maxTicksLimit: 6, precision: 0 },
            grid: { color: c.grid, drawTicks: false },
            border: { display: false }
        };
        const categoryAxis = {
            ticks: { color: c.text, autoSkip: true, maxRotation: 0 },
            grid: { display: false },
            border: { color: c.grid }
        };
        return {
            data: {
                labels,
                datasets: [
                    {
                        // ore sull'asse (scala leggibile), minuti esatti nel tooltip
                        data: time ? values.map((v) => v / 60) : values,
                        backgroundColor: c.bar,
                        hoverBackgroundColor: c.bar,
                        borderRadius: 4,
                        borderSkipped: 'start',
                        maxBarThickness: horizontal ? 18 : 28,
                        categoryPercentage: 0.8,
                        barPercentage: 0.9
                    }
                ]
            },
            options: {
                indexAxis: horizontal ? 'y' : 'x',
                maintainAspectRatio: false,
                animation: false,
                plugins: {
                    legend: { display: false },
                    tooltip: {
                        displayColors: false,
                        callbacks: {
                            label: (ctx: { dataIndex: number }) => [format(values[ctx.dataIndex]), ...(extra ? [extra(ctx.dataIndex)] : [])]
                        }
                    }
                },
                scales: horizontal ? { x: valueAxis, y: categoryAxis } : { x: categoryAxis, y: valueAxis }
            }
        };
    }
}
