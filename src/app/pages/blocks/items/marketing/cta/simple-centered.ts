import { Component } from '@angular/core';
import { ButtonModule } from 'primeng/button';
import { AngularImport, BlockDef, angularCode } from '../../../data/block.model';

const TEMPLATE = `
<div class="bg-surface-0 dark:bg-surface-950 px-6 py-20 md:px-12 lg:px-20">
    <div class="text-surface-700 dark:text-surface-100 text-center">
        <div class="text-primary font-bold mb-4"><i class="pi pi-discord"></i>&nbsp;POWERED BY DISCORD</div>
        <div class="text-surface-900 dark:text-surface-0 font-bold text-5xl mb-4">Join Our Design Community</div>
        <div class="text-surface-700 dark:text-surface-100 text-2xl mb-8">Lorem ipsum dolor sit, amet consectetur adipisicing elit. Velit numquam eligendi quos.</div>
        <p-button label="Join Now" icon="pi pi-discord" class="font-bold px-8 py-4 whitespace-nowrap" raised rounded></p-button>
    </div>
</div>
`;

const IMPORTS: AngularImport[] = [
    { name: 'ButtonModule', from: 'primeng/button' }
];

@Component({
    selector: 'block-cta-simple-centered',
    standalone: true,
    imports: [ButtonModule],
    template: TEMPLATE
})
export class CtaSimpleCentered {}

const REACT = `import { Button } from 'primereact/button';

export default function CtaSimpleCentered() {
    return (
        <div className="bg-surface-0 dark:bg-surface-950 px-6 py-20 md:px-12 lg:px-20">
            <div className="text-surface-700 dark:text-surface-100 text-center">
                <div className="text-primary font-bold mb-4"><i className="pi pi-discord"></i>&nbsp;POWERED BY DISCORD</div>
                <div className="text-surface-900 dark:text-surface-0 font-bold text-5xl mb-4">Join Our Design Community</div>
                <div className="text-surface-700 dark:text-surface-100 text-2xl mb-8">Lorem ipsum dolor sit, amet consectetur adipisicing elit. Velit numquam eligendi quos.</div>
                <Button label="Join Now" icon="pi pi-discord" className="font-bold px-8 py-4 whitespace-nowrap" raised rounded />
            </div>
        </div>
    );
}
`;

export const block: BlockDef = {
    category: 'marketing',
    subcategory: 'cta',
    name: 'SimpleCentered',
    title: 'Simple Centered',
    free: true,
    component: CtaSimpleCentered,
    code: {
        angular: angularCode({ selector: 'block-cta-simple-centered', className: 'CtaSimpleCentered', imports: IMPORTS, template: TEMPLATE }),
        react: REACT
    }
};
