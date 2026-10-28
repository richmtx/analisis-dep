import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { BoardStore } from '../../core/state/board.store';

/**
 * Fecha de la cartelera: día anterior, selector nativo y día siguiente.
 * Limitado a la temporada con datos (min/max del entorno).
 */
@Component({
  selector: 'app-date-selector',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { role: 'group', 'aria-label': 'Fecha de la cartelera' },
  template: `
    <button
      type="button"
      class="icon-btn"
      aria-label="Día anterior"
      [disabled]="!store.canGoBack()"
      (click)="store.shiftDate(-1)"
    >
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <path d="m15 6-6 6 6 6" />
      </svg>
    </button>
    <label class="visually-hidden" for="board-date">Fecha (hora de México)</label>
    <input
      #picker
      id="board-date"
      class="date mono"
      type="date"
      [min]="store.minDate"
      [max]="store.maxDate"
      [value]="store.date()"
      (change)="onPick(picker)"
    />
    <button
      type="button"
      class="icon-btn"
      aria-label="Día siguiente"
      [disabled]="!store.canGoForward()"
      (click)="store.shiftDate(1)"
    >
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <path d="m9 6 6 6-6 6" />
      </svg>
    </button>
  `,
  styles: `
    :host { display: inline-flex; align-items: center; gap: var(--space-2); }
    .date {
      min-width: 148px; min-height: var(--touch-min); padding: 0 var(--space-3);
      border: 1px solid var(--color-border); border-radius: var(--radius-md);
      background: var(--color-surface); color: var(--color-text);
      font-size: var(--text-sm); font-weight: 500;
      cursor: pointer;
      transition: border-color var(--duration) var(--ease);
    }
    .date:hover { border-color: var(--color-border-strong); }
    .date::-webkit-calendar-picker-indicator { cursor: pointer; }
    .icon-btn:disabled { opacity: 0.4; cursor: not-allowed; }
    .icon-btn:disabled:hover { background: var(--color-surface); border-color: var(--color-border); }
  `,
})
export class DateSelectorComponent {
  protected readonly store = inject(BoardStore);

  protected onPick(input: HTMLInputElement): void {
    this.store.setDate(input.value);
    // Si el valor no era válido (vacío o fuera de rango), vuelve a mostrar la fecha actual.
    if (input.value !== this.store.date()) input.value = this.store.date();
  }
}
