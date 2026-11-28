import { computed, inject, Injectable, signal } from '@angular/core';
import { map, Observable, Subscription, switchMap } from 'rxjs';
import { JournalPage, SeasonView } from '../../core/models';
import { EventsService } from '../../core/services/events.service';
import { CatalogStore } from '../../core/state/catalog.store';
import { errorMessage } from '../../core/state/board.store';

/** Pronósticos por página. */
export const JOURNAL_PAGE_SIZE = 25;

export interface SeasonOption {
  year: number;
  label: string;
  isCurrent: boolean;
}

/** Filtros de la bitácora: null = todas las ligas o todas las temporadas. */
export interface JournalFilters {
  league: number | null;
  season: number | null;
  page: number;
}

/**
 * Estado de la bitácora: filtros (liga, temporada, página), opciones de temporada y la página
 * de pronósticos. Como en la cartelera, al cambiar un filtro la página anterior se queda en
 * pantalla (atenuada) hasta que llega la nueva, para que la página no cambie de alto.
 */
@Injectable({ providedIn: 'root' })
export class JournalStore {
  private readonly api = inject(EventsService);
  private readonly catalog = inject(CatalogStore);
  private loadSub?: Subscription;
  private seasonsSub?: Subscription;
  private leaguesSub?: Subscription;

  readonly leagues = this.catalog.leagues;
  readonly filters = signal<JournalFilters>({ league: null, season: null, page: 1 });
  /** true cuando los filtros ya se aplicaron al menos una vez (se pueden reflejar en la URL). */
  readonly ready = signal(false);

  readonly data = signal<JournalPage | null>(null);
  readonly loading = signal(false);
  readonly error = signal<string | null>(null);
  /** Momento en que llegó la página, para "capturado hace…". */
  readonly receivedAt = signal(Date.now());

  /** Temporadas de la liga elegida (o de todas las ligas, agrupadas por año). */
  readonly seasonOptions = signal<SeasonOption[]>([]);

  readonly league = computed(() => {
    const id = this.filters().league;
    return id == null ? null : (this.leagues()?.find((l) => l.apiFootballId === id) ?? null);
  });

  /** Hay datos anteriores en pantalla mientras se cargan los nuevos. */
  readonly stale = computed(() => this.loading() && this.data() !== null);

  /**
   * Aplica los parámetros de la URL: ?liga=39|todas&temporada=2026|todas&pagina=2.
   * Valores ausentes o mal formados equivalen a "todas" y a la página 1.
   */
  applyRoute(liga: string | null, temporada: string | null, pagina: string | null): void {
    const next: JournalFilters = {
      league: liga && /^\d+$/.test(liga) ? Number(liga) : null,
      season: temporada && /^\d{4}$/.test(temporada) ? Number(temporada) : null,
      page: pagina && /^\d+$/.test(pagina) && Number(pagina) > 0 ? Number(pagina) : 1,
    };
    const current = this.filters();
    if (
      this.ready() &&
      next.league === current.league &&
      next.season === current.season &&
      next.page === current.page
    ) {
      return;
    }
    this.set(next);
  }

  /** Cambia de liga y vuelve a la página 1. Conserva la temporada si la nueva liga la tiene. */
  setLeague(league: number | null): void {
    if (league === this.filters().league) return;
    this.set({ ...this.filters(), league, page: 1 }, true);
  }

  setSeason(season: number | null): void {
    if (season === this.filters().season) return;
    this.set({ ...this.filters(), season, page: 1 });
  }

  setPage(page: number): void {
    const total = this.data()?.totalPages ?? 1;
    if (page < 1 || page > total || page === this.filters().page) return;
    this.set({ ...this.filters(), page });
  }

  retry(): void {
    this.set(this.filters());
  }

  private set(filters: JournalFilters, leagueChanged = false): void {
    const previousLeague = this.filters().league;
    this.filters.set(filters);
    this.ready.set(true);
    // Las pestañas necesitan el catálogo aunque se haya elegido una sola liga.
    if (!this.leagues() && !this.leaguesSub) {
      this.leaguesSub = this.catalog.loadLeagues().subscribe({ error: () => (this.leaguesSub = undefined) });
    }
    if (leagueChanged || previousLeague !== filters.league || !this.seasonOptions().length) {
      this.loadSeasonOptions(filters.league, leagueChanged);
    }
    this.load();
  }

  private load(): void {
    this.loadSub?.unsubscribe();
    this.error.set(null);
    this.loading.set(true);
    const { league, season, page } = this.filters();
    this.loadSub = this.api.getJournal({ league, season, page, pageSize: JOURNAL_PAGE_SIZE }).subscribe({
      next: (data) => {
        this.data.set(data);
        this.receivedAt.set(Date.now());
        this.loading.set(false);
      },
      error: (err: unknown) => {
        this.data.set(null);
        this.loading.set(false);
        this.error.set(errorMessage(err, 'la bitácora'));
      },
    });
  }

  /**
   * Opciones del selector de temporada. Con una liga: sus temporadas con la etiqueta del backend.
   * Con "Todas": un año por opción, con las etiquetas de cada liga ("2026/27 · Apertura 2026").
   * Si la temporada elegida no existe en la nueva liga, se vuelve a "Todas".
   */
  private loadSeasonOptions(league: number | null, resetIfMissing: boolean): void {
    this.seasonsSub?.unsubscribe();
    const source: Observable<SeasonView[][]> =
      league != null
        ? this.catalog.loadSeasons(league).pipe(map((s) => [s]))
        : this.catalog
            .loadLeagues()
            .pipe(switchMap((leagues) => this.catalog.loadSeasonsOf(leagues.map((l) => l.apiFootballId))));

    this.seasonsSub = source.pipe(map(groupByYear)).subscribe({
      next: (options) => {
        this.seasonOptions.set(options);
        const season = this.filters().season;
        if (resetIfMissing && season != null && !options.some((o) => o.year === season)) {
          this.setSeason(null);
        }
      },
      // Sin temporadas el selector solo ofrece "Todas"; la lista sigue funcionando.
      error: () => this.seasonOptions.set([]),
    });
  }
}

/** Une las temporadas de varias ligas por año, de la más reciente a la más antigua. */
function groupByYear(lists: SeasonView[][]): SeasonOption[] {
  const byYear = new Map<number, { labels: string[]; isCurrent: boolean }>();
  for (const season of lists.flat()) {
    const entry = byYear.get(season.year) ?? { labels: [], isCurrent: false };
    if (!entry.labels.includes(season.label)) entry.labels.push(season.label);
    entry.isCurrent ||= season.isCurrent;
    byYear.set(season.year, entry);
  }
  return [...byYear.entries()]
    .sort(([a], [b]) => b - a)
    // La etiqueta corta (europea, "2026/27") primero; después las de Liga MX.
    .map(([year, { labels, isCurrent }]) => ({
      year,
      label: [...labels].sort((a, b) => a.length - b.length).join(' · '),
      isCurrent,
    }));
}
