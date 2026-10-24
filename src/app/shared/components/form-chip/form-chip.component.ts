import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { FormResult } from '../../../core/models';

const LABELS: Record<FormResult, { letter: string; text: string }> = {
  W: { letter: 'G', text: 'Ganó' },
  D: { letter: 'E', text: 'Empató' },
  L: { letter: 'P', text: 'Perdió' },
};

/** Ficha de forma reciente. La letra (G/E/P) siempre es visible; el color solo refuerza. */
@Component({
  selector: 'app-form-chip',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    role: 'listitem',
    '[class]': '"chip chip--" + result()',
    '[attr.aria-label]': 'info().text',
    '[attr.title]': 'info().text',
  },
  template: `<span aria-hidden="true">{{ info().letter }}</span>`,
  styles: `
    :host {
      display: inline-grid; place-items: center;
      width: 28px; height: 28px;
      border-radius: var(--radius-xs);
      font-family: var(--font-mono); font-size: var(--text-sm); font-weight: 600;
      border: 1px solid transparent;
    }
    :host(.chip--W) { background: var(--color-win-bg); color: var(--color-win-text); border-color: color-mix(in srgb, var(--color-win-text) 25%, transparent); }
    :host(.chip--D) { background: var(--color-draw-bg); color: var(--color-draw-text); border-color: color-mix(in srgb, var(--color-draw-text) 20%, transparent); }
    :host(.chip--L) { background: var(--color-loss-bg); color: var(--color-loss-text); border-color: color-mix(in srgb, var(--color-loss-text) 25%, transparent); }
  `,
})
export class FormChipComponent {
  readonly result = input.required<FormResult>();
  protected readonly info = computed(() => LABELS[this.result()]);
}
