/** Deportes soportados por la plataforma. */
export type SportId = 'futbol' | 'beisbol' | 'americano' | 'boxeo';

export interface Sport {
  id: SportId;
  name: string;
}

/** Resumen de un deporte para una fecha: alimenta las pestañas. */
export interface SportSummary {
  sport: Sport;
  /** false = la pestaña se muestra deshabilitada ("Próximamente"). */
  available: boolean;
  /** null cuando no aplica (deporte no disponible o cartelera aún sin cargar). */
  eventCount: number | null;
}
