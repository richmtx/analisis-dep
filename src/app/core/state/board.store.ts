import { HttpErrorResponse } from '@angular/common/http';
import { computed, inject, Injectable, signal } from '@angular/core';
import { Subscription } from 'rxjs';
import { environment } from '../../../environments/environment';
import { DailyBoard, EventAnalysis, SportId, SportSummary } from '../models';
import { EventsService, SPORTS } from '../services/events.service';
import { addDays } from '../utils/date';

/**
 * Estado de la cartelera con signals: fecha, deporte activo y evento seleccionado.
 * Las cargas se disparan desde los métodos (no desde effects) para que el primer
 * render, en servidor y en cliente, ya tenga datos y la hidratación coincida.
 */
@Injectable({ providedIn: 'root' })
export class BoardStore {
  private readonly api = inject(EventsService);
  private boardSub?: Subscription;
  private analysisSub?: Subscription;

  /** Rango con datos: el plan gratuito de la API solo cubre la temporada 2024. */
  readonly minDate = environment.seasonStart;
  readonly maxDate = environment.seasonEnd;
  readonly seasonLabel = environment.seasonLabel;

  readonly date = signal(environment.defaultDate);
  readonly sport = signal<SportId>('futbol');
  readonly selectedEventId = signal<string | null>(null);

  readonly board = signal<DailyBoard | null>(null);
  readonly analysis = signal<EventAnalysis | null>(null);
  readonly boardLoading = signal(false);
  readonly analysisLoading = signal(false);
  /** Mensaje para el usuario si falló la carga; null si no hay error. */
  readonly boardError = signal<string | null>(null);
  readonly analysisError = signal<string | null>(null);
  /** Momento en que se recibió la cartelera, para calcular "actualizado hace X min". */
  readonly boardReceivedAt = signal(Date.now());

  readonly sports = computed<SportSummary[]>(() => {
    const board = this.board();
    return SPORTS.map(({ available, ...sport }) => ({
      sport,
      available,
      eventCount: available && board?.sport === sport.id ? board.events.length : null,
    }));
  });

  readonly canGoBack = computed(() => this.date() > this.minDate);
  readonly canGoForward = computed(() => this.date() < this.maxDate);

  readonly selectedEvent = computed(() => {
    const id = this.selectedEventId();
    return this.board()?.events.find((e) => e.id === id) ?? null;
  });

  constructor() {
    this.loadBoard();
  }

  setSport(sport: SportId): void {
    if (sport === this.sport() || !SPORTS.find((s) => s.id === sport)?.available) return;
    this.sport.set(sport);
    this.loadBoard();
  }

  shiftDate(days: number): void {
    this.setDate(addDays(this.date(), days));
  }

  /** Cambia la fecha (YYYY-MM-DD). Ignora valores mal formados o fuera de la temporada. */
  setDate(date: string): void {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || date < this.minDate || date > this.maxDate) return;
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
    this.loadBoard();
  }

  retryAnalysis(): void {
    this.loadAnalysis();
  }

  private loadBoard(): void {
    this.boardSub?.unsubscribe();
    this.board.set(null);
    this.boardError.set(null);
    this.boardLoading.set(true);
    this.selectedEventId.set(null);
    this.loadAnalysis();

    this.boardSub = this.api.getBoard(this.sport(), this.date()).subscribe({
      next: (board) => {
        this.board.set(board);
        this.boardReceivedAt.set(Date.now());
        this.boardLoading.set(false);
        this.selectedEventId.set(board.events[0]?.id ?? null);
        this.loadAnalysis();
      },
      error: (err: unknown) => {
        this.boardLoading.set(false);
        this.boardError.set(errorMessage(err, 'la cartelera'));
      },
    });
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

/** Traduce un error HTTP a un mensaje claro. status 0 = el backend no respondió. */
function errorMessage(err: unknown, what: string): string {
  if (err instanceof HttpErrorResponse) {
    if (err.status === 0) return 'No hay conexión con el servidor de datos. Revisa que el backend esté en marcha.';
    if (err.status === 404) return `No se encontró ${what} solicitado.`;
    if (err.status === 503) return 'El servicio de modelos no está disponible en este momento.';
  }
  return `No se pudo cargar ${what}. Intenta de nuevo.`;
}
