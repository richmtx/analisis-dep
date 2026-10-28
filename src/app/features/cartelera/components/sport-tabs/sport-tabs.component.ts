import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { SportId, SportSummary } from '../../../../core/models';

/**
 * Pestañas de deporte. Los deportes sin datos se ven deshabilitados con "Próximamente"
 * (aria-disabled: siguen siendo enfocables para que el lector de pantalla los anuncie).
 */
@Component({
  selector: 'app-sport-tabs',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { role: 'group', 'aria-label': 'Deporte' },
  template: `
    @for (item of sports(); track item.sport.id) {
      @if (item.available) {
        <button
          type="button"
          class="tab"
          [class.is-active]="item.sport.id === active()"
          [attr.aria-pressed]="item.sport.id === active()"
          (click)="sportChange.emit(item.sport.id)"
        >
          <span>{{ item.sport.name }}</span>
          @if (item.eventCount != null) {
            <span class="count mono" aria-hidden="true">{{ item.eventCount }}</span>
            <span class="visually-hidden">, {{ item.eventCount }} {{ item.eventCount === 1 ? 'partido' : 'partidos' }}</span>
          }
        </button>
      } @else {
        <button type="button" class="tab is-disabled" aria-disabled="true">
          <span>{{ item.sport.name }}</span>
          <span class="soon">Próximamente</span>
        </button>
      }
    }
  `,
  styles: `
    :host {
      display: flex; flex-wrap: wrap; gap: var(--space-1);
      padding: var(--space-1);
      background: var(--color-surface); border: 1px solid var(--color-border); border-radius: var(--radius-md);
      max-width: 100%;
    }
    .tab {
      display: inline-flex; align-items: center; gap: var(--space-2);
      min-height: var(--touch-min); padding: 0 var(--space-3);
      border: 0; border-radius: var(--radius-sm); background: transparent;
      font-size: var(--text-sm); font-weight: 500; color: var(--color-text-muted);
      cursor: pointer;
      transition: background-color var(--duration) var(--ease), color var(--duration) var(--ease);
    }
    .tab:not(.is-disabled):hover { background: var(--color-surface-muted); color: var(--color-text); }
    .tab.is-active { background: var(--color-text); color: var(--color-surface); font-weight: 600; }
    .tab.is-active:hover { background: var(--color-text); color: var(--color-surface); }
    .tab.is-disabled { cursor: not-allowed; }
    .tab.is-disabled > span:first-child { opacity: 0.6; }
    .count {
      min-width: 22px; padding: 0 6px; border-radius: var(--radius-pill);
      font-size: var(--text-xs); line-height: 20px; text-align: center;
      background: var(--color-surface-muted); color: var(--color-text);
    }
    .is-active .count { background: rgba(255, 255, 255, 0.18); color: var(--color-surface); }
    .soon {
      padding: 0 6px; border: 1px dashed var(--color-border-strong); border-radius: var(--radius-pill);
      font-size: var(--text-xs); font-weight: 500; line-height: 18px; color: var(--color-text-muted);
    }
  `,
})
export class SportTabsComponent {
  readonly sports = input.required<SportSummary[]>();
  readonly active = input.required<SportId>();
  readonly sportChange = output<SportId>();
}
