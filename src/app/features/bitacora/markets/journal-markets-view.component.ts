import { DOCUMENT, isPlatformBrowser } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, PLATFORM_ID } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router } from '@angular/router';
import { JournalGroup } from '../../../core/models';
import { familyLabel, MARKET_FAMILIES } from '../../../core/utils/markets';
import { LeagueTabsComponent } from '../../cartelera/components/league-tabs/league-tabs.component';
import { JOURNAL_GROUPS } from '../journal.store';
import { MarketJournalListComponent, marketsSectionTitleId } from './market-journal-list.component';
import { MarketsJournalStore } from './markets-journal.store';
import { MarketsSummaryComponent } from './markets-summary.component';

/**
 * Vista "Mercados" de la bitácora: todos los mercados del modelo (goles, córners, tiros a
 * puerta…), su resultado y su calificación. Filtros en la URL:
 * ?vista=mercados&liga=39&temporada=2026&mercado=corners&proximos=2&terminados=3.
 */
@Component({
  selector: 'app-journal-markets-view',
  imports: [LeagueTabsComponent, MarketsSummaryComponent, MarketJournalListComponent],
  providers: [MarketsJournalStore],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="filters">
      <app-league-tabs
        class="league"
        [leagues]="store.leagues()"
        [activeId]="store.filters().league"
        allLabel="Todas"
        [loading]="!store.leagues()"
        controls="markets-panel"
        (leagueChange)="navigate({ liga: $event == null ? null : '' + $event })"
      />
      <div class="field">
        <label for="markets-season">Temporada</label>
        <span class="select-wrap">
          <select #season id="markets-season" class="select" (change)="navigate({ temporada: season.value || null })">
            <option value="" [selected]="store.filters().season === null">Todas las temporadas</option>
            @for (o of store.seasonOptions(); track o.year) {
              <option [value]="o.year" [selected]="store.filters().season === o.year">{{ o.label + (o.isCurrent ? ' (actual)' : '') }}</option>
            }
            @let chosen = store.filters().season;
            @if (chosen !== null && !store.seasonOptions().length) {
              <option [value]="chosen" selected>{{ chosen }}</option>
            }
          </select>
        </span>
      </div>
      <div class="field">
        <label for="markets-family">Mercado</label>
        <span class="select-wrap">
          <select #family id="markets-family" class="select" (change)="navigate({ mercado: family.value || null })">
            <option value="" [selected]="store.filters().market === null">Todos los mercados</option>
            @for (f of families; track f.key) {
              <option [value]="f.key" [selected]="store.filters().market === f.key">{{ f.label }}</option>
            }
          </select>
        </span>
      </div>
    </div>

    <div id="markets-panel" class="panel" role="tabpanel" aria-labelledby="markets-summary-title">
      @if (store.summary(); as summary) {
        <app-markets-summary
          class="stale-target"
          [class.is-stale]="store.summaryStale()"
          [inert]="store.summaryStale()"
          [summary]="summary"
          [scope]="scope()"
        />
      } @else if (store.summaryError()) {
        <div class="surface state" role="alert">
          <h2 id="markets-summary-title" class="state-title">No se pudo cargar el resumen de mercados</h2>
          <p class="state-text">{{ store.summaryError() }}</p>
          <button type="button" class="btn btn--ghost" (click)="store.retry()">Reintentar</button>
        </div>
      } @else {
        <h2 id="markets-summary-title" class="visually-hidden">Resumen por mercado y línea</h2>
        <p class="visually-hidden" role="status">Cargando resumen…</p>
        <div class="surface sk-summary" aria-hidden="true">
          <span class="bone" style="width: 14em; height: 1em"></span>
          <span class="bone" style="width: 80%; height: 1em"></span>
          <span class="sk-box" style="height: 260px"></span>
          <span class="sk-box" style="height: 300px"></span>
        </div>
      }

      @for (group of groups; track group) {
        @let section = store.section(group);
        <app-market-journal-list
          [group]="group"
          [page]="section.data()"
          [loading]="section.loading()"
          [error]="section.error()"
          (pageChange)="goToPage(group, $event)"
          (retry)="store.retry(group)"
        />
      }
    </div>
  `,
  styles: `
    :host { display: grid; gap: var(--space-4); min-width: 0; }
    .filters { display: grid; grid-template-columns: minmax(0, 1fr); gap: var(--space-3) var(--space-4); align-items: end; }
    .league { min-width: 0; }
    @media (min-width: 640px) { .filters { grid-template-columns: repeat(2, minmax(0, 1fr)); } .league { grid-column: 1 / -1; } }
    @media (min-width: 1200px) { .filters { grid-template-columns: minmax(0, 1fr) 220px 240px; } .league { grid-column: auto; } }
    .panel { display: grid; gap: var(--space-6); min-width: 0; }
    .panel > * { min-width: 0; }
    .sk-summary { display: grid; gap: var(--space-3); padding: var(--space-5); }
    .bone, .sk-box { display: block; border-radius: var(--radius-pill); background: var(--color-track); animation: pulse 1.4s ease-in-out infinite; }
    .sk-box { border-radius: var(--radius-md); }
    @keyframes pulse { 50% { opacity: 0.45; } }
    @media (prefers-reduced-motion: reduce) { .bone, .sk-box { animation: none; } }
  `,
})
export class JournalMarketsViewComponent {
  protected readonly store = inject(MarketsJournalStore);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly document = inject(DOCUMENT);
  private readonly isBrowser = isPlatformBrowser(inject(PLATFORM_ID));

  protected readonly groups = JOURNAL_GROUPS;
  protected readonly families = MARKET_FAMILIES;

  constructor() {
    // URL → estado (en el constructor, para que el servidor pida los datos del primer render).
    this.route.queryParamMap.pipe(takeUntilDestroyed()).subscribe((q) =>
      this.store.applyRoute({
        liga: q.get('liga'),
        temporada: q.get('temporada'),
        mercado: q.get('mercado'),
        proximos: q.get('proximos'),
        terminados: q.get('terminados'),
      }),
    );
  }

  /** "Premier League · 2026/27 · Córners por equipo". */
  protected readonly scope = computed(() => {
    const { season, market } = this.store.filters();
    const league = this.store.league()?.name ?? 'Todas las ligas';
    const option = this.store.seasonOptions().find((o) => o.year === season);
    const seasonText = season == null ? 'todas las temporadas' : (option?.label ?? String(season));
    return `${league} · ${seasonText} · ${market ? familyLabel(market) : 'todos los mercados'}`;
  });

  /** Cambiar liga, temporada o mercado regresa ambas secciones a la página 1. */
  protected navigate(params: Record<string, string | null>): void {
    this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { ...params, proximos: null, terminados: null },
      queryParamsHandling: 'merge',
    });
  }

  protected goToPage(group: JournalGroup, page: number): void {
    const key = group === 'upcoming' ? 'proximos' : 'terminados';
    this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { [key]: page > 1 ? String(page) : null },
      queryParamsHandling: 'merge',
    });
    // Si el inicio de la sección quedó arriba de la vista, la lleva a él.
    const win = this.document.defaultView;
    const target = this.document.getElementById(marketsSectionTitleId(group));
    if (!this.isBrowser || !win || !target || target.getBoundingClientRect().top >= 0) return;
    const reduce = win.matchMedia('(prefers-reduced-motion: reduce)').matches;
    target.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
  }
}
