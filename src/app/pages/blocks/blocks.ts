import { Component, computed, inject } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { toSignal } from '@angular/core/rxjs-interop';
import { map } from 'rxjs';
import { ButtonModule } from 'primeng/button';
import { BLOCK_CATEGORIES, BlockCategory, BlockSubcategory } from './data/catalog';
import { BLOCKS, blocksOf } from './blocks.registry';

interface GroupView {
    title: string;
    items: (BlockSubcategory & { count: number })[];
}

/** Panoramica delle categorie (tutte, o una sola con /blocks/:category). */
@Component({
    selector: 'app-blocks',
    standalone: true,
    imports: [RouterLink, ButtonModule],
    template: `
        <div class="card">
            <div class="flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div>
                    <div class="text-3xl font-bold text-surface-900 dark:text-surface-0 mb-2">PrimeBlocks</div>
                    <div class="text-surface-500 dark:text-surface-400">{{ totalBlocks }} blocchi pronti da copiare in Angular o React, organizzati come su primeblocks.dev.</div>
                </div>
                <p-button label="Tutti i Free Blocks" icon="pi pi-star" routerLink="/blocks/free" />
            </div>
            <div class="flex flex-wrap gap-2 mt-6">
                <a routerLink="/blocks" class="px-4 py-2 rounded-border cursor-pointer font-medium" [class]="!categoryId() ? 'bg-primary text-primary-contrast' : 'bg-surface-100 dark:bg-surface-800'">Tutte</a>
                @for (c of allCategories; track c.id) {
                    <a [routerLink]="['/blocks', c.id]" class="px-4 py-2 rounded-border cursor-pointer font-medium" [class]="categoryId() === c.id ? 'bg-primary text-primary-contrast' : 'bg-surface-100 dark:bg-surface-800'">
                        <i [class]="c.icon + ' mr-2'"></i>{{ c.title }}
                    </a>
                }
            </div>
        </div>

        @for (cat of categories(); track cat.category.id) {
            <div class="card">
                <div class="flex items-center gap-3 mb-2">
                    <i [class]="cat.category.icon + ' text-2xl text-primary'"></i>
                    <span class="text-2xl font-bold text-surface-900 dark:text-surface-0">{{ cat.category.title }}</span>
                    <span class="text-sm font-medium px-2 py-1 rounded bg-surface-100 dark:bg-surface-800">{{ cat.count }} blocchi</span>
                </div>
                <p class="text-surface-500 dark:text-surface-400 mb-8">{{ cat.category.description }}</p>

                @for (group of cat.groups; track group.title) {
                    <div class="mb-8">
                        <div class="text-sm font-semibold uppercase tracking-wide text-surface-500 dark:text-surface-400 mb-3">{{ group.title }}</div>
                        <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
                            @for (sub of group.items; track sub.id) {
                                @if (sub.count > 0) {
                                    <a
                                        [routerLink]="['/blocks', cat.category.id, sub.id]"
                                        class="flex items-center justify-between p-4 rounded-border border border-surface hover:border-primary hover:bg-surface-50 dark:hover:bg-surface-800 transition-colors cursor-pointer"
                                    >
                                        <span class="font-medium text-surface-900 dark:text-surface-0">{{ sub.title }}</span>
                                        <span class="text-xs font-bold px-2 py-1 rounded bg-primary text-primary-contrast">{{ sub.count }}</span>
                                    </a>
                                } @else {
                                    <div class="flex items-center justify-between p-4 rounded-border border border-dashed border-surface opacity-60">
                                        <span class="font-medium">{{ sub.title }}</span>
                                        <span class="text-xs text-surface-500">presto</span>
                                    </div>
                                }
                            }
                        </div>
                    </div>
                }
            </div>
        }
    `
})
export class Blocks {
    private route = inject(ActivatedRoute);

    readonly allCategories = BLOCK_CATEGORIES;

    readonly totalBlocks = BLOCKS.length;

    categoryId = toSignal(this.route.paramMap.pipe(map((p) => p.get('category'))), { initialValue: null });

    categories = computed(() => {
        const id = this.categoryId();
        return BLOCK_CATEGORIES.filter((c) => !id || c.id === id).map((c) => this.toView(c));
    });

    private toView(category: BlockCategory) {
        const blocks = blocksOf(category.id);
        const groups: GroupView[] = category.groups
            .map((g) => ({
                title: g,
                items: category.subcategories.filter((s) => s.group === g).map((s) => ({ ...s, count: blocks.filter((b) => b.subcategory === s.id).length }))
            }))
            .filter((g) => g.items.length > 0)
            // gruppi con blocchi disponibili in alto
            .sort((a, b) => Number(b.items.some((i) => i.count)) - Number(a.items.some((i) => i.count)));
        return { category, count: blocks.length, groups };
    }
}
