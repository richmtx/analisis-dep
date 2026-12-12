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
    path: 'partido/:id',
    title: 'Partido · analisis-dep',
    loadComponent: () => import('./features/partido/partido.page').then((m) => m.PartidoPage),
  },
  {
    path: 'pronosticos',
    title: 'Pronósticos del día · analisis-dep',
    loadComponent: () => import('./features/pronosticos/pronosticos.page').then((m) => m.PronosticosPage),
  },
  {
    path: 'bitacora',
    title: 'Bitácora de pronósticos · analisis-dep',
    loadComponent: () => import('./features/bitacora/bitacora.page').then((m) => m.BitacoraPage),
  },
  {
    path: 'comparativa',
    title: 'Comparativa de equipos · analisis-dep',
    loadComponent: () => import('./features/comparativa/comparativa.page').then((m) => m.ComparativaPage),
  },
  {
    path: 'escenarios',
    title: 'Escenarios · analisis-dep',
    loadComponent: () => import('./features/escenarios/escenarios.page').then((m) => m.EscenariosPage),
  },
  {
    path: 'desempeno',
    title: 'Desempeño del modelo · analisis-dep',
    loadComponent: () => import('./features/desempeno/desempeno.page').then((m) => m.DesempenoPage),
  },
  { path: '**', redirectTo: 'cartelera' },
];
