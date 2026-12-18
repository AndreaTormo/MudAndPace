import { Routes } from '@angular/router';

export const DEPARTURES_ROUTES: Routes = [
  {
    path: '',
    loadComponent: () =>
      import('./pages/departure-list/departure-list').then((m) => m.DepartureList)
  },
  {
    path: 'create',
    loadComponent: () =>
      import('./pages/departure-create/departure-create').then((m) => m.DepartureCreate)
  },
  {
    path: 'trash',
    loadComponent: () =>
      import('./pages/departure-trash/departure-trash').then((m) => m.DepartureTrash)
  },
  {
    path: 'locations',
    data: { kind: 'locations' },
    loadComponent: () =>
      import('../admin/pages/admin-references/admin-references').then(
        (m) => m.AdminReferencesPage
      )
  },
  {
    path: 'categories',
    data: { kind: 'categories' },
    loadComponent: () =>
      import('../admin/pages/admin-references/admin-references').then(
        (m) => m.AdminReferencesPage
      )
  },
  {
    path: 'hosts',
    data: { kind: 'hosts' },
    loadComponent: () =>
      import('../admin/pages/admin-references/admin-references').then(
        (m) => m.AdminReferencesPage
      )
  },
  {
    path: ':id/edit',
    loadComponent: () =>
      import('./pages/departure-edit/departure-edit').then((m) => m.DepartureEdit)
  }
];
