import { computed, inject, Injectable, Signal, signal } from '@angular/core';
import { map, Observable, Subscription, switchMap } from 'rxjs';
import { JournalGroup, JournalPage, JournalSummary, SeasonView } from '../../core/models';
import { EventsService } from '../../core/services/events.service';
import { CatalogStore } from '../../core/state/catalog.store';
import { errorMessage } from '../../core/state/board.store';

/** Pronósticos por página en cada sección. */
export const JOURNAL_PAGE_SIZE = 10;

export const JOURNAL_GROUPS: readonly JournalGroup[] = ['upcoming', 'finished'];

export interface SeasonOption {
  year: number;
  label: string;
  isCurrent: boolean;
}

/** Filtros de la bitácora: null = todas las ligas o todas las temporadas; una página por sección. */
export interface JournalFilters {
  league: number | null;
  season: number | null;
  upcoming: number;
  finished: number;
}

/** Estado de una sección ("Próximos" o "Terminados"). */
export interface JournalSectionState {
  data: Signal<JournalPage | null>;
  loading: Signal<boolean>;
  error: Signal<string | null>;
}

class Section implements JournalSectionState {
  readonly data = signal<JournalPage | null>(null);
  readonly loading = signal(false);
  readonly error = signal<string | null>(null);
  sub?: Subscription;
}

/**
 * Estado de la bitácora: filtros (liga, temporada), opciones de temporada, el resumen y dos
 * secciones con su propia paginación: "Próximos" (group=upcoming) y "Terminados" (group=finished).
 * Como en la cartelera, mientras carga una sección se queda en pantalla su contenido anterior
 * (atenuado) hasta que llega el nuevo, para que la página no cambie de alto.
 */
@Injectable({ providedIn: 'root' })
export class JournalStore {
  private readonly api = inject(EventsService);
  private readonly catalog = inject(CatalogStore);
  private seasonsSub?: Subscription;
  private leaguesSub?: Subscription;
  private readonly sectionsByGroup: Record<JournalGroup, Section> = { upcoming: new Section(), finished: new Section() };

  readonly leagues = this.catalog.leagues;
  readonly filters = signal<JournalFilters>({ league: null, season: null, upcoming: 1, finished: 1 });
  /** true cuando los filtros ya se aplicaron al menos una vez (se pueden reflejar en la URL). */
  readonly ready = signal(false);

  /** Resumen de todo lo filtrado (el backend lo manda igual en ambas secciones). */
  readonly summary = signal<JournalSummary | null>(null);
  /** true desde un cambio de liga o temporada hasta que llega el resumen nuevo. */
  readonly summaryLoading = signal(false);

  /** Temporadas de la liga elegida (o de todas las ligas, agrupadas por año). */
  readonly seasonOptions = signal<SeasonOption[]>([]);

  readonly league = computed(() => {
    const id = this.filters().league;
    return id == null ? null : (this.leagues()?.find((l) => l.apiFootballId === id) ?? null);
  });

  readonly loading = computed(() => JOURNAL_GROUPS.some((g) => this.sectionsByGroup[g].loading()));

  /** Sin resumen y con alguna sección fallida (y ninguna cargando): error de toda la bitácora. */
  readonly error = computed(() => {
    if (this.summary() || this.loading()) return null;
    return JOURNAL_GROUPS.map((g) => this.sectionsByGroup[g].error()).find((e) => e) ?? null;
  });

  /** El resumen anterior sigue en pantalla mientras llega el de los filtros nuevos. */
  readonly summaryStale = computed(() => this.summaryLoading() && this.summary() !== null);

  section(group: JournalGroup): JournalSectionState {
    return this.sectionsByGroup[group];
  }

  /**
   * Aplica los parámetros de la URL: ?liga=39|todas&temporada=2026|todas&proximos=2&terminados=3.
   * Valores ausentes o mal formados equivalen a "todas" y a la página 1. Solo recarga lo que cambió.
   */
  applyRoute(liga: string | null, temporada: string | null, proximos: string | null, terminados: string | null): void {
    const next: JournalFilters = {
      league: liga && /^\d+$/.test(liga) ? Number(liga) : null,
      season: temporada && /^\d{4}$/.test(temporada) ? Number(temporada) : null,
      upcoming: pageParam(proximos),
      finished: pageParam(terminados),
    };
    const current = this.filters();
    if (!this.ready() || next.league !== current.league || next.season !== current.season) {
      this.setFilters(next, next.league !== current.league);
      return;
    }
    for (const group of JOURNAL_GROUPS) {
      if (next[group] !== current[group]) this.setPage(group, next[group]);
    }
  }

  /** Cambia de liga: ambas secciones vuelven a la página 1. Conserva la temporada si la nueva liga la tiene. */
  setLeague(league: number | null): void {
    if (league === this.filters().league) return;
    this.setFilters({ ...this.filters(), league, upcoming: 1, finished: 1 }, true);
  }

  /** Cambia de temporada: ambas secciones vuelven a la página 1. */
  setSeason(season: number | null): void {
    if (season === this.filters().season) return;
    this.setFilters({ ...this.filters(), season, upcoming: 1, finished: 1 });
  }

  /** Cambia la página de una sola sección; la otra no se recarga. */
  setPage(group: JournalGroup, page: number): void {
    const totalPages = this.sectionsByGroup[group].data()?.totalPages;
    if (page < 1 || (totalPages != null && page > totalPages) || page === this.filters()[group]) return;
    this.filters.update((f) => ({ ...f, [group]: page }));
    this.load(group);
  }

  retry(group?: JournalGroup): void {
    if (group) this.load(group);
    else this.setFilters(this.filters());
  }

  private setFilters(filters: JournalFilters, leagueChanged = false): void {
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
    this.summaryLoading.set(true);
    for (const group of JOURNAL_GROUPS) this.load(group);
  }

  private load(group: JournalGroup): void {
    const section = this.sectionsByGroup[group];
    section.sub?.unsubscribe();
    section.error.set(null);
    section.loading.set(true);
    const { league, season } = this.filters();
    const page = this.filters()[group];
    section.sub = this.api.getJournal({ league, season, group, page, pageSize: JOURNAL_PAGE_SIZE }).subscribe({
      next: (data) => {
        // Página fuera de rango (por ejemplo, un enlace viejo): se pide la última que existe.
        if (data.page > data.totalPages) {
          this.filters.update((f) => ({ ...f, [group]: data.totalPages }));
          this.load(group);
          return;
        }
        section.data.set(data);
        section.loading.set(false);
        this.summary.set(data.summary);
        this.summaryLoading.set(false);
      },
      error: (err: unknown) => {
        section.data.set(null);
        section.loading.set(false);
        section.error.set(errorMessage(err, 'la bitácora'));
        // Si ambas secciones fallaron, el resumen anterior ya no corresponde a los filtros.
        if (this.summaryLoading() && JOURNAL_GROUPS.every((g) => this.sectionsByGroup[g].error())) {
          this.summary.set(null);
          this.summaryLoading.set(false);
        }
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

function pageParam(value: string | null): number {
  return value && /^\d+$/.test(value) && Number(value) > 0 ? Number(value) : 1;
}

/** Une las temporadas de varias ligas por año, de la más reciente a la más antigua. */
export function groupByYear(lists: SeasonView[][]): SeasonOption[] {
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
