import { EventAnalysis, SportEvent, SportId } from '../models';

/** Evento simulado: la hora (en hora de México) se combina con la fecha pedida en el servicio. */
export type MockEvent = Omit<SportEvent, 'startTime' | 'modelError'> & { time: string };

export interface MockBoard {
  sport: SportId;
  competition: string;
  round: string;
  /** Minutos desde la última actualización simulada. */
  updatedMinutesAgo: number;
  events: MockEvent[];
}

/** Los campos del modelo (elo, versión, error) los completa MockEventsService. */
export type MockAnalysis = Omit<EventAnalysis, 'elo' | 'modelVersion' | 'modelError'>;

export const competitor = (prefix: string, letter: string) => ({
  id: `${prefix.toLowerCase()}-${letter.toLowerCase()}`,
  name: `${prefix} ${letter}`,
  shortName: letter,
});

export const team = (letter: string) => competitor('Equipo', letter);
