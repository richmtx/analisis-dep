import { GoalsPair } from './sport-event.model';

/** G = ganó, E = empató, P = perdió, desde el punto de vista del equipo. */
export type FormCode = 'G' | 'E' | 'P';

/** Equipo en el historial (id = teams.id del backend, el mismo que Competitor.id). */
export interface TeamRef {
  id: number;
  name: string;
}

/** Partido de la forma en todas las competiciones (GET /api/fixtures/:id/analysis). */
export interface AllCompetitionsFormEntry {
  fixtureId: string;
  /** ISO 8601 en UTC. */
  date: string;
  competition: { id: number; name: string };
  opponent: TeamRef;
  /** home = el equipo jugó de local. */
  venue: 'home' | 'away';
  /** Goles del partido, local–visitante (incluye tiempo extra). */
  score: GoalsPair;
  /** Tanda de penales, si la hubo. */
  penalties: GoalsPair | null;
  /** Con los goles del partido; un partido definido en penales cuenta como empate. */
  result: FormCode;
}

export interface HeadToHeadMatch {
  fixtureId: string;
  date: string;
  competition: { id: number; name: string };
  home: TeamRef;
  away: TeamRef;
  score: GoalsPair;
  penalties: GoalsPair | null;
  /** teams.id del ganador por goles; null si empataron (aunque haya habido penales). */
  winnerTeamId: number | null;
}

export interface HeadToHead {
  /** Últimos 5 enfrentamientos, del más reciente al más antiguo. */
  matches: HeadToHeadMatch[];
  /** homeTeamWins / awayTeamWins: local y visitante del partido analizado. */
  summary: { matches: number; homeTeamWins: number; awayTeamWins: number; draws: number };
}

/** Promedio de los últimos 5 partidos de liga con estadísticas; null = sin dato. */
export interface StatsAverage {
  /** Partidos que entraron en el promedio. */
  matches: number;
  shots: number | null;
  shotsOnGoal: number | null;
  /** 0 a 100. */
  possession: number | null;
  corners: number | null;
}
