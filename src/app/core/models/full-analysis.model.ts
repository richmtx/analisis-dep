import { EventAnalysis } from './event-analysis.model';
import { MarketSource, OutcomeProbability } from './outcome.model';

/** GET /api/fixtures/:id/full: todo lo de /analysis más los datos de la página del partido. */
export interface FullAnalysis extends EventAnalysis {
  /** Probabilidades del modelo y del mercado (las mismas que en la cartelera). */
  probabilities: OutcomeProbability[];
  dixonColesMarkets: DixonColesMarketsView;
  /** Tabla de la liga con los dos equipos marcados; null si no hay (ver standingsUnavailableReason). */
  standings: StandingsView | null;
  standingsUnavailableReason: string | null;
  teamStats: { home: TeamComparedStats; away: TeamComparedStats };
  /** Capturas de cuotas antes del inicio, de la más antigua a la más reciente. */
  marketHistory: MarketHistoryPoint[];
  /** null solo si el partido se aplazó o canceló. */
  match: MatchDetails | null;
}

// ---------- Mercados de Dixon-Coles ----------

export type MarketsUnavailableReason = 'pre_match_without_markets' | 'prediction_without_markets' | 'no_prediction';

export type DixonColesMarketsView =
  | {
      available: true;
      /** pre_match: pronóstico previo guardado; prediction: predicción calculada. */
      source: string;
      computedAt: string | null;
      /** true si se calcularon después del inicio del partido. */
      afterKickoff: boolean;
      modelVersion: string | null;
      markets: DixonColesMarkets;
    }
  | { available: false; reason: MarketsUnavailableReason | string; message: string };

export interface DixonColesMarkets {
  /** probabilities[golesLocal][golesVisitante], de 0 a maxGoals. */
  scoreMatrix: { maxGoals: number; probabilities: number[][]; other: number };
  /** Más / menos goles por línea (0.5 a 4.5). */
  totals: { line: number; over: number; under: number }[];
  teamTotals: { home: TeamGoalsDistribution; away: TeamGoalsDistribution };
  doubleChance: { homeOrDraw: number; homeOrAway: number; drawOrAway: number };
  /** home = el local no recibe gol. */
  cleanSheet: { home: number; away: number };
  margin: {
    home3Plus: number;
    home2: number;
    home1: number;
    draw: number;
    away1: number;
    away2: number;
    away3Plus: number;
  };
}

export interface TeamGoalsDistribution {
  '0': number;
  '1': number;
  '2': number;
  '3_plus': number;
}

// ---------- Tabla de posiciones ----------

export interface StandingsView {
  fetchedAt: string;
  group: string;
  rows: StandingRow[];
}

export interface StandingRow {
  rank: number;
  /** id = teams.id del backend (el mismo que Competitor.id). */
  team: { id: number; apiFootballId: number; name: string };
  points: number;
  played: number;
  win: number;
  draw: number;
  lose: number;
  goalsFor: number;
  goalsAgainst: number;
  goalsDiff: number;
  /** "WWLWD" (W/D/L), con el más reciente a la izquierda (como lo entrega API-Football). */
  form: string | null;
  description: string | null;
  /** Equipo del partido: local o visitante. */
  highlight: 'home' | 'away' | null;
}

// ---------- Estadísticas comparadas ----------

export interface StatAverage {
  /** null = sin dato. */
  average: number | null;
  /** Partidos que entraron en este promedio. */
  matches: number;
}

export interface ComparedStatsBlock {
  matches: number;
  goalsFor: StatAverage;
  goalsAgainst: StatAverage;
  shots: StatAverage;
  shotsOnGoal: StatAverage;
  possession: StatAverage;
  corners: StatAverage;
  fouls: StatAverage;
  yellowCards: StatAverage;
  redCards: StatAverage;
  expectedGoals: StatAverage;
}

export interface TeamComparedStats {
  last5: ComparedStatsBlock;
  season: ComparedStatsBlock;
}

// ---------- Historia del mercado ----------

export interface MarketHistoryPoint {
  capturedAt: string;
  source: MarketSource;
  probabilities: { home: number; draw: number; away: number };
  odds: { home: number; draw: number; away: number } | null;
}

// ---------- Lo que pasó en el partido ----------

export interface PlayerRef {
  apiFootballId: number;
  name: string;
}

export interface MatchTeamStatistics {
  shotsTotal: number | null;
  shotsOnGoal: number | null;
  shotsOffGoal: number | null;
  shotsBlocked: number | null;
  shotsInsideBox: number | null;
  shotsOutsideBox: number | null;
  possession: number | null;
  corners: number | null;
  fouls: number | null;
  offsides: number | null;
  yellowCards: number | null;
  redCards: number | null;
  saves: number | null;
  passesTotal: number | null;
  passesAccurate: number | null;
  passesPct: number | null;
  expectedGoals: number | null;
  goalsPrevented: number | null;
}

export interface LineupPlayer {
  player: PlayerRef;
  number: number | null;
  /** G, D, M o F. */
  position: string | null;
  grid: string | null;
}

export interface TeamLineup {
  formation: string | null;
  coach: { apiFootballId: number; name: string } | null;
  startXI: LineupPlayer[];
  substitutes: LineupPlayer[];
}

export interface MatchEvent {
  minute: number;
  extra: number | null;
  /** teams.id del backend. */
  teamId: number;
  /** goal, card, substitution, var… */
  kind: string;
  /** "Normal Goal", "Own Goal", "Penalty", "Yellow Card", "Substitution 1"… */
  detail: string | null;
  player: PlayerRef | null;
  assist: PlayerRef | null;
  playerIn: PlayerRef | null;
  playerOut: PlayerRef | null;
  comments: string | null;
}

/**
 * final: partido terminado con la descarga definitiva.
 * partial: en juego, o terminado mientras llega la descarga definitiva.
 * pre_match: no ha empezado; como mucho hay alineaciones.
 */
export type MatchDataStatus = 'final' | 'partial' | 'pre_match';

export interface MatchDetails {
  dataStatus: MatchDataStatus;
  /** ISO 8601 de la última actualización de estos datos; null si nunca se pidieron. */
  updatedAt: string | null;
  /** false si todavía no hay alineaciones de los dos equipos. */
  lineupsPublished: boolean;
  /** Texto del backend cuando no están publicadas; null si lo están. */
  lineupsMessage: string | null;
  /** Cuándo se hizo la descarga definitiva; null mientras no termine. */
  detailsFetchedAt: string | null;
  /** Cada equipo puede venir en null si aún no hay estadísticas. */
  statistics: { home: MatchTeamStatistics | null; away: MatchTeamStatistics | null };
  /** Cada equipo puede venir en null si aún no hay alineación. */
  lineups: { home: TeamLineup | null; away: TeamLineup | null };
  /** En orden del partido. */
  events: MatchEvent[];
}
