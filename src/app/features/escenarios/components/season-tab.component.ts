import { isPlatformBrowser } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  ElementRef,
  inject,
  input,
  output,
  PLATFORM_ID,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { Subscription } from 'rxjs';
import { ScenarioFixturesResponse, SimulationResponse } from '../../../core/models';
import { EventsService } from '../../../core/services/events.service';
import { toShortMexicoDate } from '../../../core/utils/date';
import {
  ApiProblem,
  apiProblem,
  FixedPick,
  fixedKey,
  intText,
  parseFixed,
  positionsText,
  serializeFixed,
  toBody,
  validationSummary,
} from '../scenario-view';
import { PositionHeatmapComponent } from './position-heatmap.component';
import { SeasonTableComponent } from './season-table.component';
import { WhatIfPanelComponent } from './what-if-panel.component';

/** Orden de las definiciones en "Cómo se calcula". */
const DEF_ORDER = ['simulation', 'zone_probability', 'expected_points', 'fixed_ratings', 'tiebreakers', 'scenario', 'percentage_points'];

const dayText = (day: string) => toShortMexicoDate(`${day}T12:00:00-06:00`);

/**
 * Pestaña "Temporada": simulación base del resto de la temporada (GET), escenario «¿y si…?»
 * (POST) con los resultados fijados de la URL (?fijos=7477:0-2,7480:L) y los partidos
 * pendientes (GET /fixtures). Con un escenario, la tabla y el mapa de calor muestran el
 * escenario con su diferencia contra la base; mientras se calcula, lo actual se atenúa.
 */
@Component({
  selector: 'app-season-tab',
  imports: [SeasonTableComponent, PositionHeatmapComponent, WhatIfPanelComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './season-tab.component.html',
  styleUrl: './season-tab.component.css',
})
export class SeasonTabComponent {
  private readonly api = inject(EventsService);
  private readonly browser = isPlatformBrowser(inject(PLATFORM_ID));
  private baseSub?: Subscription;
  private fixturesSub?: Subscription;
  private scenarioSub?: Subscription;

  readonly league = input.required<number>();
  /** Valor crudo de ?fijos=. */
  readonly fixedRaw = input<string | null>(null);
  /** Nuevo valor de ?fijos= (null = sin resultados fijados). */
  readonly fixedChange = output<string | null>();

  protected readonly intText = intText;

  private readonly banner = viewChild<ElementRef<HTMLElement>>('banner');

  protected readonly base = signal<SimulationResponse | null>(null);
  protected readonly baseLoading = signal(true);
  protected readonly baseError = signal<ApiProblem | null>(null);

  protected readonly fixtures = signal<ScenarioFixturesResponse | null>(null);
  protected readonly fixturesLoading = signal(true);
  protected readonly fixturesError = signal<ApiProblem | null>(null);

  protected readonly scenario = signal<SimulationResponse | null>(null);
  /** Resultados fijados con que se calculó el escenario mostrado. */
  private readonly scenarioKey = signal('');
  protected readonly scenarioLoading = signal(false);
  protected readonly scenarioError = signal<ApiProblem | null>(null);

  protected readonly picks = computed(() => parseFixed(this.fixedRaw()));
  private readonly picksKey = computed(() => fixedKey(this.picks()));

  constructor() {
    // Otra liga: se piden la base y los partidos; si la URL trae resultados fijados, se
    // calcula su escenario (solo en el navegador: el POST no se repite al hidratar).
    effect(() => {
      const league = this.league();
      untracked(() => this.loadLeague(league));
    });
    // Sin resultados fijados no hay escenario: vuelve la base.
    effect(() => {
      if (!this.picks().length) {
        untracked(() => {
          this.scenarioSub?.unsubscribe();
          this.scenario.set(null);
          this.scenarioKey.set('');
          this.scenarioLoading.set(false);
          this.scenarioError.set(null);
        });
      }
    });
  }

  // ----------------------------------------------------------------- vista

  /** Escenario mostrado (aunque los resultados fijados ya hayan cambiado). */
  protected readonly showingScenario = computed(() => !!this.scenario() && this.picks().length > 0);
  /** Los resultados fijados coinciden con el escenario mostrado. */
  protected readonly active = computed(() => this.showingScenario() && this.scenarioKey() === this.picksKey());
  protected readonly dirty = computed(() => this.picks().length > 0 && !this.active());
  protected readonly view = computed(() => (this.showingScenario() ? this.scenario() : this.base()));

  protected readonly teams = computed(() => this.view()?.teams ?? []);
  protected readonly zones = computed(() => this.view()?.zones.items ?? this.base()?.zones.items ?? []);
  protected readonly nTeams = computed(() => this.base()?.league.n_teams ?? 20);
  protected readonly skeletonRows = computed(() => Array.from({ length: this.nTeams() }, (_, i) => i));

  protected readonly cutoffText = computed(() => {
    const day = this.base()?.meta.cutoffDate ?? this.base()?.league.ratings_date;
    return day ? dayText(day) : '—';
  });
  protected readonly simulationsText = computed(() => intText(this.base()?.meta.simulations ?? this.base()?.method.simulations));
  protected readonly matchesText = computed(() => {
    const l = this.base()?.league;
    if (l?.pending_matches == null || l.played_matches == null) return null;
    return `Faltan ${intText(l.pending_matches)} de ${intText(l.pending_matches + l.played_matches)} partidos`;
  });

  protected readonly validation = computed(() => validationSummary(this.base()?.validation));

  /** Resultados del escenario mostrado, en texto ("Arsenal 0–2 Bournemouth"). */
  protected readonly scenarioFixed = computed(() =>
    (this.scenario()?.scenario?.fixed_results ?? []).map((f) => {
      const home = f.home_team.name ?? 'Local';
      const away = f.away_team.name ?? 'Visitante';
      if (f.type === 'score' && f.home_goals != null && f.away_goals != null) return `${home} ${f.home_goals}–${f.away_goals} ${away}`;
      return `${home} – ${away}: ${f.result === 'draw' ? 'empate' : `gana ${f.result === 'home' ? home : away}`}`;
    }),
  );

  protected readonly pointAdjustments = computed(() => this.base()?.table_check?.point_adjustments ?? []);

  protected readonly method = computed(() => this.base()?.method ?? null);
  protected readonly zoneList = computed(() =>
    (this.base()?.zones.items ?? []).map((z) => ({ ...z, where: positionsText(z.positions) })),
  );
  /** Nota de las zonas sin la referencia al archivo de configuración. */
  protected readonly zonesNote = computed(() => {
    const note = this.base()?.zones.note;
    if (!note) return null;
    return note.split(/(?<=\.)\s+/).filter((x) => !/\.json|\/|config/i.test(x)).join(' ') || null;
  });

  /** "Simulación" y "Ratings fijos" ya los explica el método: no se repiten. */
  protected readonly definitions = computed(() => {
    const defs = this.base()?.definitions ?? {};
    const skip = ['neutral_venue', 'simulation', 'fixed_ratings'];
    const keys = [...DEF_ORDER.filter((k) => defs[k] && !skip.includes(k)), ...Object.keys(defs).filter((k) => !DEF_ORDER.includes(k) && !skip.includes(k))];
    return keys.map((k) => ({ key: k, ...defs[k] }));
  });

  // ----------------------------------------------------------------- acciones

  protected setPick(p: FixedPick): void {
    const list = this.picks().filter((x) => x.fixtureId !== p.fixtureId);
    // Cambiar un partido ya fijado conserva su lugar en la lista.
    const idx = this.picks().findIndex((x) => x.fixtureId === p.fixtureId);
    if (idx >= 0) list.splice(idx, 0, p);
    else list.push(p);
    this.scenarioError.set(null);
    this.fixedChange.emit(serializeFixed(list));
  }

  protected removePick(id: number): void {
    this.scenarioError.set(null);
    this.fixedChange.emit(serializeFixed(this.picks().filter((p) => p.fixtureId !== id)));
  }

  protected clearPicks(): void {
    this.fixedChange.emit(null);
  }

  protected simulate(): void {
    const picks = this.picks();
    if (!picks.length) return;
    const key = fixedKey(picks);
    this.scenarioSub?.unsubscribe();
    this.scenarioLoading.set(true);
    this.scenarioError.set(null);
    this.scenarioSub = this.api.simulateScenario(this.league(), toBody(picks)).subscribe({
      next: (res) => {
        this.scenario.set(res);
        this.scenarioKey.set(key);
        this.scenarioLoading.set(false);
        this.revealBanner();
      },
      error: (err: unknown) => {
        this.scenarioLoading.set(false);
        this.scenarioError.set(apiProblem(err, 'el escenario'));
      },
    });
  }

  protected retry(): void {
    this.loadLeague(this.league());
  }

  // ----------------------------------------------------------------- carga

  private loadLeague(league: number): void {
    this.baseSub?.unsubscribe();
    this.fixturesSub?.unsubscribe();
    this.scenarioSub?.unsubscribe();
    this.base.set(null);
    this.baseLoading.set(true);
    this.baseError.set(null);
    this.fixtures.set(null);
    this.fixturesLoading.set(true);
    this.fixturesError.set(null);
    this.scenario.set(null);
    this.scenarioKey.set('');
    this.scenarioLoading.set(false);
    this.scenarioError.set(null);

    this.baseSub = this.api.getSimulation(league).subscribe({
      next: (res) => {
        this.base.set(res);
        this.baseLoading.set(false);
        if (this.browser && this.picks().length) this.simulate();
      },
      error: (err: unknown) => {
        this.baseLoading.set(false);
        this.baseError.set(apiProblem(err, 'la simulación'));
      },
    });
    this.fixturesSub = this.api.getScenarioFixtures(league).subscribe({
      next: (res) => {
        this.fixtures.set(res);
        this.fixturesLoading.set(false);
      },
      error: (err: unknown) => {
        this.fixturesLoading.set(false);
        this.fixturesError.set(apiProblem(err, 'los partidos pendientes'));
      },
    });
  }

  /** Lleva a la vista el aviso del escenario (arriba de la tabla) si quedó fuera de pantalla. */
  private revealBanner(): void {
    if (!this.browser) return;
    setTimeout(() => {
      const el = this.banner()?.nativeElement;
      if (!el) return;
      const r = el.getBoundingClientRect();
      if (r.top >= 0 && r.bottom <= window.innerHeight) return;
      const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      el.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
    });
  }
}
