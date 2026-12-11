import { Component } from '@angular/core';
import { ButtonModule } from 'primeng/button';
import { InputTextModule } from 'primeng/inputtext';
import { CheckboxModule } from 'primeng/checkbox';
import { FormsModule } from '@angular/forms';
import { AngularImport, BlockDef, angularCode } from '../../../data/block.model';

const TEMPLATE = `
<div class="bg-surface-50 dark:bg-surface-950 px-6 py-20 md:px-12 lg:px-20 flex items-center justify-center">
    <div class="bg-surface-0 dark:bg-surface-900 p-6 shadow rounded w-full lg:w-6/12">
        <div class="text-center mb-8">
            <img src="/demo/images/blocks/logos/hyper.svg" alt="Image" height="50" class="mb-4 mx-auto" />
            <div class="text-surface-900 dark:text-surface-0 text-3xl font-medium mb-4">Welcome Back</div>
            <span class="text-surface-600 dark:text-surface-200 font-medium leading-normal">Don't have an account?</span>
            <a class="font-medium no-underline ml-2 text-primary cursor-pointer">Create today!</a>
        </div>

        <div>
            <label for="email1" class="block text-surface-900 dark:text-surface-0 font-medium mb-2">Email</label>
            <input pInputText id="email1" type="text" placeholder="Email address" class="w-full mb-4" />

            <label for="password1" class="block text-surface-900 dark:text-surface-0 font-medium mb-2">Password</label>
            <input pInputText id="password1" type="password" placeholder="Password" class="w-full mb-4" />

            <div class="flex items-center justify-between mb-12">
                <div class="flex items-center">
                    <p-checkbox id="rememberme1" binary [(ngModel)]="checked" class="mr-2"></p-checkbox>
                    <label for="rememberme1" class="text-surface-900 dark:text-surface-0">Remember me</label>
                </div>
                <a class="font-medium no-underline ml-2 text-primary text-right cursor-pointer">Forgot password?</a>
            </div>

            <p-button label="Sign In" icon="pi pi-user" class="w-full"></p-button>
        </div>
    </div>
</div>
`;

const IMPORTS: AngularImport[] = [
    { name: 'ButtonModule', from: 'primeng/button' },
    { name: 'InputTextModule', from: 'primeng/inputtext' },
    { name: 'CheckboxModule', from: 'primeng/checkbox' },
    { name: 'FormsModule', from: '@angular/forms' }
];

@Component({
    selector: 'block-signin-simple-in-card',
    standalone: true,
    imports: [ButtonModule, InputTextModule, CheckboxModule, FormsModule],
    template: TEMPLATE
})
export class SigninSimpleInCard {
    checked: boolean = false;
}

const REACT = `import { useState } from 'react';
import { Button } from 'primereact/button';
import { InputText } from 'primereact/inputtext';
import { Checkbox } from 'primereact/checkbox';

export default function SigninSimpleInCard() {
    const [checked, setChecked] = useState(false);

    return (
        <div className="bg-surface-50 dark:bg-surface-950 px-6 py-20 md:px-12 lg:px-20 flex items-center justify-center">
            <div className="bg-surface-0 dark:bg-surface-900 p-6 shadow rounded w-full lg:w-6/12">
                <div className="text-center mb-8">
                    <img src="/demo/images/blocks/logos/hyper.svg" alt="Image" height={50} className="mb-4 mx-auto" />
                    <div className="text-surface-900 dark:text-surface-0 text-3xl font-medium mb-4">Welcome Back</div>
                    <span className="text-surface-600 dark:text-surface-200 font-medium leading-normal">Don't have an account?</span>
                    <a className="font-medium no-underline ml-2 text-primary cursor-pointer">Create today!</a>
                </div>

                <div>
                    <label htmlFor="email1" className="block text-surface-900 dark:text-surface-0 font-medium mb-2">Email</label>
                    <InputText id="email1" type="text" placeholder="Email address" className="w-full mb-4" />

                    <label htmlFor="password1" className="block text-surface-900 dark:text-surface-0 font-medium mb-2">Password</label>
                    <InputText id="password1" type="password" placeholder="Password" className="w-full mb-4" />

                    <div className="flex items-center justify-between mb-12">
                        <div className="flex items-center">
                            <Checkbox id="rememberme1" onChange={(e) => setChecked(e.checked ?? false)} checked={checked} className="mr-2" />
                            <label htmlFor="rememberme1" className="text-surface-900 dark:text-surface-0">Remember me</label>
                        </div>
                        <a className="font-medium no-underline ml-2 text-primary text-right cursor-pointer">Forgot password?</a>
                    </div>

                    <Button label="Sign In" icon="pi pi-user" className="w-full" />
                </div>
            </div>
        </div>
    );
}
`;

export const block: BlockDef = {
    category: 'application',
    subcategory: 'signin',
    name: 'SimpleInCard',
    title: 'Simple in Card',
    free: true,
    component: SigninSimpleInCard,
    code: {
        angular: angularCode({ selector: 'block-signin-simple-in-card', className: 'SigninSimpleInCard', imports: IMPORTS, template: TEMPLATE, classBody: '    checked: boolean = false;' }),
        react: REACT
    }
};
