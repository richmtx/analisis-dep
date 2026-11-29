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
    /* G naranja, E gris y P con borde punteado; la letra siempre se lee (≥5:1). */
    :host(.chip--W) { background: var(--seg-home); color: var(--seg-text); border-color: var(--seg-home); }
    :host(.chip--D) { background: var(--mkt-draw); color: var(--mkt-text); border-color: var(--mkt-draw); }
    :host(.chip--L) { background: var(--color-surface-raised); color: var(--color-text); border-color: var(--color-line); border-style: dashed; }
  `,
})
export class FormChipComponent {
  readonly result = input.required<FormResult>();
  protected readonly info = computed(() => LABELS[this.result()]);
}
