import { TeamForm } from './form-result.model';
import { KeyFactor } from './key-factor.model';
import { AllCompetitionsFormEntry, HeadToHead, StatsAverage } from './match-history.model';
import { ConfidenceInterval, MarketSource, ModelIssue } from './outcome.model';
import { ScoreProbability } from './score-probability.model';

/** Goles esperados de cada equipo. */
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
  /** Nivel de confianza de los intervalos (0.8 = 80 %). null mientras no haya intervalos. */
  confidenceLevel: number | null;
  /** null = el modelo aún no calcula intervalos: se oculta el recuadro. */
  intervals: ConfidenceInterval[] | null;
  expected: ExpectedScore | null;
  propositions: PropositionProbability[];
  likelyScores: ScoreProbability[];
  /** Forma en la liga del partido: 5 resultados, el más reciente al final. */
  form: TeamForm;
  /** Últimos 10 partidos de cada equipo en todas las competiciones, del más reciente al más antiguo. */
  formAllCompetitions?: { home: AllCompetitionsFormEntry[]; away: AllCompetitionsFormEntry[] };
  /** Últimos 5 enfrentamientos entre ambos equipos en cualquier competición. */
  headToHead?: HeadToHead;
  /** Promedios de los últimos 5 partidos de liga de cada equipo. */
  recentLeagueStats?: { home: StatsAverage; away: StatsAverage };
  /** null = no hay fuente: se oculta la sección. */
  keyFactors: KeyFactor[] | null;
  /**
   * Bajas confirmadas. null = no hay fuente de datos ("Sin datos");
   * [] = hay fuente y no reporta bajas.
   */
  absences: Absence[] | null;
  /** 'indoor' en estadios techados; null = no hay fuente de datos ("Sin datos"). */
  weather: Weather | 'indoor' | null;
  /** Origen del mercado; null si no hay mercado. Puede faltar en datos simulados. */
  marketSource?: MarketSource | null;
  /** Probabilidades del modelo Elo (secundario). null si no hay predicción. */
  elo: EloProbabilities | null;
  /** null si el backend no informa la versión del modelo. */
  modelVersion: string | null;
  /** El servicio respondió pero no pudo predecir este partido. */
  modelError: ModelIssue | null;
}

export interface EloProbabilities {
  home: number;
  draw: number;
  away: number;
}
