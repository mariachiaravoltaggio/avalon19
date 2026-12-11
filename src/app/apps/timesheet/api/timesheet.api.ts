import { HttpClient, httpResource } from '@angular/common/http';
import { Injectable, InjectionToken, Signal, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { BulkSaveRequest, BulkSaveResponse, ContractDto, CurrentUserDto, DayDto, EmployeeDto, MonthTimesheetDto, ProjectDto, SaveDayRequest } from '../models/timesheet.dto';

/** Base URL delle API del timesheet. Sovrascrivibile nei providers: { provide: TIMESHEET_API_URL, useValue: 'https://.../timesheet' } */
export const TIMESHEET_API_URL = new InjectionToken<string>('TIMESHEET_API_URL', { providedIn: 'root', factory: () => '/api/timesheet' });

/**
 * Tutte le chiamate HTTP del timesheet.
 * Letture: httpResource (reattive ai signal). Scritture: HttpClient (Observable).
 * In sviluppo le risponde timesheetMockInterceptor; per passare al backend vero basta disattivarlo.
 */
@Injectable({ providedIn: 'root' })
export class TimesheetApi {
    private http = inject(HttpClient);

    readonly baseUrl = inject(TIMESHEET_API_URL);

    // --- letture (da chiamare in un injection context: costruttore o inizializzatore di campo) ---

    meResource() {
        return httpResource<CurrentUserDto>(`${this.baseUrl}/me`);
    }

    contractsResource() {
        return httpResource<ContractDto[]>(`${this.baseUrl}/contracts`, { defaultValue: [] });
    }

    projectsResource() {
        return httpResource<ProjectDto[]>(`${this.baseUrl}/projects`, { defaultValue: [] });
    }

    employeesResource() {
        return httpResource<EmployeeDto[]>(`${this.baseUrl}/employees`, { defaultValue: [] });
    }

    /** month: "yyyy-MM"; undefined = nessuna richiesta */
    monthResource(month: Signal<string | undefined>) {
        return httpResource<MonthTimesheetDto>(() => (month() ? `${this.baseUrl}/months/${month()}` : undefined));
    }

    /** lettura one-shot di un mese (es. compilazione automatica su più mesi) */
    getMonth(month: string): Observable<MonthTimesheetDto> {
        return this.http.get<MonthTimesheetDto>(`${this.baseUrl}/months/${month}`);
    }

    // --- scritture ---

    saveDay(employeeId: number, date: string, body: SaveDayRequest): Observable<DayDto> {
        return this.http.put<DayDto>(`${this.baseUrl}/employees/${employeeId}/days/${date}`, body);
    }

    resetDay(employeeId: number, date: string): Observable<void> {
        return this.http.delete<void>(`${this.baseUrl}/employees/${employeeId}/days/${date}`);
    }

    saveDays(body: BulkSaveRequest): Observable<BulkSaveResponse> {
        return this.http.post<BulkSaveResponse>(`${this.baseUrl}/days/bulk`, body);
    }
}
