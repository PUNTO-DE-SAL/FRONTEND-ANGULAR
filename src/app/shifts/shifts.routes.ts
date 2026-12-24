import { Routes } from '@angular/router';

export const SHIFTS_ROUTES: Routes = [
  {
    path: '',
    loadComponent: () => import('./pages/shifts-page/shifts-page.component'),
  },
];
