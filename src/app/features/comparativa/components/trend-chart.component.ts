import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { chartWidth } from '../../desempeno/components/chart-width';
import { TrendView } from '../compare-view';

const L = 44;
const R = 56;
const T = 18;
const PLOT = 180;
const BASE = T + PLOT;
const H = BASE + 30;

const dayFormat = new Intl.DateTimeFormat('es-MX', { day: 'numeric', month: 'short', timeZone: 'UTC' });
const shortDay = (iso: string) => dayFormat.format(new Date(`${iso}T12:00:00Z`)).replace(/\./g, '');
const fullFormat = new Intl.DateTimeFormat('es-MX', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });

/**
 * Evolución semanal de una medida del modelo para los dos equipos: A en naranja (línea
 * continua, círculos) y B en claro (línea discontinua, cuadros). El último valor de cada
 * uno va escrito al final de su línea. La raya punteada es la referencia de la liga
 * (1500 en Elo, 0 en ataque y defensa). Se dibuja al ancho real del contenedor; la altura
 * es fija. Debajo, una tabla oculta con los mismos datos para lectores de pantalla.
 */
@Component({
  selector: 'app-trend-chart',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <figure>
      <svg [attr.viewBox]="'0 0 ' + w() + ' ' + h" [attr.height]="h" role="img" [attr.aria-label]="summary()">
        @for (t of ticks(); track t) {
          <line class="grid" [attr.x1]="l" [attr.x2]="w() - r" [attr.y1]="sy(t)" [attr.y2]="sy(t)" />
          <text class="tick" [attr.x]="l - 6" [attr.y]="sy(t) + 3.5" text-anchor="end">{{ tickText(t) }}</text>
        }
        @if (refY(); as y) {
          <line class="ref" [attr.x1]="l" [attr.x2]="w() - r" [attr.y1]="y" [attr.y2]="y" />
        }
        <text class="tick" [attr.x]="l" y="9" text-anchor="start">{{ view().axis }}</text>
        @for (p of pts(); track p.date; let i = $index) {
          @if (showLabel(i)) {
            <text class="tick" [attr.x]="p.x" [attr.y]="base + 18" text-anchor="middle">{{ p.label }}</text>
          }
        }
        @if (lineB()) { <polyline class="line line--b" [attr.points]="lineB()" /> }
        @if (lineA()) { <polyline class="line line--a" [attr.points]="lineA()" /> }
        @for (p of pts(); track p.date) {
          @if (p.yb != null) { <rect class="mk mk--b" [attr.x]="p.x - 3.5" [attr.y]="p.yb - 3.5" width="7" height="7" /> }
          @if (p.ya != null) { <circle class="mk mk--a" [attr.cx]="p.x" [attr.cy]="p.ya" r="4" /> }
        }
        @if (ends(); as e) {
          @if (e.a) { <text class="end end--a" [attr.x]="e.a.x + 8" [attr.y]="e.a.y + 4">{{ e.a.text }}</text> }
          @if (e.b) { <text class="end end--b" [attr.x]="e.b.x + 8" [attr.y]="e.b.y + 4">{{ e.b.text }}</text> }
        }
      </svg>
      <figcaption>
        <span class="key"><span class="sw sw--a" aria-hidden="true"></span>{{ nameA() }} (línea continua)</span>
        <span class="key"><span class="sw sw--b" aria-hidden="true"></span>{{ nameB() }} (línea discontinua)</span>
        @if (refY()) {
          <span class="key"><span class="sw sw--ref" aria-hidden="true"></span>Promedio de la liga ({{ view().format(view().ref) }})</span>
        }
      </figcaption>
    </figure>
    <div class="visually-hidden">
      <table>
        <caption>{{ view().axis }}, semana a semana</caption>
        <thead><tr><th scope="col">Fecha</th><th scope="col">{{ nameA() }}</th><th scope="col">{{ nameB() }}</th></tr></thead>
        <tbody>
          @for (p of view().points; track p.date) {
            <tr><th scope="row">{{ fullDay(p.date) }}</th><td>{{ view().format(p.a) }}</td><td>{{ view().format(p.b) }}</td></tr>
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
    .ref { stroke: var(--color-text-muted); stroke-width: 1; stroke-dasharray: 2 4; }
    .tick { fill: var(--color-text-muted); font-size: 10px; font-family: var(--font-mono); }
    .line { fill: none; stroke-width: 2.5; stroke-linejoin: round; stroke-linecap: round; }
    .line--a { stroke: var(--color-team-a); }
    .line--b { stroke: var(--color-team-b); stroke-dasharray: 6 4; }
    .mk { stroke: var(--color-surface); stroke-width: 1.5; }
    .mk--a { fill: var(--color-team-a); }
    .mk--b { fill: var(--color-team-b); }
    .end { font-size: 11px; font-weight: 700; font-family: var(--font-mono); }
    .end--a { fill: var(--color-team-a); }
    .end--b { fill: var(--color-team-b); }
    figcaption { display: flex; flex-wrap: wrap; gap: 2px var(--space-4); font-size: var(--text-xs); color: var(--color-text-muted); }
    .key { display: inline-flex; align-items: center; gap: 6px; }
    .sw { display: inline-block; width: 18px; }
    .sw--a { border-top: 3px solid var(--color-team-a); }
    .sw--b { border-top: 3px dashed var(--color-team-b); }
    .sw--ref { border-top: 1px dashed var(--color-text-muted); }
  `,
})
export class TrendChartComponent {
  readonly view = input.required<TrendView>();
  readonly nameA = input.required<string>();
  readonly nameB = input.required<string>();

  protected readonly w = chartWidth(640, 280);
  protected readonly h = H;
  protected readonly l = L;
  protected readonly r = R;
  protected readonly base = BASE;
  /** "10 dic 2026", como el resto del sitio. */
  protected readonly fullDay = (iso: string) => fullFormat.format(new Date(`${iso}T12:00:00Z`)).replace(/\./g, '');

  private readonly values = computed(() =>
    this.view().points.flatMap((p) => [p.a, p.b]).filter((v): v is number => v != null),
  );

  /** Escala con pasos redondos (1, 2 o 5 × 10^k) para unas 4 divisiones; incluye la referencia. */
  private readonly scale = computed(() => {
    const vals = [...this.values()];
    const ref = this.view().ref;
    if (ref != null) vals.push(ref);
    const vMin = vals.length ? Math.min(...vals) : 0;
    const vMax = vals.length ? Math.max(...vals) : 1;
    const span = Math.max(vMax - vMin, this.view().decimals === 0 ? 20 : 0.1);
    const raw = span / 4;
    const mag = 10 ** Math.floor(Math.log10(raw));
    const step = [1, 2, 5, 10].map((m) => m * mag).find((s) => s >= raw)!;
    let lo = Math.floor((vMin - span * 0.05) / step) * step;
    let hi = Math.ceil((vMax + span * 0.05) / step) * step;
    if (hi - lo < step * 2) hi = lo + step * 2;
    lo = Math.round(lo / step) * step;
    hi = Math.round(hi / step) * step;
    return { lo, hi, step };
  });

  private readonly tickDecimals = computed(() => Math.max(0, -Math.floor(Math.log10(this.scale().step) + 1e-9)));

  protected tickText(t: number): string {
    return t.toFixed(this.tickDecimals()).replace('-', '−');
  }

  protected readonly sy = (v: number) => {
    const { lo, hi } = this.scale();
    return BASE - ((v - lo) / (hi - lo)) * PLOT;
  };

  protected readonly ticks = computed(() => {
    const { lo, hi, step } = this.scale();
    const n = Math.round((hi - lo) / step);
    return Array.from({ length: n + 1 }, (_, i) => Math.round((lo + i * step) * 1e6) / 1e6);
  });

  protected readonly refY = computed(() => {
    const ref = this.view().ref;
    return ref == null ? null : this.sy(ref);
  });

  private sx(i: number): number {
    const n = this.view().points.length;
    const w = this.w();
    return n <= 1 ? L + (w - L - R) / 2 : L + 8 + (i / (n - 1)) * (w - L - R - 16);
  }

  protected readonly pts = computed(() =>
    this.view().points.map((p, i) => ({
      date: p.date,
      label: shortDay(p.date),
      x: this.sx(i),
      ya: p.a == null ? null : this.sy(p.a),
      yb: p.b == null ? null : this.sy(p.b),
    })),
  );

  /** Etiquetas del eje x: según el ancho (una cada ~70 px), siempre la primera y la última. */
  protected showLabel(i: number): boolean {
    const n = this.view().points.length;
    const max = Math.max(2, Math.floor((this.w() - L - R) / 70));
    const every = Math.ceil(n / max);
    return i === 0 || i === n - 1 || (i % every === 0 && n - 1 - i >= every / 2);
  }

  private line(key: 'ya' | 'yb'): string {
    const pts = this.pts().filter((p) => p[key] != null);
    return pts.length > 1 ? pts.map((p) => `${p.x},${p[key]}`).join(' ') : '';
  }

  protected readonly lineA = computed(() => this.line('ya'));
  protected readonly lineB = computed(() => this.line('yb'));

  /** Último valor de cada equipo, con las etiquetas separadas si quedan encimadas. */
  protected readonly ends = computed(() => {
    const pts = this.pts();
    const points = this.view().points;
    const lastOf = (key: 'ya' | 'yb', val: 'a' | 'b') => {
      for (let i = pts.length - 1; i >= 0; i--) {
        const y = pts[i][key];
        if (y != null) return { x: pts[i].x, y, text: this.view().format(points[i][val]) };
      }
      return null;
    };
    const a = lastOf('ya', 'a');
    const b = lastOf('yb', 'b');
    if (a && b && Math.abs(a.y - b.y) < 13) {
      const mid = (a.y + b.y) / 2;
      const up = a.y <= b.y;
      a.y = mid + (up ? -7 : 7);
      b.y = mid + (up ? 7 : -7);
    }
    return a || b ? { a, b } : null;
  });

  protected readonly summary = computed(() => {
    const v = this.view();
    const last = [...v.points].reverse();
    const la = last.find((p) => p.a != null);
    const lb = last.find((p) => p.b != null);
    return `${v.axis}, ${v.points.length} semanas. Último valor: ${this.nameA()} ${v.format(la?.a ?? null)}, ${this.nameB()} ${v.format(lb?.b ?? null)}.`;
  });
}
