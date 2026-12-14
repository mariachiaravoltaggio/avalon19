import { BlockDef } from './data/block.model';
// generato da scripts/generate-primeblocks.mjs a partire dall'export di PrimeBlocks
import { PREMIUM_BLOCKS } from './premium/registry.generated';

/** Tutti i blocchi disponibili nel progetto. */
export const BLOCKS: BlockDef[] = PREMIUM_BLOCKS;

export function blocksOf(category: string, subcategory?: string): BlockDef[] {
    return BLOCKS.filter((b) => b.category === category && (!subcategory || b.subcategory === subcategory));
}

export function freeBlocks(): BlockDef[] {
    return BLOCKS.filter((b) => b.free);
}
