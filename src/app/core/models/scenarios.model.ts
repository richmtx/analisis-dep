/**
 * Página "Escenarios" (GET/POST /api/scenarios/*). Probabilidades de 0 a 1; las diferencias
 * contra la base (delta_vs_base) vienen en puntos porcentuales.
 *
 * Ids: fixtureId (fijos) es el id interno de /api/scenarios/fixtures; team_id y los ids
 * de /hypothetical son de API-Football (los mismos que la comparativa).
 */

/** Equipo tal como lo enriquece el backend (team_id de API-Football, db_id interno). */
export interface ScenarioTeamLink {
  team_id: number;
  db_id: number | null;
  name: string | null;
  logo: string | null;
}

export interface ScenarioMeta {
  league: { id: number; name: string };
  /** Fecha de corte de los ratings (YYYY-MM-DD, hora de México). */
  cutoffDate: string | null;
  cutoffRule: string | null;
  simulations: number | null;
  /** ISO en UTC. */
  computedAt: string;
  fromCache: boolean;
  /** Resultados fijados (0 en la base). */
  fixedResults: number;
}

export interface ScenarioZone {
  key: string;
  label: string;
  /** Lugares de la tabla, desde 1. */
  positions: number[];
  /** Aclaración de la zona (en español, tal cual). */
  nota?: string;
}

export interface ScenarioTiebreakers {
  criteria: string[];
  criteria_text: string[];
  text: string;
  approximation?: string | null;
  final?: string | null;
}

export interface ScenarioTeamRow {
  team_id: number;
  db_id: number | null;
  name: string | null;
  logo: string | null;
  current: {
    position: number;
    points: number;
    played: number;
    win: number;
    draw: number;
    lose: number;
    goals_for: number;
    goals_against: number;
    goal_difference: number;
    points_adjustment: number;
  };
  remaining_matches: number;
  expected_points: { mean: number; p10: number; p90: number };
  expected_position: number;
  /** Probabilidad de terminar en cada lugar (índice 0 = 1.º). */
  positions: number[];
  title: number;
  /** Probabilidad por zona, con las llaves de zones.items. */
  zones: Record<string, number>;
  /** Solo en un escenario: diferencia contra la base en puntos porcentuales. */
  delta_vs_base?: {
    title_pp: number;
    zones_pp: Record<string, number>;
    expected_points: number;
    expected_position: number;
    positions_pp: number[];
  };
}

export interface ValidationEvent {
  label: string;
  n: number;
  events: number;
  brier: { simulator: number; reference: number };
  logloss: {
    simulator: number;
    reference: number;
    difference?: { mean: number; low: number; high: number };
  };
  calibration_slope?: { simulator: number; reference: number };
  /** "bien calibrado (ni demasiado confiado ni poco confiado)", etc. */
  confidence?: string;
}

export interface ScenarioValidation {
  available: boolean;
  generated?: string;
  seasons?: string[];
  cuts?: string[];
  simulations?: number;
  beats_reference?: boolean;
  verdict?: string;
  reference?: string;
  fixed_ratings_note?: string;
  events?: Record<string, ValidationEvent>;
  definitions?: Record<string, string>;
  reason?: string;
}

export interface ScenarioDefinition {
  title: string;
  text: string;
}

export interface ScenarioFixedResult {
  fixture_id: number;
  db_id: number | null;
  round: string;
  date: string;
  home_team: ScenarioTeamLink;
  away_team: ScenarioTeamLink;
  type: 'result' | 'score';
  result: 'home' | 'draw' | 'away';
  home_goals?: number | null;
  away_goals?: number | null;
}

/** GET y POST /api/scenarios/simulation (lo que usa la página). */
export interface SimulationResponse {
  meta: ScenarioMeta;
  league: {
    api_football_id: number;
    name: string;
    season: number;
    season_label: string;
    model_version: string;
    ratings_date: string;
    cutoff_rule: string;
    played_matches?: number;
    pending_matches?: number;
    n_teams: number;
  };
  method: {
    type: string;
    simulations: number;
    seed?: number;
    fixed_ratings?: boolean;
    text: string;
    tiebreakers?: ScenarioTiebreakers;
  };
  zones: { verify?: boolean; note?: string; items: ScenarioZone[] };
  table_check?: {
    matches?: boolean;
    mismatches?: unknown[];
    point_adjustments?: { team_id: number; name?: string; adjustment?: number }[];
    rule?: string;
  };
  teams: ScenarioTeamRow[];
  validation?: ScenarioValidation;
  definitions?: Record<string, ScenarioDefinition>;
  /** Solo en un escenario. */
  scenario?: {
    fixed_results: ScenarioFixedResult[];
    all_simulations_respect_fixed_results?: boolean;
    base?: string;
  };
}

export interface ScenarioTeamRef {
  /** Id interno. */
  id: number;
  /** Id de API-Football. */
  apiFootballId: number;
  name: string;
  logo: string | null;
}

export interface ScenarioFixture {
  /** Id interno: el que se manda en fixedResults[].fixtureId. */
  id: number;
  apiFootballId: number;
  round: string;
  roundLabel: string;
  kickoffAt: string;
  kickoffLocal: string;
  /** YYYY-MM-DD en hora de México. */
  date: string;
  /** HH:mm en hora de México. */
  time: string;
  status: { code: string; state: string; label: string };
  home: ScenarioTeamRef;
  away: ScenarioTeamRef;
  model: { home: number; draw: number; away: number; forecastAt: string; modelVersion: string } | null;
}

export interface ScenarioRound {
  round: string;
  label: string;
  fixtures: ScenarioFixture[];
}

/** GET /api/scenarios/fixtures */
export interface ScenarioFixturesResponse {
  league: { id: number; name: string };
  season: { year: number; label: string };
  timezone: string;
  total: number;
  withForecast: number;
  rounds: ScenarioRound[];
}

/** Un resultado fijado para POST /api/scenarios/simulation. */
export type FixedResultBody =
  | { fixtureId: number; result: 'home' | 'draw' | 'away' }
  | { fixtureId: number; homeGoals: number; awayGoals: number };

export type HypotheticalVenue = 'home' | 'neutral';

export interface ModelCountMarketView {
  model_version: string;
  expected: number;
  lines: Record<string, number>;
}

/** POST /api/scenarios/hypothetical */
export interface HypotheticalResponse {
  league: { api_football_id: number; name: string; season: number; model_version: string; ratings_date: string; cutoff_rule?: string };
  venue: HypotheticalVenue;
  venue_note?: string;
  home_team: ScenarioTeamLink;
  away_team: ScenarioTeamLink;
  history?: { cutoff_date: string; matches: number; last_match_date: string | null };
  elo?: { home: number; draw: number; away: number };
  dixon_coles: {
    home: number;
    draw: number;
    away: number;
    expected_goals?: { home: number; away: number };
    over_2_5?: number;
    btts?: number;
    top_scores?: { home: number; away: number; probability: number }[];
    totals?: Record<string, number>;
    double_chance?: Record<string, number>;
    clean_sheet?: { home: number; away: number };
  };
  neutral_method?: {
    dixon_coles?: string;
    elo?: string;
    extra_markets?: string;
    validated?: boolean;
    note?: string;
  };
  extra_markets?: {
    corners?: { total?: ModelCountMarketView; home?: ModelCountMarketView; away?: ModelCountMarketView };
    shots_on_target?: { total?: ModelCountMarketView; home?: ModelCountMarketView; away?: ModelCountMarketView };
    cards?: { total?: ModelCountMarketView };
    first_half?: {
      result?: { model_version: string; home: number; draw: number; away: number };
      goals?: ModelCountMarketView;
    };
  };
  extra_markets_omitted?: { market: string; reason: string }[];
  definitions?: Record<string, ScenarioDefinition>;
}
