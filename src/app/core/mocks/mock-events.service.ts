import { Injectable, Provider } from '@angular/core';
import { Observable, of, throwError } from 'rxjs';
import { DailyBoard, EventAnalysis, JournalPage, League, SeasonView } from '../models';
import { EventsService, JournalQuery } from '../services/events.service';
import { MOCK_ANALYSES, MOCK_BOARD } from './football.mock';

/** Día con partidos de la temporada simulada. */
const MOCK_DAY = '2026-11-28';

const EMPTY_AGGREGATE = { matches: 0, logLoss: null, brier: null, favoriteHits: 0, favoriteAccuracy: null };

/** Versión simulada de EventsService para pruebas: no hace peticiones HTTP. */
@Injectable()
export class MockEventsService
  implements Pick<EventsService, 'getLeagues' | 'getSeasons' | 'getBoard' | 'getAnalysis' | 'getJournal'>
{
  getLeagues(): Observable<League[]> {
    return of([
      {
        apiFootballId: 262,
        name: 'Liga MX',
        country: 'México',
        code: 'MX',
        currentSeason: { year: 2026, label: 'Apertura 2026', isCurrent: true, startDate: '2026-07-17', endDate: '2026-11-29' },
        nextMatchDay: { date: MOCK_DAY, firstKickoffAt: '2026-11-29T01:00:00.000Z' },
      },
    ]);
  }

  /** Una sola temporada con un solo día con partidos. */
  getSeasons(_leagueId: number): Observable<SeasonView[]> {
    return of([
      {
        year: 2026,
        label: 'Apertura 2026',
        isCurrent: true,
        startDate: '2026-07-17',
        endDate: '2026-11-29',
        fixtures: MOCK_BOARD.events.length,
        matchDays: [MOCK_DAY],
      },
    ]);
  }

  getBoard(_leagueId: number, date: string): Observable<DailyBoard> {
    return of({
      date,
      competition: MOCK_BOARD.competition,
      round: MOCK_BOARD.round,
      updatedAt: new Date(Date.now() - MOCK_BOARD.updatedMinutesAgo * 60_000).toISOString(),
      modelAvailable: true,
      modelVersion: 'mock',
      modelUnavailableReason: null,
      season: { year: 2026, label: 'Apertura 2026', isCurrent: true },
      isCurrentSeason: true,
      events: MOCK_BOARD.events.map(({ time, ...event }) => ({
        ...event,
        startTime: new Date(`${date}T${time}:00-06:00`).toISOString(),
        modelError: null,
        marketSource: {
          kind: 'snapshot' as const,
          bookmaker: 'pinnacle',
          label: 'Pinnacle',
          capturedAt: new Date(Date.now() - 6 * 3_600_000).toISOString(),
          bookmakersCount: 1,
          margin: 0.03,
        },
        status: { code: 'NS', state: 'scheduled' as const, label: 'Por jugar' },
        score: null,
        hasPreMatchPrediction: true,
      })),
    });
  }

  getAnalysis(eventId: string): Observable<EventAnalysis> {
    const analysis = MOCK_ANALYSES.find((a) => a.eventId === eventId);
    if (!analysis) return throwError(() => new Error(`Sin análisis simulado para ${eventId}`));
    return of({ ...analysis, elo: null, modelVersion: 'mock', modelError: null });
  }

  /** Bitácora vacía. */
  getJournal(query: JournalQuery): Observable<JournalPage> {
    return of({
      filters: { league: query.league, season: query.season, group: query.group },
      summary: {
        forecasts: 0,
        finished: 0,
        pending: 0,
        excluded: 0,
        model: EMPTY_AGGREGATE,
        comparison: {
          matches: 0,
          model: EMPTY_AGGREGATE,
          market: EMPTY_AGGREGATE,
          difference: { logLoss: null, brier: null, favoriteAccuracy: null },
        },
        warning: null,
      },
      page: query.page,
      pageSize: query.pageSize,
      total: 0,
      totalPages: 1,
      items: [],
    });
  }
}

/** Uso en pruebas: `providers: [provideMockEvents()]`. */
export function provideMockEvents(): Provider {
  return { provide: EventsService, useClass: MockEventsService };
}
