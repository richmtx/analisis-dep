import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { Competitor, StatsAverage } from '../../../../core/models';

interface StatRow {
  key: keyof Omit<StatsAverage, 'matches'>;
  label: string;
  home: string;
  away: string;
  /** Ancho de cada barra (0 a 100) respecto al mayor de los dos, o a 100 en posesión. */
  homeWidth: number;
  awayWidth: number;
}

const ROWS: { key: StatRow['key']; label: string }[] = [
  { key: 'shots', label: 'Tiros' },
  { key: 'shotsOnGoal', label: 'Tiros a puerta' },
  { key: 'possession', label: 'Posesión' },
  { key: 'corners', label: 'Córners' },
];

/**
 * Estadísticas promedio de los últimos 5 partidos de liga: barras horizontales enfrentadas
 * (local hacia la izquierda, visitante hacia la derecha) con el número siempre visible.
 * Los equipos se distinguen por posición y por nombre, además del tono.
 */
@Component({
  selector: 'app-stats-comparison',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <h3 id="ap-stats" class="section-title">Estadísticas promedio</h3>
    <p class="note">{{ caption() }}</p>
    @if (!hasData()) {
      <p class="muted">Sin estadísticas recientes.</p>
    } @else {
      <div class="teams" aria-hidden="true">
        <span class="team team--home"><i class="key key--home"></i>{{ home().name }}</span>
        <span class="team team--away">{{ away().name }}<i class="key key--away"></i></span>
      </div>
      <dl class="rows">
        @for (r of rows(); track r.key) {
          <div class="row">
            <dt class="label">{{ r.label }}</dt>
            <dd class="side side--home">
              <span class="visually-hidden">{{ home().name }}: </span>
              <span class="value mono">{{ r.home }}</span>
              <span class="track" aria-hidden="true"><span class="bar bar--home" [style.width.%]="r.homeWidth"></span></span>
            </dd>
            <dd class="side side--away">
              <span class="visually-hidden">{{ away().name }}: </span>
              <span class="track" aria-hidden="true"><span class="bar bar--away" [style.width.%]="r.awayWidth"></span></span>
              <span class="value mono">{{ r.away }}</span>
            </dd>
          </div>
        }
      </dl>
    }
  `,
  styles: `
    :host { display: grid; gap: var(--space-2); font-size: var(--text-sm); }
    .note { font-size: var(--text-xs); color: var(--color-text-muted); }
    .muted { color: var(--color-text-muted); }
    .teams { display: flex; justify-content: space-between; gap: var(--space-3); font-size: var(--text-xs); font-weight: 600; }
    .team { display: inline-flex; align-items: center; gap: 6px; min-width: 0; }
    .team--away { text-align: right; }
    .key { flex: none; width: 10px; height: 10px; border-radius: 2px; }
    .key--home, .bar--home { background: var(--color-team-home); }
    .key--away, .bar--away { background: var(--color-team-away); }
    .rows { display: grid; gap: var(--space-2); margin: 0; }
    .row {
      display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
      grid-template-areas: 'label label' 'home away';
      column-gap: 4px;
    }
    .label { grid-area: label; justify-self: center; font-size: var(--text-xs); color: var(--color-text-muted); }
    .side { display: flex; align-items: center; gap: var(--space-2); margin: 0; }
    .side--home { grid-area: home; }
    .side--away { grid-area: away; }
    .value { flex: none; min-width: 3.2em; font-weight: 600; }
    .side--home .value { text-align: left; }
    .side--away .value { text-align: right; }
    .track { position: relative; flex: 1; height: 10px; border-radius: var(--radius-pill); background: var(--color-track); }
    .bar { position: absolute; top: 0; bottom: 0; border-radius: inherit; transition: width var(--duration) var(--ease); }
    /* Enfrentadas: la del local crece hacia la izquierda desde el centro. */
    .bar--home { right: 0; }
    .bar--away { left: 0; }
  `,
})
export class StatsComparisonComponent {
  readonly stats = input.required<{ home: StatsAverage; away: StatsAverage } | null>();
  readonly home = input.required<Competitor>();
  readonly away = input.required<Competitor>();

  protected readonly hasData = computed(() => {
    const s = this.stats();
    return !!s && (s.home.matches > 0 || s.away.matches > 0);
  });

  /** "Promedio de los últimos 5 partidos de liga", con aviso si alguno tiene menos. */
  protected readonly caption = computed(() => {
    const base = 'Promedio de los últimos 5 partidos de liga';
    const s = this.stats();
    if (!s) return `${base}.`;
    const short = [
      s.home.matches < 5 && s.home.matches > 0 ? `${this.home().name}: ${s.home.matches}` : null,
      s.away.matches < 5 && s.away.matches > 0 ? `${this.away().name}: ${s.away.matches}` : null,
    ].filter(Boolean);
    return short.length ? `${base} (con estadísticas: ${short.join(' · ')}).` : `${base}.`;
  });

  protected readonly rows = computed<StatRow[]>(() => {
    const s = this.stats();
    if (!s) return [];
    return ROWS.map(({ key, label }) => {
      const h = s.home[key];
      const a = s.away[key];
      const scale = key === 'possession' ? 100 : Math.max(h ?? 0, a ?? 0) || 1;
      return {
        key,
        label,
        home: format(key, h),
        away: format(key, a),
        homeWidth: h == null ? 0 : Math.min(100, (h / scale) * 100),
        awayWidth: a == null ? 0 : Math.min(100, (a / scale) * 100),
      };
    });
  });
}

function format(key: StatRow['key'], value: number | null): string {
  if (value == null) return '—';
  return key === 'possession' ? `${Math.round(value)}%` : value.toFixed(1);
}
