import { Routes } from '@angular/router';

export const liveStandRoutes: Routes = [
  { path: 'live', loadComponent: () => import('./live-screen').then(m => m.LiveScreen) },
]
