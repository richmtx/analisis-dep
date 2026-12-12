import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router } from '@angular/router';
import { Subscription } from 'rxjs';
import { HypotheticalVenue } from '../../core/models';
import { EventsService } from '../../core/services/events.service';
import { CatalogStore } from '../../core/state/catalog.store';
import { EstimateNoticeComponent } from '../../shared/components/estimate-notice/estimate-notice.component';
import { LeagueTabsComponent } from '../cartelera/components/league-tabs/league-tabs.component';
import { MatchParams, MatchTabComponent } from './components/match-tab.component';
import { SeasonTabComponent } from './components/season-tab.component';
import { ApiProblem, apiProblem, DEFAULT_SCENARIO_LEAGUE, DISABLED_LEAGUES, ScenarioTab } from './scenario-view';

const idParam = (v: string | null) => (v && /^\d+$/.test(v) ? Number(v) : null);

/**
 * Escenarios: /escenarios?vista=temporada|partido&liga=39.
 * - temporada: simulación del resto de la temporada y escenario «¿y si…?» (&fijos=7477:0-2,7480:L).
 * - partido: partido hipotético (&a=&b=&sede=local|neutral, ids de API-Football).
 * Las 5 ligas europeas están activas; Liga MX se ve deshabilitada y, si se abre con
 * ?liga=262, se muestra el mensaje del 409 del backend.
 */
@Component({
  selector: 'app-escenarios-page',
  imports: [EstimateNoticeComponent, LeagueTabsComponent, SeasonTabComponent, MatchTabComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './escenarios.page.html',
  styleUrl: './escenarios.page.css',
})
export class EscenariosPage {
  private readonly api = inject(EventsService);
  private readonly catalog = inject(CatalogStore);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private disabledSub?: Subscription;

  protected readonly leagues = this.catalog.leagues;
  protected readonly disabledLeagues = DISABLED_LEAGUES;

  protected readonly tab = signal<ScenarioTab>('temporada');
  protected readonly league = signal<number>(DEFAULT_SCENARIO_LEAGUE);
  protected readonly fixed = signal<string | null>(null);
  protected readonly a = signal<number | null>(null);
  protected readonly b = signal<number | null>(null);
  protected readonly venue = signal<HypotheticalVenue>('home');

  /** Mensaje del backend para una liga sin escenarios (409). */
  protected readonly disabledProblem = signal<ApiProblem | null>(null);
  protected readonly disabledLoading = signal(false);

  /** Liga sin escenarios: mientras llega su mensaje (409) o después. */
  protected readonly isDisabled = computed(() => this.league() in DISABLED_LEAGUES && (this.disabledLoading() || !!this.disabledProblem()));
  protected readonly leagueName = computed(
    () => this.leagues()?.find((l) => l.apiFootballId === this.league())?.name ?? 'la liga',
  );

  constructor() {
    this.catalog.loadLeagues().pipe(takeUntilDestroyed()).subscribe({ error: () => undefined });
    this.route.queryParamMap.pipe(takeUntilDestroyed()).subscribe((q) => {
      const vista = q.get('vista');
      this.tab.set(vista === 'partido' ? 'partido' : 'temporada');
      const league = idParam(q.get('liga')) ?? DEFAULT_SCENARIO_LEAGUE;
      if (league !== this.league()) this.checkDisabled(league);
      this.league.set(league);
      this.fixed.set(q.get('fijos'));
      this.a.set(idParam(q.get('a')));
      this.b.set(idParam(q.get('b')));
      this.venue.set(q.get('sede') === 'neutral' ? 'neutral' : 'home');
    });
  }

  protected setTab(tab: ScenarioTab): void {
    if (tab !== this.tab()) this.navigate({ vista: tab });
  }

  /** Flechas izquierda/derecha cambian de pestaña (activación automática). */
  protected onTabKey(e: KeyboardEvent): void {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft' && e.key !== 'Home' && e.key !== 'End') return;
    e.preventDefault();
    const next: ScenarioTab = e.key === 'Home' ? 'temporada' : e.key === 'End' ? 'partido' : this.tab() === 'temporada' ? 'partido' : 'temporada';
    this.setTab(next);
    setTimeout(() => document.getElementById(`view-tab-${next}`)?.focus());
  }

  protected setLeague(league: number | null): void {
    if (league == null || league === this.league()) return;
    this.navigate({ liga: String(league), fijos: null, a: null, b: null });
  }

  protected setFixed(value: string | null): void {
    // Cada cambio de resultados fijados reemplaza la entrada del historial (no la llena).
    this.navigate({ fijos: value }, true);
  }

  protected setMatch(p: MatchParams): void {
    const params: Record<string, string | null> = {};
    if ('a' in p) params['a'] = p.a == null ? null : String(p.a);
    if ('b' in p) params['b'] = p.b == null ? null : String(p.b);
    if (p.sede) params['sede'] = p.sede;
    this.navigate(params);
  }

  private navigate(params: Record<string, string | null>, replace = false): void {
    this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { vista: this.tab(), liga: String(this.league()), ...params },
      queryParamsHandling: 'merge',
      replaceUrl: replace,
    });
  }

  /** Liga deshabilitada: pide la simulación para mostrar el mensaje del 409 tal cual. */
  private checkDisabled(league: number): void {
    this.disabledSub?.unsubscribe();
    this.disabledProblem.set(null);
    if (!(league in DISABLED_LEAGUES)) {
      this.disabledLoading.set(false);
      return;
    }
    this.disabledLoading.set(true);
    this.disabledSub = this.api.getSimulation(league).subscribe({
      next: () => {
        // El backend ya la habilitó: se muestra como cualquier otra liga.
        this.disabledLoading.set(false);
      },
      error: (err: unknown) => {
        this.disabledLoading.set(false);
        this.disabledProblem.set(apiProblem(err, 'la simulación'));
      },
    });
  }
}
