import { Routes } from '@angular/router';
import { authGuard } from './guards/auth.guard';

export const routes: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'leads' },
  {
    path: 'login',
    loadComponent: () => import('./pages/login/login.component').then((m) => m.LoginComponent),
  },
  {
    path: 'leads',
    canActivate: [authGuard],
    loadComponent: () =>
      import('./pages/leads/leads.component').then((m) => m.LeadsComponent),
  },
  { path: '**', redirectTo: 'leads' },
];
