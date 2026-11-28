import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { FixtureStatus } from '../../../core/models';
import { isOffState } from '../../../core/utils/match-status';

type Variant = 'live' | 'finished' | 'off' | 'saved';

/**
 * Estado del partido en texto con icono (nunca solo color):
 * en juego, terminado, aplazado/suspendido/cancelado/adjudicado, o "Pronóstico guardado"
 * en los partidos por jugar que ya tienen pronóstico en la bitácora.
 * Por jugar sin pronóstico guardado no muestra nada.
 */
@Component({
  selector: 'app-match-status',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (variant(); as v) {
      <span class="chip" [class]="'chip chip--' + v">
        @switch (v) {
          @case ('live') {
            <span class="dot" aria-hidden="true"></span>
          }
          @case ('finished') {
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <path d="m5 12.5 4.5 4.5L19 7.5" />
            </svg>
          }
          @case ('off') {
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <circle cx="12" cy="12" r="9" /><path d="M8.5 15.5l7-7" />
            </svg>
          }
          @case ('saved') {
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <path d="M7 4h10a1 1 0 0 1 1 1v15l-6-4-6 4V5a1 1 0 0 1 1-1Z" />
            </svg>
          }
        }
        {{ text() }}
      </span>
    }
  `,
  styles: `
    :host { display: inline-flex; }
    .chip {
      display: inline-flex; align-items: center; gap: 5px;
      padding: 1px 8px;
      border: 1px solid var(--color-border);
      border-radius: var(--radius-pill);
      background: var(--color-surface-muted);
      color: var(--color-text);
      font-size: var(--text-xs); font-weight: 600; line-height: 1.5;
      white-space: nowrap;
    }
    .chip svg { flex: none; width: 13px; height: 13px; }
    .chip--live { border-color: var(--color-live); background: var(--color-live-soft); color: var(--color-live); }
    .chip--off { border-style: dashed; border-color: var(--color-border-strong); color: var(--color-text-muted); background: var(--color-surface); }
    .chip--saved {
      border-color: transparent; background: var(--color-model-soft); color: var(--color-model-strong); font-weight: 500;
    }
    .dot {
      width: 7px; height: 7px; border-radius: 50%; background: currentColor;
      animation: live 1.6s ease-in-out infinite;
    }
    @keyframes live { 50% { opacity: 0.35; } }
    @media (prefers-reduced-motion: reduce) { .dot { animation: none; } }
  `,
})
export class MatchStatusComponent {
  readonly status = input.required<FixtureStatus>();
  /** true si el partido por jugar ya tiene pronóstico previo guardado. */
  readonly saved = input<boolean | null>(null);

  protected readonly variant = computed<Variant | null>(() => {
    const state = this.status().state;
    if (state === 'live') return 'live';
    if (state === 'finished') return 'finished';
    if (isOffState(state)) return 'off';
    return this.saved() ? 'saved' : null;
  });

  protected readonly text = computed(() => {
    const status = this.status();
    if (this.variant() === 'saved') return 'Pronóstico guardado';
    // El backend ya manda "En juego · 2º tiempo"; si llega otro texto, el estado en vivo se nombra igual.
    if (status.state === 'live' && !status.label.startsWith('En juego')) return `En juego · ${status.label}`;
    return status.label;
  });
}
