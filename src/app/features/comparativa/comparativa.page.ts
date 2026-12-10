import { HttpErrorResponse } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router } from '@angular/router';
import { catchError, of, Subscription, switchMap } from 'rxjs';
import { environment } from '../../../environments/environment';
import {
  CompareFormEntry,
  CompareLast,
  CompareResponse,
  CompareSplit,
  CompareTeamsResponse,
  CompareTeamView,
  DailyBoard,
  FormResult,
} from '../../core/models';
import { EventsService } from '../../core/services/events.service';
import { errorMessage } from '../../core/state/board.store';
import { CatalogStore } from '../../core/state/catalog.store';
import { toLongMexicoDate, toMexicoTime, toShortMexicoDate, todayInMexico } from '../../core/utils/date';
import { EstimateNoticeComponent } from '../../shared/components/estimate-notice/estimate-notice.component';
import { FormChipComponent } from '../../shared/components/form-chip/form-chip.component';
import { MxDateTimePipe } from '../../shared/pipes/mx-date-time.pipe';
import { LeagueTabsComponent } from '../cartelera/components/league-tabs/league-tabs.component';
import {
  isLast,
  LAST_OPTIONS,
  modelFlags,
  num,
  playoffWord,
  Side,
  SPLIT_OPTIONS,
  statRows,
  strengthRows,
  TREND_OPTIONS,
  TrendKey,
  trendView,
  XG_VARIANTS,
  XgVariant,
} from './compare-view';
import { MirrorBarsComponent } from './components/mirror-bars.component';
import { TeamPickerComponent } from './components/team-picker.component';
import { TrendChartComponent } from './components/trend-chart.component';

const RESULT_CODE: Record<'G' | 'E' | 'P', FormResult> = { G: 'W', E: 'D', P: 'L' };

/** Orden del glosario (definiciones del modelo que manda el backend). */
const GLOSSARY_KEYS = ['elo', 'attack', 'defense', 'expected_goals_vs_average', 'home_advantage', 'rank', 'cutoff'];

/** "2026-12-10" → "10 dic 2026" (mediodía en México, para que no cambie de día). */
const dayText = (day: string) => toShortMexicoDate(`${day}T12:00:00-06:00`);

const idParam = (v: string | null) => (v && /^\d+$/.test(v) ? Number(v) : null);

/**
 * Comparativa de dos equipos de la misma liga: /comparativa?liga=262&a=2295&b=2287&ultimos=5.
 * a y b son ids de API-Football; ta y tb (ids internos, los de la cartelera) se convierten
 * a a y b al cargar los equipos. Datos de GET /api/compare/teams y GET /api/compare.
 * No es un pronóstico: compara fuerza y estadísticas de cada equipo.
 */
@Component({
  selector: 'app-comparativa-page',
  imports: [
    MxDateTimePipe,
    LeagueTabsComponent,
    EstimateNoticeComponent,
    FormChipComponent,
    TeamPickerComponent,
    MirrorBarsComponent,
    TrendChartComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './comparativa.page.html',
  styleUrl: './comparativa.page.css',
})
export class ComparativaPage {
  private readonly api = inject(EventsService);
  private readonly catalog = inject(CatalogStore);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private teamsSub?: Subscription;
  private compareSub?: Subscription;
  private boardSub?: Subscription;

  protected readonly leagues = this.catalog.leagues;
  protected readonly lastOptions = LAST_OPTIONS;
  protected readonly splitOptions = SPLIT_OPTIONS;
  protected readonly trendOptions = TREND_OPTIONS;
  protected readonly xgVariants = XG_VARIANTS;
  protected readonly n = num;
  protected readonly shortDate = toShortMexicoDate;

  // ----------------------------------------------------------------- estado de la URL

  protected readonly league = signal<number>(environment.defaultLeagueId);
  protected readonly a = signal<number | null>(null);
  protected readonly b = signal<number | null>(null);
  protected readonly last = signal<CompareLast>('season');
  /** Ids internos (de /partido) pendientes de convertir a ids de API-Football. */
  private readonly internal = signal<{ a: number | null; b: number | null } | null>(null);

  // ----------------------------------------------------------------- datos

  protected readonly teams = signal<CompareTeamsResponse | null>(null);
  protected readonly teamsLoading = signal(true);
  protected readonly teamsError = signal<string | null>(null);

  protected readonly data = signal<CompareResponse | null>(null);
  protected readonly loading = signal(false);
  protected readonly fetchError = signal<string | null>(null);
  /** Pareja de la última petición ("liga|a|b"): si cambia, se muestra el esqueleto. */
  private loadedPair = '';

  protected readonly board = signal<DailyBoard | null>(null);
  protected readonly boardLoading = signal(false);

  // ----------------------------------------------------------------- vista local

  protected readonly split = signal<CompareSplit>('total');
  protected readonly trendKey = signal<TrendKey>('elo');
  protected readonly xgVariant = signal<XgVariant>('home_for');
  protected readonly formTab = signal<'league' | 'all'>('league');

  constructor() {
    this.catalog.loadLeagues().pipe(takeUntilDestroyed()).subscribe({ error: () => undefined });
    // URL → estado. En el constructor, para que el servidor ya pida los datos del primer render.
    this.route.queryParamMap.pipe(takeUntilDestroyed()).subscribe((q) => {
      const league = idParam(q.get('liga')) ?? environment.defaultLeagueId;
      const ultimos = q.get('ultimos');
      const leagueChanged = league !== this.league() || !this.teams();
      this.league.set(league);
      this.a.set(idParam(q.get('a')));
      this.b.set(idParam(q.get('b')));
      this.last.set(isLast(ultimos) ? ultimos : 'season');
      const ta = idParam(q.get('ta'));
      const tb = idParam(q.get('tb'));
      this.internal.set(ta != null || tb != null ? { a: ta, b: tb } : null);
      if (leagueChanged) this.loadTeams();
      else this.resolveInternal();
      this.loadCompare();
    });
  }

  // ----------------------------------------------------------------- generales

  protected readonly teamList = computed(() => this.teams()?.teams ?? []);
  protected readonly leagueName = computed(
    () =>
      this.teams()?.league.name ??
      this.leagues()?.find((l) => l.apiFootballId === this.league())?.name ??
      'esta liga',
  );

  protected readonly teamA = computed(() => this.teamList().find((t) => t.apiFootballId === this.a()) ?? null);
  protected readonly teamB = computed(() => this.teamList().find((t) => t.apiFootballId === this.b()) ?? null);
  protected readonly bothChosen = computed(() => this.a() != null && this.b() != null);

  /** Errores que se detectan sin pedir datos: mismo equipo dos veces o equipo de otra liga. */
  protected readonly choiceError = computed<{ title: string; text: string; side: Side | null } | null>(() => {
    const a = this.a();
    const b = this.b();
    if (a != null && a === b) {
      return {
        // El selector no deja elegirlo: solo llega así por una dirección escrita a mano.
        title: 'El mismo equipo está en los dos lados',
        text: 'La dirección trae el mismo equipo como A y como B. Para comparar deben ser distintos: elige otro en el selector del equipo B.',
        side: 'b',
      };
    }
    const t = this.teams();
    if (!t) return null;
    const ids = new Set(t.teams.map((x) => x.apiFootballId));
    const bad = [a, b].map((id, i) => (id != null && !ids.has(id) ? i : -1)).filter((i) => i >= 0);
    if (bad.length) {
      const which = bad.length === 2 ? 'Ninguno de los dos equipos' : `El equipo ${bad[0] === 0 ? 'A' : 'B'} no`;
      return {
        title: bad.length === 2 ? 'Los equipos no son de esta liga' : 'Ese equipo no es de esta liga',
        text: `${which} juega la temporada ${t.season.label} de ${t.league.name}. Los dos equipos deben ser de la misma liga: elige otro en el selector.`,
        side: bad.length === 2 ? null : bad[0] === 0 ? 'a' : 'b',
      };
    }
    return null;
  });

  protected readonly error = computed(() => (this.choiceError() ? null : this.fetchError()));
  protected readonly stale = computed(() => this.loading() && this.data() !== null);

  /** Datos ya cargados de la pareja elegida. */
  protected readonly d = computed(() => (this.bothChosen() && !this.choiceError() ? this.data() : null));
  protected readonly nameA = computed(() => this.d()?.teamA.team.name ?? this.teamA()?.name ?? 'Equipo A');
  protected readonly nameB = computed(() => this.d()?.teamB.team.name ?? this.teamB()?.name ?? 'Equipo B');

  // ----------------------------------------------------------------- estado inicial

  /** Próximo día con partidos de la liga (hoy si juega hoy). */
  protected readonly matchDay = computed(
    () => this.leagues()?.find((l) => l.apiFootballId === this.league())?.nextMatchDay?.date ?? null,
  );
  protected readonly isToday = computed(() => this.matchDay() === todayInMexico());
  protected readonly matchDayText = computed(() => {
    const day = this.matchDay();
    return day ? toLongMexicoDate(`${day}T12:00:00-06:00`) : null;
  });

  /** Partidos del día, con los ids de API-Football para elegirlos de un toque. */
  protected readonly quickMatches = computed(() => {
    const byId = new Map(this.teamList().map((t) => [String(t.id), t]));
    return (this.board()?.events ?? [])
      .map((e) => ({
        id: e.id,
        time: toMexicoTime(e.startTime),
        home: byId.get(e.home.id) ?? null,
        away: byId.get(e.away.id) ?? null,
        homeName: e.home.name,
        awayName: e.away.name,
      }))
      .filter((m) => m.home && m.away);
  });

  // ----------------------------------------------------------------- 1. encabezado

  protected formChips(t: CompareTeamView): FormResult[] {
    // Del más reciente al más antiguo, como los manda el backend y como la sección Forma.
    return t.form.league.map((f) => RESULT_CODE[f.result]);
  }

  // ----------------------------------------------------------------- 2. fuerza

  /** Fecha de corte del modelo con el formato del sitio: "10 dic 2026". */
  protected readonly cutoffText = computed(() => {
    const d = this.d();
    const day = d?.modelLeague?.league.cutoff_date ?? d?.modelStatus.date;
    return day ? dayText(day) : '—';
  });

  protected readonly nTeams = computed(() => this.d()?.modelLeague?.nTeams ?? this.teamList().length ?? null);
  protected readonly ratingA = computed(() => this.d()?.teamA.model?.rating ?? null);
  protected readonly ratingB = computed(() => this.d()?.teamB.model?.rating ?? null);
  protected readonly strength = computed(() => strengthRows(this.ratingA(), this.ratingB(), this.nTeams()));
  protected readonly hasModel = computed(() => !!this.d()?.modelStatus.available && !!(this.ratingA() || this.ratingB()));

  protected readonly flagsA = computed(() => {
    const d = this.d();
    return d ? modelFlags(d.teamA, d.modelLeague?.league.thresholds?.few_matches ?? null) : [];
  });
  protected readonly flagsB = computed(() => {
    const d = this.d();
    return d ? modelFlags(d.teamB, d.modelLeague?.league.thresholds?.few_matches ?? null) : [];
  });

  /** Equipo del lado que el modelo no trae. */
  protected readonly missingRating = computed(() => {
    const d = this.d();
    if (!d?.modelStatus.available) return [];
    return [d.teamA, d.teamB].filter((t) => t.model && !t.model.rating).map((t) => t.team.name);
  });

  protected readonly homeAdvantage = computed(() => {
    const ha = this.d()?.modelLeague?.league.home_advantage;
    if (!ha) return null;
    const mult = ha.dixon_coles_multiplier;
    const parts: string[] = [];
    if (mult != null) parts.push(`los goles esperados del local se multiplican por ${mult.toFixed(2)} (${Math.round((mult - 1) * 100)} % más que en cancha neutral)`);
    if (ha.elo_points != null) parts.push(`en Elo se suman ${Math.round(ha.elo_points)} puntos al local`);
    return parts.length ? parts.join(' y ') : null;
  });

  protected readonly hasHistory = computed(() => {
    const d = this.d();
    return !!(d?.teamA.model?.history?.length || d?.teamB.model?.history?.length);
  });

  protected readonly trend = computed(() =>
    trendView(this.d()?.teamA.model?.history ?? null, this.d()?.teamB.model?.history ?? null, this.trendKey(), this.xgVariant()),
  );

  // ----------------------------------------------------------------- 3. estadísticas

  protected readonly stats = computed(() => {
    const d = this.d();
    return d ? statRows(d, this.split()) : [];
  });
  protected readonly statsA = computed(() => this.d()?.teamA.stats[this.split()] ?? null);
  protected readonly statsB = computed(() => this.d()?.teamB.stats[this.split()] ?? null);
  protected readonly splitText = computed(
    () => ({ total: 'en total', home: 'como local', away: 'como visitante' })[this.split()],
  );
  protected readonly lastText = computed(
    () => ({ '5': 'los últimos 5', '10': 'los últimos 10', season: 'toda la temporada' })[this.last()],
  );
  protected readonly playoffs = computed(() => playoffWord(this.league()));

  // ----------------------------------------------------------------- 4. forma

  protected formOf(t: CompareTeamView): { list: CompareFormEntry[] | null; reason: string | null } {
    if (this.formTab() === 'league') {
      return { list: t.form.league, reason: t.form.league.length ? null : 'Sin partidos de liga guardados.' };
    }
    return {
      list: t.form.allCompetitions,
      reason: t.form.allCompetitions ? null : (t.form.allCompetitionsReason ?? 'Sin datos de otras competiciones.'),
    };
  }

  protected scoreText(f: CompareFormEntry): string {
    const pen = f.penalties ? ` (pen. ${f.penalties.home}–${f.penalties.away})` : '';
    return `${f.score.home}–${f.score.away}${pen}`;
  }

  // ----------------------------------------------------------------- 5. tabla

  protected readonly tableRows = computed(() => {
    const d = this.d();
    if (!d) return [];
    const sa = d.teamA.standing;
    const sb = d.teamB.standing;
    const v = (s: typeof sa, k: keyof NonNullable<typeof sa>) => (s ? (s[k] as number) : null);
    const diff = (x: number | null) => (x == null ? '—' : x > 0 ? `+${x}` : x < 0 ? `−${Math.abs(x)}` : '0');
    const plain = (x: number | null) => (x == null ? '—' : String(x));
    const rows: { key: string; label: string; abbr: string; a: string; b: string }[] = [
      { key: 'rank', label: 'Posición', abbr: 'Pos.', a: sa ? `${sa.rank}.º` : '—', b: sb ? `${sb.rank}.º` : '—' },
      { key: 'points', label: 'Puntos', abbr: 'Pts', a: plain(v(sa, 'points')), b: plain(v(sb, 'points')) },
      { key: 'played', label: 'Partidos jugados', abbr: 'PJ', a: plain(v(sa, 'played')), b: plain(v(sb, 'played')) },
      { key: 'win', label: 'Ganados', abbr: 'G', a: plain(v(sa, 'win')), b: plain(v(sb, 'win')) },
      { key: 'draw', label: 'Empatados', abbr: 'E', a: plain(v(sa, 'draw')), b: plain(v(sb, 'draw')) },
      { key: 'lose', label: 'Perdidos', abbr: 'P', a: plain(v(sa, 'lose')), b: plain(v(sb, 'lose')) },
      { key: 'gf', label: 'Goles a favor', abbr: 'GF', a: plain(v(sa, 'goalsFor')), b: plain(v(sb, 'goalsFor')) },
      { key: 'ga', label: 'Goles en contra', abbr: 'GC', a: plain(v(sa, 'goalsAgainst')), b: plain(v(sb, 'goalsAgainst')) },
      { key: 'gd', label: 'Diferencia de goles', abbr: 'DG', a: diff(v(sa, 'goalsDiff')), b: diff(v(sb, 'goalsDiff')) },
    ];
    return rows;
  });
  protected readonly standingGroup = computed(() => this.d()?.teamA.standing?.group ?? this.d()?.teamB.standing?.group ?? null);
  protected readonly standingFetched = computed(
    () => this.d()?.teamA.standing?.fetchedAt ?? this.d()?.teamB.standing?.fetchedAt ?? null,
  );

  // ----------------------------------------------------------------- 6. historial

  protected readonly h2h = computed(() => this.d()?.headToHead ?? null);
  /** Partes de la barra (ganados A, empates, ganados B) en porcentaje del total. */
  protected readonly h2hBar = computed(() => {
    const s = this.h2h()?.summary;
    if (!s?.matches) return null;
    const p = (x: number) => (x / s.matches) * 100;
    return { a: p(s.teamAWins), d: p(s.draws), b: p(s.teamBWins) };
  });

  protected h2hWinnerName(w: 'teamA' | 'teamB' | null): string {
    return w === 'teamA' ? this.nameA() : w === 'teamB' ? this.nameB() : 'Empate';
  }

  // ----------------------------------------------------------------- 7. glosario

  protected readonly glossary = computed(() => {
    const defs = this.d()?.modelLeague?.definitions ?? {};
    const keys = [...GLOSSARY_KEYS.filter((k) => defs[k]), ...Object.keys(defs).filter((k) => !GLOSSARY_KEYS.includes(k))];
    return keys.map((k) => ({ key: k, title: defs[k]!.title, text: defs[k]!.text }));
  });

  // ----------------------------------------------------------------- acciones

  protected setLeague(league: number | null): void {
    if (league == null || league === this.league()) return;
    this.navigate({ liga: String(league), a: null, b: null, ta: null, tb: null });
  }

  protected setTeam(side: Side, id: number): void {
    this.navigate({ [side]: String(id), ta: null, tb: null });
  }

  protected swap(): void {
    const a = this.a();
    const b = this.b();
    this.navigate({ a: b == null ? null : String(b), b: a == null ? null : String(a) });
  }

  protected setLast(last: CompareLast): void {
    if (last !== this.last()) this.navigate({ ultimos: last });
  }

  protected pickMatch(homeId: number, awayId: number): void {
    this.navigate({ a: String(homeId), b: String(awayId), ta: null, tb: null });
  }

  protected setTrend(key: TrendKey): void {
    this.trendKey.set(key);
  }

  protected setXg(e: Event): void {
    this.xgVariant.set((e.target as HTMLSelectElement).value as XgVariant);
  }

  protected retry(): void {
    if (!this.teams()) this.loadTeams();
    this.loadCompare(true);
  }

  private navigate(params: Record<string, string | null>, replace = false): void {
    this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { liga: String(this.league()), ...params },
      queryParamsHandling: 'merge',
      replaceUrl: replace,
    });
  }

  // ----------------------------------------------------------------- carga

  private loadTeams(): void {
    const league = this.league();
    this.teamsSub?.unsubscribe();
    this.teams.set(null);
    this.teamsLoading.set(true);
    this.teamsError.set(null);
    this.board.set(null);
    this.teamsSub = this.api.getCompareTeams(league).subscribe({
      next: (t) => {
        this.teams.set(t);
        this.teamsLoading.set(false);
        this.resolveInternal();
        this.loadBoard();
      },
      error: (err: unknown) => {
        this.teamsLoading.set(false);
        this.teamsError.set(apiMessage(err) ?? errorMessage(err, 'los equipos de la liga'));
      },
    });
  }

  /** ta/tb (ids internos de la cartelera) → a/b (ids de API-Football), sin agregar historial. */
  private resolveInternal(): void {
    const pending = this.internal();
    const t = this.teams();
    if (!pending || !t) return;
    const find = (id: number | null) => t.teams.find((x) => x.id === id)?.apiFootballId ?? null;
    const a = find(pending.a);
    const b = find(pending.b);
    this.internal.set(null);
    const str = (v: number | null) => (v == null ? null : String(v));
    this.navigate({ a: str(a ?? this.a()), b: str(b ?? this.b()), ta: null, tb: null }, true);
  }

  /** Partidos del día (o del próximo con partidos) para los accesos rápidos. */
  private loadBoard(): void {
    this.boardSub?.unsubscribe();
    const league = this.league();
    this.boardLoading.set(true);
    this.boardSub = this.catalog
      .loadLeagues()
      .pipe(
        switchMap((leagues) => {
          const day = leagues.find((l) => l.apiFootballId === league)?.nextMatchDay?.date;
          return day ? this.api.getBoard(league, day) : of(null);
        }),
        catchError(() => of(null)),
      )
      .subscribe((b) => {
        this.board.set(b);
        this.boardLoading.set(false);
      });
  }

  private loadCompare(force = false): void {
    const league = this.league();
    const a = this.a();
    const b = this.b();
    if (a == null || b == null || a === b) {
      this.compareSub?.unsubscribe();
      this.loading.set(false);
      this.fetchError.set(null);
      this.data.set(null);
      this.loadedPair = '';
      return;
    }
    const pair = `${league}|${a}|${b}`;
    const key = `${pair}|${this.last()}`;
    const current = this.data();
    if (!force && current && `${current.league.id}|${current.teamA.team.apiFootballId}|${current.teamB.team.apiFootballId}|${current.filters.last}` === key && !this.fetchError()) return;
    // Otra pareja: esqueleto. Mismo par con otro filtro: el contenido anterior se atenúa.
    if (pair !== this.loadedPair) this.data.set(null);
    this.loadedPair = pair;
    this.compareSub?.unsubscribe();
    this.loading.set(true);
    this.fetchError.set(null);
    this.compareSub = this.api.getCompare(league, a, b, this.last()).subscribe({
      next: (d) => {
        this.data.set(d);
        this.loading.set(false);
      },
      error: (err: unknown) => {
        this.data.set(null);
        this.loadedPair = '';
        this.loading.set(false);
        this.fetchError.set(apiMessage(err) ?? errorMessage(err, 'la comparativa'));
      },
    });
  }
}

/** Mensaje en español que manda el backend en un 400 (Nest: { message }). */
function apiMessage(err: unknown): string | null {
  if (!(err instanceof HttpErrorResponse) || err.status !== 400) return null;
  const m = (err.error as { message?: unknown } | null)?.message;
  if (Array.isArray(m)) return m.join(' ');
  return typeof m === 'string' ? m : null;
}
