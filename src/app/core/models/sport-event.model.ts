import { ModelIssue, OutcomeProbability } from './outcome.model';
import { SportId } from './sport.model';

export interface Competitor {
  id: string;
  name: string;
  /** Nombre corto para etiquetas compactas ("A"). */
  shortName: string;
}

export interface SportEvent {
  id: string;
  sport: SportId;
  /**
   * Inicio en ISO 8601 con zona horaria; API-Football lo entrega en UTC
   * ("2025-05-26T01:00:00+00:00"). Se muestra siempre en America/Mexico_City.
   */
  startTime: string;
  home: Competitor;
  away: Competitor;
  /** Estadio. null si la API aún no lo tiene; la interfaz muestra "Sin datos". */
  venue: string | null;
  /** Tipo de superficie. API-Football no la ofrece: null muestra "Sin datos". */
  surface: string | null;
  probabilities: OutcomeProbability[];
  /** null si hay predicción o si el modelo entero no está disponible. */
  modelError: ModelIssue | null;
}

/** Cartelera de un deporte para un día. */
export interface DailyBoard {
  /** Fecha en formato YYYY-MM-DD. */
  date: string;
  sport: SportId;
  competition: string;
  /** Vacío cuando el día no tiene partidos. */
  round: string;
  /** Última actualización de los datos, ISO 8601. */
  updatedAt: string;
  events: SportEvent[];
  /** false si el servicio de modelos no respondió: los partidos llegan sin predicción. */
  modelAvailable: boolean;
  modelVersion: string | null;
  /** Detalle técnico de por qué no está disponible el modelo. */
  modelUnavailableReason: string | null;
}
