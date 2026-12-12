import { ChangeDetectionStrategy, Component, computed, effect, input, output, signal, untracked } from '@angular/core';
import { ScenarioFixture, ScenarioFixturesResponse } from '../../../core/models';
import { OutcomeBarComponent } from '../../../shared/components/outcome-bar/outcome-bar.component';
import { ApiProblem, dayLabel, FixedPick, MAX_FIXED, MAX_GOALS, Outcome, pickText } from '../scenario-view';

interface DayGroup {
  day: string;
  label: string;
  fixtures: ScenarioFixture[];
}

/**
 * "¿Y si…?": partidos pendientes por jornada (una jornada a la vez) con fecha, hora en México
 * y el 1X2 del modelo si existe. En cada partido se elige local, empate o visitante, o un
 * marcador exacto. Los resultados fijados (hasta 10) se ven como chips que se pueden quitar.
 * El estado vive en la página (y en la URL): este componente solo avisa los cambios.
 */
@Component({
  selector: 'app-what-if-panel',
  imports: [OutcomeBarComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <!-- Resultados fijados y acciones -->
    <div class="fixed" aria-labelledby="fixed-title">
      <div class="fixed-head">
        <h3 id="fixed-title" class="sub-title">
          Resultados fijados <span class="count mono">{{ picks().length }} de {{ max }}</span>
        </h3>
        @if (statusText(); as st) {
          <p class="state-line" [class.is-dirty]="dirty()" role="status">{{ st }}</p>
        }
      </div>
      @if (picks().length) {
        <ul class="chips" role="list">
          @for (p of picks(); track p.fixtureId) {
            <li class="chip">
              <span class="chip-text">{{ chipText(p) }}</span>
              <button type="button" class="chip-x" [attr.aria-label]="'Quitar ' + chipText(p)" (click)="remove.emit(p.fixtureId)">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" /></svg>
              </button>
            </li>
          }
        </ul>
      } @else {
        <p class="empty">Todavía no fijas ningún resultado. Elige el resultado de uno o varios partidos de abajo y luego toca «Simular escenario».</p>
      }
      <div class="actions">
        <button type="button" class="btn btn--primary" [disabled]="!canSimulate()" (click)="simulate.emit()">
          @if (simulating()) { <span class="spinner" aria-hidden="true"></span> Simulando… } @else { Simular escenario }
        </button>
        <button type="button" class="btn btn--ghost" [disabled]="!picks().length || simulating()" (click)="clear.emit()">Limpiar</button>
      </div>
      @if (error(); as e) {
        <div class="err" role="alert">
          <strong>{{ e.title }}.</strong> {{ e.text }}
        </div>
      }
      @if (maxed()) {
        <p class="note" role="status">Llegaste al máximo de {{ max }} resultados fijados. Quita uno para fijar otro partido.</p>
      }
    </div>

    <!-- Partidos pendientes -->
    @if (loading()) {
      <div class="sk" aria-hidden="true">
        <div class="sk-nav"></div>
        @for (i of [1, 2, 3, 4]; track i) { <div class="sk-row"></div> }
      </div>
      <p class="visually-hidden" role="status">Cargando partidos pendientes…</p>
    } @else if (loadError()) {
  @let e = loadError()!;
      <div class="err" role="alert"><strong>{{ e.title }}.</strong> {{ e.text }}</div>
    } @else if (fixtures()) {
  @let fx = fixtures()!;
      @if (!fx.rounds.length) {
        <p class="empty">No quedan partidos pendientes de {{ fx.league.name }} en la temporada {{ fx.season.label }}.</p>
      } @else {
        <div class="nav">
          <button type="button" class="icon-btn" aria-label="Jornada anterior" [disabled]="roundIndex() === 0" (click)="step(-1)">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m15 6-6 6 6 6" /></svg>
          </button>
          <div class="field round-field">
            <label for="round-select">Jornada</label>
            <span class="select-wrap">
              <select id="round-select" class="select" [value]="roundIndex()" (change)="onRound($event)">
                @for (r of fx.rounds; track r.round; let i = $index) {
                  <option [value]="i" [selected]="i === roundIndex()">{{ r.label }} · {{ r.fixtures.length }} partidos{{ fixedIn(i) ? ' · ' + fixedIn(i) + ' fijado' + (fixedIn(i) > 1 ? 's' : '') : '' }}</option>
                }
              </select>
            </span>
          </div>
          <button type="button" class="icon-btn" aria-label="Jornada siguiente" [disabled]="roundIndex() >= fx.rounds.length - 1" (click)="step(1)">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m9 6 6 6-6 6" /></svg>
          </button>
        </div>
        <p class="note">
          {{ fx.total }} partidos pendientes en {{ fx.rounds.length }} jornadas; {{ fx.withForecast }} ya tienen pronóstico del modelo.
          Horas del centro de México. Los partidos aplazados o en juego cuentan como pendientes: la simulación los juega completos y también se pueden fijar.
        </p>

        @for (g of days(); track g.day) {
          <section class="day" [attr.aria-label]="g.label">
            <h4 class="day-title">{{ g.label }}</h4>
            <ul class="fixtures" role="list">
              @for (f of g.fixtures; track f.id) {
                @let fp = pickOf(f.id);
                @let locked = !fp && maxed();
                <li class="fx" [class.is-fixed]="!!fp">
                  <div class="fx-top">
                    <span class="time mono">{{ f.time }}</span>
                    @if (f.status.state !== 'scheduled') {
                      <span class="badge">{{ f.status.label }}</span>
                    }
                    @if (fp) {
                      <span class="badge badge--fixed">Fijado</span>
                    }
                  </div>
                  <div class="teams">
                    <span class="tm tm--home">
                      <span class="tm-name">{{ f.home.name }}</span>
                      @if (f.home.logo) { <img class="crest" [src]="f.home.logo" alt="" width="24" height="24" loading="lazy" /> }
                    </span>
                    <span class="vs" aria-label="contra">
                      @if (fp?.kind === 'score') {
                        <span class="score mono">{{ $any(fp).home }}–{{ $any(fp).away }}</span>
                      } @else { vs }
                    </span>
                    <span class="tm tm--away">
                      @if (f.away.logo) { <img class="crest" [src]="f.away.logo" alt="" width="24" height="24" loading="lazy" /> }
                      <span class="tm-name">{{ f.away.name }}</span>
                    </span>
                  </div>
                  @if (f.model; as m) {
                    <app-outcome-bar size="sm" [probs]="m" [homeName]="f.home.name" [awayName]="f.away.name" label="Modelo" />
                  } @else {
                    <p class="no-model">Sin pronóstico del modelo todavía (se publica cerca del partido); en la simulación se usa el mismo modelo.</p>
                  }
                  <div class="choice" role="group" [attr.aria-label]="'Resultado de ' + f.home.name + ' contra ' + f.away.name">
                    @for (o of outcomes; track o.key) {
                      <button
                        type="button"
                        class="opt"
                        [attr.aria-pressed]="fp?.kind === 'result' && $any(fp).result === o.key"
                        [attr.aria-label]="optLabel(o.key, f)"
                        [disabled]="locked"
                        (click)="chooseResult(f, o.key)"
                      >{{ o.label }}</button>
                    }
                    <button
                      type="button"
                      class="opt opt--score"
                      [attr.aria-pressed]="fp?.kind === 'score'"
                      [attr.aria-expanded]="editing()?.id === f.id"
                      [disabled]="locked"
                      (click)="toggleScore(f)"
                    >Marcador</button>
                  </div>
                  @if (editing(); as ed) {
                    @if (ed.id === f.id) {
                      <form class="score-form" (submit)="saveScore($event, f)">
                        <label class="goal">
                          <span class="goal-name">{{ f.home.name }}</span>
                          <input type="number" inputmode="numeric" min="0" [attr.max]="maxGoals" step="1" [value]="ed.home" (input)="setGoal('home', $event)" required />
                        </label>
                        <span class="dash" aria-hidden="true">–</span>
                        <label class="goal">
                          <span class="goal-name">{{ f.away.name }}</span>
                          <input type="number" inputmode="numeric" min="0" [attr.max]="maxGoals" step="1" [value]="ed.away" (input)="setGoal('away', $event)" required />
                        </label>
                        <button type="submit" class="btn btn--ghost" [disabled]="!scoreValid()">Fijar marcador</button>
                        @if (!scoreValid()) { <p class="hint" role="alert">Goles enteros entre 0 y {{ maxGoals }}.</p> }
                      </form>
                    }
                  }
                </li>
              }
            </ul>
          </section>
        }
      }
    }
  `,
  styles: `
    :host { display: grid; gap: var(--space-4); min-width: 0; container-type: inline-size; }
    .sub-title { font-size: var(--text-sm); font-weight: 700; }
    .count { margin-left: var(--space-1); font-size: var(--text-xs); color: var(--color-text-muted); font-weight: 500; }
    .note, .empty, .no-model, .hint { font-size: var(--text-xs); color: var(--color-text-muted); max-width: 80ch; }
    .no-model { font-style: italic; }

    .fixed { display: grid; gap: var(--space-3); padding: var(--space-4); border: 1px solid var(--color-border-strong); border-radius: var(--radius-md); background: var(--color-surface-raised); }
    .fixed-head { display: flex; flex-wrap: wrap; align-items: baseline; justify-content: space-between; gap: var(--space-1) var(--space-3); }
    .state-line { font-size: var(--text-xs); font-weight: 600; }
    .state-line.is-dirty { color: var(--color-line); }
    .chips { display: flex; flex-wrap: wrap; gap: var(--space-2); margin: 0; padding: 0; list-style: none; }
    .chip {
      display: inline-flex; align-items: center; gap: 2px; min-height: var(--touch-min); max-width: 100%;
      padding: 0 0 0 var(--space-3); border: 1px solid var(--color-line); border-radius: var(--radius-pill);
      background: var(--color-surface); font-size: var(--text-sm); font-weight: 600;
    }
    .chip-text { min-width: 0; overflow-wrap: anywhere; line-height: 1.3; padding: 4px 0; }
    .chip-x {
      flex: none; display: grid; place-items: center; width: 40px; height: 40px; margin-right: 1px;
      border: 0; border-radius: 50%; background: transparent; color: var(--color-text); cursor: pointer;
    }
    .chip-x:hover { background: var(--color-surface-muted); }
    .chip-x svg { width: 16px; height: 16px; }
    .actions { display: flex; flex-wrap: wrap; gap: var(--space-2); }
    .actions .btn:disabled { opacity: 0.45; cursor: not-allowed; }
    .err {
      padding: var(--space-3); border: 2px solid var(--color-line); border-radius: var(--radius-sm);
      background: var(--color-surface); font-size: var(--text-sm); overflow-wrap: anywhere;
    }

    .nav { display: flex; align-items: flex-end; gap: var(--space-2); }
    .round-field { flex: 1; }
    .icon-btn:disabled { opacity: 0.4; cursor: not-allowed; }

    .day { display: grid; gap: var(--space-2); }
    .day-title { font-size: var(--text-xs); font-weight: 700; text-transform: capitalize; color: var(--color-heading); letter-spacing: 0.02em; }
    .fixtures { display: grid; gap: var(--space-2); margin: 0; padding: 0; list-style: none; }
    @container (min-width: 760px) { .fixtures { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
    .fx {
      display: grid; gap: var(--space-2); align-content: start; min-width: 0;
      padding: var(--space-3); border: 1px solid var(--color-border); border-radius: var(--radius-md); background: var(--color-surface-raised);
      transition: border-color var(--duration) var(--ease);
    }
    .fx.is-fixed { border-color: var(--color-accent); box-shadow: inset 3px 0 0 var(--color-accent); }
    .fx-top { display: flex; flex-wrap: wrap; align-items: center; gap: var(--space-2); }
    .time { font-size: var(--text-xs); color: var(--color-text-muted); }
    .badge { padding: 0 6px; border: 1px dashed var(--color-border-strong); border-radius: var(--radius-xs); font-size: var(--text-xs); font-weight: 600; }
    .badge--fixed { border-style: solid; border-color: var(--color-accent); }
    .teams { display: grid; grid-template-columns: minmax(0, 1fr) auto minmax(0, 1fr); align-items: center; gap: var(--space-2); }
    .tm { display: flex; align-items: center; gap: 6px; min-width: 0; font-weight: 600; font-size: var(--text-sm); }
    .tm--home { justify-content: flex-end; text-align: right; }
    .tm-name { min-width: 0; overflow-wrap: anywhere; line-height: 1.25; }
    .crest { flex: none; width: 24px; height: 24px; object-fit: contain; }
    .vs { font-size: var(--text-xs); color: var(--color-text-muted); }
    .score { display: inline-block; padding: 0 6px; border-radius: var(--radius-xs); background: var(--color-line); color: var(--color-on-secondary); font-weight: 700; font-size: var(--text-sm); }

    .choice { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: var(--space-1); }
    .opt {
      min-height: var(--touch-min); padding: 0 var(--space-1);
      border: 1px solid var(--color-border-strong); border-radius: var(--radius-sm);
      background: var(--color-surface); color: var(--color-text); font-size: var(--text-sm); font-weight: 600; cursor: pointer;
      transition: border-color var(--duration) var(--ease), background-color var(--duration) var(--ease);
    }
    .opt:hover:not(:disabled) { border-color: var(--color-line); }
    .opt[aria-pressed='true'] { border-color: var(--color-accent); background: var(--color-accent); color: var(--color-on-accent); font-weight: 800; }
    .opt:disabled { opacity: 0.4; cursor: not-allowed; }
    .opt--score { grid-column: 1 / -1; }
    @container (min-width: 420px) {
      .choice { grid-template-columns: repeat(4, minmax(0, 1fr)); }
      .opt--score { grid-column: auto; }
    }
    @container (min-width: 760px) {
      .choice { grid-template-columns: repeat(3, minmax(0, 1fr)); }
      .opt--score { grid-column: 1 / -1; }
    }
    @container (min-width: 1100px) {
      .choice { grid-template-columns: repeat(4, minmax(0, 1fr)); }
      .opt--score { grid-column: auto; }
    }

    .score-form { display: flex; flex-wrap: wrap; align-items: flex-end; gap: var(--space-2); }
    .goal { display: grid; gap: 2px; flex: 1 1 6rem; min-width: 0; }
    .goal-name { font-size: var(--text-xs); font-weight: 700; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .goal input {
      width: 100%; min-height: var(--touch-min); padding: 0 var(--space-2);
      border: 1px solid var(--color-border-strong); border-radius: var(--radius-sm);
      background: var(--color-surface); color: var(--color-text); font: inherit; font-family: var(--font-mono); font-size: var(--text-md); text-align: center;
    }
    .dash { padding-bottom: 10px; color: var(--color-text-muted); }
    .score-form .btn { flex: 1 1 100%; }
    .score-form .btn:disabled { opacity: 0.45; cursor: not-allowed; }
    .hint { flex: 1 1 100%; }

    .sk { display: grid; gap: var(--space-2); }
    .sk-nav { height: 64px; border-radius: var(--radius-md); background: var(--color-track); animation: pulse 1.4s ease-in-out infinite; }
    .sk-row { height: 168px; border-radius: var(--radius-md); background: var(--color-track); animation: pulse 1.4s ease-in-out infinite; }
    @keyframes pulse { 50% { opacity: 0.45; } }
  `,
})
export class WhatIfPanelComponent {
  readonly fixtures = input<ScenarioFixturesResponse | null>(null);
  readonly loading = input(false);
  readonly loadError = input<ApiProblem | null>(null);
  readonly picks = input.required<readonly FixedPick[]>();
  /** Hay un escenario calculado con exactamente estos resultados. */
  readonly active = input(false);
  readonly simulating = input(false);
  readonly error = input<ApiProblem | null>(null);

  readonly pick = output<FixedPick>();
  readonly remove = output<number>();
  readonly clear = output<void>();
  readonly simulate = output<void>();

  protected readonly max = MAX_FIXED;
  protected readonly maxGoals = MAX_GOALS;
  protected readonly outcomes: { key: Outcome; label: string }[] = [
    { key: 'home', label: 'Local' },
    { key: 'draw', label: 'Empate' },
    { key: 'away', label: 'Visitante' },
  ];

  protected readonly roundIndex = signal(0);
  protected readonly editing = signal<{ id: number; home: number | null; away: number | null } | null>(null);

  constructor() {
    // Partidos de otra liga: abre la jornada del primer resultado fijado (o la primera).
    effect(() => {
      const fx = this.fixtures();
      untracked(() => {
        const first = this.picks()[0]?.fixtureId;
        const idx = first == null ? -1 : (fx?.rounds.findIndex((r) => r.fixtures.some((f) => f.id === first)) ?? -1);
        this.roundIndex.set(Math.max(0, idx));
        this.editing.set(null);
      });
    });
  }

  private readonly byId = computed(() => {
    const map = new Map<number, ScenarioFixture>();
    for (const r of this.fixtures()?.rounds ?? []) for (const f of r.fixtures) map.set(f.id, f);
    return map;
  });
  private readonly pickMap = computed(() => new Map(this.picks().map((p) => [p.fixtureId, p])));

  protected readonly maxed = computed(() => this.picks().length >= MAX_FIXED);
  protected readonly dirty = computed(() => this.picks().length > 0 && !this.active());
  protected readonly canSimulate = computed(() => this.picks().length > 0 && !this.active() && !this.simulating());
  protected readonly statusText = computed(() => {
    if (this.simulating()) return 'Calculando el escenario…';
    if (!this.picks().length) return null;
    return this.active() ? 'Escenario activo: la tabla de arriba lo muestra.' : 'Cambios sin simular.';
  });

  /** Partidos de la jornada elegida agrupados por día. */
  protected readonly days = computed<DayGroup[]>(() => {
    const round = this.fixtures()?.rounds[this.roundIndex()];
    const out: DayGroup[] = [];
    for (const f of round?.fixtures ?? []) {
      let g = out.at(-1);
      if (!g || g.day !== f.date) {
        g = { day: f.date, label: dayLabel(f.date), fixtures: [] };
        out.push(g);
      }
      g.fixtures.push(f);
    }
    return out;
  });

  protected pickOf(id: number): FixedPick | null {
    return this.pickMap().get(id) ?? null;
  }

  protected fixedIn(i: number): number {
    const round = this.fixtures()?.rounds[i];
    return round ? round.fixtures.filter((f) => this.pickMap().has(f.id)).length : 0;
  }

  protected chipText(p: FixedPick): string {
    return pickText(p, this.byId().get(p.fixtureId) ?? null);
  }

  protected optLabel(o: Outcome, f: ScenarioFixture): string {
    return o === 'draw' ? 'Empate' : `Gana ${o === 'home' ? f.home.name : f.away.name} (${o === 'home' ? 'local' : 'visitante'})`;
  }

  protected step(d: number): void {
    const n = this.fixtures()?.rounds.length ?? 0;
    this.roundIndex.update((i) => Math.max(0, Math.min(n - 1, i + d)));
    this.editing.set(null);
  }

  protected onRound(e: Event): void {
    this.roundIndex.set(Number((e.target as HTMLSelectElement).value));
    this.editing.set(null);
  }

  /** Mismo resultado otra vez: lo quita. */
  protected chooseResult(f: ScenarioFixture, o: Outcome): void {
    const cur = this.pickOf(f.id);
    this.editing.set(null);
    if (cur?.kind === 'result' && cur.result === o) this.remove.emit(f.id);
    else this.pick.emit({ fixtureId: f.id, kind: 'result', result: o });
  }

  protected toggleScore(f: ScenarioFixture): void {
    if (this.editing()?.id === f.id) {
      this.editing.set(null);
      return;
    }
    const cur = this.pickOf(f.id);
    this.editing.set(cur?.kind === 'score' ? { id: f.id, home: cur.home, away: cur.away } : { id: f.id, home: null, away: null });
  }

  protected setGoal(side: 'home' | 'away', e: Event): void {
    const raw = (e.target as HTMLInputElement).value;
    const v = raw === '' ? null : Number(raw);
    this.editing.update((ed) => (ed ? { ...ed, [side]: v } : ed));
  }

  protected readonly scoreValid = computed(() => {
    const ed = this.editing();
    const ok = (g: number | null) => g != null && Number.isInteger(g) && g >= 0 && g <= MAX_GOALS;
    return !!ed && ok(ed.home) && ok(ed.away);
  });

  protected saveScore(e: Event, f: ScenarioFixture): void {
    e.preventDefault();
    const ed = this.editing();
    if (!ed || !this.scoreValid()) return;
    this.pick.emit({ fixtureId: f.id, kind: 'score', home: ed.home!, away: ed.away! });
    this.editing.set(null);
  }
}
