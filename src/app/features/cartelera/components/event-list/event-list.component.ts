import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { DailyBoard } from '../../../../core/models';
import { EventCardComponent } from '../event-card/event-card.component';

@Component({
  selector: 'app-event-list',
  imports: [EventCardComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @let b = board();
    @if (error(); as message) {
      <h2 id="board-title" class="visually-hidden">Partidos</h2>
      <div class="surface state" role="alert">
        <svg class="state-icon state-icon--error" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <path d="M12 3 2.5 20h19L12 3Z" /><path d="M12 10v4M12 17v.01" />
        </svg>
        <p class="state-title">No se pudieron cargar los partidos</p>
        <p class="state-text">{{ message }}</p>
        <button type="button" class="btn btn--ghost" (click)="retry.emit()">Reintentar</button>
      </div>
    } @else if (b) {
      <header class="head">
        <h2 id="board-title">{{ b.round ? b.competition + ' · ' + b.round : b.competition }}</h2>
        @if (b.events.length) {
          <p class="meta">
            <span class="mono">{{ b.events.length }}</span> {{ b.events.length === 1 ? 'partido' : 'partidos' }}
            <!-- Los espacios van dentro del separador: Angular elimina los nodos de solo espacios entre etiquetas. -->
            <span aria-hidden="true"> · </span>
            <time [attr.datetime]="b.updatedAt">{{ updatedText() }}</time>
            <span class="tz"><span aria-hidden="true"> · </span>horas en hora de México</span>
          </p>
        }
      </header>

      @if (!b.modelAvailable && b.events.length) {
        <p class="notice" role="status">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <circle cx="12" cy="12" r="9" /><path d="M12 8v5M12 16v.01" />
          </svg>
          El modelo no está disponible; se muestran solo los partidos.
        </p>
      }

      @if (b.events.length) {
        <ul class="list" role="list">
          @for (ev of b.events; track ev.id) {
            <li>
              <app-event-card [event]="ev" [selected]="ev.id === selectedId()" (eventSelect)="eventSelect.emit($event)" />
            </li>
          }
        </ul>
      } @else {
        <div class="surface state">
          <svg class="state-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <rect x="3.5" y="5" width="17" height="15" rx="2" /><path d="M3.5 10h17M8 3v4M16 3v4" />
          </svg>
          <p class="state-title">No hay partidos de {{ b.competition }} este día</p>
          <p class="state-text">Las flechas de la fecha saltan al día anterior o siguiente con partidos de esta liga.</p>
        </div>
      }
    } @else {
      <h2 id="board-title" class="visually-hidden">Partidos</h2>
      <p class="visually-hidden" role="status">Cargando partidos…</p>
      <ul class="list" role="list" aria-hidden="true">
        @for (i of skeleton; track i) {
          <li class="surface skeleton">
            <span class="bone bone--title"></span>
            <span class="bone bone--meta"></span>
            <span class="bone-row"><span class="bone"></span><span class="bone"></span><span class="bone"></span></span>
          </li>
        }
      </ul>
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

    .notice {
      display: flex; align-items: flex-start; gap: var(--space-2);
      margin-bottom: var(--space-3); padding: var(--space-3) var(--space-4);
      border: 1px solid var(--color-border-strong); border-radius: var(--radius-md);
      background: var(--color-surface-muted); font-size: var(--text-sm);
    }
    .notice svg { flex: none; width: 18px; height: 18px; margin-top: 2px; color: var(--color-text-muted); }

    .state {
      display: grid; justify-items: center; gap: var(--space-2);
      padding: var(--space-8) var(--space-5); text-align: center;
    }
    .state-icon { width: 32px; height: 32px; color: var(--color-text-muted); margin-bottom: var(--space-1); }
    .state-icon--error { color: var(--color-loss-text); }
    .state-title { font-weight: 600; }
    .state-text { max-width: 44ch; font-size: var(--text-sm); color: var(--color-text-muted); }
    .state .btn { margin-top: var(--space-2); }

    .skeleton { display: grid; gap: var(--space-3); padding: var(--space-4); min-height: 148px; }
    .bone {
      display: block; height: 12px; border-radius: var(--radius-pill);
      background: var(--color-track);
      animation: pulse 1.4s ease-in-out infinite;
    }
    .bone--title { width: 55%; height: 16px; }
    .bone--meta { width: 35%; }
    .bone-row { display: grid; grid-template-columns: repeat(3, 1fr); gap: var(--space-4); margin-top: var(--space-2); }
    .bone-row .bone { height: 10px; }
    @keyframes pulse { 50% { opacity: 0.45; } }
  `,
})
export class EventListComponent {
  readonly board = input.required<DailyBoard | null>();
  readonly error = input<string | null>(null);
  readonly selectedId = input<string | null>(null);
  /** "actualizado hace 5 min", "actualizado el 2 nov 2026"… */
  readonly updatedText = input('');
  readonly eventSelect = output<string>();
  readonly retry = output<void>();

  protected readonly skeleton = [1, 2, 3];
}
