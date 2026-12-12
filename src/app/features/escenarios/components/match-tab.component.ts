import { isPlatformBrowser } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, effect, inject, input, output, PLATFORM_ID, signal, untracked } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Subscription } from 'rxjs';
import { CompareTeamsResponse, HypotheticalResponse, HypotheticalVenue } from '../../../core/models';
import { EventsService } from '../../../core/services/events.service';
import { toShortMexicoDate } from '../../../core/utils/date';
import { pct } from '../../../core/utils/markets';
import { MarketListComponent } from '../../../shared/components/market-list/market-list.component';
import { OutcomeBarComponent } from '../../../shared/components/outcome-bar/outcome-bar.component';
import { TeamPickerComponent } from '../../comparativa/components/team-picker.component';
import { ApiProblem, apiProblem, hypotheticalMarkets } from '../scenario-view';

/** Cambio de la URL que pide la pestaña. */
export interface MatchParams {
  a?: number | null;
  b?: number | null;
  sede?: 'local' | 'neutral';
}

const dayText = (day: string) => toShortMexicoDate(`${day}T12:00:00-06:00`);

/**
 * Pestaña "Partido hipotético": dos equipos de la misma liga (selectores de la comparativa,
 * sin repetir equipo) en casa del primero o en cancha neutral. Todo vive en la URL
 * (?vista=partido&liga=&a=&b=&sede=local|neutral). Resultado: barra 1X2, marcadores más
 * probables y los mercados aprobados de la liga con la lista de Pronósticos.
 * El POST solo se hace en el navegador (en el servidor se ve el esqueleto).
 */
@Component({
  selector: 'app-match-tab',
  imports: [RouterLink, TeamPickerComponent, OutcomeBarComponent, MarketListComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './match-tab.component.html',
  styleUrl: './match-tab.component.css',
})
export class MatchTabComponent {
  private readonly api = inject(EventsService);
  private readonly browser = isPlatformBrowser(inject(PLATFORM_ID));
  private teamsSub?: Subscription;
  private matchSub?: Subscription;

  readonly league = input.required<number>();
  readonly a = input<number | null>(null);
  readonly b = input<number | null>(null);
  readonly venue = input<HypotheticalVenue>('home');
  readonly paramsChange = output<MatchParams>();

  protected readonly teams = signal<CompareTeamsResponse | null>(null);
  protected readonly teamsLoading = signal(true);
  protected readonly teamsError = signal<ApiProblem | null>(null);

  protected readonly data = signal<HypotheticalResponse | null>(null);
  protected readonly loading = signal(false);
  protected readonly error = signal<ApiProblem | null>(null);
  /** Pareja de la última petición: si cambia, esqueleto; si solo cambia la sede, se atenúa. */
  private loadedPair = '';

  constructor() {
    effect(() => {
      const league = this.league();
      untracked(() => this.loadTeams(league));
    });
    effect(() => {
      const req = { league: this.league(), a: this.a(), b: this.b(), venue: this.venue() };
      untracked(() => this.loadMatch(req.league, req.a, req.b, req.venue));
    });
  }

  protected readonly teamList = computed(() => this.teams()?.teams ?? []);
  protected readonly teamA = computed(() => this.teamList().find((t) => t.apiFootballId === this.a()) ?? null);
  protected readonly teamB = computed(() => this.teamList().find((t) => t.apiFootballId === this.b()) ?? null);
  protected readonly bothChosen = computed(() => this.a() != null && this.b() != null);
  protected readonly sameTeam = computed(() => this.a() != null && this.a() === this.b());
  protected readonly neutral = computed(() => this.venue() === 'neutral');

  protected readonly labelA = computed(() => (this.neutral() ? 'Equipo 1' : 'Local'));
  protected readonly labelB = computed(() => (this.neutral() ? 'Equipo 2' : 'Visitante'));

  /** Datos de la pareja elegida (no de la anterior). */
  protected readonly d = computed(() => {
    const d = this.data();
    if (!d || d.home_team.team_id !== this.a() || d.away_team.team_id !== this.b()) return null;
    return d;
  });
  protected readonly stale = computed(() => this.loading() && this.d() !== null);
  protected readonly homeName = computed(() => this.d()?.home_team.name ?? this.teamA()?.name ?? 'Equipo 1');
  protected readonly awayName = computed(() => this.d()?.away_team.name ?? this.teamB()?.name ?? 'Equipo 2');

  protected readonly triple = computed(() => {
    const dc = this.d()?.dixon_coles;
    return dc ? { home: dc.home, draw: dc.draw, away: dc.away } : null;
  });
  protected readonly favorite = computed(() => {
    const t = this.triple();
    if (!t) return null;
    const best = (['home', 'draw', 'away'] as const).reduce((a, b) => (t[b] > t[a] ? b : a));
    // Empate en el porcentaje mostrado: no hay una opción más probable a la vista.
    const tied = (['home', 'draw', 'away'] as const).some((k) => k !== best && pct(t[k]) === pct(t[best]));
    return tied ? null : best;
  });
  protected readonly favoriteText = computed(() => {
    const f = this.favorite();
    const t = this.triple();
    if (!f || !t) return null;
    const name = f === 'draw' ? 'Empate' : `Gana ${f === 'home' ? this.homeName() : this.awayName()}`;
    return { name, pct: pct(t[f]) };
  });
  protected readonly xg = computed(() => {
    const xg = this.d()?.dixon_coles.expected_goals;
    return xg ? { home: xg.home.toFixed(2), away: xg.away.toFixed(2) } : null;
  });
  protected readonly scores = computed(() => {
    const top = this.d()?.dixon_coles.top_scores ?? [];
    const max = Math.max(0.0001, ...top.map((s) => s.probability));
    return top.map((s) => ({
      key: `${s.home}-${s.away}`,
      text: `${s.home}–${s.away}`,
      pct: `${(s.probability * 100).toFixed(1)} %`,
      width: (s.probability / max) * 100,
      sr: `${this.homeName()} ${s.home}, ${this.awayName()} ${s.away}: ${(s.probability * 100).toFixed(1)} %`,
    }));
  });
  protected readonly markets = computed(() => {
    const d = this.d();
    return d ? hypotheticalMarkets(d) : [];
  });
  protected readonly ratingsText = computed(() => {
    const day = this.d()?.league.ratings_date;
    return day ? dayText(day) : null;
  });

  /** Quita de un texto del backend las menciones a endpoints ("como en /predictions…"). */
  protected plain(text: string): string {
    return text.replace(/,?\s*[^,.:;]*\/[a-z_]+[^,.;]*/gi, '').replace(/\s+\./g, '.').trim();
  }

  // ----------------------------------------------------------------- acciones

  protected setTeam(side: 'a' | 'b', id: number): void {
    this.paramsChange.emit({ [side]: id });
  }

  protected swap(): void {
    this.paramsChange.emit({ a: this.b(), b: this.a() });
  }

  protected setVenue(v: HypotheticalVenue): void {
    if (v !== this.venue()) this.paramsChange.emit({ sede: v === 'home' ? 'local' : 'neutral' });
  }

  protected retry(): void {
    if (!this.teams()) this.loadTeams(this.league());
    this.loadMatch(this.league(), this.a(), this.b(), this.venue(), true);
  }

  // ----------------------------------------------------------------- carga

  private loadTeams(league: number): void {
    this.teamsSub?.unsubscribe();
    this.teams.set(null);
    this.teamsLoading.set(true);
    this.teamsError.set(null);
    this.teamsSub = this.api.getCompareTeams(league).subscribe({
      next: (t) => {
        this.teams.set(t);
        this.teamsLoading.set(false);
      },
      error: (err: unknown) => {
        this.teamsLoading.set(false);
        this.teamsError.set(apiProblem(err, 'los equipos de la liga'));
      },
    });
  }

  private loadMatch(league: number, a: number | null, b: number | null, venue: HypotheticalVenue, force = false): void {
    if (a == null || b == null || a === b) {
      this.matchSub?.unsubscribe();
      this.data.set(null);
      this.loading.set(false);
      this.error.set(null);
      this.loadedPair = '';
      return;
    }
    const pair = `${league}|${a}|${b}`;
    const cur = this.data();
    if (!force && cur && pair === this.loadedPair && cur.venue === venue && !this.error()) return;
    if (pair !== this.loadedPair) this.data.set(null);
    this.loadedPair = pair;
    this.error.set(null);
    if (!this.browser) {
      // En el servidor: esqueleto; el navegador hace el POST al hidratar.
      this.loading.set(true);
      return;
    }
    this.matchSub?.unsubscribe();
    this.loading.set(true);
    this.matchSub = this.api.getHypothetical(league, a, b, venue).subscribe({
      next: (res) => {
        this.data.set(res);
        this.loading.set(false);
      },
      error: (err: unknown) => {
        this.data.set(null);
        this.loadedPair = '';
        this.loading.set(false);
        this.error.set(apiProblem(err, 'el partido hipotético'));
      },
    });
  }
}
