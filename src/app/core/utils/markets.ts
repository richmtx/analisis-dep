import { MarketView, PickHistory } from '../models';

/**
 * Nombres en español de los mercados del modelo y textos de estado.
 * Las familias son las de ?market= del backend (goals, corners…).
 */

export interface MarketFamily {
  /** Valor de ?market= en el backend y de ?mercado= en la URL. */
  key: string;
  label: string;
}

/** Familias en el orden del catálogo del backend. */
export const MARKET_FAMILIES: readonly MarketFamily[] = [
  { key: 'match_result', label: 'Resultado (1X2)' },
  { key: 'goals', label: 'Goles totales' },
  { key: 'btts', label: 'Ambos anotan' },
  { key: 'double_chance', label: 'Doble oportunidad' },
  { key: 'clean_sheet', label: 'Portería a cero' },
  { key: 'correct_score', label: 'Marcador exacto' },
  { key: 'corners', label: 'Córners por equipo' },
  { key: 'shots_on_target', label: 'Tiros a puerta por equipo' },
  { key: 'cards', label: 'Tarjetas totales' },
  { key: 'first_half', label: 'Resultado al descanso' },
];

const FAMILY_OF: Record<string, string> = {
  match_result: 'match_result',
  goals_total: 'goals',
  btts: 'btts',
  double_chance: 'double_chance',
  clean_sheet_home: 'clean_sheet',
  clean_sheet_away: 'clean_sheet',
  correct_score: 'correct_score',
  corners_total: 'corners',
  corners_home: 'corners',
  corners_away: 'corners',
  shots_on_target_total: 'shots_on_target',
  shots_on_target_home: 'shots_on_target',
  shots_on_target_away: 'shots_on_target',
  cards_total: 'cards',
  first_half_result: 'first_half',
  first_half_goals: 'first_half',
};

/** Familia de un mercado (corners_home → corners). */
export function familyOf(market: string): string {
  return FAMILY_OF[market] ?? market;
}

export function isMarketFamily(value: string | null | undefined): value is string {
  return !!value && MARKET_FAMILIES.some((f) => f.key === value);
}

export function familyLabel(key: string | null): string {
  return MARKET_FAMILIES.find((f) => f.key === key)?.label ?? 'Todos los mercados';
}

/** Mercados que se cuentan en unidades (para "Real: 5 córners"). */
const UNITS: Record<string, [string, string]> = {
  goals_total: ['gol', 'goles'],
  first_half_goals: ['gol', 'goles'],
  corners_total: ['córner', 'córners'],
  corners_home: ['córner', 'córners'],
  corners_away: ['córner', 'córners'],
  shots_on_target_total: ['tiro a puerta', 'tiros a puerta'],
  shots_on_target_home: ['tiro a puerta', 'tiros a puerta'],
  shots_on_target_away: ['tiro a puerta', 'tiros a puerta'],
  cards_total: ['tarjeta', 'tarjetas'],
};

/**
 * Nombre del mercado para mostrar, con el equipo cuando es de uno solo:
 * "Goles totales", "Córners · Cruz Azul", "Portería a cero · León".
 */
export function marketName(market: string, home: string, away: string): string {
  switch (market) {
    case 'match_result': return 'Resultado (1X2)';
    case 'goals_total': return 'Goles totales';
    case 'btts': return 'Ambos anotan';
    case 'double_chance': return 'Doble oportunidad';
    case 'clean_sheet_home': return `Portería a cero · ${home}`;
    case 'clean_sheet_away': return `Portería a cero · ${away}`;
    case 'correct_score': return 'Marcador exacto';
    case 'corners_total': return 'Córners totales';
    case 'corners_home': return `Córners · ${home}`;
    case 'corners_away': return `Córners · ${away}`;
    case 'shots_on_target_total': return 'Tiros a puerta totales';
    case 'shots_on_target_home': return `Tiros a puerta · ${home}`;
    case 'shots_on_target_away': return `Tiros a puerta · ${away}`;
    case 'cards_total': return 'Tarjetas totales';
    case 'first_half_result': return 'Resultado al descanso';
    case 'first_half_goals': return 'Goles del primer tiempo';
    default: return market;
  }
}

/** Nombre del mercado sin equipos (para el resumen por liga): "Córners del local". */
export function marketGenericName(market: string): string {
  return marketName(market, 'local', 'visitante')
    .replace(' · local', ' del local')
    .replace(' · visitante', ' del visitante');
}

/** "Más de 2.5" y "Menos de 2.5"; "Local" → nombre del equipo; "Local o empate" → "Cruz Azul o empate". */
export function sideName(side: string, label: string, line: string, home: string, away: string): string {
  switch (side) {
    case 'over': return line ? `Más de ${line}` : 'Más';
    case 'under': return line ? `Menos de ${line}` : 'Menos';
    case 'yes': return 'Sí';
    case 'no': return 'No';
    case 'home': return home;
    case 'draw': return 'Empate';
    case 'away': return away;
    case 'home_or_draw': return `${home} o empate`;
    case 'home_or_away': return `${home} o ${away}`;
    case 'draw_or_away': return `Empate o ${away}`;
    default: return label;
  }
}

/** Resultado real para mostrar: "3 goles", "2-1", "Ganó Cruz Azul", "Empate al descanso". */
export function actualText(view: Pick<MarketView, 'market' | 'actual'>, home: string, away: string): string | null {
  const a = view.actual;
  if (a == null || a === '') return null;
  if (a === 'home' || a === 'away' || a === 'draw') {
    const halftime = view.market === 'first_half_result';
    if (a === 'draw') return halftime ? 'Empate al descanso' : 'Empate';
    const team = a === 'home' ? home : away;
    return halftime ? `${team} ganaba al descanso` : `Ganó ${team}`;
  }
  const units = UNITS[view.market];
  if (units && /^\d+$/.test(a)) return `${a} ${Number(a) === 1 ? units[0] : units[1]}`;
  if (view.market === 'btts' || view.market.startsWith('clean_sheet')) {
    return a === 'yes' ? 'Sí' : a === 'no' ? 'No' : a;
  }
  return a;
}

const PENDING_SHORT: Record<string, string> = {
  upcoming: 'Pendiente: no ha empezado',
  in_play: 'Pendiente: en juego',
  postponed: 'Pendiente: partido aplazado',
  void: 'No se califica: el partido no terminó normalmente',
  missing_score: 'Pendiente: falta el marcador',
  missing_halftime: 'Pendiente: falta el marcador al descanso',
  missing_stats: 'Pendiente: faltan estadísticas',
};

export type MarketOutcomeTone = 'hit' | 'miss' | 'pending';

/** Estado del mercado en texto: "Se cumplió", "No se cumplió", "Pendiente: faltan estadísticas". */
export function marketStatus(view: Pick<MarketView, 'status' | 'favoriteHit' | 'pendingReason' | 'pendingMessage'>): {
  text: string;
  tone: MarketOutcomeTone;
  detail: string | null;
} {
  if (view.status === 'graded' && view.favoriteHit != null) {
    return { text: view.favoriteHit ? 'Se cumplió' : 'No se cumplió', tone: view.favoriteHit ? 'hit' : 'miss', detail: null };
  }
  const reason = view.pendingReason ?? '';
  return { text: PENDING_SHORT[reason] ?? 'Pendiente', tone: 'pending', detail: view.pendingMessage };
}

export interface HistoryView {
  /** "71 %" o "—". */
  pct: string;
  /** "7 casos". */
  cases: string;
  lowSample: boolean;
  /** "Acierto histórico 71 % (45 casos)" o "Acierto histórico 71 % · Pocos datos (7 casos)". */
  text: string;
  /** Para lectores de pantalla y title. */
  long: string;
}

/** Acierto histórico del lado más probable; con menos de 30 casos, "Pocos datos (n casos)". */
export function historyView(h: PickHistory | null | undefined): HistoryView | null {
  if (!h) return null;
  const pct = h.favoriteAccuracy == null ? '—' : `${Math.round(h.favoriteAccuracy * 100)} %`;
  const cases = `${h.predictions} ${h.predictions === 1 ? 'caso' : 'casos'}`;
  const text = h.lowSample ? `Pocos datos (${cases})` : `${pct} (${cases})`;
  const long = h.lowSample
    ? `Acierto histórico ${h.favoriteAccuracy == null ? 'sin datos' : pct}: pocos datos (${cases}). ${h.warning ?? ''}`.trim()
    : `Acierto histórico del lado más probable: ${pct} en ${cases}.`;
  return { pct, cases, lowSample: h.lowSample, text, long };
}

/** Probabilidad entera con espacio: 0.523 → "52 %". */
export function pct(value: number | null | undefined): string {
  return value == null ? '—' : `${Math.round(value * 100)} %`;
}
