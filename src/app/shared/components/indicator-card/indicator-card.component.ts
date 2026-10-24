import { ChangeDetectionStrategy, Component, input } from '@angular/core';

/** Indicador compacto: etiqueta arriba, valor numérico grande abajo. */
@Component({
  selector: 'app-indicator-card',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <span class="label">{{ label() }}</span>
    <span class="value mono">{{ value() }}</span>
    @if (hint()) {
      <span class="hint">{{ hint() }}</span>
    }
  `,
  styles: `
    :host {
      display: grid; gap: 2px; align-content: start;
      padding: var(--space-3);
      background: var(--color-surface-muted);
      border: 1px solid var(--color-border);
      border-radius: var(--radius-md);
      min-width: 0;
    }
    .label { font-size: var(--text-xs); color: var(--color-text-muted); line-height: 1.3; }
    .value { font-size: var(--text-lg); font-weight: 600; color: var(--color-text); }
    .hint { font-size: var(--text-xs); color: var(--color-text-muted); }
  `,
})
export class IndicatorCardComponent {
  readonly label = input.required<string>();
  readonly value = input.required<string>();
  readonly hint = input<string>();
}
