import { Injectable, Provider } from '@angular/core';
import { Observable, of, throwError } from 'rxjs';
import { DailyBoard, EventAnalysis, SportId } from '../models';
import { EventsService } from '../services/events.service';
import { MOCK_ANALYSES, MOCK_BOARDS } from './index';

/** Versión simulada de EventsService para pruebas: no hace peticiones HTTP. */
@Injectable()
export class MockEventsService implements Pick<EventsService, 'getBoard' | 'getAnalysis'> {
  getBoard(sport: SportId, date: string): Observable<DailyBoard> {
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
