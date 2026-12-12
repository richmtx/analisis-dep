import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import {
  CompareLast,
  CompareResponse,
  CompareTeamsResponse,
  DailyBoard,
  FixedResultBody,
  HypotheticalResponse,
  HypotheticalVenue,
  ScenarioFixturesResponse,
  SimulationResponse,
  EventAnalysis,
  FullAnalysis,
  JournalGroup,
  JournalMarketsPage,
  JournalMarketsSummary,
  JournalPage,
  League,
  PerformanceResponse,
  PicksResponse,
  SeasonView,
} from '../models';

/** Filtros de la bitácora: null = todas las ligas o todas las temporadas. */
export interface JournalQuery {
  league: number | null;
  season: number | null;
  /** Sección: próximos o terminados. */
  group: JournalGroup;
  page: number;
  pageSize: number;
}

/** Filtros de la bitácora de mercados; market es un mercado o una familia (corners). */
export interface JournalMarketsQuery {
  league: number | null;
  season: number | null;
  market: string | null;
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

  /**
   * Pronósticos del día (hora de México): todos los partidos de las seis ligas con sus
   * mercados y el acierto histórico de cada uno. Los filtros de liga y mercado se aplican
   * en la página, para distinguir "día sin partidos" de "filtro sin resultados".
   */
  getPicks(date: string): Observable<PicksResponse> {
    return this.http.get<PicksResponse>(`${this.baseUrl}/picks`, { params: new HttpParams().set('date', date) });
  }

  /** Una sección de la bitácora de mercados (próximos o terminados). */
  getJournalMarkets(query: JournalMarketsQuery): Observable<JournalMarketsPage> {
    let params = new HttpParams().set('group', query.group).set('page', query.page).set('pageSize', query.pageSize);
    if (query.league != null) params = params.set('league', query.league);
    if (query.season != null) params = params.set('season', query.season);
    if (query.market) params = params.set('market', query.market);
    return this.http.get<JournalMarketsPage>(`${this.baseUrl}/journal/markets`, { params });
  }

  /** Resumen por liga, mercado y línea: acierto, log loss, Brier y calibración. */
  getJournalMarketsSummary(query: Pick<JournalMarketsQuery, 'league' | 'season' | 'market'>): Observable<JournalMarketsSummary> {
    let params = new HttpParams();
    if (query.league != null) params = params.set('league', query.league);
    if (query.season != null) params = params.set('season', query.season);
    if (query.market) params = params.set('market', query.market);
    return this.http.get<JournalMarketsSummary>(`${this.baseUrl}/journal/markets/summary`, { params });
  }

  /** Desempeño del modelo: evaluación histórica y bitácora real; league opcional. */
  getPerformance(league: number | null): Observable<PerformanceResponse> {
    let params = new HttpParams();
    if (league != null) params = params.set('league', league);
    return this.http.get<PerformanceResponse>(`${this.baseUrl}/performance`, { params });
  }

  /** Equipos de la temporada actual de una liga, para los selectores de la comparativa. */
  getCompareTeams(league: number): Observable<CompareTeamsResponse> {
    return this.http.get<CompareTeamsResponse>(`${this.baseUrl}/compare/teams`, {
      params: new HttpParams().set('league', league),
    });
  }

  /** Comparativa de dos equipos de la misma liga (ids de API-Football). */
  getCompare(league: number, teamA: number, teamB: number, last: CompareLast): Observable<CompareResponse> {
    const params = new HttpParams().set('league', league).set('teamA', teamA).set('teamB', teamB).set('last', last);
    return this.http.get<CompareResponse>(`${this.baseUrl}/compare`, { params });
  }

  // ----------------------------------------------------------------- escenarios

  /** Simulación base del resto de la temporada (409 si la liga aún no tiene escenarios). */
  getSimulation(league: number): Observable<SimulationResponse> {
    return this.http.get<SimulationResponse>(`${this.baseUrl}/scenarios/simulation`, {
      params: new HttpParams().set('league', league),
    });
  }

  /** Partidos pendientes de la temporada actual, por jornada. */
  getScenarioFixtures(league: number): Observable<ScenarioFixturesResponse> {
    return this.http.get<ScenarioFixturesResponse>(`${this.baseUrl}/scenarios/fixtures`, {
      params: new HttpParams().set('league', league),
    });
  }

  /** Escenario «¿y si…?»: fixtureId es el id interno de getScenarioFixtures. */
  simulateScenario(league: number, fixedResults: FixedResultBody[]): Observable<SimulationResponse> {
    return this.http.post<SimulationResponse>(`${this.baseUrl}/scenarios/simulation`, { league, fixedResults });
  }

  /** Partido hipotético entre dos equipos de la liga (ids de API-Football). */
  getHypothetical(league: number, homeTeamId: number, awayTeamId: number, venue: HypotheticalVenue): Observable<HypotheticalResponse> {
    return this.http.post<HypotheticalResponse>(`${this.baseUrl}/scenarios/hypothetical`, { league, homeTeamId, awayTeamId, venue });
  }
}
