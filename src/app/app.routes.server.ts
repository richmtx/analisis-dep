import { RenderMode, ServerRoute } from '@angular/ssr';

export const serverRoutes: ServerRoute[] = [
  // La cartelera depende de la fecha actual: se renderiza en cada petición.
  { path: 'cartelera', renderMode: RenderMode.Server },
  { path: '**', renderMode: RenderMode.Prerender },
];
