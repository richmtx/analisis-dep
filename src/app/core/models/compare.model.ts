/**
 * Página "Comparativa": GET /api/compare/teams y GET /api/compare.
 * Compara fuerza y estadísticas de dos equipos de la misma liga; no es un pronóstico.
 */

/** last=5|10|season en GET /api/compare. */
export type CompareLast = '5' | '10' | 'season';

/** Total, como local o como visitante. */
export type CompareSplit = 'total' | 'home' | 'away';

export interface CompareTeamRef {
  /** Id de API-Football (el que reciben teamA y teamB). */
  apiFootballId: number;
  /** teams.id del backend (el mismo que Competitor.id de la cartelera). */
  id: number;
  name: string;
  logo: string | null;
}

/** GET /api/compare/teams?league= */
export interface CompareTeamsResponse {
  league: { id: number; name: string };
  season: { year: number; label: string };
  standingsGroup: string | null;
  standingsFetchedAt: string | null;
  /** Ordenados por nombre. */
  teams: (CompareTeamRef & { rank: number | null })[];
}

export type CompareMeasureKey =
  | 'goalsFor'
  | 'goalsAgainst'
  | 'xgFor'
  | 'xgAgainst'
  | 'shots'
  | 'shotsOnTarget'
  | 'corners'
  | 'cards'
  | 'fouls'
  | 'possession';

export interface MeasureAverage {
  /** null = sin dato. */
  average: number | null;
  /** Partidos que entraron en este promedio. */
  matches: number;
  /** Promedio por equipo y partido de toda la liga (sin el filtro last). */
  leagueAverage: number | null;
}

export interface StatsSplit {
  matches: number;
  withStats: number;
  withoutStats: number;
  measures: Record<CompareMeasureKey, MeasureAverage>;
}

export type CompareTeamStats = Record<CompareSplit, StatsSplit>;

export interface ExpectedGoalsVsAverage {
  home: { for: number; against: number };
  away: { for: number; against: number };
}

export type RatingRankKey =
  | 'elo'
  | 'attack'
  | 'defense'
  | 'xg_for_home'
  | 'xg_against_home'
  | 'xg_for_away'
  | 'xg_against_away';

/** Equipo en /ratings del servicio de modelos. */
export interface TeamRating {
  team_id: number;
  name: string;
  elo: number;
  attack: number;
  /** Más bajo es mejor. */
  defense: number;
  expected_goals: ExpectedGoalsVsAverage;
  /** 1 = mejor. */
  ranks: Partial<Record<RatingRankKey, number>>;
  matches?: { history: number; season: number };
  flags?: { newly_promoted?: boolean; few_matches?: boolean; insufficient_history?: boolean };
}

/** Punto semanal de /ratings/history. */
export interface RatingHistoryPoint {
  date: string;
  last_match_date?: string | null;
  season_matches?: number;
  elo: number;
  attack: number;
  defense: number;
  expected_goals: ExpectedGoalsVsAverage;
  ranks?: Partial<Record<RatingRankKey, number>>;
}

export interface CompareFormEntry {
  fixtureId: string;
  /** ISO 8601 en UTC. */
  date: string;
  competition: { id: number; name: string };
  opponent: CompareTeamRef;
  venue: 'home' | 'away';
  score: { home: number; away: number };
  penalties: { home: number; away: number } | null;
  result: 'G' | 'E' | 'P';
  resultText: string;
}

export interface CompareStanding {
  group: string;
  fetchedAt: string;
  rank: number;
  points: number;
  played: number;
  win: number;
  draw: number;
  lose: number;
  goalsFor: number;
  goalsAgainst: number;
  goalsDiff: number;
  form: string | null;
  description: string | null;
}

export interface CompareTeamView {
  team: CompareTeamRef;
  /** null si el servicio de modelos no respondió (motivo en modelStatus). */
  model: {
    rating: TeamRating | null;
    history: RatingHistoryPoint[] | null;
  } | null;
  stats: CompareTeamStats;
  form: {
    /** Últimos 5 en la liga, del más reciente al más antiguo. */
    league: CompareFormEntry[];
    allCompetitions: CompareFormEntry[] | null;
    allCompetitionsReason: string | null;
  };
  standing: CompareStanding | null;
  standingReason: string | null;
}

export interface ModelDefinition {
  title: string;
  text: string;
}

export interface ModelLeagueInfo {
  league: {
    home_advantage?: {
      single_for_league?: boolean;
      dixon_coles_multiplier?: number;
      elo_points?: number;
      note?: string;
    };
    averages?: { elo?: number; attack?: number; defense?: number };
    thresholds?: { few_matches?: number; min_team_matches?: number };
    cutoff_date?: string;
    [key: string]: unknown;
  };
  nTeams: number | null;
  history: { frequency?: string; point_rule?: string; n_points?: number; [key: string]: unknown } | null;
  definitions: Partial<Record<string, ModelDefinition>>;
}

export type Better = 'teamA' | 'teamB' | 'equal' | null;

export interface CompareH2HMatch {
  fixtureId: string;
  date: string;
  competition: { id: number; name: string };
  home: { id: number; name: string };
  away: { id: number; name: string };
  score: { home: number; away: number };
  penalties: { home: number; away: number } | null;
  winner: 'teamA' | 'teamB' | null;
}

/** GET /api/compare?league=&teamA=&teamB=&last= */
export interface CompareResponse {
  league: { id: number; name: string };
  season: { year: number; label: string };
  filters: { last: CompareLast };
  generatedAt: string;
  teamA: CompareTeamView;
  teamB: CompareTeamView;
  modelLeague: ModelLeagueInfo | null;
  modelStatus: {
    available: boolean;
    date: string;
    reason: string | null;
    historyReason: string | null;
  };
  headToHead: {
    matches: CompareH2HMatch[];
    summary: {
      matches: number;
      teamAWins: number;
      teamBWins: number;
      draws: number;
      goals: { teamA: number; teamB: number };
    };
    fetchedAt: string | null;
  };
  measures: { key: CompareMeasureKey; label: string; direction: 'higher' | 'lower' | 'neutral' }[];
  comparison: Record<CompareSplit, Record<CompareMeasureKey, Better>>;
  definitions: Record<string, string>;
}
