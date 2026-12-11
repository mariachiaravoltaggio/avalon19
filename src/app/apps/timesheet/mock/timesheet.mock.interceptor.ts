import { HttpErrorResponse, HttpEvent, HttpHandlerFn, HttpInterceptorFn, HttpRequest, HttpResponse } from '@angular/common/http';
import { inject } from '@angular/core';
import { Observable, delay, filter, forkJoin, from, map, of, switchMap, throwError } from 'rxjs';
import { TIMESHEET_API_URL } from '../api/timesheet.api';
import { BulkSaveRequest, ContractDto, CurrentUserDto, EmployeeDto, MonthTimesheetDto, ProjectDto, SaveDayRequest } from '../models/timesheet.dto';
import type { MockConflict, TimesheetMockDb } from './timesheet.mock-db';
import { MockUser, currentMockUserId } from './mock.config';

/** file statici in public/mock/timesheet */
const MOCK_FILES = 'mock/timesheet';

/** latenza simulata (ms) */
const LATENCY = 300;

/** caricato al primo uso: non pesa sul bundle iniziale */
let db: Promise<TimesheetMockDb> | undefined;
const mockDb = () => from((db ??= import('./timesheet.mock-db').then((m) => new m.TimesheetMockDb())));

/**
 * Risponde alle chiamate del timesheet al posto del backend.
 * - anagrafiche (contracts, projects, employees): file JSON in public/mock/timesheet
 * - mesi e salvataggi: generati/salvati da TimesheetMockDb (localStorage)
 * Per usare il backend vero rimuovere l'interceptor da app.config.ts.
 */
export const timesheetMockInterceptor: HttpInterceptorFn = (req, next) => {
    const base = inject(TIMESHEET_API_URL);
    if (!req.url.startsWith(base + '/')) return next(req);

    const path = req.url.slice(base.length + 1).split('?')[0];
    const parts = path.split('/');

    // GET /me: utente simulato scelto nella select
    if (req.method === 'GET' && path === 'me') {
        return user(req, next).pipe(
            map((u): CurrentUserDto => ({ id: u.id, name: u.name, role: u.role, canWrite: u.canWrite, employeeId: u.employeeId ?? null })),
            switchMap(respond)
        );
    }

    // scritture: solo con permesso
    if (req.method !== 'GET') {
        return scope(req, next).pipe(switchMap((sc) => (sc.user.canWrite ? write(req, next, parts, path, sc) : forbidden(req))));
    }

    // GET /employees: solo le persone visibili, con i soli progetti visibili
    if (path === 'employees') {
        return scope(req, next).pipe(
            map((sc) => sc.visible.map((e) => ({ ...e, projectIds: e.projectIds.filter((p) => !sc.denied.has(p)) }))),
            switchMap(respond)
        );
    }

    // GET /projects: solo quelli per cui l'utente ha il claim
    if (path === 'projects') {
        return forkJoin([file<ProjectDto[]>(req, next, 'projects'), scope(req, next)]).pipe(
            map(([projects, sc]) => projects.filter((p) => !sc.denied.has(p.id))),
            switchMap(respond)
        );
    }

    // GET /contracts: solo quelli con almeno un progetto accessibile
    if (path === 'contracts') {
        return forkJoin([file<ContractDto[]>(req, next, 'contracts'), file<ProjectDto[]>(req, next, 'projects'), scope(req, next)]).pipe(
            map(([contracts, projects, sc]) => contracts.filter((c) => projects.some((p) => p.contractId === c.id && !sc.denied.has(p.id)))),
            switchMap(respond)
        );
    }

    // GET /months/{yyyy-MM}: solo le persone visibili; intervalli dei progetti senza claim "restricted" (solo orari)
    if (parts[0] === 'months' && /^\d{4}-\d{2}$/.test(parts[1] ?? '')) {
        return forkJoin([mockDb(), scope(req, next)]).pipe(
            map(([db, sc]) => mask(db.month(parts[1], sc.visible), sc.denied)),
            switchMap(respond)
        );
    }

    return notFound(req);
};

/** PUT, DELETE e POST (già autorizzati): solo su persone visibili all'utente */
function write(req: HttpRequest<unknown>, next: HttpHandlerFn, parts: string[], path: string, sc: Scope): Observable<HttpEvent<unknown>> {
    const visible = (id: number) => sc.visible.some((e) => e.id === id);
    // PUT | DELETE /employees/{id}/days/{yyyy-MM-dd}
    if (parts[0] === 'employees' && parts[2] === 'days' && /^\d{4}-\d{2}-\d{2}$/.test(parts[3] ?? '')) {
        const id = Number(parts[1]);
        if (!visible(id)) return forbidden(req);
        if (req.method === 'PUT') {
            return mockDb().pipe(switchMap((db) => guard(req, () => db.saveDay(sc.all.find((e) => e.id === id)!, parts[3], req.body as SaveDayRequest, sc.denied))));
        }
        if (req.method === 'DELETE') {
            return mockDb().pipe(switchMap((db) => (db.resetDay(id, parts[3]), respond(null, 204))));
        }
    }

    // POST /days/bulk
    if (req.method === 'POST' && path === 'days/bulk') {
        const entries = (req.body as BulkSaveRequest).entries;
        if (entries.some((e) => !visible(e.employeeId))) return forbidden(req);
        return mockDb().pipe(switchMap((db) => guard(req, () => ({ saved: db.saveDays(entries, sc.all, sc.denied) }))));
    }

    return notFound(req);
}

function notFound(req: HttpRequest<unknown>) {
    return throwError(() => new HttpErrorResponse({ status: 404, statusText: 'Not Found', url: req.url, error: { message: `Mock: endpoint non gestito ${req.method} ${req.url}` } }));
}

function forbidden(req: HttpRequest<unknown>) {
    return throwError(() => new HttpErrorResponse({ status: 403, statusText: 'Forbidden', url: req.url, error: { message: 'Utente in sola lettura' } }));
}

/** legge un file JSON di public/mock/timesheet */
function file<T>(req: HttpRequest<unknown>, next: HttpHandlerFn, name: string): Observable<T> {
    return next(new HttpRequest('GET', `${MOCK_FILES}/${name}.json`, null, { responseType: 'json' })).pipe(
        filter((e): e is HttpResponse<T> => e instanceof HttpResponse),
        map((e) => e.body as T)
    );
}

/** anagrafica dipendenti, letta dal file mock */
function employees(req: HttpRequest<unknown>, next: HttpHandlerFn): Observable<EmployeeDto[]> {
    return file<EmployeeDto[]>(req, next, 'employees');
}

/** utente simulato scelto nella select (nel backend vero: dal token) */
function user(req: HttpRequest<unknown>, next: HttpHandlerFn): Observable<MockUser> {
    return file<MockUser[]>(req, next, 'mock-users').pipe(map((list) => list.find((u) => u.id === currentMockUserId()) ?? list[0]));
}

/** cosa può vedere l'utente simulato (nel backend vero: dai claim del token) */
interface Scope {
    user: MockUser;
    /** progetti senza claim */
    denied: Set<string>;
    /** persone visibili (con tutti i loro progetti: servono per generare i dati) */
    visible: EmployeeDto[];
    all: EmployeeDto[];
}

function scope(req: HttpRequest<unknown>, next: HttpHandlerFn): Observable<Scope> {
    return forkJoin([user(req, next), file<ProjectDto[]>(req, next, 'projects'), employees(req, next)]).pipe(
        map(([u, projects, all]) => {
            if (u.role === 'admin') return { user: u, denied: new Set<string>(), visible: all, all };
            const self = u.employeeId != null ? all.find((e) => e.id === u.employeeId) : undefined;
            const denied = new Set(u.deniedProjectIds ?? []);
            for (const p of projects) {
                // consulente: solo i progetti a cui è assegnato; altrimenti: solo i contratti consentiti
                if (u.employeeId != null && !self?.projectIds.includes(p.id)) denied.add(p.id);
                if (u.allowedContractIds && !u.allowedContractIds.includes(p.contractId)) denied.add(p.id);
            }
            // consulente: solo se stesso; altrimenti chi ha almeno un progetto visibile
            const visible = u.employeeId != null ? (self ? [self] : []) : all.filter((e) => e.projectIds.some((p) => !denied.has(p)));
            return { user: u, denied, visible, all };
        })
    );
}

/** nasconde progetto degli intervalli senza claim, lasciando solo gli orari */
function mask(month: MonthTimesheetDto, denied: Set<string>): MonthTimesheetDto {
    return {
        ...month,
        employees: month.employees.map((e) => ({
            ...e,
            days: e.days.map((d) => ({ ...d, intervals: d.intervals.map((i) => (i.projectId && denied.has(i.projectId) ? { projectId: null, start: i.start, end: i.end, restricted: true } : i)) }))
        }))
    };
}

/** esegue un salvataggio: un MockConflict diventa una risposta 409 */
function guard(req: HttpRequest<unknown>, action: () => unknown): Observable<HttpEvent<unknown>> {
    try {
        return respond(action());
    } catch (e) {
        const conflict = e as MockConflict;
        if (conflict?.body) return throwError(() => new HttpErrorResponse({ status: 409, statusText: 'Conflict', url: req.url, error: conflict.body })).pipe(delay(LATENCY));
        throw e;
    }
}

function respond(body: unknown, status = 200): Observable<HttpEvent<unknown>> {
    return of(new HttpResponse({ status, body })).pipe(delay(LATENCY));
}
