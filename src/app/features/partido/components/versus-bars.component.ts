import { ChangeDetectionStrategy, Component, input } from '@angular/core';

export interface VersusRow {
  key: string;
  label: string;
  /** Valor ya formateado ("1.6", "47 %", "—"). */
  home: string;
  away: string;
  /** Ancho de cada barra, de 0 a 100. */
  homeWidth: number;
  awayWidth: number;
  /** Nota pequeña bajo la etiqueta, por ejemplo cuántos partidos entraron. */
  note?: string | null;
}

/**
 * Barras horizontales enfrentadas: el local crece hacia la izquierda desde el centro y el
 * visitante hacia la derecha, con el número siempre visible. Los equipos se distinguen por
 * posición y nombre además del tono (naranja intenso y naranja claro).
 */
@Component({
  selector: 'app-versus-bars',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="teams" aria-hidden="true">
      <span class="team"><i class="key key--home"></i>{{ homeName() }}</span>
      <span class="team team--away">{{ awayName() }}<i class="key key--away"></i></span>
    </div>
    <dl class="rows">
      @for (r of rows(); track r.key) {
        <div class="row">
          <dt class="label">
            {{ r.label }}
            @if (r.note) { <span class="row-note">{{ r.note }}</span> }
          </dt>
          <dd class="side side--home">
            <span class="visually-hidden">{{ homeName() }}: </span>
            <span class="value mono">{{ r.home }}</span>
            <span class="track" aria-hidden="true"><span class="bar bar--home" [style.width.%]="r.homeWidth"></span></span>
          </dd>
          <dd class="side side--away">
            <span class="visually-hidden">{{ awayName() }}: </span>
            <span class="track" aria-hidden="true"><span class="bar bar--away" [style.width.%]="r.awayWidth"></span></span>
            <span class="value mono">{{ r.away }}</span>
          </dd>
        </div>
      }
    </dl>
  `,
  styles: `
    :host { display: grid; gap: var(--space-2); font-size: var(--text-sm); min-width: 0; }
    .teams { display: flex; justify-content: space-between; gap: var(--space-3); font-size: var(--text-xs); font-weight: 700; }
    .team { display: inline-flex; align-items: center; gap: 6px; min-width: 0; }
    .team--away { text-align: right; }
    .key { flex: none; width: 10px; height: 10px; border-radius: 2px; }
    .key--home, .bar--home { background: var(--color-team-home); }
    .key--away, .bar--away { background: var(--color-team-away); }
    .rows { display: grid; gap: var(--space-3); margin: 0; }
    .row {
      display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
      grid-template-areas: 'label label' 'home away';
      column-gap: 4px; row-gap: 2px;
    }
    .label { grid-area: label; justify-self: center; text-align: center; font-size: var(--text-xs); color: var(--color-text-muted); }
    .row-note { display: block; font-size: 0.75rem; }
    .side { display: flex; align-items: center; gap: var(--space-2); margin: 0; }
    .side--home { grid-area: home; }
    .side--away { grid-area: away; }
    .value { flex: none; min-width: 3.4em; font-weight: 700; }
    .side--away .value { text-align: right; }
    .track { position: relative; flex: 1; height: 10px; border-radius: var(--radius-pill); background: var(--color-track); }
    .bar { position: absolute; top: 0; bottom: 0; border-radius: inherit; }
    .bar--home { right: 0; }
    .bar--away { left: 0; }
  `,
})
export class VersusBarsComponent {
  readonly rows = input.required<VersusRow[]>();
  readonly homeName = input.required<string>();
  readonly awayName = input.required<string>();
}

/** Fila con escala respecto al mayor de los dos (o a 100 en porcentajes). */
export function versusRow(
  key: string,
  label: string,
  home: number | null,
  away: number | null,
  format: (v: number) => string,
  opts: { percent?: boolean; note?: string | null } = {},
): VersusRow {
  const scale = opts.percent ? 100 : Math.max(home ?? 0, away ?? 0) || 1;
  const w = (v: number | null) => (v == null ? 0 : Math.min(100, (v / scale) * 100));
  return {
    key,
    label,
    home: home == null ? '—' : format(home),
    away: away == null ? '—' : format(away),
    homeWidth: w(home),
    awayWidth: w(away),
    note: opts.note ?? null,
  };
}
