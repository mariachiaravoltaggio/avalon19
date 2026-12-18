import type { Borders, Cell, Fill, Workbook, Worksheet } from 'exceljs';
import { DayEntry, EmployeeMonth, MAX_DAILY_MINUTES, Project, fullDayMinutes } from './models/timesheet.model';
import { holidayName } from './holidays';
import { PRESENCE, isPresence } from './presence';
import { WorkFilter, clock, matchesFilter } from './timesheet.utils';

export interface ExportOptions {
    rows: EmployeeMonth[];
    month: Date;
    today: Date;
    /** descrizione dei filtri attivi, es. "Contratto: Banca Adriatica" */
    filterLabel: string;
    /** filtro attivo (contratto o progetto); null = tutto */
    filter: WorkFilter | null;
    project: (id: string) => Project;
    /** nome del contratto su cui sono registrate le ore */
    contractName: (id: string | null) => string;
}

// palette pastello coerente con la griglia (ARGB)
const C = {
    header: 'FF334155',
    headerText: 'FFFFFFFF',
    off: 'FFFFF1F2', // rose-50
    offHeader: 'FFFFE4E6', // rose-100
    today: 'FFECFDF5', // emerald-50
    todayHeader: 'FFD1FAE5', // emerald-100
    border: 'FFE2E8F0',
    incomplete: 'FFFACC15', // yellow-400
    overtime: 'FFEF4444', // red-500
    muted: 'FF64748B'
};

const MONTHS = ['gennaio', 'febbraio', 'marzo', 'aprile', 'maggio', 'giugno', 'luglio', 'agosto', 'settembre', 'ottobre', 'novembre', 'dicembre'];
const WEEKDAYS = ['D', 'L', 'M', 'M', 'G', 'V', 'S'];
const WEEKDAYS_LONG = ['domenica', 'lunedì', 'martedì', 'mercoledì', 'giovedì', 'venerdì', 'sabato'];

const fill = (argb: string): Fill => ({ type: 'pattern', pattern: 'solid', fgColor: { argb } });
const thin = (argb = C.border): Partial<Borders> => ({ top: { style: 'thin', color: { argb } }, left: { style: 'thin', color: { argb } }, bottom: { style: 'thin', color: { argb } }, right: { style: 'thin', color: { argb } } });
const thick = (argb: string): Partial<Borders> => ({ top: { style: 'medium', color: { argb } }, left: { style: 'medium', color: { argb } }, bottom: { style: 'medium', color: { argb } }, right: { style: 'medium', color: { argb } } });
/** minuti -> frazione di giorno (formato ora di Excel) */
const xlTime = (minutes: number) => minutes / 1440;
/** Excel salva le date in UTC: mezzanotte UTC evita lo slittamento al giorno prima in Italia */
const xlDate = (d: Date) => new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
const sameDay = (a: Date, b: Date) => a.toDateString() === b.toDateString();
const isOff = (d: Date) => d.getDay() === 0 || d.getDay() === 6 || !!holidayName(d);

/** Giornata esportata: ore filtrate + valori della giornata intera per le segnalazioni. */
type ExportDay = DayEntry & { fullTotal: number; fullIncomplete: number };
type ExportRow = Omit<EmployeeMonth, 'days'> & { days: ExportDay[] };
type Opts = Omit<ExportOptions, 'rows'> & { rows: ExportRow[]; filtered: boolean };

/** Applica il filtro contratto/progetto alle ore: restano solo gli intervalli che vi rientrano. */
function applyFilter(rows: EmployeeMonth[], filter: WorkFilter | null): ExportRow[] {
    return rows.map((row) => {
        const days = row.days.map((d) => {
            const intervals = d.intervals.filter((i) => matchesFilter(filter, i));
            const incomplete = filter ? d.incomplete.filter((i) => matchesFilter(filter, i)) : d.incomplete;
            return { ...d, intervals, incomplete, total: intervals.reduce((s, i) => s + i.end - i.start, 0), fullTotal: fullDayMinutes(d), fullIncomplete: d.incomplete.length };
        });
        return { ...row, days, total: days.reduce((s, d) => s + d.total, 0) };
    });
}

/** Crea e scarica il file Excel del mese, con il filtro attivo applicato a persone e ore. */
export async function exportMonthXlsx(input: ExportOptions): Promise<void> {
    const opts: Opts = { ...input, rows: applyFilter(input.rows, input.filter), filtered: !!input.filter };
    const mod = await import('exceljs');
    const ExcelJS = ((mod as unknown as { default?: typeof mod }).default ?? mod) as typeof mod;
    const wb: Workbook = new ExcelJS.Workbook();
    wb.creator = 'Avalon Timesheet';
    wb.created = new Date();

    const monthName = `${MONTHS[opts.month.getMonth()]} ${opts.month.getFullYear()}`;
    buildMonthSheet(wb.addWorksheet('Mese', { views: [{ state: 'frozen', xSplit: 1, ySplit: 4 }] }), opts, monthName);
    buildDetailSheet(wb.addWorksheet('Dettaglio', { views: [{ state: 'frozen', ySplit: 1 }] }), opts);
    buildProjectSheet(wb.addWorksheet('Per progetto', { views: [{ state: 'frozen', ySplit: 1 }] }), opts);

    const buffer = await wb.xlsx.writeBuffer();
    const blob = new Blob([buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `timesheet-${opts.month.getFullYear()}-${String(opts.month.getMonth() + 1).padStart(2, '0')}.xlsx`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** Foglio 1: griglia dipendenti x giorni, come nella pagina. */
function buildMonthSheet(ws: Worksheet, opts: Opts, monthName: string) {
    const days = opts.rows[0]?.days.map((d) => d.date) ?? [];
    const lastCol = days.length + 2;

    ws.getCell(1, 1).value = opts.filtered ? `Timesheet ${monthName} — ${opts.filterLabel}` : `Timesheet ${monthName}`;
    ws.getCell(1, 1).font = { bold: true, size: 14 };
    ws.getCell(2, 1).value = `${opts.filterLabel} · ${opts.rows.length} ${opts.rows.length === 1 ? 'persona' : 'persone'} · ${opts.filtered ? 'ore conteggiate solo sui progetti del filtro · ' : ''}esportato il ${new Date().toLocaleString('it-IT')}`;
    ws.getCell(2, 1).font = { color: { argb: C.muted }, size: 9 };

    // intestazioni: riga 3 giorno della settimana, riga 4 numero
    ws.getCell(4, 1).value = 'Dipendente';
    ws.getCell(4, lastCol).value = 'Totale';
    days.forEach((d, i) => {
        const col = i + 2;
        ws.getCell(3, col).value = WEEKDAYS[d.getDay()];
        ws.getCell(4, col).value = d.getDate();
        const bg = sameDay(d, opts.today) ? C.todayHeader : isOff(d) ? C.offHeader : C.header;
        for (const r of [3, 4]) {
            const cell = ws.getCell(r, col);
            cell.fill = fill(bg);
            cell.font = { bold: r === 4, color: { argb: bg === C.header ? C.headerText : 'FF1E293B' }, size: r === 3 ? 8 : 10 };
            cell.alignment = { horizontal: 'center', vertical: 'middle' };
        }
        const h = holidayName(d);
        if (h) ws.getCell(4, col).note = h;
    });
    for (const col of [1, lastCol]) {
        for (const r of [3, 4]) {
            const cell = ws.getCell(r, col);
            cell.fill = fill(C.header);
            cell.font = { bold: true, color: { argb: C.headerText } };
            cell.alignment = { horizontal: col === 1 ? 'left' : 'center', vertical: 'middle' };
        }
    }

    // righe dipendenti
    opts.rows.forEach((row, r) => {
        const rowIdx = 5 + r;
        const nameCell = ws.getCell(rowIdx, 1);
        nameCell.value = row.employee.name;
        nameCell.font = { bold: true };
        nameCell.border = thin();
        row.days.forEach((day, i) => {
            const cell = ws.getCell(rowIdx, i + 2);
            if (day.status === 'worked' && (day.total > 0 || !opts.filtered)) {
                cell.value = xlTime(day.total);
                cell.numFmt = '[h]:mm';
            } else if (isPresence(day.status)) {
                cell.value = PRESENCE[day.status].label;
                cell.font = { size: 8, color: { argb: 'FF' + PRESENCE[day.status].color.slice(1).toUpperCase() } };
            }
            cell.alignment = { horizontal: 'center', vertical: 'middle' };
            if (sameDay(day.date, opts.today)) cell.fill = fill(C.today);
            else if (isOff(day.date)) cell.fill = fill(C.off);
            // stesse segnalazioni della griglia: rosso oltre 10 ore, giallo se incompleta
            // segnalazioni calcolate sulla giornata intera della persona, anche con il filtro attivo
            if (day.fullTotal > MAX_DAILY_MINUTES) {
                cell.border = thick(C.overtime);
                cell.note = `Oltre 10 ore nella giornata (${clock(day.fullTotal)})`;
            } else if (day.fullIncomplete) {
                cell.border = thick(C.incomplete);
                cell.note = `${day.fullIncomplete} intervallo/i incompleto/i nella giornata`;
            } else {
                cell.border = thin();
            }
        });
        const total = ws.getCell(rowIdx, lastCol);
        total.value = { formula: `SUM(${colLetter(2)}${rowIdx}:${colLetter(lastCol - 1)}${rowIdx})`, result: xlTime(row.total) };
        total.numFmt = '[h]:mm';
        total.font = { bold: true };
        total.alignment = { horizontal: 'center' };
        total.border = thin();
    });

    // totale generale
    const totalRow = 5 + opts.rows.length;
    ws.getCell(totalRow, 1).value = 'Totale';
    ws.getCell(totalRow, 1).font = { bold: true };
    const grand = ws.getCell(totalRow, lastCol);
    grand.value = { formula: `SUM(${colLetter(lastCol)}5:${colLetter(lastCol)}${totalRow - 1})`, result: xlTime(opts.rows.reduce((s, r) => s + r.total, 0)) };
    grand.numFmt = '[h]:mm';
    grand.font = { bold: true };
    grand.alignment = { horizontal: 'center' };

    // legenda
    const legendRow = totalRow + 2;
    const legend: [string, (c: Cell) => void][] = [
        ['Oggi', (c) => (c.fill = fill(C.today))],
        ['Sabato, domenica, festivo', (c) => (c.fill = fill(C.off))],
        ['Orari incompleti', (c) => (c.border = thick(C.incomplete))],
        ['Oltre 10 ore', (c) => (c.border = thick(C.overtime))]
    ];
    legend.forEach(([label, style], i) => {
        style(ws.getCell(legendRow + i, 2));
        ws.getCell(legendRow + i, 3).value = label;
        ws.getCell(legendRow + i, 3).font = { size: 9, color: { argb: C.muted } };
    });

    ws.getColumn(1).width = 24;
    for (let c = 2; c < lastCol; c++) ws.getColumn(c).width = 6.5;
    ws.getColumn(lastCol).width = 9;
    ws.getRow(4).height = 18;
    ws.pageSetup = { orientation: 'landscape', fitToPage: true, fitToWidth: 1, fitToHeight: 0, paperSize: 9 };
}

/** Foglio 2: un intervallo per riga. */
function buildDetailSheet(ws: Worksheet, opts: Opts) {
    ws.columns = [
        { header: 'Dipendente', key: 'name', width: 24 },
        { header: 'Data', key: 'date', width: 12, style: { numFmt: 'dd/mm/yyyy' } },
        { header: 'Giorno', key: 'weekday', width: 11 },
        { header: 'Codice', key: 'code', width: 9 },
        { header: 'Progetto', key: 'project', width: 26 },
        { header: 'Contratto', key: 'contract', width: 20 },
        { header: 'Dalle', key: 'start', width: 8, style: { numFmt: 'hh:mm' } },
        { header: 'Alle', key: 'end', width: 8, style: { numFmt: 'hh:mm' } },
        { header: 'Durata', key: 'duration', width: 9, style: { numFmt: '[h]:mm' } },
        { header: 'Note', key: 'note', width: 26 }
    ];
    styleHeaderRow(ws);

    for (const row of opts.rows) {
        for (const day of row.days) {
            const base = { name: row.employee.name, date: xlDate(day.date), weekday: WEEKDAYS_LONG[day.date.getDay()] };
            const holiday = holidayName(day.date);
            if (isPresence(day.status)) {
                ws.addRow({ ...base, note: PRESENCE[day.status].label });
                continue;
            }
            for (const iv of day.intervals) {
                const p = opts.project(iv.projectId);
                ws.addRow({ ...base, code: p.code, project: p.name, contract: opts.contractName(iv.contractId), start: xlTime(iv.start), end: xlTime(iv.end), duration: xlTime(iv.end - iv.start), note: holiday ?? '' });
            }
            for (const iv of day.incomplete) {
                const p = iv.projectId ? opts.project(iv.projectId) : null;
                const missing = [!iv.projectId ? 'progetto' : !iv.contractId && 'contratto', iv.start === null && 'entrata', iv.end === null && 'uscita'].filter(Boolean).join(', ');
                const added = ws.addRow({ ...base, code: p?.code ?? '', project: p?.name ?? '', contract: opts.contractName(iv.contractId), start: iv.start === null ? null : xlTime(iv.start), end: iv.end === null ? null : xlTime(iv.end), note: `Incompleto: manca ${missing}` });
                added.eachCell((c) => (c.fill = fill('FFFEF9C3')));
            }
        }
    }
    ws.autoFilter = { from: { row: 1, column: 1 }, to: { row: 1, column: 10 } };
}

/** Foglio 3: ore per contratto, progetto e dipendente (un progetto su più contratti ha una riga per contratto). */
function buildProjectSheet(ws: Worksheet, opts: Opts) {
    ws.columns = [
        { header: 'Contratto', key: 'contract', width: 20 },
        { header: 'Codice', key: 'code', width: 9 },
        { header: 'Progetto', key: 'project', width: 26 },
        { header: 'Dipendente', key: 'name', width: 24 },
        { header: 'Giornate', key: 'days', width: 10 },
        { header: 'Ore', key: 'hours', width: 10, style: { numFmt: '[h]:mm' } }
    ];
    styleHeaderRow(ws);

    const map = new Map<string, { p: Project; contract: string; name: string; minutes: number; days: Set<number> }>();
    for (const row of opts.rows)
        for (const day of row.days)
            for (const iv of day.intervals) {
                const key = `${iv.contractId}|${iv.projectId}|${row.employee.id}`;
                const entry = map.get(key) ?? { p: opts.project(iv.projectId), contract: opts.contractName(iv.contractId), name: row.employee.name, minutes: 0, days: new Set<number>() };
                entry.minutes += iv.end - iv.start;
                entry.days.add(day.date.getDate());
                map.set(key, entry);
            }
    const entries = [...map.values()].sort((a, b) => a.contract.localeCompare(b.contract) || a.p.code.localeCompare(b.p.code) || a.name.localeCompare(b.name));
    for (const e of entries) ws.addRow({ contract: e.contract, code: e.p.code, project: e.p.name, name: e.name, days: e.days.size, hours: xlTime(e.minutes) });

    const last = entries.length + 1;
    const total = ws.addRow({ contract: 'Totale', hours: { formula: `SUM(F2:F${last})`, result: xlTime(entries.reduce((s, e) => s + e.minutes, 0)) } });
    total.font = { bold: true };
    ws.autoFilter = { from: { row: 1, column: 1 }, to: { row: 1, column: 6 } };
}

function styleHeaderRow(ws: Worksheet) {
    const header = ws.getRow(1);
    header.eachCell((c) => {
        c.fill = fill(C.header);
        c.font = { bold: true, color: { argb: C.headerText } };
        c.alignment = { vertical: 'middle' };
    });
    header.height = 20;
}

function colLetter(n: number): string {
    let s = '';
    while (n > 0) {
        const m = (n - 1) % 26;
        s = String.fromCharCode(65 + m) + s;
        n = Math.floor((n - 1) / 26);
    }
    return s;
}
