import { OutcomeKey, OutcomeProbability, SportEvent } from '../models';

/** Por debajo de este valor (en puntos) el modelo se considera alineado con el mercado. */
export const SIMILAR_THRESHOLD = 2;
/** Desde este valor (en puntos) la diferencia se resalta. */
export const NOTABLE_THRESHOLD = 4;

export interface Edge {
  outcome: OutcomeKey;
  /** Modelo menos mercado, en puntos porcentuales enteros. */
  points: number;
  level: 'similar' | 'moderate' | 'notable';
}

/** Diferencia en puntos entre modelo y mercado para un resultado. */
export function edgePoints(p: OutcomeProbability): number {
  return Math.round((p.model - p.market) * 100);
}

/** Resultado con la mayor diferencia absoluta entre modelo y mercado. */
export function largestEdge(probabilities: OutcomeProbability[]): Edge | null {
  let best: Edge | null = null;
  for (const p of probabilities) {
    const points = edgePoints(p);
    if (!best || Math.abs(points) > Math.abs(best.points)) {
      best = { outcome: p.outcome, points, level: 'similar' };
    }
  }
  if (!best) return null;
  const abs = Math.abs(best.points);
  best.level = abs < SIMILAR_THRESHOLD ? 'similar' : abs >= NOTABLE_THRESHOLD ? 'notable' : 'moderate';
  return best;
}

export function outcomeLabel(outcome: OutcomeKey, event: Pick<SportEvent, 'home' | 'away'>): string {
  if (outcome === 'draw') return 'Empate';
  return `Gana ${outcome === 'home' ? event.home.shortName : event.away.shortName}`;
}

export function outcomeLongLabel(outcome: OutcomeKey, event: Pick<SportEvent, 'home' | 'away'>): string {
  if (outcome === 'draw') return 'Empate';
  return `Gana ${outcome === 'home' ? event.home.name : event.away.name}`;
}

/** "+6", "−3" (usa el signo menos tipográfico). */
export function signed(value: number, decimals = 0): string {
  const abs = Math.abs(value).toFixed(decimals);
  if (value > 0) return `+${abs}`;
  if (value < 0) return `−${abs}`;
  return abs;
}

export function edgeText(edge: Edge, event: Pick<SportEvent, 'home' | 'away'>): string {
  if (edge.level === 'similar') return 'Similar al mercado';
  return `${signed(edge.points)} pts · ${outcomeLabel(edge.outcome, event)}`;
}
