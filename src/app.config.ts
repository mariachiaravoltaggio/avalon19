import { provideHttpClient, withFetch, withInterceptors } from '@angular/common/http';
import { ApplicationConfig, isDevMode } from '@angular/core';
import { provideAnimationsAsync } from '@angular/platform-browser/animations/async';
import { provideRouter, withEnabledBlockingInitialNavigation, withInMemoryScrolling } from '@angular/router';
import Aura from '@primeng/themes/aura';
import { providePrimeNG } from 'primeng/config';
import { appRoutes } from './app.routes';
import { timesheetMockInterceptor } from './app/apps/timesheet/mock/timesheet.mock.interceptor';
// mock del timesheet: per usare il backend vero impostare USE_MOCK_API = false in mock.config.ts
import { USE_MOCK_API } from './app/apps/timesheet/mock/mock.config';
import { devUserInterceptor } from './app/apps/timesheet/mock/dev-user.interceptor';

export const appConfig: ApplicationConfig = {
    providers: [
        provideRouter(appRoutes, withInMemoryScrolling({ anchorScrolling: 'enabled', scrollPositionRestoration: 'enabled' }), withEnabledBlockingInitialNavigation()),
        provideHttpClient(withFetch(), withInterceptors(USE_MOCK_API ? [timesheetMockInterceptor] : isDevMode() ? [devUserInterceptor] : [])),
        provideAnimationsAsync(),
        providePrimeNG({ theme: { preset: Aura, options: { darkModeSelector: '.app-dark' } } })
    ]
};
