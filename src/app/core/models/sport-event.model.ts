import { OutcomeProbability } from './outcome.model';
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
  /** Fecha y hora de inicio en ISO 8601 con zona horaria. */
  startTime: string;
  home: Competitor;
  away: Competitor;
  venue: string;
  surface: string;
  probabilities: OutcomeProbability[];
}

/** Cartelera de un deporte para un día. */
export interface DailyBoard {
  /** Fecha en formato YYYY-MM-DD. */
  date: string;
  sport: SportId;
  competition: string;
  round: string;
  /** Última actualización de los datos, ISO 8601. */
  updatedAt: string;
  events: SportEvent[];
}
