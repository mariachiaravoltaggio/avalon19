import { BlockDef } from './data/block.model';
import { block as b0 } from './items/marketing/hero/split-with-clipped-image';
import { block as b1 } from './items/marketing/feature/icons-in-three-by-two-grid';
import { block as b2 } from './items/marketing/pricing/three-tiers';
import { block as b3 } from './items/marketing/cta/simple-centered';
import { block as b4 } from './items/marketing/banner/dark-full-width';
import { block as b5 } from './items/application/page-heading/with-breadcrumb-meta-and-actions';
import { block as b6 } from './items/application/stats/cards-with-icons';
import { block as b7 } from './items/application/signin/simple-in-card';
import { block as b8 } from './items/application/descriptionlist/left-aligned-with-actions';
import { block as b9 } from './items/application/cardheading/simple-card';

/** Tutti i blocchi disponibili nel progetto. Aggiungere qui ogni nuovo blocco. */
export const BLOCKS: BlockDef[] = [b0, b1, b2, b3, b4, b5, b6, b7, b8, b9];

export function blocksOf(category: string, subcategory?: string): BlockDef[] {
    return BLOCKS.filter((b) => b.category === category && (!subcategory || b.subcategory === subcategory));
}

export function freeBlocks(): BlockDef[] {
    return BLOCKS.filter((b) => b.free);
}
