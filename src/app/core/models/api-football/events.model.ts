import { ApiFootballEnvelope, ApiTeamRef } from './common.model';

/** GET /fixtures/events?fixture=ID (docs/api-samples/events-1375861.json). */
export type ApiEventsResponse = ApiFootballEnvelope<
  { fixture: string; team?: string; player?: string; type?: string },
  ApiFixtureEvent
>;

export type ApiEventType = 'Goal' | 'Card' | 'subst' | 'Var';

/**
 * Detalle según el tipo. La muestra trae "Normal Goal", "Penalty", "Yellow Card"
 * y "Substitution N"; el resto son los documentados por la API.
 */
export type ApiEventDetail =
  | 'Normal Goal'
  | 'Own Goal'
  | 'Penalty'
  | 'Missed Penalty'
  | 'Yellow Card'
  | 'Red Card'
  | 'Second Yellow card'
  | `Substitution ${number}`
  | 'Goal cancelled'
  | 'Penalty confirmed'
  | (string & {});

export interface ApiFixtureEvent {
  time: {
    elapsed: number;
    /** Compensación: 90+3 llega como elapsed 90, extra 3. */
    extra: number | null;
  };
  team: ApiTeamRef;
  /** Protagonista. En cambios ("subst") es el jugador que SALE (verificado contra la alineación). */
  player: ApiEventPlayer;
  /** En goles, quien asiste (id null si no hubo asistencia). En cambios, el jugador que ENTRA. */
  assist: ApiEventPlayer;
  type: ApiEventType;
  detail: ApiEventDetail;
  /** Motivo de la tarjeta, por ejemplo "Foul" o "Time wasting". */
  comments: string | null;
}

export interface ApiEventPlayer {
  /** Identificar siempre por id. null cuando no aplica (por ejemplo, gol sin asistencia). */
  id: number | null;
  name: string | null;
}
