import { Component, computed, inject, signal, isDevMode } from '@angular/core';
import { DatePipe, DecimalPipe, NgClass, registerLocaleData } from '@angular/common';
import localeIt from '@angular/common/locales/it';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { toSignal } from '@angular/core/rxjs-interop';
import { map } from 'rxjs';
import { toIsoMonth } from './models/timesheet.mapper';
import { ButtonModule } from 'primeng/button';
import { DialogModule } from 'primeng/dialog';
import { InputTextModule } from 'primeng/inputtext';
import { IconFieldModule } from 'primeng/iconfield';
import { InputIconModule } from 'primeng/inputicon';
import { AvatarModule } from 'primeng/avatar';
import { TooltipModule } from 'primeng/tooltip';
import { SelectModule } from 'primeng/select';
import { SelectButtonModule } from 'primeng/selectbutton';
import { TimesheetBulkFill } from './bulk-fill';
import { MockUserSwitcher } from './mock/mock-user-switcher';
import { USE_MOCK_API } from './mock/mock.config';
import { exportMonthXlsx } from './timesheet.export';
import { holidayName } from './holidays';
import { PRESENCE, PRESENCE_TYPES, PresenceIcon, isPresence } from './presence';
import {
    DraftRow,
    ProjectGroup,
    WorkFilter,
    WorkItemGroup,
    clock,
    fmt,
    fromRowKey,
    hhmm,
    isIncomplete,
    matchesFilter,
    missingLabel,
    rangesLabel,
    rowDuration,
    rowKey,
    rowsToIncomplete,
    rowsToIntervals,
    toMinutes,
    validateRows,
    workItemGroupsFor
} from './timesheet.utils';
import { DayEntry, EditableStatus, Employee, EmployeeMonth, MAX_DAILY_MINUTES, WorkInterval, fullDayMinutes, workItemKey } from './models/timesheet.model';
import { TimesheetStore, errorMessage } from './service/timesheet.store';

type FilterMode = 'all' | 'contract' | 'project';



interface Selection {
    employee: Employee;
    day: DayEntry;
}

registerLocaleData(localeIt);

const TIMELINE_START = 7 * 60;
const TIMELINE_END = 20 * 60;

@Component({
    selector: 'app-timesheet',
    standalone: true,
    providers: [TimesheetStore],
    imports: [DatePipe, DecimalPipe, NgClass, FormsModule, RouterLink, ButtonModule, DialogModule, InputTextModule, IconFieldModule, InputIconModule, AvatarModule, TooltipModule, SelectModule, SelectButtonModule, TimesheetBulkFill, PresenceIcon, MockUserSwitcher],
    template: `
        <!-- intestazione -->
        <div class="card">
            <!-- utente corrente e permessi (con i mock: select per cambiare utente simulato) -->
            <div class="flex flex-wrap items-center gap-3 mb-4 pb-4 border-b border-surface">
                @if (useMock) {
                    <app-mock-user-switcher (changed)="onUserChanged()" />
                } @else if (store.me()) {
                    <span class="text-sm font-medium"><i class="pi pi-user mr-1"></i>{{ store.me()?.name }}</span>
                }
                @if (store.me(); as me) {
                    @if (me.role === 'admin') {
                        <span class="text-xs px-2 py-1 rounded bg-primary-50 text-primary dark:bg-primary-900/40"><i class="pi pi-shield text-xs mr-1"></i>Amministratore</span>
                    }
                    @if (me.canWrite) {
                        <span class="text-xs px-2 py-1 rounded bg-green-50 text-green-700 dark:bg-green-950/40 dark:text-green-300"><i class="pi pi-pencil text-xs mr-1"></i>Lettura e scrittura</span>
                    } @else {
                        <span class="text-xs px-2 py-1 rounded bg-surface-100 text-surface-700 dark:bg-surface-800 dark:text-surface-200"><i class="pi pi-eye text-xs mr-1"></i>Sola lettura</span>
                    }
                    @if (me.role === 'consultant') {
                        <span class="text-xs px-2 py-1 rounded bg-blue-50 text-blue-700 dark:bg-blue-950/40 dark:text-blue-300"><i class="pi pi-id-card text-xs mr-1"></i>Consulente · solo il proprio timesheet</span>
                    }
                    @if (me.role !== 'admin') {
                        <span class="text-xs text-surface-500">{{ store.projects().length }} progetti visibili</span>
                    }
                }
            </div>
            <div class="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                @if (personId() !== null) {
                    <!-- timesheet di una sola persona -->
                    <div class="flex items-center gap-2">
                        <p-button icon="pi pi-arrow-left" text rounded (onClick)="backToList()" pTooltip="Tutte le persone" tooltipPosition="bottom" ariaLabel="Torna a tutte le persone" />
                        <div>
                            <div class="text-3xl font-bold text-surface-900 dark:text-surface-0">{{ person()?.name ?? (store.loading() ? '...' : 'Persona non trovata') }}</div>
                            <div class="text-surface-500 dark:text-surface-400 mt-1">{{ person()?.role }}@if (person()) { · }Timesheet personale</div>
                        </div>
                    </div>
                } @else {
                    <div>
                        <div class="text-3xl font-bold text-surface-900 dark:text-surface-0">Timesheet</div>
                        <div class="text-surface-500 dark:text-surface-400 mt-1">Ore lavorate per dipendente e ripartizione sui progetti</div>
                    </div>
                }
                <div class="flex flex-wrap items-center gap-2">
                    <p-button icon="pi pi-chevron-left" text rounded (onClick)="shiftMonth(-1)" pTooltip="Mese precedente" tooltipPosition="bottom" />
                    <span class="text-xl font-semibold capitalize min-w-44 text-center">{{ monthDate() | date: 'MMMM yyyy' : '' : 'it' }}</span>
                    <i class="pi pi-spin pi-spinner text-primary w-4" [class.invisible]="!store.loading()" pTooltip="Caricamento..." tooltipPosition="bottom"></i>
                    <p-button icon="pi pi-chevron-right" text rounded (onClick)="shiftMonth(1)" pTooltip="Mese successivo" tooltipPosition="bottom" />
                    <p-button label="Mese corrente" outlined size="small" (onClick)="resetMonth()" [disabled]="isCurrentMonth()" />
                    @if (store.canWrite()) {
                        <p-button label="Compilazione automatica" icon="pi pi-calendar-plus" (onClick)="openBulk([])" />
                    }
                    @if (store.me()?.role === 'admin') {
                        <p-button label="Report" icon="pi pi-chart-bar" outlined routerLink="/apps/timesheet/report" pTooltip="Statistiche e prestazioni del timesheet" tooltipPosition="bottom" />
                    }
                    <p-button label="Esporta Excel" icon="pi pi-file-excel" severity="success" outlined [loading]="exporting()" (onClick)="exportExcel()" pTooltip="Scarica il mese visualizzato (con i filtri attivi)" tooltipPosition="bottom" />
                </div>
            </div>

            @if (store.loadError(); as err) {
                <div class="flex flex-wrap items-center gap-3 mt-4 p-3 rounded-border bg-red-50 text-red-700 dark:bg-red-950/40 dark:text-red-300">
                    <i class="pi pi-exclamation-triangle"></i>
                    <span>Impossibile caricare i dati del timesheet ({{ err }}).</span>
                    <p-button label="Riprova" icon="pi pi-refresh" size="small" severity="danger" text (onClick)="store.reload()" />
                </div>
            }

            <!-- filtro a monte: sulla lista persone; nella vista di una persona filtra le sue ore -->
            <div class="flex flex-wrap items-center gap-3 mt-6 pt-6 border-t border-surface">
                <span class="font-semibold">{{ personId() === null ? 'Persone' : 'Ore' }}</span>
                <p-selectbutton [options]="filterModes" [ngModel]="filterMode()" (ngModelChange)="setFilterMode($event)" optionLabel="label" optionValue="value" [allowEmpty]="false" />

                @if (filterMode() === 'contract') {
                    <p-select
                        class="w-full sm:w-72"
                        [options]="contractOptions()"
                        optionLabel="name"
                        optionValue="id"
                        placeholder="Scegli il contratto"
                        [ngModel]="contractId()"
                        (ngModelChange)="contractId.set($event)"
                        [showClear]="true"
                        [filter]="true"
                        filterBy="name,id"
                        filterPlaceholder="Cerca contratto"
                    >
                        <ng-template #item let-c>
                            <div class="flex items-center gap-2 w-full">
                                <i class="pi pi-briefcase text-surface-500"></i>
                                <span class="flex-1">{{ c.name }}</span>
                                <span class="text-xs text-surface-500">{{ c.projects }} progetti</span>
                                <span class="text-xs px-2 py-0.5 rounded bg-surface-100 dark:bg-surface-800"><i class="pi pi-user text-xs mr-1"></i>{{ c.people }}</span>
                            </div>
                        </ng-template>
                    </p-select>
                }

                @if (filterMode() === 'project') {
                    <!-- tanti progetti: ricerca + raggruppamento per contratto + virtual scroll -->
                    <p-select
                        class="w-full sm:w-96"
                        [options]="projectFilterGroups()"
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
                        (ngModelChange)="setProject($event)"
                        [showClear]="true"
                        emptyFilterMessage="Nessun progetto trovato"
                    >
                        <ng-template #group let-g>
                            <div class="flex items-center gap-2 font-semibold"><i class="pi pi-briefcase text-surface-500"></i>{{ g.label }}</div>
                        </ng-template>
                        <ng-template #selectedItem let-p>
                            <div class="flex items-center gap-2">
                                <span class="w-3 h-3 rounded-full shrink-0" [style.background]="p.color"></span>
                                <span class="text-surface-500 font-mono text-xs">{{ p.code }}</span>
                                <span class="truncate">{{ p.name }}</span>
                            </div>
                        </ng-template>
                        <ng-template #item let-p>
                            <div class="flex items-center gap-2 w-full">
                                <span class="w-3 h-3 rounded-full shrink-0" [style.background]="p.color"></span>
                                <span class="text-surface-500 font-mono text-xs w-14 shrink-0">{{ p.code }}</span>
                                <span class="truncate flex-1">{{ p.name }}</span>
                                <span class="text-xs px-2 py-0.5 rounded bg-surface-100 dark:bg-surface-800" [pTooltip]="p.people + ' persone assegnate'">
                                    <i class="pi pi-user text-xs mr-1"></i>{{ p.people }}
                                </span>
                            </div>
                        </ng-template>
                    </p-select>
                }

                @if (personId() === null) {
                    <span class="text-sm text-surface-500">{{ rows().length }} di {{ totalPeople() }} persone</span>

                    <p-iconfield class="lg:ml-auto">
                        <p-inputicon class="pi pi-search" />
                        <input pInputText type="text" placeholder="Cerca dipendente" [ngModel]="search()" (ngModelChange)="search.set($event)" />
                    </p-iconfield>
                }
                @if (activeFilter()) {
                    <span class="text-sm text-surface-500" [class.lg:ml-auto]="personId() !== null"><i class="pi pi-filter text-xs mr-1"></i>Ore mostrate solo per {{ filterMode() === 'contract' ? 'il contratto' : 'il progetto' }} selezionato</span>
                }
            </div>
        </div>

        <!-- KPI -->
        <div class="grid grid-cols-12 gap-4 mb-4">
            @for (kpi of kpis(); track kpi.label) {
                <div class="col-span-12 sm:col-span-6 xl:col-span-3">
                    <div class="card mb-0 flex items-center gap-4">
                        <div class="flex items-center justify-center rounded-border w-12 h-12 bg-primary-50 dark:bg-primary-900/40">
                            <i [class]="kpi.icon + ' text-primary text-xl'"></i>
                        </div>
                        <div>
                            <div class="text-surface-500 dark:text-surface-400 text-sm font-medium">{{ kpi.label }}</div>
                            <div class="text-2xl font-bold text-surface-900 dark:text-surface-0">{{ kpi.value }}</div>
                        </div>
                    </div>
                </div>
            }
        </div>

        <!-- legenda: altezza fissa, identica in mesi pieni e vuoti -->
        <div class="card">
            <!-- legenda stati e segnalazioni -->
            <div class="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-surface-500">
                @for (t of presenceTypes; track t) {
                    <span class="flex items-center gap-1"><app-presence-icon [type]="t" [size]="0.85" />{{ presenceLabel[t] }}</span>
                }
                <span class="flex items-center gap-1"><span class="inline-block w-4 h-4 rounded border-2 border-yellow-400"></span>Orari incompleti ({{ issueCounts().incomplete }})</span>
                <span class="flex items-center gap-1"><span class="inline-block w-4 h-4 rounded border-2 border-red-500"></span>Oltre 10 ore ({{ issueCounts().overtime }})</span>
                <span class="text-xs ml-auto">Clicca una cella per il dettaglio della giornata</span>
            </div>
        </div>

        <!-- griglia dipendenti x giorni -->
        <div class="card p-0 overflow-hidden">
            <div class="overflow-x-auto" style="container-type: inline-size">
                <!-- layout fisso: tutte le colonne giorno nella larghezza disponibile, scroll solo sotto ~1024px -->
                <table class="w-full table-fixed border-collapse text-sm min-w-[64rem]">
                    <thead>
                        <tr class="h-12">
                            <th class="sticky left-0 z-20 bg-surface-0 dark:bg-surface-900 text-left px-2 py-2 w-28 border-b border-r border-surface">Dipendente</th>
                            @for (d of headerDays(); track d.date.getTime()) {
                                <th
                                    class="px-0 py-1 border-b border-surface font-medium"
                                    [ngClass]="columnBg(d, true)"
                                    [pTooltip]="d.holiday ?? undefined"
                                    tooltipPosition="top"
                                >
                                    <div class="text-[0.6rem] uppercase opacity-70">{{ d.date | date: 'EEEEE' : '' : 'it' }}</div>
                                    <div class="text-xs" [class.font-bold]="d.today">{{ d.date.getDate() }}</div>
                                </th>
                            }
                            <th class="sticky right-0 z-20 bg-surface-0 dark:bg-surface-900 px-1 py-2 w-16 text-xs border-b border-l border-surface">Totale</th>
                        </tr>
                    </thead>
                    <tbody>
                        @for (row of rows(); track row.employee.id) {
                            <tr class="h-12 hover:bg-surface-50 dark:hover:bg-surface-800/50">
                                <td class="sticky left-0 z-10 bg-surface-0 dark:bg-surface-900 px-2 py-1 border-b border-r border-surface">
                                    <!-- nome e cognome mai tagliati: vanno a capo se serve -->
                                    <!-- clic sul nome: timesheet della sola persona, stesso mese -->
                                    <a
                                        class="group block cursor-pointer"
                                        [class.pointer-events-none]="personId() !== null"
                                        [routerLink]="['/apps/timesheet', row.employee.id]"
                                        [queryParams]="navParams()"
                                        [pTooltip]="personId() === null ? 'Apri il timesheet di ' + row.employee.name : undefined"
                                        tooltipPosition="right"
                                    >
                                        <div class="font-semibold text-sm leading-tight text-surface-900 dark:text-surface-0 break-words group-hover:text-primary group-hover:underline">{{ row.employee.firstName }}</div>
                                        <div class="font-semibold text-sm leading-tight text-surface-900 dark:text-surface-0 break-words group-hover:text-primary group-hover:underline">{{ row.employee.lastName }}</div>
                                    </a>
                                    <!-- compilazione automatica: icona nell'angolo in alto a destra (solo con permesso di scrittura) -->
                                    @if (store.canWrite()) {
                                    <button
                                        type="button"
                                        class="absolute top-0.5 right-0.5 p-0.5 leading-none rounded cursor-pointer text-surface-400 hover:text-primary hover:bg-surface-100 dark:hover:bg-surface-800"
                                        (click)="openBulk([row.employee.id])"
                                        pTooltip="Compila automaticamente"
                                        tooltipPosition="right"
                                        aria-label="Compila automaticamente"
                                    >
                                        <i class="pi pi-calendar-plus" style="font-size: 0.7rem"></i>
                                    </button>
                                    }
                                </td>
                                @for (day of row.days; track day.date.getTime()) {
                                    <!-- tutta la cella è cliccabile; il bordo è un contorno interno (non occupa spazio) -->
                                    <td
                                        class="h-12 p-0 border-b border-surface text-center align-middle overflow-hidden cursor-pointer hover:bg-primary-50 dark:hover:bg-primary-900/30 focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary"
                                        [ngClass]="cellClass(day, headerDays()[$index])"
                                        [pTooltip]="cellIssues(day)"
                                        [tooltipDisabled]="!cellIssues(day)"
                                        tooltipPosition="top"
                                        tabindex="0"
                                        role="button"
                                        (click)="open(row.employee, day)"
                                        (keydown.enter)="open(row.employee, day)"
                                    >
                                            @switch (day.status) {
                                                @case ('worked') {
                                                    <!-- font proporzionale alla larghezza della griglia: il massimo che lascia hh:mm su una riga -->
                                                    <div class="font-normal whitespace-nowrap tabular-nums text-black dark:text-surface-0" style="font-size: clamp(0.8rem, calc(1.05cqi - 2px), 0.9rem)">{{ hhmm(day.total) }}</div>
                                                }
                                                @case ('present') {
                                                    <app-presence-icon type="present" [pTooltip]="presenceLabel.present" />
                                                }
                                                @case ('absent') {
                                                    <app-presence-icon type="absent" [pTooltip]="presenceLabel.absent" />
                                                }
                                                @case ('remote') {
                                                    <app-presence-icon type="remote" [pTooltip]="presenceLabel.remote" />
                                                }
                                                @case ('support') {
                                                    <app-presence-icon type="support" [pTooltip]="presenceLabel.support" />
                                                }
                                                @case ('future') {
                                                    <span class="text-surface-300 dark:text-surface-600">·</span>
                                                }
                                                @case ('weekend') {
                                                    <i class="pi pi-plus text-xs text-surface-300 dark:text-surface-600"></i>
                                                }
                                                @case ('holiday') {
                                                    <i class="pi pi-plus text-xs text-surface-300 dark:text-surface-600"></i>
                                                }
                                            }
                                    </td>
                                }
                                <td class="sticky right-0 z-10 bg-surface-0 dark:bg-surface-900 px-1 py-1 border-b border-l border-surface text-center text-xs font-bold whitespace-nowrap tabular-nums">{{ hhmm(row.total) }}</td>
                            </tr>
                        } @empty {
                            <tr>
                                <td [attr.colspan]="headerDays().length + 2" class="p-8 text-center text-surface-500">Nessun dipendente trovato</td>
                            </tr>
                        }
                    </tbody>
                </table>
            </div>
        </div>

        <app-timesheet-bulk-fill
            [(visible)]="bulkVisible"
            [preselected]="bulkPreselected()"
            [visibleEmployeeIds]="visibleIds()"
            [month]="monthDate()"
            [today]="today"
            (applied)="onBulkApplied($event)"
        />

        @if (bulkMessage()) {
            <div class="fixed bottom-6 right-6 z-50 flex items-center gap-3 px-4 py-3 rounded-border shadow-lg text-white" [ngClass]="noticeError() ? 'bg-red-600' : 'bg-green-600'">
                <i class="pi" [ngClass]="noticeError() ? 'pi-exclamation-triangle' : 'pi-check-circle'"></i>{{ bulkMessage() }}
                <button type="button" class="cursor-pointer" (click)="bulkMessage.set('')"><i class="pi pi-times"></i></button>
            </div>
        }

        <!-- dettaglio / modifica giornata -->
        <p-dialog [visible]="!!selected()" (visibleChange)="!$event && close()" [modal]="true" [dismissableMask]="true" [style]="{ width: '56rem' }" [breakpoints]="{ '960px': '95vw' }">
            <ng-template #header>
                @if (selected(); as s) {
                    <div class="flex items-center gap-3">
                        <p-avatar [label]="s.employee.initials" shape="circle" [style]="{ 'background-color': avatarColor(s.employee.id), color: '#fff' }" />
                        <div>
                            <div class="font-bold text-lg">{{ s.employee.name }}</div>
                            <div class="text-sm text-surface-500"><span class="capitalize">{{ s.day.date | date: 'EEEE d MMMM yyyy' : '' : 'it' }}</span>
                                @if (holidayOf(s.day.date); as h) {
                                    <span class="ml-2 text-xs px-2 py-0.5 rounded bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300">{{ h }}</span>
                                }
                            </div>
                        </div>
                    </div>
                }
            </ng-template>

            @if (selected(); as s) {
                <div class="flex flex-wrap items-center gap-3 mb-6">
                    <span class="font-medium">Giornata</span>
                    <p-selectbutton [options]="statusOptions" [ngModel]="draftStatus()" (ngModelChange)="draftStatus.set($event)" optionLabel="label" optionValue="value" [allowEmpty]="false" [disabled]="readOnly()">
                        <ng-template #item let-o>
                            <span class="flex items-center gap-2">
                                @if (isPresence(o.value)) {
                                    <app-presence-icon [type]="o.value" [size]="0.9" />
                                } @else {
                                    <i [class]="o.icon"></i>
                                }
                                {{ o.label }}
                            </span>
                        </ng-template>
                    </p-selectbutton>
                    @if (s.day.edited) {
                        <span class="text-xs px-2 py-1 rounded bg-primary-50 dark:bg-primary-900/40 text-primary"><i class="pi pi-pencil text-xs mr-1"></i>Modificata manualmente</span>
                    }
                </div>

                @if (readOnly()) {
                    <div class="flex items-center gap-2 mb-4 p-3 rounded-border bg-surface-100 dark:bg-surface-800 text-sm text-surface-600 dark:text-surface-300">
                        <i class="pi pi-eye"></i>
                        Sola lettura: non hai i permessi per modificare il timesheet.
                    </div>
                }
                @if (draftStatus() === 'worked') {
                    <!-- timeline (anteprima live) -->
                    <div class="relative h-12 rounded-border bg-surface-100 dark:bg-surface-800">
                        @for (iv of draftIntervals(); track $index) {
                            <div
                                class="absolute top-1 bottom-1 rounded-md text-white text-xs font-semibold flex items-center justify-center overflow-hidden"
                                [class.opacity-40]="isLocked(iv)"
                                [style.left.%]="pos(iv.start)"
                                [style.width.%]="pos(iv.end) - pos(iv.start)"
                                [style.background]="projectOf(iv.projectId).color"
                                [pTooltip]="projectOf(iv.projectId).name + ' (' + store.contractName(iv.contractId) + ') · ' + clock(iv.start) + '–' + clock(iv.end)"
                            >
                                {{ fmt(iv.end - iv.start) }}
                            </div>
                        }
                    </div>
                    <div class="relative h-5 text-xs text-surface-500 mb-6">
                        @for (h of timelineHours(); track h) {
                            <span class="absolute -translate-x-1/2" [style.left.%]="pos(h * 60)">{{ h }}</span>
                        }
                    </div>

                    <!-- intervalli modificabili -->
                    <div class="flex flex-col gap-2">
                        <div class="hidden md:grid grid-cols-12 gap-2 text-xs font-semibold uppercase text-surface-500 px-1">
                            <span class="col-span-5">Progetto · contratto</span>
                            <span class="col-span-2">Dalle</span>
                            <span class="col-span-2">Alle</span>
                            <span class="col-span-2 text-right">Durata</span>
                        </div>
                        @for (row of draftRows(); track $index; let i = $index) {
                            <div class="grid grid-cols-12 gap-2 items-center p-1 rounded-border" [ngClass]="rowErrors()[i] ? 'bg-red-50 dark:bg-red-900/20' : rowIncomplete(row) ? 'bg-yellow-50 dark:bg-yellow-900/20' : ''">
                                <p-select
                                    class="col-span-12 md:col-span-5 w-full"
                                    [disabled]="readOnly() || !!row.locked"
                                    [options]="row.locked || isLocked(row) ? editorAllItemGroups() : editorItemGroups()"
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
                                <input pInputText type="time" step="900" class="col-span-5 md:col-span-2 w-full" [ngModel]="row.start" (ngModelChange)="updateRow(i, { start: $event })" [disabled]="readOnly() || !!row.locked" aria-label="Ora inizio" />
                                <input pInputText type="time" step="900" class="col-span-5 md:col-span-2 w-full" [ngModel]="row.end" (ngModelChange)="updateRow(i, { end: $event })" [disabled]="readOnly() || !!row.locked" aria-label="Ora fine" />
                                <span class="col-span-1 md:col-span-2 text-right font-medium">{{ rowDuration(row) }}</span>
                                @if (row.locked) {
                                    @if (readOnly()) {
                                        <span class="col-span-1 flex justify-end pr-3 text-surface-400"><i class="pi pi-lock"></i></span>
                                    } @else {
                                        <p-button class="col-span-1 flex justify-end" icon="pi pi-lock" severity="secondary" text rounded (onClick)="setLocked(i, false)" pTooltip="Sblocca per modificare" />
                                    }
                                } @else if (!readOnly()) {
                                    <p-button class="col-span-1 flex justify-end" icon="pi pi-trash" severity="danger" text rounded (onClick)="removeRow(i)" pTooltip="Elimina intervallo" />
                                }
                                @if (row.locked && !rowErrors()[i]) {
                                    <span class="col-span-12 text-xs text-surface-500 px-1">
                                        <i class="pi pi-lock text-xs mr-1"></i>{{ filterMode() === 'contract' ? 'Contratto' : 'Progetto' }} fuori dal filtro: bloccato
                                        @if (!readOnly()) {
                                            · <a class="cursor-pointer text-primary hover:underline" (click)="setLocked(i, false)">sblocca per modificare</a>
                                        }
                                    </span>
                                } @else if (isLocked(row) && !rowErrors()[i]) {
                                    <span class="col-span-12 text-xs text-surface-500 px-1">
                                        <i class="pi pi-lock-open text-xs mr-1"></i>Fuori dal filtro, sbloccato · <a class="cursor-pointer text-primary hover:underline" (click)="setLocked(i, true)">blocca</a>
                                    </span>
                                } @else if (rowErrors()[i]) {
                                    <span class="col-span-12 text-xs text-red-500 px-1">{{ rowErrors()[i] }}</span>
                                } @else if (rowIncomplete(row)) {
                                    <span class="col-span-12 text-xs text-yellow-700 dark:text-yellow-400 px-1"><i class="pi pi-exclamation-triangle text-xs mr-1"></i>{{ missingLabel(row) }} · non conteggiato nel totale</span>
                                }
                            </div>
                        } @empty {
                            <div class="text-center text-surface-500 py-6 border border-dashed border-surface rounded-border">Nessun orario inserito per questa giornata</div>
                        }
                    </div>
                    @if (!readOnly()) {
                        <div class="flex flex-wrap items-center gap-2 mt-2">
                            <p-button label="Aggiungi intervallo" icon="pi pi-plus" text (onClick)="addRow()" />
                            @if (lockedCount()) {
                                <p-button [label]="'Sblocca progetti fuori filtro (' + lockedCount() + ')'" icon="pi pi-lock-open" text severity="secondary" (onClick)="unlockAll()" />
                            }
                        </div>
                    }

                    @if (draftIncompleteCount()) {
                        <div class="flex items-center gap-2 mt-3 p-3 rounded-border border-2 border-yellow-400 bg-yellow-50 dark:bg-yellow-900/20 text-sm">
                            <i class="pi pi-exclamation-triangle text-yellow-600"></i>
                            {{ draftIncompleteCount() === 1 ? '1 intervallo incompleto' : draftIncompleteCount() + ' intervalli incompleti' }}: puoi salvare, la giornata resterà segnalata in giallo.
                        </div>
                    }
                    @if (draftDay().total > maxDaily) {
                        <div class="flex items-center gap-2 mt-3 p-3 rounded-border border-2 border-red-500 bg-red-50 dark:bg-red-900/20 text-sm">
                            <i class="pi pi-exclamation-circle text-red-500"></i>
                            Totale di {{ fmt(draftDay().total) }}: supera le 10 ore giornaliere.
                        </div>
                    }

                    <!-- riepilogo per progetto -->
                    @if (draftIntervals().length) {
                        <div class="flex flex-wrap gap-3 mt-4">
                            @for (seg of segments(draftDay()); track seg.key) {
                                <div class="flex-1 min-w-40 p-3 rounded-border border border-surface">
                                    <div class="flex items-center gap-2 text-sm text-surface-500">
                                        <span class="w-3 h-3 rounded-full" [style.background]="seg.color"></span>{{ seg.name }}
                                    </div>
                                    <div class="text-xs text-surface-500">{{ seg.contract }}</div>
                                    <div class="text-xl font-bold mt-1">{{ fmt(seg.minutes) }} <span class="text-sm font-normal text-surface-500">({{ seg.pct | number: '1.0-0' }}%)</span></div>
                                </div>
                            }
                            <div class="flex-1 min-w-40 p-3 rounded-border bg-primary text-primary-contrast">
                                <div class="text-sm opacity-80">Totale giornata</div>
                                <div class="text-xl font-bold mt-1">{{ fmt(draftDay().total) }}</div>
                            </div>
                        </div>
                    }
                } @else if (statusError()) {
                    <div class="flex items-center gap-3 p-4 rounded-border bg-red-50 dark:bg-red-900/20 text-red-700 dark:text-red-300">
                        <i class="pi pi-exclamation-circle"></i>
                        <span>{{ statusError() }}</span>
                    </div>
                } @else {
                    <div class="flex items-center gap-3 p-4 rounded-border bg-surface-100 dark:bg-surface-800">
                        <app-presence-icon [type]="$any(draftStatus())" [size]="1.4" />
                        <span>Giornata segnata come <b>{{ statusLabel(draftStatus()) }}</b>, senza orari: salvando, gli eventuali orari della giornata verranno rimossi.</span>
                    </div>
                }
            }

            <ng-template #footer>
                <div class="flex flex-wrap items-center gap-2 w-full">
                    @if (selected()?.day?.edited && !readOnly()) {
                        <p-button label="Ripristina originale" icon="pi pi-replay" severity="secondary" text (onClick)="resetDay()" [disabled]="store.saving()" />
                    }
                    <span class="flex-1"></span>
                    @if (readOnly()) {
                        <p-button label="Chiudi" severity="secondary" outlined (onClick)="close()" />
                    } @else {
                        <p-button label="Annulla" severity="secondary" outlined (onClick)="close()" />
                        <p-button label="Salva" icon="pi pi-check" (onClick)="save()" [disabled]="hasErrors()" [loading]="store.saving()" />
                    }
                </div>
            </ng-template>
        </p-dialog>
    `
})
export class Timesheet {
    readonly store = inject(TimesheetStore);

    /** con i mock compare la select dell'utente simulato */
    /** select utenti: con i mock e, in sviluppo, con il backend (header X-Debug-User) */
    readonly useMock = USE_MOCK_API || isDevMode();

    /** utente senza permesso di scrittura: dettaglio giornata in sola lettura */
    readonly readOnly = computed(() => !this.store.canWrite());

    onUserChanged() {
        this.close();
        this.bulkVisible.set(false);
        this.store.reload();
    }

    private route = inject(ActivatedRoute);

    private router = inject(Router);

    /** id della persona nella vista singola (/apps/timesheet/:employeeId), null = tutte */
    readonly personId = toSignal(this.route.paramMap.pipe(map((p) => (p.has('employeeId') ? Number(p.get('employeeId')) : null))), {
        initialValue: this.route.snapshot.paramMap.has('employeeId') ? Number(this.route.snapshot.paramMap.get('employeeId')) : null
    });

    readonly person = computed(() => this.store.employees().find((e) => e.id === this.personId()));

    readonly today = this.store.today;

    // --- compilazione automatica ---
    bulkVisible = signal(false);

    bulkPreselected = signal<number[]>([]);

    bulkMessage = signal('');

    /** true se il messaggio in basso è un errore */
    noticeError = signal(false);

    exporting = signal(false);

    private bulkMessageTimer?: ReturnType<typeof setTimeout>;

    /** mese visualizzato (nello store: cambiandolo parte la chiamata del mese) */
    monthDate = this.store.monthDate;

    /** "yyyy-MM" del mese visualizzato, passato nei link */
    monthKey = computed(() => toIsoMonth(this.monthDate()));

    constructor() {
        // ?m=yyyy-MM&f=contract|project&c=contratto&p=progetto: mese e filtro arrivando dal clic sul nome (o tornando alla lista)
        const q = this.route.snapshot.queryParamMap;
        const m = /^(\d{4})-(\d{2})$/.exec(q.get('m') ?? '');
        if (m) this.monthDate.set(new Date(+m[1], +m[2] - 1, 1));
        const f = q.get('f');
        if (f === 'contract' && q.get('c')) {
            this.filterMode.set('contract');
            this.contractId.set(q.get('c'));
        } else if (f === 'project') {
            this.filterMode.set('project');
            this.projectId.set(q.get('p'));
        }
    }

    /** mese e filtro da portare nei link (vista persona <-> lista) */
    navParams = computed(() => {
        const mode = this.filterMode();
        return {
            m: this.monthKey(),
            f: mode === 'all' ? undefined : mode,
            c: mode === 'contract' ? (this.contractId() ?? undefined) : undefined,
            p: mode === 'project' ? (this.projectId() ?? undefined) : undefined
        };
    });

    backToList() {
        this.router.navigate(['/apps/timesheet'], { queryParams: this.navParams() });
    }

    search = signal('');

    selected = signal<Selection | null>(null);

    readonly projects = this.store.projects;

    // --- filtro a monte sulla lista persone ---
    readonly filterModes: { label: string; value: FilterMode }[] = [
        { label: 'Tutti', value: 'all' },
        { label: 'Per contratto', value: 'contract' },
        { label: 'Per progetto', value: 'project' }
    ];

    filterMode = signal<FilterMode>('all');

    contractId = signal<string | null>(null);

    projectId = signal<string | null>(null);

    readonly totalPeople = computed(() => this.store.employees().length);

    /** contratti con il numero di persone */
    contractOptions = computed(() =>
        this.store.contracts().map((c) => {
            const projects = this.store.projectsOfContract(c.id);
            return { ...c, projects: projects.length, people: this.store.employees().filter((e) => e.contractIds.includes(c.id)).length };
        })
    );

    /** progetti raggruppati per contratto, con il numero di persone assegnate al contratto (un progetto su più contratti compare in ognuno) */
    projectFilterGroups = computed<ProjectGroup[]>(() => {
        const groups = new Map<string, ProjectGroup>();
        const employees = this.store.employees();
        for (const p of this.store.projects()) {
            for (const c of p.contractIds) {
                const label = this.store.contractName(c);
                if (!groups.has(label)) groups.set(label, { label, items: [] });
                groups.get(label)!.items.push({ ...p, people: employees.filter((e) => e.contractIds.includes(c)).length });
            }
        }
        return [...groups.values()].sort((a, b) => a.label.localeCompare(b.label));
    });


    readonly statusOptions: { label: string; value: EditableStatus; icon?: string }[] = [
        { label: 'Orari', value: 'worked', icon: 'pi pi-clock' },
        ...PRESENCE_TYPES.map((t) => ({ label: PRESENCE[t].label, value: t as EditableStatus }))
    ];

    readonly presenceTypes = PRESENCE_TYPES;

    readonly presenceLabel = PRESENCE_TYPES.reduce((acc, t) => ({ ...acc, [t]: PRESENCE[t].label }), {} as Record<(typeof PRESENCE_TYPES)[number], string>);

    readonly isPresence = isPresence;

    statusLabel(status: EditableStatus) {
        return this.statusOptions.find((o) => o.value === status)?.label ?? '';
    }

    /** griglia del mese dallo store (sempre completa, vuota durante il caricamento) */
    private data = this.store.month;

    // --- bozza della giornata in modifica ---
    draftStatus = signal<EditableStatus>('worked');

    draftRows = signal<DraftRow[]>([]);

    /** errore per ciascuna riga (stringa vuota = ok) */
    /** nell'editor le righe incomplete sono ammesse (segnalate in giallo) */
    rowErrors = computed(() => validateRows(this.draftRows(), true, this.selected()?.day.hidden ?? []));

    /** presenza/assenza su una giornata con fasce occupate non visibili: non consentito (si mostrano solo gli orari) */
    statusError = computed(() => {
        const hidden = this.selected()?.day.hidden ?? [];
        if (this.draftStatus() === 'worked') return '';
        const locked = this.draftRows().filter((r) => r.locked);
        if (locked.length) return `Non puoi segnare la giornata come ${this.statusLabel(this.draftStatus())}: contiene orari di progetti fuori dal filtro attivo.`;
        if (!hidden.length) return '';
        return `Non puoi segnare la giornata come ${this.statusLabel(this.draftStatus())}: orario già occupato (${rangesLabel(hidden)}).`;
    });

    draftIncompleteCount = computed(() => rowsToIncomplete(this.draftRows()).length);

    readonly maxDaily = MAX_DAILY_MINUTES;

    readonly missingLabel = missingLabel;

    /** conteggio giornate da verificare nella vista */
    issueCounts = computed(() => {
        let incomplete = 0;
        let overtime = 0;
        for (const r of this.rows())
            for (const d of r.days) {
                if (d.incomplete.length) incomplete++;
                if (fullDayMinutes(d) > MAX_DAILY_MINUTES) overtime++;
            }
        return { incomplete, overtime };
    });

    hasErrors = computed(() => (this.draftStatus() === 'worked' ? this.rowErrors().some(Boolean) : !!this.statusError()));

    draftIntervals = computed<WorkInterval[]>(() => rowsToIntervals(this.draftRows(), this.rowErrors()));

    draftDay = computed(() => {
        const intervals = this.draftIntervals();
        return { intervals, total: intervals.reduce((s, i) => s + i.end - i.start, 0) };
    });

    /** intervallo orario della timeline: almeno 7-20, esteso se serve */
    private range = computed(() => {
        const iv = this.draftIntervals();
        const start = Math.min(TIMELINE_START, ...iv.map((i) => Math.floor(i.start / 60) * 60));
        const end = Math.max(TIMELINE_END, ...iv.map((i) => Math.ceil(i.end / 60) * 60));
        return { start, end };
    });

    timelineHours = computed(() => {
        const { start, end } = this.range();
        return Array.from({ length: (end - start) / 60 + 1 }, (_, i) => start / 60 + i);
    });

    isCurrentMonth = computed(() => this.monthDate().getFullYear() === this.today.getFullYear() && this.monthDate().getMonth() === this.today.getMonth());

    rows = computed(() => {
        const mode = this.filterMode();
        const contract = this.contractId();
        const project = this.projectId();
        const q = this.search().trim().toLowerCase();
        const person = this.personId();
        const rows =
            person !== null
                ? this.data().filter((r) => r.employee.id === person)
                : this.data().filter(({ employee: e }) => {
                      // persone assegnate al contratto / a un contratto del progetto
                      if (mode === 'contract' && contract && !e.contractIds.includes(contract)) return false;
                      if (mode === 'project' && project && !e.contractIds.some((c) => this.store.project(project).contractIds.includes(c))) return false;
                      return !q || e.name.toLowerCase().includes(q) || e.role.toLowerCase().includes(q);
                  });
        // filtro contratto/progetto: nelle celle solo le ore registrate su quel contratto / quel progetto
        const filter = this.activeFilter();
        return filter ? rows.map((r) => this.onlyMatching(r, filter)) : rows;
    });

    /** giorni del mese, calcolati dalla data (indipendenti dalle modifiche dei singoli) */
    headerDays = computed(() => {
        const m = this.monthDate();
        const count = new Date(m.getFullYear(), m.getMonth() + 1, 0).getDate();
        return Array.from({ length: count }, (_, i) => {
            const date = new Date(m.getFullYear(), m.getMonth(), i + 1);
            const weekend = date.getDay() === 0 || date.getDay() === 6;
            const holiday = holidayName(date);
            return { date, weekend, holiday, off: weekend || !!holiday, today: date.toDateString() === this.today.toDateString() };
        });
    });

    grandTotal = computed(() => this.rows().reduce((s, r) => s + r.total, 0));

    /**
     * select dell'editor: coppie contratto+progetto dei contratti assegnati alla persona, un gruppo per contratto;
     * con un filtro attivo solo le coppie del filtro
     */
    editorItemGroups = computed<WorkItemGroup[]>(() => {
        const e = this.selected()?.employee;
        if (!e) return [];
        const filter = this.activeFilter();
        const items = this.store.workItems().filter((i) => matchesFilter(filter, i));
        return workItemGroupsFor(items, e.contractIds);
    });

    /** tutte le coppie visibili (per mostrare le righe bloccate, anche su contratti non più assegnati) */
    editorAllItemGroups = computed<WorkItemGroup[]>(() => {
        const e = this.selected()?.employee;
        return e ? workItemGroupsFor(this.store.workItems(), e.contractIds, 'Contratti non assegnati') : [];
    });

    readonly rowKey = rowKey;

    readonly fromRowKey = fromRowKey;

    /** intervallo fuori dal filtro attivo (nel dettaglio: visibile ma non modificabile) */
    isLocked(i: { projectId: string | null; contractId: string | null }) {
        return !!this.activeFilter() && !!i.projectId && !matchesFilter(this.activeFilter(), i);
    }

    kpis = computed(() => {
        const rows = this.rows();
        const workedDays = rows.reduce((s, r) => s + r.days.filter((d) => d.status === 'worked').length, 0);
        const absences = rows.reduce((s, r) => s + r.days.filter((d) => d.status === 'absent').length, 0);
        const lastIdx = this.isCurrentMonth() ? this.today.getDate() - 1 : -1;
        const present = (status: string) => ['worked', 'present', 'remote', 'support'].includes(status);
        const presentToday = lastIdx >= 0 ? rows.filter((r) => present(r.days[lastIdx].status)).length : null;
        // consulente (utente collegato a una persona): giornate con presenza nel mese fino a oggi
        const me = this.store.me();
        const person = !!me && me.role !== 'admin' && me.employeeId != null;
        const workedUntilToday = rows.reduce((s, r) => s + r.days.filter((d, i) => (lastIdx < 0 || i <= lastIdx) && present(d.status)).length, 0);
        return [
            { label: 'Ore totali nel mese', value: this.fmt(this.grandTotal()), icon: 'pi pi-clock' },
            { label: 'Media per giornata', value: this.fmt(workedDays ? Math.round(this.grandTotal() / workedDays) : 0), icon: 'pi pi-chart-line' },
            person
                ? { label: 'Giorni lavorati', value: String(workedUntilToday), icon: 'pi pi-calendar-plus' }
                : { label: 'Presenti oggi', value: presentToday === null ? '—' : `${presentToday} / ${rows.length}`, icon: 'pi pi-users' },
            { label: 'Giorni di assenza', value: String(absences), icon: 'pi pi-calendar-times' }
        ];
    });

    shiftMonth(delta: number) {
        const d = this.monthDate();
        this.monthDate.set(new Date(d.getFullYear(), d.getMonth() + delta, 1));
    }

    resetMonth() {
        this.monthDate.set(new Date(this.today.getFullYear(), this.today.getMonth(), 1));
    }

    visibleIds = computed(() => this.rows().map((r) => r.employee.id));

    /** descrizione dei filtri attivi, riportata nel file Excel */
    private filterLabel() {
        const parts: string[] = [];
        if (this.personId() !== null) return 'Persona: ' + (this.person()?.name ?? '');
        if (this.filterMode() === 'contract' && this.contractId()) parts.push('Contratto: ' + (this.store.contract(this.contractId()!)?.name ?? ''));
        else if (this.filterMode() === 'project' && this.projectId()) {
            const p = this.store.project(this.projectId()!);
            parts.push(`Progetto: ${p.code} ${p.name}`);
        } else parts.push('Tutte le persone');
        if (this.search().trim()) parts.push(`Ricerca: "${this.search().trim()}"`);
        return parts.join(' · ');
    }

    async exportExcel() {
        this.exporting.set(true);
        try {
            await exportMonthXlsx({
                rows: this.rows(),
                month: this.monthDate(),
                today: this.today,
                filterLabel: this.filterLabel(),
                filter: this.activeFilter(),
                project: (id) => this.store.project(id),
                contractName: (id) => this.store.contractName(id)
            });
        } finally {
            this.exporting.set(false);
        }
    }

    openBulk(employeeIds: number[]) {
        // nella vista di una persona la compilazione automatica parte già su di lei
        this.bulkPreselected.set(employeeIds.length || this.personId() === null ? employeeIds : [this.personId()!]);
        this.bulkVisible.set(true);
    }

    onBulkApplied(count: number) {
        this.notify(`${count} giornate compilate`);
    }

    /** messaggio temporaneo in basso a destra */
    notify(text: string, error = false) {
        this.noticeError.set(error);
        this.bulkMessage.set(text);
        clearTimeout(this.bulkMessageTimer);
        this.bulkMessageTimer = setTimeout(() => this.bulkMessage.set(''), error ? 6000 : 4000);
    }

    setFilterMode(mode: FilterMode) {
        this.filterMode.set(mode);
        if (mode !== 'project' && this.projectId()) this.setProject(null);
        if (mode !== 'contract') this.contractId.set(null);
    }

    setProject(id: string | null) {
        this.projectId.set(id);
    }

    /** filtro attivo: un contratto (le ore registrate su quel contratto) o un progetto (su qualunque contratto); null = tutto */
    activeFilter = computed<WorkFilter | null>(() =>
        this.filterMode() === 'contract' && this.contractId()
            ? { contractId: this.contractId()! }
            : this.filterMode() === 'project' && this.projectId()
              ? { projectId: this.projectId()! }
              : null
    );

    /** stessa riga con le sole ore che rientrano nel filtro (le fasce nascoste restano per la soglia delle 10 ore) */
    private onlyMatching(row: EmployeeMonth, filter: WorkFilter): EmployeeMonth {
        const days = row.days.map((d) => {
            const intervals = d.intervals.filter((i) => matchesFilter(filter, i));
            const incomplete = d.incomplete.filter((i) => matchesFilter(filter, i));
            const other = d.intervals.filter((i) => !matchesFilter(filter, i)).reduce((s, i) => s + i.end - i.start, 0);
            return { ...d, intervals, incomplete, total: intervals.reduce((s, i) => s + i.end - i.start, 0), filteredOutMinutes: other };
        });
        return { ...row, days, total: days.reduce((s, d) => s + d.total, 0) };
    }

    /** progetti del contratto filtrato */
    contractProjects = computed(() => (this.contractId() ? this.store.projectsOfContract(this.contractId()!) : []));

    rowIncomplete(row: DraftRow) {
        return isIncomplete(row);
    }

    /** bordo cella: rosso oltre 10 ore, giallo se orari incompleti */
    /**
     * Sfondo della colonna giorno (toni pastello):
     * oggi verde salvia, sabati/domeniche/festivi rosa cipria. L'intestazione è un tono più intenso.
     */
    columnBg(d: { today: boolean; off: boolean }, header = false): string[] {
        if (d.today) return header ? ['bg-emerald-100', 'text-emerald-800', 'dark:bg-emerald-900/50', 'dark:text-emerald-200'] : ['bg-emerald-50', 'dark:bg-emerald-950/40'];
        if (d.off) return header ? ['bg-rose-100', 'text-rose-800', 'dark:bg-rose-900/40', 'dark:text-rose-200'] : ['bg-rose-50', 'dark:bg-rose-950/30'];
        return [];
    }

    cellClass(day: DayEntry, d: { today: boolean; off: boolean }) {
        const classes = this.columnBg(d);
        if (fullDayMinutes(day) > MAX_DAILY_MINUTES) classes.push('ring-2', 'ring-inset', 'ring-red-500');
        else if (day.incomplete.length) classes.push('ring-2', 'ring-inset', 'ring-yellow-400');
        return classes;
    }

    cellIssues(day: DayEntry): string {
        const issues: string[] = [];
        const full = fullDayMinutes(day);
        if (full > MAX_DAILY_MINUTES) issues.push(`Oltre 10 ore (${this.fmt(full)}${day.filteredOutMinutes ? ', inclusi progetti fuori filtro' : ''})`);
        if (day.incomplete.length) issues.push(day.incomplete.length === 1 ? '1 intervallo incompleto' : `${day.incomplete.length} intervalli incompleti`);
        return issues.join(' · ');
    }

    open(employee: Employee, day: DayEntry) {
        // nel dettaglio sempre la giornata completa, anche se la griglia mostra solo le ore filtrate
        day = this.data().find((r) => r.employee.id === employee.id)?.days.find((d) => d.date.getTime() === day.date.getTime()) ?? day;
        this.draftStatus.set(isPresence(day.status) ? day.status : 'worked');
        const rows: (DraftRow & { sort: number })[] = [
            ...day.intervals.map((i) => ({ projectId: i.projectId, contractId: i.contractId, start: this.clock(i.start), end: this.clock(i.end), sort: i.start, locked: this.isLocked(i) })),
            ...day.incomplete.map((i) => ({
                projectId: i.projectId ?? '',
                contractId: i.contractId ?? '',
                start: i.start === null ? '' : this.clock(i.start),
                end: i.end === null ? '' : this.clock(i.end),
                sort: i.start ?? i.end ?? 24 * 60,
                locked: this.isLocked(i)
            }))
        ];
        this.draftRows.set(rows.sort((a, b) => a.sort - b.sort).map(({ sort, ...r }) => r));
        this.selected.set({ employee, day });
    }

    close() {
        this.selected.set(null);
    }

    updateRow(index: number, patch: Partial<DraftRow>) {
        this.draftRows.update((rows) => rows.map((r, i) => (i === index ? { ...r, ...patch } : r)));
    }

    addRow() {
        const rows = this.draftRows();
        const last = rows[rows.length - 1];
        const start = (last && toMinutes(last.end)) ?? 9 * 60;
        const end = Math.min(start + 60, 23 * 60 + 45);
        // contratto+progetto proposto: ultima riga modificabile, altrimenti la prima coppia dei contratti della persona (nel filtro)
        const filter = this.activeFilter();
        const assigned = this.selected()?.employee.contractIds ?? [];
        const items = this.store.workItems().filter((i) => matchesFilter(filter, i) && assigned.includes(i.contractId));
        const lastEditable = [...rows].reverse().find((r) => !r.locked && r.projectId && r.contractId);
        const item = (lastEditable && items.find((i) => i.projectId === lastEditable.projectId && i.contractId === lastEditable.contractId)) ?? items[0];
        this.draftRows.set([...rows, { projectId: item?.projectId ?? '', contractId: item?.contractId ?? '', start: this.clock(start), end: this.clock(end) }]);
    }

    /** righe fuori filtro ancora bloccate */
    lockedCount = computed(() => this.draftRows().filter((r) => r.locked).length);

    /** blocca/sblocca una riga di un progetto fuori filtro */
    setLocked(index: number, locked: boolean) {
        if (this.readOnly()) return;
        this.draftRows.update((rows) => rows.map((r, i) => (i === index ? { ...r, locked } : r)));
    }

    unlockAll() {
        if (this.readOnly()) return;
        this.draftRows.update((rows) => rows.map((r) => ({ ...r, locked: false })));
    }

    removeRow(index: number) {
        this.draftRows.update((rows) => rows.filter((_, i) => i !== index));
    }

    async save() {
        const s = this.selected();
        if (!s || this.readOnly() || this.hasErrors() || this.store.saving()) return;
        try {
            await this.store.saveDay(s.employee.id, s.day.date, this.draftStatus(), this.draftIntervals(), rowsToIncomplete(this.draftRows()));
            this.close();
        } catch (e) {
            this.notify('Salvataggio non riuscito: ' + errorMessage(e), true);
        }
    }

    async resetDay() {
        const s = this.selected();
        if (!s || this.readOnly() || this.store.saving()) return;
        try {
            await this.store.resetDay(s.employee.id, s.day.date);
            this.close();
        } catch (e) {
            this.notify('Ripristino non riuscito: ' + errorMessage(e), true);
        }
    }

    readonly rowDuration = rowDuration;

    projectOf(id: string) {
        return this.store.project(id);
    }

    /** minuti per contratto+progetto nella giornata, nell'ordine in cui compaiono */
    segments(day: Pick<DayEntry, 'intervals' | 'total'>) {
        const map = new Map<string, { projectId: string; contractId: string; minutes: number }>();
        for (const iv of day.intervals) {
            const key = workItemKey(iv.contractId, iv.projectId);
            const seg = map.get(key) ?? { projectId: iv.projectId, contractId: iv.contractId, minutes: 0 };
            seg.minutes += iv.end - iv.start;
            map.set(key, seg);
        }
        return [...map].map(([key, { projectId, contractId, minutes }]) => {
            const p = this.store.project(projectId);
            return { key, minutes, name: p.name, contract: this.store.contractName(contractId), color: p.color, pct: day.total ? (minutes / day.total) * 100 : 0 };
        });
    }

    pos(minutes: number) {
        const { start, end } = this.range();
        return ((minutes - start) / (end - start)) * 100;
    }

    readonly fmt = fmt;

    readonly hhmm = hhmm;

    readonly holidayOf = holidayName;

    readonly clock = clock;

    avatarColor(id: number) {
        return `hsl(${(id * 47) % 360} 55% 50%)`;
    }
}
