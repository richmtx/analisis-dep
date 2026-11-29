import { MarketsUnavailableReason } from '../../core/models';

/** 0.523 → "52 %"; con `bare`, sin el signo ("52"). Por debajo de 10 % lleva un decimal y por debajo de 1 %, "<1". */
export function pctText(value: number | null | undefined, bare = false): string {
  if (value == null) return '—';
  const p = value * 100;
  const text = p < 1 ? '<1' : p < 10 ? p.toFixed(1) : String(Math.round(p));
  return bare ? text : `${text} %`;
}

/** Ancho de una barra (0 a 100) respecto a un máximo. */
export function widthOf(value: number | null, max: number): number {
  if (value == null || max <= 0) return 0;
  return Math.min(100, Math.max(0, (value / max) * 100));
}

/** Motivo en lenguaje claro de por qué no hay mercados de Dixon-Coles. */
export function marketsUnavailableText(reason: MarketsUnavailableReason | string): string {
  if (reason === 'no_prediction') return 'No hay pronóstico para este partido.';
  return 'Este pronóstico se guardó antes de que el modelo calculara estos datos.';
}

/** Pestañas de la página del partido (valor en la URL: ?tab=…). */
export type MatchTab = 'pronostico' | 'equipos' | 'mercado' | 'partido';

export const TAB_LABELS: Record<MatchTab, string> = {
  pronostico: 'Pronóstico',
  equipos: 'Equipos',
  mercado: 'Mercado',
  partido: 'Partido',
};
