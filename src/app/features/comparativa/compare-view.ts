import {
  Better,
  CompareLast,
  CompareMeasureKey,
  CompareResponse,
  CompareSplit,
  CompareTeamView,
  RatingHistoryPoint,
  RatingRankKey,
  TeamRating,
} from '../../core/models';

/** Lado de la comparativa: A (naranja) o B (claro). */
export type Side = 'a' | 'b';

export const LAST_OPTIONS: readonly { key: CompareLast; label: string }[] = [
  { key: '5', label: 'Últimos 5' },
  { key: '10', label: 'Últimos 10' },
  { key: 'season', label: 'Temporada' },
];

export const SPLIT_OPTIONS: readonly { key: CompareSplit; label: string }[] = [
  { key: 'total', label: 'Total' },
  { key: 'home', label: 'Local' },
  { key: 'away', label: 'Visitante' },
];

export function isLast(v: string | null): v is CompareLast {
  return v === '5' || v === '10' || v === 'season';
}

/** Número con coma decimal fija (es-MX usa punto). null → "—". */
export function num(v: number | null | undefined, decimals: number): string {
  if (v == null || !Number.isFinite(v)) return '—';
  return v.toFixed(decimals);
}

/** Con signo: "+0.28", "−0.17" (menos tipográfico). */
export function signed(v: number | null | undefined, decimals = 2): string {
  if (v == null || !Number.isFinite(v)) return '—';
  const r = Number(v.toFixed(decimals));
  if (r === 0) return (0).toFixed(decimals);
  return `${r > 0 ? '+' : '−'}${Math.abs(r).toFixed(decimals)}`;
}

/** "3.º" o "3.ª". */
export function ordinal(n: number, feminine = false): string {
  return `${n}.${feminine ? 'ª' : 'º'}`;
}

// ------------------------------------------------------------ filas en espejo

/** Un lado de una fila en espejo. */
export interface MirrorSide {
  /** Texto del valor ("2.19", "54 %", "—"). */
  text: string;
  /** Largo de la barra de 0 a 1. */
  frac: number;
  /** Texto pequeño bajo el valor (posición en la liga, partidos…). */
  note: string | null;
  /** Sin dato: barra vacía y texto atenuado. */
  missing: boolean;
}

export interface MirrorRow {
  key: string;
  label: string;
  /** Aclaración bajo el nombre ("más bajo es mejor", "liga 1.48"). */
  sub: string | null;
  a: MirrorSide;
  b: MirrorSide;
  /** Quién está mejor; null = sin resaltar. */
  better: Better;
  /** Marca del promedio de la liga (0 a 1), o null. */
  avgFrac: number | null;
}

/**
 * Si las dos cifras se ven iguales con el redondeo que se muestra (6.3 contra 6.3), es
 * empate aunque el dato sin redondear marque a uno: no se resalta a ninguno.
 */
function shownTie(better: Better, a: MirrorSide, b: MirrorSide): Better {
  if ((better === 'teamA' || better === 'teamB') && !a.missing && !b.missing && a.text === b.text) return 'equal';
  return better;
}

// ------------------------------------------------------------ 2. Fuerza (modelo)

interface StrengthMeasure {
  key: RatingRankKey;
  label: string;
  sub: string | null;
  value: (r: TeamRating) => number;
  format: (v: number) => string;
  /** "3.º mejor ataque de 18". */
  rankText: (rank: number, n: number) => string;
}

const xgRank = (what: string) => (rank: number, n: number) => `${ordinal(rank)} ${what} de ${n}`;

export const STRENGTH_MEASURES: readonly StrengthMeasure[] = [
  {
    key: 'elo',
    label: 'Elo',
    sub: '1500 es el promedio',
    value: (r) => r.elo,
    format: (v) => num(v, 0),
    rankText: (rank, n) => `${ordinal(rank)} mejor Elo de ${n}`,
  },
  {
    key: 'attack',
    label: 'Ataque',
    sub: '0 es promedio · más alto es mejor',
    value: (r) => r.attack,
    format: (v) => signed(v),
    rankText: (rank, n) => `${ordinal(rank)} mejor ataque de ${n}`,
  },
  {
    key: 'defense',
    label: 'Defensa',
    sub: '0 es promedio · más bajo es mejor',
    value: (r) => r.defense,
    format: (v) => signed(v),
    rankText: (rank, n) => `${ordinal(rank, true)} mejor defensa de ${n}`,
  },
  {
    key: 'xg_for_home',
    label: 'Goles esperados a favor, de local',
    sub: 'contra un rival promedio · más es mejor',
    value: (r) => r.expected_goals.home.for,
    format: (v) => num(v, 2),
    rankText: xgRank('que más anota de local'),
  },
  {
    key: 'xg_against_home',
    label: 'Goles esperados en contra, de local',
    sub: 'contra un rival promedio · menos es mejor',
    value: (r) => r.expected_goals.home.against,
    format: (v) => num(v, 2),
    rankText: xgRank('que menos recibe de local'),
  },
  {
    key: 'xg_for_away',
    label: 'Goles esperados a favor, de visitante',
    sub: 'contra un rival promedio · más es mejor',
    value: (r) => r.expected_goals.away.for,
    format: (v) => num(v, 2),
    rankText: xgRank('que más anota de visitante'),
  },
  {
    key: 'xg_against_away',
    label: 'Goles esperados en contra, de visitante',
    sub: 'contra un rival promedio · menos es mejor',
    value: (r) => r.expected_goals.away.against,
    format: (v) => num(v, 2),
    rankText: xgRank('que menos recibe de visitante'),
  },
];

/**
 * Filas de fuerza. La barra mide el lugar en la liga (más larga = mejor), así la defensa,
 * donde más bajo es mejor, se lee igual que las demás. El valor va escrito al lado.
 */
export function strengthRows(a: TeamRating | null, b: TeamRating | null, nTeams: number | null): MirrorRow[] {
  return STRENGTH_MEASURES.map((m) => {
    const side = (r: TeamRating | null): MirrorSide & { rank: number | null } => {
      if (!r) return { text: '—', frac: 0, note: 'Sin dato del modelo', missing: true, rank: null };
      const rank = r.ranks?.[m.key] ?? null;
      const n = nTeams ?? null;
      return {
        text: m.format(m.value(r)),
        frac: rank != null && n ? (n - rank + 1) / n : 0,
        note: rank != null && n ? m.rankText(rank, n) : null,
        missing: false,
        rank,
      };
    };
    const sa = side(a);
    const sb = side(b);
    let better: Better = null;
    if (sa.rank != null && sb.rank != null) better = sa.rank < sb.rank ? 'teamA' : sb.rank < sa.rank ? 'teamB' : 'equal';
    return { key: m.key, label: m.label, sub: m.sub, a: sa, b: sb, better: shownTie(better, sa, sb), avgFrac: null };
  });
}

// ------------------------------------------------------------ evolución semanal

export type TrendKey = 'elo' | 'attack' | 'defense' | 'xg';
export type XgVariant = 'home_for' | 'home_against' | 'away_for' | 'away_against';

export const TREND_OPTIONS: readonly { key: TrendKey; label: string }[] = [
  { key: 'elo', label: 'Elo' },
  { key: 'attack', label: 'Ataque' },
  { key: 'defense', label: 'Defensa' },
  { key: 'xg', label: 'Goles esperados' },
];

export const XG_VARIANTS: readonly { key: XgVariant; label: string }[] = [
  { key: 'home_for', label: 'A favor, de local' },
  { key: 'away_for', label: 'A favor, de visitante' },
  { key: 'home_against', label: 'En contra, de local' },
  { key: 'away_against', label: 'En contra, de visitante' },
];

export interface TrendPoint {
  date: string;
  a: number | null;
  b: number | null;
}

export interface TrendView {
  points: TrendPoint[];
  /** Título del eje: medida y sentido. */
  axis: string;
  decimals: number;
  /** Valor de referencia (1500 en Elo, 0 en ataque y defensa). */
  ref: number | null;
  /** Texto del valor para tablas y etiquetas. */
  format: (v: number | null) => string;
}

function trendValue(p: RatingHistoryPoint, key: TrendKey, xg: XgVariant): number | null {
  switch (key) {
    case 'elo': return p.elo ?? null;
    case 'attack': return p.attack ?? null;
    case 'defense': return p.defense ?? null;
    case 'xg': {
      const [venue, dir] = xg.split('_') as ['home' | 'away', 'for' | 'against'];
      return p.expected_goals?.[venue]?.[dir] ?? null;
    }
  }
}

/** Une los puntos semanales de los dos equipos por fecha. */
export function trendView(
  ha: RatingHistoryPoint[] | null,
  hb: RatingHistoryPoint[] | null,
  key: TrendKey,
  xg: XgVariant,
): TrendView {
  const dates = [...new Set([...(ha ?? []), ...(hb ?? [])].map((p) => p.date))].sort();
  const byDate = (list: RatingHistoryPoint[] | null) => new Map((list ?? []).map((p) => [p.date, p]));
  const ma = byDate(ha);
  const mb = byDate(hb);
  const points = dates.map((date) => {
    const pa = ma.get(date);
    const pb = mb.get(date);
    return { date, a: pa ? trendValue(pa, key, xg) : null, b: pb ? trendValue(pb, key, xg) : null };
  });
  const xgLabel = XG_VARIANTS.find((v) => v.key === xg)?.label.toLowerCase() ?? '';
  const lowerBetter = key === 'defense' || (key === 'xg' && xg.endsWith('against'));
  const axis =
    key === 'elo' ? 'Elo (más alto es mejor)'
    : key === 'attack' ? 'Ataque (más alto es mejor)'
    : key === 'defense' ? 'Defensa (más bajo es mejor)'
    : `Goles esperados ${xgLabel} (${lowerBetter ? 'menos es mejor' : 'más es mejor'})`;
  const decimals = key === 'elo' ? 0 : 2;
  const fmt = (v: number | null) => (key === 'attack' || key === 'defense' ? signed(v) : num(v, decimals));
  return { points, axis, decimals, ref: key === 'elo' ? 1500 : key === 'xg' ? null : 0, format: fmt };
}

// ------------------------------------------------------------ 3. Estadísticas

const DECIMALS: Record<CompareMeasureKey, number> = {
  goalsFor: 2,
  goalsAgainst: 2,
  xgFor: 2,
  xgAgainst: 2,
  shots: 1,
  shotsOnTarget: 1,
  corners: 1,
  cards: 1,
  fouls: 1,
  possession: 0,
};

/**
 * Filas de estadísticas por partido. La barra es proporcional al valor sobre el mayor de
 * los dos equipos y el promedio de la liga (posesión: sobre 100). Neutrales sin resaltar.
 */
export function statRows(d: CompareResponse, split: CompareSplit): MirrorRow[] {
  const sa = d.teamA.stats[split];
  const sb = d.teamB.stats[split];
  return d.measures.map((m) => {
    const ma = sa?.measures[m.key];
    const mb = sb?.measures[m.key];
    const va = ma?.average ?? null;
    const vb = mb?.average ?? null;
    const avg = ma?.leagueAverage ?? mb?.leagueAverage ?? null;
    const dec = DECIMALS[m.key] ?? 1;
    const pct = m.key === 'possession';
    const max = pct ? 100 : Math.max(va ?? 0, vb ?? 0, avg ?? 0) * 1.08 || 1;
    const fmt = (v: number | null) => (v == null ? 'Sin dato' : pct ? `${num(v, 0)} %` : num(v, dec));
    // Si la medida usó menos partidos que el total (faltan estadísticas), se dice cuántos.
    const side = (v: number | null, used: number | undefined, total: number | undefined): MirrorSide => ({
      text: fmt(v),
      frac: v == null ? 0 : Math.min(1, v / max),
      note: v != null && used != null && total != null && used < total ? `en ${used} de ${total} PJ` : null,
      missing: v == null,
    });
    const a = side(va, ma?.matches, sa?.matches);
    const b = side(vb, mb?.matches, sb?.matches);
    const avgText = avg == null ? null : `prom. liga ${pct ? `${num(avg, 0)} %` : num(avg, dec)}`;
    return {
      key: m.key,
      label: m.label,
      sub: [avgText, m.direction === 'lower' ? 'menos es mejor' : null].filter(Boolean).join(' · ') || null,
      a,
      b,
      better: m.direction === 'neutral' ? null : shownTie(d.comparison[split]?.[m.key] ?? null, a, b),
      avgFrac: avg == null ? null : Math.min(1, avg / max),
    };
  });
}

// ------------------------------------------------------------ banderas del modelo

export interface FlagView {
  key: string;
  text: string;
  detail: string;
}

export function modelFlags(t: CompareTeamView, fewThreshold: number | null): FlagView[] {
  const r = t.model?.rating;
  if (!r?.flags) return [];
  const out: FlagView[] = [];
  const season = r.matches?.season;
  if (r.flags.newly_promoted) {
    out.push({
      key: 'promoted',
      text: 'Recién ascendido',
      detail: 'Llegó esta temporada: el modelo tiene poca historia suya en la liga.',
    });
  }
  if (r.flags.few_matches) {
    out.push({
      key: 'few',
      text: 'Pocos partidos',
      detail: `${season ?? 'Pocos'} partidos esta temporada${fewThreshold ? ` (menos de ${fewThreshold})` : ''}: sus números pueden cambiar mucho.`,
    });
  }
  if (r.flags.insufficient_history) {
    out.push({
      key: 'history',
      text: 'Historial insuficiente',
      detail: 'Hay muy pocos partidos suyos para medirlo con confianza.',
    });
  }
  return out;
}

/** "Liguilla" en Liga MX; "playoffs" en las demás. */
export function playoffWord(leagueId: number): string {
  return leagueId === 262 ? 'la liguilla' : 'los playoffs, si los hay';
}
