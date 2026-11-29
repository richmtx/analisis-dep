import { DOCUMENT, isPlatformBrowser } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  ElementRef,
  inject,
  Injector,
  PLATFORM_ID,
  signal,
  viewChild,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Title } from '@angular/platform-browser';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { catchError, combineLatest, forkJoin, of, Subscription } from 'rxjs';
import { Competitor, DailyBoard, FullAnalysis, SportEvent } from '../../core/models';
import { EventsService } from '../../core/services/events.service';
import { errorMessage } from '../../core/state/board.store';
import { isIsoDate, toLongMexicoDate } from '../../core/utils/date';
import { disagreementText, EDGE_HELP, hasMarket, hasModel, largestEdge } from '../../core/utils/edge';
import {
  decidingScore,
  forecastOrigin,
  isOffState,
  marketSourceText,
  outcomeOf,
  regulationNote,
  resultSentence,
  scoreText,
} from '../../core/utils/match-status';
import { HeadToHeadComponent } from '../cartelera/components/head-to-head/head-to-head.component';
import { RecentFormComponent } from '../cartelera/components/recent-form/recent-form.component';
import { ForecastOriginComponent } from '../../shared/components/forecast-origin/forecast-origin.component';
import { MatchStatusComponent } from '../../shared/components/match-status/match-status.component';
import { OutcomeBarComponent, toTriple } from '../../shared/components/outcome-bar/outcome-bar.component';
import { MxDateTimePipe } from '../../shared/pipes/mx-date-time.pipe';
import { MxTimePipe } from '../../shared/pipes/mx-time.pipe';
import { GoalMarketsComponent } from './components/goal-markets.component';
import { LineupsComponent } from './components/lineups.component';
import { MarketHistoryComponent } from './components/market-history.component';
import { MatchTimelineComponent } from './components/match-timeline.component';
import { ScoreMatrixComponent } from './components/score-matrix.component';
import { StandingsTableComponent } from './components/standings-table.component';
import { TeamStatsComponent } from './components/team-stats.component';
import { VersusBarsComponent, versusRow, VersusRow } from './components/versus-bars.component';
import { marketsUnavailableText, MatchTab, pctText, TAB_LABELS } from './partido-format';

/**
 * Análisis completo de un partido: /partido/:id?liga=39&fecha=2026-11-28&tab=equipos.
 * Los datos salen de GET /api/fixtures/:id/full. El encabezado (equipos, estado, marcador,
 * liga, ronda, estadio) sale de la cartelera de ese día (GET /api/board), porque /full no lo
 * trae; liga y fecha también sirven para "Volver a la cartelera". Sin ellas, la página se
 * muestra igual con un encabezado reducido.
 * Las pestañas siguen el patrón de ARIA; la elegida va en la URL (?tab=).
 */
@Component({
  selector: 'app-partido-page',
  imports: [
    RouterLink,
    MxTimePipe,
    MxDateTimePipe,
    MatchStatusComponent,
    ForecastOriginComponent,
    OutcomeBarComponent,
    ScoreMatrixComponent,
    GoalMarketsComponent,
    StandingsTableComponent,
    TeamStatsComponent,
    RecentFormComponent,
    HeadToHeadComponent,
    MarketHistoryComponent,
    VersusBarsComponent,
    LineupsComponent,
    MatchTimelineComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './partido.page.html',
  styleUrl: './partido.page.css',
})
export class PartidoPage {
  private readonly api = inject(EventsService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly title = inject(Title);
  private readonly document = inject(DOCUMENT);
  private readonly injector = inject(Injector);
  private readonly isBrowser = isPlatformBrowser(inject(PLATFORM_ID));
  private loadSub?: Subscription;
  private loadedKey: string | null = null;
  private readonly anchor = viewChild<ElementRef<HTMLElement>>('anchor');

  protected readonly edgeHelp = EDGE_HELP;
  protected readonly tabLabels = TAB_LABELS;

  protected readonly id = signal<string>('');
  protected readonly liga = signal<number | null>(null);
  protected readonly fecha = signal<string | null>(null);
  private readonly tabParam = signal<string | null>(null);

  protected readonly full = signal<FullAnalysis | null>(null);
  protected readonly board = signal<DailyBoard | null>(null);
  protected readonly loading = signal(true);
  protected readonly notFound = signal(false);
  protected readonly error = signal<string | null>(null);
  /** Momento en que llegaron los datos: base de "capturado hace…". */
  protected readonly receivedAt = signal(Date.now());

  constructor() {
    // URL → estado. Se suscribe en el constructor para que el servidor ya pida los datos.
    combineLatest([this.route.paramMap, this.route.queryParamMap])
      .pipe(takeUntilDestroyed())
      .subscribe(([params, query]) => {
        const id = params.get('id') ?? '';
        const ligaText = query.get('liga');
        const liga = ligaText && /^\d+$/.test(ligaText) ? Number(ligaText) : null;
        const fechaText = query.get('fecha');
        const fecha = isIsoDate(fechaText) ? fechaText : null;
        this.tabParam.set(query.get('tab'));
        // Cambiar de pestaña no vuelve a pedir datos: solo id, liga o fecha.
        const key = `${id}|${liga}|${fecha}`;
        if (key === this.loadedKey) return;
        this.loadedKey = key;
        this.id.set(id);
        this.liga.set(liga);
        this.fecha.set(fecha);
        this.load();
      });

    // Título del navegador con los equipos.
    effect(() => {
      const names = this.names();
      if (this.full() && names.known) this.title.setTitle(`${names.home} vs ${names.away} · analisis-dep`);
      else if (this.notFound()) this.title.setTitle('Partido no encontrado · analisis-dep');
    });
  }

  protected retry(): void {
    this.load();
  }

  private load(): void {
    this.loadSub?.unsubscribe();
    const id = this.id();
    this.notFound.set(false);
    this.error.set(null);
    if (!/^\d+$/.test(id)) {
      this.full.set(null);
      this.loading.set(false);
      this.notFound.set(true);
      return;
    }
    this.loading.set(true);
    const liga = this.liga();
    const fecha = this.fecha();
    this.loadSub = forkJoin({
      full: this.api.getFull(id),
      // El encabezado es opcional: si falla la cartelera, la página se muestra igual.
      board: liga != null && fecha ? this.api.getBoard(liga, fecha).pipe(catchError(() => of(null))) : of(null),
    }).subscribe({
      next: ({ full, board }) => {
        this.full.set(full);
        this.board.set(board);
        this.receivedAt.set(Date.now());
        this.loading.set(false);
      },
      error: (err: unknown) => {
        this.full.set(null);
        this.board.set(null);
        this.loading.set(false);
        if (err instanceof HttpErrorResponse && err.status === 404) this.notFound.set(true);
        else this.error.set(errorMessage(err, 'el análisis del partido'));
      },
    });
  }

  // ---------- Encabezado ----------

  /** Partido tal como lo muestra la cartelera de ese día (equipos, estado, marcador…). */
  protected readonly event = computed<SportEvent | null>(
    () => this.board()?.events.find((e) => e.id === this.id()) ?? null,
  );

  /** "Premier League · Jornada 12". */
  protected readonly competitionText = computed(() => {
    const b = this.board();
    if (!b || !this.event()) return null;
    return b.round ? `${b.competition} · ${b.round}` : b.competition;
  });

  /** Nombres e ids de los equipos: de la cartelera o, sin ella, de la tabla de posiciones. */
  protected readonly names = computed(() => {
    const ev = this.event();
    if (ev) return { home: ev.home.name, away: ev.away.name, homeId: ev.home.id, awayId: ev.away.id, known: true };
    const rows = this.full()?.standings?.rows ?? [];
    const h = rows.find((r) => r.highlight === 'home');
    const a = rows.find((r) => r.highlight === 'away');
    return {
      home: h?.team.name ?? 'Local',
      away: a?.team.name ?? 'Visitante',
      homeId: h ? String(h.team.id) : null,
      awayId: a ? String(a.team.id) : null,
      known: !!h && !!a,
    };
  });

  protected readonly homeComp = computed<Competitor>(() => {
    const n = this.names();
    return this.event()?.home ?? { id: n.homeId ?? 'home', name: n.home, shortName: n.home };
  });
  protected readonly awayComp = computed<Competitor>(() => {
    const n = this.names();
    return this.event()?.away ?? { id: n.awayId ?? 'away', name: n.away, shortName: n.away };
  });

  protected readonly dateText = computed(() => {
    const ev = this.event();
    return ev ? toLongMexicoDate(ev.startTime) : null;
  });

  protected readonly score = computed(() => {
    const ev = this.event();
    if (!ev?.score || ev.status.state === 'scheduled') return null;
    return { text: scoreText(ev.score), home: ev.score.home, away: ev.score.away, note: regulationNote(ev.score) };
  });

  protected readonly result = computed(() => {
    const ev = this.event();
    return ev?.status.state === 'finished' && ev.score ? outcomeOf(ev.score) : null;
  });

  protected readonly resultText = computed(() => {
    const r = this.result();
    const n = this.names();
    return r ? resultSentence(r, n.home, n.away) : null;
  });

  /** Marcador al minuto 90 para marcar la celda real del mapa de marcadores. */
  protected readonly actualScore = computed(() => {
    const ev = this.event();
    return ev?.status.state === 'finished' && ev.score ? decidingScore(ev.score) : null;
  });

  protected readonly off = computed(() => {
    const ev = this.event();
    return !!ev && isOffState(ev.status.state);
  });

  private readonly probabilities = computed(() => this.full()?.probabilities ?? this.event()?.probabilities ?? []);
  protected readonly modelOk = computed(() => hasModel(this.probabilities()));
  protected readonly marketOk = computed(() => hasMarket(this.probabilities()));
  protected readonly model = computed(() => toTriple(this.probabilities(), (p) => p.model));
  protected readonly marketProbs = computed(() => toTriple(this.probabilities(), (p) => p.market));

  /** "Pinnacle · capturado hace 1 día" y su hora exacta. */
  protected readonly market = computed(() => {
    const source = this.full()?.marketSource ?? this.event()?.marketSource ?? null;
    if (!source || !this.marketOk()) return null;
    return {
      text: marketSourceText(source, this.receivedAt()),
      capturedAt: source.kind === 'snapshot' ? source.capturedAt : null,
    };
  });

  /** "Pronóstico previo", "Calculado después del inicio…" o "Datos históricos". */
  protected readonly originKind = computed(() => {
    const ev = this.event();
    if (!ev || this.off() || !this.modelOk()) return null;
    if (ev.hasPreMatchPrediction === true) return 'saved' as const;
    return forecastOrigin(ev.status.state, ev.hasPreMatchPrediction)?.kind ?? null;
  });

  protected readonly disagreement = computed(() => {
    if (!this.modelOk() || !this.marketOk()) return null;
    const edge = largestEdge(this.probabilities());
    return edge ? disagreementText(edge, { home: this.homeComp(), away: this.awayComp() }) : null;
  });

  // ---------- Pestañas ----------

  /** "Partido" solo si el partido ya empezó o terminó. */
  protected readonly tabs = computed<MatchTab[]>(() => {
    const ev = this.event();
    const started = ev ? ev.status.state === 'live' || ev.status.state === 'finished' : !!this.full()?.match;
    return started ? ['pronostico', 'equipos', 'mercado', 'partido'] : ['pronostico', 'equipos', 'mercado'];
  });

  protected readonly tab = computed<MatchTab>(() => {
    const wanted = this.tabParam() as MatchTab | null;
    return wanted && this.tabs().includes(wanted) ? wanted : 'pronostico';
  });

  /** Pestaña con tabindex 0 (tabindex itinerante). */
  protected readonly focusTab = signal<MatchTab | null>(null);

  protected selectTab(tab: MatchTab, focus = false): void {
    if (focus) this.focusTab.set(tab);
    if (tab !== this.tab()) {
      this.router.navigate([], {
        relativeTo: this.route,
        queryParams: { tab: tab === 'pronostico' ? null : tab },
        queryParamsHandling: 'merge',
        replaceUrl: true,
      });
    }
    this.keepTabsInView();
  }

  protected onTabKeydown(event: KeyboardEvent): void {
    const tabs = this.tabs();
    const current = tabs.indexOf(this.focusTab() ?? this.tab());
    let next: number;
    switch (event.key) {
      case 'ArrowRight': next = (current + 1) % tabs.length; break;
      case 'ArrowLeft': next = (current - 1 + tabs.length) % tabs.length; break;
      case 'Home': next = 0; break;
      case 'End': next = tabs.length - 1; break;
      default: return;
    }
    event.preventDefault();
    const tab = tabs[next];
    this.selectTab(tab, true);
    afterNextRender(() => this.document.getElementById(`ptab-${tab}`)?.focus(), { injector: this.injector });
  }

  /**
   * Sin brincos: si la barra de pestañas (fija arriba) ya se despegó de su lugar, la página
   * vuelve justo a ella al cambiar de pestaña, y el contenedor de paneles tiene una altura
   * mínima de una pantalla, así el navegador no recorta el desplazamiento.
   */
  private keepTabsInView(): void {
    const anchor = this.anchor()?.nativeElement;
    const win = this.document.defaultView;
    if (!this.isBrowser || !anchor || !win) return;
    const top = anchor.getBoundingClientRect().top;
    if (top < 0) win.scrollBy({ top, behavior: 'auto' });
  }

  // ---------- Contenido de las pestañas ----------

  protected readonly markets = computed(() => {
    const dc = this.full()?.dixonColesMarkets;
    return dc?.available ? dc : null;
  });

  protected readonly marketsReason = computed(() => {
    const dc = this.full()?.dixonColesMarkets;
    return dc && !dc.available ? marketsUnavailableText(dc.reason) : null;
  });

  protected readonly expectedText = computed(() => {
    const e = this.full()?.expected;
    return e ? `${e.home.toFixed(1)} – ${e.away.toFixed(1)}` : null;
  });

  protected readonly likelyScores = computed(() =>
    (this.full()?.likelyScores ?? []).slice(0, 4).map((s) => ({ ...s, text: pctText(s.probability) })),
  );

  protected readonly matchStatsRows = computed<VersusRow[]>(() => {
    const s = this.full()?.match?.statistics;
    if (!s) return [];
    const int = (v: number) => String(Math.round(v));
    const rows: VersusRow[] = [
      versusRow('possession', 'Posesión', s.home.possession, s.away.possession, (v) => `${Math.round(v)} %`, { percent: true }),
      versusRow('xg', 'xG (goles esperados)', s.home.expectedGoals, s.away.expectedGoals, (v) => v.toFixed(2)),
      versusRow('shots', 'Tiros', s.home.shotsTotal, s.away.shotsTotal, int),
      versusRow('onGoal', 'Tiros a puerta', s.home.shotsOnGoal, s.away.shotsOnGoal, int),
      versusRow('offGoal', 'Tiros desviados', s.home.shotsOffGoal, s.away.shotsOffGoal, int),
      versusRow('blocked', 'Tiros bloqueados', s.home.shotsBlocked, s.away.shotsBlocked, int),
      versusRow('corners', 'Córners', s.home.corners, s.away.corners, int),
      versusRow('fouls', 'Faltas', s.home.fouls, s.away.fouls, int),
      versusRow('offsides', 'Fueras de lugar', s.home.offsides, s.away.offsides, int),
      versusRow('yellow', 'Tarjetas amarillas', s.home.yellowCards, s.away.yellowCards, int),
      versusRow('red', 'Tarjetas rojas', s.home.redCards, s.away.redCards, int),
      versusRow('saves', 'Atajadas', s.home.saves, s.away.saves, int),
      versusRow('passes', 'Pases', s.home.passesTotal, s.away.passesTotal, int),
      versusRow('passesOk', 'Pases precisos', s.home.passesAccurate, s.away.passesAccurate, int),
    ];
    return rows.filter((r) => r.home !== '—' || r.away !== '—');
  });

  /** Parámetros para volver a la misma liga y fecha de la cartelera. */
  protected readonly backParams = computed(() => {
    const liga = this.liga();
    const fecha = this.fecha();
    return liga != null && fecha ? { liga, fecha } : {};
  });
}
