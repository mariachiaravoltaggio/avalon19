import { Component } from '@angular/core';

import { AngularImport, BlockDef, angularCode } from '../../../data/block.model';

const TEMPLATE = `
<div class="bg-surface-0 dark:bg-surface-950 py-20">
    <div class="bg-slate-900 text-gray-100 p-4 flex justify-between lg:justify-center items-center flex-wrap">
        <div class="font-bold mr-20">🔥 Hot Deals!</div>
        <div class="items-center hidden lg:flex">
            <span class="leading-normal">Libero voluptatum atque exercitationem praesentium provident odit.</span>
        </div>
        <div class="flex items-center ml-2 mr-20">
            <a class="text-white" href="#"><span class="underline font-bold">Learn More</span></a>
        </div>
        <a class="flex items-center no-underline justify-center rounded-full text-gray-50 hover:bg-slate-700 cursor-pointer transition-colors duration-150" style="width: 2rem; height: 2rem">
            <i class="pi pi-times"></i>
        </a>
    </div>
</div>
`;

const IMPORTS: AngularImport[] = [

];

@Component({
    selector: 'block-banner-dark-full-width',
    standalone: true,
    imports: [],
    template: TEMPLATE
})
export class BannerDarkFullWidth {}

const REACT = `export default function BannerDarkFullWidth() {
    return (
        <div className="bg-surface-0 dark:bg-surface-950 py-20">
            <div className="bg-slate-900 text-gray-100 p-4 flex justify-between lg:justify-center items-center flex-wrap">
                <div className="font-bold mr-20">🔥 Hot Deals!</div>
                <div className="items-center hidden lg:flex">
                    <span className="leading-normal">Libero voluptatum atque exercitationem praesentium provident odit.</span>
                </div>
                <div className="flex items-center ml-2 mr-20">
                    <a className="text-white" href="#"><span className="underline font-bold">Learn More</span></a>
                </div>
                <a className="flex items-center no-underline justify-center rounded-full text-gray-50 hover:bg-slate-700 cursor-pointer transition-colors duration-150" style={{ width: '2rem', height: '2rem' }}>
                    <i className="pi pi-times"></i>
                </a>
            </div>
        </div>
    );
}
`;

export const block: BlockDef = {
    category: 'marketing',
    subcategory: 'banner',
    name: 'DarkFullWidth',
    title: 'Dark Full Width',
    free: true,
    component: BannerDarkFullWidth,
    code: {
        angular: angularCode({ selector: 'block-banner-dark-full-width', className: 'BannerDarkFullWidth', imports: IMPORTS, template: TEMPLATE }),
        react: REACT
    }
};
