/** Resultado posible de un partido: local, empate o visitante. */
export type OutcomeKey = 'home' | 'draw' | 'away';

/**
 * Probabilidad de un resultado. Valores entre 0 y 1.
 * `market` es la probabilidad implícita del mercado, ya sin margen; su origen está en `MarketSource`.
 */
export interface OutcomeProbability {
  outcome: OutcomeKey;
  /** Dixon-Coles. null si el modelo no predijo este partido. */
  model: number | null;
  /** null si no hay cuota de mercado para este partido. */
  market: number | null;
}

/** Motivo por el que el modelo no predijo un partido. */
export interface ModelIssue {
  /** 'not_found' | 'insufficient_history' | 'unsupported_competition' | 'model_error'. */
  code: string;
  /** Detalle técnico en inglés o español; para el usuario se usa `modelIssueText`. */
  message: string;
}

/** Intervalo de confianza del modelo para un resultado (0 a 1). */
export interface ConfidenceInterval {
  outcome: OutcomeKey;
  low: number;
  high: number;
}

/** De dónde viene la probabilidad de mercado y cuándo se capturó. */
export interface MarketSource {
  /**
   * snapshot: última captura antes del inicio (temporada actual).
   * closing: cuota de cierre de Pinnacle (temporadas pasadas).
   */
  kind: 'snapshot' | 'closing';
  /** "pinnacle" o "average" (promedio de varias casas). */
  bookmaker: string;
  /** Para mostrar: "Pinnacle", "Promedio de 13 casas" o "Pinnacle al cierre". */
  label: string;
  /** ISO 8601 de la captura; null en closing. */
  capturedAt: string | null;
  bookmakersCount: number;
  /** Margen de la casa; null si no se conoce. */
  margin: number | null;
}
