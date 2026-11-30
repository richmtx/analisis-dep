import { JournalGroup } from './journal.model';
import { MarketSource } from './outcome.model';
import { Competitor, FixtureStatus, MatchScore } from './sport-event.model';

/**
 * Mercados del modelo por partido (GET /api/picks y GET /api/journal/markets).
 * Probabilidades de 0 a 1.
 */

/** Datos del partido que comparten /api/picks y la bitácora de mercados. */
export interface FixtureHeader {
  /** Id interno del partido (el de /partido/:id). */
  fixtureId: string;
  /** ISO 8601 en UTC. */
  kickoffAt: string;
  league: { id: number; name: string };
  season: { year: number; label: string };
  round: string;
  home: Competitor;
  away: Competitor;
  status: FixtureStatus;
  /** null si no ha empezado. halftime y fulltime (minuto 90) son los que se califican. */
  score: MatchScore | null;
}

/**
 * upcoming: no ha empezado. in_play: en juego. postponed: aplazado. void: no se califica.
 * missing_*: falta un dato para calificar.
 */
export type MarketPendingReason =
  | 'upcoming'
  | 'in_play'
  | 'postponed'
  | 'void'
  | 'missing_score'
  | 'missing_halftime'
  | 'missing_stats';

export interface MarketSideView {
  /** over, under, yes, no, home, draw, away, home_or_draw… o un marcador ("2-1"). */
  side: string;
  /** "Más de 2.5", "Sí", "Local o empate", "2-1"… */
  label: string;
  probability: number;
  /** El lado más probable del mercado. */
  isFavorite: boolean;
  /** ¿Se cumplió? null mientras no se califica. */
  hit: boolean | null;
  logLoss: number | null;
  brier: number | null;
}

export interface MarketView {
  /** match_result, goals_total, btts, corners_home… */
  market: string;
  label: string;
  /** '' si el mercado no tiene línea. */
  line: string;
  modelVersion: string;
  capturedAt: string;
  earlierCaptures: number;
  /** Valor esperado (goles, córners, tiros a puerta, tarjetas); null si no aplica. */
  expected: number | null;
  status: 'graded' | 'pending';
  pendingReason: MarketPendingReason | string | null;
  pendingMessage: string | null;
  /** Resultado real: "5" (conteo), "2-1" (marcador) o home/draw/away. */
  actual: string | null;
  favoriteSide: string;
  /** ¿Se cumplió el lado más probable? null si está pendiente. */
  favoriteHit: boolean | null;
  sides: MarketSideView[];
}

/** Acierto histórico del lado más probable en ese mercado, línea y liga. */
export interface PickHistory {
  predictions: number;
  favoriteAccuracy: number | null;
  /** true con menos de 30 predicciones calificadas. */
  lowSample: boolean;
  warning: string | null;
}

export interface PickMarket extends MarketView {
  history: PickHistory;
}

export interface PickOutcomes {
  home: number;
  draw: number;
  away: number;
}

export interface PickMatchResult {
  model: PickOutcomes;
  modelVersion: string;
  computedAt: string;
  favoriteSide: 'home' | 'draw' | 'away';
  /** Mercado de apuestas sin margen; null si no hay captura. */
  bettingMarket: (PickOutcomes & { source: MarketSource }) | null;
  /** modelo − mercado: desacuerdo entre los dos, nunca una oportunidad. */
  disagreement: PickOutcomes | null;
  disagreementNote: string;
  /** home/draw/away si ya terminó. */
  actual: string | null;
  favoriteHit: boolean | null;
  history: PickHistory;
}

export interface PickFixture extends FixtureHeader {
  matchResult: PickMatchResult | null;
  markets: PickMarket[];
  /** Por qué no hay mercados (o null si los hay). */
  unavailableReason: string | null;
}

/** GET /api/picks?date=YYYY-MM-DD */
export interface PicksResponse {
  date: string;
  timeZone: string;
  range: { from: string; to: string };
  filters: { league: number | null; market: string | null };
  modelService: { available: boolean; reason: string | null };
  minCases: number;
  /** Por hora de inicio. */
  fixtures: PickFixture[];
}

/** Un partido de la bitácora de mercados. */
export interface MarketJournalItem extends FixtureHeader {
  group: JournalGroup;
  counts: { markets: number; graded: number; pending: number; favoriteHits: number };
  markets: MarketView[];
}

/** GET /api/journal/markets */
export interface JournalMarketsPage {
  filters: { league: number | null; season: number | null; market: string | null; group: JournalGroup | null };
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
  items: MarketJournalItem[];
}

export interface CalibrationBin {
  /** "0–10 %" … "90–100 %" */
  range: string;
  from: number;
  to: number;
  cases: number;
  /** Probabilidad media predicha; null sin casos. */
  predicted: number | null;
  /** Frecuencia con la que ocurrió; null sin casos. */
  observed: number | null;
}

export interface MarketSummaryItem {
  league: { id: number; name: string };
  market: string;
  label: string;
  line: string;
  predictions: number;
  favoriteHits: number;
  favoriteAccuracy: number | null;
  logLoss: number | null;
  brier: number | null;
  calibration: CalibrationBin[];
  lowSample: boolean;
  warning: string | null;
  /** Partidos terminados de ese mercado que todavía no se pueden calificar. */
  awaitingGrading: number;
}

/** GET /api/journal/markets/summary */
export interface JournalMarketsSummary {
  filters: { league: number | null; season: number | null; market: string | null };
  minCases: number;
  /** predictions, favoriteAccuracy, logLoss, brier, calibration, matchResult, lowSample. */
  definitions: Partial<Record<string, string>>;
  items: MarketSummaryItem[];
}
