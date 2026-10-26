import { ApiFootballEnvelope, ApiTeamRef } from './common.model';

/** GET /fixtures/lineups?fixture=ID (docs/api-samples/lineups-1375861.json). */
export type ApiLineupsResponse = ApiFootballEnvelope<{ fixture: string; team?: string }, ApiLineup>;

export interface ApiLineup {
  team: ApiLineupTeam;
  coach: ApiCoach;
  /** Por ejemplo "5-3-2". */
  formation: string;
  startXI: ApiLineupEntry[];
  substitutes: ApiLineupEntry[];
}

export interface ApiLineupTeam extends ApiTeamRef {
  colors: {
    player: ApiKitColors;
    goalkeeper: ApiKitColors;
  };
}

/** Colores en hexadecimal sin "#", por ejemplo "d50000". */
export interface ApiKitColors {
  primary: string;
  number: string;
  border: string;
}

export interface ApiCoach {
  id: number;
  name: string;
  photo: string;
}

export interface ApiLineupEntry {
  player: ApiLineupPlayer;
}

export interface ApiLineupPlayer {
  /** Identificador del jugador. Usar siempre este campo, nunca el nombre. */
  id: number;
  /** Solo para mostrar: el mismo jugador puede venir escrito distinto entre endpoints. */
  name: string;
  number: number;
  pos: 'G' | 'D' | 'M' | 'F';
  /** "fila:columna" dentro de la formación, por ejemplo "2:4". null en suplentes. */
  grid: string | null;
}
