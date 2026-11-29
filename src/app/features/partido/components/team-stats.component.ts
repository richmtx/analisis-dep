import { ChangeDetectionStrategy, Component, computed, input, signal } from '@angular/core';
import { ComparedStatsBlock, StatAverage, TeamComparedStats } from '../../../core/models';
import { VersusBarsComponent, versusRow, VersusRow } from './versus-bars.component';

type Scope = 'last5' | 'season';

const ROWS: { key: Exclude<keyof ComparedStatsBlock, 'matches'>; label: string; digits: number; percent?: boolean }[] = [
  { key: 'goalsFor', label: 'Goles a favor', digits: 1 },
  { key: 'goalsAgainst', label: 'Goles en contra', digits: 1 },
  { key: 'expectedGoals', label: 'xG (goles esperados)', digits: 2 },
  { key: 'shots', label: 'Tiros', digits: 1 },
  { key: 'shotsOnGoal', label: 'Tiros a puerta', digits: 1 },
  { key: 'possession', label: 'Posesión', digits: 0, percent: true },
  { key: 'corners', label: 'Córners', digits: 1 },
  { key: 'fouls', label: 'Faltas', digits: 1 },
  { key: 'yellowCards', label: 'Tarjetas amarillas', digits: 1 },
  { key: 'redCards', label: 'Tarjetas rojas', digits: 2 },
];

/**
 * Estadísticas promedio de liga de ambos equipos, con selector "Últimos 5" / "Temporada".
 * Dice cuántos partidos entraron en cada promedio; si una estadística tiene menos partidos
 * que el resto (por ejemplo xG), lo indica en esa fila. Las filas sin datos no se muestran.
 */
@Component({
  selector: 'app-team-stats',
  imports: [VersusBarsComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="head">
      <h3 id="pt-stats" class="section-title">Estadísticas comparadas</h3>
      <div class="seg" role="group" aria-label="Partidos que entran en los promedios">
        <button type="button" [attr.aria-pressed]="scope() === 'last5'" (click)="scope.set('last5')">Últimos 5</button>
        <button type="button" [attr.aria-pressed]="scope() === 'season'" (click)="scope.set('season')">Temporada</button>
      </div>
    </div>
    <p class="note">{{ caption() }}</p>
    @if (rows().length) {
      <app-versus-bars [rows]="rows()" [homeName]="homeName()" [awayName]="awayName()" />
    } @else {
      <p class="muted">Sin estadísticas de liga para estos equipos.</p>
    }
  `,
  styles: `
    :host { display: grid; gap: var(--space-3); min-width: 0; }
    .head { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: var(--space-2); }
    .note { font-size: var(--text-xs); color: var(--color-text-muted); }
    .muted { font-size: var(--text-sm); color: var(--color-text-muted); }
    /* Selector segmentado: el activo lleva borde, subrayado naranja y negritas (no solo color). */
    .seg {
      display: inline-flex; padding: 2px; gap: 2px;
      border: 1px solid var(--color-border-strong); border-radius: var(--radius-sm);
      background: var(--color-surface-muted);
    }
    .seg button {
      min-height: 36px; padding: 0 var(--space-3);
      border: 1px solid transparent; border-radius: var(--radius-xs);
      background: transparent; color: var(--color-text-muted);
      font-size: var(--text-xs); font-weight: 500; cursor: pointer;
    }
    .seg button:hover { color: var(--color-text); }
    .seg button[aria-pressed='true'] {
      background: var(--color-surface-raised); color: var(--color-text); font-weight: 700;
      border-color: var(--color-line); box-shadow: inset 0 -3px 0 var(--color-line);
    }
  `,
})
export class TeamStatsComponent {
  readonly stats = input.required<{ home: TeamComparedStats; away: TeamComparedStats }>();
  readonly homeName = input.required<string>();
  readonly awayName = input.required<string>();

  protected readonly scope = signal<Scope>('last5');

  protected readonly caption = computed(() => {
    const s = this.stats();
    const scope = this.scope();
    const h = s.home[scope].matches;
    const a = s.away[scope].matches;
    const what = scope === 'last5' ? 'Promedio de los últimos 5 partidos de liga' : 'Promedio de la temporada de liga';
    return `${what}. Partidos que entraron: ${this.homeName()} ${h} · ${this.awayName()} ${a}.`;
  });

  protected readonly rows = computed<VersusRow[]>(() => {
    const scope = this.scope();
    const home = this.stats().home[scope];
    const away = this.stats().away[scope];
    return ROWS.filter((r) => home[r.key].average != null || away[r.key].average != null).map((r) => {
      const h: StatAverage = home[r.key];
      const a: StatAverage = away[r.key];
      const partial = h.matches !== home.matches || a.matches !== away.matches;
      return versusRow(
        r.key,
        r.label,
        h.average,
        a.average,
        (v) => (r.percent ? `${Math.round(v)} %` : v.toFixed(r.digits)),
        { percent: r.percent, note: partial ? `con ${h.matches} y ${a.matches} partidos` : null },
      );
    });
  });
}
