import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { DailyBoard, EventAnalysis, FixtureSummary, League, Sport, SportId } from '../models';

/** Deportes de la plataforma. Por ahora solo Fútbol tiene datos. */
export const SPORTS: (Sport & { available: boolean })[] = [
  { id: 'futbol', name: 'Fútbol', available: true },
  { id: 'beisbol', name: 'Béisbol', available: false },
  { id: 'americano', name: 'Fútbol americano', available: false },
  { id: 'boxeo', name: 'Boxeo', available: false },
];

/**
 * Fuente de datos de la cartelera: backend analisis-dep-api.
 * En pruebas se reemplaza con `provideMockEvents()` (core/mocks).
 */
@Injectable({ providedIn: 'root' })
export class EventsService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = environment.apiUrl;

  /** Catálogo de ligas con datos. */
  getLeagues(): Observable<League[]> {
    return this.http.get<League[]>(`${this.baseUrl}/leagues`);
  }

  /** Calendario de una liga en una temporada: de aquí salen los días con partidos. */
  getFixtures(leagueId: number, season: number): Observable<FixtureSummary[]> {
    const params = new HttpParams().set('league', leagueId).set('season', season);
    return this.http.get<FixtureSummary[]>(`${this.baseUrl}/fixtures`, { params });
  }

  /** Cartelera de una liga en un día (YYYY-MM-DD en hora de México). Solo hay datos de fútbol. */
  getBoard(_sport: SportId, leagueId: number, date: string): Observable<DailyBoard> {
    const params = new HttpParams().set('league', leagueId).set('date', date);
    return this.http.get<DailyBoard>(`${this.baseUrl}/board`, { params });
  }

  getAnalysis(eventId: string): Observable<EventAnalysis> {
    return this.http.get<EventAnalysis>(`${this.baseUrl}/fixtures/${encodeURIComponent(eventId)}/analysis`);
  }
}
