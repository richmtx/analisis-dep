import { Injectable, Provider } from '@angular/core';
import { Observable, of, throwError } from 'rxjs';
import { DailyBoard, EventAnalysis, FixtureSummary, League, SportId } from '../models';
import { EventsService } from '../services/events.service';
import { MOCK_ANALYSES, MOCK_BOARDS } from './index';

/** Versión simulada de EventsService para pruebas: no hace peticiones HTTP. */
@Injectable()
export class MockEventsService implements Pick<EventsService, 'getLeagues' | 'getFixtures' | 'getBoard' | 'getAnalysis'> {
  getLeagues(): Observable<League[]> {
    return of([{ apiFootballId: 262, name: 'Liga MX', country: 'México', code: 'MX' }]);
  }

  /** Un solo día con partidos: el de la fecha por defecto (19:00 en hora de México). */
  getFixtures(_leagueId: number, _season: number): Observable<FixtureSummary[]> {
    return of([{ id: 1, kickoffAt: '2025-05-26T01:00:00.000Z', status: 'FT' }]);
  }

  getBoard(sport: SportId, _leagueId: number, date: string): Observable<DailyBoard> {
    const mock = MOCK_BOARDS[sport];
    return of({
      date,
      sport,
      competition: mock.competition,
      round: mock.round,
      updatedAt: new Date(Date.now() - mock.updatedMinutesAgo * 60_000).toISOString(),
      modelAvailable: true,
      modelVersion: 'mock',
      modelUnavailableReason: null,
      events: mock.events.map(({ time, ...event }) => ({
        ...event,
        startTime: new Date(`${date}T${time}:00-06:00`).toISOString(),
        modelError: null,
      })),
    });
  }

  getAnalysis(eventId: string): Observable<EventAnalysis> {
    const analysis = MOCK_ANALYSES.find((a) => a.eventId === eventId);
    if (!analysis) return throwError(() => new Error(`Sin análisis simulado para ${eventId}`));
    return of({ ...analysis, elo: null, modelVersion: 'mock', modelError: null });
  }
}

/** Uso en pruebas: `providers: [provideMockEvents()]`. */
export function provideMockEvents(): Provider {
  return { provide: EventsService, useClass: MockEventsService };
}
