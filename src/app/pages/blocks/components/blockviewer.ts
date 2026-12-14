import { Component, computed, input, resource, signal } from '@angular/core';
import { NgComponentOutlet } from '@angular/common';
import { httpResource } from '@angular/common/http';
import { FormsModule } from '@angular/forms';
import { SelectButtonModule } from 'primeng/selectbutton';
import { ButtonModule } from 'primeng/button';
import { TooltipModule } from 'primeng/tooltip';
import { BlockDef, BlockFramework } from '../data/block.model';

type BlockView = 'preview' | 'code';

@Component({
    selector: 'block-viewer',
    standalone: true,
    imports: [NgComponentOutlet, FormsModule, SelectButtonModule, ButtonModule, TooltipModule],
    template: `
        <div class="mb-12">
            <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-6 py-3 bg-surface-0 dark:bg-surface-900 border border-surface rounded-t-border">
                <div class="flex items-center gap-3 font-bold">
                    <span>{{ block().title }}</span>
                    @if (block().free) {
                        <span class="text-xs font-bold px-2 py-1 rounded bg-orange-500 text-white">Free</span>
                    }
                    @if (block().isNew) {
                        <span class="text-xs font-bold px-2 py-1 rounded bg-green-500 text-white">New</span>
                    }
                </div>
                <div class="flex items-center gap-2 flex-wrap">
                    <p-selectbutton [options]="viewOptions" [ngModel]="view()" (ngModelChange)="view.set($event)" optionLabel="label" optionValue="value" [allowEmpty]="false" size="small" />
                    <p-selectbutton [options]="frameworkOptions" [ngModel]="framework()" (ngModelChange)="framework.set($event)" optionLabel="label" optionValue="value" [allowEmpty]="false" size="small" />
                    <p-button
                        [icon]="copied() ? 'pi pi-check' : 'pi pi-copy'"
                        [severity]="copied() ? 'success' : 'secondary'"
                        text
                        rounded
                        size="small"
                        (onClick)="copy()"
                        [loading]="copying()"
                        [pTooltip]="'Copia codice ' + frameworkLabel()"
                        tooltipPosition="bottom"
                    />
                </div>
            </div>
            <div class="border border-t-0 border-surface rounded-b-border overflow-hidden">
                @if (view() === 'preview') {
                    @if (component.value(); as cmp) {
                        <ng-container *ngComponentOutlet="cmp" />
                    } @else if (component.error()) {
                        <div class="p-6 text-red-500">Anteprima non disponibile.</div>
                    } @else {
                        <div class="h-64 flex items-center justify-center text-surface-400"><i class="pi pi-spin pi-spinner text-2xl"></i></div>
                    }
                } @else {
                    @if (framework() === 'angular') {
                        <div class="px-6 py-2 text-xs text-surface-500 bg-surface-100 dark:bg-surface-800 border-b border-surface">Adattato al progetto: Angular 19, PrimeNG 19, Tailwind 3</div>
                    }
                    @if (codeRes.value(); as c) {
                        <pre class="m-0 p-6 overflow-auto text-sm leading-relaxed bg-surface-50 dark:bg-surface-950 text-surface-800 dark:text-surface-100" style="max-height: 40rem"><code>{{ c[framework()] }}</code></pre>
                    } @else if (codeRes.error()) {
                        <div class="p-6 text-red-500">Codice non disponibile.</div>
                    } @else {
                        <div class="h-40 flex items-center justify-center text-surface-400"><i class="pi pi-spin pi-spinner text-2xl"></i></div>
                    }
                }
            </div>
        </div>
    `
})
export class BlockViewer {
    block = input.required<BlockDef>();

    view = signal<BlockView>('preview');

    framework = signal<BlockFramework>('angular');

    copied = signal(false);

    copying = signal(false);

    /** chiesto il codice almeno una volta (vista Code o copia) */
    private wantCode = signal(false);

    readonly viewOptions = [
        { label: 'Preview', value: 'preview' },
        { label: 'Code', value: 'code' }
    ];

    readonly frameworkOptions = [
        { label: 'Angular', value: 'angular' },
        { label: 'React', value: 'react' }
    ];

    /** componente dell'anteprima, importato in modo lazy */
    readonly component = resource({ request: () => this.block(), loader: ({ request }) => request.loadComponent() });

    /** codice Angular/React, letto da public/blocks-code solo quando serve */
    readonly codeRes = httpResource<Record<BlockFramework, string>>(() => (this.view() === 'code' || this.wantCode() ? this.block().codeUrl : undefined));

    frameworkLabel = computed(() => (this.framework() === 'angular' ? 'Angular' : 'React'));

    private resetTimer?: ReturnType<typeof setTimeout>;

    async copy() {
        this.wantCode.set(true);
        this.copying.set(true);
        try {
            const code = this.codeRes.value() ?? (await fetch(this.block().codeUrl).then((r) => r.json()));
            await navigator.clipboard.writeText(code[this.framework()]);
            this.copied.set(true);
            clearTimeout(this.resetTimer);
            this.resetTimer = setTimeout(() => this.copied.set(false), 2000);
        } finally {
            this.copying.set(false);
        }
    }
}
