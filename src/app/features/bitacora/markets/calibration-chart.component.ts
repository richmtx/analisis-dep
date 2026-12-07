import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { CalibrationBin } from '../../../core/models';

/** Medidas del dibujo (unidades del viewBox). */
const W = 360;
const L = 40;
const R = 12;
const T = 12;
const PLOT = 200;
/** Franja de casos: una casilla por rango de 10 %, alineada con las marcas del eje x. */
const STRIP_TOP = T + PLOT + 62;
const ROW_H = 20;
const H = STRIP_TOP + ROW_H + 2;
const H2 = STRIP_TOP + 2 * ROW_H + 2;

const x = (p: number) => L + p * (W - L - R);
const y = (p: number) => T + (1 - p) * PLOT;

const pctText = (v: number) => `${Math.round(v * 100)} %`;

const toPoints = (bins: readonly CalibrationBin[], who: string) =>
  bins
    .filter((b) => b.cases > 0 && b.predicted != null && b.observed != null)
    .map((b) => ({
      range: b.range,
      cx: x(b.predicted!),
      cy: y(b.observed!),
      tip: `${who} · rango ${b.range}: dijo ${pctText(b.predicted!)} en promedio y pasó ${pctText(b.observed!)} de las veces (${b.cases} casos)`,
    }));

const polyline = (pts: readonly { cx: number; cy: number }[]) =>
  pts.length > 1 ? pts.map((p) => `${p.cx},${p.cy}`).join(' ') : '';

/**
 * Gráfica de calibración: por rango de 10 %, probabilidad media predicha (eje x) contra
 * frecuencia con la que ocurrió (eje y). La diagonal punteada es la calibración ideal.
 * Debajo, una franja con una casilla por rango de 10 % (alineada con las marcas del eje x)
 * con el número de casos de ese rango; cada punto dice además su rango y sus casos al pasar
 * el cursor. Con pocos casos se muestra atenuada.
 * Con `compare` dibuja además una segunda serie (mercado o referencia) en gris, con línea
 * discontinua y marcas cuadradas, para que se distinga también sin color.
 * Incluye una tabla oculta con los mismos datos para lectores de pantalla.
 */
@Component({
  selector: 'app-calibration-chart',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '[class.is-low]': 'lowSample()' },
  template: `
    <figure>
      <svg [attr.viewBox]="'0 0 ' + w + ' ' + h()" role="img" [attr.aria-label]="summary()">
        @for (t of ticks; track t) {
          <line class="grid" [attr.x1]="x(0)" [attr.x2]="x(1)" [attr.y1]="y(t)" [attr.y2]="y(t)" />
          <text class="tick" [attr.x]="x(0) - 6" [attr.y]="y(t) + 4" text-anchor="end">{{ t * 100 }}</text>
          <text class="tick" [attr.x]="x(t)" [attr.y]="y(0) + 16" text-anchor="middle">{{ t * 100 }}</text>
        }
        @for (b of strip(); track b.range) {
          <line class="minor" [attr.x1]="x(b.from)" [attr.x2]="x(b.from)" [attr.y1]="y(0)" [attr.y2]="y(0) + 5" />
        }
        <line class="minor" [attr.x1]="x(1)" [attr.x2]="x(1)" [attr.y1]="y(0)" [attr.y2]="y(0) + 5" />
        <line class="ideal" [attr.x1]="x(0)" [attr.y1]="y(0)" [attr.x2]="x(1)" [attr.y2]="y(1)" />
        <text class="ideal-label" [attr.x]="x(0.9) + 4" [attr.y]="y(0.8)" text-anchor="start">Ideal</text>
        @if (path()) {
          <polyline class="line" [attr.points]="path()" />
        }
        @if (comparePath()) {
          <polyline class="line line--cmp" [attr.points]="comparePath()" />
        }
        @for (p of comparePoints(); track p.range) {
          <rect class="dot dot--cmp" [attr.x]="p.cx - 4" [attr.y]="p.cy - 4" width="8" height="8"><title>{{ p.tip }}</title></rect>
        }
        @for (p of points(); track p.range) {
          <circle class="dot" [attr.cx]="p.cx" [attr.cy]="p.cy" r="4.5"><title>{{ p.tip }}</title></circle>
        }
        <text class="axis" [attr.x]="x(0.5)" [attr.y]="y(0) + 34" text-anchor="middle">Probabilidad predicha (%)</text>
        <text class="strip-title" [attr.x]="x(0)" [attr.y]="stripTop - 6">Casos en cada rango de 10 %</text>
        <text class="axis" [attr.x]="12" [attr.y]="y(0.5)" text-anchor="middle" [attr.transform]="'rotate(-90 12 ' + y(0.5) + ')'">Ocurrió (%)</text>
        @if (compare()) {
          <circle class="dot" [attr.cx]="x(0) - 12" [attr.cy]="stripTop + rowH / 2" r="4" />
          <rect class="dot dot--cmp" [attr.x]="x(0) - 16" [attr.y]="stripTop + rowH * 1.5 - 4" width="8" height="8" />
        } @else {
          <text class="cases-label" [attr.x]="x(0) - 6" [attr.y]="stripTop + 14" text-anchor="end">n</text>
        }
        @for (c of strip(); track c.range; let i = $index) {
          <g>
            <title>{{ c.tip }}</title>
            <rect class="cell" [class.is-alt]="i % 2 === 1" [attr.x]="x(c.from)" [attr.y]="stripTop" [attr.width]="x(c.to) - x(c.from)" [attr.height]="rowH * c.rows" />
            <text class="cases" [class.is-zero]="!c.cases" [attr.x]="x((c.from + c.to) / 2)" [attr.y]="stripTop + 14" text-anchor="middle">{{ c.cases }}</text>
            @if (c.cmpCases != null) {
              <text class="cases" [class.is-zero]="!c.cmpCases" [attr.x]="x((c.from + c.to) / 2)" [attr.y]="stripTop + rowH + 14" text-anchor="middle">{{ c.cmpCases }}</text>
            }
          </g>
        }
        @if (!points().length) {
          <text class="no-data" [attr.x]="x(0.5)" [attr.y]="y(0.55)" text-anchor="middle">Todavía no hay casos calificados</text>
        }
      </svg>
      <figcaption>
        @if (compare()) {
          <span class="key"><span class="swatch swatch--model" aria-hidden="true"></span>{{ seriesLabel() }} (círculo)</span>
          <span class="key"><span class="swatch swatch--cmp" aria-hidden="true"></span>{{ compareLabel() }} (cuadro)</span>
          <span class="key"><span class="swatch swatch--ideal" aria-hidden="true"></span>Ideal: predicho = ocurrido</span>
          <span class="key">Casillas de abajo: casos de cada rango (fila de arriba {{ seriesLabel().toLowerCase() }}, de abajo {{ compareLabel().toLowerCase() }})</span>
        } @else {
          <span class="key"><span class="swatch swatch--model" aria-hidden="true"></span>Modelo (punto = rango de 10 %)</span>
          <span class="key"><span class="swatch swatch--ideal" aria-hidden="true"></span>Ideal: predicho = ocurrido</span>
          <span class="key">Casillas de abajo: casos de cada rango de 10 %</span>
        }
      </figcaption>
    </figure>
    <div class="visually-hidden">
    <table>
      <caption>Calibración por rango de probabilidad</caption>
      <thead>
        <tr>
          <th scope="col">Rango</th><th scope="col">Casos</th><th scope="col">Predicho</th><th scope="col">Ocurrió</th>
          @if (compare()) {
            <th scope="col">Casos ({{ compareLabel() }})</th><th scope="col">Predicho ({{ compareLabel() }})</th><th scope="col">Ocurrió ({{ compareLabel() }})</th>
          }
        </tr>
      </thead>
      <tbody>
        @for (r of tableRows(); track r.b.range) {
          <tr>
            <th scope="row">{{ r.b.range }}</th>
            <td>{{ r.b.cases }}</td>
            <td>{{ r.b.predicted == null ? '—' : pct(r.b.predicted) }}</td>
            <td>{{ r.b.observed == null ? '—' : pct(r.b.observed) }}</td>
            @if (compare()) {
              <td>{{ r.c?.cases ?? '—' }}</td>
              <td>{{ pctOrDash(r.c?.predicted) }}</td>
              <td>{{ pctOrDash(r.c?.observed) }}</td>
            }
          </tr>
        }
      </tbody>
    </table>
    </div>
  `,
  styles: `
    :host { display: block; min-width: 0; }
    figure { margin: 0; display: grid; gap: var(--space-2); }
    svg { display: block; width: 100%; max-width: 520px; height: auto; overflow: visible; }
    :host(.is-low) svg { opacity: 0.55; }
    .grid { stroke: var(--color-border); stroke-width: 1; }
    .minor { stroke: var(--color-text-muted); stroke-width: 1; }
    .cell { fill: transparent; stroke: var(--color-border-strong); stroke-width: 1; }
    .cell.is-alt { fill: color-mix(in srgb, var(--color-text) 5%, transparent); }
    .strip-title { fill: var(--color-text-muted); font-size: 10px; }
    .tick, .cases-label { fill: var(--color-text-muted); font-size: 11px; font-family: var(--font-mono); }
    .axis { fill: var(--color-text-muted); font-size: 11px; }
    .ideal { stroke: var(--color-text-muted); stroke-width: 1.5; stroke-dasharray: 5 4; }
    .ideal-label { fill: var(--color-text-muted); font-size: 11px; }
    .line { fill: none; stroke: var(--seg-home); stroke-width: 2; stroke-linejoin: round; }
    .dot { fill: var(--seg-home); stroke: var(--color-surface); stroke-width: 2; }
    .line--cmp { stroke: var(--mkt-home); stroke-dasharray: 6 4; }
    .dot--cmp { fill: var(--mkt-home); }
    .cases { fill: var(--color-text); font-size: 11px; font-family: var(--font-mono); font-weight: 600; }
    .cases.is-zero { fill: var(--color-text-muted); font-weight: 400; }
    .no-data { fill: var(--color-text); font-size: 13px; font-weight: 600; }
    figcaption { display: flex; flex-wrap: wrap; gap: 2px var(--space-4); font-size: var(--text-xs); color: var(--color-text-muted); }
    .key { display: inline-flex; align-items: center; gap: 6px; }
    .swatch { display: inline-block; width: 16px; }
    .swatch--model { height: 8px; border-radius: 4px; background: var(--seg-home); }
    .swatch--ideal { border-top: 2px dashed var(--color-text-muted); }
    .swatch--cmp { height: 8px; width: 8px; background: var(--mkt-home); }
  `,
})
export class CalibrationChartComponent {
  readonly bins = input.required<readonly CalibrationBin[]>();
  readonly lowSample = input(false);
  /** "Liga MX · Goles totales 2.5", para el texto alternativo. */
  readonly label = input('');
  /** Segunda serie opcional (mercado o referencia), con los mismos rangos. */
  readonly compare = input<readonly CalibrationBin[] | null>(null);
  readonly seriesLabel = input('Modelo');
  readonly compareLabel = input('Mercado');

  protected readonly w = W;
  protected readonly h = computed(() => (this.compare() ? H2 : H));
  protected readonly stripTop = STRIP_TOP;
  protected readonly rowH = ROW_H;
  protected readonly ticks = [0, 0.2, 0.4, 0.6, 0.8, 1];
  protected readonly x = x;
  protected readonly y = y;

  protected readonly points = computed(() => toPoints(this.bins(), this.seriesLabel()));

  /** Casillas de la franja de casos: un rango cada una, con los casos de las dos series. */
  protected readonly strip = computed(() => {
    const cmp = this.compare();
    return this.bins().map((b, i) => {
      const c = cmp ? (cmp[i] ?? null) : null;
      const cmpCases = cmp ? (c?.cases ?? 0) : null;
      const tip = `Rango ${b.range}: ${b.cases} casos ${cmp ? `de ${this.seriesLabel().toLowerCase()} y ${cmpCases} de ${this.compareLabel().toLowerCase()}` : ''}`.trim();
      return { range: b.range, from: b.from, to: b.to, cases: b.cases, cmpCases, rows: cmp ? 2 : 1, tip };
    });
  });

  protected readonly path = computed(() => polyline(this.points()));

  /** Filas de la tabla oculta: cada rango con su par de la serie de comparación (si la hay). */
  protected readonly tableRows = computed(() => {
    const cmp = this.compare() ?? [];
    return this.bins().map((b, i): { b: CalibrationBin; c: CalibrationBin | null } => ({ b, c: cmp[i] ?? null }));
  });

  protected readonly comparePoints = computed(() => toPoints(this.compare() ?? [], this.compareLabel()));
  protected readonly comparePath = computed(() => polyline(this.comparePoints()));

  protected readonly summary = computed(() => {
    const n = this.bins().reduce((a, b) => a + b.cases, 0);
    const vs = this.compare() ? ` ${this.seriesLabel()} contra ${this.compareLabel()}` : '';
    const base = `Gráfica de calibración${this.label() ? ` de ${this.label()}` : ''}${vs}: ${n} probabilidades en rangos de 10 %.`;
    return this.lowSample() ? `${base} Pocos datos.` : base;
  });

  protected pctOrDash(v: number | null | undefined): string {
    return v == null ? '—' : this.pct(v);
  }

  protected pct(v: number): string {
    return `${Math.round(v * 100)} %`;
  }
}
