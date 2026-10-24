/** Resultado posible de un evento. En deportes sin empate solo hay 'home' y 'away'. */
export type OutcomeKey = 'home' | 'draw' | 'away';

/**
 * Probabilidad de un resultado. Valores entre 0 y 1.
 * `market` es la probabilidad implícita de la cuota de cierre, ya sin margen.
 */
export interface OutcomeProbability {
  outcome: OutcomeKey;
  model: number;
  market: number;
}

/** Intervalo de confianza del modelo para un resultado (0 a 1). */
export interface ConfidenceInterval {
  outcome: OutcomeKey;
  low: number;
  high: number;
}
