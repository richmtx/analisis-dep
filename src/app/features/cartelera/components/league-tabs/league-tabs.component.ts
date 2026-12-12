import {
  afterRenderEffect,
  ChangeDetectionStrategy,
  Component,
  computed,
  ElementRef,
  input,
  output,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { League } from '../../../../core/models';

/**
 * Pestañas de liga, siempre visibles (patrón "tabs" de ARIA con activación manual):
 * flechas izquierda/derecha e Inicio/Fin mueven el foco; Enter o Espacio eligen la liga.
 * Solo la pestaña con foco está en el orden de tabulación (tabindex itinerante).
 * En pantallas angostas la fila se desplaza dentro de su propio contenedor.
 */
@Component({
  selector: 'app-league-tabs',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @let list = leagues();
    @if (!list?.length && loading()) {
      <span class="visually-hidden" role="status">Cargando ligas…</span>
    }
    <div #scroller class="scroller">
      <div class="tablist" role="tablist" aria-label="Liga" (keydown)="onKeydown($event)">
        @if (list?.length) {
          @if (allLabel(); as label) {
            <button
              type="button"
              class="tab"
              role="tab"
              [id]="tabId(null)"
              [attr.aria-selected]="activeId() === null"
              [attr.aria-controls]="controls()"
              [attr.tabindex]="focusIndex() === 0 ? 0 : -1"
              [class.is-active]="activeId() === null"
              (focus)="focusIndex.set(0)"
              (click)="chooseId(null)"
            >
              <span class="text">
                <span class="name" [attr.data-text]="label">{{ label }}</span>
                <span class="country">{{ list!.length }} ligas</span>
              </span>
            </button>
          }
          @for (league of list; track league.apiFootballId; let i = $index) {
            <button
              type="button"
              class="tab"
              role="tab"
              [id]="tabId(league.apiFootballId)"
              [attr.aria-selected]="league.apiFootballId === activeId()"
              [attr.aria-controls]="controls()"
              [attr.tabindex]="i + offset() === focusIndex() ? 0 : -1"
              [class.is-active]="league.apiFootballId === activeId()"
              [class.is-disabled]="!!disabledNote(league.apiFootballId)"
              [attr.aria-disabled]="disabledNote(league.apiFootballId) ? 'true' : null"
              (focus)="focusIndex.set(i + offset())"
              (click)="chooseId(league.apiFootballId)"
            >
              @if (league.logo) {
                <img class="logo" [src]="league.logo" alt="" width="20" height="20" loading="lazy" />
              }
              <span class="text">
                <span class="name" [attr.data-text]="league.name">{{ league.name }}</span>
                @if (disabledNote(league.apiFootballId); as note) {
                  <span class="country country--note">{{ note }}</span>
                } @else {
                  <span class="country">{{ league.country }}</span>
                }
              </span>
            </button>
          }
        } @else if (loading()) {
          @for (i of skeleton(); track i) {
            <!-- Misma estructura de texto que una pestaña real: mide exactamente lo mismo. -->
            <span class="tab tab--skeleton" aria-hidden="true">
              <span class="text">
                <span class="name"><span class="bone bone--name"></span></span>
                <span class="country"><span class="bone bone--country"></span></span>
              </span>
            </span>
          }
        }
      </div>
    </div>
  `,
  styles: `
    :host { display: block; min-width: 0; max-width: 100%; }

    .scroller {
      position: relative;
      overflow-x: auto;
      overscroll-behavior-x: contain;
      scroll-snap-type: x proximity;
      scrollbar-width: thin;
      border: 1px solid var(--color-line);
      border-radius: var(--radius-md);
      background: var(--color-surface);
    }

    /* Seis columnas iguales que llenan el contenedor. Si el ancho no alcanza, cada columna
       conserva el ancho de la pestaña más larga y la fila se desplaza en el contenedor. */
    .tablist {
      display: grid; grid-auto-flow: column; grid-auto-columns: 1fr;
      gap: var(--space-1);
      width: max-content; min-width: 100%;
      padding: var(--space-1);
    }

    .tab {
      position: relative;
      flex: none;
      display: flex; align-items: center; justify-content: center; gap: var(--space-2);
      min-height: var(--touch-min); min-width: var(--touch-min);
      padding: 6px var(--space-3) 8px;
      border: 0; border-radius: var(--radius-sm);
      background: transparent; color: var(--color-text-muted);
      text-align: center; white-space: nowrap;
      cursor: pointer;
      scroll-snap-align: start;
      transition: background-color var(--duration) var(--ease), color var(--duration) var(--ease),
        box-shadow var(--duration) var(--ease);
    }
    .tab:hover { background: var(--color-surface-muted); color: var(--color-text); }
    .tab:focus-visible { outline: 3px solid var(--color-focus); outline-offset: -3px; box-shadow: inset 0 0 0 5px var(--color-focus-gap); }

    /* Activa: borde y subrayado de acento y negritas (no depende solo del color). */
    .tab.is-active {
      background: var(--color-surface-raised);
      color: var(--color-text);
      box-shadow: inset 0 0 0 1px var(--color-accent);
    }
    .tab.is-active::after {
      content: '';
      position: absolute; left: var(--space-3); right: var(--space-3); bottom: 3px;
      height: 3px; border-radius: var(--radius-pill);
      background: var(--color-accent);
    }
    .tab.is-active:hover { background: var(--color-surface-raised); }
    /* Deshabilitada (sigue enfocable para leer su nota): atenuada, sin hover y con cursor. */
    .tab.is-disabled { cursor: not-allowed; }
    .tab.is-disabled:hover { background: transparent; color: var(--color-text-muted); }
    .tab.is-disabled .name, .tab.is-disabled .logo { opacity: 0.6; }
    .tab.is-disabled.is-active { box-shadow: inset 0 0 0 1px var(--color-border-strong); }
    .tab.is-disabled.is-active::after { background: var(--color-border-strong); }
    .country--note { font-style: italic; }

    .text { display: grid; justify-items: center; line-height: 1.2; }
    .name { display: inline-grid; justify-items: center; font-size: var(--text-sm); font-weight: 500; }
    /* Copia invisible en negrita: reserva su ancho para que la pestaña no cambie de tamaño al activarse. */
    .name::after {
      content: attr(data-text);
      height: 0; overflow: hidden; visibility: hidden;
      font-weight: 700;
    }
    .is-active .name { font-weight: 700; }
    .country { font-size: var(--text-xs); color: var(--color-text-muted); }
    .logo { flex: none; width: 20px; height: 20px; object-fit: contain; }

    .tab--skeleton { min-width: 112px; cursor: default; }
    .tab--skeleton:hover { background: transparent; }
    .tab--skeleton .text { width: 100%; }
    /* Bloque con línea de texto (no cuadrícula): conserva el alto de línea de una pestaña real. */
    .tab--skeleton .name { display: block; text-align: center; }
    .bone {
      display: inline-block; height: 0.8em; vertical-align: middle; border-radius: var(--radius-pill);
      background: var(--color-track);
      animation: pulse 1.4s ease-in-out infinite;
    }
    .bone--name { width: 6em; }
    .bone--country { width: 4em; }
    @keyframes pulse { 50% { opacity: 0.45; } }

    @media (prefers-reduced-motion: reduce) {
      .tab { transition: none; }
      .bone { animation: none; }
    }
  `,
})
export class LeagueTabsComponent {
  /** Ligas en el orden que entrega GET /api/leagues; null mientras cargan. */
  readonly leagues = input.required<League[] | null>();
  /** Liga activa; null = la pestaña "Todas" (solo si hay allLabel). */
  readonly activeId = input.required<number | null>();
  /** Si se indica, agrega al inicio una pestaña con este texto para todas las ligas. */
  readonly allLabel = input<string | null>(null);
  /** true mientras se carga el catálogo: muestra pestañas de carga. */
  readonly loading = input(false);
  /** Id del panel que controlan las pestañas (la lista de partidos). */
  readonly controls = input<string | null>(null);
  /** Ligas visibles pero deshabilitadas, con el texto que se muestra en lugar del país. */
  readonly disabled = input<Readonly<Record<number, string>>>({});
  /** Liga elegida; null = "Todas". */
  readonly leagueChange = output<number | null>();

  /** Pestaña que recibe el foco con Tab (tabindex itinerante). */
  protected readonly focusIndex = signal(0);
  /** Posición de la primera liga (1 si existe la pestaña "Todas"). */
  protected readonly offset = computed(() => (this.allLabel() ? 1 : 0));
  protected readonly skeleton = computed(() => Array.from({ length: 6 + this.offset() }, (_, i) => i));

  private readonly scroller = viewChild.required<ElementRef<HTMLElement>>('scroller');

  constructor() {
    // Al cargar o cambiar de liga: la pestaña activa recibe el tabindex y queda a la vista.
    afterRenderEffect(() => {
      const leagues = this.leagues() ?? [];
      const active = this.activeId();
      const offset = this.offset();
      if (!leagues.length) return;
      let index: number;
      if (active === null) {
        if (!offset) return;
        index = 0;
      } else {
        const found = leagues.findIndex((l) => l.apiFootballId === active);
        if (found < 0) return;
        index = found + offset;
      }
      untracked(() => {
        this.focusIndex.set(index);
        this.revealTab(index);
      });
    });
  }

  protected tabId(leagueId: number | null): string {
    return `league-tab-${leagueId ?? 'all'}`;
  }

  protected disabledNote(leagueId: number): string | null {
    return this.disabled()[leagueId] ?? null;
  }

  protected chooseId(leagueId: number | null): void {
    if (leagueId != null && this.disabledNote(leagueId)) return;
    if (leagueId !== this.activeId()) this.leagueChange.emit(leagueId);
  }

  protected onKeydown(event: KeyboardEvent): void {
    const count = (this.leagues()?.length ?? 0) + (this.leagues()?.length ? this.offset() : 0);
    if (!count) return;
    let target: number;
    switch (event.key) {
      case 'ArrowRight': target = (this.focusIndex() + 1) % count; break;
      case 'ArrowLeft': target = (this.focusIndex() - 1 + count) % count; break;
      case 'Home': target = 0; break;
      case 'End': target = count - 1; break;
      default: return;
    }
    event.preventDefault();
    this.focusIndex.set(target);
    const tab = this.tabAt(target);
    tab?.focus({ preventScroll: true });
    this.revealTab(target);
  }

  private tabAt(index: number): HTMLElement | null {
    return this.scroller().nativeElement.querySelectorAll<HTMLElement>('[role="tab"]')[index] ?? null;
  }

  /** Desplaza solo el contenedor de pestañas (nunca la página) para mostrar la pestaña. */
  private revealTab(index: number): void {
    const scroller = this.scroller().nativeElement;
    const tab = this.tabAt(index);
    if (!tab || scroller.scrollWidth <= scroller.clientWidth) return;
    const margin = 24;
    const left = tab.offsetLeft - margin;
    const right = tab.offsetLeft + tab.offsetWidth + margin - scroller.clientWidth;
    if (scroller.scrollLeft > left) scroller.scrollLeft = left;
    else if (scroller.scrollLeft < right) scroller.scrollLeft = right;
  }
}
