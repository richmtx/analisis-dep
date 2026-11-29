import { HttpErrorResponse } from '@angular/common/http';
import { computed, inject, Injectable, signal } from '@angular/core';
import { catchError, map, of, Subscription, switchMap } from 'rxjs';
import { environment } from '../../../environments/environment';
import { DailyBoard, EventAnalysis, League, SeasonRef, SeasonView } from '../models';
import { EventsService } from '../services/events.service';
import { isIsoDate, mergeDays, nearestDate, todayInMexico } from '../utils/date';
import { CatalogStore } from './catalog.store';

/** Etiqueta de temporada de la cartelera. */
export interface SeasonBadge {
  /** true = temporada actual; false = temporada pasada; null = la fecha cae entre temporadas. */
  current: boolean | null;
  /** "Temporada actual · Premier League 2026/27", "Datos históricos · Liga MX Apertura 2024"… */
  text: string;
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
  private readonly catalog = inject(CatalogStore);
  private selectionSub?: Subscription;
  private boardSub?: Subscription;
  private analysisSub?: Subscription;
  private refreshSub?: Subscription;
  /** Última selección pedida, para reintentarla si falló el catálogo o el calendario. */
  private pending: { leagueId: number; date: string | null } | null = null;

  readonly leagues = this.catalog.leagues;
  readonly leagueId = signal(environment.defaultLeagueId);
  /** Temporadas guardadas de la liga activa, de la más reciente a la más antigua. */
  readonly seasons = signal<SeasonView[]>([]);
  /** Días (YYYY-MM-DD, hora de México) con partidos de la liga activa en todas sus temporadas, en orden. */
  readonly matchDays = computed(() => mergeDays(this.seasons().map((s) => s.matchDays)));
  /** true mientras se cargan el catálogo de ligas o las temporadas de la liga. */
  readonly calendarLoading = signal(false);
  /** true cuando liga y fecha ya están resueltas (se pueden reflejar en la URL). */
  readonly ready = signal(false);

  readonly date = signal(todayInMexico());
  readonly selectedEventId = signal<string | null>(null);

  readonly board = signal<DailyBoard | null>(null);
  readonly analysis = signal<EventAnalysis | null>(null);
  readonly boardLoading = signal(false);
  readonly analysisLoading = signal(false);
  /** Mensaje para el usuario si falló la carga; null si no hay error. */
  readonly boardError = signal<string | null>(null);
  readonly analysisError = signal<string | null>(null);
  /** Momento en que se recibió la cartelera: base de "actualizado hace…" y "capturado hace…". */
  readonly boardReceivedAt = signal(Date.now());

  readonly league = computed(() => this.leagues()?.find((l) => l.apiFootballId === this.leagueId()) ?? null);

  /**
   * Temporada de la fecha activa. Con la cartelera de esa fecha ya cargada manda la del backend;
   * mientras carga otra fecha se deduce de los días de cada temporada, así la etiqueta cambia al instante.
   */
  readonly season = computed<SeasonRef | null>(() => {
    const date = this.date();
    const board = this.board();
    if (board && board.date === date && !this.boardLoading()) {
      return board.season ? { ...board.season, isCurrent: board.season.isCurrent || board.isCurrentSeason } : null;
    }
    return seasonOfDate(this.seasons(), date);
  });

  /** "Temporada actual · Premier League 2026/27" o "Datos históricos · Premier League 2024/25". */
  readonly seasonBadge = computed<SeasonBadge | null>(() => {
    const league = this.league();
    if (!league || !this.ready()) return null;
    const season = this.season();
    if (!season) return { current: null, text: `Entre temporadas · ${league.name}` };
    const prefix = season.isCurrent ? 'Temporada actual' : 'Datos históricos';
    return { current: season.isCurrent, text: `${prefix} · ${league.name} ${season.label}` };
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
   * true mientras se carga el análisis de otro partido y el del anterior sigue en pantalla
   * (atenuado): el panel cambia de contenido una sola vez, sin encogerse en medio.
   */
  readonly analysisStale = computed(() => {
    const a = this.analysis();
    return this.analysisLoading() && !!a && a.eventId !== this.selectedEventId();
  });

  /** Partido que muestra el panel: el del análisis en pantalla mientras llega el nuevo. */
  readonly panelEvent = computed(() => {
    const a = this.analysis();
    if (this.analysisStale() && a) {
      return this.board()?.events.find((e) => e.id === a.eventId) ?? this.selectedEvent();
    }
    return this.selectedEvent();
  });

  /**
   * Aplica los parámetros de la URL (?liga=39&fecha=2026-11-28). Sin fecha (o mal formada)
   * se abre el día de hoy si la liga juega, si no su próximo día con partidos.
   * Una liga ausente o mal formada conserva la actual. No hace nada si ya coinciden.
   */
  applyRoute(liga: string | null, fecha: string | null): void {
    const leagueId = liga && /^\d+$/.test(liga) ? Number(liga) : this.leagueId();
    const date = isIsoDate(fecha) ? fecha : null;
    if (this.ready() && leagueId === this.leagueId() && (date === null || date === this.date())) return;
    this.select(leagueId, date);
  }

  /** Cambia de liga: abre hoy si la liga juega, si no su próximo día con partidos. */
  setLeague(leagueId: number): void {
    if (leagueId === this.leagueId() && this.ready()) return;
    this.select(leagueId, null);
  }

  /** Salta al día con partidos anterior (-1) o siguiente (+1). */
  stepMatchDay(direction: -1 | 1): void {
    const target = direction < 0 ? this.prevMatchDay() : this.nextMatchDay();
    if (target) this.setDate(target);
  }

  /**
   * Cambia la fecha (YYYY-MM-DD) dentro de las temporadas guardadas de la liga. Un día sin
   * partidos elegido en el calendario se respeta (muestra el estado "sin partidos").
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

  /**
   * Actualización en vivo: vuelve a pedir la cartelera de la misma liga y fecha y la reemplaza
   * en su lugar, sin atenuarla ni mover nada. Conserva el partido seleccionado y su análisis.
   * Si falla, la cartelera en pantalla se queda como está (el siguiente intento la corrige).
   */
  refreshBoard(): void {
    if (!this.ready() || this.boardLoading() || !this.board()) return;
    if (this.refreshSub && !this.refreshSub.closed) return;
    const leagueId = this.leagueId();
    const date = this.date();
    this.refreshSub = this.api.getBoard(leagueId, date).subscribe({
      next: (board) => {
        // Descarta la respuesta si mientras tanto cambió la liga o la fecha.
        if (leagueId !== this.leagueId() || date !== this.date() || this.boardLoading()) return;
        this.board.set(board);
        this.boardReceivedAt.set(Date.now());
        const selected = this.selectedEventId();
        if (selected && !board.events.some((e) => e.id === selected)) {
          this.selectedEventId.set(board.events[0]?.id ?? null);
          this.loadAnalysis();
        }
      },
      error: () => {},
    });
  }

  /** Cancela una actualización en vivo en curso (al salir de la cartelera). */
  stopRefresh(): void {
    this.refreshSub?.unsubscribe();
  }

  retryBoard(): void {
    if (!this.ready() && this.pending) this.select(this.pending.leagueId, this.pending.date);
    else this.loadBoard();
  }

  retryAnalysis(): void {
    this.loadAnalysis();
  }

  /**
   * Resuelve liga y fecha (catálogo + temporadas) y carga la cartelera.
   * wantedDate null = día de apertura (hoy o el próximo con partidos).
   */
  private select(leagueId: number, wantedDate: string | null): void {
    this.selectionSub?.unsubscribe();
    this.boardSub?.unsubscribe();
    this.refreshSub?.unsubscribe();
    this.pending = { leagueId, date: wantedDate };
    this.analysisSub?.unsubscribe();
    this.ready.set(false);
    this.calendarLoading.set(true);
    this.boardError.set(null);
    this.boardLoading.set(true);
    // Respuesta inmediata en las pestañas si la liga ya es conocida.
    if (this.leagues()?.some((l) => l.apiFootballId === leagueId)) this.leagueId.set(leagueId);

    this.selectionSub = this.catalog
      .loadLeagues()
      .pipe(
        map((leagues) => resolveLeague(leagues, leagueId)),
        switchMap((league) =>
          this.catalog.loadSeasons(league.apiFootballId).pipe(map((seasons) => ({ league, seasons }))),
        ),
      )
      .subscribe({
        next: ({ league, seasons }) => {
          this.pending = null;
          this.leagueId.set(league.apiFootballId);
          this.seasons.set(seasons);
          const days = this.matchDays();
          this.date.set(wantedDate ? (nearestDate(days, wantedDate) ?? wantedDate) : openingDay(days, league));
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

  /**
   * Pide la cartelera y el análisis de su primer partido, y los publica juntos.
   * Mientras tanto la cartelera anterior sigue en pantalla.
   */
  private loadBoard(): void {
    this.boardSub?.unsubscribe();
    this.refreshSub?.unsubscribe();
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

  /** Pide el análisis del partido elegido; el anterior se queda en pantalla hasta que llega. */
  private loadAnalysis(): void {
    this.analysisSub?.unsubscribe();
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
        this.analysis.set(null);
        this.analysisLoading.set(false);
        this.analysisError.set(errorMessage(err, 'el análisis'));
      },
    });
  }
}

/** Liga pedida si existe en el catálogo; si no, la liga por defecto (o la primera). */
function resolveLeague(leagues: League[], wanted: number): League {
  const found =
    leagues.find((l) => l.apiFootballId === wanted) ??
    leagues.find((l) => l.apiFootballId === environment.defaultLeagueId) ??
    leagues[0];
  if (!found) throw new Error('El catálogo de ligas está vacío.');
  return found;
}

/**
 * Día con el que abre una liga: hoy si tiene partidos; si no, su próximo día con partidos
 * (nextMatchDay del backend); si ya no le quedan partidos, el día guardado más cercano a hoy.
 */
export function openingDay(
  days: readonly string[],
  league: Pick<League, 'nextMatchDay'>,
  today = todayInMexico(),
): string {
  if (days.includes(today)) return today;
  const next = league.nextMatchDay?.date;
  if (next && isIsoDate(next)) return next;
  return days.find((d) => d > today) ?? nearestDate(days, today) ?? today;
}

/** Temporada cuyos días con partidos abarcan la fecha; null si cae entre temporadas. */
function seasonOfDate(seasons: readonly SeasonView[], date: string): SeasonRef | null {
  const season = seasons.find((s) => s.matchDays.length > 0 && s.matchDays[0] <= date && date <= s.matchDays.at(-1)!);
  return season ? { year: season.year, label: season.label, isCurrent: season.isCurrent } : null;
}

/** Traduce un error HTTP a un mensaje claro. status 0 = el backend no respondió. */
export function errorMessage(err: unknown, what: string): string {
  if (err instanceof HttpErrorResponse) {
    if (err.status === 0) return 'No hay conexión con el servidor de datos. Revisa que el backend esté en marcha.';
    if (err.status === 404) return `No se encontró ${what} solicitado.`;
    if (err.status === 503) return 'El servicio de modelos no está disponible en este momento.';
  }
  return `No se pudo cargar ${what}. Intenta de nuevo.`;
}
