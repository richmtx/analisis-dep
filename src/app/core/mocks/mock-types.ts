import { EventAnalysis, SportEvent } from '../models';

/** Evento simulado: la hora (en hora de México) se combina con la fecha pedida en el servicio. */
export type MockEvent = Omit<
  SportEvent,
  'startTime' | 'modelError' | 'marketSource' | 'status' | 'score' | 'hasPreMatchPrediction'
> & { time: string };

export interface MockBoard {
  competition: string;
  round: string;
  /** Minutos desde la última actualización simulada. */
  updatedMinutesAgo: number;
  events: MockEvent[];
}

/** Los campos del modelo (elo, versión, error) los completa MockEventsService. */
export type MockAnalysis = Omit<EventAnalysis, 'elo' | 'modelVersion' | 'modelError'>;

export const team = (letter: string) => ({
  id: `equipo-${letter.toLowerCase()}`,
  name: `Equipo ${letter}`,
  shortName: letter,
});
