import { Component } from '@angular/core';
import { ButtonModule } from 'primeng/button';
import { AngularImport, BlockDef, angularCode } from '../../../data/block.model';

const TEMPLATE = `
<div class="bg-surface-50 dark:bg-surface-950 px-6 py-20 md:px-12 lg:px-20">
    <div class="text-surface-900 dark:text-surface-0 font-bold text-6xl mb-6 text-center">Pricing Plans</div>
    <div class="text-surface-700 dark:text-surface-100 text-xl mb-12 text-center leading-normal">Lorem ipsum dolor sit, amet consectetur adipisicing elit. Velit numquam eligendi quos.</div>

    <div class="grid grid-cols-12 gap-4">
        <div class="col-span-12 lg:col-span-4">
            <div class="p-4 h-full">
                <div class="shadow p-4 h-full flex flex-col bg-surface-0 dark:bg-surface-900" style="border-radius: 6px">
                    <div class="text-surface-900 dark:text-surface-0 font-medium text-xl mb-2">Basic</div>
                    <div class="text-surface-600 dark:text-surface-200">Plan description</div>
                    <hr class="my-4 mx-0 border-t border-0 border-surface-200 dark:border-surface-700" />
                    <div class="flex items-center">
                        <span class="font-bold text-2xl text-surface-900 dark:text-surface-0">$9</span>
                        <span class="ml-2 font-medium text-surface-600 dark:text-surface-200">per month</span>
                    </div>
                    <hr class="my-4 mx-0 border-t border-0 border-surface-200 dark:border-surface-700" />
                    <ul class="list-none p-0 m-0 grow">
                        <li class="flex items-center mb-4">
                            <i class="pi pi-check-circle text-green-500 mr-2"></i>
                            <span class="text-surface-900 dark:text-surface-0">Arcu vitae elementum</span>
                        </li>
                        <li class="flex items-center mb-4">
                            <i class="pi pi-check-circle text-green-500 mr-2"></i>
                            <span class="text-surface-900 dark:text-surface-0">Dui faucibus in ornare</span>
                        </li>
                        <li class="flex items-center mb-4">
                            <i class="pi pi-check-circle text-green-500 mr-2"></i>
                            <span class="text-surface-900 dark:text-surface-0">Morbi tincidunt augue</span>
                        </li>
                    </ul>
                    <hr class="mt-auto mb-4 mx-0 border-t border-0 border-surface-200 dark:border-surface-700" />
                    <p-button label="Buy Now" styleClass="p-4 w-full"></p-button>
                </div>
            </div>
        </div>

        <div class="col-span-12 lg:col-span-4">
            <div class="p-4 h-full">
                <div class="shadow p-4 h-full flex flex-col bg-surface-0 dark:bg-surface-900" style="border-radius: 6px">
                    <div class="text-surface-900 dark:text-surface-0 font-medium text-xl mb-2">Premium</div>
                    <div class="text-surface-600 dark:text-surface-200">Plan description</div>
                    <hr class="my-4 mx-0 border-t border-0 border-surface-200 dark:border-surface-700" />
                    <div class="flex items-center">
                        <span class="font-bold text-2xl text-surface-900 dark:text-surface-0">$29</span>
                        <span class="ml-2 font-medium text-surface-600 dark:text-surface-200">per month</span>
                    </div>
                    <hr class="my-4 mx-0 border-t border-0 border-surface-200 dark:border-surface-700" />
                    <ul class="list-none p-0 m-0 grow">
                        <li class="flex items-center mb-4">
                            <i class="pi pi-check-circle text-green-500 mr-2"></i>
                            <span class="text-surface-900 dark:text-surface-0">Arcu vitae elementum</span>
                        </li>
                        <li class="flex items-center mb-4">
                            <i class="pi pi-check-circle text-green-500 mr-2"></i>
                            <span class="text-surface-900 dark:text-surface-0">Dui faucibus in ornare</span>
                        </li>
                        <li class="flex items-center mb-4">
                            <i class="pi pi-check-circle text-green-500 mr-2"></i>
                            <span class="text-surface-900 dark:text-surface-0">Morbi tincidunt augue</span>
                        </li>
                        <li class="flex items-center mb-4">
                            <i class="pi pi-check-circle text-green-500 mr-2"></i>
                            <span class="text-surface-900 dark:text-surface-0">Duis ultricies lacus sed</span>
                        </li>
                    </ul>
                    <hr class="mt-auto mb-4 mx-0 border-t border-0 border-surface-200 dark:border-surface-700" />
                    <p-button label="Buy Now" styleClass="p-4 w-full"></p-button>
                </div>
            </div>
        </div>

        <div class="col-span-12 lg:col-span-4">
            <div class="p-4 h-full">
                <div class="shadow p-4 flex flex-col bg-surface-0 dark:bg-surface-900" style="border-radius: 6px">
                    <div class="text-surface-900 dark:text-surface-0 font-medium text-xl mb-2">Enterprise</div>
                    <div class="text-surface-600 dark:text-surface-200">Plan description</div>
                    <hr class="my-4 mx-0 border-t border-0 border-surface-200 dark:border-surface-700" />
                    <div class="flex items-center">
                        <span class="font-bold text-2xl text-surface-900 dark:text-surface-0">$49</span>
                        <span class="ml-2 font-medium text-surface-600 dark:text-surface-200">per month</span>
                    </div>
                    <hr class="my-4 mx-0 border-t border-0 border-surface-200 dark:border-surface-700" />
                    <ul class="list-none p-0 m-0 grow">
                        <li class="flex items-center mb-4">
                            <i class="pi pi-check-circle text-green-500 mr-2"></i>
                            <span class="text-surface-900 dark:text-surface-0">Arcu vitae elementum</span>
                        </li>
                        <li class="flex items-center mb-4">
                            <i class="pi pi-check-circle text-green-500 mr-2"></i>
                            <span class="text-surface-900 dark:text-surface-0">Dui faucibus in ornare</span>
                        </li>
                        <li class="flex items-center mb-4">
                            <i class="pi pi-check-circle text-green-500 mr-2"></i>
                            <span class="text-surface-900 dark:text-surface-0">Morbi tincidunt augue</span>
                        </li>
                        <li class="flex items-center mb-4">
                            <i class="pi pi-check-circle text-green-500 mr-2"></i>
                            <span class="text-surface-900 dark:text-surface-0">Duis ultricies lacus sed</span>
                        </li>
                        <li class="flex items-center mb-4">
                            <i class="pi pi-check-circle text-green-500 mr-2"></i>
                            <span class="text-surface-900 dark:text-surface-0">Imperdiet proin</span>
                        </li>
                        <li class="flex items-center mb-4">
                            <i class="pi pi-check-circle text-green-500 mr-2"></i>
                            <span class="text-surface-900 dark:text-surface-0">Nisi scelerisque</span>
                        </li>
                    </ul>
                    <hr class="mb-4 mx-0 border-t border-0 border-surface-200 dark:border-surface-700" />
                    <p-button label="Buy Now" styleClass="p-4 w-full" outlined></p-button>
                </div>
            </div>
        </div>
    </div>
</div>
`;

const IMPORTS: AngularImport[] = [
    { name: 'ButtonModule', from: 'primeng/button' }
];

@Component({
    selector: 'block-pricing-three-tiers',
    standalone: true,
    imports: [ButtonModule],
    template: TEMPLATE
})
export class PricingThreeTiers {}

const REACT = `import { Button } from 'primereact/button';

export default function PricingThreeTiers() {
    return (
        <div className="bg-surface-50 dark:bg-surface-950 px-6 py-20 md:px-12 lg:px-20">
            <div className="text-surface-900 dark:text-surface-0 font-bold text-6xl mb-6 text-center">Pricing Plans</div>
            <div className="text-surface-700 dark:text-surface-100 text-xl mb-12 text-center leading-normal">Lorem ipsum dolor sit, amet consectetur adipisicing elit. Velit numquam eligendi quos.</div>

            <div className="grid grid-cols-12 gap-4">
                <div className="col-span-12 lg:col-span-4">
                    <div className="p-4 h-full">
                        <div className="shadow p-4 h-full flex flex-col bg-surface-0 dark:bg-surface-900" style={{ borderRadius: '6px' }}>
                            <div className="text-surface-900 dark:text-surface-0 font-medium text-xl mb-2">Basic</div>
                            <div className="text-surface-600 dark:text-surface-200">Plan description</div>
                            <hr className="my-4 mx-0 border-t border-0 border-surface-200 dark:border-surface-700" />
                            <div className="flex items-center">
                                <span className="font-bold text-2xl text-surface-900 dark:text-surface-0">$9</span>
                                <span className="ml-2 font-medium text-surface-600 dark:text-surface-200">per month</span>
                            </div>
                            <hr className="my-4 mx-0 border-t border-0 border-surface-200 dark:border-surface-700" />
                            <ul className="list-none p-0 m-0 grow">
                                <li className="flex items-center mb-4">
                                    <i className="pi pi-check-circle text-green-500 mr-2"></i>
                                    <span className="text-surface-900 dark:text-surface-0">Arcu vitae elementum</span>
                                </li>
                                <li className="flex items-center mb-4">
                                    <i className="pi pi-check-circle text-green-500 mr-2"></i>
                                    <span className="text-surface-900 dark:text-surface-0">Dui faucibus in ornare</span>
                                </li>
                                <li className="flex items-center mb-4">
                                    <i className="pi pi-check-circle text-green-500 mr-2"></i>
                                    <span className="text-surface-900 dark:text-surface-0">Morbi tincidunt augue</span>
                                </li>
                            </ul>
                            <hr className="mt-auto mb-4 mx-0 border-t border-0 border-surface-200 dark:border-surface-700" />
                            <Button label="Buy Now" className="p-4 w-full" />
                        </div>
                    </div>
                </div>

                <div className="col-span-12 lg:col-span-4">
                    <div className="p-4 h-full">
                        <div className="shadow p-4 h-full flex flex-col bg-surface-0 dark:bg-surface-900" style={{ borderRadius: '6px' }}>
                            <div className="text-surface-900 dark:text-surface-0 font-medium text-xl mb-2">Premium</div>
                            <div className="text-surface-600 dark:text-surface-200">Plan description</div>
                            <hr className="my-4 mx-0 border-t border-0 border-surface-200 dark:border-surface-700" />
                            <div className="flex items-center">
                                <span className="font-bold text-2xl text-surface-900 dark:text-surface-0">$29</span>
                                <span className="ml-2 font-medium text-surface-600 dark:text-surface-200">per month</span>
                            </div>
                            <hr className="my-4 mx-0 border-t border-0 border-surface-200 dark:border-surface-700" />
                            <ul className="list-none p-0 m-0 grow">
                                <li className="flex items-center mb-4">
                                    <i className="pi pi-check-circle text-green-500 mr-2"></i>
                                    <span className="text-surface-900 dark:text-surface-0">Arcu vitae elementum</span>
                                </li>
                                <li className="flex items-center mb-4">
                                    <i className="pi pi-check-circle text-green-500 mr-2"></i>
                                    <span className="text-surface-900 dark:text-surface-0">Dui faucibus in ornare</span>
                                </li>
                                <li className="flex items-center mb-4">
                                    <i className="pi pi-check-circle text-green-500 mr-2"></i>
                                    <span className="text-surface-900 dark:text-surface-0">Morbi tincidunt augue</span>
                                </li>
                                <li className="flex items-center mb-4">
                                    <i className="pi pi-check-circle text-green-500 mr-2"></i>
                                    <span className="text-surface-900 dark:text-surface-0">Duis ultricies lacus sed</span>
                                </li>
                            </ul>
                            <hr className="mt-auto mb-4 mx-0 border-t border-0 border-surface-200 dark:border-surface-700" />
                            <Button label="Buy Now" className="p-4 w-full" />
                        </div>
                    </div>
                </div>

                <div className="col-span-12 lg:col-span-4">
                    <div className="p-4 h-full">
                        <div className="shadow p-4 flex flex-col bg-surface-0 dark:bg-surface-900" style={{ borderRadius: '6px' }}>
                            <div className="text-surface-900 dark:text-surface-0 font-medium text-xl mb-2">Enterprise</div>
                            <div className="text-surface-600 dark:text-surface-200">Plan description</div>
                            <hr className="my-4 mx-0 border-t border-0 border-surface-200 dark:border-surface-700" />
                            <div className="flex items-center">
                                <span className="font-bold text-2xl text-surface-900 dark:text-surface-0">$49</span>
                                <span className="ml-2 font-medium text-surface-600 dark:text-surface-200">per month</span>
                            </div>
                            <hr className="my-4 mx-0 border-t border-0 border-surface-200 dark:border-surface-700" />
                            <ul className="list-none p-0 m-0 grow">
                                <li className="flex items-center mb-4">
                                    <i className="pi pi-check-circle text-green-500 mr-2"></i>
                                    <span className="text-surface-900 dark:text-surface-0">Arcu vitae elementum</span>
                                </li>
                                <li className="flex items-center mb-4">
                                    <i className="pi pi-check-circle text-green-500 mr-2"></i>
                                    <span className="text-surface-900 dark:text-surface-0">Dui faucibus in ornare</span>
                                </li>
                                <li className="flex items-center mb-4">
                                    <i className="pi pi-check-circle text-green-500 mr-2"></i>
                                    <span className="text-surface-900 dark:text-surface-0">Morbi tincidunt augue</span>
                                </li>
                                <li className="flex items-center mb-4">
                                    <i className="pi pi-check-circle text-green-500 mr-2"></i>
                                    <span className="text-surface-900 dark:text-surface-0">Duis ultricies lacus sed</span>
                                </li>
                                <li className="flex items-center mb-4">
                                    <i className="pi pi-check-circle text-green-500 mr-2"></i>
                                    <span className="text-surface-900 dark:text-surface-0">Imperdiet proin</span>
                                </li>
                                <li className="flex items-center mb-4">
                                    <i className="pi pi-check-circle text-green-500 mr-2"></i>
                                    <span className="text-surface-900 dark:text-surface-0">Nisi scelerisque</span>
                                </li>
                            </ul>
                            <hr className="mb-4 mx-0 border-t border-0 border-surface-200 dark:border-surface-700" />
                            <Button label="Buy Now" className="p-4 w-full" outlined />
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}
`;

export const block: BlockDef = {
    category: 'marketing',
    subcategory: 'pricing',
    name: 'ThreeTiers',
    title: 'Three Tiers',
    free: true,
    component: PricingThreeTiers,
    code: {
        angular: angularCode({ selector: 'block-pricing-three-tiers', className: 'PricingThreeTiers', imports: IMPORTS, template: TEMPLATE }),
        react: REACT
    }
};
