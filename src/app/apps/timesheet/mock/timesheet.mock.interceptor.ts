import { HttpErrorResponse, HttpEvent, HttpHandlerFn, HttpInterceptorFn, HttpRequest, HttpResponse } from '@angular/common/http';
import { inject } from '@angular/core';
import { Observable, delay, filter, forkJoin, from, map, of, shareReplay, switchMap, throwError } from 'rxjs';
import { TIMESHEET_API_URL } from '../api/timesheet.api';
import { BulkSaveRequest, ContractDto, CurrentUserDto, EmployeeDto, MonthTimesheetDto, ProjectDto, SaveDayRequest } from '../models/timesheet.dto';
import type { MockAccess, MockConflict, MockInvalid, TimesheetMockDb } from './timesheet.mock-db';
import { MockUser, currentMockUserId } from './mock.config';
import { workItemKey } from '../models/timesheet.model';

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

    // GET /employees: solo le persone visibili, con i soli contratti visibili
    if (path === 'employees') {
        return scope(req, next).pipe(
            map((sc) => sc.visible.map((e) => ({ ...e, contractIds: e.contractIds.filter((c) => sc.contracts.has(c)) }))),
            switchMap(respond)
        );
    }

    // GET /projects: solo quelli con almeno una coppia contratto+progetto con claim, con i soli contratti visibili
    if (path === 'projects') {
        return forkJoin([file<ProjectDto[]>(req, next, 'projects'), scope(req, next)]).pipe(
            map(([projects, sc]) => projects.filter((p) => sc.projects.has(p.id)).map((p) => ({ ...p, contractIds: p.contractIds.filter((c) => sc.items.has(workItemKey(c, p.id))) }))),
            switchMap(respond)
        );
    }

    // GET /contracts: solo quelli con almeno una coppia contratto+progetto accessibile
    if (path === 'contracts') {
        return forkJoin([file<ContractDto[]>(req, next, 'contracts'), scope(req, next)]).pipe(
            map(([contracts, sc]) => contracts.filter((c) => [...sc.items].some((k) => k.startsWith(c.id + '|')))),
            switchMap(respond)
        );
    }

    // GET /months/{yyyy-MM}: solo le persone visibili; intervalli delle coppie senza claim "restricted" (solo orari)
    if (parts[0] === 'months' && /^\d{4}-\d{2}$/.test(parts[1] ?? '')) {
        return forkJoin([mockDb(), scope(req, next)]).pipe(
            map(([db, sc]) => mask(db.month(parts[1], sc.visible, sc.itemsOf), sc)),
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
            return mockDb().pipe(switchMap((db) => guard(req, () => db.saveDay(sc.all.find((e) => e.id === id)!, parts[3], req.body as SaveDayRequest, access(sc)))));
        }
        if (req.method === 'DELETE') {
            return mockDb().pipe(switchMap((db) => (db.resetDay(id, parts[3]), respond(null, 204))));
        }
    }

    // POST /days/bulk
    if (req.method === 'POST' && path === 'days/bulk') {
        const entries = (req.body as BulkSaveRequest).entries;
        if (entries.some((e) => !visible(e.employeeId))) return forbidden(req);
        return mockDb().pipe(switchMap((db) => guard(req, () => ({ saved: db.saveDays(entries, sc.all, access(sc)) }))));
    }

    return notFound(req);
}

function notFound(req: HttpRequest<unknown>) {
    return throwError(() => new HttpErrorResponse({ status: 404, statusText: 'Not Found', url: req.url, error: { message: `Mock: endpoint non gestito ${req.method} ${req.url}` } }));
}

function forbidden(req: HttpRequest<unknown>) {
    return throwError(() => new HttpErrorResponse({ status: 403, statusText: 'Forbidden', url: req.url, error: { message: 'Utente in sola lettura' } }));
}

/** file JSON già letti: sono statici, si scaricano una volta sola (ricaricare la pagina dopo averli modificati) */
const files = new Map<string, Observable<unknown>>();

/** legge un file JSON di public/mock/timesheet (una sola chiamata, poi dalla cache; se fallisce riprova alla successiva) */
function file<T>(req: HttpRequest<unknown>, next: HttpHandlerFn, name: string): Observable<T> {
    let res = files.get(name);
    if (!res) {
        res = next(new HttpRequest('GET', `${MOCK_FILES}/${name}.json`, null, { responseType: 'json' })).pipe(
            filter((e): e is HttpResponse<unknown> => e instanceof HttpResponse),
            map((e) => e.body),
            shareReplay(1)
        );
        files.set(name, res);
    }
    return res as Observable<T>;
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
    /** coppie contratto+progetto con claim ("contratto|progetto") */
    items: Set<string>;
    /** progetti con almeno una coppia visibile */
    projects: Set<string>;
    /** contratti con almeno una coppia visibile */
    contracts: Set<string>;
    /** contratti di ogni progetto */
    contractsOf: Map<string, string[]>;
    /** coppie "contratto|progetto" di una persona: tutti i progetti dei suoi contratti (anche non visibili: servono per generare i dati) */
    itemsOf: (e: EmployeeDto) => string[];
    /** persone visibili (con tutti i loro contratti: servono per generare i dati) */
    visible: EmployeeDto[];
    all: EmployeeDto[];
}

function scope(req: HttpRequest<unknown>, next: HttpHandlerFn): Observable<Scope> {
    return forkJoin([user(req, next), file<ProjectDto[]>(req, next, 'projects'), employees(req, next)]).pipe(
        map(([u, projects, all]) => {
            const contractsOf = new Map(projects.map((p) => [p.id, p.contractIds]));
            const itemsOf = (e: EmployeeDto) => e.contractIds.reduce<string[]>((acc, c) => acc.concat(projects.filter((p) => p.contractIds.includes(c)).map((p) => workItemKey(c, p.id))), []);
            // utente collegato a una persona (non admin): vede solo se stesso, con tutti i progetti dei contratti assegnati alla persona
            const person = u.role !== 'admin' && u.employeeId != null;
            const self = person ? all.find((e) => e.id === u.employeeId) : undefined;
            const ownContracts = new Set(self?.contractIds ?? []);
            const denied = new Set(u.role === 'admin' ? [] : (u.deniedProjectIds ?? []));
            const items = new Set<string>();
            for (const p of projects) {
                if (denied.has(p.id)) continue;
                for (const c of p.contractIds) {
                    // persona: tutti i progetti dei suoi contratti
                    if (person && !ownContracts.has(c)) continue;
                    // consulente senza persona collegata: niente
                    if (!person && u.role === 'consultant') continue;
                    // utente con contratti limitati: solo le coppie di quei contratti
                    if (!person && u.role !== 'admin' && u.allowedContractIds && !u.allowedContractIds.includes(c)) continue;
                    items.add(workItemKey(c, p.id));
                }
            }
            const visibleProjects = new Set([...items].map((k) => k.split('|')[1]));
            const visibleContracts = new Set([...items].map((k) => k.split('|')[0]));
            // admin: tutti; persona: solo se stessa; consulente senza persona: nessuno; altrimenti chi è assegnato a un contratto visibile
            const visible = u.role === 'admin' ? all : person ? (self ? [self] : []) : u.role === 'consultant' ? [] : all.filter((e) => e.contractIds.some((c) => visibleContracts.has(c)));
            return { user: u, items, projects: visibleProjects, contracts: visibleContracts, contractsOf, itemsOf, visible, all };
        })
    );
}

/** regole di accesso passate al database finto */
function access(sc: Scope): MockAccess {
    return {
        /** intervallo visibile: senza progetto sempre; altrimenti se la coppia contratto+progetto ha il claim */
        canSee: (i: { projectId?: string | null; contractId?: string | null }) => !i.projectId || sc.items.has(workItemKey(i.contractId ?? '', i.projectId)),
        /** contratti visibili di un progetto (per ricavare il contratto quando manca) */
        contractsOf: (projectId: string) => (sc.contractsOf.get(projectId) ?? []).filter((c) => sc.items.has(workItemKey(c, projectId))),
        itemsOf: sc.itemsOf
    };
}

/** nasconde progetto e contratto degli intervalli senza claim, lasciando solo gli orari */
function mask(month: MonthTimesheetDto, sc: Scope): MonthTimesheetDto {
    const { canSee } = access(sc);
    return {
        ...month,
        employees: month.employees.map((e) => ({
            ...e,
            days: e.days.map((d) => ({ ...d, intervals: d.intervals.map((i) => (canSee(i) ? i : { projectId: null, contractId: null, start: i.start, end: i.end, restricted: true })) }))
        }))
    };
}

/** esegue un salvataggio: un MockConflict diventa una risposta 409, un MockInvalid una 400 */
function guard(req: HttpRequest<unknown>, action: () => unknown): Observable<HttpEvent<unknown>> {
    try {
        return respond(action());
    } catch (e) {
        const invalid = e as MockInvalid;
        if (invalid?.invalid) return throwError(() => new HttpErrorResponse({ status: 400, statusText: 'Bad Request', url: req.url, error: { message: invalid.message } })).pipe(delay(LATENCY));
        const conflict = e as MockConflict;
        if (conflict?.body) return throwError(() => new HttpErrorResponse({ status: 409, statusText: 'Conflict', url: req.url, error: conflict.body })).pipe(delay(LATENCY));
        throw e;
    }
}

function respond(body: unknown, status = 200): Observable<HttpEvent<unknown>> {
    return of(new HttpResponse({ status, body })).pipe(delay(LATENCY));
}
