import { FixtureState, FixtureStatus, MarketSource, MatchMinute, MatchScore, OutcomeKey } from '../models';
import { agoText } from './date';

/** Estados en los que el partido no se jugará (o no como estaba previsto): sin barras de probabilidad. */
const OFF_STATES: ReadonlySet<FixtureState> = new Set(['postponed', 'suspended', 'cancelled', 'awarded']);

/** true si el partido está aplazado, suspendido, cancelado o adjudicado. */
export function isOffState(state: FixtureState): boolean {
  return OFF_STATES.has(state);
}

/** Goles que deciden el resultado 1X2 (minuto 90); si no hay, el marcador total. */
export function decidingScore(score: Pick<MatchScore, 'home' | 'away' | 'fulltime'>): { home: number; away: number } {
  return score.fulltime ?? { home: score.home, away: score.away };
}

/** Resultado al minuto 90 a partir del marcador. */
export function outcomeOf(score: Pick<MatchScore, 'home' | 'away' | 'fulltime'>): OutcomeKey {
  const { home, away } = decidingScore(score);
  return home > away ? 'home' : home < away ? 'away' : 'draw';
}

/** "3–1". */
export function scoreText(goals: { home: number; away: number }): string {
  return `${goals.home}–${goals.away}`;
}

/** Marcador al 90 si difiere del total (partido con tiempo extra): "90 min: 1–1"; si no, null. */
export function regulationNote(score: Pick<MatchScore, 'home' | 'away' | 'fulltime'>): string | null {
  const ft = score.fulltime;
  if (!ft || (ft.home === score.home && ft.away === score.away)) return null;
  return `90 min: ${scoreText(ft)}`;
}

/**
 * Origen del mercado para mostrar:
 * temporada actual → "Pinnacle · capturado hace 6 h" o "Promedio de 13 casas · capturado hace 2 h";
 * temporadas pasadas → "Pinnacle al cierre".
 */
export function marketSourceText(source: MarketSource, now: number): string {
  if (source.kind === 'snapshot' && source.capturedAt) return `${source.label} · capturado ${agoText(source.capturedAt, now)}`;
  return source.label;
}

/**
 * Origen de las probabilidades de un partido que ya empezó:
 * saved: pronóstico guardado antes del inicio (cuenta en la bitácora).
 * computed: temporada actual sin pronóstico guardado; se calcularon después con datos previos.
 * historic: temporada pasada (hasPreMatchPrediction null); recálculo con datos previos.
 */
export type ForecastOriginKind = 'saved' | 'computed' | 'historic';

export interface ForecastOrigin {
  kind: ForecastOriginKind;
  /** Título sobre las barras. */
  title: string;
}

/** null si el partido no ha empezado (las barras son el pronóstico vigente). */
export function forecastOrigin(state: FixtureState, hasPreMatchPrediction: boolean | null): ForecastOrigin | null {
  if (state !== 'live' && state !== 'finished') return null;
  if (hasPreMatchPrediction === true) return { kind: 'saved', title: 'Probabilidades antes del partido' };
  return {
    kind: hasPreMatchPrediction === false ? 'computed' : 'historic',
    title: 'Probabilidades calculadas con datos previos',
  };
}

const STATE_TEXT: Record<Exclude<FixtureState, 'live'>, string> = {
  scheduled: 'Por jugar',
  finished: 'Final',
  postponed: 'Aplazado',
  suspended: 'Suspendido',
  cancelled: 'Cancelado',
  awarded: 'Adjudicado',
};

/**
 * Estado en texto simple: "Por jugar", "En juego · 67'", "Final", "Aplazado", "Suspendido"…
 * En juego usa el minuto del backend ("67'", "90+3'"); en el descanso o en penales, o si no
 * llega el minuto, conserva el detalle de su etiqueta.
 */
export function statusText(status: FixtureStatus, minute: MatchMinute | null = null): string {
  if (status.state !== 'live') return STATE_TEXT[status.state];
  if (minute && !PAUSE_CODES.has(status.code)) return `En juego · ${minuteText(minute)}`;
  const label = status.label.trim();
  if (!label || label === 'En juego') return 'En juego';
  return label.startsWith('En juego') ? label : `En juego · ${label}`;
}

/** Antes del inicio programado en que la cartelera empieza a actualizarse sola. */
export const LIVE_LEAD_MS = 60 * 60 * 1000;
/** Margen tras el inicio programado para un partido que sigue "por jugar" (retraso del inicio o del estado). */
const LIVE_LATE_MS = 3 * 60 * 60 * 1000;

/** true si el partido está en juego o empieza (o debió empezar) cerca de `now`. */
export function needsLiveUpdates(
  event: { status: Pick<FixtureStatus, 'state'>; startTime: string },
  now: number,
): boolean {
  if (event.status.state === 'live') return true;
  if (event.status.state !== 'scheduled') return false;
  const start = Date.parse(event.startTime);
  return start - now <= LIVE_LEAD_MS && now - start <= LIVE_LATE_MS;
}

/** Códigos en vivo sin reloj corriendo: descanso, pausa antes de la prórroga y penales. */
const PAUSE_CODES: ReadonlySet<string> = new Set(['HT', 'BT', 'P', 'INT']);

/** "67'" o "90+3'". */
export function minuteText(minute: MatchMinute): string {
  return minute.extra ? `${minute.elapsed}+${minute.extra}'` : `${minute.elapsed}'`;
}

/** "Ganó Brentford" o "Empate". */
export function resultSentence(outcome: OutcomeKey, home: string, away: string): string {
  return outcome === 'draw' ? 'Empate' : `Ganó ${outcome === 'home' ? home : away}`;
}
