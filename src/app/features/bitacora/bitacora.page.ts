import { DOCUMENT, isPlatformBrowser } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, effect, inject, PLATFORM_ID, signal, untracked } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { LeagueTabsComponent } from '../cartelera/components/league-tabs/league-tabs.component';
import { JournalGroup } from '../../core/models';
import { JournalListComponent, journalSectionTitleId } from './components/journal-list/journal-list.component';
import { JournalSummaryComponent } from './components/journal-summary/journal-summary.component';
import { EstimateNoticeComponent } from '../../shared/components/estimate-notice/estimate-notice.component';
import { JournalMarketsViewComponent } from './markets/journal-markets-view.component';
import { JOURNAL_GROUPS, JournalStore } from './journal.store';

/**
 * Bitácora: pronósticos guardados antes de cada partido, su resultado y cómo les fue
 * frente al mercado, en dos secciones: "Próximos" y "Terminados", cada una con su paginación.
 * Liga, temporada y la página de cada sección van en la URL.
 * Con ?vista=mercados muestra la bitácora de todos los mercados (JournalMarketsViewComponent).
 */
@Component({
  selector: 'app-bitacora-page',
  imports: [
    RouterLink,
    LeagueTabsComponent,
    JournalSummaryComponent,
    JournalListComponent,
    JournalMarketsViewComponent,
    EstimateNoticeComponent,
  ],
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

  protected readonly groups = JOURNAL_GROUPS;
  /** 1x2: pronósticos previos del resultado. mercados: todos los mercados del modelo. */
  protected readonly view = signal<'1x2' | 'mercados'>('1x2');

  constructor() {
    // URL → estado: ?liga=39|todas&temporada=2026|todas&proximos=2&terminados=3 (también con atrás/adelante).
    // Se suscribe en el constructor para que el servidor ya pida los datos del primer render.
    this.route.queryParamMap.pipe(takeUntilDestroyed()).subscribe((p) => {
      this.view.set(p.get('vista') === 'mercados' ? 'mercados' : '1x2');
      // La vista Mercados lee la URL por su cuenta; aquí solo se carga el 1X2 cuando se ve.
      if (this.view() === '1x2') {
        this.store.applyRoute(p.get('liga'), p.get('temporada'), p.get('proximos'), p.get('terminados'));
      }
    });

    // Estado → URL, solo en el navegador. Las páginas solo aparecen desde la 2.
    effect(() => {
      if (!this.isBrowser || !this.store.ready() || this.view() !== '1x2') return;
      const { league, season, upcoming, finished } = this.store.filters();
      const params: Record<string, string | null> = {
        liga: league == null ? 'todas' : String(league),
        temporada: season == null ? 'todas' : String(season),
        proximos: upcoming > 1 ? String(upcoming) : null,
        terminados: finished > 1 ? String(finished) : null,
      };
      untracked(() => {
        const q = this.route.snapshot.queryParamMap;
        if (Object.entries(params).every(([key, value]) => q.get(key) === value) && !q.has('pagina')) return;
        this.router.navigate([], {
          relativeTo: this.route,
          // pagina: parámetro anterior a las dos secciones; se quita si llega en un enlace viejo.
          queryParams: { ...params, pagina: null },
          queryParamsHandling: 'merge',
          replaceUrl: true,
        });
      });
    });
  }

  /** Parámetros para cambiar de vista: conserva liga y temporada; las páginas vuelven a la 1. */
  protected viewParams(view: '1x2' | 'mercados'): Record<string, string | null> {
    return { vista: view === 'mercados' ? 'mercados' : null, proximos: null, terminados: null, mercado: null };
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

  protected goToPage(group: JournalGroup, page: number): void {
    this.store.setPage(group, page);
    // Si el inicio de la sección quedó arriba de la vista, la lleva a él.
    const win = this.document.defaultView;
    const target = this.document.getElementById(journalSectionTitleId(group));
    if (!this.isBrowser || !win || !target || target.getBoundingClientRect().top >= 0) return;
    const reduce = win.matchMedia('(prefers-reduced-motion: reduce)').matches;
    target.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
  }
}
