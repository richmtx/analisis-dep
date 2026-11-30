import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { Subscription } from 'rxjs';
import { PicksResponse } from '../../core/models';
import { EventsService } from '../../core/services/events.service';
import { errorMessage } from '../../core/state/board.store';
import { CatalogStore } from '../../core/state/catalog.store';
import { addDays, isIsoDate, toLongMexicoDate, todayInMexico } from '../../core/utils/date';
import { familyLabel, isMarketFamily, MARKET_FAMILIES } from '../../core/utils/markets';
import { EstimateNoticeComponent } from '../../shared/components/estimate-notice/estimate-notice.component';
import { MarketListComponent } from '../../shared/components/market-list/market-list.component';
import { MatchStatusComponent } from '../../shared/components/match-status/match-status.component';
import { OutcomeBarComponent } from '../../shared/components/outcome-bar/outcome-bar.component';
import { MxTimePipe } from '../../shared/pipes/mx-time.pipe';
import { LeagueTabsComponent } from '../cartelera/components/league-tabs/league-tabs.component';
import { fixtureView, FixtureView, matchesFamily, TOP_MAX, topPicks } from './picks-view';

interface LeagueGroup {
  id: number;
  name: string;
  fixtures: FixtureView[];
}

/**
 * Pronósticos del día: /pronosticos?date=2026-11-29&liga=39&mercado=corners.
 * Datos de GET /api/picks?date=… (todas las ligas y mercados del día). Liga y mercado se
 * filtran aquí, para distinguir "día sin partidos" de "filtro sin resultados" y para que
 * cambiar de filtro sea inmediato. Sin ?date= se muestra hoy en hora de México.
 */
@Component({
  selector: 'app-pronosticos-page',
  imports: [
    RouterLink,
    MxTimePipe,
    LeagueTabsComponent,
    EstimateNoticeComponent,
    MarketListComponent,
    MatchStatusComponent,
    OutcomeBarComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './pronosticos.page.html',
  styleUrl: './pronosticos.page.css',
})
export class PronosticosPage {
  private readonly api = inject(EventsService);
  private readonly catalog = inject(CatalogStore);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private loadSub?: Subscription;

  protected readonly families = MARKET_FAMILIES;
  protected readonly topMax = TOP_MAX;
  protected readonly leagues = this.catalog.leagues;
  protected readonly today = todayInMexico();

  protected readonly date = signal(this.today);
  protected readonly league = signal<number | null>(null);
  protected readonly family = signal<string | null>(null);

  protected readonly data = signal<PicksResponse | null>(null);
  protected readonly loading = signal(true);
  protected readonly error = signal<string | null>(null);
  /** Partidos con el panel de mercados abierto. */
  protected readonly expanded = signal<ReadonlySet<string>>(new Set());

  constructor() {
    this.catalog.loadLeagues().pipe(takeUntilDestroyed()).subscribe({ error: () => undefined });
    // URL → estado. En el constructor, para que el servidor ya pida los datos del primer render.
    this.route.queryParamMap.pipe(takeUntilDestroyed()).subscribe((q) => {
      const date = q.get('date');
      const liga = q.get('liga');
      const mercado = q.get('mercado');
      this.league.set(liga && /^\d+$/.test(liga) ? Number(liga) : null);
      this.family.set(isMarketFamily(mercado) ? mercado : null);
      const next = isIsoDate(date) ? date : this.today;
      if (next !== this.date() || (!this.data() && !this.loadSub)) {
        this.date.set(next);
        this.load();
      }
    });
  }

  protected readonly isToday = computed(() => this.date() === this.today);
  protected readonly dateLabel = computed(() => toLongMexicoDate(`${this.date()}T12:00:00Z`));
  /** Contenido del día anterior en pantalla (atenuado) mientras llega el nuevo. */
  protected readonly stale = computed(() => this.loading() && this.data() !== null);
  protected readonly familyText = computed(() => familyLabel(this.family()));
  protected readonly hasFilters = computed(() => this.league() != null || this.family() != null);

  /** Partidos del día que pasan los filtros. */
  private readonly filtered = computed(() => {
    const d = this.data();
    if (!d) return [];
    const league = this.league();
    const family = this.family();
    return d.fixtures.filter((f) => (league == null || f.league.id === league) && matchesFamily(f, family));
  });

  protected readonly top = computed(() => topPicks(this.filtered(), this.family()));

  /** Agrupados por liga (en el orden del catálogo) y por hora dentro de cada liga. */
  protected readonly groups = computed<LeagueGroup[]>(() => {
    const family = this.family();
    const date = this.date();
    const order = (this.leagues() ?? []).map((l) => l.apiFootballId);
    const rank = (id: number) => (order.includes(id) ? order.indexOf(id) : 99);
    const map = new Map<number, LeagueGroup>();
    for (const f of this.filtered()) {
      const g = map.get(f.league.id) ?? { id: f.league.id, name: f.league.name, fixtures: [] };
      g.fixtures.push(fixtureView(f, family, date));
      map.set(f.league.id, g);
    }
    for (const g of map.values()) g.fixtures.sort((a, b) => a.fixture.kickoffAt.localeCompare(b.fixture.kickoffAt));
    return [...map.values()].sort((a, b) => rank(a.id) - rank(b.id));
  });

  protected readonly totalFixtures = computed(() => this.data()?.fixtures.length ?? 0);
  protected readonly shownFixtures = computed(() => this.filtered().length);

  protected goToDate(date: string): void {
    this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { date: date === this.today ? null : date },
      queryParamsHandling: 'merge',
    });
  }

  protected prevDay(): void {
    this.goToDate(addDays(this.date(), -1));
  }

  protected nextDay(): void {
    this.goToDate(addDays(this.date(), 1));
  }

  protected setLeague(league: number | null): void {
    this.setQuery({ liga: league == null ? null : String(league) });
  }

  protected setFamily(select: HTMLSelectElement): void {
    this.setQuery({ mercado: select.value || null });
  }

  protected clearFilters(): void {
    this.setQuery({ liga: null, mercado: null });
  }

  protected toggle(id: string): void {
    this.expanded.update((set) => {
      const next = new Set(set);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  protected retry(): void {
    this.load();
  }

  private setQuery(params: Record<string, string | null>): void {
    this.router.navigate([], { relativeTo: this.route, queryParams: params, queryParamsHandling: 'merge', replaceUrl: true });
  }

  private load(): void {
    this.loadSub?.unsubscribe();
    this.loading.set(true);
    this.error.set(null);
    const date = this.date();
    this.loadSub = this.api.getPicks(date).subscribe({
      next: (data) => {
        this.data.set(data);
        this.loading.set(false);
        this.expanded.set(new Set());
      },
      error: (err: unknown) => {
        this.data.set(null);
        this.loading.set(false);
        this.error.set(errorMessage(err, 'los pronósticos del día'));
      },
    });
  }
}
