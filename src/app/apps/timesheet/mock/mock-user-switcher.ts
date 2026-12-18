import { Component, effect, output, signal } from '@angular/core';
import { httpResource } from '@angular/common/http';
import { FormsModule } from '@angular/forms';
import { SelectModule } from 'primeng/select';
import { MOCK_USER_KEY, MockUser, currentMockUserId } from './mock.config';

/**
 * Solo per i mock: sceglie l'utente simulato (public/mock/timesheet/mock-users.json).
 * Nel backend vero l'utente arriva dal token: questo componente va rimosso.
 */
@Component({
    selector: 'app-mock-user-switcher',
    standalone: true,
    imports: [FormsModule, SelectModule],
    template: `
        <div class="flex flex-wrap items-center gap-2">
            <span class="text-xs font-semibold uppercase px-2 py-0.5 rounded bg-yellow-100 text-yellow-800 dark:bg-yellow-900/40 dark:text-yellow-200">Demo</span>
            <span class="text-sm font-medium">Utente</span>
            <p-select class="w-full sm:w-80" [options]="users.value()" optionLabel="name" optionValue="id" [ngModel]="userId()" (ngModelChange)="select($event)" size="small">
                <ng-template #selectedItem let-u>
                    <span class="flex items-center gap-2">
                        <i class="pi" [class]="icon(u)"></i>
                        {{ u.name }}
                    </span>
                </ng-template>
                <ng-template #item let-u>
                    <div class="flex items-start gap-2 py-0.5">
                        <i class="pi mt-1" [class]="icon(u)"></i>
                        <div>
                            <div class="font-medium">{{ u.name }}</div>
                            <div class="text-xs text-surface-500 whitespace-normal">{{ u.description }}</div>
                        </div>
                    </div>
                </ng-template>
            </p-select>
        </div>
    `
})
export class MockUserSwitcher {
    readonly users = httpResource<MockUser[]>('mock/timesheet/mock-users.json', { defaultValue: [] });

    readonly userId = signal(currentMockUserId());

    /** l'utente simulato è cambiato: ricaricare i dati */
    changed = output<string>();

    constructor() {
        // utente salvato che non esiste più (es. rimosso da mock-users.json): si passa al primo della lista
        effect(() => {
            const list = this.users.value();
            if (list.length && !list.some((u) => u.id === this.userId())) this.select(list[0].id);
        });
    }

    select(id: string) {
        if (!id || id === this.userId()) return;
        localStorage.setItem(MOCK_USER_KEY, id);
        this.userId.set(id);
        this.changed.emit(id);
    }

    icon(u: MockUser) {
        return u.role === 'admin' ? 'pi-shield text-primary' : u.role === 'consultant' ? 'pi-id-card text-blue-500' : u.canWrite ? 'pi-user-edit text-green-600' : 'pi-eye text-surface-500';
    }
}
