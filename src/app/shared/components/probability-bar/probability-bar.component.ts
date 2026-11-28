import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { PctPipe } from '../../pipes/pct.pipe';

/**
 * Barra doble modelo vs mercado. La del modelo es más gruesa y la del mercado
 * más delgada, así se distinguen por forma además de por color.
 * Si falta alguno de los dos valores (null) solo se dibuja la barra disponible.
 */
@Component({
  selector: 'app-probability-bar',
  imports: [PctPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="row" aria-hidden="true">
      <span class="label">
        {{ label() }}
        @if (result()) {
          <span class="result">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="m5 12.5 4.5 4.5L19 7.5" /></svg>
            Resultado
          </span>
        }
      </span>
      <span class="values mono">
        @if (model() != null) {
          <span class="v v--model"><i class="swatch swatch--model"></i>{{ model() | pct }}</span>
        }
        @if (market() != null) {
          <span class="v v--market"><i class="swatch swatch--market"></i>{{ market() | pct }}</span>
        }
      </span>
    </div>
    @if (model() != null) {
      <div class="track track--model" aria-hidden="true">
        <span class="fill fill--model" [style.width.%]="modelWidth()"></span>
        @if (interval(); as ci) {
          <span class="ci" [style.left.%]="ci.left" [style.width.%]="ci.width"></span>
        }
      </div>
    }
    @if (market() != null) {
      <div class="track track--market" aria-hidden="true">
        <span class="fill fill--market" [style.width.%]="marketWidth()"></span>
      </div>
    }
    @if (intervalText(); as text) {
      <span class="ci-text mono" aria-hidden="true">{{ text }}</span>
    }
    <span class="visually-hidden">{{ srText() }}</span>
  `,
  styles: `
    :host { display: grid; gap: 4px; min-width: 0; }
    .row { display: flex; justify-content: space-between; align-items: baseline; gap: 8px; }
    .label { font-size: var(--text-sm); font-weight: 500; min-width: 0; overflow-wrap: anywhere; }
    /* Lo que pasó en el partido: texto e icono, no solo color. */
    .result {
      display: inline-flex; align-items: center; gap: 3px; margin-left: 4px;
      padding: 0 6px; border-radius: var(--radius-pill);
      background: var(--color-text); color: var(--color-surface);
      font-size: 0.6875rem; font-weight: 600; line-height: 1.6; white-space: nowrap; vertical-align: 1px;
    }
    .result svg { width: 10px; height: 10px; }
    .values { display: inline-flex; gap: 10px; font-size: var(--text-sm); white-space: nowrap; }
    .v { display: inline-flex; align-items: center; gap: 4px; }
    .v--model { color: var(--color-model-strong); font-weight: 600; }
    .v--market { color: var(--color-market-strong); }
    .v .swatch { width: 8px; }
    .track { position: relative; background: var(--color-track); border-radius: var(--radius-pill); }
    .track--model { height: var(--bar-model); }
    .track--market { height: var(--bar-market); }
    .fill { position: absolute; inset: 0 auto 0 0; border-radius: inherit; transition: width var(--duration) var(--ease); }
    .fill--model { background: var(--color-model); }
    .fill--market { background: var(--color-market); }
    .ci {
      position: absolute; top: -3px; bottom: -3px;
      border: 2px solid var(--color-interval); border-radius: 4px; opacity: 0.55;
    }
    .ci-text { font-size: var(--text-xs); color: var(--color-text-muted); }
  `,
})
export class ProbabilityBarComponent {
  readonly label = input.required<string>();
  /** Probabilidad del modelo, 0 a 1. null = sin predicción. */
  readonly model = input.required<number | null>();
  /** Probabilidad del mercado sin margen, 0 a 1. null = sin cuota. */
  readonly market = input.required<number | null>();
  /** Intervalo de confianza opcional del modelo. */
  readonly ci = input<{ low: number; high: number } | null>(null);
  readonly ciLevel = input(0.8);
  /** true si este fue el resultado del partido (al minuto 90). */
  readonly result = input(false);

  protected readonly modelWidth = computed(() => clamp(this.model() ?? 0) * 100);
  protected readonly marketWidth = computed(() => clamp(this.market() ?? 0) * 100);

  protected readonly interval = computed(() => {
    const ci = this.ci();
    if (!ci || this.model() == null) return null;
    const low = clamp(ci.low);
    return { left: low * 100, width: (clamp(ci.high) - low) * 100 };
  });

  protected readonly intervalText = computed(() => {
    const ci = this.ci();
    if (!ci || this.model() == null) return null;
    return `IC ${Math.round(this.ciLevel() * 100)}%: ${pct(ci.low)}–${pct(ci.high)}%`;
  });

  protected readonly srText = computed(() => {
    const model = this.model();
    const market = this.market();
    const base = [
      this.label(),
      model != null ? `modelo ${pct(model)} %` : 'sin predicción del modelo',
      market != null ? `mercado ${pct(market)} %` : 'sin cuota de mercado',
    ].join(', ');
    const ci = this.interval() ? this.ci() : null;
    const text = ci ? `${base}, intervalo de confianza del modelo entre ${pct(ci.low)} y ${pct(ci.high)} %` : base;
    return this.result() ? `${text}. Fue el resultado del partido` : text;
  });
}

const clamp = (v: number) => Math.min(1, Math.max(0, v));
const pct = (v: number) => Math.round(v * 100);
