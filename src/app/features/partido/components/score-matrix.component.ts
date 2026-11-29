import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { pctText } from '../partido-format';

interface Cell {
  home: number;
  away: number;
  text: string;
  /** 0 a 5: intensidad del fondo. 0–3 llevan texto claro; 4–5, texto oscuro. */
  level: number;
  /** 1 a 4 si está entre los cuatro marcadores más probables. */
  rank: number | null;
  actual: boolean;
  /** Contexto para lectores de pantalla: " %, 1 a 0, el 1.º más probable". */
  sr: string;
}

/**
 * Mapa de marcadores: filas = goles del local, columnas = goles del visitante.
 * La intensidad del fondo (tonos del color secundario) depende de la probabilidad, pero el
 * porcentaje siempre está escrito. Los cuatro más probables llevan su número de orden y
 * negritas; el resultado real, un borde claro. Nada depende solo del color.
 */
@Component({
  selector: 'app-score-matrix',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="wrap">
      <table class="matrix">
        <caption class="visually-hidden">
          Probabilidad de cada marcador en porcentaje. Filas: goles de {{ homeName() }}. Columnas: goles de {{ awayName() }}.
        </caption>
        <thead>
          <tr>
            <th scope="col" class="corner"><span class="axis">{{ homeName() }} ↓ · {{ awayName() }} →</span></th>
            @for (c of cols(); track c) { <th scope="col" class="head mono">{{ c }}</th> }
          </tr>
        </thead>
        <tbody>
          @for (row of rows(); track $index) {
            <tr>
              <th scope="row" class="head mono">{{ $index }}</th>
              @for (cell of row; track cell.away) {
                <td class="cell mono" [class]="'cell mono l' + cell.level" [class.is-top]="cell.rank" [class.is-actual]="cell.actual">
                  @if (cell.rank) { <span class="rank" aria-hidden="true">{{ cell.rank }}</span> }
                  {{ cell.text }}
                  <span class="visually-hidden">{{ cell.sr }}</span>
                </td>
              }
            </tr>
          }
        </tbody>
      </table>
    </div>
    <p class="other">
      Otros marcadores <span class="muted">(con más de {{ maxGoals() }} goles de algún equipo)</span>:
      <strong class="mono">{{ other() }}</strong>
    </p>
    <p class="legend">
      Valores en %. Número pequeño: los 4 marcadores más probables (en negritas).
      @if (hasActual()) { Borde claro: el resultado real. }
    </p>
  `,
  styles: `
    :host { display: grid; gap: var(--space-2); min-width: 0; }
    .wrap { min-width: 0; }
    .matrix { width: 100%; border-collapse: separate; border-spacing: 3px; table-layout: fixed; }
    .head { font-size: var(--text-xs); font-weight: 700; color: var(--color-text); text-align: center; }
    th.head[scope='row'] { width: 2.2em; }
    .corner { width: 2.2em; text-align: left; vertical-align: bottom; }
    .axis { display: none; }
    .cell {
      position: relative;
      height: 40px; padding: 0 2px;
      border-radius: var(--radius-xs);
      text-align: center; font-size: 0.75rem; font-weight: 500;
    }
    /* Intensidad en tonos del color secundario sobre la tarjeta.
       0–3: texto claro (≥6:1). 4–5: texto oscuro (≥5.4:1). */
    .l0 { background: color-mix(in srgb, var(--palette-secondary) 6%, var(--color-surface)); color: var(--color-text); }
    .l1 { background: color-mix(in srgb, var(--palette-secondary) 16%, var(--color-surface)); color: var(--color-text); }
    .l2 { background: color-mix(in srgb, var(--palette-secondary) 28%, var(--color-surface)); color: var(--color-text); }
    .l3 { background: color-mix(in srgb, var(--palette-secondary) 42%, var(--color-surface)); color: var(--color-text); }
    .l4 { background: color-mix(in srgb, var(--palette-secondary) 78%, var(--color-surface)); color: var(--color-on-secondary); }
    .l5 { background: var(--palette-secondary); color: var(--color-on-secondary); }
    .is-top { font-weight: 800; }
    .rank {
      position: absolute; top: 2px; left: 4px;
      font-size: 0.6875rem; font-weight: 700; line-height: 1;
    }
    /* Resultado real: borde claro grueso (separado por un aro del color de la tarjeta). */
    .is-actual { box-shadow: inset 0 0 0 2px var(--color-surface), inset 0 0 0 4px var(--color-result-ring); }
    .other { font-size: var(--text-sm); }
    .muted { color: var(--color-text-muted); }
    .legend { font-size: var(--text-xs); color: var(--color-text-muted); }
    @media (min-width: 640px) {
      .cell { height: 44px; font-size: var(--text-xs); }
      .corner { width: 4.5em; }
      th.head[scope='row'] { width: 4.5em; }
      .axis { display: block; font-size: 0.6875rem; font-weight: 500; color: var(--color-text-muted); line-height: 1.3; }
    }
  `,
})
export class ScoreMatrixComponent {
  readonly probabilities = input.required<number[][]>();
  readonly maxGoals = input.required<number>();
  readonly otherProbability = input.required<number>();
  readonly homeName = input.required<string>();
  readonly awayName = input.required<string>();
  /** Marcador real al minuto 90 si el partido ya terminó. */
  readonly actual = input<{ home: number; away: number } | null>(null);

  protected readonly cols = computed(() => Array.from({ length: this.maxGoals() + 1 }, (_, i) => i));
  protected readonly other = computed(() => pctText(this.otherProbability()));
  protected readonly hasActual = computed(() => {
    const a = this.actual();
    return !!a && a.home <= this.maxGoals() && a.away <= this.maxGoals();
  });

  protected readonly rows = computed<Cell[][]>(() => {
    const m = this.probabilities();
    const flat = m.flatMap((row, h) => row.map((p, a) => ({ h, a, p })));
    const max = Math.max(...flat.map((c) => c.p), 0) || 1;
    const top = [...flat].sort((x, y) => y.p - x.p).slice(0, 4);
    const actual = this.actual();
    return m.map((row, h) =>
      row.map((p, a) => {
        const ratio = p / max;
        const rankIndex = top.findIndex((t) => t.h === h && t.a === a);
        const isActual = !!actual && actual.home === h && actual.away === a;
        const sr = [` %, ${h} a ${a}`, rankIndex >= 0 ? `el ${rankIndex + 1}.º más probable` : '', isActual ? 'resultado real' : '']
          .filter(Boolean)
          .join(', ');
        return {
          home: h,
          away: a,
          text: pctText(p, true),
          level: ratio < 0.15 ? 0 : ratio < 0.35 ? 1 : ratio < 0.55 ? 2 : ratio < 0.75 ? 3 : ratio < 0.9 ? 4 : 5,
          rank: rankIndex >= 0 ? rankIndex + 1 : null,
          actual: isActual,
          sr,
        };
      }),
    );
  });
}
