import { Routes } from '@angular/router';

export default [
    {
        path: 'blog',
        loadChildren: () => import('./blog/blog.routes'),
        data: { breadcrumb: 'Blog' }
    },
    {
        path: 'chat',
        loadComponent: () => import('./chat').then((c) => c.Chat),
        data: { breadcrumb: 'Chat' }
    },
    {
        path: 'files',
        loadComponent: () => import('./files').then((c) => c.Files),
        data: { breadcrumb: 'Files' }
    },
    {
        path: 'mail',
        loadChildren: () => import('./mail/mail.routes'),
        data: { breadcrumb: 'Mail' }
    },
    {
        path: 'tasklist',
        loadComponent: () => import('./tasklist').then((c) => c.TaskList),
        data: { breadcrumb: 'Tasklist' }
    },
    {
        path: 'kanban',
        loadComponent: () => import('./kanban').then((c) => c.Kanban),
        data: { breadcrumb: 'Kanban' }
    },
    {
        path: 'timesheet',
        loadComponent: () => import('./timesheet').then((c) => c.Timesheet),
        data: { breadcrumb: 'Timesheet' }
    },
    {
        // report del timesheet (solo amministratori); prima di :employeeId
        path: 'timesheet/report',
        loadComponent: () => import('./timesheet/report').then((c) => c.TimesheetReport),
        data: { breadcrumb: 'Report timesheet' }
    },
    {
        // timesheet di una sola persona (clic sul nome nella griglia); ?m=yyyy-MM per il mese
        path: 'timesheet/:employeeId',
        loadComponent: () => import('./timesheet').then((c) => c.Timesheet),
        data: { breadcrumb: 'Timesheet persona' }
    }
] as Routes;
