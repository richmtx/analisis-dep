import { isPlatformBrowser } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  ElementRef,
  inject,
  input,
  PLATFORM_ID,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { MarketHistoryPoint, OutcomeKey } from '../../../core/models';
import { APP_TIME_ZONE, toMexicoTime } from '../../../core/utils/date';
import { OutcomeTriple } from '../../../shared/components/outcome-bar/outcome-bar.component';
import { MxCompactDateTimePipe } from '../../../shared/pipes/mx-compact-date-time.pipe';
import { pctText } from '../partido-format';

const KEYS: OutcomeKey[] = ['home', 'draw', 'away'];
const HEIGHT = 260;
const M = { top: 16, bottom: 42, left: 46 };

const dayFormat = new Intl.DateTimeFormat('es-MX', { timeZone: APP_TIME_ZONE, day: 'numeric', month: 'short' });

interface Series {
  key: OutcomeKey;
  name: string;
  path: string;
  points: { x: number; y: number }[];
  modelY: number | null;
  label: { y: number; text: string };
  first: string;
  last: string;
  model: string | null;
}

/**
 * Historia del mercado antes del inicio: una línea por resultado (local, empate, visitante)
 * con la probabilidad del modelo como línea punteada de referencia. SVG propio, sin librerías.
 * Cada línea tiene su marca (círculo, cuadrado, triángulo) además del tono, y la leyenda dice
 * los valores en texto. Con una sola captura se muestran los valores en texto, sin gráfica.
 * Debajo, la lista de capturas con hora (México) y origen.
 */
@Component({
  selector: 'app-market-history',
  imports: [MxCompactDateTimePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @let list = history();
    @if (!list.length) {
      <p class="muted">No hay capturas del mercado para este partido.</p>
    } @else {
      @if (list.length === 1) {
        <p class="single">
          Solo hay una captura del mercado, así que no hay evolución que graficar:
          <strong class="mono">{{ singleText() }}</strong>
        </p>
      } @else {
        <div #box class="chart-box">
          <svg
            class="chart"
            [attr.viewBox]="'0 0 ' + width() + ' ' + height"
            [attr.width]="width()"
            [attr.height]="height"
            role="img"
            aria-labelledby="mh-title mh-desc"
          >
            <title id="mh-title">Historia del mercado antes del inicio</title>
            <desc id="mh-desc">{{ description() }}</desc>
            @for (t of yTicks(); track t.value) {
              <line class="grid" [attr.x1]="left" [attr.x2]="plotRight()" [attr.y1]="t.y" [attr.y2]="t.y" />
              <text class="axis" [attr.x]="left - 8" [attr.y]="t.y + 4" text-anchor="end">{{ t.text }}</text>
            }
            @for (t of xTicks(); track t.x) {
              <line class="grid grid--x" [attr.x1]="t.x" [attr.x2]="t.x" [attr.y1]="top" [attr.y2]="plotBottom" />
              <text class="axis" [attr.x]="t.x" [attr.y]="plotBottom + 16" [attr.text-anchor]="t.anchor">{{ t.day }}</text>
              <text class="axis" [attr.x]="t.x" [attr.y]="plotBottom + 31" [attr.text-anchor]="t.anchor">{{ t.time }}</text>
            }
            @for (s of series(); track s.key) {
              @if (s.modelY !== null) {
                <line class="model" [class]="'model s-' + s.key" [attr.x1]="left" [attr.x2]="plotRight()" [attr.y1]="s.modelY" [attr.y2]="s.modelY" />
              }
              <path class="line" [class]="'line s-' + s.key" [attr.d]="s.path" />
              @for (p of s.points; track $index) {
                @switch (s.key) {
                  @case ('home') { <circle class="mark" [class]="'mark s-' + s.key" [attr.cx]="p.x" [attr.cy]="p.y" r="4.5" /> }
                  @case ('draw') { <rect class="mark" [class]="'mark s-' + s.key" [attr.x]="p.x - 4" [attr.y]="p.y - 4" width="8" height="8" /> }
                  @case ('away') { <path class="mark" [class]="'mark s-' + s.key" [attr.d]="triangle(p.x, p.y)" /> }
                }
              }
              @if (showLabels()) {
                <text class="end-label" [attr.x]="plotRight() + 10" [attr.y]="s.label.y + 4">{{ s.label.text }}</text>
              }
            }
          </svg>
        </div>
      }

      <ul class="legend" role="list">
        @for (s of series(); track s.key) {
          <li class="legend-item">
            <svg class="swatch" viewBox="0 0 44 14" aria-hidden="true">
              <line class="line" [class]="'line s-' + s.key" x1="2" x2="22" y1="7" y2="7" />
              @switch (s.key) {
                @case ('home') { <circle class="mark" [class]="'mark s-' + s.key" cx="12" cy="7" r="4" /> }
                @case ('draw') { <rect class="mark" [class]="'mark s-' + s.key" x="8.5" y="3.5" width="7" height="7" /> }
                @case ('away') { <path class="mark" [class]="'mark s-' + s.key" [attr.d]="triangle(12, 7, 4.5)" /> }
              }
              <line class="model" [class]="'model s-' + s.key" x1="26" x2="42" y1="7" y2="7" />
            </svg>
            <span>
              <strong>{{ s.name }}</strong>:
              mercado <span class="mono">{{ s.first }}</span>@if (list.length > 1) { → <span class="mono">{{ s.last }}</span>}
              @if (s.model) { · modelo <span class="mono">{{ s.model }}</span><span class="muted">{{ ' (punteada)' }}</span> }
            </span>
          </li>
        }
      </ul>

      <h4 class="sub-title">Capturas del mercado</h4>
      <ol class="captures">
        @for (c of capturesView(); track c.capturedAt) {
          <li class="capture">
            <p class="capture-head">
              <time class="mono" [attr.datetime]="c.capturedAt">{{ c.capturedAt | mxCompactDateTime }}</time>
              <span class="muted"> · {{ c.source }}</span>
            </p>
            <p class="capture-values">
              @for (v of c.values; track v.key; let last = $last) {
                <!-- Los espacios entre etiquetas van dentro del texto: Angular quita los nodos de solo espacios. -->
                <span class="value"><span>{{ v.name + ' ' }}</span><span class="mono">{{ v.pct }}</span>@if (v.odds) {<span class="muted mono"> ({{ v.odds }})</span>}</span>@if (!last) {<span class="sep" aria-hidden="true">{{ ' · ' }}</span>}
              }
            </p>
          </li>
        }
      </ol>
      <p class="note">Probabilidades sin margen de la casa; entre paréntesis, la cuota decimal. Horas en hora de México.</p>
    }
  `,
  styles: `
    :host { display: grid; gap: var(--space-3); min-width: 0; }
    .muted { color: var(--color-text-muted); }
    .single { font-size: var(--text-sm); }
    .chart-box { width: 100%; min-width: 0; }
    .chart { display: block; max-width: 100%; height: auto; overflow: visible; }
    .grid { stroke: var(--color-border); stroke-width: 1; }
    .grid--x { stroke-dasharray: 2 4; }
    .axis { fill: var(--color-text-muted); font-size: 12px; font-family: var(--font-mono); }
    .end-label { fill: var(--color-text); font-size: 12px; font-weight: 600; }
    .line { fill: none; stroke-width: 2.5; stroke-linejoin: round; stroke-linecap: round; }
    .model { stroke-width: 2; stroke-dasharray: 2 5; stroke-linecap: round; }
    .mark { stroke: var(--color-surface); stroke-width: 1.5; }
    .s-home.line, .s-home.model { stroke: var(--seg-home); }
    .s-draw.line, .s-draw.model { stroke: var(--seg-draw); }
    .s-away.line, .s-away.model { stroke: var(--seg-away); }
    .s-home.mark { fill: var(--seg-home); }
    .s-draw.mark { fill: var(--seg-draw); }
    .s-away.mark { fill: var(--seg-away); }

    .legend { display: grid; gap: var(--space-1); margin: 0; font-size: var(--text-sm); }
    .legend-item { display: flex; align-items: baseline; gap: var(--space-2); }
    .swatch { flex: none; width: 44px; height: 14px; transform: translateY(2px); }

    .sub-title { margin-top: var(--space-2); font-size: var(--text-sm); font-weight: 700; }
    .captures { display: grid; gap: 0; margin: 0; padding: 0; list-style: none; }
    .capture { display: grid; gap: 2px; padding: var(--space-2) 0; border-top: 1px solid var(--color-border); font-size: var(--text-sm); }
    .capture:last-child { border-bottom: 1px solid var(--color-border); }
    .capture-head { font-size: var(--text-xs); }
    .capture-values { display: flex; flex-wrap: wrap; column-gap: 0; }
    .value { white-space: nowrap; }
    .sep { white-space: pre; color: var(--color-text-muted); }
    .note { font-size: var(--text-xs); color: var(--color-text-muted); }
  `,
})
export class MarketHistoryComponent {
  readonly history = input.required<MarketHistoryPoint[]>();
  readonly model = input<OutcomeTriple | null>(null);
  readonly homeName = input.required<string>();
  readonly awayName = input.required<string>();

  protected readonly height = HEIGHT;
  protected readonly top = M.top;
  protected readonly left = M.left;
  protected readonly plotBottom = HEIGHT - M.bottom;

  /** Ancho real del contenedor (en el navegador); 640 en el servidor. Las letras no se encogen. */
  protected readonly width = signal(640);
  private readonly box = viewChild<ElementRef<HTMLElement>>('box');

  constructor() {
    // Solo en el navegador: mide el contenedor para dibujar a escala 1:1 (letras de 12 px reales).
    if (!isPlatformBrowser(inject(PLATFORM_ID)) || typeof ResizeObserver === 'undefined') return;
    effect((onCleanup) => {
      const el = this.box()?.nativeElement;
      if (!el) return;
      const ro = new ResizeObserver((entries) => {
        const w = Math.round(entries[0]?.contentRect.width ?? 0);
        if (w > 0 && w !== untracked(this.width)) this.width.set(w);
      });
      ro.observe(el);
      onCleanup(() => ro.disconnect());
    });
  }

  /** Etiquetas al final de cada línea solo si hay espacio; si no, la leyenda las sustituye. */
  protected readonly showLabels = computed(() => this.width() >= 480);
  protected readonly plotRight = computed(() => this.width() - (this.showLabels() ? 150 : 16));

  private readonly names = computed<Record<OutcomeKey, string>>(() => ({
    home: this.homeName(),
    draw: 'Empate',
    away: this.awayName(),
  }));

  /** Dominio vertical ajustado a los datos (con margen), en pasos de 5 o 10 puntos. */
  private readonly domain = computed(() => {
    const values = this.history().flatMap((h) => KEYS.map((k) => h.probabilities[k]));
    const model = this.model();
    if (model) values.push(model.home, model.draw, model.away);
    const min = Math.min(...values);
    const max = Math.max(...values);
    let lo = Math.max(0, Math.floor((min - 0.03) * 20) / 20);
    let hi = Math.min(1, Math.ceil((max + 0.03) * 20) / 20);
    if (hi - lo < 0.1) hi = Math.min(1, lo + 0.1);
    const step = hi - lo <= 0.3 ? 0.05 : 0.1;
    lo = Math.floor(lo / step) * step;
    hi = Math.ceil(hi / step) * step;
    return { lo, hi, step };
  });

  private y(v: number): number {
    const { lo, hi } = this.domain();
    return this.plotBottom - ((v - lo) / (hi - lo || 1)) * (this.plotBottom - M.top);
  }

  private readonly xs = computed(() => {
    const list = this.history();
    const times = list.map((h) => Date.parse(h.capturedAt));
    const t0 = times[0];
    const span = times[times.length - 1] - t0;
    const right = this.plotRight();
    const pad = 12;
    return times.map((t, i) => {
      const f = span > 0 ? (t - t0) / span : list.length > 1 ? i / (list.length - 1) : 0.5;
      return M.left + pad + f * (right - M.left - 2 * pad);
    });
  });

  protected readonly yTicks = computed(() => {
    const { lo, hi, step } = this.domain();
    const ticks: { value: number; y: number; text: string }[] = [];
    for (let v = lo; v <= hi + 1e-9; v += step) {
      const value = Math.round(v * 1000) / 1000;
      ticks.push({ value, y: this.y(value), text: `${Math.round(value * 100)} %` });
    }
    return ticks;
  });

  protected readonly xTicks = computed(() => {
    const list = this.history();
    const xs = this.xs();
    const max = this.width() < 480 ? 3 : 5;
    const n = list.length;
    const idx = n <= max ? list.map((_, i) => i) : Array.from({ length: max }, (_, i) => Math.round((i * (n - 1)) / (max - 1)));
    return [...new Set(idx)].map((i, j, all) => ({
      x: xs[i],
      day: dayFormat.format(new Date(list[i].capturedAt)).replace(/\./g, ''),
      time: toMexicoTime(list[i].capturedAt),
      anchor: all.length > 1 && j === 0 ? 'start' : all.length > 1 && j === all.length - 1 ? 'end' : 'middle',
    }));
  });

  protected readonly series = computed<Series[]>(() => {
    const list = this.history();
    const xs = this.xs();
    const model = this.model();
    const names = this.names();
    const raw = KEYS.map((key) => {
      const points = list.map((h, i) => ({ x: xs[i], y: this.y(h.probabilities[key]) }));
      const lastValue = list[list.length - 1]?.probabilities[key] ?? 0;
      return {
        key,
        name: names[key],
        path: points.map((p, i) => `${i ? 'L' : 'M'}${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' '),
        points,
        modelY: model ? this.y(model[key]) : null,
        label: { y: points[points.length - 1]?.y ?? 0, text: `${shorten(names[key])} ${pctText(lastValue)}` },
        first: pctText(list[0]?.probabilities[key]),
        last: pctText(lastValue),
        model: model ? pctText(model[key]) : null,
      };
    });
    // Separa las etiquetas finales para que no se encimen (mínimo 16 px).
    const order = [...raw].sort((a, b) => a.label.y - b.label.y);
    for (let i = 1; i < order.length; i++) {
      if (order[i].label.y - order[i - 1].label.y < 16) order[i].label.y = order[i - 1].label.y + 16;
    }
    return raw;
  });

  protected readonly singleText = computed(() => {
    const h = this.history()[0];
    const n = this.names();
    return h ? KEYS.map((k) => `${n[k]} ${pctText(h.probabilities[k])}`).join(' · ') : '';
  });

  protected readonly description = computed(() =>
    this.series()
      .map((s) => `${s.name}: mercado de ${s.first} a ${s.last}${s.model ? `; modelo ${s.model}` : ''}`)
      .join('. '),
  );

  protected readonly capturesView = computed(() => {
    const n = this.names();
    return [...this.history()].reverse().map((h) => ({
      capturedAt: h.capturedAt,
      source: h.source.margin != null ? `${h.source.label} · margen ${(h.source.margin * 100).toFixed(1)} %` : h.source.label,
      values: KEYS.map((k) => ({
        key: k,
        name: n[k],
        pct: pctText(h.probabilities[k]),
        odds: h.odds ? h.odds[k].toFixed(2) : null,
      })),
    }));
  });

  protected triangle(x: number, y: number, r = 5): string {
    return `M${x},${y - r} L${x + r},${y + r * 0.8} L${x - r},${y + r * 0.8} Z`;
  }
}

function shorten(name: string): string {
  return name.length > 14 ? `${name.slice(0, 13)}…` : name;
}
