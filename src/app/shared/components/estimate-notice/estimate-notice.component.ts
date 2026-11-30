import { ChangeDetectionStrategy, Component } from '@angular/core';

/** Aviso visible arriba de las páginas de probabilidades: son estimaciones, no garantías. */
@Component({
  selector: 'app-estimate-notice',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { role: 'note', 'aria-label': 'Aviso' },
  template: `
    <svg class="icon" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
      <path d="M12 3 2.5 20h19L12 3Z" /><path d="M12 10v4M12 17v.01" />
    </svg>
    <p>
      <strong>Son estimaciones estadísticas y no garantizan resultados.</strong>
      <ng-content />
    </p>
  `,
  styles: `
    :host {
      display: flex; gap: var(--space-2); align-items: flex-start;
      padding: var(--space-3) var(--space-4);
      border: 1px solid var(--color-border-strong); border-left: 4px solid var(--color-line);
      border-radius: var(--radius-sm);
      background: var(--color-surface);
      font-size: var(--text-sm); line-height: 1.45;
    }
    .icon { flex: none; width: 18px; height: 18px; margin-top: 1px; color: var(--color-line); }
  `,
})
export class EstimateNoticeComponent {}
