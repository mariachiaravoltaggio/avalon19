import { Type } from '@angular/core';
import { BlockCategoryId } from './catalog';

export type BlockFramework = 'angular' | 'react';

export interface BlockDef {
    category: BlockCategoryId | string;
    /** id della sottocategoria in catalog.ts (es. 'hero', 'pageheading') */
    subcategory: string;
    name: string;
    title: string;
    free: boolean;
    isNew?: boolean;
    /** componente Angular dell'anteprima, caricato solo quando serve */
    loadComponent: () => Promise<Type<unknown>>;
    /** JSON { angular, react } con il codice copiabile (in public/), letto solo quando si apre "Code" */
    codeUrl: string;
}
