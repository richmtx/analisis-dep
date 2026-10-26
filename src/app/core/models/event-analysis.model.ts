import { TeamForm } from './form-result.model';
import { KeyFactor } from './key-factor.model';
import { ConfidenceInterval } from './outcome.model';
import { ScoreProbability } from './score-probability.model';

/** Marcador esperado: goles, carreras o puntos según el deporte. */
export interface ExpectedScore {
  label: string;
  home: number;
  away: number;
}

/** Probabilidad de una proposición, por ejemplo "Más de 2.5 goles". */
export interface PropositionProbability {
  id: string;
  label: string;
  probability: number;
}

export interface Absence {
  side: 'home' | 'away';
  /** Identificador del jugador (en fútbol, String(player.id) de API-Football). Nunca el nombre. */
  playerId: string;
  /** Solo para mostrar. */
  playerName: string;
  reason: string;
}

export interface Weather {
  condition: string;
  temperatureC: number;
  windKmh: number;
  precipitationChance: number;
}

export interface EventAnalysis {
  eventId: string;
  /** Nivel de confianza de los intervalos (0.8 = 80 %). */
  confidenceLevel: number;
  intervals: ConfidenceInterval[];
  expected: ExpectedScore | null;
  propositions: PropositionProbability[];
  likelyScores: ScoreProbability[];
  form: TeamForm;
  keyFactors: KeyFactor[];
  /**
   * Bajas confirmadas. null = no hay fuente de datos ("Sin datos");
   * [] = hay fuente y no reporta bajas.
   */
  absences: Absence[] | null;
  /** 'indoor' en recintos techados; null = no hay fuente de datos ("Sin datos"). */
  weather: Weather | 'indoor' | null;
}
