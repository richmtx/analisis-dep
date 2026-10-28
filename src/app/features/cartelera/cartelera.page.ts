import { DOCUMENT, isPlatformBrowser } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, ElementRef, inject, PLATFORM_ID, viewChild } from '@angular/core';
import { BoardStore } from '../../core/state/board.store';
import { ModelMarketLegendComponent } from '../../shared/components/model-market-legend/model-market-legend.component';
import { AnalysisPanelComponent } from './components/analysis-panel/analysis-panel.component';
import { EventListComponent } from './components/event-list/event-list.component';
import { SportTabsComponent } from './components/sport-tabs/sport-tabs.component';

@Component({
  selector: 'app-cartelera-page',
  imports: [SportTabsComponent, ModelMarketLegendComponent, EventListComponent, AnalysisPanelComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './cartelera.page.html',
  styleUrl: './cartelera.page.css',
})
export class CarteleraPage {
  protected readonly store = inject(BoardStore);
  private readonly isBrowser = isPlatformBrowser(inject(PLATFORM_ID));
  private readonly document = inject(DOCUMENT);
  private readonly panel = viewChild<ElementRef<HTMLElement>>('panel');

  protected readonly minutesAgo = computed(() => {
    const board = this.store.board();
    if (!board) return 0;
    return Math.max(0, Math.round((this.store.boardReceivedAt() - Date.parse(board.updatedAt)) / 60_000));
  });

  /** Sin panel cuando falla la carga o el día no tiene partidos: la lista ocupa todo el ancho. */
  protected readonly showPanel = computed(() => {
    if (this.store.boardError()) return false;
    const board = this.store.board();
    return !board || board.events.length > 0;
  });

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
