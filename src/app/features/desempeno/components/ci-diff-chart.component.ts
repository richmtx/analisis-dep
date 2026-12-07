import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { signed3 } from '../performance-view';
import { chartWidth } from './chart-width';

export interface CiRow {
  key: string | number;
  label: string;
  /** Línea pequeña debajo de la etiqueta ("Prueba final"). */
  sub?: string;
  mean: number | null;
  lo: number | null;
  hi: number | null;
}

const R = 16;
const TOP = 34;
const ROW = 46;

/**
 * Diferencia modelo − mercado con su intervalo de confianza del 95 %: un punto (la media)
 * con una barra horizontal (el intervalo) y una línea vertical en cero.
 * A la izquierda del cero gana el modelo (naranja); a la derecha, el mercado (gris).
 * Si la barra cruza el cero no hay diferencia clara. El lado se dice también con texto
 * arriba de la gráfica y en la tabla oculta, no solo con color.
 * Se dibuja al ancho real del contenedor (escala 1:1): llena el espacio sin agrandar el texto;
 * con espacio, escribe el valor junto a cada barra.
 */
@Component({
  selector: 'app-ci-diff-chart',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <figure>
      <svg [attr.viewBox]="'0 0 ' + w() + ' ' + h()" [attr.height]="h()" role="img" [attr.aria-label]="summary()">
        <rect class="side side--model" [attr.x]="x0()" y="20" [attr.width]="sx(0) - x0()" [attr.height]="h() - 40" />
        <rect class="side side--market" [attr.x]="sx(0)" y="20" [attr.width]="x1() - sx(0)" [attr.height]="h() - 40" />
        <text class="side-label side-label--model" [attr.x]="sx(0) - 8" y="13" text-anchor="end">← Mejor el modelo</text>
        <text class="side-label" [attr.x]="sx(0) + 8" y="13" text-anchor="start">Mejor el mercado →</text>

        @for (t of ticks(); track t) {
          <line class="grid" [attr.x1]="sx(t)" [attr.x2]="sx(t)" y1="20" [attr.y2]="h() - 20" />
          <text class="tick" [attr.x]="sx(t)" [attr.y]="h() - 6" text-anchor="middle">{{ tickText(t) }}</text>
        }
        <line class="zero" [attr.x1]="sx(0)" [attr.x2]="sx(0)" y1="20" [attr.y2]="h() - 20" />

        @for (r of drawn(); track r.key; let i = $index) {
          <g [attr.transform]="'translate(0 ' + (top + i * row) + ')'">
            <text class="row-label" x="0" [attr.y]="r.sub ? row / 2 - 3 : row / 2 + 4">{{ r.label }}</text>
            @if (r.sub) {
              <text class="row-sub" x="0" [attr.y]="row / 2 + 11">{{ r.sub }}</text>
            }
            @if (r.ok) {
              <g [class]="'mark mark--' + r.side">
                <line class="ci" [attr.x1]="r.x1" [attr.x2]="r.x2" [attr.y1]="row / 2" [attr.y2]="row / 2" />
                <line class="cap" [attr.x1]="r.x1" [attr.x2]="r.x1" [attr.y1]="row / 2 - 6" [attr.y2]="row / 2 + 6" />
                <line class="cap" [attr.x1]="r.x2" [attr.x2]="r.x2" [attr.y1]="row / 2 - 6" [attr.y2]="row / 2 + 6" />
                <circle class="dot" [attr.cx]="r.cx" [attr.cy]="row / 2" r="6" />
              </g>
              @if (wide()) {
                <text class="val" [attr.x]="r.x2 + 10" [attr.y]="row / 2 + 4">{{ s3(r.mean) }}</text>
              }
            } @else {
              <text class="row-sub" [attr.x]="sx(0) + 8" [attr.y]="row / 2 + 4">Sin datos</text>
            }
          </g>
        }
      </svg>
      <figcaption>
        <span>Punto: diferencia de log loss (modelo − mercado). Barra: intervalo de confianza del 95 %.</span>
        <span>Si la barra cruza la línea del 0, no hay partidos suficientes para separarlos.</span>
      </figcaption>
    </figure>
    <div class="visually-hidden">
    <table>
      <caption>Diferencia de log loss modelo − mercado con intervalo de confianza del 95 %</caption>
      <thead><tr><th scope="col">Fila</th><th scope="col">Diferencia</th><th scope="col">Desde</th><th scope="col">Hasta</th><th scope="col">Lectura</th></tr></thead>
      <tbody>
        @for (r of drawn(); track r.key) {
          <tr>
            <th scope="row">{{ r.label }}</th>
            <td>{{ s3(r.mean) }}</td><td>{{ s3(r.lo) }}</td><td>{{ s3(r.hi) }}</td><td>{{ r.reading }}</td>
          </tr>
        }
      </tbody>
    </table>
    </div>
  `,
  styles: `
    :host { display: block; min-width: 0; }
    figure { margin: 0; display: grid; gap: var(--space-2); }
    svg { display: block; width: 100%; }
    .val { fill: var(--color-text-muted); font-size: 11px; font-family: var(--font-mono); }
    .side--model { fill: color-mix(in srgb, var(--seg-home) 7%, transparent); }
    .side--market { fill: color-mix(in srgb, var(--mkt-home) 7%, transparent); }
    .side-label { fill: var(--color-text-muted); font-size: 11px; font-weight: 600; }
    .side-label--model { fill: var(--seg-home); }
    .grid { stroke: var(--color-border); stroke-width: 1; }
    .zero { stroke: var(--color-text); stroke-width: 1.5; }
    .tick { fill: var(--color-text-muted); font-size: 10px; font-family: var(--font-mono); }
    .row-label { fill: var(--color-text); font-size: 13px; font-weight: 700; font-family: var(--font-mono); }
    .row-sub { fill: var(--color-text-muted); font-size: 10px; }
    .ci, .cap { stroke-width: 2.5; stroke-linecap: round; }
    .mark--model .ci, .mark--model .cap { stroke: var(--seg-home); }
    .mark--model .dot { fill: var(--seg-home); }
    .mark--market .ci, .mark--market .cap { stroke: var(--mkt-home); }
    .mark--market .dot { fill: var(--mkt-home); }
    .mark--tie .ci, .mark--tie .cap { stroke: var(--color-text-muted); stroke-dasharray: 4 3; }
    .mark--tie .dot { fill: var(--color-surface); stroke: var(--color-text); stroke-width: 2; }
    .dot { stroke: var(--color-surface); stroke-width: 2; }
    figcaption { display: grid; gap: 2px; font-size: var(--text-xs); color: var(--color-text-muted); }
  `,
})
export class CiDiffChartComponent {
  readonly rows = input.required<readonly CiRow[]>();
  /** Para el texto alternativo: "Liga MX, temporadas 2023 a 2025". */
  readonly label = input('');

  protected readonly w = chartWidth(360, 280);
  /** Con espacio: columna de etiquetas más ancha y el valor escrito junto a cada barra. */
  protected readonly wide = computed(() => this.w() >= 560);
  private readonly labelW = computed(() => (this.wide() ? 150 : 84));
  /** Margen derecho: deja lugar para el valor escrito. */
  private readonly right = computed(() => (this.wide() ? 70 : R));
  protected readonly top = TOP;
  protected readonly row = ROW;
  protected readonly h = computed(() => TOP + this.rows().length * ROW + 24);
  protected readonly s3 = signed3;

  /** Escala simétrica alrededor del cero, con un mínimo para que se vea algo. */
  private readonly span = computed(() => {
    const vals = this.rows().flatMap((r) => [r.lo, r.hi, r.mean]).filter((v): v is number => v != null);
    const m = Math.max(0.02, ...vals.map((v) => Math.abs(v)));
    return Math.ceil(m * 1.15 * 100) / 100;
  });

  protected readonly x0 = () => this.labelW();
  protected readonly x1 = () => this.w() - this.right();
  protected readonly sx = (v: number) => {
    const s = this.span();
    return this.labelW() + ((v + s) / (2 * s)) * (this.w() - this.right() - this.labelW());
  };

  protected readonly ticks = computed(() => {
    const s = this.span();
    return [-s, -s / 2, 0, s / 2, s];
  });

  protected tickText(t: number): string {
    return t === 0 ? '0' : signed3(t).replace(/0+$/, '').replace(/\.$/, '');
  }

  protected readonly drawn = computed(() =>
    this.rows().map((r) => {
      const ok = r.mean != null && r.lo != null && r.hi != null;
      const side = !ok ? 'tie' : r.lo! > 0 ? 'market' : r.hi! < 0 ? 'model' : 'tie';
      const reading =
        side === 'market' ? 'Mejor el mercado, con claridad' : side === 'model' ? 'Mejor el modelo, con claridad' : 'Sin diferencia clara';
      return {
        ...r,
        ok,
        side,
        reading,
        cx: ok ? this.sx(r.mean!) : 0,
        x1: ok ? this.sx(r.lo!) : 0,
        x2: ok ? this.sx(r.hi!) : 0,
      };
    }),
  );

  protected readonly summary = computed(() => {
    const parts = this.drawn().map((r) => `${r.label}: ${r.reading.toLowerCase()} (${signed3(r.mean)})`);
    return `Diferencia de log loss modelo menos mercado${this.label() ? `, ${this.label()}` : ''}. Negativo favorece al modelo. ${parts.join('. ')}.`;
  });
}
