import { EventAnalysis, SportEvent, SportId } from '../models';

/** Evento simulado: la hora (en hora de México) se combina con la fecha pedida en el servicio. */
export type MockEvent = Omit<SportEvent, 'startTime'> & { time: string };

export interface MockBoard {
  sport: SportId;
  competition: string;
  round: string;
  /** Minutos desde la última actualización simulada. */
  updatedMinutesAgo: number;
  events: MockEvent[];
}

export type MockAnalysis = EventAnalysis;

export const competitor = (prefix: string, letter: string) => ({
  id: `${prefix.toLowerCase()}-${letter.toLowerCase()}`,
  name: `${prefix} ${letter}`,
  shortName: letter,
});

export const team = (letter: string) => competitor('Equipo', letter);
