import { MarketSource, OutcomeKey } from './outcome.model';
import { Competitor, FixtureStatus, GoalsPair } from './sport-event.model';

/** Probabilidades de local, empate y visitante (0 a 1). */
export interface Probs {
  home: number;
  draw: number;
  away: number;
}

/** Métricas de un pronóstico contra el resultado: menor es mejor en ambas. */
export interface MatchMetrics {
  logLoss: number;
  brier: number;
}

/**
 * finished: terminado con marcador al minuto 90 (cuenta en métricas).
 * pending: sin empezar, en juego o aplazado.
 * excluded: suspendido, cancelado o adjudicado; no cuenta en métricas.
 */
export type MetricsGroup = 'finished' | 'pending' | 'excluded';

/**
 * Sección de la bitácora (parámetro group de GET /api/journal).
 * upcoming: pendientes, del que empieza más pronto al más lejano; los aplazados al final.
 * finished: terminados y excluidos, del más reciente al más antiguo.
 */
export type JournalGroup = 'upcoming' | 'finished';

/** Pronóstico previo de la bitácora (GET /api/journal). */
export interface JournalEntry {
  fixtureId: string;
  /** ISO 8601 en UTC. */
  kickoffAt: string;
  league: { id: number; name: string };
  season: { year: number; label: string };
  round: string;
  home: Competitor;
  away: Competitor;
  status: FixtureStatus;
  /** null si no ha empezado. fulltime (minuto 90) es el que se evalúa. */
  score: { home: number; away: number; fulltime: GoalsPair | null } | null;
  /** Cuándo se hizo el pronóstico (siempre antes del inicio). */
  forecastAt: string;
  /** Cuándo se capturó el mercado con el que se compara; null si no hay captura. */
  marketCapturedAt: string | null;
  modelVersion: string;
  model: Probs;
  /** Última captura de mercado antes del inicio; null si no hubo. */
  market: (Probs & { source: MarketSource; capturedAfterForecast: boolean }) | null;
  /** Resultado al minuto 90; null si no ha terminado. */
  result: OutcomeKey | null;
  metricsGroup: MetricsGroup;
  /** Solo en terminados que cuentan. */
  metrics: { model: MatchMetrics; market: MatchMetrics | null } | null;
}

export interface JournalAggregate {
  matches: number;
  logLoss: number | null;
  brier: number | null;
  favoriteHits: number;
  /** favoriteHits / matches (0 a 1). */
  favoriteAccuracy: number | null;
}

export interface JournalSummary {
  forecasts: number;
  finished: number;
  pending: number;
  /** Suspendidos, cancelados o adjudicados: no cuentan en métricas. */
  excluded: number;
  /** Modelo sobre todos los terminados (tengan o no mercado). */
  model: JournalAggregate;
  /**
   * Modelo contra mercado en los mismos partidos terminados que tienen ambos.
   * difference = modelo − mercado: en log loss y Brier, negativo favorece al modelo;
   * en acierto del favorito, positivo favorece al modelo.
   */
  comparison: {
    matches: number;
    model: JournalAggregate;
    market: JournalAggregate;
    difference: { logLoss: number | null; brier: number | null; favoriteAccuracy: number | null };
  };
  /** Aviso cuando hay menos de 100 partidos terminados. */
  warning: string | null;
}

export interface JournalPage {
  filters: { league: number | null; season: number | null; group?: JournalGroup | null };
  summary: JournalSummary;
  page: number;
  pageSize: number;
  /** Total del grupo pedido (no de todo lo filtrado). */
  total: number;
  totalPages: number;
  /** En el orden del grupo pedido. */
  items: JournalEntry[];
}
