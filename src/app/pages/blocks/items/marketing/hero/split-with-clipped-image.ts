import { Component } from '@angular/core';
import { ButtonModule } from 'primeng/button';
import { AngularImport, BlockDef, angularCode } from '../../../data/block.model';

const TEMPLATE = `
<div class="grid grid-cols-12 gap-4 grid-nogutter bg-surface-0 dark:bg-surface-950 text-surface-800 dark:text-surface-50">
    <div class="col-span-12 md:col-span-6 p-12 text-center md:text-left flex items-center">
        <section>
            <span class="block text-6xl font-bold mb-1">Create the screens </span>
            <div class="text-6xl text-primary font-bold mb-4">your visitors deserve to see</div>
            <p class="mt-0 mb-6 text-surface-700 dark:text-surface-100 leading-normal">Lorem ipsum dolor sit amet, consectetur adipiscing elit, sed do eiusmod tempor incididunt ut labore et dolore magna aliqua.</p>

            <p-button label="Learn More" type="button" class="mr-4" raised></p-button>
            <p-button label="Live Demo" type="button" outlined></p-button>
        </section>
    </div>
    <div class="col-span-12 md:col-span-6 overflow-hidden">
        <img src="/demo/images/blocks/hero/hero-1.png" alt="Image" class="md:ml-auto block md:h-full" style="clip-path: polygon(8% 0, 100% 0%, 100% 100%, 0 100%)" />
    </div>
</div>
`;

const IMPORTS: AngularImport[] = [
    { name: 'ButtonModule', from: 'primeng/button' }
];

@Component({
    selector: 'block-hero-split-with-clipped-image',
    standalone: true,
    imports: [ButtonModule],
    template: TEMPLATE
})
export class HeroSplitWithClippedImage {}

const REACT = `import { Button } from 'primereact/button';

export default function HeroSplitWithClippedImage() {
    return (
        <div className="grid grid-cols-12 gap-4 grid-nogutter bg-surface-0 dark:bg-surface-950 text-surface-800 dark:text-surface-50">
            <div className="col-span-12 md:col-span-6 p-12 text-center md:text-left flex items-center">
                <section>
                    <span className="block text-6xl font-bold mb-1">Create the screens </span>
                    <div className="text-6xl text-primary font-bold mb-4">your visitors deserve to see</div>
                    <p className="mt-0 mb-6 text-surface-700 dark:text-surface-100 leading-normal">Lorem ipsum dolor sit amet, consectetur adipiscing elit, sed do eiusmod tempor incididunt ut labore et dolore magna aliqua.</p>

                    <Button label="Learn More" type="button" className="mr-4" raised />
                    <Button label="Live Demo" type="button" outlined />
                </section>
            </div>
            <div className="col-span-12 md:col-span-6 overflow-hidden">
                <img src="/demo/images/blocks/hero/hero-1.png" alt="Image" className="md:ml-auto block md:h-full" style={{ clipPath: 'polygon(8% 0, 100% 0%, 100% 100%, 0 100%)' }} />
            </div>
        </div>
    );
}
`;

export const block: BlockDef = {
    category: 'marketing',
    subcategory: 'hero',
    name: 'SplitWithClippedImage',
    title: 'Split with Clipped Image',
    free: true,
    component: HeroSplitWithClippedImage,
    code: {
        angular: angularCode({ selector: 'block-hero-split-with-clipped-image', className: 'HeroSplitWithClippedImage', imports: IMPORTS, template: TEMPLATE }),
        react: REACT
    }
};
