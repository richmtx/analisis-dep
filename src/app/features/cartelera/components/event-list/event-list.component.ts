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
              <app-event-card [event]="ev" [selected]="ev.id === selectedId()" [now]="now()" (eventSelect)="eventSelect.emit($event)" />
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
      <!-- Cabecera y tarjetas fantasma con las mismas medidas que las reales: no hay salto al llegar los datos. -->
      <div class="head" aria-hidden="true">
        <span class="sk-line sk-line--h2"><span class="bone" style="width: 14em"></span></span>
        <span class="sk-line sk-line--meta"><span class="bone" style="width: 22em"></span></span>
      </div>
      <ul class="list" role="list" aria-hidden="true">
        @for (i of skeleton; track i) {
          <li class="sk-card">
            <span class="sk-time sk-line"><span class="bone" style="width: 3.2em"></span></span>
            <span class="sk-teams sk-line"><span class="bone" style="width: 16em"></span></span>
            <span class="sk-meta sk-line"><span class="bone" style="width: 9em"></span></span>
            <span class="sk-edge"><span class="bone sk-pill"></span><span class="bone sk-help"></span></span>
            <span class="sk-outcomes">
              <span class="sk-bars">
              @for (o of outcomes; track o) {
                <span class="sk-outcome">
                  <span class="sk-line sk-label"><span class="bone" style="width: 60%"></span></span>
                  <span class="sk-track sk-track--model"></span>
                  <span class="sk-track sk-track--market"></span>
                </span>
              }
              </span>
              <span class="sk-line sk-source"><span class="bone" style="width: 15em"></span></span>
            </span>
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

    /* ---------- Esqueleto: replica la cuadrícula, rellenos y altos de línea de app-event-card ---------- */
    .sk-line { display: block; line-height: 1.5; }
    .sk-line .bone { display: inline-block; max-width: 100%; height: 0.8em; vertical-align: middle; }
    .sk-line--h2 { font-size: var(--text-lg); }
    .sk-line--meta { font-size: var(--text-sm); }
    .sk-card {
      display: grid;
      grid-template-columns: auto minmax(0, 1fr);
      /* Incluye la fila vacía de "sin predicción" ('issue'): su hueco también cuenta en el alto. */
      grid-template-areas: 'time edge' 'teams teams' 'meta meta' 'issue issue' 'outcomes outcomes';
      gap: var(--space-1) var(--space-4);
      padding: var(--space-4);
      background: var(--color-surface);
      border: 1px solid var(--color-border);
      border-radius: var(--radius-lg);
    }
    .sk-time { grid-area: time; align-self: center; font-size: var(--text-sm); }
    .sk-teams { grid-area: teams; font-size: var(--text-md); }
    .sk-meta { grid-area: meta; font-size: var(--text-sm); }
    .sk-edge {
      grid-area: edge; justify-self: end; align-self: center;
      display: flex; flex-wrap: wrap; justify-content: flex-end; align-items: center; gap: var(--space-1);
    }
    /* Píldora "Modelo ±N pts vs mercado": 3 px + línea de 13 px × 1.5 + 3 px + bordes. */
    .sk-pill { width: 15em; max-width: 40vw; height: calc(var(--text-xs) * 1.5 + 8px); }
    /* Botón de ayuda (32 px con −6 px de margen arriba y abajo). */
    .sk-help { width: 20px; height: 20px; }
    .sk-outcomes { grid-area: outcomes; display: grid; gap: var(--space-3); margin-top: var(--space-3); }
    .sk-bars { display: grid; grid-template-columns: repeat(auto-fit, minmax(96px, 1fr)); gap: var(--space-3) var(--space-4); }
    .sk-outcome { display: grid; gap: 4px; font-size: var(--text-sm); }
    /* En tarjetas angostas las etiquetas ("Gana MUN", "Empate") ocupan dos líneas. */
    .sk-label { min-height: 3em; }
    /* Línea "Mercado: Pinnacle · capturado hace…" bajo las barras. */
    .sk-source { font-size: var(--text-xs); margin-top: calc(-1 * var(--space-2)); }
    .sk-track { display: block; border-radius: var(--radius-pill); background: var(--color-track); }
    .sk-track--model { height: var(--bar-model); }
    .sk-track--market { height: var(--bar-market); }
    @media (min-width: 640px) {
      .sk-card {
        grid-template-columns: 52px minmax(0, 1fr) auto;
        grid-template-areas: 'time teams edge' 'time meta edge' '. issue issue' '. outcomes outcomes';
      }
      .sk-time { align-self: start; padding-top: 2px; }
      /* Como en la tarjeta real (max-width 300 px), el botón de ayuda pasa debajo de la píldora. */
      .sk-edge { flex-direction: column; align-items: flex-end; }
      .sk-label { min-height: 0; }
    }
    .bone {
      display: block; border-radius: var(--radius-pill);
      background: var(--color-track);
      animation: pulse 1.4s ease-in-out infinite;
    }
    @media (prefers-reduced-motion: reduce) { .bone { animation: none; } }
    @keyframes pulse { 50% { opacity: 0.45; } }
  `,
})
export class EventListComponent {
  readonly board = input.required<DailyBoard | null>();
  readonly error = input<string | null>(null);
  readonly selectedId = input<string | null>(null);
  /** "actualizado hace 5 min", "actualizado el 2 nov 2026"… */
  readonly updatedText = input('');
  /** Instante de referencia para "capturado hace…". */
  readonly now = input(0);
  readonly eventSelect = output<string>();
  readonly retry = output<void>();

  protected readonly skeleton = [1, 2, 3];
  protected readonly outcomes = [1, 2, 3];
}
