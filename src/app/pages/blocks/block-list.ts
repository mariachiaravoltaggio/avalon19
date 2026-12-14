import { Component, computed, inject } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { toSignal } from '@angular/core/rxjs-interop';
import { BlockViewer } from './components/blockviewer';
import { BLOCK_CATEGORIES } from './data/catalog';
import { BlockDef } from './data/block.model';
import { blocksOf, freeBlocks } from './blocks.registry';

interface ListView {
    title: string;
    subtitle: string;
    categoryId: string;
    subcategoryId: string;
    siblings: { id: string; title: string; count: number }[];
    sections: Section[];
}

interface Section {
    key: string;
    title: string;
    subtitle?: string;
    link?: string[];
    blocks: BlockDef[];
}

/** Elenco blocchi: /blocks/free oppure /blocks/:category/:subcategory */
@Component({
    selector: 'app-block-list',
    standalone: true,
    imports: [RouterLink, BlockViewer],
    template: `
        <div class="card">
            <a routerLink="/blocks" class="text-primary font-medium cursor-pointer"><i class="pi pi-arrow-left mr-2"></i>Tutte le categorie</a>
            <div class="text-3xl font-bold text-surface-900 dark:text-surface-0 mt-4">{{ view().title }}</div>
            @if (view().subtitle) {
                <div class="text-surface-500 dark:text-surface-400 mt-2">{{ view().subtitle }}</div>
            }
            @if (view().siblings.length) {
                <div class="flex flex-wrap gap-2 mt-6">
                    @for (s of view().siblings; track s.id) {
                        <a
                            [routerLink]="['/blocks', view().categoryId, s.id]"
                            class="px-3 py-1.5 rounded-border text-sm font-medium cursor-pointer"
                            [class]="s.id === view().subcategoryId ? 'bg-primary text-primary-contrast' : 'bg-surface-100 dark:bg-surface-800'"
                            >{{ s.title }} ({{ s.count }})</a
                        >
                    }
                </div>
            }
        </div>

        @for (section of view().sections; track section.key) {
            @if (view().sections.length > 1) {
                <div class="flex items-baseline gap-3 mb-4 mt-2">
                    <span class="text-xl font-bold text-surface-900 dark:text-surface-0">{{ section.title }}</span>
                    @if (section.link) {
                        <a [routerLink]="section.link" class="text-sm text-primary cursor-pointer">{{ section.subtitle }}</a>
                    }
                </div>
            }
            @for (block of section.blocks; track block.name) {
                <!-- anteprima creata solo quando il blocco entra nello schermo -->
                @defer (on viewport) {
                    <block-viewer [block]="block" />
                } @placeholder {
                    <div class="mb-12 h-96 rounded-border border border-surface bg-surface-0 dark:bg-surface-900 flex items-center justify-center text-surface-400">{{ block.title }}</div>
                }
            }
        } @empty {
            <div class="card text-center text-surface-500">Nessun blocco disponibile in questa sezione.</div>
        }
    `
})
export class BlockList {
    private route = inject(ActivatedRoute);

    private params = toSignal(this.route.paramMap, { requireSync: true });

    private data = toSignal(this.route.data, { requireSync: true });

    view = computed<ListView>(() => {
        const p = this.params();
        if (this.data()['free']) return this.freeView();

        const categoryId = p.get('category') ?? '';
        const subcategoryId = p.get('subcategory') ?? '';
        const category = BLOCK_CATEGORIES.find((c) => c.id === categoryId);
        const sub = category?.subcategories.find((s) => s.id === subcategoryId);
        const all = blocksOf(categoryId);
        const siblings = (category?.subcategories ?? []).map((s) => ({ ...s, count: all.filter((b) => b.subcategory === s.id).length })).filter((s) => s.count > 0);
        return {
            title: sub?.title ?? 'Sezione non trovata',
            subtitle: category ? `${category.title} · ${sub?.group ?? ''}` : '',
            categoryId,
            subcategoryId,
            siblings,
            sections: [{ key: subcategoryId, title: sub?.title ?? '', blocks: blocksOf(categoryId, subcategoryId) } as Section].filter((s) => s.blocks.length)
        };
    });

    private freeView(): ListView {
        const free = freeBlocks();
        const sections: Section[] = [];
        for (const c of BLOCK_CATEGORIES) {
            for (const s of c.subcategories) {
                const blocks = free.filter((b) => b.category === c.id && b.subcategory === s.id);
                if (blocks.length) sections.push({ key: `${c.id}/${s.id}`, title: `${c.title} · ${s.title}`, subtitle: 'Apri sezione', link: ['/blocks', c.id, s.id], blocks });
            }
        }
        return { title: 'Free Blocks', subtitle: `${free.length} blocchi gratuiti, divisi per categoria`, categoryId: '', subcategoryId: '', siblings: [], sections };
    }
}
