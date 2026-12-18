import { Component, computed, effect, inject, input, model, output, signal, untracked } from '@angular/core';
import { NgClass } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { DialogModule } from 'primeng/dialog';
import { ButtonModule } from 'primeng/button';
import { MultiSelectModule } from 'primeng/multiselect';
import { DatePickerModule } from 'primeng/datepicker';
import { CheckboxModule } from 'primeng/checkbox';
import { SelectModule } from 'primeng/select';
import { SelectButtonModule } from 'primeng/selectbutton';
import { InputTextModule } from 'primeng/inputtext';
import { TooltipModule } from 'primeng/tooltip';
import { rxResource } from '@angular/core/rxjs-interop';
import { DayEntry, TimeRange, WorkInterval, overlaps } from './models/timesheet.model';
import { toIsoMonth } from './models/timesheet.mapper';
import { TimesheetStore, errorMessage } from './service/timesheet.store';
import { holidayName } from './holidays';
import { PRESENCE, PRESENCE_TYPES, PresenceIcon, PresenceType, isPresence } from './presence';
import { DraftRow, commonContracts, fmt, fromRowKey, rangesLabel, rowDuration, rowKey, rowsToIntervals, validateRows, workItemGroupsFor } from './timesheet.utils';

interface PlannedDay {
    employeeId: number;
    date: Date;
    /** la giornata aveva già ore registrate */
    overwrites: boolean;
}

/** Compilazione automatica: stesso schema orario ricopiato su tutti i giorni di un periodo. */
@Component({
    selector: 'app-timesheet-bulk-fill',
    standalone: true,
    imports: [NgClass, FormsModule, DialogModule, ButtonModule, MultiSelectModule, DatePickerModule, CheckboxModule, SelectModule, SelectButtonModule, InputTextModule, TooltipModule, PresenceIcon],
    template: `
        <p-dialog header="Compilazione automatica" [visible]="visible()" (visibleChange)="visible.set($event)" [modal]="true" [style]="{ width: '60rem' }" [breakpoints]="{ '960px': '95vw' }">
            <div class="flex flex-col gap-8">
                <!-- 1. chi -->
                <section>
                    <div class="font-semibold text-lg mb-3"><span class="text-primary mr-2">1</span>Persone</div>
                    <div class="flex flex-wrap items-center gap-2">
                        <p-multiselect
                            class="w-full md:w-[28rem]"
                            [options]="employeeOptions()"
                            optionLabel="name"
                            optionValue="id"
                            [filter]="true"
                            filterBy="name,role"
                            placeholder="Scegli una o più persone"
                            display="chip"
                            [maxSelectedLabels]="4"
                            selectedItemsLabel="{0} persone selezionate"
                            [ngModel]="employeeIds()"
                            (ngModelChange)="employeeIds.set($event)"
                            appendTo="body"
                        >
                            <ng-template #item let-e>
                                <div class="flex flex-col">
                                    <span>{{ e.name }}</span>
                                    <span class="text-xs text-surface-500">{{ e.role }}</span>
                                </div>
                            </ng-template>
                        </p-multiselect>
                        @if (visibleEmployeeIds().length) {
                            <p-button [label]="'Persone in vista (' + visibleEmployeeIds().length + ')'" text size="small" (onClick)="employeeIds.set(visibleEmployeeIds())" />
                        }
                    </div>
                </section>

                <!-- 2. quando -->
                <section>
                    <div class="font-semibold text-lg mb-3"><span class="text-primary mr-2">2</span>Periodo</div>
                    <div class="flex flex-wrap items-center gap-3">
                        <p-datepicker
                            selectionMode="range"
                            [ngModel]="range()"
                            (ngModelChange)="range.set($event)"
                            dateFormat="dd/mm/yy"
                            [showIcon]="true"
                            [readonlyInput]="true"
                            [numberOfMonths]="1"
                            placeholder="Dal … al …"
                            appendTo="body"
                        />
                        <p-button label="Tutto il mese" text size="small" (onClick)="setWholeMonth()" />
                        <p-button label="Da oggi a fine mese" text size="small" (onClick)="setFromToday()" />
                    </div>
                    <div class="flex flex-wrap items-center gap-6 mt-3">
                        <div class="flex items-center gap-2">
                            <p-checkbox inputId="bulk-sat" [binary]="true" [ngModel]="includeSaturday()" (ngModelChange)="includeSaturday.set($event)" />
                            <label for="bulk-sat">Includi i sabati</label>
                        </div>
                        <div class="flex items-center gap-2">
                            <p-checkbox inputId="bulk-sun" [binary]="true" [ngModel]="includeSunday()" (ngModelChange)="includeSunday.set($event)" />
                            <label for="bulk-sun">Includi le domeniche</label>
                        </div>
                        <div class="flex items-center gap-2">
                            <p-checkbox inputId="bulk-hol" [binary]="true" [ngModel]="includeHolidays()" (ngModelChange)="includeHolidays.set($event)" />
                            <label for="bulk-hol">Includi i festivi</label>
                        </div>
                    </div>
                    @if (holidaysInRange().length) {
                        <div class="text-xs text-surface-500 mt-2">
                            Festivi nel periodo:
                            @for (h of holidaysInRange(); track h.date.getTime(); let last = $last) {
                                {{ h.date.getDate() }}/{{ h.date.getMonth() + 1 }} {{ h.name }}{{ last ? '' : ', ' }}
                            }
                            {{ includeHolidays() ? '(inclusi)' : '(esclusi)' }}
                        </div>
                    }
                </section>

                <!-- 3. tipo di giornata e orario -->
                <section>
                    <div class="font-semibold text-lg mb-3"><span class="text-primary mr-2">3</span>Tipo di giornata</div>
                    <p-selectbutton [options]="modeOptions" [ngModel]="mode()" (ngModelChange)="mode.set($event)" optionLabel="label" optionValue="value" [allowEmpty]="false" class="mb-4">
                        <ng-template #item let-o>
                            <span class="flex items-center gap-2">
                                @if (isPresence(o.value)) {
                                    <app-presence-icon [type]="o.value" [size]="0.9" />
                                } @else {
                                    <i class="pi pi-clock"></i>
                                }
                                {{ o.label }}
                            </span>
                        </ng-template>
                    </p-selectbutton>
                    @if (mode() === 'worked') {
                        <div class="text-sm text-surface-500 mb-2">Orario giornaliero, ricopiato su ogni giorno del periodo</div>
                        <div class="flex flex-col gap-2">
                            @for (row of rows(); track $index; let i = $index) {
                                <div class="grid grid-cols-12 gap-2 items-center p-1 rounded-border" [ngClass]="{ 'bg-red-50 dark:bg-red-900/20': errors()[i] }">
                                    <p-select
                                        class="col-span-12 md:col-span-6 w-full"
                                        [options]="projectGroups()"
                                        [group]="true"
                                        optionGroupLabel="label"
                                        optionGroupChildren="items"
                                        optionLabel="name"
                                        optionValue="key"
                                        [filter]="true"
                                        filterBy="code,name,contract"
                                        filterPlaceholder="Nome, codice o contratto"
                                        [virtualScroll]="true"
                                        [virtualScrollItemSize]="44"
                                        scrollHeight="18rem"
                                        placeholder="Progetto e contratto"
                                        [ngModel]="rowKey(row)"
                                        (ngModelChange)="updateRow(i, fromRowKey($event))"
                                        appendTo="body"
                                    >
                                        <ng-template #group let-g>
                                            <span class="font-semibold">{{ g.label }}</span>
                                        </ng-template>
                                        <ng-template #selectedItem let-p>
                                            <div class="flex items-center gap-2">
                                                <span class="w-3 h-3 rounded-full shrink-0" [style.background]="p.color"></span>
                                                <span class="text-surface-500 font-mono text-xs">{{ p.code }}</span>
                                                <span class="truncate">{{ p.name }}</span>
                                                <span class="text-xs text-surface-500 truncate">· {{ p.contract }}</span>
                                            </div>
                                        </ng-template>
                                        <ng-template #item let-p>
                                            <div class="flex items-center gap-2 w-full">
                                                <span class="w-3 h-3 rounded-full shrink-0" [style.background]="p.color"></span>
                                                <span class="text-surface-500 font-mono text-xs w-14 shrink-0">{{ p.code }}</span>
                                                <span class="truncate flex-1">{{ p.name }}</span>
                                                <span class="text-xs text-surface-500 truncate">{{ p.contract }}</span>
                                            </div>
                                        </ng-template>
                                    </p-select>
                                    <input pInputText type="time" step="900" class="col-span-5 md:col-span-2 w-full" [ngModel]="row.start" (ngModelChange)="updateRow(i, { start: $event })" aria-label="Ora inizio" />
                                    <input pInputText type="time" step="900" class="col-span-5 md:col-span-2 w-full" [ngModel]="row.end" (ngModelChange)="updateRow(i, { end: $event })" aria-label="Ora fine" />
                                    <span class="col-span-1 text-right font-medium">{{ rowDuration(row) }}</span>
                                    <p-button class="col-span-1 flex justify-end" icon="pi pi-trash" severity="danger" text rounded (onClick)="removeRow(i)" pTooltip="Elimina intervallo" />
                                    @if (errors()[i]) {
                                        <span class="col-span-12 text-xs text-red-500 px-1">{{ errors()[i] }}</span>
                                    }
                                </div>
                            }
                        </div>
                        <div class="flex items-center justify-between mt-2">
                            <p-button label="Aggiungi intervallo" icon="pi pi-plus" text (onClick)="addRow()" />
                            <span class="text-sm">Totale giornaliero: <b>{{ fmt(dailyMinutes()) }}</b></span>
                        </div>
                    } @else {
                        <div class="text-sm text-surface-500">Le giornate verranno segnate come <b>{{ modeLabel() }}</b>, senza orari.</div>
                    }
                </section>

                <!-- 4. opzioni -->
                <section>
                    <div class="font-semibold text-lg mb-3"><span class="text-primary mr-2">4</span>Opzioni</div>
                    <div class="flex flex-col gap-3">
                        <div class="flex flex-wrap items-center gap-3">
                            <span>Giornate già compilate:</span>
                            <p-selectbutton [options]="overwriteOptions" [ngModel]="overwrite()" (ngModelChange)="overwrite.set($event)" optionLabel="label" optionValue="value" [allowEmpty]="false" size="small" />
                        </div>
                        <div class="flex items-center gap-2">
                            <p-checkbox inputId="bulk-abs" [binary]="true" [ngModel]="keepAbsences()" (ngModelChange)="keepAbsences.set($event)" />
                            <label for="bulk-abs">Non modificare le giornate di assenza</label>
                        </div>
                    </div>
                </section>

                <!-- anteprima -->
                <div class="p-4 rounded-border" [ngClass]="plan().length ? 'bg-primary-50 dark:bg-primary-900/30' : 'bg-surface-100 dark:bg-surface-800'">
                    @if (plan().length) {
                        <div class="font-semibold">
                            Verranno compilate <b>{{ plan().length }}</b> giornate per <b>{{ plannedPeople() }}</b> {{ plannedPeople() === 1 ? 'persona' : 'persone' }} @if (mode() === 'worked') {
                                · {{ fmt(plan().length * dailyMinutes()) }} in totale
                            } @else {
                                come <b>{{ modeLabel() }}</b>
                            }
                        </div>
                        <div class="text-sm text-surface-600 dark:text-surface-300 mt-1">
                            {{ workingDays().length }} giorni da compilare nel periodo
                            @if (overwrittenCount()) {
                                · <span class="text-orange-600 dark:text-orange-400">{{ overwrittenCount() }} giornate già compilate verranno sovrascritte</span>
                            }
                            @if (skipped().filled) {
                                · {{ skipped().filled }} giornate già compilate lasciate invariate
                            }
                            @if (skipped().absences) {
                                · {{ skipped().absences }} giornate di assenza escluse
                            }
                        </div>
                    } @else {
                        <span class="text-surface-500">{{ emptyReason() }}</span>
                    }
                </div>
                @if (conflicts().length) {
                    <div class="p-3 rounded-border bg-red-50 text-red-700 dark:bg-red-950/40 dark:text-red-300 text-sm">
                        <div class="font-semibold mb-1">
                            <i class="pi pi-exclamation-circle mr-2"></i>{{ conflicts().length }} {{ conflicts().length === 1 ? 'giornata non verrà compilata' : 'giornate non verranno compilate' }}: orario già occupato
                        </div>
                        <ul class="list-none p-0 m-0 flex flex-col gap-0.5">
                            @for (c of conflicts().slice(0, 6); track $index) {
                                <li>{{ employeeName(c.employeeId) }} · {{ c.date.getDate() }}/{{ c.date.getMonth() + 1 }} · {{ rangesLabel(c.ranges) }}</li>
                            }
                            @if (conflicts().length > 6) {
                                <li>e altre {{ conflicts().length - 6 }}</li>
                            }
                        </ul>
                    </div>
                }
                @if (error()) {
                    <div class="p-3 rounded-border bg-red-50 text-red-700 dark:bg-red-950/40 dark:text-red-300"><i class="pi pi-exclamation-triangle mr-2"></i>{{ error() }}</div>
                }
            </div>

            <ng-template #footer>
                <p-button label="Annulla" severity="secondary" outlined (onClick)="visible.set(false)" />
                <p-button label="Applica" icon="pi pi-check" (onClick)="apply()" [disabled]="!canApply()" [loading]="store.saving()" />
            </ng-template>
        </p-dialog>
    `
})
export class TimesheetBulkFill {
    readonly store = inject(TimesheetStore);

    /** errore dell'ultima chiamata */
    error = signal('');

    visible = model(false);

    /** persone preselezionate all'apertura (es. dalla riga di un dipendente) */
    preselected = input<number[]>([]);

    /** persone visibili nella griglia (filtri attivi) */
    visibleEmployeeIds = input<number[]>([]);

    /** mese visualizzato nella pagina: usato come periodo di default */
    month = input.required<Date>();

    today = input(new Date());

    /** numero di giornate salvate */
    applied = output<number>();

    readonly fmt = fmt;

    readonly rowDuration = rowDuration;

    readonly employeeOptions = computed(() => this.store.employees().map((e) => ({ id: e.id, name: e.name, role: e.role })));

    readonly overwriteOptions = [
        { label: 'Sovrascrivi', value: true },
        { label: 'Lascia invariate', value: false }
    ];

    employeeIds = signal<number[]>([]);

    range = signal<(Date | null)[] | null>(null);

    includeSaturday = signal(false);

    includeSunday = signal(false);

    includeHolidays = signal(false);

    overwrite = signal(true);

    keepAbsences = signal(true);

    rows = signal<DraftRow[]>([]);

    /** errori delle righe: orari, e contratto non assegnato a tutte le persone selezionate */
    errors = computed(() => {
        const shared = this.sharedContracts();
        return validateRows(this.rows()).map((e, i) => {
            const r = this.rows()[i];
            return e || (r.projectId && r.contractId && !shared.includes(r.contractId) ? 'Contratto non assegnato a tutte le persone selezionate' : '');
        });
    });

    intervals = computed<WorkInterval[]>(() => rowsToIntervals(this.rows(), this.errors()));

    dailyMinutes = computed(() => this.intervals().reduce((s, i) => s + i.end - i.start, 0));

    /** contratti assegnati a tutte le persone selezionate: le ore si possono registrare solo su questi */
    sharedContracts = computed(() => {
        const ids = new Set(this.employeeIds());
        return commonContracts(this.store.employees().filter((e) => ids.has(e.id)));
    });

    /** coppie contratto+progetto dei contratti comuni alle persone selezionate, un gruppo per contratto */
    projectGroups = computed(() => workItemGroupsFor(this.store.workItems(), this.sharedContracts()));

    readonly rowKey = rowKey;

    readonly fromRowKey = fromRowKey;

    /** tutti i giorni del periodo scelto */
    private periodDays = computed(() => {
        const [from, to] = this.range() ?? [];
        if (!from) return [];
        const end = to ?? from;
        const days: Date[] = [];
        for (let d = new Date(from.getFullYear(), from.getMonth(), from.getDate()); d <= end; d = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1)) days.push(d);
        return days;
    });

    holidaysInRange = computed(() =>
        this.periodDays()
            .map((date) => ({ date, name: holidayName(date) }))
            .filter((h): h is { date: Date; name: string } => !!h.name)
    );

    /** giorni da compilare: sabati, domeniche e festivi solo se inclusi */
    workingDays = computed(() =>
        this.periodDays().filter((d) => {
            const dow = d.getDay();
            if (dow === 6 && !this.includeSaturday()) return false;
            if (dow === 0 && !this.includeSunday()) return false;
            return this.includeHolidays() || !holidayName(d);
        })
    );

    /** mesi ("yyyy-MM") toccati dal periodo, solo a dialog aperto */
    private months = computed(() => (this.visible() ? [...new Set(this.workingDays().map(toIsoMonth))].sort().join(',') : undefined));

    /** giornate già registrate nei mesi del periodo (GET /months/{yyyy-MM} per ciascun mese) */
    private existingRes = rxResource({
        request: () => this.months(),
        loader: ({ request }) => this.store.loadMonths(request ? request.split(',') : [])
    });

    /** true mentre si verificano le giornate già compilate */
    checking = computed(() => this.existingRes.isLoading());

    private existing = computed(() => {
        const map = new Map<string, DayEntry>();
        for (const grid of this.existingRes.value() ?? []) for (const row of grid) for (const day of row.days) map.set(this.key(row.employee.id, day.date), day);
        return map;
    });

    private analysis = computed(() => {
        const plan: PlannedDay[] = [];
        const skipped = { filled: 0, absences: 0 };
        const conflicts: { employeeId: number; date: Date; ranges: TimeRange[] }[] = [];
        const existing = this.existing();
        const intervals = this.intervals();
        const worked = this.mode() === 'worked';
        for (const employeeId of this.employeeIds()) {
            for (const date of this.workingDays()) {
                const day = existing.get(this.key(employeeId, date));
                if (this.keepAbsences() && day?.status === 'absent') {
                    skipped.absences++;
                    continue;
                }
                // fasce occupate da progetti senza claim: la giornata non si può compilare
                const busy = !day ? [] : worked ? day.hidden.filter((h) => intervals.some((i) => overlaps(h, i))) : day.hidden;
                if (busy.length) {
                    conflicts.push({ employeeId, date, ranges: busy });
                    continue;
                }
                const filled = !!day && (day.total > 0 || day.incomplete.length > 0 || isPresence(day.status));
                if (filled && !this.overwrite()) {
                    skipped.filled++;
                    continue;
                }
                plan.push({ employeeId, date, overwrites: filled });
            }
        }
        return { plan, skipped, conflicts };
    });

    plan = computed(() => this.analysis().plan);

    skipped = computed(() => this.analysis().skipped);

    /** giornate escluse perché gli orari cadono su fasce di progetti non accessibili */
    conflicts = computed(() => this.analysis().conflicts);

    readonly rangesLabel = rangesLabel;

    employeeName(id: number) {
        return this.store.employees().find((e) => e.id === id)?.name ?? '';
    }

    plannedPeople = computed(() => new Set(this.plan().map((p) => p.employeeId)).size);

    overwrittenCount = computed(() => this.plan().filter((p) => p.overwrites).length);

    /** 'worked' = con orari, altrimenti giornata senza orari */
    mode = signal<'worked' | PresenceType>('worked');

    readonly modeOptions = [{ label: 'Orari', value: 'worked' }, ...PRESENCE_TYPES.map((t) => ({ label: PRESENCE[t].label, value: t }))];

    readonly isPresence = isPresence;

    modeLabel = computed(() => this.modeOptions.find((o) => o.value === this.mode())?.label ?? '');

    canApply = computed(() => !this.checking() && !this.existingRes.error() && !this.store.saving() && this.plan().length > 0 && (this.mode() !== 'worked' || (this.rows().length > 0 && !this.errors().some(Boolean))));

    emptyReason = computed(() => {
        if (this.checking()) return 'Verifica delle giornate già compilate...';
        if (this.existingRes.error()) return 'Impossibile leggere le giornate esistenti: ' + errorMessage(this.existingRes.error());
        if (!this.employeeIds().length) return 'Seleziona almeno una persona.';
        if (!this.workingDays().length) return 'Scegli un periodo con almeno un giorno lavorativo.';
        if (this.mode() === 'worked' && !this.rows().length) return 'Aggiungi almeno un intervallo orario.';
        return 'Nessuna giornata da compilare con le opzioni scelte.';
    });

    constructor() {
        // reimposta il form a ogni apertura
        effect(() => {
            if (!this.visible()) return;
            untracked(() => this.reset());
        });
    }

    private reset() {
        const ids = this.preselected();
        this.employeeIds.set(ids);
        this.error.set('');
        this.mode.set('worked');
        this.includeSaturday.set(false);
        this.includeSunday.set(false);
        this.includeHolidays.set(false);
        this.overwrite.set(true);
        this.keepAbsences.set(true);
        this.setWholeMonth();
        // proposta: la prima coppia dei contratti comuni alle persone selezionate
        const first = this.store.workItems().find((i) => this.sharedContracts().includes(i.contractId));
        const pick = { projectId: first?.projectId ?? '', contractId: first?.contractId ?? '' };
        this.rows.set([
            { ...pick, start: '09:00', end: '13:00' },
            { ...pick, start: '14:00', end: '18:00' }
        ]);
    }

    setWholeMonth() {
        const m = this.month();
        this.range.set([new Date(m.getFullYear(), m.getMonth(), 1), new Date(m.getFullYear(), m.getMonth() + 1, 0)]);
    }

    setFromToday() {
        const t = this.today();
        this.range.set([new Date(t.getFullYear(), t.getMonth(), t.getDate()), new Date(t.getFullYear(), t.getMonth() + 1, 0)]);
    }

    updateRow(index: number, patch: Partial<DraftRow>) {
        this.rows.update((rows) => rows.map((r, i) => (i === index ? { ...r, ...patch } : r)));
    }

    addRow() {
        const rows = this.rows();
        const last = rows[rows.length - 1];
        const first = this.store.workItems()[0];
        const pick = last ? { projectId: last.projectId, contractId: last.contractId } : { projectId: first?.projectId ?? '', contractId: first?.contractId ?? '' };
        this.rows.set([...rows, { ...pick, start: last?.end ?? '09:00', end: '' }]);
    }

    removeRow(index: number) {
        this.rows.update((rows) => rows.filter((_, i) => i !== index));
    }

    async apply() {
        if (!this.canApply()) return;
        const intervals = this.intervals();
        const status = this.mode();
        this.error.set('');
        try {
            const saved = await this.store.saveDays(this.plan().map((p) => ({ employeeId: p.employeeId, date: p.date, status, intervals: status === 'worked' ? intervals : [] })));
            this.applied.emit(saved);
            this.visible.set(false);
        } catch (e) {
            this.error.set('Salvataggio non riuscito: ' + errorMessage(e));
        }
    }

    private key(employeeId: number, date: Date) {
        return `${employeeId}|${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`;
    }
}
