/**
 * Festività valide a Roma: nazionali + patrono (Santi Pietro e Paolo, 29 giugno).
 * In Italia un festivo che cade nel weekend NON viene spostato.
 */

/** Data di Pasqua (calendario gregoriano, algoritmo di Meeus/Jones/Butcher). */
export function easter(year: number): Date {
    const a = year % 19;
    const b = Math.floor(year / 100);
    const c = year % 100;
    const d = Math.floor(b / 4);
    const e = b % 4;
    const f = Math.floor((b + 8) / 25);
    const g = Math.floor((b - f + 1) / 3);
    const h = (19 * a + b - d - g + 15) % 30;
    const i = Math.floor(c / 4);
    const k = c % 4;
    const l = (32 + 2 * e + 2 * i - h - k) % 7;
    const m = Math.floor((a + 11 * h + 22 * l) / 451);
    const month = Math.floor((h + l - 7 * m + 114) / 31);
    const day = ((h + l - 7 * m + 114) % 31) + 1;
    return new Date(year, month - 1, day);
}

/** [mese 1-12, giorno, nome, primo anno di validità] */
const FIXED: [number, number, string, number?][] = [
    [1, 1, 'Capodanno'],
    [1, 6, 'Epifania'],
    [4, 25, 'Festa della Liberazione'],
    [5, 1, 'Festa del Lavoro'],
    [6, 2, 'Festa della Repubblica'],
    [6, 29, 'Santi Pietro e Paolo (patrono di Roma)'],
    [8, 15, 'Ferragosto'],
    [10, 4, "San Francesco d'Assisi", 2026],
    [11, 1, 'Ognissanti'],
    [12, 8, 'Immacolata Concezione'],
    [12, 25, 'Natale'],
    [12, 26, 'Santo Stefano']
];

const cache = new Map<number, Map<string, string>>();

const key = (month0: number, day: number) => `${month0}-${day}`;

/** Festività dell'anno: chiave "mese0-giorno" -> nome. */
export function holidaysOf(year: number): Map<string, string> {
    let map = cache.get(year);
    if (!map) {
        map = new Map();
        for (const [m, d, name, since] of FIXED) if (!since || year >= since) map.set(key(m - 1, d), name);
        const e = easter(year);
        const monday = new Date(year, e.getMonth(), e.getDate() + 1);
        map.set(key(e.getMonth(), e.getDate()), 'Pasqua');
        map.set(key(monday.getMonth(), monday.getDate()), "Lunedì dell'Angelo (Pasquetta)");
        cache.set(year, map);
    }
    return map;
}

/** Nome della festività, oppure null se il giorno non è festivo. */
export function holidayName(date: Date): string | null {
    return holidaysOf(date.getFullYear()).get(key(date.getMonth(), date.getDate())) ?? null;
}
