import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { FixtureStatus, MatchMinute } from '../../../core/models';
import { statusText } from '../../../core/utils/match-status';

/**
 * Estado del partido en texto simple, sin iconos: "Por jugar", "En juego · 67'", "Final",
 * "Aplazado", "Suspendido"… En juego va en negritas; nada depende solo del color.
 */
@Component({
  selector: 'app-match-status',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '[class.is-live]': 'status().state === "live"' },
  template: `{{ text() }}`,
  styles: `
    :host { display: inline; font-size: var(--text-xs); font-weight: 500; color: var(--color-text-muted); white-space: nowrap; }
    :host(.is-live) { font-weight: 700; color: var(--color-text); }
  `,
})
export class MatchStatusComponent {
  readonly status = input.required<FixtureStatus>();
  /** Minuto en juego ("67'", "90+3'"); null si no llega. */
  readonly minute = input<MatchMinute | null | undefined>(null);
  protected readonly text = computed(() => statusText(this.status(), this.minute() ?? null));
}
