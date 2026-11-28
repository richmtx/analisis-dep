import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { ForecastOriginKind } from '../../../core/utils/match-status';

/**
 * Marca que acompaña a las probabilidades de un partido ya empezado:
 * - saved: "Pronóstico guardado antes del inicio".
 * - computed: nota "Calculadas después del partido; no cuentan en la bitácora." (borde punteado).
 * - historic: "Datos históricos", con el mismo icono que la etiqueta de temporada.
 * Las tres son neutras: se distinguen por icono, borde y texto, no por un color de "mejor/peor".
 */
@Component({
  selector: 'app-forecast-origin',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @switch (kind()) {
      @case ('saved') {
        <span class="tag tag--saved">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <path d="M7 4h10a1 1 0 0 1 1 1v15l-6-4-6 4V5a1 1 0 0 1 1-1Z" />
          </svg>
          Pronóstico guardado antes del inicio
        </span>
      }
      @case ('computed') {
        <span class="tag tag--computed">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <circle cx="12" cy="12" r="9" /><path d="M12 11v5M12 8v.01" />
          </svg>
          Calculadas después del partido; no cuentan en la bitácora.
        </span>
      }
      @case ('historic') {
        <span class="tag tag--historic">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <path d="M3 12a9 9 0 1 0 3-6.7L3 8" /><path d="M3 3v5h5M12 7v5l3 2" />
          </svg>
          Datos históricos
        </span>
      }
    }
  `,
  styles: `
    :host { display: block; }
    .tag {
      display: inline-flex; align-items: flex-start; gap: 5px;
      max-width: 100%;
      padding: 1px 8px;
      border: 1px solid var(--color-border);
      border-radius: var(--radius-sm);
      font-size: var(--text-xs); font-weight: 500; line-height: 1.5;
      color: var(--color-text);
    }
    .tag svg { flex: none; width: 13px; height: 13px; margin-top: 3px; }
    .tag--saved { border-color: transparent; background: var(--color-model-soft); color: var(--color-model-strong); }
    .tag--computed { border-style: dashed; border-color: var(--color-border-strong); background: var(--color-surface); }
    .tag--historic { background: var(--color-surface-muted); color: var(--color-text-muted); }
  `,
})
export class ForecastOriginComponent {
  readonly kind = input.required<ForecastOriginKind>();
}
