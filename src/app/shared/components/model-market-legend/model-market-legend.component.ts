import { ChangeDetectionStrategy, Component } from '@angular/core';

/**
 * Leyenda de colores y grosores: modelo vs mercado. El origen del mercado (Pinnacle,
 * promedio de casas, cierre…) va en cada partido y en el panel de análisis.
 */
@Component({
  selector: 'app-model-market-legend',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { role: 'list', 'aria-label': 'Leyenda' },
  template: `
    <span class="item" role="listitem"><i class="swatch swatch--model"></i>Modelo</span>
    <span class="item" role="listitem"><i class="swatch swatch--market"></i>Mercado <span class="muted">(sin margen)</span></span>
  `,
  styles: `
    :host { display: flex; flex-wrap: wrap; gap: var(--space-2) var(--space-4); font-size: var(--text-xs); }
    .item { display: inline-flex; align-items: center; gap: 6px; font-weight: 500; }
    .muted { font-weight: 400; }
  `,
})
export class ModelMarketLegendComponent {}
