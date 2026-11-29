import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { ForecastOriginKind } from '../../../core/utils/match-status';

const TEXT: Record<ForecastOriginKind, string> = {
  saved: 'Pronóstico previo',
  computed: 'Calculado después del inicio; no cuenta en la bitácora',
  historic: 'Datos históricos',
};

/**
 * Marca muy pequeña, solo texto (sin icono ni fondo), del origen de las probabilidades:
 * pronóstico guardado antes del partido, calculado después o histórico.
 */
@Component({
  selector: 'app-forecast-origin',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `{{ text[kind()] }}`,
  styles: `
    :host { display: inline; font-size: 0.75rem; font-weight: 500; line-height: 1.4; color: var(--color-text-muted); }
  `,
})
export class ForecastOriginComponent {
  readonly kind = input.required<ForecastOriginKind>();
  protected readonly text = TEXT;
}
