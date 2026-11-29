import { DOCUMENT, isPlatformBrowser } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  effect,
  ElementRef,
  inject,
  PLATFORM_ID,
  untracked,
  viewChild,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router } from '@angular/router';
import { BoardStore } from '../../core/state/board.store';
import { updatedAgoText } from '../../core/utils/date';
import { liveClock, pollWhile } from '../../core/utils/live-updates';
import { needsLiveUpdates } from '../../core/utils/match-status';
import { AnalysisPanelComponent } from './components/analysis-panel/analysis-panel.component';
import { EventListComponent } from './components/event-list/event-list.component';
import { LeagueTabsComponent } from './components/league-tabs/league-tabs.component';

@Component({
  selector: 'app-cartelera-page',
  imports: [LeagueTabsComponent, EventListComponent, AnalysisPanelComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './cartelera.page.html',
  styleUrl: './cartelera.page.css',
})
export class CarteleraPage {
  protected readonly store = inject(BoardStore);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly isBrowser = isPlatformBrowser(inject(PLATFORM_ID));
  private readonly document = inject(DOCUMENT);
  private readonly panel = viewChild<ElementRef<HTMLElement>>('panel');

  /** Reloj para "actualizado hace 30 s" y visibilidad de la pestaña (solo avanza en el navegador). */
  private readonly live$ = liveClock();
  protected readonly clock = this.live$.clock;
  /** Minuto actual: la regla de actualización en vivo se reevalúa una vez por minuto, no cada tic. */
  private readonly minute = computed(() => Math.floor(this.clock() / 60_000) * 60_000);

  /** El día mostrado tiene partidos en juego o que empiezan en la siguiente hora. */
  protected readonly live = computed(() => {
    const board = this.store.board();
    if (!this.store.ready() || !board || board.date !== this.store.date()) return false;
    const now = this.minute();
    return board.events.some((e) => needsLiveUpdates(e, now));
  });

  constructor() {
    // URL → estado: ?liga=39&fecha=2026-11-28 (también al usar atrás/adelante del navegador).
    // Se suscribe en el constructor para que el servidor ya pida los datos del primer render.
    this.route.queryParamMap
      .pipe(takeUntilDestroyed())
      .subscribe((params) => this.store.applyRoute(params.get('liga'), params.get('fecha')));

    // Estado → URL, solo en el navegador y cuando liga y fecha ya están resueltas
    // (por ejemplo, tras saltar al día con partidos más cercano).
    effect(() => {
      if (!this.isBrowser || !this.store.ready()) return;
      const liga = String(this.store.leagueId());
      const fecha = this.store.date();
      untracked(() => {
        const current = this.route.snapshot.queryParamMap;
        if (current.get('liga') === liga && current.get('fecha') === fecha) return;
        this.router.navigate([], {
          relativeTo: this.route,
          queryParams: { liga, fecha },
          queryParamsHandling: 'merge',
          replaceUrl: true,
        });
      });
    });

    // Actualización cada 60 s mientras haya partidos en juego o por empezar y la pestaña esté
    // visible; se detiene al salir de la cartelera (solo en el navegador).
    pollWhile({
      active: this.live,
      visible: this.live$.visible,
      lastUpdate: () => this.store.boardReceivedAt(),
      refresh: () => this.store.refreshBoard(),
    });
    inject(DestroyRef).onDestroy(() => this.store.stopRefresh());
  }

  protected readonly updatedText = computed(() => {
    const board = this.store.board();
    return board ? updatedAgoText(board.updatedAt, this.store.boardReceivedAt()) : '';
  });

  /** Hay una cartelera anterior en pantalla mientras se carga la nueva (liga o fecha). */
  protected readonly stale = computed(() => this.store.boardLoading() && this.store.board() !== null);

  /** Sin panel cuando falla la carga o el día no tiene partidos: la lista ocupa todo el ancho. */
  protected readonly showPanel = computed(() => {
    if (this.store.boardError()) return false;
    const board = this.store.board();
    return !board || board.events.length > 0;
  });

  protected onLeague(leagueId: number | null): void {
    if (leagueId != null) this.store.setLeague(leagueId);
  }

  protected onSelect(eventId: string): void {
    this.store.selectEvent(eventId);
    this.revealPanelOnNarrowScreens();
  }

  /** En pantallas angostas el panel queda debajo de la lista: lo traemos a la vista. */
  private revealPanelOnNarrowScreens(): void {
    const win = this.document.defaultView;
    const panel = this.panel()?.nativeElement;
    if (!this.isBrowser || !win || !panel) return;
    if (!win.matchMedia('(max-width: 1023.98px)').matches) return;
    const reduceMotion = win.matchMedia('(prefers-reduced-motion: reduce)').matches;
    panel.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'start' });
  }
}
