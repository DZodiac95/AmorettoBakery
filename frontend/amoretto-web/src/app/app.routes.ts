import { Routes } from '@angular/router';
import { authGuard } from './guards/auth.guard';
import { Home } from './pages/home/home';

export const routes: Routes = [
  { path: '', component: Home, title: 'The Amoretto Bakery' },
  {
    path: 'our-story',
    loadComponent: () => import('./pages/our-story/our-story').then((m) => m.OurStory),
    title: 'Our story | The Amoretto Bakery',
  },
  {
    path: 'login',
    loadComponent: () => import('./pages/login/login').then((m) => m.Login),
    title: 'Sign in | The Amoretto Bakery',
  },
  {
    path: 'signup',
    loadComponent: () => import('./pages/signup/signup').then((m) => m.Signup),
    title: 'Sign up | The Amoretto Bakery',
  },
  {
    path: 'order',
    loadComponent: () => import('./pages/order/order').then((m) => m.Order),
    title: 'Order online | The Amoretto Bakery',
  },
  {
    path: 'my-orders',
    loadComponent: () => import('./pages/my-orders/my-orders').then((m) => m.MyOrders),
    title: 'My orders | The Amoretto Bakery',
  },
  {
    path: 'admin',
    canActivate: [authGuard],
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'orders' },
      {
        path: 'orders',
        loadComponent: () => import('./pages/admin-orders/admin-orders').then((m) => m.AdminOrders),
        title: 'Orders | The Amoretto Bakery',
      },
      {
        path: 'pastries',
        loadComponent: () => import('./pages/admin-pastries/admin-pastries').then((m) => m.AdminPastries),
        title: 'Pastries | The Amoretto Bakery',
      },
    ],
  },
  { path: '**', redirectTo: '' },
];
