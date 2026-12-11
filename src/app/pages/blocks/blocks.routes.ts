import { Routes } from '@angular/router';

export default [
    { path: '', loadComponent: () => import('./blocks').then((c) => c.Blocks) },
    { path: 'free', data: { breadcrumb: 'Free', free: true }, loadComponent: () => import('./block-list').then((c) => c.BlockList) },
    { path: ':category', loadComponent: () => import('./blocks').then((c) => c.Blocks) },
    { path: ':category/:subcategory', loadComponent: () => import('./block-list').then((c) => c.BlockList) }
] as Routes;
