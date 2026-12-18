import { Routes } from '@angular/router';
import { adminGuard } from './core/guards/admin.guard';
import { authGuard } from './core/guards/auth.guard';
import { MainLayout } from './layouts/main-layout/main-layout';

export const routes: Routes = [
  {
    path: 'auth',
    loadChildren: () =>
      import('./features/auth/auth.routes').then((m) => m.AUTH_ROUTES)
  },
  {
    path: '',
    component: MainLayout,
    children: [
      { path: '', redirectTo: 'shop', pathMatch: 'full' },
      {
        path: 'profile',
        canActivate: [authGuard],
        loadComponent: () =>
          import('./features/profile/profile').then((m) => m.ProfilePage)
      },
      {
        path: 'bookings',
        canActivate: [authGuard],
        loadComponent: () =>
          import('./features/bookings/pages/my-bookings/my-bookings').then(
            (m) => m.MyBookingsPage
          )
      },
      {
        path: 'admin/profiles',
        canActivate: [adminGuard],
        loadComponent: () =>
          import('./features/admin/pages/admin-profiles/admin-profiles').then(
            (m) => m.AdminProfilesPage
          )
      },
      {
        path: 'admin/comments',
        canActivate: [adminGuard],
        loadComponent: () =>
          import('./features/admin/pages/admin-comments/admin-comments').then(
            (m) => m.AdminCommentsPage
          )
      },
      {
        path: 'admin/analytics',
        canActivate: [adminGuard],
        loadComponent: () =>
          import('./features/admin/pages/admin-analytics/admin-analytics').then(
            (m) => m.AdminAnalyticsPage
          )
      },
      {
        path: 'admin/orders',
        canActivate: [adminGuard],
        loadComponent: () =>
          import('./features/admin/pages/admin-orders/admin-orders').then(
            (m) => m.AdminOrdersPage
          )
      },
      {
        path: 'admin/categories',
        redirectTo: 'departures/categories',
        pathMatch: 'full'
      },
      {
        path: 'admin/hosts',
        redirectTo: 'departures/hosts',
        pathMatch: 'full'
      },
      {
        path: 'admin/locations',
        redirectTo: 'departures/locations',
        pathMatch: 'full'
      },
      {
        path: 'admin/bookings',
        redirectTo: 'admin/orders',
        pathMatch: 'full'
      },
      {
        path: 'departures',
        canActivate: [adminGuard],
        loadChildren: () =>
          import('./features/departures/departures.routes').then(
            (m) => m.DEPARTURES_ROUTES
          )
      },
      {
        path: 'events',
        canActivate: [adminGuard],
        loadChildren: () =>
          import('./features/events/events.routes').then((m) => m.EVENTS_ROUTES)
      },
      {
        path: 'shop',
        loadChildren: () =>
          import('./features/shop/shop.routes').then((m) => m.SHOP_ROUTES)
      }
    ]
  },
  { path: '**', redirectTo: 'shop' }
];
