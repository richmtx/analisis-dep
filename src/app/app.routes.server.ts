import { RenderMode, ServerRoute } from '@angular/ssr';

export const serverRoutes: ServerRoute[] = [
  // La cartelera pide datos al backend: se renderiza en cada petición.
  { path: 'cartelera', renderMode: RenderMode.Server },
  { path: '**', renderMode: RenderMode.Prerender },
];
