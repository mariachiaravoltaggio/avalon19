import { Component } from '@angular/core';
import { ButtonModule } from 'primeng/button';
import { ChipModule } from 'primeng/chip';
import { AngularImport, BlockDef, angularCode } from '../../../data/block.model';

const TEMPLATE = `
<div class="bg-surface-0 dark:bg-surface-950 px-6 py-20 md:px-12 lg:px-20">
    <div class="bg-surface-0 dark:bg-surface-950">
        <div class="font-medium text-3xl text-surface-900 dark:text-surface-0 mb-4">Movie Information</div>
        <div class="text-surface-500 dark:text-surface-300 mb-8">Morbi tristique blandit turpis. In viverra ligula id nulla hendrerit rutrum.</div>
        <ul class="list-none p-0 m-0">
            <li class="flex items-center py-4 px-2 border-t border-surface-200 dark:border-surface-700 flex-wrap">
                <div class="text-surface-500 dark:text-surface-300 w-6/12 md:w-2/12 font-medium">Title</div>
                <div class="text-surface-900 dark:text-surface-0 w-full md:w-8/12 md:order-none order-1">Heat</div>
                <div class="w-6/12 md:w-2/12 flex justify-end">
                    <p-button label="Edit" icon="pi pi-pencil" text></p-button>
                </div>
            </li>
            <li class="flex items-center py-4 px-2 border-t border-surface-200 dark:border-surface-700 flex-wrap">
                <div class="text-surface-500 dark:text-surface-300 w-6/12 md:w-2/12 font-medium">Genre</div>
                <div class="text-surface-900 dark:text-surface-0 w-full md:w-8/12 md:order-none order-1">
                    <p-chip label="Crime" styleClass="mr-2"></p-chip>
                    <p-chip label="Drama" styleClass="mr-2"></p-chip>
                    <p-chip label="Thriller"></p-chip>
                </div>
                <div class="w-6/12 md:w-2/12 flex justify-end">
                    <p-button label="Edit" icon="pi pi-pencil" text></p-button>
                </div>
            </li>
            <li class="flex items-center py-4 px-2 border-t border-surface-200 dark:border-surface-700 flex-wrap">
                <div class="text-surface-500 dark:text-surface-300 w-6/12 md:w-2/12 font-medium">Director</div>
                <div class="text-surface-900 dark:text-surface-0 w-full md:w-8/12 md:order-none order-1">Michael Mann</div>
                <div class="w-6/12 md:w-2/12 flex justify-end">
                    <p-button label="Edit" icon="pi pi-pencil" text></p-button>
                </div>
            </li>
            <li class="flex items-center py-4 px-2 border-t border-surface-200 dark:border-surface-700 flex-wrap">
                <div class="text-surface-500 dark:text-surface-300 w-6/12 md:w-2/12 font-medium">Actors</div>
                <div class="text-surface-900 dark:text-surface-0 w-full md:w-8/12 md:order-none order-1">Robert De Niro, Al Pacino</div>
                <div class="w-6/12 md:w-2/12 flex justify-end">
                    <p-button label="Edit" icon="pi pi-pencil" text></p-button>
                </div>
            </li>
            <li class="flex items-center py-4 px-2 border-t border-b border-surface-200 dark:border-surface-700 flex-wrap">
                <div class="text-surface-500 dark:text-surface-300 w-6/12 md:w-2/12 font-medium">Plot</div>
                <div class="text-surface-900 dark:text-surface-0 w-full md:w-8/12 md:order-none order-1 leading-normal">
                    A group of professional bank robbers start to feel the heat from police when they unknowingly leave a clue at their latest heist.
                </div>
                <div class="w-6/12 md:w-2/12 flex justify-end">
                    <p-button label="Edit" icon="pi pi-pencil" text></p-button>
                </div>
            </li>
        </ul>
    </div>
</div>
`;

const IMPORTS: AngularImport[] = [
    { name: 'ButtonModule', from: 'primeng/button' },
    { name: 'ChipModule', from: 'primeng/chip' }
];

@Component({
    selector: 'block-descriptionlist-left-aligned-with-actions',
    standalone: true,
    imports: [ButtonModule, ChipModule],
    template: TEMPLATE
})
export class DescriptionlistLeftAlignedWithActions {}

const REACT = `import { Button } from 'primereact/button';
import { Chip } from 'primereact/chip';

export default function DescriptionlistLeftAlignedWithActions() {
    return (
        <div className="bg-surface-0 dark:bg-surface-950 px-6 py-20 md:px-12 lg:px-20">
            <div className="bg-surface-0 dark:bg-surface-950">
                <div className="font-medium text-3xl text-surface-900 dark:text-surface-0 mb-4">Movie Information</div>
                <div className="text-surface-500 dark:text-surface-300 mb-8">Morbi tristique blandit turpis. In viverra ligula id nulla hendrerit rutrum.</div>
                <ul className="list-none p-0 m-0">
                    <li className="flex items-center py-4 px-2 border-t border-surface-200 dark:border-surface-700 flex-wrap">
                        <div className="text-surface-500 dark:text-surface-300 w-6/12 md:w-2/12 font-medium">Title</div>
                        <div className="text-surface-900 dark:text-surface-0 w-full md:w-8/12 md:order-none order-1">Heat</div>
                        <div className="w-6/12 md:w-2/12 flex justify-end">
                            <Button label="Edit" icon="pi pi-pencil" text />
                        </div>
                    </li>
                    <li className="flex items-center py-4 px-2 border-t border-surface-200 dark:border-surface-700 flex-wrap">
                        <div className="text-surface-500 dark:text-surface-300 w-6/12 md:w-2/12 font-medium">Genre</div>
                        <div className="text-surface-900 dark:text-surface-0 w-full md:w-8/12 md:order-none order-1">
                            <Chip label="Crime" className="mr-2" />
                            <Chip label="Drama" className="mr-2" />
                            <Chip label="Thriller" />
                        </div>
                        <div className="w-6/12 md:w-2/12 flex justify-end">
                            <Button label="Edit" icon="pi pi-pencil" text />
                        </div>
                    </li>
                    <li className="flex items-center py-4 px-2 border-t border-surface-200 dark:border-surface-700 flex-wrap">
                        <div className="text-surface-500 dark:text-surface-300 w-6/12 md:w-2/12 font-medium">Director</div>
                        <div className="text-surface-900 dark:text-surface-0 w-full md:w-8/12 md:order-none order-1">Michael Mann</div>
                        <div className="w-6/12 md:w-2/12 flex justify-end">
                            <Button label="Edit" icon="pi pi-pencil" text />
                        </div>
                    </li>
                    <li className="flex items-center py-4 px-2 border-t border-surface-200 dark:border-surface-700 flex-wrap">
                        <div className="text-surface-500 dark:text-surface-300 w-6/12 md:w-2/12 font-medium">Actors</div>
                        <div className="text-surface-900 dark:text-surface-0 w-full md:w-8/12 md:order-none order-1">Robert De Niro, Al Pacino</div>
                        <div className="w-6/12 md:w-2/12 flex justify-end">
                            <Button label="Edit" icon="pi pi-pencil" text />
                        </div>
                    </li>
                    <li className="flex items-center py-4 px-2 border-t border-b border-surface-200 dark:border-surface-700 flex-wrap">
                        <div className="text-surface-500 dark:text-surface-300 w-6/12 md:w-2/12 font-medium">Plot</div>
                        <div className="text-surface-900 dark:text-surface-0 w-full md:w-8/12 md:order-none order-1 leading-normal">
                            A group of professional bank robbers start to feel the heat from police when they unknowingly leave a clue at their latest heist.
                        </div>
                        <div className="w-6/12 md:w-2/12 flex justify-end">
                            <Button label="Edit" icon="pi pi-pencil" text />
                        </div>
                    </li>
                </ul>
            </div>
        </div>
    );
}
`;

export const block: BlockDef = {
    category: 'application',
    subcategory: 'descriptionlist',
    name: 'LeftAlignedWithActions',
    title: 'Left Aligned with Actions',
    free: true,
    component: DescriptionlistLeftAlignedWithActions,
    code: {
        angular: angularCode({ selector: 'block-descriptionlist-left-aligned-with-actions', className: 'DescriptionlistLeftAlignedWithActions', imports: IMPORTS, template: TEMPLATE }),
        react: REACT
    }
};
