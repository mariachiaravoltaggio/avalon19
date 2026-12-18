/**
 * true = le chiamate /api/timesheet/* sono servite dai mock (public/mock/timesheet + localStorage)
 * e in pagina compare la select per cambiare utente simulato.
 * Quando il backend è pronto: false.
 */
export const USE_MOCK_API = true;

/** utente simulato scelto nella select (id di public/mock/timesheet/mock-users.json) */
export const MOCK_USER_KEY = 'avalon.timesheet.mock.user';

export interface MockUser {
    id: string;
    name: string;
    description: string;
    role: 'admin' | 'user' | 'consultant';
    /** persona che corrisponde all'utente: vede solo se stessa, con tutti i progetti dei contratti in cui lavora */
    employeeId?: number;
    canWrite: boolean;
    /** progetti per cui l'utente non ha il claim (né lettura né scrittura) */
    deniedProjectIds: string[];
    /** se presente: l'utente vede solo questi contratti (e tutti i loro progetti) */
    allowedContractIds?: string[];
}

export function currentMockUserId(): string {
    return localStorage.getItem(MOCK_USER_KEY) ?? 'admin';
}
