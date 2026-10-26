import { computed, inject, Injectable, signal } from '@angular/core';
import { Subscription } from 'rxjs';
import { DailyBoard, EventAnalysis, SportId, SportSummary } from '../models';
import { EventsService } from '../services/events.service';
import { addDays, todayInMexico } from '../utils/date';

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

  /** Hoy en hora de México, no en la zona del navegador ni del servidor. */
  readonly today = todayInMexico();
  readonly date = signal(this.today);
  readonly sport = signal<SportId>('futbol');
  readonly selectedEventId = signal<string | null>(null);

  readonly sports = signal<SportSummary[]>([]);
  readonly board = signal<DailyBoard | null>(null);
  readonly analysis = signal<EventAnalysis | null>(null);
  readonly boardLoading = signal(false);
  readonly analysisLoading = signal(false);
  /** Momento en que se recibió la cartelera, para calcular "actualizado hace X min". */
  readonly boardReceivedAt = signal(Date.now());

  readonly isToday = computed(() => this.date() === this.today);
  readonly selectedEvent = computed(() => {
    const id = this.selectedEventId();
    return this.board()?.events.find((e) => e.id === id) ?? null;
  });

  constructor() {
    this.loadDay();
  }

  setSport(sport: SportId): void {
    if (sport === this.sport()) return;
    this.sport.set(sport);
    this.loadBoard();
  }

  shiftDate(days: number): void {
    this.date.update((d) => addDays(d, days));
    this.loadDay();
  }

  selectEvent(eventId: string): void {
    if (eventId === this.selectedEventId()) return;
    this.selectedEventId.set(eventId);
    this.loadAnalysis();
  }

  private loadDay(): void {
    this.api.getSports(this.date()).subscribe((sports) => this.sports.set(sports));
    this.loadBoard();
  }

  private loadBoard(): void {
    this.boardSub?.unsubscribe();
    this.boardLoading.set(true);
    this.boardSub = this.api.getBoard(this.sport(), this.date()).subscribe((board) => {
      this.board.set(board);
      this.boardReceivedAt.set(Date.now());
      this.boardLoading.set(false);
      this.selectedEventId.set(board.events[0]?.id ?? null);
      this.loadAnalysis();
    });
  }

  private loadAnalysis(): void {
    this.analysisSub?.unsubscribe();
    const id = this.selectedEventId();
    if (!id) {
      this.analysis.set(null);
      return;
    }
    this.analysisLoading.set(true);
    this.analysisSub = this.api.getAnalysis(id).subscribe((analysis) => {
      this.analysis.set(analysis);
      this.analysisLoading.set(false);
    });
  }
}
