import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { BoardStore } from '../../core/state/board.store';

@Component({
  selector: 'app-date-selector',
  imports: [DatePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { role: 'group', 'aria-label': 'Fecha de la cartelera' },
  template: `
    <button type="button" class="icon-btn" aria-label="Día anterior" (click)="store.shiftDate(-1)">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <path d="m15 6-6 6 6 6" />
      </svg>
    </button>
    <time class="date" [attr.datetime]="store.date()" aria-live="polite">
      @if (store.isToday()) {
        <span class="today">Hoy</span>
      }
      <span class="mono">{{ store.date() | date: 'EEE d MMM' }}</span>
    </time>
    <button type="button" class="icon-btn" aria-label="Día siguiente" (click)="store.shiftDate(1)">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <path d="m9 6 6 6-6 6" />
      </svg>
    </button>
  `,
  styles: `
    :host { display: inline-flex; align-items: center; gap: var(--space-2); }
    .date {
      display: inline-flex; align-items: center; justify-content: center; gap: 6px;
      min-width: 128px; min-height: var(--touch-min); padding: 0 var(--space-3);
      border: 1px solid var(--color-border); border-radius: var(--radius-md);
      background: var(--color-surface); font-size: var(--text-sm); font-weight: 500;
      text-transform: capitalize;
    }
    .today {
      font-size: var(--text-xs); font-weight: 600; color: var(--color-model-strong);
      background: var(--color-model-soft); padding: 1px 6px; border-radius: var(--radius-pill);
    }
  `,
})
export class DateSelectorComponent {
  protected readonly store = inject(BoardStore);
}
