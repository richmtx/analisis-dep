import { DOCUMENT, isPlatformBrowser } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, effect, inject, PLATFORM_ID, untracked } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router } from '@angular/router';
import { LeagueTabsComponent } from '../cartelera/components/league-tabs/league-tabs.component';
import { JournalListComponent } from './components/journal-list/journal-list.component';
import { JournalSummaryComponent } from './components/journal-summary/journal-summary.component';
import { JournalStore } from './journal.store';

/**
 * Bitácora: pronósticos guardados antes de cada partido, su resultado y cómo les fue
 * frente al mercado. Liga, temporada y página van en la URL.
 */
@Component({
  selector: 'app-bitacora-page',
  imports: [LeagueTabsComponent, JournalSummaryComponent, JournalListComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './bitacora.page.html',
  styleUrl: './bitacora.page.css',
})
export class BitacoraPage {
  protected readonly store = inject(JournalStore);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly isBrowser = isPlatformBrowser(inject(PLATFORM_ID));
  private readonly document = inject(DOCUMENT);

  protected readonly skeletonRows = [1, 2, 3, 4];

  constructor() {
    // URL → estado: ?liga=39|todas&temporada=2026|todas&pagina=2 (también con atrás/adelante).
    // Se suscribe en el constructor para que el servidor ya pida los datos del primer render.
    this.route.queryParamMap
      .pipe(takeUntilDestroyed())
      .subscribe((p) => this.store.applyRoute(p.get('liga'), p.get('temporada'), p.get('pagina')));

    // Estado → URL, solo en el navegador.
    effect(() => {
      if (!this.isBrowser || !this.store.ready()) return;
      const { league, season, page } = this.store.filters();
      const liga = league == null ? 'todas' : String(league);
      const temporada = season == null ? 'todas' : String(season);
      const pagina = page > 1 ? String(page) : null;
      untracked(() => {
        const q = this.route.snapshot.queryParamMap;
        if (q.get('liga') === liga && q.get('temporada') === temporada && q.get('pagina') === pagina) return;
        this.router.navigate([], {
          relativeTo: this.route,
          queryParams: { liga, temporada, pagina },
          queryParamsHandling: 'merge',
          replaceUrl: true,
        });
      });
    });
  }

  /** "Premier League · 2026/27", "Todas las ligas · todas las temporadas"… */
  protected readonly scopeLabel = computed(() => {
    const league = this.store.league()?.name ?? 'Todas las ligas';
    const season = this.store.filters().season;
    const option = this.store.seasonOptions().find((o) => o.year === season);
    const seasonText = season == null ? 'todas las temporadas' : (option?.label ?? String(season));
    return `${league} · ${seasonText}`;
  });

  /** "en esta liga" o "en estas ligas", para los estados vacíos. */
  protected readonly scopeWhere = computed(() =>
    this.store.filters().league == null ? 'en estas ligas' : 'en esta liga',
  );

  protected onLeague(league: number | null): void {
    this.store.setLeague(league);
  }

  protected onSeason(select: HTMLSelectElement): void {
    this.store.setSeason(select.value === 'todas' ? null : Number(select.value));
  }

  protected goToPage(page: number): void {
    this.store.setPage(page);
    // Si el inicio de la lista quedó arriba de la vista, la lleva a él.
    const win = this.document.defaultView;
    const target = this.document.getElementById('journal-list-title');
    if (!this.isBrowser || !win || !target || target.getBoundingClientRect().top >= 0) return;
    const reduce = win.matchMedia('(prefers-reduced-motion: reduce)').matches;
    target.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
  }
}
