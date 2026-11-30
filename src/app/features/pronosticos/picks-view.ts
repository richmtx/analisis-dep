import { OutcomeKey, PickFixture, PickMarket } from '../../core/models';
import { disagreementText, largestEdge } from '../../core/utils/edge';
import { decidingScore, scoreText } from '../../core/utils/match-status';
import {
  familyOf,
  historyView,
  HistoryView,
  MarketOutcomeTone,
  marketName,
  marketStatus,
  pct,
  sideName,
} from '../../core/utils/markets';
import { OutcomeTriple } from '../../shared/components/outcome-bar/outcome-bar.component';

/** Probabilidad mínima para "Lo más probable del día". */
export const TOP_MIN_PROBABILITY = 0.6;
export const TOP_MAX = 10;
export const TOP_MAX_PER_FIXTURE = 2;

/** Un pronóstico de "Lo más probable del día". */
export interface TopPick {
  key: string;
  fixture: PickFixture;
  probability: number;
  pct: string;
  /** "Goles totales", "Córners · Cruz Azul". */
  market: string;
  /** "Menos de 3.5", "Cruz Azul". */
  side: string;
  history: HistoryView | null;
  /** Solo si el partido ya empezó. */
  status: { text: string; tone: MarketOutcomeTone } | null;
}

/** Mercados que casi siempre se cumplen y no aportan en la lista de lo más probable. */
function excludedFromTop(m: PickMarket): boolean {
  return m.market === 'double_chance' || (m.market === 'goals_total' && m.line === '0.5');
}

/**
 * Hasta 10 pronósticos con probabilidad de 60 % o más, máximo 2 por partido, ordenados por
 * probabilidad. Cuenta el lado más probable de cada mercado (y del 1X2).
 */
export function topPicks(fixtures: readonly PickFixture[], family: string | null): TopPick[] {
  const all: TopPick[] = [];
  for (const f of fixtures) {
    const started = f.status.state !== 'scheduled';
    const own: TopPick[] = [];
    const mr = f.matchResult;
    if (mr && (!family || family === 'match_result')) {
      const p = mr.model[mr.favoriteSide];
      if (p >= TOP_MIN_PROBABILITY) {
        own.push({
          key: `${f.fixtureId}|match_result`,
          fixture: f,
          probability: p,
          pct: pct(p),
          market: 'Resultado (1X2)',
          side: outcomeName(mr.favoriteSide, f.home.name, f.away.name),
          history: historyView(mr.history),
          status:
            started && mr.favoriteHit != null
              ? { text: mr.favoriteHit ? 'Se cumplió' : 'No se cumplió', tone: mr.favoriteHit ? 'hit' : 'miss' }
              : null,
        });
      }
    }
    for (const m of f.markets) {
      if (excludedFromTop(m) || (family && familyOf(m.market) !== family)) continue;
      const fav = m.sides.find((s) => s.isFavorite);
      if (!fav || fav.probability < TOP_MIN_PROBABILITY) continue;
      own.push({
        key: `${f.fixtureId}|${m.market}|${m.line}`,
        fixture: f,
        probability: fav.probability,
        pct: pct(fav.probability),
        market: marketName(m.market, f.home.name, f.away.name),
        side: sideName(fav.side, fav.label, m.line, f.home.name, f.away.name),
        history: historyView(m.history),
        status: started ? marketStatus(m) : null,
      });
    }
    all.push(...own.sort((a, b) => b.probability - a.probability).slice(0, TOP_MAX_PER_FIXTURE));
  }
  return all.sort((a, b) => b.probability - a.probability).slice(0, TOP_MAX);
}

/** ¿El partido tiene algo de la familia elegida? */
export function matchesFamily(f: PickFixture, family: string | null): boolean {
  if (!family) return true;
  if (family === 'match_result') return f.matchResult != null;
  return f.markets.some((m) => familyOf(m.market) === family);
}

export interface FixtureView {
  id: string;
  fixture: PickFixture;
  /** "2–1" (al minuto 90 si hubo tiempo extra); null si no ha empezado. */
  score: string | null;
  scoreSr: string | null;
  started: boolean;
  model: OutcomeTriple | null;
  market: OutcomeTriple | null;
  marketLabel: string | null;
  result: OutcomeKey | null;
  favorite: { name: string; pct: string } | null;
  favoriteStatus: string | null;
  disagreement: string | null;
  disagreementNote: string | null;
  history: HistoryView | null;
  /** Mercados de la familia elegida (sin el 1X2, que va en la barra). */
  markets: PickMarket[];
  /** Ligas y parámetros para /partido/:id. */
  link: { liga: number; fecha: string };
}

export function fixtureView(f: PickFixture, family: string | null, date: string): FixtureView {
  const mr = f.matchResult;
  const started = f.status.state !== 'scheduled' && f.score != null;
  const goals = started && f.score ? decidingScore(f.score) : null;
  const actual = mr?.actual;
  const result: OutcomeKey | null = actual === 'home' || actual === 'draw' || actual === 'away' ? actual : null;
  let disagreement: string | null = null;
  if (mr?.bettingMarket) {
    const edge = largestEdge(
      (['home', 'draw', 'away'] as const).map((o) => ({ outcome: o, model: mr.model[o], market: mr.bettingMarket![o] })),
    );
    if (edge) {
      const text = disagreementText(edge, f);
      disagreement = edge.similar ? text : `Desacuerdo con el mercado: ${lowerFirst(text)}`;
    }
  }
  return {
    id: f.fixtureId,
    fixture: f,
    score: goals ? scoreText(goals) : null,
    scoreSr: goals ? `${f.home.name} ${goals.home}, ${f.away.name} ${goals.away}` : null,
    started,
    model: mr ? { ...mr.model } : null,
    market: mr?.bettingMarket
      ? { home: mr.bettingMarket.home, draw: mr.bettingMarket.draw, away: mr.bettingMarket.away }
      : null,
    marketLabel: mr?.bettingMarket?.source.label ?? null,
    result,
    favorite: mr
      ? { name: outcomeName(mr.favoriteSide, f.home.name, f.away.name), pct: pct(mr.model[mr.favoriteSide]) }
      : null,
    favoriteStatus: mr && mr.favoriteHit != null ? (mr.favoriteHit ? 'Se cumplió' : 'No se cumplió') : null,
    disagreement,
    disagreementNote: mr?.disagreementNote ?? null,
    history: mr ? historyView(mr.history) : null,
    markets: family === 'match_result' ? [] : f.markets.filter((m) => !family || familyOf(m.market) === family),
    link: { liga: f.league.id, fecha: date },
  };
}

/** "Gana Cruz Azul" o "Empate". */
function outcomeName(side: OutcomeKey, home: string, away: string): string {
  return side === 'draw' ? 'Empate' : `Gana ${side === 'home' ? home : away}`;
}

function lowerFirst(text: string): string {
  return text.charAt(0).toLowerCase() + text.slice(1);
}
