import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { DailyBoard, EventAnalysis, FullAnalysis, JournalGroup, JournalPage, League, SeasonView } from '../models';

/** Filtros de la bitácora: null = todas las ligas o todas las temporadas. */
export interface JournalQuery {
  league: number | null;
  season: number | null;
  /** Sección: próximos o terminados. */
  group: JournalGroup;
  page: number;
  pageSize: number;
}

/**
 * Fuente de datos: backend analisis-dep-api.
 * En pruebas se reemplaza con `provideMockEvents()` (core/mocks).
 */
@Injectable({ providedIn: 'root' })
export class EventsService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = environment.apiUrl;

  /** Catálogo de ligas con su temporada actual y su próximo día con partidos. */
  getLeagues(): Observable<League[]> {
    return this.http.get<League[]>(`${this.baseUrl}/leagues`);
  }

  /** Temporadas guardadas de una liga, con sus días con partidos. */
  getSeasons(leagueId: number): Observable<SeasonView[]> {
    return this.http.get<SeasonView[]>(`${this.baseUrl}/leagues/${leagueId}/seasons`);
  }

  /** Cartelera de una liga en un día (YYYY-MM-DD en hora de México). */
  getBoard(leagueId: number, date: string): Observable<DailyBoard> {
    const params = new HttpParams().set('league', leagueId).set('date', date);
    return this.http.get<DailyBoard>(`${this.baseUrl}/board`, { params });
  }

  getAnalysis(eventId: string): Observable<EventAnalysis> {
    return this.http.get<EventAnalysis>(`${this.baseUrl}/fixtures/${encodeURIComponent(eventId)}/analysis`);
  }

  /** Análisis completo de un partido (página /partido/:id). */
  getFull(eventId: string): Observable<FullAnalysis> {
    return this.http.get<FullAnalysis>(`${this.baseUrl}/fixtures/${encodeURIComponent(eventId)}/full`);
  }

  /** Una sección de la bitácora de pronósticos previos; el resumen cubre todo lo filtrado. */
  getJournal(query: JournalQuery): Observable<JournalPage> {
    let params = new HttpParams().set('group', query.group).set('page', query.page).set('pageSize', query.pageSize);
    if (query.league != null) params = params.set('league', query.league);
    if (query.season != null) params = params.set('season', query.season);
    return this.http.get<JournalPage>(`${this.baseUrl}/journal`, { params });
  }
}
