import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { Subscription } from 'rxjs';
import { JournalMarketsSummary, PerformanceResponse } from '../../core/models';
import { EventsService } from '../../core/services/events.service';
import { errorMessage } from '../../core/state/board.store';
import { CatalogStore } from '../../core/state/catalog.store';
import { EstimateNoticeComponent } from '../../shared/components/estimate-notice/estimate-notice.component';
import { MxDateTimePipe } from '../../shared/pipes/mx-date-time.pipe';
import { CalibrationChartComponent } from '../bitacora/markets/calibration-chart.component';
import { LeagueTabsComponent } from '../cartelera/components/league-tabs/league-tabs.component';
import { CiDiffChartComponent, CiRow } from './components/ci-diff-chart.component';
import { GroupedBarsChartComponent } from './components/grouped-bars-chart.component';
import { NewMarketsComponent } from './components/new-markets.component';
import { WeeklyLineChartComponent } from './components/weekly-line-chart.component';
import {
  disagreementConclusion,
  fmt3,
  fromHistBins,
  fromLiveBins,
  histBars,
  histDisagreement,
  histFavorite,
  liveBars,
  liveFavorite,
  matchesText,
  oneXTwoBlock,
  pct,
  seasonRows,
  signed3,
  summaryCards,
  weekPoints,
} from './performance-view';

/** Periodos del desacuerdo histórico que se pueden elegir. */
const PERIODS = [
  { key: '2023-2025', label: '2023 a 2025' },
  { key: '2025', label: 'Solo 2025 (prueba final)' },
] as const;
type PeriodKey = (typeof PERIODS)[number]['key'];

/** Orden de las definiciones del glosario (las demás van después, en el orden del backend). */
const GLOSSARY_ORDER = ['log_loss', 'brier', 'acierto', 'calibracion', 'intervalo_de_confianza', 'desacuerdo', 'mercado', 'walk_forward', 'referencia_historica'];

/**
 * Diferencias técnicas de la bitácora contra el histórico (definitions del backend).
 * forecastTiming no va aquí: se muestra en la lista de diferencias (ver forecastTiming()).
 */
const LIVE_TECH_KEYS = ['market', 'scope', 'withoutMarket', 'comparison', 'noIntervals', 'weekly'];

/**
 * Desempeño del modelo: /desempeno?liga=262.
 * Datos de GET /api/performance?league=… (evaluación histórica 2023–2025 contra el mercado
 * y desempeño real de la bitácora) y de GET /api/journal/markets/summary?league=… para el
 * acierto real de los mercados nuevos. El mensaje principal es honesto: el mercado de
 * apuestas es mejor que el modelo, y cuando el modelo se aleja mucho de él se equivoca más.
 */
@Component({
  selector: 'app-desempeno-page',
  imports: [
    RouterLink,
    MxDateTimePipe,
    LeagueTabsComponent,
    EstimateNoticeComponent,
    CalibrationChartComponent,
    CiDiffChartComponent,
    GroupedBarsChartComponent,
    WeeklyLineChartComponent,
    NewMarketsComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './desempeno.page.html',
  styleUrl: './desempeno.page.css',
})
export class DesempenoPage {
  private readonly api = inject(EventsService);
  private readonly catalog = inject(CatalogStore);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private loadSub?: Subscription;
  private summarySub?: Subscription;

  protected readonly leagues = this.catalog.leagues;
  protected readonly periods = PERIODS;
  protected readonly f3 = fmt3;
  protected readonly s3 = signed3;
  protected readonly p = pct;
  protected readonly matches = matchesText;

  protected readonly league = signal<number | null>(null);
  protected readonly data = signal<PerformanceResponse | null>(null);
  protected readonly loading = signal(true);
  protected readonly error = signal<string | null>(null);

  protected readonly summary = signal<JournalMarketsSummary | null>(null);
  protected readonly summaryError = signal(false);

  protected readonly period = signal<PeriodKey>('2023-2025');
  /** Fuente de la gráfica de calibración: una temporada del histórico o 'live'; null = la prueba final. */
  protected readonly calSource = signal<number | 'live' | null>(null);

  constructor() {
    this.catalog.loadLeagues().pipe(takeUntilDestroyed()).subscribe({ error: () => undefined });
    // URL → estado. En el constructor, para que el servidor ya pida los datos del primer render.
    this.route.queryParamMap.pipe(takeUntilDestroyed()).subscribe((q) => {
      const liga = q.get('liga');
      const next = liga && /^\d+$/.test(liga) ? Number(liga) : null;
      if (next !== this.league() || (!this.data() && !this.loadSub)) {
        this.league.set(next);
        this.load();
      }
    });
  }

  // ----------------------------------------------------------------- generales

  protected readonly stale = computed(() => this.loading() && this.data() !== null);
  protected readonly hist = computed(() => this.data()?.historical ?? null);
  protected readonly status = computed(() => this.data()?.historicalStatus ?? null);
  protected readonly live = computed(() => this.data()?.live ?? null);

  protected readonly leagueName = computed(() => {
    const id = this.league();
    if (id == null) return 'las seis ligas';
    return (
      this.leagues()?.find((l) => l.apiFootballId === id)?.name ??
      this.live()?.leagues.find((l) => l.league.id === id)?.league.name ??
      'esta liga'
    );
  });

  // ----------------------------------------------------------------- 1. resumen

  private readonly block = computed(() => oneXTwoBlock(this.hist(), this.league()));
  private readonly dis3 = computed(() => histDisagreement(this.hist(), '2023-2025', this.league()));

  protected readonly cards = computed(() => {
    const d = this.data();
    return d ? summaryCards(d, this.block(), this.dis3()) : [];
  });

  // ----------------------------------------------------------------- 2. temporadas

  protected readonly seasons = computed(() => seasonRows(this.block()));
  protected readonly seasonsNote = computed(() => this.hist()?.notas_temporadas ?? null);

  protected readonly ciRows = computed<CiRow[]>(() =>
    this.seasons().map((s) => ({
      key: s.season,
      label: String(s.season),
      // Corta en la gráfica; la etiqueta completa está en la tabla de arriba.
      sub: s.isSelection ? 'Selección' : s.tag,
      mean: s.diff?.media ?? null,
      lo: s.diff?.desde ?? null,
      hi: s.diff?.hasta ?? null,
    })),
  );

  // ----------------------------------------------------------------- 3. desacuerdo

  private readonly disPeriod = computed(() => histDisagreement(this.hist(), this.period(), this.league()));
  protected readonly histBarsV = computed(() => histBars(this.disPeriod()));
  protected readonly histFav = computed(() => histFavorite(this.disPeriod()));
  protected readonly histConclusion = computed(() => disagreementConclusion(this.histBarsV()));
  protected readonly histDisMatches = computed(() => this.disPeriod()?.partidos ?? 0);
  protected readonly histDisMean = computed(() => this.disPeriod()?.desacuerdo_medio_puntos ?? null);
  protected readonly periodLabel = computed(() => PERIODS.find((x) => x.key === this.period())?.label ?? '');

  protected readonly liveBarsV = computed(() => liveBars(this.live()?.disagreement.groups ?? []));
  protected readonly liveConclusion = computed(() =>
    disagreementConclusion(this.liveBarsV(), this.live()?.lowSample ?? true),
  );
  protected readonly liveFav = computed(() => {
    const l = this.live();
    return l ? liveFavorite(l.disagreement.differentFavorite) : null;
  });

  // ----------------------------------------------------------------- 4. bitácora real

  protected readonly weeks = computed(() => {
    const d = this.data();
    return d ? weekPoints(d) : [];
  });

  protected readonly liveTech = computed(() => {
    const defs = this.data()?.definitions ?? {};
    return LIVE_TECH_KEYS.map((k) => defs[k]).filter((d): d is { title: string; text: string } => !!d);
  });

  /**
   * Qué pronóstico califica la bitácora (definitions.forecastTiming del backend). Se toma del
   * backend para que no se desactualice; el título pierde el «(diferencia con el histórico)»
   * porque la lista ya está bajo «En qué se diferencia del histórico».
   */
  protected readonly forecastTiming = computed(() => {
    const d = this.data()?.definitions?.['forecastTiming'];
    if (!d?.text) return null;
    return { title: d.title.replace(/\s*\(diferencia con el histórico\)\s*$/i, ''), text: d.text };
  });

  /** Ligas de la bitácora (solo con Todas). */
  protected readonly liveLeagues = computed(() => (this.league() == null ? (this.live()?.leagues ?? []) : []));

  // ----------------------------------------------------------------- 5. calibración

  protected readonly calOptions = computed(() => {
    const opts: { key: number | 'live'; label: string }[] = (this.block()?.temporadas ?? [])
      .filter((s) => s.calibracion?.modelo?.length)
      .map((s) => ({
        key: s.temporada,
        label: s.rol === 'prueba_final' ? `${s.temporada} · prueba final` : String(s.temporada),
      }));
    opts.push({ key: 'live', label: 'Bitácora real' });
    return opts;
  });

  protected readonly calActive = computed<number | 'live'>(() => {
    const opts = this.calOptions();
    const want = this.calSource();
    if (want != null && opts.some((o) => o.key === want)) return want;
    const final = this.block()?.temporadas.find((s) => s.rol === 'prueba_final' && s.calibracion?.modelo?.length);
    return final?.temporada ?? 'live';
  });

  protected readonly calView = computed(() => {
    const src = this.calActive();
    const l = this.live();
    if (src === 'live') {
      return {
        model: fromLiveBins(l?.calibration.model ?? []),
        market: fromLiveBins(l?.calibration.market ?? []),
        low: l?.lowSample ?? true,
        note: `Bitácora real: ${matchesText(l?.calibration.matches ?? 0)} con momio (3 probabilidades por partido).`,
        label: 'bitácora real',
      };
    }
    const s = this.block()?.temporadas.find((x) => x.temporada === src);
    const optimistic = s?.rol === 'seleccion' ? ' Temporada usada para elegir parámetros: algo optimista.' : '';
    return {
      model: fromHistBins(s?.calibracion?.modelo),
      market: fromHistBins(s?.calibracion?.mercado),
      low: false,
      note: `Temporada ${src}: ${matchesText(s?.partidos_con_mercado ?? 0)} con momio de cierre.${optimistic}`,
      label: `temporada ${src}`,
    };
  });

  /**
   * Rangos con más desvío entre lo que dijo el modelo y lo que pasó (con 20 casos o más),
   * junto al mercado en el mismo rango. Para el panel al lado de la gráfica.
   */
  protected readonly calDeviations = computed(() => {
    const { model, market } = this.calView();
    return model
      .map((b, i) => ({ b, m: market[i] }))
      .filter(({ b }) => b.cases >= 20 && b.predicted != null && b.observed != null)
      .map(({ b, m }) => ({
        range: b.range,
        said: pct(b.predicted),
        happened: pct(b.observed),
        // Con los mismos redondeos que se muestran, para que la resta cuadre a la vista.
        gap: Math.round(b.observed! * 100) - Math.round(b.predicted! * 100),
        cases: b.cases,
        market: m?.cases && m.predicted != null && m.observed != null ? `${pct(m.predicted)} → ${pct(m.observed)}` : null,
      }))
      .sort((a, c) => Math.abs(c.gap) - Math.abs(a.gap))
      .slice(0, 3);
  });

  // ----------------------------------------------------------------- 6. mercados nuevos

  protected readonly newMarkets = computed(() => this.hist()?.mercados_nuevos ?? null);
  protected readonly marketCols = computed(() => {
    const id = this.league();
    const ligas = this.hist()?.ligas ?? [];
    return ligas
      .filter((l) => id == null || l.api_football_id === id)
      .map((l) => ({ id: l.api_football_id, name: l.liga }));
  });

  // ----------------------------------------------------------------- 7. glosario

  protected readonly glossary = computed(() => {
    const h = this.hist()?.definiciones;
    if (h && Object.keys(h).length) {
      const keys = [...GLOSSARY_ORDER.filter((k) => h[k]), ...Object.keys(h).filter((k) => !GLOSSARY_ORDER.includes(k))];
      return keys.map((k) => ({ key: k, title: h[k].titulo, text: h[k].texto }));
    }
    // Sin histórico: las definiciones de la sección live.
    const defs = this.data()?.definitions ?? {};
    return ['formulas', 'calibration', 'disagreement', 'lowSample']
      .filter((k) => defs[k])
      .map((k) => ({ key: k, title: defs[k]!.title, text: defs[k]!.text }));
  });

  // ----------------------------------------------------------------- acciones

  protected setLeague(league: number | null): void {
    this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { liga: league == null ? null : String(league) },
      queryParamsHandling: 'merge',
      replaceUrl: true,
    });
  }

  protected setPeriod(key: PeriodKey): void {
    this.period.set(key);
  }

  protected setCal(key: number | 'live'): void {
    this.calSource.set(key);
  }

  protected retry(): void {
    this.load();
  }

  private load(): void {
    const league = this.league();
    this.loadSub?.unsubscribe();
    this.loading.set(true);
    this.error.set(null);
    this.loadSub = this.api.getPerformance(league).subscribe({
      next: (d) => {
        this.data.set(d);
        this.loading.set(false);
      },
      error: (err: unknown) => {
        this.data.set(null);
        this.loading.set(false);
        this.error.set(errorMessage(err, 'el desempeño del modelo'));
      },
    });

    // Acierto real de los mercados nuevos: aparte, para que su error no tumbe la página.
    this.summarySub?.unsubscribe();
    this.summary.set(null);
    this.summaryError.set(false);
    this.summarySub = this.api.getJournalMarketsSummary({ league, season: null, market: null }).subscribe({
      next: (s) => this.summary.set(s),
      error: () => this.summaryError.set(true),
    });
  }
}
