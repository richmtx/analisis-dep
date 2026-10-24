import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { DailyBoard } from '../../../../core/models';
import { EventCardComponent } from '../event-card/event-card.component';

@Component({
  selector: 'app-event-list',
  imports: [EventCardComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (board(); as b) {
      <header class="head">
        <h2 id="board-title">{{ b.competition }} · {{ b.round }}</h2>
        <p class="meta">
          <span class="mono">{{ b.events.length }}</span> {{ countLabel() }}
          <span aria-hidden="true">·</span>
          actualizado hace <span class="mono">{{ minutesAgo() }}</span> min
        </p>
      </header>

      @if (b.events.length) {
        <ul class="list" role="list" [attr.aria-busy]="loading()">
          @for (ev of b.events; track ev.id) {
            <li>
              <app-event-card [event]="ev" [selected]="ev.id === selectedId()" (eventSelect)="eventSelect.emit($event)" />
            </li>
          }
        </ul>
      } @else {
        <p class="surface empty">No hay eventos programados para esta fecha.</p>
      }
    } @else {
      <h2 id="board-title" class="visually-hidden">Eventos</h2>
      <div class="surface empty" role="status">Cargando eventos…</div>
    }
  `,
  styles: `
    :host { display: block; }
    .head {
      display: flex; flex-wrap: wrap; align-items: baseline; justify-content: space-between;
      gap: var(--space-1) var(--space-4); margin-bottom: var(--space-3);
    }
    h2 { font-size: var(--text-lg); font-weight: 600; letter-spacing: -0.01em; }
    .meta { font-size: var(--text-sm); color: var(--color-text-muted); }
    .list { display: grid; gap: var(--space-3); margin: 0; }
    .empty { padding: var(--space-6); text-align: center; color: var(--color-text-muted); }
  `,
})
export class EventListComponent {
  readonly board = input.required<DailyBoard | null>();
  readonly loading = input(false);
  readonly selectedId = input<string | null>(null);
  readonly minutesAgo = input(0);
  readonly eventSelect = output<string>();

  protected readonly countLabel = computed(() => {
    const b = this.board();
    const n = b?.events.length ?? 0;
    const unit = b?.sport === 'boxeo' ? ['pelea', 'peleas'] : ['partido', 'partidos'];
    return n === 1 ? unit[0] : unit[1];
  });
}
