/** Diferencias por debajo de este valor (en log loss o Brier) se consideran empate. */
export const TIE = 0.0005;

/** "0.987" o "—". */
export function fixed(value: number | null, digits = 3): string {
  return value == null ? '—' : value.toFixed(digits);
}

/** 0.523 → "52%"; null → "—". */
export function pct(value: number | null): string {
  return value == null ? '—' : `${Math.round(value * 100)}%`;
}
