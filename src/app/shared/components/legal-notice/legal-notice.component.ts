import { ChangeDetectionStrategy, Component } from '@angular/core';

/** Aviso legal y de juego responsable. Se muestra siempre al pie. */
@Component({
  selector: 'app-legal-notice',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { role: 'note', 'aria-label': 'Aviso importante' },
  template: `
    <svg class="icon" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
      <circle cx="12" cy="12" r="9" /><path d="M12 8v5M12 16.5v.01" />
    </svg>
    <p>
      Las probabilidades son estimaciones estadísticas y pueden fallar. No garantizan resultados ni
      ganancias. Uso exclusivo para mayores de 18 años; si las apuestas dejan de ser entretenimiento,
      busca ayuda.
    </p>
  `,
  styles: `
    :host {
      display: flex; gap: var(--space-2); align-items: flex-start;
      max-width: var(--container); margin: 0 auto;
      padding: var(--space-3) var(--gutter);
      font-size: var(--text-xs); line-height: 1.45; color: var(--color-text-muted);
    }
    .icon { flex: none; width: 18px; height: 18px; margin-top: 1px; color: var(--color-market-strong); }
  `,
})
export class LegalNoticeComponent {}
