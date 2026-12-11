import { Component, computed, input } from '@angular/core';

/** Stati di giornata inseribili senza orari. */
export type PresenceType = 'present' | 'absent' | 'remote' | 'support';

export const PRESENCE: Record<PresenceType, { label: string; badge: string; color: string }> = {
    present: { label: 'Presente', badge: 'pi pi-check', color: '#22c55e' },
    remote: { label: 'Remoto', badge: 'pi pi-home', color: '#3b82f6' },
    support: { label: 'Supporto', badge: 'pi pi-wrench', color: '#f97316' },
    absent: { label: 'Assente', badge: 'pi pi-times', color: '#ef4444' }
};

export const PRESENCE_TYPES = Object.keys(PRESENCE) as PresenceType[];

export function isPresence(status: string): status is PresenceType {
    return status in PRESENCE;
}

/** Omino con il simbolo dello stato in basso a destra. */
@Component({
    selector: 'app-presence-icon',
    standalone: true,
    template: `
        <span class="relative inline-flex items-center justify-center w-5 h-5 align-middle" [attr.aria-label]="meta().label">
            <i class="pi pi-user text-surface-700 dark:text-surface-200" [style.fontSize.rem]="size()"></i>
            <span class="absolute -bottom-1 -right-1.5 flex items-center justify-center rounded-full text-white ring-2 ring-surface-0 dark:ring-surface-900" [style.background]="meta().color" style="width: 0.8rem; height: 0.8rem">
                <i [class]="meta().badge" style="font-size: 0.45rem; font-weight: 700"></i>
            </span>
        </span>
    `
})
export class PresenceIcon {
    type = input.required<PresenceType>();

    size = input(1);

    meta = computed(() => PRESENCE[this.type()]);
}
