import { SportId } from '../models';
import { FOOTBALL_ANALYSES, FOOTBALL_BOARD } from './football.mock';
import { MockAnalysis, MockBoard } from './mock-types';
import { AMERICAN_FOOTBALL_BOARD, BASEBALL_BOARD, BOXING_BOARD, OTHER_ANALYSES } from './other-sports.mock';

export type { MockAnalysis, MockBoard } from './mock-types';

export const MOCK_BOARDS: Record<SportId, MockBoard> = {
  futbol: FOOTBALL_BOARD,
  beisbol: BASEBALL_BOARD,
  americano: AMERICAN_FOOTBALL_BOARD,
  boxeo: BOXING_BOARD,
};

export const MOCK_ANALYSES: MockAnalysis[] = [...FOOTBALL_ANALYSES, ...OTHER_ANALYSES];

export { MockEventsService, provideMockEvents } from './mock-events.service';
