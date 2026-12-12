import { HttpErrorResponse } from '@angular/common/http';
import {
  FixedResultBody,
  HypotheticalResponse,
  MarketView,
  ModelCountMarketView,
  ScenarioFixture,
  ScenarioValidation,
  ScenarioZone,
} from '../../core/models';

/**
 * Funciones puras de la página Escenarios: formatos, resultados fijados en la URL,
 * resumen de la validación y mercados del partido hipotético.
 */

/** Ligas con escenarios, en el orden del catálogo. Las demás se ven deshabilitadas. */
export const SCENARIO_LEAGUES: readonly number[] = [39, 140, 135, 78, 61];
export const DEFAULT_SCENARIO_LEAGUE = 39;
/** Texto de las ligas visibles sin escenarios todavía. */
export const DISABLED_LEAGUES: Readonly<Record<number, string>> = { 262: 'Disponible en el Clausura 2027' };
/** Igual que MAX_FIXED_RESULTS del backend. */
export const MAX_FIXED = 10;
export const MAX_GOALS = 20;

export type ScenarioTab = 'temporada' | 'partido';
export type Outcome = 'home' | 'draw' | 'away';

// ------------------------------------------------------------------- formatos

/**
 * Probabilidad de zona o de lugar: "—" si es cero, "<0.1 %" si es muy chica, ">99.9 %" si
 * es casi segura y "100 %" si pasó en todas las simulaciones.
 */
export function probText(p: number | null | undefined): string {
  if (p == null || !Number.isFinite(p) || p <= 0) return '—';
  if (p >= 1) return '100 %';
  if (p < 0.001) return '<0.1 %';
  if (p > 0.999) return '>99.9 %';
  return `${(p * 100).toFixed(1)} %`;
}

/** Diferencia en puntos porcentuales con signo tipográfico: "+8.8 pp", "−3.1 pp". */
export interface DeltaView {
  text: string;
  dir: 'up' | 'down';
  /** Para lectores de pantalla: "sube 8.8 puntos porcentuales". */
  sr: string;
}

/** null si la diferencia se redondea a cero. */
export function deltaPp(pp: number | null | undefined): DeltaView | null {
  if (pp == null || !Number.isFinite(pp)) return null;
  const r = Math.round(pp * 10) / 10;
  if (r === 0) return null;
  const abs = Math.abs(r).toFixed(1);
  return r > 0
    ? { text: `+${abs} pp`, dir: 'up', sr: `sube ${abs} puntos porcentuales` }
    : { text: `−${abs} pp`, dir: 'down', sr: `baja ${abs} puntos porcentuales` };
}

/** Diferencia de puntos esperados: "+2.1", "−0.4"; null si se redondea a cero. */
export function deltaPoints(d: number | null | undefined): DeltaView | null {
  if (d == null || !Number.isFinite(d)) return null;
  const r = Math.round(d * 10) / 10;
  if (r === 0) return null;
  const abs = Math.abs(r).toFixed(1);
  return r > 0
    ? { text: `+${abs}`, dir: 'up', sr: `${abs} puntos más` }
    : { text: `−${abs}`, dir: 'down', sr: `${abs} puntos menos` };
}

const NUM = new Intl.NumberFormat('es-MX');
export const intText = (n: number | null | undefined) => (n == null ? '—' : NUM.format(n));

const DAY = new Intl.DateTimeFormat('es-MX', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'America/Mexico_City' });
/** "2026-12-13" → "dom 13 dic" (mediodía en México, para no cambiar de día). */
export function dayLabel(day: string): string {
  return DAY.format(new Date(`${day}T12:00:00-06:00`)).replace(/\./g, '').replace(',', '').replace(/ de /g, ' ');
}

// ------------------------------------------------------------------- resultados fijados

/** Un resultado fijado en la página: resultado (L/E/V) o marcador exacto. */
export type FixedPick =
  | { fixtureId: number; kind: 'result'; result: Outcome }
  | { fixtureId: number; kind: 'score'; home: number; away: number };

const CODE: Record<Outcome, string> = { home: 'L', draw: 'E', away: 'V' };
const FROM_CODE: Record<string, Outcome> = { L: 'home', E: 'draw', V: 'away' };

/** "7477:0-2,7480:L" → resultados fijados (ignora lo mal escrito y los repetidos; máximo 10). */
export function parseFixed(raw: string | null | undefined): FixedPick[] {
  if (!raw) return [];
  const out: FixedPick[] = [];
  const seen = new Set<number>();
  for (const part of raw.split(',')) {
    const m = /^\s*(\d+):(?:([LEV])|(\d{1,2})-(\d{1,2}))\s*$/i.exec(part);
    if (!m) continue;
    const id = Number(m[1]);
    if (!id || seen.has(id)) continue;
    if (m[2]) {
      out.push({ fixtureId: id, kind: 'result', result: FROM_CODE[m[2].toUpperCase()] });
    } else {
      const home = Number(m[3]);
      const away = Number(m[4]);
      if (home > MAX_GOALS || away > MAX_GOALS) continue;
      out.push({ fixtureId: id, kind: 'score', home, away });
    }
    seen.add(id);
    if (out.length === MAX_FIXED) break;
  }
  return out;
}

/** Resultados fijados → valor de ?fijos= (null si no hay ninguno). */
export function serializeFixed(list: readonly FixedPick[]): string | null {
  if (!list.length) return null;
  return list.map((p) => `${p.fixtureId}:${p.kind === 'result' ? CODE[p.result] : `${p.home}-${p.away}`}`).join(',');
}

/** Llave estable del escenario (no depende del orden). */
export function fixedKey(list: readonly FixedPick[]): string {
  return serializeFixed([...list].sort((a, b) => a.fixtureId - b.fixtureId)) ?? '';
}

export function toBody(list: readonly FixedPick[]): FixedResultBody[] {
  return list.map((p) =>
    p.kind === 'result' ? { fixtureId: p.fixtureId, result: p.result } : { fixtureId: p.fixtureId, homeGoals: p.home, awayGoals: p.away },
  );
}

/** Resultado de un marcador. */
export function outcomeOf(p: FixedPick): Outcome {
  if (p.kind === 'result') return p.result;
  return p.home > p.away ? 'home' : p.home < p.away ? 'away' : 'draw';
}

/** Texto de un chip: "Mainz 05 3–0 SC Freiburg" o "Hoffenheim – Bayern: gana Bayern". */
export function pickText(p: FixedPick, f: Pick<ScenarioFixture, 'home' | 'away'> | null): string {
  const home = f?.home.name ?? 'Local';
  const away = f?.away.name ?? 'Visitante';
  if (!f) {
    const what = p.kind === 'score' ? `${p.home}–${p.away}` : { home: 'gana el local', draw: 'empate', away: 'gana el visitante' }[p.result];
    return `Partido ${p.fixtureId}: ${what}`;
  }
  if (p.kind === 'score') return `${home} ${p.home}–${p.away} ${away}`;
  const what = p.result === 'draw' ? 'empate' : `gana ${p.result === 'home' ? home : away}`;
  return `${home} – ${away}: ${what}`;
}

// ------------------------------------------------------------------- zonas

/**
 * Bandas de zonas para el mapa de calor: a cada lugar le toca la zona más amplia que lo
 * contiene (el 1.º queda en Champions, no en "Campeón"); los lugares seguidos con la misma
 * zona forman una banda. Los lugares sin zona quedan como huecos (key null).
 */
export interface ZoneBand {
  key: string | null;
  label: string;
  from: number;
  to: number;
}

export function zoneBands(zones: readonly ScenarioZone[], nTeams: number): ZoneBand[] {
  const owner: (ScenarioZone | null)[] = [];
  for (let pos = 1; pos <= nTeams; pos++) {
    let best: ScenarioZone | null = null;
    for (const z of zones) {
      if (z.positions.includes(pos) && (!best || z.positions.length > best.positions.length)) best = z;
    }
    owner.push(best);
  }
  const bands: ZoneBand[] = [];
  owner.forEach((z, i) => {
    const pos = i + 1;
    const last = bands.at(-1);
    if (last && last.key === (z?.key ?? null)) last.to = pos;
    else bands.push({ key: z?.key ?? null, label: z?.label ?? '', from: pos, to: pos });
  });
  return bands;
}

/** "1.º al 4.º", "5.º", "17.º y 18.º". */
export function positionsText(positions: readonly number[]): string {
  const p = [...positions].sort((a, b) => a - b);
  if (!p.length) return '—';
  if (p.length === 1) return `${p[0]}.º`;
  const consecutive = p.every((x, i) => i === 0 || x === p[i - 1] + 1);
  if (p.length === 2) return `${p[0]}.º y ${p[1]}.º`;
  if (consecutive) return `${p[0]}.º al ${p.at(-1)}.º`;
  return p.map((x) => `${x}.º`).join(', ');
}

// ------------------------------------------------------------------- validación

export interface ValidationSummary {
  headline: string;
  tested: string;
  items: { key: string; label: string; verdict: string; calibration: string | null }[];
  reference: string | null;
}

/** Resumen en lenguaje claro de validation (backtest de 3 temporadas). */
export function validationSummary(v: ScenarioValidation | null | undefined): ValidationSummary | null {
  if (!v?.available) return null;
  const events = Object.entries(v.events ?? {});
  const items = events.map(([key, e]) => {
    const d = e.logloss.difference;
    const verdict = !d
      ? e.logloss.simulator < e.logloss.reference
        ? 'mejor que la proyección simple'
        : 'no mejor que la proyección simple'
      : d.high < 0
        ? 'mejor que la proyección simple, con diferencia clara'
        : d.mean < 0
          ? 'algo mejor que la proyección simple, sin diferencia clara'
          : 'no mejor que la proyección simple';
    const calibration = e.confidence ? e.confidence.replace(/\s*\(.*\)\s*$/, '') : null;
    return { key, label: e.label, verdict, calibration };
  });
  const clear = events.filter(([, e]) => (e.logloss.difference?.high ?? 0) < 0).map(([, e]) => e.label.toLowerCase());
  const calibrated = events.length > 0 && events.every(([, e]) => (e.confidence ?? '').startsWith('bien calibrado'));
  const seasons = v.seasons ?? [];
  const n = seasons.length;
  const parts: string[] = [];
  parts.push(v.beats_reference ? 'Le gana a una proyección simple' : 'No le gana con claridad a una proyección simple');
  const emphasis = v.beats_reference && clear.length ? `, sobre todo en ${joinEs(clear)}` : '';
  const headline = `${parts[0]}${emphasis}${calibrated ? `${emphasis ? ',' : ''} y está bien calibrado` : ''}.`;
  const rawCuts = (v.cuts ?? []).map((c) => c.replace(/^después de la /, ''));
  const rounds = rawCuts.map((c) => /^jornada (\d+)$/.exec(c)?.[1]);
  const cuts = rounds.length > 1 && rounds.every(Boolean) ? [`las jornadas ${joinEs(rounds as string[])}`] : rawCuts;
  const tested =
    `Probado en ${n} ${n === 1 ? 'temporada' : 'temporadas'}${n ? ` (${joinEs(seasons)})` : ''}` +
    (cuts.length ? `, simulando el final desde ${joinEs(cuts)}` : '') +
    '.';
  return { headline, tested, items, reference: v.reference ?? null };
}

function joinEs(list: readonly string[]): string {
  if (list.length <= 1) return list.join('');
  return `${list.slice(0, -1).join(', ')} y ${list.at(-1)}`;
}

// ------------------------------------------------------------------- errores

export interface ApiProblem {
  status: number;
  title: string;
  text: string;
}

/**
 * 400 y 409: el mensaje del backend tal cual. 503: el servicio de modelos no responde.
 * Sin conexión, 404 y otros: texto genérico.
 */
export function apiProblem(err: unknown, what: string): ApiProblem {
  const status = err instanceof HttpErrorResponse ? err.status : -1;
  const raw = err instanceof HttpErrorResponse ? (err.error as { message?: unknown } | null)?.message : null;
  const msg = Array.isArray(raw) ? raw.join(' ') : typeof raw === 'string' ? raw : null;
  if ((status === 400 || status === 409 || status === 404) && msg) {
    return { status, title: status === 409 ? 'Liga sin escenarios por ahora' : `No se pudo calcular ${what}`, text: msg };
  }
  if (status === 503) {
    return {
      status,
      title: 'El servicio de modelos no está disponible',
      text: 'No se pudieron calcular las probabilidades en este momento. El resto de la página sigue disponible; intenta de nuevo en unos minutos.',
    };
  }
  if (status === 0) {
    return { status, title: `No se pudo cargar ${what}`, text: 'No hay conexión con el servidor de datos. Revisa que el backend esté en marcha.' };
  }
  return { status, title: `No se pudo cargar ${what}`, text: 'Ocurrió un error inesperado. Intenta de nuevo.' };
}

// ------------------------------------------------------------------- partido hipotético

/** Orden del catálogo del backend (market-catalog.ts). */
const MARKET_ORDER = [
  'goals_total',
  'btts',
  'double_chance',
  'clean_sheet_home',
  'clean_sheet_away',
  'corners_total',
  'corners_home',
  'corners_away',
  'shots_on_target_total',
  'shots_on_target_home',
  'shots_on_target_away',
  'cards_total',
  'first_half_result',
  'first_half_goals',
];

type Draft = { market: string; line: string; side: string; probability: number; expected: number | null; modelVersion: string };

/**
 * Mercados del partido hipotético con la forma de /api/picks, para la lista de mercados
 * de Pronósticos. Igual que extractMarketRows del backend: los de Dixon-Coles y los de
 * extra_markets (que el servicio ya filtra a los aprobados de la liga). Sin el 1X2 (va en
 * la barra) ni el marcador exacto (va en "Marcadores más probables").
 */
export function hypotheticalMarkets(h: HypotheticalResponse): MarketView[] {
  const dc = h.dixon_coles;
  const v = h.league.model_version;
  const rows: Draft[] = [];
  const xg = dc.expected_goals ? dc.expected_goals.home + dc.expected_goals.away : null;
  const lineRows = (market: string, lines: Record<string, number> | undefined, expected: number | null, version: string) => {
    for (const [key, probability] of Object.entries(lines ?? {})) {
      const m = /^(over|under)_(\d+)_(\d+)$/.exec(key);
      if (m && Number.isFinite(probability)) rows.push({ market, line: `${m[2]}.${m[3]}`, side: m[1], probability, expected, modelVersion: version });
    }
  };
  const simple = (market: string, sides: Record<string, number | undefined>, version: string) => {
    for (const [side, probability] of Object.entries(sides)) {
      if (probability != null && Number.isFinite(probability)) rows.push({ market, line: '', side, probability, expected: null, modelVersion: version });
    }
  };
  const count = (market: string, m: ModelCountMarketView | undefined) => {
    if (m) lineRows(market, m.lines, Number.isFinite(m.expected) ? m.expected : null, m.model_version);
  };

  if (dc.totals) lineRows('goals_total', dc.totals, xg, v);
  else if (dc.over_2_5 != null) simple('goals_total', { over: dc.over_2_5, under: 1 - dc.over_2_5 }, v);
  if (dc.btts != null) simple('btts', { yes: dc.btts, no: 1 - dc.btts }, v);
  if (dc.double_chance) simple('double_chance', { ...dc.double_chance }, v);
  if (dc.clean_sheet) {
    simple('clean_sheet_home', { yes: dc.clean_sheet.home, no: 1 - dc.clean_sheet.home }, v);
    simple('clean_sheet_away', { yes: dc.clean_sheet.away, no: 1 - dc.clean_sheet.away }, v);
  }
  const x = h.extra_markets;
  if (x) {
    count('corners_total', x.corners?.total);
    count('corners_home', x.corners?.home);
    count('corners_away', x.corners?.away);
    count('shots_on_target_total', x.shots_on_target?.total);
    count('shots_on_target_home', x.shots_on_target?.home);
    count('shots_on_target_away', x.shots_on_target?.away);
    count('cards_total', x.cards?.total);
    const ht = x.first_half?.result;
    if (ht) simple('first_half_result', { home: ht.home, draw: ht.draw, away: ht.away }, ht.model_version);
    count('first_half_goals', x.first_half?.goals);
  }

  const groups = new Map<string, Draft[]>();
  for (const r of rows) {
    const k = `${r.market}|${r.line}`;
    groups.set(k, [...(groups.get(k) ?? []), r]);
  }
  const out: MarketView[] = [];
  for (const list of groups.values()) {
    const best = list.reduce((a, b) => (b.probability > a.probability ? b : a));
    const f = list[0];
    out.push({
      market: f.market,
      label: f.market,
      line: f.line,
      modelVersion: f.modelVersion,
      capturedAt: '',
      earlierCaptures: 0,
      expected: f.expected,
      status: 'pending',
      pendingReason: null,
      pendingMessage: null,
      actual: null,
      favoriteSide: best.side,
      favoriteHit: null,
      sides: list.map((r) => ({
        side: r.side,
        label: r.side,
        probability: r.probability,
        isFavorite: r === best,
        hit: null,
        logLoss: null,
        brier: null,
      })),
    });
  }
  const rank = (m: string) => {
    const i = MARKET_ORDER.indexOf(m);
    return i < 0 ? MARKET_ORDER.length : i;
  };
  return out.sort((a, b) => rank(a.market) - rank(b.market) || Number(a.line || 0) - Number(b.line || 0));
}
