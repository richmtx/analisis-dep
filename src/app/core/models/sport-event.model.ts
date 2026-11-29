import { SeasonRef } from './league.model';
import { MarketSource, ModelIssue, OutcomeProbability } from './outcome.model';

export interface Competitor {
  id: string;
  name: string;
  /** Nombre corto para etiquetas compactas ("A"). */
  shortName: string;
}

export interface SportEvent {
  id: string;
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
  /** Origen de probabilities[].market; null si no hay mercado. */
  marketSource: MarketSource | null;
  /** null si hay predicción o si el modelo entero no está disponible. */
  modelError: ModelIssue | null;
  /** Por jugar, en juego, terminado, aplazado… */
  status: FixtureStatus;
  /** null si el partido no ha empezado. */
  score: MatchScore | null;
  /** true si hay pronóstico previo guardado en la bitácora; null en temporadas pasadas. */
  hasPreMatchPrediction: boolean | null;
  /** Minuto del partido en juego (90+3 → elapsed 90, extra 3); null si no está en juego. */
  minute?: MatchMinute | null;
  /** ISO 8601 de la última actualización en vivo del backend; null si nunca la tuvo. */
  liveUpdatedAt?: string | null;
}

export interface MatchMinute {
  elapsed: number;
  extra: number | null;
}

/**
 * scheduled: por jugar. live: en juego. finished: terminado (FT, AET, PEN).
 * suspended: suspendido. postponed: aplazado. cancelled: cancelado.
 * awarded: resultado adjudicado por la mesa.
 */
export type FixtureState = 'scheduled' | 'live' | 'finished' | 'suspended' | 'postponed' | 'cancelled' | 'awarded';

export interface FixtureStatus {
  /** Código corto de API-Football (NS, 2H, FT, PST…). */
  code: string;
  state: FixtureState;
  /** Texto en español para mostrar ("En juego · 2º tiempo"). */
  label: string;
}

export interface GoalsPair {
  home: number;
  away: number;
}

export interface MatchScore {
  /** Goles totales (incluye tiempo extra, no penales). */
  home: number;
  away: number;
  halftime?: GoalsPair | null;
  /** Al minuto 90: decide local, empate o visitante en los pronósticos. */
  fulltime: GoalsPair | null;
  extratime?: GoalsPair | null;
  penalties?: GoalsPair | null;
}

/** Cartelera de una liga de fútbol para un día. */
export interface DailyBoard {
  /** Fecha en formato YYYY-MM-DD. */
  date: string;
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
  /** Temporada a la que pertenece la fecha; null si cae entre temporadas. */
  season: SeasonRef | null;
  /** true si la fecha pertenece a la temporada actual. */
  isCurrentSeason: boolean;
}
