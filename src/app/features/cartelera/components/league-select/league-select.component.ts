import { NgTemplateOutlet } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  ElementRef,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { League } from '../../../../core/models';

/**
 * Selector de liga (patrón "select-only combobox"): un botón muestra la liga activa y abre
 * una lista con todas. Teclado: flechas, Inicio/Fin, Enter/Espacio para elegir, Escape para
 * cerrar. Muestra el logo si el backend lo envía; si no, una insignia con el código.
 */
@Component({
  selector: 'app-league-select',
  imports: [NgTemplateOutlet],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '(document:pointerdown)': 'onDocumentPointerDown($event)' },
  template: `
    @let current = active();
    <span id="league-label" class="visually-hidden">Liga</span>
    <button
      #trigger
      type="button"
      class="trigger"
      role="combobox"
      aria-haspopup="listbox"
      aria-controls="league-listbox"
      aria-labelledby="league-label league-current"
      [attr.aria-expanded]="open()"
      [disabled]="!leagues()?.length"
      (click)="toggle()"
      (keydown)="onTriggerKeydown($event)"
    >
      @if (current) {
        <ng-container *ngTemplateOutlet="badge; context: { $implicit: current }" />
        <span id="league-current" class="text">
          <span class="name">{{ current.name }}</span>
          <span class="country">{{ current.country }}</span>
        </span>
      } @else {
        <span id="league-current" class="text"><span class="name muted">Cargando ligas…</span></span>
      }
      <svg class="chevron" [class.is-open]="open()" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <path d="m6 9 6 6 6-6" />
      </svg>
    </button>

    <ul
      #listbox
      id="league-listbox"
      class="listbox"
      role="listbox"
      tabindex="-1"
      aria-labelledby="league-label"
      [hidden]="!open()"
      [attr.aria-activedescendant]="open() ? optionId(highlighted()) : null"
      (keydown)="onListKeydown($event)"
    >
      @for (league of leagues() ?? []; track league.apiFootballId; let i = $index) {
        <li
          [id]="optionId(i)"
          class="option"
          role="option"
          [class.is-highlighted]="i === highlighted()"
          [attr.aria-selected]="league.apiFootballId === activeId()"
          (pointerenter)="highlighted.set(i)"
          (click)="choose(i)"
        >
          <ng-container *ngTemplateOutlet="badge; context: { $implicit: league }" />
          <span class="text">
            <span class="name">{{ league.name }}</span>
            <span class="country">{{ league.country }}</span>
          </span>
          @if (league.apiFootballId === activeId()) {
            <svg class="check" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <path d="m5 12 5 5 9-10" />
            </svg>
          }
        </li>
      }
    </ul>

    <ng-template #badge let-league>
      @if (league.logo) {
        <img class="logo" [src]="league.logo" alt="" width="24" height="24" loading="lazy" />
      } @else {
        <span class="code mono" aria-hidden="true">{{ league.code }}</span>
      }
    </ng-template>
  `,
  styles: `
    :host { position: relative; display: inline-block; min-width: 0; max-width: 100%; }

    .trigger {
      display: flex; align-items: center; gap: var(--space-2);
      width: 100%; min-width: 0; min-height: var(--touch-min);
      padding: var(--space-1) var(--space-3) var(--space-1) var(--space-2);
      border: 1px solid var(--color-border); border-radius: var(--radius-md);
      background: var(--color-surface); color: var(--color-text);
      text-align: left; cursor: pointer;
      transition: border-color var(--duration) var(--ease), background-color var(--duration) var(--ease);
    }
    .trigger:hover:not(:disabled) { border-color: var(--color-border-strong); }
    .trigger[aria-expanded='true'] { border-color: var(--color-border-strong); background: var(--color-surface-muted); }
    .trigger:disabled { cursor: progress; }

    .text { display: grid; min-width: 0; flex: 1 1 auto; line-height: 1.25; }
    .name, .country { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .name { font-size: var(--text-sm); font-weight: 600; }
    .country { font-size: var(--text-xs); color: var(--color-text-muted); }
    .muted { font-weight: 500; color: var(--color-text-muted); }

    .code {
      flex: none; display: inline-grid; place-items: center;
      min-width: 40px; height: 28px; padding: 0 6px;
      border-radius: var(--radius-xs);
      background: var(--color-surface-muted); border: 1px solid var(--color-border);
      font-size: 11px; font-weight: 600; letter-spacing: 0.02em; color: var(--color-text);
    }
    .logo { flex: none; width: 24px; height: 24px; object-fit: contain; }

    .chevron {
      flex: none; width: 18px; height: 18px; color: var(--color-text-muted);
      transition: transform var(--duration) var(--ease);
    }
    .chevron.is-open { transform: rotate(180deg); }

    .listbox {
      position: absolute; z-index: 20; top: calc(100% + var(--space-1)); left: 0;
      width: 100%; min-width: 0;
      margin: 0; padding: var(--space-1);
      list-style: none;
      background: var(--color-surface);
      border: 1px solid var(--color-border-strong); border-radius: var(--radius-md);
      box-shadow: 0 10px 28px rgba(17, 24, 39, 0.12);
    }
    .listbox:focus { outline: none; }
    .listbox:focus-visible .is-highlighted { outline: 2px solid var(--color-focus); outline-offset: -2px; }
    .listbox[hidden] { display: none; }

    .option {
      display: flex; align-items: center; gap: var(--space-3);
      min-height: var(--touch-min); padding: var(--space-1) var(--space-2);
      border-radius: var(--radius-sm); cursor: pointer;
    }
    .option.is-highlighted { background: var(--color-surface-muted); }
    .option[aria-selected='true'] .name { color: var(--color-model-strong); }
    .check { flex: none; width: 18px; height: 18px; color: var(--color-model-strong); }

    @media (prefers-reduced-motion: reduce) {
      .chevron { transition: none; }
    }
  `,
})
export class LeagueSelectComponent {
  readonly leagues = input.required<League[] | null>();
  readonly activeId = input.required<number>();
  readonly leagueChange = output<number>();

  protected readonly open = signal(false);
  protected readonly highlighted = signal(0);

  private readonly trigger = viewChild.required<ElementRef<HTMLElement>>('trigger');
  private readonly listbox = viewChild.required<ElementRef<HTMLElement>>('listbox');

  protected readonly active = computed(
    () => this.leagues()?.find((l) => l.apiFootballId === this.activeId()) ?? null,
  );

  protected optionId(index: number): string {
    return `league-option-${index}`;
  }

  protected toggle(): void {
    if (this.open()) this.close(true);
    else this.openList();
  }

  protected onTriggerKeydown(event: KeyboardEvent): void {
    if (['ArrowDown', 'ArrowUp', 'Enter', ' '].includes(event.key) && !this.open()) {
      event.preventDefault();
      this.openList();
    }
  }

  protected onListKeydown(event: KeyboardEvent): void {
    const count = this.leagues()?.length ?? 0;
    if (!count) return;
    const move = (index: number) => {
      event.preventDefault();
      this.highlighted.set((index + count) % count);
      this.scrollHighlightedIntoView();
    };
    switch (event.key) {
      case 'ArrowDown': return move(this.highlighted() + 1);
      case 'ArrowUp': return move(this.highlighted() - 1);
      case 'Home': return move(0);
      case 'End': return move(count - 1);
      case 'Enter':
      case ' ':
        event.preventDefault();
        return this.choose(this.highlighted());
      case 'Escape':
        event.preventDefault();
        return this.close(true);
      case 'Tab':
        return this.close(false);
    }
  }

  protected choose(index: number): void {
    const league = this.leagues()?.[index];
    this.close(true);
    if (league && league.apiFootballId !== this.activeId()) this.leagueChange.emit(league.apiFootballId);
  }

  /** Cierra la lista si se toca fuera del componente. Solo ocurre en el navegador. */
  protected onDocumentPointerDown(event: PointerEvent): void {
    if (!this.open()) return;
    const root = this.trigger().nativeElement.parentElement;
    if (root && !root.contains(event.target as Node)) this.close(false);
  }

  private openList(): void {
    const index = this.leagues()?.findIndex((l) => l.apiFootballId === this.activeId()) ?? 0;
    this.highlighted.set(Math.max(0, index));
    this.open.set(true);
    // La lista deja de estar [hidden] al terminar este evento; entonces recibe el foco.
    setTimeout(() => {
      this.listbox().nativeElement.focus();
      this.scrollHighlightedIntoView();
    });
  }

  private close(returnFocus: boolean): void {
    this.open.set(false);
    if (returnFocus) this.trigger().nativeElement.focus();
  }

  private scrollHighlightedIntoView(): void {
    const el = this.listbox().nativeElement.querySelector<HTMLElement>(`#${this.optionId(this.highlighted())}`);
    el?.scrollIntoView({ block: 'nearest' });
  }
}
