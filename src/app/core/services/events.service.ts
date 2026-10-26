import { Injectable } from '@angular/core';
import { Observable, of } from 'rxjs';
import { MOCK_ANALYSES, MOCK_BOARDS, MockBoard } from '../mocks';
import { DailyBoard, EventAnalysis, Sport, SportId, SportSummary } from '../models';

export const SPORTS: Sport[] = [
  { id: 'futbol', name: 'Fútbol' },
  { id: 'beisbol', name: 'Béisbol' },
  { id: 'americano', name: 'Fútbol americano' },
  { id: 'boxeo', name: 'Boxeo' },
];

/**
 * Fuente de datos de la cartelera.
 *
 * Los componentes solo dependen de esta clase. Hoy devuelve datos simulados;
 * para conectar el backend en NestJS basta con reemplazar el cuerpo de cada
 * método por una llamada a HttpClient que devuelva el mismo tipo.
 */
@Injectable({ providedIn: 'root' })
export class EventsService {
  getSports(date: string): Observable<SportSummary[]> {
    return of(SPORTS.map((sport) => ({ sport, eventCount: this.buildBoard(sport.id, date).events.length })));
  }

  getBoard(sport: SportId, date: string): Observable<DailyBoard> {
    return of(this.buildBoard(sport, date));
  }

  getAnalysis(eventId: string): Observable<EventAnalysis | null> {
    const baseId = eventId.split('@')[0];
    const analysis = MOCK_ANALYSES.find((a) => a.eventId === baseId);
    return of(analysis ? { ...analysis, eventId } : null);
  }

  /** Simula una cartelera distinta según el día para que la navegación por fechas se note. */
  private buildBoard(sport: SportId, date: string): DailyBoard {
    const mock: MockBoard = MOCK_BOARDS[sport];
    const dayNumber = Number(date.slice(-2));
    const dropLast = dayNumber % 3 === 0 && mock.events.length > 1 ? 1 : 0;
    const updatedAt = new Date(Date.now() - mock.updatedMinutesAgo * 60_000).toISOString();

    return {
      date,
      sport,
      competition: mock.competition,
      round: mock.round,
      updatedAt,
      events: mock.events.slice(0, mock.events.length - dropLast).map(({ time, ...event }) => ({
        ...event,
        id: `${event.id}@${date}`,
        startTime: mexicoTimeToUtcIso(date, time),
      })),
    };
  }
}

/**
 * Convierte la hora simulada (hora de México) al formato de API-Football: ISO en UTC.
 * México no aplica horario de verano desde 2022, así que el desfase fijo es −06:00.
 */
function mexicoTimeToUtcIso(date: string, time: string): string {
  return new Date(`${date}T${time}:00-06:00`).toISOString().replace('.000Z', '+00:00');
}
