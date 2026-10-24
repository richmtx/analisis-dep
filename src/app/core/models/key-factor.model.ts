import { OutcomeKey } from './outcome.model';

/** Factor que mueve la estimación del modelo. */
export interface KeyFactor {
  description: string;
  /** Impacto en puntos porcentuales sobre el resultado indicado. Puede ser negativo. */
  impact: number;
  outcome: OutcomeKey;
}
