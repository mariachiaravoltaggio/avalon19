import { Component } from '@angular/core';

import { AngularImport, BlockDef, angularCode } from '../../../data/block.model';

const TEMPLATE = `
<div class="bg-surface-0 dark:bg-surface-950 px-6 py-20 md:px-12 lg:px-20 text-center">
    <div class="mb-4 font-bold text-3xl">
        <span class="text-surface-900 dark:text-surface-0">One Product, </span>
        <span class="text-primary">Many Solutions</span>
    </div>
    <div class="text-surface-700 dark:text-surface-100 mb-12">Ac turpis egestas maecenas pharetra convallis posuere morbi leo urna.</div>
    <div class="grid grid-cols-12 gap-4">
        <div class="col-span-12 md:col-span-4 mb-6 px-8">
            <span class="p-4 shadow mb-4 inline-block bg-surface-0 dark:bg-surface-900" style="border-radius: 10px">
                <i class="pi pi-desktop text-4xl text-primary"></i>
            </span>
            <div class="text-surface-900 dark:text-surface-0 text-xl mb-4 font-medium">Built for Developers</div>
            <span class="text-surface-700 dark:text-surface-100 leading-normal">Duis aute irure dolor in reprehenderit in voluptate velit esse cillum dolore eu fugiat nulla pariatur.</span>
        </div>
        <div class="col-span-12 md:col-span-4 mb-6 px-8">
            <span class="p-4 shadow mb-4 inline-block bg-surface-0 dark:bg-surface-900" style="border-radius: 10px">
                <i class="pi pi-lock text-4xl text-primary"></i>
            </span>
            <div class="text-surface-900 dark:text-surface-0 text-xl mb-4 font-medium">End-to-End Encryption</div>
            <span class="text-surface-700 dark:text-surface-100 leading-normal">Risus nec feugiat in fermentum posuere urna nec. Posuere sollicitudin aliquam ultrices sagittis.</span>
        </div>
        <div class="col-span-12 md:col-span-4 mb-6 px-8">
            <span class="p-4 shadow mb-4 inline-block bg-surface-0 dark:bg-surface-900" style="border-radius: 10px">
                <i class="pi pi-check-circle text-4xl text-primary"></i>
            </span>
            <div class="text-surface-900 dark:text-surface-0 text-xl mb-4 font-medium">Easy to Use</div>
            <span class="text-surface-700 dark:text-surface-100 leading-normal">Ornare suspendisse sed nisi lacus sed viverra tellus. Neque volutpat ac tincidunt vitae semper.</span>
        </div>
        <div class="col-span-12 md:col-span-4 mb-6 px-8">
            <span class="p-4 shadow mb-4 inline-block bg-surface-0 dark:bg-surface-900" style="border-radius: 10px">
                <i class="pi pi-globe text-4xl text-primary"></i>
            </span>
            <div class="text-surface-900 dark:text-surface-0 text-xl mb-4 font-medium">Fast & Global Support</div>
            <span class="text-surface-700 dark:text-surface-100 leading-normal">Fermentum et sollicitudin ac orci phasellus egestas tellus rutrum tellus.</span>
        </div>
        <div class="col-span-12 md:col-span-4 mb-6 px-8">
            <span class="p-4 shadow mb-4 inline-block bg-surface-0 dark:bg-surface-900" style="border-radius: 10px">
                <i class="pi pi-github text-4xl text-primary"></i>
            </span>
            <div class="text-surface-900 dark:text-surface-0 text-xl mb-4 font-medium">Open Source</div>
            <span class="text-surface-700 dark:text-surface-100 leading-normal">Nec tincidunt praesent semper feugiat. Sed adipiscing diam donec adipiscing tristique risus nec feugiat. </span>
        </div>
        <div class="col-span-12 md:col-span-4 md:mb-6 mb-0 px-4">
            <span class="p-4 shadow mb-4 inline-block bg-surface-0 dark:bg-surface-900" style="border-radius: 10px">
                <i class="pi pi-shield text-4xl text-primary"></i>
            </span>
            <div class="text-surface-900 dark:text-surface-0 text-xl mb-4 font-medium">Trusted Securitty</div>
            <span class="text-surface-700 dark:text-surface-100 leading-normal">Mattis rhoncus urna neque viverra justo nec ultrices. Id cursus metus aliquam eleifend.</span>
        </div>
    </div>
</div>
`;

const IMPORTS: AngularImport[] = [

];

@Component({
    selector: 'block-feature-icons-in-three-by-two-grid',
    standalone: true,
    imports: [],
    template: TEMPLATE
})
export class FeatureIconsInThreeByTwoGrid {}

const REACT = `export default function FeatureIconsInThreeByTwoGrid() {
    return (
        <div className="bg-surface-0 dark:bg-surface-950 px-6 py-20 md:px-12 lg:px-20 text-center">
            <div className="mb-4 font-bold text-3xl">
                <span className="text-surface-900 dark:text-surface-0">One Product, </span>
                <span className="text-primary">Many Solutions</span>
            </div>
            <div className="text-surface-700 dark:text-surface-100 mb-12">Ac turpis egestas maecenas pharetra convallis posuere morbi leo urna.</div>
            <div className="grid grid-cols-12 gap-4">
                <div className="col-span-12 md:col-span-4 mb-6 px-8">
                    <span className="p-4 shadow mb-4 inline-block bg-surface-0 dark:bg-surface-900" style={{ borderRadius: '10px' }}>
                        <i className="pi pi-desktop text-4xl text-primary"></i>
                    </span>
                    <div className="text-surface-900 dark:text-surface-0 text-xl mb-4 font-medium">Built for Developers</div>
                    <span className="text-surface-700 dark:text-surface-100 leading-normal">Duis aute irure dolor in reprehenderit in voluptate velit esse cillum dolore eu fugiat nulla pariatur.</span>
                </div>
                <div className="col-span-12 md:col-span-4 mb-6 px-8">
                    <span className="p-4 shadow mb-4 inline-block bg-surface-0 dark:bg-surface-900" style={{ borderRadius: '10px' }}>
                        <i className="pi pi-lock text-4xl text-primary"></i>
                    </span>
                    <div className="text-surface-900 dark:text-surface-0 text-xl mb-4 font-medium">End-to-End Encryption</div>
                    <span className="text-surface-700 dark:text-surface-100 leading-normal">Risus nec feugiat in fermentum posuere urna nec. Posuere sollicitudin aliquam ultrices sagittis.</span>
                </div>
                <div className="col-span-12 md:col-span-4 mb-6 px-8">
                    <span className="p-4 shadow mb-4 inline-block bg-surface-0 dark:bg-surface-900" style={{ borderRadius: '10px' }}>
                        <i className="pi pi-check-circle text-4xl text-primary"></i>
                    </span>
                    <div className="text-surface-900 dark:text-surface-0 text-xl mb-4 font-medium">Easy to Use</div>
                    <span className="text-surface-700 dark:text-surface-100 leading-normal">Ornare suspendisse sed nisi lacus sed viverra tellus. Neque volutpat ac tincidunt vitae semper.</span>
                </div>
                <div className="col-span-12 md:col-span-4 mb-6 px-8">
                    <span className="p-4 shadow mb-4 inline-block bg-surface-0 dark:bg-surface-900" style={{ borderRadius: '10px' }}>
                        <i className="pi pi-globe text-4xl text-primary"></i>
                    </span>
                    <div className="text-surface-900 dark:text-surface-0 text-xl mb-4 font-medium">Fast & Global Support</div>
                    <span className="text-surface-700 dark:text-surface-100 leading-normal">Fermentum et sollicitudin ac orci phasellus egestas tellus rutrum tellus.</span>
                </div>
                <div className="col-span-12 md:col-span-4 mb-6 px-8">
                    <span className="p-4 shadow mb-4 inline-block bg-surface-0 dark:bg-surface-900" style={{ borderRadius: '10px' }}>
                        <i className="pi pi-github text-4xl text-primary"></i>
                    </span>
                    <div className="text-surface-900 dark:text-surface-0 text-xl mb-4 font-medium">Open Source</div>
                    <span className="text-surface-700 dark:text-surface-100 leading-normal">Nec tincidunt praesent semper feugiat. Sed adipiscing diam donec adipiscing tristique risus nec feugiat. </span>
                </div>
                <div className="col-span-12 md:col-span-4 md:mb-6 mb-0 px-4">
                    <span className="p-4 shadow mb-4 inline-block bg-surface-0 dark:bg-surface-900" style={{ borderRadius: '10px' }}>
                        <i className="pi pi-shield text-4xl text-primary"></i>
                    </span>
                    <div className="text-surface-900 dark:text-surface-0 text-xl mb-4 font-medium">Trusted Securitty</div>
                    <span className="text-surface-700 dark:text-surface-100 leading-normal">Mattis rhoncus urna neque viverra justo nec ultrices. Id cursus metus aliquam eleifend.</span>
                </div>
            </div>
        </div>
    );
}
`;

export const block: BlockDef = {
    category: 'marketing',
    subcategory: 'feature',
    name: 'IconsInThreeByTwoGrid',
    title: 'Icons in 3x2 Grid',
    free: true,
    component: FeatureIconsInThreeByTwoGrid,
    code: {
        angular: angularCode({ selector: 'block-feature-icons-in-three-by-two-grid', className: 'FeatureIconsInThreeByTwoGrid', imports: IMPORTS, template: TEMPLATE }),
        react: REACT
    }
};
