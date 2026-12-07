import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { fmt3, WeekPointView } from '../performance-view';
import { chartWidth } from './chart-width';

const L = 40;
const R = 52;
const T = 14;
const PLOT = 160;
const BASE = T + PLOT;
const H = BASE + 30;

/**
 * Log loss acumulado semana a semana: modelo (naranja, línea continua, círculos) contra
 * mercado (gris, línea discontinua, cuadros). Más bajo es mejor. El último valor de cada
 * línea va escrito al final. Las semanas con pocos datos llevan la marca hueca.
 * El eje y usa pasos iguales y redondos (0.01, 0.02, 0.05…). Se dibuja al ancho real del
 * contenedor (escala 1:1).
 */
@Component({
  selector: 'app-weekly-line-chart',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <figure>
      <svg [attr.viewBox]="'0 0 ' + w() + ' ' + h" [attr.height]="h" role="img" [attr.aria-label]="summary()">
        @for (t of ticks(); track t) {
          <line class="grid" [attr.x1]="l" [attr.x2]="w() - r" [attr.y1]="sy(t)" [attr.y2]="sy(t)" />
          <text class="tick" [attr.x]="l - 5" [attr.y]="sy(t) + 3.5" text-anchor="end">{{ t.toFixed(decimals()) }}</text>
        }
        <text class="tick" [attr.x]="l" y="8" text-anchor="start">Log loss acumulado (más bajo es mejor)</text>
        @for (p of pts(); track p.key; let i = $index) {
          @if (showLabel(i)) {
            <text class="tick" [attr.x]="p.x" [attr.y]="base + 18" text-anchor="middle">{{ p.label }}</text>
          }
        }
        @if (marketLine()) { <polyline class="line line--market" [attr.points]="marketLine()" /> }
        @if (modelLine()) { <polyline class="line line--model" [attr.points]="modelLine()" /> }
        @for (p of pts(); track p.key) {
          @if (p.yMarket != null) {
            <rect class="mk mk--market" [class.is-low]="p.low" [attr.x]="p.x - 4" [attr.y]="p.yMarket - 4" width="8" height="8" />
          }
          @if (p.yModel != null) {
            <circle class="mk mk--model" [class.is-low]="p.low" [attr.cx]="p.x" [attr.cy]="p.yModel" r="4.5" />
          }
        }
        @if (last(); as e) {
          @if (e.yModel != null) {
            <text class="end end--model" [attr.x]="e.x + 9" [attr.y]="e.labelModel + 4">{{ f3(e.model) }}</text>
          }
          @if (e.yMarket != null) {
            <text class="end" [attr.x]="e.x + 9" [attr.y]="e.labelMarket + 4">{{ f3(e.market) }}</text>
          }
        }
      </svg>
      <figcaption>
        <span class="key"><span class="sw sw--model" aria-hidden="true"></span>Modelo (línea continua)</span>
        <span class="key"><span class="sw sw--market" aria-hidden="true"></span>Mercado (línea discontinua)</span>
        @if (anyLow()) {
          <span class="key"><span class="sw sw--low" aria-hidden="true"></span>Marca hueca: pocos datos hasta esa semana</span>
        }
      </figcaption>
    </figure>
    <div class="visually-hidden">
    <table>
      <caption>Log loss acumulado por semana (lunes a domingo, hora de México)</caption>
      <thead><tr><th scope="col">Semana</th><th scope="col">Partidos con momio (acumulado)</th><th scope="col">Modelo</th><th scope="col">Mercado</th></tr></thead>
      <tbody>
        @for (p of points(); track p.key) {
          <tr><th scope="row">{{ p.range }}</th><td>{{ p.matches }}{{ p.low ? ' (pocos datos)' : '' }}</td><td>{{ f3(p.model) }}</td><td>{{ f3(p.market) }}</td></tr>
        }
      </tbody>
    </table>
    </div>
  `,
  styles: `
    :host { display: block; min-width: 0; }
    figure { margin: 0; display: grid; gap: var(--space-2); }
    svg { display: block; width: 100%; overflow: visible; }
    .grid { stroke: var(--color-border); stroke-width: 1; }
    .tick { fill: var(--color-text-muted); font-size: 10px; font-family: var(--font-mono); }
    .line { fill: none; stroke-width: 2.5; stroke-linejoin: round; stroke-linecap: round; }
    .line--model { stroke: var(--seg-home); }
    .line--market { stroke: var(--mkt-home); stroke-dasharray: 6 4; }
    .mk { stroke: var(--color-surface); stroke-width: 2; }
    .mk--model { fill: var(--seg-home); }
    .mk--market { fill: var(--mkt-home); }
    .mk.is-low { fill: var(--color-surface); stroke-width: 2; }
    .mk--model.is-low { stroke: var(--seg-home); }
    .mk--market.is-low { stroke: var(--mkt-home); }
    .end { fill: var(--mkt-home); font-size: 11px; font-weight: 700; font-family: var(--font-mono); }
    .end--model { fill: var(--seg-home); }
    figcaption { display: flex; flex-wrap: wrap; gap: 2px var(--space-4); font-size: var(--text-xs); color: var(--color-text-muted); }
    .key { display: inline-flex; align-items: center; gap: 6px; }
    .sw { display: inline-block; width: 16px; }
    .sw--model { border-top: 3px solid var(--seg-home); }
    .sw--market { border-top: 3px dashed var(--mkt-home); }
    .sw--low { width: 10px; height: 10px; border: 2px solid var(--color-text-muted); border-radius: 50%; }
  `,
})
export class WeeklyLineChartComponent {
  readonly points = input.required<readonly WeekPointView[]>();

  protected readonly w = chartWidth(360, 280);
  protected readonly h = H;
  protected readonly l = L;
  protected readonly r = R;
  protected readonly base = BASE;
  protected readonly f3 = fmt3;

  /**
   * Escala "bonita": paso de 1, 2 o 5 × 10^k para unas 4 divisiones, y extremos que son
   * múltiplos del paso. Ejemplo: valores de 1.023 a 1.072 → 1.00, 1.02 … 1.10.
   */
  private readonly scale = computed(() => {
    const vals = this.points().flatMap((p) => [p.model, p.market]).filter((v): v is number => v != null);
    const vMin = vals.length ? Math.min(...vals) : 0.9;
    const vMax = vals.length ? Math.max(...vals) : 1.1;
    const span = Math.max(vMax - vMin, 0.02);
    const raw = span / 4;
    const mag = 10 ** Math.floor(Math.log10(raw));
    const step = [1, 2, 5, 10].map((m) => m * mag).find((s) => s >= raw)!;
    let lo = Math.floor((vMin - span * 0.1) / step) * step;
    let hi = Math.ceil((vMax + span * 0.1) / step) * step;
    if (hi - lo < step * 2) hi = lo + step * 2;
    lo = Math.round(lo / step) * step;
    hi = Math.round(hi / step) * step;
    return { lo, hi, step };
  });

  private readonly domain = computed(() => ({ lo: this.scale().lo, hi: this.scale().hi }));
  protected readonly decimals = computed(() => Math.max(0, -Math.floor(Math.log10(this.scale().step) + 1e-9)));

  protected readonly sy = (v: number) => {
    const { lo, hi } = this.domain();
    return BASE - ((v - lo) / (hi - lo)) * PLOT;
  };

  protected readonly ticks = computed(() => {
    const { lo, hi, step } = this.scale();
    const n = Math.round((hi - lo) / step);
    return Array.from({ length: n + 1 }, (_, i) => Math.round((lo + i * step) * 1e6) / 1e6);
  });

  /** Con una sola semana el punto va al centro. */
  private readonly sx = (i: number) => {
    const n = this.points().length;
    const w = this.w();
    return n <= 1 ? L + (w - L - R) / 2 : L + 10 + (i / (n - 1)) * (w - L - R - 20);
  };

  protected readonly pts = computed(() =>
    this.points().map((p, i) => ({
      ...p,
      x: this.sx(i),
      yModel: p.model == null ? null : this.sy(p.model),
      yMarket: p.market == null ? null : this.sy(p.market),
    })),
  );

  /** Etiquetas del eje x: como mucho unas 6, siempre la primera y la última. */
  protected showLabel(i: number): boolean {
    const n = this.points().length;
    const every = Math.ceil(n / 6);
    return i === 0 || i === n - 1 || (i % every === 0 && n - 1 - i >= every / 2);
  }

  private line(key: 'yModel' | 'yMarket'): string {
    const pts = this.pts().filter((p) => p[key] != null);
    return pts.length > 1 ? pts.map((p) => `${p.x},${p[key]}`).join(' ') : '';
  }

  protected readonly modelLine = computed(() => this.line('yModel'));
  protected readonly marketLine = computed(() => this.line('yMarket'));
  protected readonly anyLow = computed(() => this.points().some((p) => p.low));

  /** Último punto, con las etiquetas separadas si quedan muy juntas. */
  protected readonly last = computed(() => {
    const p = this.pts().at(-1);
    if (!p) return null;
    let a = p.yModel ?? 0;
    let b = p.yMarket ?? 0;
    if (p.yModel != null && p.yMarket != null && Math.abs(a - b) < 13) {
      const mid = (a + b) / 2;
      const up = a <= b;
      a = mid + (up ? -7 : 7);
      b = mid + (up ? 7 : -7);
    }
    return { ...p, labelModel: a, labelMarket: b };
  });

  protected readonly summary = computed(() => {
    const p = this.points().at(-1);
    if (!p) return 'Sin semanas con partidos todavía.';
    return `Log loss acumulado por semana, ${this.points().length} semanas. Al ${p.range}: modelo ${fmt3(p.model)}, mercado ${fmt3(p.market)}. Más bajo es mejor.`;
  });
}
