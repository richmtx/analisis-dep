import { RenderMode, ServerRoute } from '@angular/ssr';

export const serverRoutes: ServerRoute[] = [
  // La cartelera, los pronósticos, la bitácora, el desempeño y la comparativa piden datos al backend: se renderiza en cada petición.
  { path: 'cartelera', renderMode: RenderMode.Server },
  { path: 'bitacora', renderMode: RenderMode.Server },
  { path: 'pronosticos', renderMode: RenderMode.Server },
  { path: 'desempeno', renderMode: RenderMode.Server },
  { path: 'comparativa', renderMode: RenderMode.Server },
  { path: 'partido/:id', renderMode: RenderMode.Server },
  { path: '**', renderMode: RenderMode.Prerender },
];
