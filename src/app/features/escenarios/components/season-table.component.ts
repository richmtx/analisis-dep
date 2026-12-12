import { NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, input, signal } from '@angular/core';
import { ScenarioTeamRow, ScenarioZone } from '../../../core/models';
import { deltaPoints, deltaPp, DeltaView, positionsText, probText } from '../scenario-view';

type SortKey = 'position' | 'points';

interface Cell {
  key: string;
  label: string;
  text: string;
  /** Opacidad del fondo naranja (0 = sin fondo). */
  alpha: number;
  delta: DeltaView | null;
}

interface Row {
  id: number;
  name: string;
  logo: string | null;
  position: number;
  points: number;
  played: number;
  mean: string;
  range: string;
  /** Posiciones en % de la escala común de la barra. */
  bar: { from: number; to: number; mean: number; now: number };
  pointsDelta: DeltaView | null;
  cells: Cell[];
  sr: string;
}

/** Fondo proporcional a la probabilidad, con tope para que el texto claro siga leyéndose (≥5:1). */
const alphaOf = (p: number) => (p > 0 ? 0.06 + Math.min(1, p) * 0.5 : 0);

/**
 * Tabla principal de la simulación: una fila por equipo con su lugar actual, sus puntos,
 * los puntos finales esperados (promedio y rango del 10 al 90 % dibujado como barra) y una
 * columna por zona en el orden de la respuesta. Con un escenario activo, cada valor lleva
 * su diferencia contra la base en puntos porcentuales (texto y flecha, sin verde ni rojo).
 * En contenedores angostos cada equipo pasa a tarjeta.
 */
@Component({
  selector: 'app-season-table',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="toolbar">
      <div class="seg" role="group" aria-label="Ordenar la tabla">
        <span class="seg-label" aria-hidden="true">Ordenar por</span>
        <button type="button" class="seg-btn" [attr.aria-pressed]="sort() === 'position'" (click)="sort.set('position')">Posición actual</button>
        <button type="button" class="seg-btn" [attr.aria-pressed]="sort() === 'points'" (click)="sort.set('points')">Puntos esperados</button>
      </div>
      <p class="legend" aria-hidden="true">
        <span class="key"><span class="sw-band"></span>Rango del 10 al 90 %</span>
        <span class="key"><span class="sw-mean"></span>Promedio</span>
        <span class="key"><span class="sw-now"></span>Puntos actuales</span>
      </p>
    </div>

    <!-- Escritorio: tabla. -->
    <div class="table-wrap" role="region" aria-label="Tabla de probabilidades" tabindex="0">
      <table class="tbl">
        <caption class="visually-hidden">
          Probabilidades por zona de cada equipo{{ showDelta() ? ', con la diferencia contra la simulación base' : '' }}.
          Ordenada por {{ sort() === 'position' ? 'posición actual' : 'puntos esperados' }}.
        </caption>
        <thead>
          <tr>
            <th scope="col" class="c-pos" [attr.aria-sort]="sort() === 'position' ? 'ascending' : null">
              <abbr title="Posición actual">Pos.</abbr>
            </th>
            <th scope="col" class="c-team">Equipo</th>
            <th scope="col" class="c-pts"><abbr title="Puntos actuales">Pts</abbr></th>
            <th scope="col" class="c-exp" [attr.aria-sort]="sort() === 'points' ? 'descending' : null">
              Puntos finales esperados
              <span class="th-sub">promedio y rango 10–90 %</span>
            </th>
            @for (z of zones(); track z.key) {
              <th scope="col" class="c-zone" [attr.title]="z.label + ': ' + posText(z)">
                {{ z.label }}
                <span class="th-sub">{{ posText(z) }}</span>
              </th>
            }
          </tr>
        </thead>
        <tbody>
          @for (r of rows(); track r.id) {
            <tr>
              <td class="c-pos mono">{{ r.position }}</td>
              <th scope="row" class="c-team">
                <span class="team">
                  @if (r.logo) {
                    <img class="crest" [src]="r.logo" alt="" width="24" height="24" loading="lazy" />
                  } @else {
                    <span class="crest" aria-hidden="true"></span>
                  }
                  <span class="t-name">{{ r.name }}</span>
                </span>
              </th>
              <td class="c-pts mono">{{ r.points }}</td>
              <td class="c-exp">
                <div class="exp">
                  <span class="exp-num">
                    <strong class="mono">{{ r.mean }}</strong>
                    <span class="mono muted">{{ r.range }}</span>
                    @if (r.pointsDelta; as d) {
                      <span class="delta" [class]="'delta delta--' + d.dir">
                        <ng-container *ngTemplateOutlet="arrow; context: { $implicit: d.dir }" />{{ d.text }}
                      </span>
                    }
                  </span>
                  <span class="range" aria-hidden="true">
                    <span class="band" [style.left.%]="r.bar.from" [style.width.%]="r.bar.to - r.bar.from"></span>
                    <span class="now" [style.left.%]="r.bar.now"></span>
                    <span class="mean" [style.left.%]="r.bar.mean"></span>
                  </span>
                </div>
              </td>
              @for (c of r.cells; track c.key) {
                <td class="c-zone pc" [style.--a]="c.alpha">
                  <span class="v mono">{{ c.text }}</span>
                  @if (c.delta; as d) {
                    <span class="delta" [class]="'delta delta--' + d.dir">
                      <ng-container *ngTemplateOutlet="arrow; context: { $implicit: d.dir }" />{{ d.text }}
                      <span class="visually-hidden">({{ d.sr }})</span>
                    </span>
                  }
                </td>
              }
            </tr>
          }
        </tbody>
      </table>
    </div>

    <!-- Celular: una tarjeta por equipo. -->
    <ol class="cards" role="list" aria-label="Probabilidades por equipo">
      @for (r of rows(); track r.id) {
        <li class="card">
          <div class="card-head">
            <span class="pos mono" [attr.aria-label]="'Posición actual ' + r.position">{{ r.position }}</span>
            @if (r.logo) {
              <img class="crest" [src]="r.logo" alt="" width="28" height="28" loading="lazy" />
            }
            <span class="t-name">{{ r.name }}</span>
            <span class="pts"><strong class="mono">{{ r.points }}</strong> pts</span>
          </div>
          <div class="card-exp">
            <span class="k">Puntos finales esperados</span>
            <span class="exp-num">
              <strong class="mono">{{ r.mean }}</strong>
              <span class="mono muted">{{ r.range }}</span>
              @if (r.pointsDelta; as d) {
                <span class="delta" [class]="'delta delta--' + d.dir">
                  <ng-container *ngTemplateOutlet="arrow; context: { $implicit: d.dir }" />{{ d.text }}
                </span>
              }
            </span>
            <span class="range" aria-hidden="true">
              <span class="band" [style.left.%]="r.bar.from" [style.width.%]="r.bar.to - r.bar.from"></span>
              <span class="now" [style.left.%]="r.bar.now"></span>
              <span class="mean" [style.left.%]="r.bar.mean"></span>
            </span>
          </div>
          <dl class="zgrid">
            @for (c of r.cells; track c.key) {
              <div class="zitem pc" [style.--a]="c.alpha">
                <dt>{{ c.label }}</dt>
                <dd>
                  <span class="v mono">{{ c.text }}</span>
                  @if (c.delta; as d) {
                    <span class="delta" [class]="'delta delta--' + d.dir">
                      <ng-container *ngTemplateOutlet="arrow; context: { $implicit: d.dir }" />{{ d.text }}
                      <span class="visually-hidden">({{ d.sr }})</span>
                    </span>
                  }
                </dd>
              </div>
            }
          </dl>
        </li>
      }
    </ol>

    <ng-template #arrow let-dir>
      <svg class="arr" viewBox="0 0 10 10" aria-hidden="true">
        @if (dir === 'up') { <path d="M5 1.5 9 8H1z" /> } @else { <path d="M5 8.5 1 2h8z" /> }
      </svg>
    </ng-template>
  `,
  styles: `
    :host { display: grid; gap: var(--space-3); container-type: inline-size; min-width: 0; }

    .toolbar { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: var(--space-2) var(--space-4); }
    .seg { display: flex; flex-wrap: wrap; align-items: center; gap: var(--space-2); }
    .seg-label { font-size: var(--text-xs); font-weight: 700; }
    .seg-btn {
      min-height: var(--touch-min); padding: 0 var(--space-4);
      border: 1px solid var(--color-border-strong); border-radius: var(--radius-pill);
      background: var(--color-surface-raised); color: var(--color-text);
      font-size: var(--text-sm); font-weight: 600; cursor: pointer;
      transition: background-color var(--duration) var(--ease), border-color var(--duration) var(--ease);
    }
    .seg-btn:hover { border-color: var(--color-line); }
    .seg-btn[aria-pressed='true'] { border-color: var(--color-accent); box-shadow: inset 0 0 0 1px var(--color-accent); font-weight: 800; }
    .legend { display: flex; flex-wrap: wrap; gap: var(--space-1) var(--space-4); font-size: var(--text-xs); color: var(--color-text-muted); }
    .key { display: inline-flex; align-items: center; gap: 6px; }
    .sw-band { width: 18px; height: 8px; border-radius: var(--radius-pill); background: color-mix(in srgb, var(--color-line) 45%, transparent); }
    .sw-mean { width: 4px; height: 14px; border-radius: 2px; background: var(--color-line); }
    .sw-now { width: 2px; height: 14px; background: var(--color-text-muted); }

    /* ---------- Tabla ---------- */
    .table-wrap { display: none; overflow-x: auto; overscroll-behavior-x: contain; border: 1px solid var(--color-border); border-radius: var(--radius-md); }
    .tbl { width: 100%; border-collapse: collapse; font-size: var(--text-sm); }
    th, td { padding: var(--space-2) var(--space-2); text-align: center; vertical-align: middle; border-bottom: 1px solid var(--color-border); }
    thead th {
      position: sticky; top: 0; z-index: 1;
      background: var(--color-surface-raised); font-size: var(--text-xs); font-weight: 700; line-height: 1.25;
      vertical-align: bottom;
    }
    thead abbr { text-decoration: none; }
    .th-sub { display: block; font-weight: 500; color: var(--color-text-muted); }
    tbody tr:last-child > * { border-bottom: 0; }
    tbody tr:hover > * { background-color: var(--color-surface-muted); }
    .c-pos { width: 44px; color: var(--color-text-muted); }
    .c-team { text-align: left; font-weight: 600; min-width: 170px; }
    .c-pts { width: 48px; font-weight: 700; }
    .c-exp { min-width: 210px; text-align: left; }
    .c-zone { min-width: 88px; }
    .team { display: flex; align-items: center; gap: var(--space-2); min-width: 0; }
    .crest { flex: none; width: 24px; height: 24px; object-fit: contain; }
    .t-name { min-width: 0; overflow-wrap: anywhere; }

    /* Porcentaje: fondo naranja con opacidad proporcional (texto claro, ≥5:1). */
    .pc { background-color: color-mix(in srgb, var(--color-line) calc(var(--a, 0) * 100%), transparent); }
    tbody tr:hover > td.pc { background-color: color-mix(in srgb, var(--color-line) calc(var(--a, 0) * 100%), var(--color-surface-muted)); }
    .v { display: block; font-weight: 600; white-space: nowrap; }
    .delta { display: inline-flex; align-items: center; gap: 2px; font-size: var(--text-xs); font-weight: 700; white-space: nowrap; font-family: var(--font-mono); }
    .arr { width: 9px; height: 9px; fill: currentColor; }
    .delta--down { color: var(--color-text-muted); }

    .exp { display: grid; gap: 4px; }
    .exp-num { display: flex; flex-wrap: wrap; align-items: baseline; gap: 2px var(--space-2); }
    .range { position: relative; display: block; height: 14px; border-radius: var(--radius-pill); background: var(--color-track); }
    .band { position: absolute; top: 3px; bottom: 3px; border-radius: var(--radius-pill); background: color-mix(in srgb, var(--color-line) 45%, transparent); }
    .mean { position: absolute; top: 0; bottom: 0; width: 4px; margin-left: -2px; border-radius: 2px; background: var(--color-line); }
    .now { position: absolute; top: -2px; bottom: -2px; width: 2px; margin-left: -1px; background: var(--color-text-muted); }

    /* ---------- Tarjetas ---------- */
    .cards { display: grid; gap: var(--space-2); margin: 0; padding: 0; list-style: none; }
    .card { display: grid; gap: var(--space-3); padding: var(--space-3); border: 1px solid var(--color-border); border-radius: var(--radius-md); background: var(--color-surface-raised); }
    .card-head { display: flex; align-items: center; gap: var(--space-2); min-width: 0; }
    .card-head .crest { width: 28px; height: 28px; }
    .card-head .t-name { flex: 1; font-weight: 700; }
    .pos {
      flex: none; display: inline-grid; place-items: center; min-width: 28px; height: 28px; padding: 0 4px;
      border: 1px solid var(--color-border-strong); border-radius: var(--radius-xs); font-size: var(--text-xs); font-weight: 700;
    }
    .pts { flex: none; font-size: var(--text-sm); color: var(--color-text-muted); }
    .pts strong { color: var(--color-text); }
    .card-exp { display: grid; gap: 4px; }
    .k { font-size: var(--text-xs); color: var(--color-text-muted); }
    .zgrid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: var(--space-1); margin: 0; }
    .zitem { display: grid; gap: 2px; padding: var(--space-2); border: 1px solid var(--color-border); border-radius: var(--radius-xs); min-width: 0; }
    .zitem dt { font-size: var(--text-xs); color: var(--color-text); overflow-wrap: anywhere; }
    .zitem dd { margin: 0; display: flex; flex-wrap: wrap; align-items: baseline; gap: 2px var(--space-2); }

    @container (min-width: 560px) { .zgrid { grid-template-columns: repeat(3, minmax(0, 1fr)); } }
    @container (min-width: 960px) {
      .table-wrap { display: block; }
      .cards { display: none; }
    }
  `,
  imports: [NgTemplateOutlet],
})
export class SeasonTableComponent {
  readonly teams = input.required<readonly ScenarioTeamRow[]>();
  readonly zones = input.required<readonly ScenarioZone[]>();
  /** Muestra la diferencia contra la base (escenario activo). */
  readonly showDelta = input(false);

  protected readonly sort = signal<SortKey>('position');

  protected posText(z: ScenarioZone): string {
    return positionsText(z.positions);
  }

  protected readonly rows = computed<Row[]>(() => {
    const teams = this.teams();
    const zones = this.zones();
    const delta = this.showDelta();
    if (!teams.length) return [];
    const lo = Math.min(...teams.map((t) => Math.min(t.expected_points.p10, t.current.points)));
    const hi = Math.max(...teams.map((t) => t.expected_points.p90));
    const span = Math.max(1, hi - lo);
    const at = (x: number) => Math.max(0, Math.min(100, ((x - lo) / span) * 100));
    const rows = teams.map((t): Row => {
      const ep = t.expected_points;
      const name = t.name ?? `Equipo ${t.team_id}`;
      const cells = zones.map((z) => {
        const p = t.zones[z.key] ?? 0;
        return {
          key: z.key,
          label: z.label,
          text: probText(p),
          alpha: alphaOf(p),
          delta: delta ? deltaPp(t.delta_vs_base?.zones_pp[z.key]) : null,
        };
      });
      return {
        id: t.team_id,
        name,
        logo: t.logo,
        position: t.current.position,
        points: t.current.points,
        played: t.current.played,
        mean: ep.mean.toFixed(1),
        range: `${ep.p10}–${ep.p90}`,
        bar: { from: at(ep.p10), to: at(ep.p90), mean: at(ep.mean), now: at(t.current.points) },
        pointsDelta: delta ? deltaPoints(t.delta_vs_base?.expected_points) : null,
        cells,
        sr: `${name}: ${t.current.points} puntos actuales, ${ep.mean.toFixed(1)} esperados.`,
      };
    });
    const byPos = (a: Row, b: Row) => a.position - b.position;
    return this.sort() === 'position'
      ? rows.sort(byPos)
      : rows.sort((a, b) => Number(b.mean) - Number(a.mean) || byPos(a, b));
  });
}
