/** Palabras que no aportan letra a la abreviatura. */
const STOPWORDS = new Set(['de', 'del', 'la', 'el', 'los', 'las', 'y', 'and', 'of', 'the']);

/**
 * Abreviatura corta de una competición, para distinguirla con texto y no solo con color:
 * "Premier League" → "PL", "Liga MX" → "LMX", "FA Cup" → "FAC", "UEFA Champions League" → "UCL",
 * "Copa del Rey" → "CR". Una sola palabra: sus tres primeras letras ("Eredivisie" → "ERE").
 */
export function competitionAbbr(name: string): string {
  const words = name
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .split(/\s+/)
    .filter((w) => w && !STOPWORDS.has(w.toLowerCase()));
  if (!words.length) return '—';
  if (words.length === 1) return words[0].slice(0, 3).toUpperCase();
  // Siglas cortas ya escritas en mayúsculas (MX, FA) se conservan completas.
  return words
    .map((w) => (/^[A-Z]{2,3}$/.test(w) ? w : w[0]))
    .join('')
    .toUpperCase()
    .slice(0, 4);
}

/**
 * Abreviaturas únicas para un conjunto de competiciones (por id). Si dos nombres distintos dan
 * la misma, la segunda lleva un número ("LC", "LC2").
 */
export function competitionAbbrs(competitions: readonly { id: number; name: string }[]): Map<number, string> {
  const byId = new Map<number, string>();
  const used = new Map<string, number>();
  for (const c of competitions) {
    if (byId.has(c.id)) continue;
    const base = competitionAbbr(c.name);
    const count = (used.get(base) ?? 0) + 1;
    used.set(base, count);
    byId.set(c.id, count === 1 ? base : `${base}${count}`);
  }
  return byId;
}
