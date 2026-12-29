import { Routes } from '@angular/router';

export const routes: Routes = [
  { path: '', pathMatch: 'full', loadComponent: () => import('./ui/home').then(m => m.HomePage) },
  { path: 'play/:id', loadComponent: () => import('./ui/play').then(m => m.PlayPage) },
  { path: 'settings', loadComponent: () => import('./ui/settings').then(m => m.SettingsPage) },
  { path: '**', redirectTo: '' },
];
