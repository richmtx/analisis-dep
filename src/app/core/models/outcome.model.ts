/** Resultado posible de un evento. En deportes sin empate solo hay 'home' y 'away'. */
export type OutcomeKey = 'home' | 'draw' | 'away';

/**
 * Probabilidad de un resultado. Valores entre 0 y 1.
 * `market` es la probabilidad implícita de la cuota de cierre de Pinnacle, ya sin margen.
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
