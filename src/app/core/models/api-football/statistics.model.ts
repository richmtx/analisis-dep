import { ApiFootballEnvelope, ApiTeamRef } from './common.model';

/** GET /fixtures/statistics?fixture=ID (docs/api-samples/statistics-1375861.json). */
export type ApiFixtureStatisticsResponse = ApiFootballEnvelope<
  { fixture: string; team?: string; type?: string },
  ApiTeamStatistics
>;

export interface ApiTeamStatistics {
  team: ApiTeamRef;
  statistics: ApiStatistic[];
}

export type ApiStatisticType =
  | 'Shots on Goal'
  | 'Shots off Goal'
  | 'Total Shots'
  | 'Blocked Shots'
  | 'Shots insidebox'
  | 'Shots outsidebox'
  | 'Fouls'
  | 'Corner Kicks'
  | 'Offsides'
  | 'Ball Possession'
  | 'Yellow Cards'
  | 'Red Cards'
  | 'Goalkeeper Saves'
  | 'Total passes'
  | 'Passes accurate'
  | 'Passes %'
  | 'expected_goals'
  | 'goals_prevented';

/**
 * Valor de una estadística: número (15), porcentaje como texto ("37%"),
 * decimal como texto ("1.42" en expected_goals) o null cuando es 0 o no hay dato.
 * En la muestra de Liga MX, expected_goals y goals_prevented vienen null.
 */
export interface ApiStatistic {
  type: ApiStatisticType;
  value: number | string | null;
}
