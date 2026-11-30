import { computed, inject, Injectable, Signal, signal } from '@angular/core';
import { map, Observable, Subscription, switchMap } from 'rxjs';
import { JournalGroup, JournalMarketsPage, JournalMarketsSummary, SeasonView } from '../../../core/models';
import { EventsService } from '../../../core/services/events.service';
import { errorMessage } from '../../../core/state/board.store';
import { CatalogStore } from '../../../core/state/catalog.store';
import { isMarketFamily } from '../../../core/utils/markets';
import { groupByYear, JOURNAL_GROUPS, SeasonOption } from '../journal.store';

/** Partidos por página en cada sección. */
export const MARKETS_PAGE_SIZE = 10;

/** Filtros de la vista Mercados: null = todas las ligas, temporadas o mercados. */
export interface MarketsFilters {
  league: number | null;
  season: number | null;
  market: string | null;
  upcoming: number;
  finished: number;
}

export interface MarketsSectionState {
  data: Signal<JournalMarketsPage | null>;
  loading: Signal<boolean>;
  error: Signal<string | null>;
}

class Section implements MarketsSectionState {
  readonly data = signal<JournalMarketsPage | null>(null);
  readonly loading = signal(false);
  readonly error = signal<string | null>(null);
  sub?: Subscription;
}

/**
 * Estado de la vista Mercados de la bitácora: filtros (vienen siempre de la URL), el resumen
 * por mercado y línea, y las secciones "Próximos" y "Terminados" con su propia paginación.
 * Mientras carga, el contenido anterior se queda en pantalla (atenuado).
 */
@Injectable()
export class MarketsJournalStore {
  private readonly api = inject(EventsService);
  private readonly catalog = inject(CatalogStore);
  private summarySub?: Subscription;
  private seasonsSub?: Subscription;
  private seasonsFor: number | null | undefined = undefined;
  private readonly sections: Record<JournalGroup, Section> = { upcoming: new Section(), finished: new Section() };

  readonly leagues = this.catalog.leagues;
  readonly filters = signal<MarketsFilters>({ league: null, season: null, market: null, upcoming: 1, finished: 1 });
  private applied = false;

  readonly summary = signal<JournalMarketsSummary | null>(null);
  readonly summaryLoading = signal(false);
  readonly summaryError = signal<string | null>(null);
  readonly seasonOptions = signal<SeasonOption[]>([]);

  readonly summaryStale = computed(() => this.summaryLoading() && this.summary() !== null);
  readonly league = computed(() => {
    const id = this.filters().league;
    return id == null ? null : (this.leagues()?.find((l) => l.apiFootballId === id) ?? null);
  });

  section(group: JournalGroup): MarketsSectionState {
    return this.sections[group];
  }

  /** ?liga=39&temporada=2026&mercado=corners&proximos=2&terminados=3. Solo recarga lo que cambió. */
  applyRoute(q: { liga: string | null; temporada: string | null; mercado: string | null; proximos: string | null; terminados: string | null }): void {
    const next: MarketsFilters = {
      league: q.liga && /^\d+$/.test(q.liga) ? Number(q.liga) : null,
      season: q.temporada && /^\d{4}$/.test(q.temporada) ? Number(q.temporada) : null,
      market: isMarketFamily(q.mercado) ? q.mercado : null,
      upcoming: pageParam(q.proximos),
      finished: pageParam(q.terminados),
    };
    const cur = this.filters();
    const scopeChanged = !this.applied || next.league !== cur.league || next.season !== cur.season || next.market !== cur.market;
    this.filters.set(next);
    if (!this.leagues()) this.catalog.loadLeagues().subscribe({ error: () => undefined });
    if (this.seasonsFor !== next.league) this.loadSeasonOptions(next.league);
    if (scopeChanged) this.loadSummary();
    for (const g of JOURNAL_GROUPS) {
      if (scopeChanged || !this.applied || next[g] !== cur[g]) this.load(g);
    }
    this.applied = true;
  }

  retry(group?: JournalGroup): void {
    if (group) {
      this.load(group);
      return;
    }
    this.loadSummary();
    for (const g of JOURNAL_GROUPS) this.load(g);
  }

  private loadSummary(): void {
    this.summarySub?.unsubscribe();
    this.summaryLoading.set(true);
    this.summaryError.set(null);
    const { league, season, market } = this.filters();
    this.summarySub = this.api.getJournalMarketsSummary({ league, season, market }).subscribe({
      next: (s) => {
        this.summary.set(s);
        this.summaryLoading.set(false);
      },
      error: (err: unknown) => {
        this.summary.set(null);
        this.summaryLoading.set(false);
        this.summaryError.set(errorMessage(err, 'el resumen de mercados'));
      },
    });
  }

  private load(group: JournalGroup): void {
    const section = this.sections[group];
    section.sub?.unsubscribe();
    section.error.set(null);
    section.loading.set(true);
    const { league, season, market } = this.filters();
    const page = this.filters()[group];
    section.sub = this.api
      .getJournalMarkets({ league, season, market, group, page, pageSize: MARKETS_PAGE_SIZE })
      .subscribe({
        next: (data) => {
          // Página fuera de rango (enlace viejo): se pide la última que existe.
          if (data.totalPages >= 1 && data.page > data.totalPages) {
            this.filters.update((f) => ({ ...f, [group]: data.totalPages }));
            this.load(group);
            return;
          }
          section.data.set(data);
          section.loading.set(false);
        },
        error: (err: unknown) => {
          section.data.set(null);
          section.loading.set(false);
          section.error.set(errorMessage(err, 'la bitácora de mercados'));
        },
      });
  }

  /** Temporadas de la liga elegida, o de todas las ligas agrupadas por año. */
  private loadSeasonOptions(league: number | null): void {
    this.seasonsSub?.unsubscribe();
    this.seasonsFor = league;
    const source: Observable<SeasonView[][]> =
      league != null
        ? this.catalog.loadSeasons(league).pipe(map((s) => [s]))
        : this.catalog
            .loadLeagues()
            .pipe(switchMap((leagues) => this.catalog.loadSeasonsOf(leagues.map((l) => l.apiFootballId))));
    this.seasonsSub = source.pipe(map(groupByYear)).subscribe({
      next: (options) => this.seasonOptions.set(options),
      error: () => this.seasonOptions.set([]),
    });
  }
}

function pageParam(value: string | null): number {
  return value && /^\d+$/.test(value) && Number(value) > 0 ? Number(value) : 1;
}
