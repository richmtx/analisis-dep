import { HttpErrorResponse } from '@angular/common/http';
import { computed, inject, Injectable, signal } from '@angular/core';
import { catchError, map, Observable, of, Subscription, switchMap, tap } from 'rxjs';
import { environment } from '../../../environments/environment';
import { DailyBoard, EventAnalysis, League } from '../models';
import { EventsService } from '../services/events.service';
import { isIsoDate, nearestDate, uniqueMexicoDates } from '../utils/date';

/**
 * Ligas cuya temporada se nombra con un solo año (Apertura y Clausura: "Liga MX 2024").
 * Las demás usan el formato europeo ("Premier League 2024/25").
 */
const SINGLE_YEAR_SEASON_CODES = new Set(['MX']);

/** Nombre de la temporada: "2024" o "2024/25" según la liga. */
export function seasonName(league: League, season: number): string {
  if (SINGLE_YEAR_SEASON_CODES.has(league.code)) return String(season);
  return `${season}/${String((season + 1) % 100).padStart(2, '0')}`;
}

/**
 * Estado de la cartelera con signals: liga, fecha y evento seleccionado.
 * Al cambiar de liga o de fecha se conservan la cartelera y el análisis anteriores
 * (la página los atenúa) hasta que llegan los nuevos, que se reemplazan de una sola vez:
 * así la página no cambia de alto durante la carga.
 * La página llama a `applyRoute()` con los parámetros de la URL. Las cargas se disparan
 * desde los métodos (no desde effects) para que el primer render, en servidor y en
 * cliente, ya tenga datos y la hidratación coincida.
 */
@Injectable({ providedIn: 'root' })
export class BoardStore {
  private readonly api = inject(EventsService);
  private selectionSub?: Subscription;
  private boardSub?: Subscription;
  private analysisSub?: Subscription;
  /** Días con partidos por liga, para no volver a pedir el calendario. */
  private readonly calendarCache = new Map<number, string[]>();
  /** Última selección pedida, para reintentarla si falló el catálogo o el calendario. */
  private pending: { leagueId: number; date: string } | null = null;

  readonly season = environment.season;

  readonly leagues = signal<League[] | null>(null);
  readonly leagueId = signal(environment.defaultLeagueId);
  /** Días (YYYY-MM-DD, hora de México) con partidos de la liga activa, en orden. */
  readonly matchDays = signal<string[]>([]);
  /** true mientras se cargan el catálogo de ligas o el calendario de la liga. */
  readonly calendarLoading = signal(false);
  /** true cuando liga y fecha ya están resueltas (se pueden reflejar en la URL). */
  readonly ready = signal(false);

  readonly date = signal(environment.defaultDate);
  readonly selectedEventId = signal<string | null>(null);

  readonly board = signal<DailyBoard | null>(null);
  readonly analysis = signal<EventAnalysis | null>(null);
  readonly boardLoading = signal(false);
  readonly analysisLoading = signal(false);
  /** Mensaje para el usuario si falló la carga; null si no hay error. */
  readonly boardError = signal<string | null>(null);
  readonly analysisError = signal<string | null>(null);
  /** Momento en que se recibió la cartelera, para calcular "actualizado hace…". */
  readonly boardReceivedAt = signal(Date.now());

  readonly league = computed(() => this.leagues()?.find((l) => l.apiFootballId === this.leagueId()) ?? null);

  /** "Premier League 2024/25" o "Liga MX 2024"; null mientras no se conoce la liga. */
  readonly seasonLabel = computed(() => {
    const league = this.league();
    return league ? `${league.name} ${seasonName(league, this.season)}` : null;
  });

  /** Límites del selector de fecha: primer y último día con partidos de la liga. */
  readonly minDate = computed(() => this.matchDays()[0] ?? this.date());
  readonly maxDate = computed(() => this.matchDays().at(-1) ?? this.date());

  /** Día con partidos anterior / siguiente a la fecha actual; null si no hay. */
  readonly prevMatchDay = computed(() => {
    const date = this.date();
    const days = this.matchDays();
    for (let i = days.length - 1; i >= 0; i--) if (days[i] < date) return days[i];
    return null;
  });
  readonly nextMatchDay = computed(() => {
    const date = this.date();
    return this.matchDays().find((d) => d > date) ?? null;
  });

  readonly canGoBack = computed(() => this.ready() && this.prevMatchDay() !== null);
  readonly canGoForward = computed(() => this.ready() && this.nextMatchDay() !== null);

  readonly selectedEvent = computed(() => {
    const id = this.selectedEventId();
    return this.board()?.events.find((e) => e.id === id) ?? null;
  });

  /**
   * Aplica los parámetros de la URL (?liga=39&fecha=2025-05-25). Un parámetro ausente
   * o mal formado conserva el valor actual. No hace nada si ya coinciden.
   */
  applyRoute(liga: string | null, fecha: string | null): void {
    const leagueId = liga && /^\d+$/.test(liga) ? Number(liga) : this.leagueId();
    const date = isIsoDate(fecha) ? fecha : this.date();
    if (this.ready() && leagueId === this.leagueId() && date === this.date()) return;
    this.select(leagueId, date);
  }

  setLeague(leagueId: number): void {
    if (leagueId === this.leagueId() && this.ready()) return;
    // Conserva la fecha: si la nueva liga no juega ese día, select() salta al más cercano.
    this.select(leagueId, this.date());
  }

  /** Salta al día con partidos anterior (-1) o siguiente (+1). */
  stepMatchDay(direction: -1 | 1): void {
    const target = direction < 0 ? this.prevMatchDay() : this.nextMatchDay();
    if (target) this.setDate(target);
  }

  /**
   * Cambia la fecha (YYYY-MM-DD) dentro de la temporada de la liga. Un día sin partidos
   * elegido en el calendario se respeta (muestra el estado "sin partidos").
   */
  setDate(date: string): void {
    if (!this.ready() || !isIsoDate(date) || date < this.minDate() || date > this.maxDate()) return;
    if (date === this.date()) return;
    this.date.set(date);
    this.loadBoard();
  }

  selectEvent(eventId: string): void {
    if (eventId === this.selectedEventId()) return;
    this.selectedEventId.set(eventId);
    this.loadAnalysis();
  }

  retryBoard(): void {
    if (!this.ready() && this.pending) this.select(this.pending.leagueId, this.pending.date);
    else this.loadBoard();
  }

  retryAnalysis(): void {
    this.loadAnalysis();
  }

  /** Resuelve liga y fecha (catálogo + calendario) y carga la cartelera. */
  private select(leagueId: number, wantedDate: string): void {
    this.selectionSub?.unsubscribe();
    this.boardSub?.unsubscribe();
    this.pending = { leagueId, date: wantedDate };
    this.analysisSub?.unsubscribe();
    this.ready.set(false);
    this.calendarLoading.set(true);
    this.boardError.set(null);
    this.boardLoading.set(true);
    // Respuesta inmediata en el selector si la liga ya es conocida.
    if (this.leagues()?.some((l) => l.apiFootballId === leagueId)) this.leagueId.set(leagueId);

    this.selectionSub = this.loadLeagues()
      .pipe(
        map((leagues) => resolveLeagueId(leagues, leagueId)),
        switchMap((id) => this.loadMatchDays(id).pipe(map((days) => ({ id, days })))),
      )
      .subscribe({
        next: ({ id, days }) => {
          this.pending = null;
          this.leagueId.set(id);
          this.matchDays.set(days);
          this.date.set(nearestDate(days, wantedDate) ?? wantedDate);
          this.calendarLoading.set(false);
          this.ready.set(true);
          this.loadBoard();
        },
        error: (err: unknown) => {
          this.calendarLoading.set(false);
          this.clearBoard();
          this.boardError.set(errorMessage(err, 'el calendario de la liga'));
        },
      });
  }

  private loadLeagues(): Observable<League[]> {
    const cached = this.leagues();
    if (cached) return of(cached);
    return this.api.getLeagues().pipe(tap((leagues) => this.leagues.set(leagues)));
  }

  private loadMatchDays(leagueId: number): Observable<string[]> {
    const cached = this.calendarCache.get(leagueId);
    if (cached) return of(cached);
    return this.api.getFixtures(leagueId, this.season).pipe(
      map((fixtures) => uniqueMexicoDates(fixtures.map((f) => f.kickoffAt))),
      tap((days) => this.calendarCache.set(leagueId, days)),
    );
  }

  /**
   * Pide la cartelera y el análisis de su primer partido, y los publica juntos.
   * Mientras tanto la cartelera anterior sigue en pantalla.
   */
  private loadBoard(): void {
    this.boardSub?.unsubscribe();
    this.analysisSub?.unsubscribe();
    this.boardError.set(null);
    this.boardLoading.set(true);

    this.boardSub = this.api
      .getBoard(this.leagueId(), this.date())
      .pipe(
        switchMap((board) => {
          const firstId = board.events[0]?.id ?? null;
          if (!firstId) return of({ board, firstId, analysis: null, analysisError: null });
          return this.api.getAnalysis(firstId).pipe(
            map((analysis) => ({ board, firstId, analysis, analysisError: null as string | null })),
            // Un análisis fallido no impide mostrar la cartelera: el panel ofrece reintentar.
            catchError((err: unknown) =>
              of({ board, firstId, analysis: null, analysisError: errorMessage(err, 'el análisis') }),
            ),
          );
        }),
      )
      .subscribe({
        next: ({ board, firstId, analysis, analysisError }) => {
          this.board.set(board);
          this.boardReceivedAt.set(Date.now());
          this.selectedEventId.set(firstId);
          this.analysis.set(analysis);
          this.analysisError.set(analysisError);
          this.analysisLoading.set(false);
          this.boardLoading.set(false);
        },
        error: (err: unknown) => {
          this.clearBoard();
          this.boardError.set(errorMessage(err, 'la cartelera'));
        },
      });
  }

  /** Quita la cartelera y el análisis (tras un error ya no corresponden a la selección). */
  private clearBoard(): void {
    this.analysisSub?.unsubscribe();
    this.board.set(null);
    this.boardLoading.set(false);
    this.selectedEventId.set(null);
    this.analysis.set(null);
    this.analysisError.set(null);
    this.analysisLoading.set(false);
  }

  private loadAnalysis(): void {
    this.analysisSub?.unsubscribe();
    this.analysis.set(null);
    this.analysisError.set(null);
    const id = this.selectedEventId();
    this.analysisLoading.set(!!id);
    if (!id) return;

    this.analysisSub = this.api.getAnalysis(id).subscribe({
      next: (analysis) => {
        this.analysis.set(analysis);
        this.analysisLoading.set(false);
      },
      error: (err: unknown) => {
        this.analysisLoading.set(false);
        this.analysisError.set(errorMessage(err, 'el análisis'));
      },
    });
  }
}

/** Liga pedida si existe en el catálogo; si no, la liga por defecto (o la primera). */
function resolveLeagueId(leagues: League[], wanted: number): number {
  if (leagues.some((l) => l.apiFootballId === wanted)) return wanted;
  if (leagues.some((l) => l.apiFootballId === environment.defaultLeagueId)) return environment.defaultLeagueId;
  return leagues[0]?.apiFootballId ?? environment.defaultLeagueId;
}

/** Traduce un error HTTP a un mensaje claro. status 0 = el backend no respondió. */
function errorMessage(err: unknown, what: string): string {
  if (err instanceof HttpErrorResponse) {
    if (err.status === 0) return 'No hay conexión con el servidor de datos. Revisa que el backend esté en marcha.';
    if (err.status === 404) return `No se encontró ${what} solicitado.`;
    if (err.status === 503) return 'El servicio de modelos no está disponible en este momento.';
  }
  return `No se pudo cargar ${what}. Intenta de nuevo.`;
}
