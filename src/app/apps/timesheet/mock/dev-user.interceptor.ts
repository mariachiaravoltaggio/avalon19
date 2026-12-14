import { HttpInterceptorFn } from '@angular/common/http';
import { currentMockUserId } from './mock.config';

/**
 * Solo sviluppo con il backend .NET (USE_MOCK_API = false): invia l'utente scelto nella select
 * come header X-Debug-User, accettato dall'API solo in ambiente Development.
 * In produzione l'utente arriva dal token (Authorization: Bearer ...).
 */
export const devUserInterceptor: HttpInterceptorFn = (req, next) =>
    req.url.includes('/api/timesheet') ? next(req.clone({ setHeaders: { 'X-Debug-User': currentMockUserId() } })) : next(req);
