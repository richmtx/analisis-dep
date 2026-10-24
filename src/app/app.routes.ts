import { Routes } from '@angular/router';

const comingSoon = () =>
  import('./features/coming-soon/coming-soon.page').then((m) => m.ComingSoonPage);

export const routes: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'cartelera' },
  {
    path: 'cartelera',
    title: 'Cartelera del día · analisis-dep',
    loadChildren: () => import('./features/cartelera/cartelera.routes').then((m) => m.CARTELERA_ROUTES),
  },
  {
    path: 'comparativa',
    title: 'Comparativa · analisis-dep',
    data: { section: 'Comparativa' },
    loadComponent: comingSoon,
  },
  {
    path: 'escenarios',
    title: 'Escenarios · analisis-dep',
    data: { section: 'Escenarios' },
    loadComponent: comingSoon,
  },
  {
    path: 'desempeno',
    title: 'Desempeño del modelo · analisis-dep',
    data: { section: 'Desempeño del modelo' },
    loadComponent: comingSoon,
  },
  { path: '**', redirectTo: 'cartelera' },
];
