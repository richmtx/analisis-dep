import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { pct } from '../../../core/utils/markets';
import { DisagreementBar } from '../performance-view';

const W = 360;
const L = 34;
const R = 6;
const T = 22;
const PLOT = 170;
const BASE = T + PLOT;
const H = BASE + 46;

/**
 * Barras agrupadas por grupo de desacuerdo: acierto del modelo (naranja, sólida) contra el
 * del mercado (gris, con borde) y, debajo de cada grupo, su número de partidos.
 * Cada barra lleva su valor escrito encima: no hace falta leer el eje ni el color.
 * Los grupos con muy pocos partidos se atenúan.
 */
@Component({
  selector: 'app-grouped-bars-chart',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <figure>
      <svg [attr.viewBox]="'0 0 ' + w + ' ' + h" role="img" [attr.aria-label]="summary()">
        @for (t of ticks; track t) {
          <line class="grid" [attr.x1]="l" [attr.x2]="w - r" [attr.y1]="sy(t)" [attr.y2]="sy(t)" />
          <text class="tick" [attr.x]="l - 5" [attr.y]="sy(t) + 3.5" text-anchor="end">{{ t * 100 }}</text>
        }
        <text class="tick" [attr.x]="l - 5" [attr.y]="t - 10" text-anchor="end">%</text>
        @for (g of groups(); track g.id) {
          <g [class.is-thin]="g.thin">
            @if (g.model != null) {
              <rect class="bar bar--model" [attr.x]="g.xModel" [attr.y]="sy(g.model)" [attr.width]="bw()" [attr.height]="base - sy(g.model)" rx="2" />
              <text class="val val--model" [attr.x]="g.xModel + bw() / 2" [attr.y]="sy(g.model) - 4" text-anchor="middle">{{ n(g.model) }}</text>
            }
            @if (g.market != null) {
              <rect class="bar bar--market" [attr.x]="g.xMarket" [attr.y]="sy(g.market)" [attr.width]="bw()" [attr.height]="base - sy(g.market)" rx="2" />
              <text class="val" [attr.x]="g.xMarket + bw() / 2" [attr.y]="sy(g.market) - 4" text-anchor="middle">{{ n(g.market) }}</text>
            }
            @if (g.model == null && g.market == null) {
              <text class="empty" [attr.x]="g.cx" [attr.y]="base - 8" text-anchor="middle">Sin partidos</text>
            }
            <text class="glabel" [attr.x]="g.cx" [attr.y]="base + 16" text-anchor="middle">{{ g.label }}</text>
            <text class="gcount" [attr.x]="g.cx" [attr.y]="base + 31" text-anchor="middle">{{ g.countText }}</text>
          </g>
        }
        <line class="axis" [attr.x1]="l" [attr.x2]="w - r" [attr.y1]="base" [attr.y2]="base" />
      </svg>
      <figcaption>
        <span class="key"><span class="sw sw--model" aria-hidden="true"></span>Modelo</span>
        <span class="key"><span class="sw sw--market" aria-hidden="true"></span>Mercado</span>
        <span class="key">Acierto en %. Grupos: puntos de desacuerdo · n = partidos</span>
      </figcaption>
    </figure>
    <div class="visually-hidden">
    <table>
      <caption>Acierto del modelo y del mercado por grupo de desacuerdo</caption>
      <thead><tr><th scope="col">Desacuerdo (puntos)</th><th scope="col">Partidos</th><th scope="col">Acierto modelo</th><th scope="col">Acierto mercado</th></tr></thead>
      <tbody>
        @for (g of bars(); track g.id) {
          <tr><th scope="row">{{ g.label }}</th><td>{{ g.matches }}</td><td>{{ p(g.model) }}</td><td>{{ p(g.market) }}</td></tr>
        }
      </tbody>
    </table>
    </div>
  `,
  styles: `
    :host { display: block; min-width: 0; }
    figure { margin: 0; display: grid; gap: var(--space-2); }
    svg { display: block; width: 100%; max-width: 560px; height: auto; }
    .grid { stroke: var(--color-border); stroke-width: 1; }
    .axis { stroke: var(--color-border-strong); stroke-width: 1; }
    .tick { fill: var(--color-text-muted); font-size: 10px; font-family: var(--font-mono); }
    .bar--model { fill: var(--seg-home); }
    .bar--market { fill: var(--mkt-home); }
    .val { fill: var(--color-text); font-size: 11px; font-weight: 700; font-family: var(--font-mono); }
    .val--model { fill: var(--seg-home); }
    .glabel { fill: var(--color-text); font-size: 11px; font-weight: 600; }
    .gcount { fill: var(--color-text-muted); font-size: 10px; font-family: var(--font-mono); }
    .empty { fill: var(--color-text-muted); font-size: 10px; }
    .is-thin .bar { opacity: 0.45; }
    figcaption { display: flex; flex-wrap: wrap; gap: 2px var(--space-4); font-size: var(--text-xs); color: var(--color-text-muted); }
    .key { display: inline-flex; align-items: center; gap: 6px; }
    .sw { display: inline-block; width: 12px; height: 12px; border-radius: 2px; }
    .sw--model { background: var(--seg-home); }
    .sw--market { background: var(--mkt-home); }
  `,
})
export class GroupedBarsChartComponent {
  readonly bars = input.required<readonly DisagreementBar[]>();
  /** Partidos por debajo de los cuales un grupo se atenúa. */
  readonly minMatches = input(10);
  readonly label = input('');

  protected readonly w = W;
  protected readonly h = H;
  protected readonly l = L;
  protected readonly r = R;
  protected readonly t = T;
  protected readonly base = BASE;
  protected readonly ticks = [0, 0.25, 0.5, 0.75];
  protected readonly p = pct;
  /** Valor sobre la barra: solo el número (el eje dice %), para que quepan juntas en celular. */
  protected readonly n = (v: number) => String(Math.round(v * 100));

  /** Eje hasta 80 % (los aciertos de 1X2 rara vez pasan de ahí) o más si hace falta. */
  private readonly max = computed(() => {
    const vals = this.bars().flatMap((b) => [b.model ?? 0, b.market ?? 0]);
    return Math.max(0.8, Math.ceil(Math.max(...vals, 0) * 10) / 10);
  });

  protected readonly sy = (v: number) => BASE - (v / this.max()) * PLOT;

  private readonly slot = computed(() => (W - L - R) / Math.max(1, this.bars().length));
  protected readonly bw = computed(() => Math.min(30, this.slot() * 0.3));

  protected readonly groups = computed(() =>
    this.bars().map((b, i) => {
      const cx = L + this.slot() * (i + 0.5);
      return {
        ...b,
        cx,
        xModel: cx - this.bw() - 2,
        xMarket: cx + 2,
        thin: b.matches < this.minMatches(),
        countText: `n = ${b.matches.toLocaleString('es-MX')}`,
      };
    }),
  );

  protected readonly summary = computed(() => {
    const parts = this.bars().map((b) => `${b.label} puntos, ${b.matches} partidos: modelo ${pct(b.model)}, mercado ${pct(b.market)}`);
    return `Acierto según el desacuerdo con el mercado${this.label() ? `, ${this.label()}` : ''}. ${parts.join('. ')}.`;
  });
}
