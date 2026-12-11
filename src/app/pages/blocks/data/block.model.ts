import { Type } from '@angular/core';
import { BlockCategoryId } from './catalog';

export type BlockFramework = 'angular' | 'react';

export interface BlockDef {
    category: BlockCategoryId;
    /** id della sottocategoria in catalog.ts (es. 'hero', 'page-heading') */
    subcategory: string;
    name: string;
    title: string;
    free: boolean;
    isNew?: boolean;
    /** componente Angular usato per l'anteprima */
    component: Type<unknown>;
    /** codice copiabile per ciascun framework */
    code: Record<BlockFramework, string>;
}

export interface AngularImport {
    name: string;
    from: string;
}

/** Compone un componente Angular standalone completo a partire dal template del blocco. */
export function angularCode(opts: { selector: string; className: string; imports: AngularImport[]; template: string; classBody?: string }): string {
    const { selector, className, imports, template, classBody } = opts;
    const importLines = [`import { Component } from '@angular/core';`, ...imports.map((i) => `import { ${i.name} } from '${i.from}';`)].join('\n');
    const tpl = template
        .replace(/^\n+|\s+$/g, '')
        .split('\n')
        .map((l) => (l.trim() ? '        ' + l : l))
        .join('\n');
    return `${importLines}

@Component({
    selector: '${selector}',
    standalone: true,
    imports: [${imports.map((i) => i.name).join(', ')}],
    template: \`
${tpl}
    \`
})
export class ${className} {${classBody ? `\n${classBody}\n` : ''}}
`;
}
