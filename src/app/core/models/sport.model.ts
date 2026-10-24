/** Deportes soportados por la plataforma. */
export type SportId = 'futbol' | 'beisbol' | 'americano' | 'boxeo';

export interface Sport {
  id: SportId;
  name: string;
}

/** Resumen de un deporte para una fecha: alimenta las pestañas. */
export interface SportSummary {
  sport: Sport;
  eventCount: number;
}
