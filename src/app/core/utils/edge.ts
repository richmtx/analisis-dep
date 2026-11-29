import { ModelIssue, OutcomeKey, OutcomeProbability, SportEvent } from '../models';

/** Por debajo de este valor (en puntos) el modelo se considera alineado con el mercado. */
export const SIMILAR_THRESHOLD = 2;

/**
 * Texto de ayuda de la etiqueta de diferencia. El mercado (sin margen) suele predecir
 * mejor que el modelo, así que una diferencia es un desacuerdo, no una oportunidad.
 */
export const EDGE_HELP =
  'El mercado suele ser más preciso que el modelo: una diferencia indica desacuerdo, no una oportunidad.';

/** Diferencia entre modelo y mercado para un resultado. Siempre se muestra con estilo neutro. */
export interface Edge {
  outcome: OutcomeKey;
  /** Modelo menos mercado, en puntos porcentuales enteros. */
  points: number;
  similar: boolean;
}

/** Diferencia en puntos entre modelo y mercado; null si falta alguno de los dos. */
export function edgePoints(p: OutcomeProbability): number | null {
  if (p.model == null || p.market == null) return null;
  return Math.round((p.model - p.market) * 100);
}

/** Resultado con la mayor diferencia absoluta entre modelo y mercado. */
export function largestEdge(probabilities: OutcomeProbability[]): Edge | null {
  let best: Edge | null = null;
  for (const p of probabilities) {
    const points = edgePoints(p);
    if (points == null) continue;
    if (!best || Math.abs(points) > Math.abs(best.points)) {
      best = { outcome: p.outcome, points, similar: false };
    }
  }
  if (best) best.similar = Math.abs(best.points) < SIMILAR_THRESHOLD;
  return best;
}

export const hasModel = (probabilities: OutcomeProbability[]) => probabilities.some((p) => p.model != null);
export const hasMarket = (probabilities: OutcomeProbability[]) => probabilities.some((p) => p.market != null);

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

/**
 * Desacuerdo en texto claro, por ejemplo:
 * "El modelo da a Manchester United 5 puntos menos que el mercado."
 * Siempre neutro: una diferencia es desacuerdo, no oportunidad.
 */
export function disagreementText(edge: Edge, event: Pick<SportEvent, 'home' | 'away'>): string {
  if (edge.similar) return 'El modelo y el mercado coinciden: ningún resultado difiere en 2 puntos o más.';
  const who = edge.outcome === 'draw' ? 'al empate' : `a ${edge.outcome === 'home' ? event.home.name : event.away.name}`;
  const n = Math.abs(edge.points);
  return `El modelo da ${who} ${n} ${n === 1 ? 'punto' : 'puntos'} ${edge.points > 0 ? 'más' : 'menos'} que el mercado.`;
}

const ISSUE_TEXT: Record<string, string> = {
  insufficient_history: 'Historial insuficiente: algún equipo tiene pocos partidos previos para estimar.',
  not_found: 'El modelo no tiene registrado este partido.',
  unsupported_competition: 'El modelo no cubre esta competencia.',
  model_error: 'El modelo tuvo un error al calcular este partido.',
};

/** Motivo en lenguaje claro de por qué no hay predicción. */
export function modelIssueText(issue: ModelIssue): string {
  return ISSUE_TEXT[issue.code] ?? 'El modelo no pudo calcular este partido.';
}
