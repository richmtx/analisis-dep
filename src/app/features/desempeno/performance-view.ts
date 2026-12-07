import {
  CalibrationBin,
  HistCalibrationBin,
  HistDiff,
  HistDisagreementBlock,
  HistoricalPerformance,
  HistOneXTwoBlock,
  HistSeason,
  LiveBlock,
  LiveCalibrationBin,
  LiveDifferentFavorite,
  LiveDisagreementGroup,
  MarketSummaryItem,
  PerformanceResponse,
} from '../../core/models';
import { pct } from '../../core/utils/markets';

/**
 * Funciones puras de la página "Desempeño del modelo": toman la respuesta de
 * GET /api/performance y arman frases, filas y series listas para pintar.
 * Convención de color en todas las gráficas: modelo en naranja, mercado en grises.
 */

// ------------------------------------------------------------- formato

export const fmt3 = (v: number | null | undefined): string => (v == null ? '—' : v.toFixed(3));

/** +0.026 / −0.004 (signo tipográfico). */
export const signed3 = (v: number | null | undefined): string => {
  if (v == null) return '—';
  const abs = Math.abs(v).toFixed(3);
  if (Number(abs) === 0) return '0.000';
  return `${v > 0 ? '+' : '−'}${abs}`;
};

export { pct };

const plural = (n: number, one: string, many: string) => `${n.toLocaleString('es-MX')} ${n === 1 ? one : many}`;
export const matchesText = (n: number) => plural(n, 'partido', 'partidos');

// ------------------------------------------------------------- histórico 1X2

/** Bloque 1X2 de la liga elegida o de todas las ligas. */
export function oneXTwoBlock(h: HistoricalPerformance | null, league: number | null): HistOneXTwoBlock | null {
  const u = h?.uno_x_dos;
  if (!u) return null;
  if (league == null) return u.todas_las_ligas ?? null;
  return u.ligas?.[String(league)] ?? null;
}

export type Verdict = 'market' | 'model' | 'tie';

/** Lado que gana según el intervalo de la diferencia modelo − mercado (negativo = modelo). */
export function verdictOf(d: HistDiff | null | undefined): Verdict {
  if (!d || d.desde == null || d.hasta == null) return 'tie';
  if (d.desde > 0) return 'market';
  if (d.hasta < 0) return 'model';
  return 'tie';
}

export function verdictText(v: Verdict, mean: number | null | undefined): string {
  if (v === 'market') return 'Mejor el mercado, con claridad';
  if (v === 'model') return 'Mejor el modelo, con claridad';
  if (mean == null) return 'Sin datos';
  return mean > 0 ? 'Sin diferencia clara (se inclina al mercado)' : 'Sin diferencia clara (se inclina al modelo)';
}

export interface SeasonRow {
  season: number;
  /** Etiqueta del papel de la temporada. */
  tag: string;
  /** Aclaración visible (2023 optimista, 2025 prueba final con parte de los partidos). */
  note: string | null;
  isSelection: boolean;
  isFinal: boolean;
  matches: number;
  withMarket: number;
  partial: boolean;
  model: { accuracy: string; logLoss: string; brier: string };
  market: { accuracy: string; logLoss: string; brier: string };
  diff: HistDiff | null;
  diffText: string;
  verdict: Verdict;
  verdictText: string;
}

export function seasonRows(block: HistOneXTwoBlock | null): SeasonRow[] {
  return (block?.temporadas ?? []).map((s) => seasonRow(s));
}

function seasonRow(s: HistSeason): SeasonRow {
  const isSelection = s.rol === 'seleccion';
  const isFinal = s.rol === 'prueba_final' || s.prueba_final === true;
  const withMarket = s.partidos_con_mercado ?? s.modelo?.partidos ?? 0;
  const partial = withMarket < s.partidos;
  const d = s.diferencia?.log_loss ?? null;
  const v = verdictOf(d);
  let note: string | null = null;
  if (isSelection) note = 'Temporada usada para elegir parámetros (resultados algo optimistas).';
  if (isFinal) {
    note = 'Prueba final: no se usó para elegir nada.';
    if (partial) {
      note += ` La comparación con el mercado usa solo ${withMarket.toLocaleString('es-MX')} de ${matchesText(s.partidos)}, porque dejaron de publicarse los momios de cierre a media temporada.`;
    }
  } else if (partial && !isSelection) {
    note = `Comparación con el mercado en ${withMarket.toLocaleString('es-MX')} de ${matchesText(s.partidos)} (los demás no tienen momio de cierre).`;
  }
  return {
    season: s.temporada,
    tag: isSelection ? 'Elección de parámetros' : isFinal ? 'Prueba final' : 'Prueba',
    note,
    isSelection,
    isFinal,
    matches: s.partidos,
    withMarket,
    partial,
    model: { accuracy: pct(s.modelo?.acierto), logLoss: fmt3(s.modelo?.log_loss), brier: fmt3(s.modelo?.brier) },
    market: { accuracy: pct(s.mercado?.acierto), logLoss: fmt3(s.mercado?.log_loss), brier: fmt3(s.mercado?.brier) },
    diff: d,
    diffText: d ? `${signed3(d.media)} (de ${signed3(d.desde)} a ${signed3(d.hasta)})` : '—',
    verdict: v,
    verdictText: verdictText(v, d?.media),
  };
}

// ------------------------------------------------------------- desacuerdo

export interface DisagreementBar {
  id: string;
  /** "Menos de 5", "5 a 10"… */
  label: string;
  matches: number;
  model: number | null;
  market: number | null;
}

export interface FavoriteSplit {
  matches: number;
  marketRight: number;
  modelRight: number;
  neither: number;
}

const SHORT_GROUP: Record<string, string> = {
  menos_de_5: 'Menos de 5',
  '5_a_10': 'De 5 a 10',
  '10_a_15': 'De 10 a 15',
  mas_de_15: 'Más de 15',
};

/** Periodo de desacuerdo histórico de la liga elegida (o el total). */
export function histDisagreement(
  h: HistoricalPerformance | null,
  period: string,
  league: number | null,
): HistDisagreementBlock | null {
  const p = h?.desacuerdo?.periodos?.[period];
  if (!p) return null;
  return league == null ? (p.total ?? null) : (p.ligas?.[String(league)] ?? null);
}

export function histBars(b: HistDisagreementBlock | null): DisagreementBar[] {
  return (b?.grupos ?? []).map((g) => ({
    id: g.id,
    label: SHORT_GROUP[g.id] ?? g.etiqueta,
    matches: g.partidos,
    model: g.acierto_modelo,
    market: g.acierto_mercado,
  }));
}

export function liveBars(groups: readonly LiveDisagreementGroup[]): DisagreementBar[] {
  return groups.map((g) => ({
    id: g.id,
    label: SHORT_GROUP[g.id] ?? g.label,
    matches: g.matches,
    model: g.accuracy.model,
    market: g.accuracy.market,
  }));
}

export function histFavorite(b: HistDisagreementBlock | null): FavoriteSplit | null {
  const f = b?.favorito_distinto;
  if (!f) return null;
  return { matches: f.partidos, marketRight: f.tuvo_razon_mercado, modelRight: f.tuvo_razon_modelo, neither: f.ninguno };
}

export function liveFavorite(f: LiveDifferentFavorite): FavoriteSplit {
  return { matches: f.matches, marketRight: f.marketRight, modelRight: f.modelRight, neither: f.neither };
}

/**
 * Conclusión del desacuerdo: compara la ventaja del mercado en el grupo de menor y de
 * mayor desacuerdo. Siempre termina con la idea de cautela.
 */
export function disagreementConclusion(bars: readonly DisagreementBar[], lowSample = false): string {
  const caution = 'Entre más grande el desacuerdo, más conviene desconfiar del modelo.';
  const withData = bars.filter((b) => b.matches > 0 && b.model != null && b.market != null);
  if (lowSample || withData.length < 2) {
    return `Todavía hay muy pocos partidos en cada grupo para ver una tendencia. Mientras tanto vale lo del histórico: ${caution.toLowerCase()}`;
  }
  const first = withData[0];
  const last = withData[withData.length - 1];
  const gapFirst = first.market! - first.model!;
  const gapLast = last.market! - last.model!;
  const lead =
    `${first.label} puntos de desacuerdo: modelo ${pct(first.model)} y mercado ${pct(first.market)}. ` +
    `${last.label} puntos: modelo ${pct(last.model)} y mercado ${pct(last.market)}.`;
  if (gapLast > gapFirst) return `${lead} ${caution}`;
  return `${lead} En estos partidos la tendencia no es tan clara (hay pocos en los grupos de mayor desacuerdo), pero con todas las ligas y temporadas juntas, el modelo falla más cuando más se aleja del mercado. ${caution}`;
}

// ------------------------------------------------------------- resumen

export interface SummaryFigure {
  value: string;
  label: string;
  kind: 'model' | 'market' | 'neutral';
}

export interface SummaryCard {
  id: string;
  kicker: string;
  title: string;
  detail: string;
  figures: SummaryFigure[];
  low: boolean;
}

/** Menos partidos que esto en un grupo de desacuerdo histórico se marca como pocos datos. */
const MIN_GROUP = 30;

export function summaryCards(
  d: PerformanceResponse,
  block: HistOneXTwoBlock | null,
  dis: HistDisagreementBlock | null,
): SummaryCard[] {
  const cards: SummaryCard[] = [];
  const h = d.historical;

  if (!h) {
    cards.push({
      id: 'no-hist',
      kicker: 'Evaluación histórica',
      title: 'La evaluación histórica no está disponible en este momento',
      detail: d.historicalStatus.reason ?? 'El servicio de modelos no respondió. Lo de la bitácora real sí está al día.',
      figures: [],
      low: false,
    });
  }

  // 1. Temporadas: quién predijo mejor (log loss).
  const seasons = (block?.temporadas ?? []).filter((s) => s.diferencia?.log_loss?.media != null);
  if (seasons.length) {
    const n = seasons.length;
    const marketBetter = seasons.filter((s) => s.diferencia!.log_loss!.media! > 0).length;
    const clear = seasons.filter((s) => verdictOf(s.diferencia?.log_loss) === 'market').length;
    const years = `${seasons[0].temporada} a ${seasons[n - 1].temporada}`;
    let title: string;
    if (marketBetter === n) title = `En ${n === 1 ? 'la temporada evaluada' : `las ${n} temporadas`}, el mercado predijo mejor que el modelo`;
    else if (marketBetter === 0) title = `En ${n === 1 ? 'la temporada evaluada' : `las ${n} temporadas`}, el modelo quedó por delante del mercado`;
    else title = `En ${marketBetter} de ${n} temporadas, el mercado predijo mejor que el modelo`;
    let detail = `Medido con log loss, de ${years}. `;
    detail +=
      clear === marketBetter && clear > 0
        ? `La diferencia es clara en ${clear === n ? 'todas' : `${clear}`}.`
        : `La diferencia a favor del mercado es clara en ${clear} de ${n}; en las demás no hay partidos suficientes para separarlos.`;
    cards.push({
      id: 'seasons',
      kicker: 'Histórico por temporada',
      title,
      detail,
      figures: [{ value: `${marketBetter} de ${n}`, label: 'temporadas a favor del mercado', kind: 'market' }],
      low: false,
    });
  }

  // 2. Desacuerdo de más de 15 puntos.
  const big = dis?.grupos?.find((g) => g.id === 'mas_de_15');
  const small = dis?.grupos?.find((g) => g.id === 'menos_de_5');
  if (big && big.partidos > 0) {
    const better = (big.acierto_modelo ?? 0) < (big.acierto_mercado ?? 0);
    cards.push({
      id: 'disagreement',
      kicker: 'Cuando se alejan',
      title: better
        ? `Cuando el modelo se aleja más de 15 puntos del mercado, acierta ${pct(big.acierto_modelo)} contra ${pct(big.acierto_mercado)} del mercado`
        : `Cuando el modelo se aleja más de 15 puntos del mercado, acierta ${pct(big.acierto_modelo)} y el mercado ${pct(big.acierto_mercado)}`,
      detail:
        `${matchesText(big.partidos)} de 2023 a 2025.` +
        (small && small.partidos
          ? Math.abs((small.acierto_modelo ?? 0) - (small.acierto_mercado ?? 0)) < 0.03
            ? ` Con menos de 5 puntos de diferencia aciertan casi igual: ${pct(small.acierto_modelo)} y ${pct(small.acierto_mercado)}.`
            : ` Con menos de 5 puntos de diferencia: ${pct(small.acierto_modelo)} y ${pct(small.acierto_mercado)}.`
          : '') +
        ' Un desacuerdo grande es señal de cautela.',
      figures: [
        { value: pct(big.acierto_modelo), label: 'Modelo', kind: 'model' },
        { value: pct(big.acierto_mercado), label: 'Mercado', kind: 'market' },
      ],
      low: big.partidos < MIN_GROUP,
    });
  }

  // 3. Favorito distinto.
  const fav = dis?.favorito_distinto;
  if (fav && fav.partidos > 0) {
    cards.push({
      id: 'favorite',
      kicker: 'Favorito distinto',
      title: `Cuando eligen un favorito distinto, el mercado tuvo razón ${fav.tuvo_razon_mercado} veces y el modelo ${fav.tuvo_razon_modelo}`,
      detail: `De ${matchesText(fav.partidos)} de 2023 a 2025; en ${fav.ninguno} no acertó ninguno de los dos.`,
      figures: [
        { value: String(fav.tuvo_razon_modelo), label: 'Modelo', kind: 'model' },
        { value: String(fav.tuvo_razon_mercado), label: 'Mercado', kind: 'market' },
      ],
      low: fav.partidos < MIN_GROUP,
    });
  }

  // 4. Bitácora real.
  cards.push(liveCard(d.live.total));
  return cards;
}

function liveCard(t: LiveBlock): SummaryCard {
  if (!t.withMarket) {
    return {
      id: 'live',
      kicker: 'Bitácora real',
      title: 'La bitácora real todavía no tiene partidos terminados con momio',
      detail: 'Cuando terminen partidos con pronóstico previo y momio, aquí verás cómo va el modelo contra el mercado.',
      figures: [],
      low: true,
    };
  }
  const diff = t.difference.logLoss ?? 0;
  const how =
    Math.abs(diff) < 0.01 ? 'casi igual que el mercado' : diff > 0 ? 'por detrás del mercado' : 'un poco por delante del mercado';
  return {
    id: 'live',
    kicker: 'Bitácora real',
    title: `En la bitácora real (${matchesText(t.withMarket)}) el modelo va ${how}`,
    detail:
      `Log loss ${fmt3(t.model.logLoss)} contra ${fmt3(t.market.logLoss)} del mercado (más bajo es mejor). ` +
      'Sin intervalo de confianza: con pocas semanas la diferencia puede ser azar.',
    figures: [
      { value: fmt3(t.model.logLoss), label: 'Modelo', kind: 'model' },
      { value: fmt3(t.market.logLoss), label: 'Mercado', kind: 'market' },
    ],
    low: t.lowSample,
  };
}

// ------------------------------------------------------------- calibración

export function fromHistBins(bins: readonly HistCalibrationBin[] | undefined): CalibrationBin[] {
  return (bins ?? []).map((b, i) => ({
    range: b.rango,
    from: b.desde ?? i / 10,
    to: b.hasta ?? (i + 1) / 10,
    cases: b.casos,
    predicted: b.prob_media,
    observed: b.frecuencia_real,
  }));
}

export function fromLiveBins(bins: readonly LiveCalibrationBin[]): CalibrationBin[] {
  return bins.map((b) => ({
    range: b.range,
    from: b.from,
    to: b.to,
    cases: b.cases,
    predicted: b.meanProbability,
    observed: b.observedFrequency,
  }));
}

// ------------------------------------------------------------- serie semanal

export interface WeekPointView {
  key: string;
  label: string;
  range: string;
  model: number | null;
  market: number | null;
  matches: number;
  low: boolean;
}

const MONTHS = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
export const shortDate = (iso: string) => {
  const [, m, d] = iso.split('-').map(Number);
  return `${d} ${MONTHS[m - 1]}`;
};

export function weekPoints(d: PerformanceResponse): WeekPointView[] {
  return d.live.weekly.weeks.map((w) => ({
    key: w.weekStart,
    label: shortDate(w.weekStart),
    range: `${shortDate(w.weekStart)} al ${shortDate(w.weekEnd)}`,
    model: w.cumulative.model.logLoss,
    market: w.cumulative.market.logLoss,
    matches: w.cumulative.withMarket,
    low: w.cumulative.lowSample,
  }));
}

// ------------------------------------------------------------- mercados nuevos

/**
 * Mercado del histórico → mercados de la bitácora (/api/journal/markets/summary) y
 * familia para el enlace a Bitácora › Mercados.
 */
export const NEW_MARKET_LINKS: Record<string, { journal: string[]; family: string; note?: string }> = {
  corners_total: { journal: ['corners_total'], family: 'corners' },
  corners_team: { journal: ['corners_home', 'corners_away'], family: 'corners' },
  shots_on_target_total: { journal: ['shots_on_target_total'], family: 'shots_on_target' },
  shots_on_target_team: { journal: ['shots_on_target_home', 'shots_on_target_away'], family: 'shots_on_target' },
  cards_total: { journal: ['cards_total'], family: 'cards' },
  cards_total_referee: {
    journal: ['cards_total'],
    family: 'cards',
    note: 'La bitácora no separa los partidos con árbitro conocido: es el mismo acierto que en Tarjetas totales.',
  },
  first_half_result: { journal: ['first_half_result'], family: 'first_half' },
  first_half_goals: { journal: ['first_half_goals'], family: 'first_half' },
};

export interface LiveMarketAccuracy {
  predictions: number;
  hits: number;
  accuracy: number | null;
  low: boolean;
}

/** Acierto en la bitácora real de un mercado nuevo en una liga (todas sus líneas juntas). */
export function liveMarketAccuracy(
  items: readonly MarketSummaryItem[],
  marketId: string,
  leagueId: number,
  minCases: number,
): LiveMarketAccuracy {
  const markets = NEW_MARKET_LINKS[marketId]?.journal ?? [marketId];
  const rows = items.filter((i) => i.league.id === leagueId && markets.includes(i.market));
  const predictions = rows.reduce((a, r) => a + r.predictions, 0);
  const hits = rows.reduce((a, r) => a + r.favoriteHits, 0);
  return { predictions, hits, accuracy: predictions ? hits / predictions : null, low: predictions < minCases };
}
