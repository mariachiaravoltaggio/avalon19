import { Component } from '@angular/core';

import { AngularImport, BlockDef, angularCode } from '../../../data/block.model';

const TEMPLATE = `
<div class="px-6 py-20 md:px-12 lg:px-20">
    <div class="bg-surface-0 dark:bg-surface-900 p-6 shadow rounded">
        <div class="text-3xl font-medium text-surface-900 dark:text-surface-0 mb-4">Card Title</div>
        <div class="font-medium text-surface-500 dark:text-surface-300 mb-4">Vivamus id nisl interdum, blandit augue sit amet, eleifend mi.</div>
        <div style="height: 150px" class="border-2 border-dashed border-surface-200 dark:border-surface-700"></div>
    </div>
</div>
`;

const IMPORTS: AngularImport[] = [

];

@Component({
    selector: 'block-cardheading-simple-card',
    standalone: true,
    imports: [],
    template: TEMPLATE
})
export class CardheadingSimpleCard {}

const REACT = `export default function CardheadingSimpleCard() {
    return (
        <div className="px-6 py-20 md:px-12 lg:px-20">
            <div className="bg-surface-0 dark:bg-surface-900 p-6 shadow rounded">
                <div className="text-3xl font-medium text-surface-900 dark:text-surface-0 mb-4">Card Title</div>
                <div className="font-medium text-surface-500 dark:text-surface-300 mb-4">Vivamus id nisl interdum, blandit augue sit amet, eleifend mi.</div>
                <div style={{ height: '150px' }} className="border-2 border-dashed border-surface-200 dark:border-surface-700"></div>
            </div>
        </div>
    );
}
`;

export const block: BlockDef = {
    category: 'application',
    subcategory: 'cardheading',
    name: 'SimpleCard',
    title: 'Simple Card',
    free: true,
    component: CardheadingSimpleCard,
    code: {
        angular: angularCode({ selector: 'block-cardheading-simple-card', className: 'CardheadingSimpleCard', imports: IMPORTS, template: TEMPLATE }),
        react: REACT
    }
};
