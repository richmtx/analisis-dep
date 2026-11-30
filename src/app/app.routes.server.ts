import { RenderMode, ServerRoute } from '@angular/ssr';

export const serverRoutes: ServerRoute[] = [
  // La cartelera, los pronósticos y la bitácora piden datos al backend: se renderiza en cada petición.
  { path: 'cartelera', renderMode: RenderMode.Server },
  { path: 'bitacora', renderMode: RenderMode.Server },
  { path: 'pronosticos', renderMode: RenderMode.Server },
  { path: 'partido/:id', renderMode: RenderMode.Server },
  { path: '**', renderMode: RenderMode.Prerender },
];
