import { Component } from '@angular/core';

import { AngularImport, BlockDef, angularCode } from '../../../data/block.model';

const TEMPLATE = `
<div class="bg-surface-50 dark:bg-surface-950 px-6 py-8 md:px-12 lg:px-20">
    <div class="grid grid-cols-12 gap-4">
        <div class="col-span-12 md:col-span-6 lg:col-span-3">
            <div class="bg-surface-0 dark:bg-surface-900 shadow p-4 rounded">
                <div class="flex justify-between mb-4">
                    <div>
                        <span class="block text-surface-500 dark:text-surface-300 font-medium mb-4">Orders</span>
                        <div class="text-surface-900 dark:text-surface-0 font-medium text-xl">152</div>
                    </div>
                    <div class="flex items-center justify-center bg-blue-100 rounded" style="width: 2.5rem; height: 2.5rem">
                        <i class="pi pi-shopping-cart text-primary text-xl"></i>
                    </div>
                </div>
                <span class="text-green-500 font-medium">24 new </span>
                <span class="text-surface-500 dark:text-surface-300">since last visit</span>
            </div>
        </div>
        <div class="col-span-12 md:col-span-6 lg:col-span-3">
            <div class="bg-surface-0 dark:bg-surface-900 shadow p-4 rounded">
                <div class="flex justify-between mb-4">
                    <div>
                        <span class="block text-surface-500 dark:text-surface-300 font-medium mb-4">Revenue</span>
                        <div class="text-surface-900 dark:text-surface-0 font-medium text-xl">$2.100</div>
                    </div>
                    <div class="flex items-center justify-center bg-orange-100 rounded" style="width: 2.5rem; height: 2.5rem">
                        <i class="pi pi-map-marker text-orange-500 text-xl"></i>
                    </div>
                </div>
                <span class="text-green-500 font-medium">%52+ </span>
                <span class="text-surface-500 dark:text-surface-300">since last week</span>
            </div>
        </div>
        <div class="col-span-12 md:col-span-6 lg:col-span-3">
            <div class="bg-surface-0 dark:bg-surface-900 shadow p-4 rounded">
                <div class="flex justify-between mb-4">
                    <div>
                        <span class="block text-surface-500 dark:text-surface-300 font-medium mb-4">Customers</span>
                        <div class="text-surface-900 dark:text-surface-0 font-medium text-xl">28441</div>
                    </div>
                    <div class="flex items-center justify-center bg-cyan-100 rounded" style="width: 2.5rem; height: 2.5rem">
                        <i class="pi pi-inbox text-cyan-500 text-xl"></i>
                    </div>
                </div>
                <span class="text-green-500 font-medium">520 </span>
                <span class="text-surface-500 dark:text-surface-300">newly registered</span>
            </div>
        </div>
        <div class="col-span-12 md:col-span-6 lg:col-span-3">
            <div class="bg-surface-0 dark:bg-surface-900 shadow p-4 rounded">
                <div class="flex justify-between mb-4">
                    <div>
                        <span class="block text-surface-500 dark:text-surface-300 font-medium mb-4">Comments</span>
                        <div class="text-surface-900 dark:text-surface-0 font-medium text-xl">152 Unread</div>
                    </div>
                    <div class="flex items-center justify-center bg-purple-100 rounded" style="width: 2.5rem; height: 2.5rem">
                        <i class="pi pi-comment text-purple-500 text-xl"></i>
                    </div>
                </div>
                <span class="text-green-500 font-medium">85 </span>
                <span class="text-surface-500 dark:text-surface-300">responded</span>
            </div>
        </div>
    </div>
</div>
`;

const IMPORTS: AngularImport[] = [

];

@Component({
    selector: 'block-stats-cards-with-icons',
    standalone: true,
    imports: [],
    template: TEMPLATE
})
export class StatsCardsWithIcons {}

const REACT = `export default function StatsCardsWithIcons() {
    return (
        <div className="bg-surface-50 dark:bg-surface-950 px-6 py-8 md:px-12 lg:px-20">
            <div className="grid grid-cols-12 gap-4">
                <div className="col-span-12 md:col-span-6 lg:col-span-3">
                    <div className="bg-surface-0 dark:bg-surface-900 shadow p-4 rounded">
                        <div className="flex justify-between mb-4">
                            <div>
                                <span className="block text-surface-500 dark:text-surface-300 font-medium mb-4">Orders</span>
                                <div className="text-surface-900 dark:text-surface-0 font-medium text-xl">152</div>
                            </div>
                            <div className="flex items-center justify-center bg-blue-100 rounded" style={{ width: '2.5rem', height: '2.5rem' }}>
                                <i className="pi pi-shopping-cart text-primary text-xl"></i>
                            </div>
                        </div>
                        <span className="text-green-500 font-medium">24 new </span>
                        <span className="text-surface-500 dark:text-surface-300">since last visit</span>
                    </div>
                </div>
                <div className="col-span-12 md:col-span-6 lg:col-span-3">
                    <div className="bg-surface-0 dark:bg-surface-900 shadow p-4 rounded">
                        <div className="flex justify-between mb-4">
                            <div>
                                <span className="block text-surface-500 dark:text-surface-300 font-medium mb-4">Revenue</span>
                                <div className="text-surface-900 dark:text-surface-0 font-medium text-xl">$2.100</div>
                            </div>
                            <div className="flex items-center justify-center bg-orange-100 rounded" style={{ width: '2.5rem', height: '2.5rem' }}>
                                <i className="pi pi-map-marker text-orange-500 text-xl"></i>
                            </div>
                        </div>
                        <span className="text-green-500 font-medium">%52+ </span>
                        <span className="text-surface-500 dark:text-surface-300">since last week</span>
                    </div>
                </div>
                <div className="col-span-12 md:col-span-6 lg:col-span-3">
                    <div className="bg-surface-0 dark:bg-surface-900 shadow p-4 rounded">
                        <div className="flex justify-between mb-4">
                            <div>
                                <span className="block text-surface-500 dark:text-surface-300 font-medium mb-4">Customers</span>
                                <div className="text-surface-900 dark:text-surface-0 font-medium text-xl">28441</div>
                            </div>
                            <div className="flex items-center justify-center bg-cyan-100 rounded" style={{ width: '2.5rem', height: '2.5rem' }}>
                                <i className="pi pi-inbox text-cyan-500 text-xl"></i>
                            </div>
                        </div>
                        <span className="text-green-500 font-medium">520 </span>
                        <span className="text-surface-500 dark:text-surface-300">newly registered</span>
                    </div>
                </div>
                <div className="col-span-12 md:col-span-6 lg:col-span-3">
                    <div className="bg-surface-0 dark:bg-surface-900 shadow p-4 rounded">
                        <div className="flex justify-between mb-4">
                            <div>
                                <span className="block text-surface-500 dark:text-surface-300 font-medium mb-4">Comments</span>
                                <div className="text-surface-900 dark:text-surface-0 font-medium text-xl">152 Unread</div>
                            </div>
                            <div className="flex items-center justify-center bg-purple-100 rounded" style={{ width: '2.5rem', height: '2.5rem' }}>
                                <i className="pi pi-comment text-purple-500 text-xl"></i>
                            </div>
                        </div>
                        <span className="text-green-500 font-medium">85 </span>
                        <span className="text-surface-500 dark:text-surface-300">responded</span>
                    </div>
                </div>
            </div>
        </div>
    );
}
`;

export const block: BlockDef = {
    category: 'application',
    subcategory: 'stats',
    name: 'CardsWithIcons',
    title: 'Cards with Icons',
    free: true,
    component: StatsCardsWithIcons,
    code: {
        angular: angularCode({ selector: 'block-stats-cards-with-icons', className: 'StatsCardsWithIcons', imports: IMPORTS, template: TEMPLATE }),
        react: REACT
    }
};
