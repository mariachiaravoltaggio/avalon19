import { Component } from '@angular/core';
import { ButtonModule } from 'primeng/button';
import { AngularImport, BlockDef, angularCode } from '../../../data/block.model';

const TEMPLATE = `
<div class="bg-surface-0 dark:bg-surface-950 px-6 py-8 md:px-12 lg:px-20">
    <ul class="list-none p-0 m-0 flex items-center font-medium mb-4">
        <li>
            <a class="text-surface-500 dark:text-surface-300 no-underline leading-normal cursor-pointer">Application</a>
        </li>
        <li class="px-2">
            <i class="pi pi-angle-right text-surface-500 dark:text-surface-300 leading-normal"></i>
        </li>
        <li>
            <span class="text-surface-900 dark:text-surface-0 leading-normal">Analytics</span>
        </li>
    </ul>
    <div class="flex items-start flex-col lg:justify-between lg:flex-row">
        <div>
            <div class="font-medium text-3xl text-surface-900 dark:text-surface-0">Customers</div>
            <div class="flex items-center text-surface-700 dark:text-surface-100 flex-wrap">
                <div class="mr-8 flex items-center mt-4">
                    <i class="pi pi-users mr-2"></i>
                    <span>332 Active Users</span>
                </div>
                <div class="mr-8 flex items-center mt-4">
                    <i class="pi pi-globe mr-2"></i>
                    <span>9402 Sessions</span>
                </div>
                <div class="flex items-center mt-4">
                    <i class="pi pi-clock mr-2"></i>
                    <span>2.32m Avg. Duration</span>
                </div>
            </div>
        </div>
        <div class="mt-4 lg:mt-0">
            <p-button label="Add" styleClass="mr-2" outlined icon="pi pi-user-plus"></p-button>
            <p-button label="Save" icon="pi pi-check"></p-button>
        </div>
    </div>
</div>
`;

const IMPORTS: AngularImport[] = [
    { name: 'ButtonModule', from: 'primeng/button' }
];

@Component({
    selector: 'block-page-heading-with-breadcrumb-meta-and-actions',
    standalone: true,
    imports: [ButtonModule],
    template: TEMPLATE
})
export class PageHeadingWithBreadcrumbMetaAndActions {}

const REACT = `import { Button } from 'primereact/button';

export default function PageHeadingWithBreadcrumbMetaAndActions() {
    return (
        <div className="bg-surface-0 dark:bg-surface-950 px-6 py-8 md:px-12 lg:px-20">
            <ul className="list-none p-0 m-0 flex items-center font-medium mb-4">
                <li>
                    <a className="text-surface-500 dark:text-surface-300 no-underline leading-normal cursor-pointer">Application</a>
                </li>
                <li className="px-2">
                    <i className="pi pi-angle-right text-surface-500 dark:text-surface-300 leading-normal"></i>
                </li>
                <li>
                    <span className="text-surface-900 dark:text-surface-0 leading-normal">Analytics</span>
                </li>
            </ul>
            <div className="flex items-start flex-col lg:justify-between lg:flex-row">
                <div>
                    <div className="font-medium text-3xl text-surface-900 dark:text-surface-0">Customers</div>
                    <div className="flex items-center text-surface-700 dark:text-surface-100 flex-wrap">
                        <div className="mr-8 flex items-center mt-4">
                            <i className="pi pi-users mr-2"></i>
                            <span>332 Active Users</span>
                        </div>
                        <div className="mr-8 flex items-center mt-4">
                            <i className="pi pi-globe mr-2"></i>
                            <span>9402 Sessions</span>
                        </div>
                        <div className="flex items-center mt-4">
                            <i className="pi pi-clock mr-2"></i>
                            <span>2.32m Avg. Duration</span>
                        </div>
                    </div>
                </div>
                <div className="mt-4 lg:mt-0">
                    <Button label="Add" className="mr-2" outlined icon="pi pi-user-plus" />
                    <Button label="Save" icon="pi pi-check" />
                </div>
            </div>
        </div>
    );
}
`;

export const block: BlockDef = {
    category: 'application',
    subcategory: 'page-heading',
    name: 'WithBreadcrumbMetaAndActions',
    title: 'With Breadcrumb, Meta and Actions',
    free: true,
    component: PageHeadingWithBreadcrumbMetaAndActions,
    code: {
        angular: angularCode({ selector: 'block-page-heading-with-breadcrumb-meta-and-actions', className: 'PageHeadingWithBreadcrumbMetaAndActions', imports: IMPORTS, template: TEMPLATE }),
        react: REACT
    }
};
