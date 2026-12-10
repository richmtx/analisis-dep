import {
  ChangeDetectionStrategy,
  Component,
  computed,
  ElementRef,
  inject,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { CompareTeamsResponse } from '../../../core/models';
import { Side } from '../compare-view';

type TeamOption = CompareTeamsResponse['teams'][number];

const fold = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

/**
 * Selector de un equipo: botón con escudo y nombre que abre una lista con búsqueda
 * (patrón combobox de ARIA). Flechas arriba/abajo recorren la lista, Enter elige, Escape
 * cierra y regresa el foco al botón. La búsqueda ignora acentos y mayúsculas.
 * El equipo ya elegido del otro lado aparece deshabilitado con la nota "Ya es el equipo B":
 * no se puede elegir ni con el ratón ni con el teclado (las flechas lo saltan).
 */
@Component({
  selector: 'app-team-picker',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '(document:pointerdown)': 'onDocPointer($event)' },
  template: `
    <span class="field-label" [id]="baseId() + '-label'">
      <span class="swatch" [class]="'swatch swatch--' + side()" aria-hidden="true"></span>
      {{ label() }}
    </span>
    @if (loading()) {
      <span class="trigger trigger--skeleton" aria-hidden="true">
        <span class="crest-box"><span class="bone bone--crest"></span></span>
        <span class="t-text"><span class="bone bone--name"></span></span>
      </span>
    } @else {
      <button
        #trigger
        type="button"
        class="trigger"
        [class]="'trigger trigger--' + side()"
        [class.is-empty]="!selected()"
        aria-haspopup="listbox"
        [attr.aria-expanded]="open()"
        [attr.aria-labelledby]="baseId() + '-label ' + baseId() + '-value'"
        [disabled]="!teams().length"
        (click)="toggle()"
      >
        <span class="crest-box">
          @if (selected()?.logo; as logo) {
            <img class="crest" [src]="logo" alt="" width="28" height="28" />
          } @else {
            <svg class="crest-ph" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3 4 6v6c0 4.5 3.4 8 8 9 4.6-1 8-4.5 8-9V6l-8-3Z" /></svg>
          }
        </span>
        <span class="t-text" [id]="baseId() + '-value'">
          <span class="t-name">{{ selected()?.name ?? 'Elegir equipo' }}</span>
          @if (selected()?.rank; as rank) { <span class="t-sub">{{ rank }}.º en la tabla</span> }
        </span>
        <span class="chev" aria-hidden="true"></span>
      </button>
    }

    @if (open()) {
      <div class="pop" (keydown)="onKeydown($event)">
        <div class="search">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>
          <input
            #search
            type="search"
            role="combobox"
            autocomplete="off"
            spellcheck="false"
            [attr.aria-label]="'Buscar ' + label().toLowerCase()"
            aria-autocomplete="list"
            aria-expanded="true"
            [attr.aria-controls]="baseId() + '-list'"
            [attr.aria-activedescendant]="filtered()[active()] ? optionId(filtered()[active()]) : null"
            placeholder="Buscar equipo"
            [value]="query()"
            (input)="onInput($event)"
          />
        </div>
        <ul class="list" role="listbox" [id]="baseId() + '-list'" [attr.aria-labelledby]="baseId() + '-label'">
          @for (t of filtered(); track t.apiFootballId; let i = $index) {
            <li
              role="option"
              class="opt"
              [id]="optionId(t)"
              [attr.aria-selected]="t.apiFootballId === value()"
              [attr.aria-disabled]="t.apiFootballId === otherValue() ? 'true' : null"
              [class.is-active]="i === active()"
              [class.is-selected]="t.apiFootballId === value()"
              [class.is-disabled]="t.apiFootballId === otherValue()"
              (pointerenter)="t.apiFootballId !== otherValue() && active.set(i)"
              (click)="choose(t)"
            >
              @if (t.logo) {
                <img class="crest crest--sm" [src]="t.logo" alt="" width="24" height="24" loading="lazy" />
              } @else {
                <span class="crest crest--sm" aria-hidden="true"></span>
              }
              <span class="o-name">{{ t.name }}</span>
              @if (t.apiFootballId === otherValue()) {
                <span class="o-tag">Ya es {{ otherLabel() }}</span>
              } @else if (t.rank) {
                <span class="o-rank mono">{{ t.rank }}.º</span>
              }
            </li>
          } @empty {
            <li class="none" role="presentation">Ningún equipo coincide con «{{ query() }}».</li>
          }
        </ul>
      </div>
    }
  `,
  styles: `
    :host { position: relative; display: grid; gap: 4px; min-width: 0; }
    .field-label { display: inline-flex; align-items: center; gap: 6px; font-size: var(--text-xs); font-weight: 700; }
    .swatch { width: 10px; height: 10px; border-radius: 2px; }
    .swatch--a { background: var(--color-team-a); }
    .swatch--b { background: var(--color-team-b); }

    .trigger {
      display: flex; align-items: center; gap: var(--space-3); width: 100%; min-width: 0;
      min-height: 56px; padding: var(--space-2) var(--space-3);
      border: 1px solid var(--color-border-strong); border-left-width: 4px; border-radius: var(--radius-md);
      background: var(--color-surface-raised); color: var(--color-text); text-align: left;
      cursor: pointer;
      transition: border-color var(--duration) var(--ease), background-color var(--duration) var(--ease);
    }
    .trigger--a { border-left-color: var(--color-team-a); }
    .trigger--b { border-left-color: var(--color-team-b); }
    .trigger:hover:not(:disabled) { background: var(--color-surface-muted); }
    .trigger:disabled { cursor: not-allowed; opacity: 0.6; }
    .trigger.is-empty .t-name { color: var(--color-text-muted); font-weight: 500; }
    .crest-box { flex: none; display: grid; place-items: center; width: 32px; height: 32px; }
    .crest { width: 28px; height: 28px; object-fit: contain; }
    .crest--sm { flex: none; width: 24px; height: 24px; }
    .crest-ph { width: 24px; height: 24px; color: var(--color-text-muted); }
    .t-text { display: grid; min-width: 0; flex: 1; line-height: 1.25; }
    .t-name { font-weight: 700; font-size: var(--text-md); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .t-sub { font-size: var(--text-xs); color: var(--color-text-muted); }
    .chev {
      flex: none; width: 8px; height: 8px; margin: 0 4px 4px;
      border-right: 2px solid var(--color-text); border-bottom: 2px solid var(--color-text); transform: rotate(45deg);
    }

    .trigger--skeleton { cursor: default; }
    .bone { display: block; border-radius: var(--radius-pill); background: var(--color-track); animation: pulse 1.4s ease-in-out infinite; }
    .bone--crest { width: 28px; height: 28px; border-radius: 50%; }
    .bone--name { width: 9em; height: 0.9em; }
    @keyframes pulse { 50% { opacity: 0.45; } }

    .pop {
      position: absolute; z-index: 40; top: 100%; left: 0; right: 0; margin-top: 4px;
      display: grid; gap: var(--space-1); padding: var(--space-2);
      border: 1px solid var(--color-line); border-radius: var(--radius-md);
      background: var(--color-surface-raised); box-shadow: 0 12px 32px var(--shadow-color);
    }
    .search { position: relative; }
    .search svg { position: absolute; left: 12px; top: 50%; width: 18px; height: 18px; transform: translateY(-50%); color: var(--color-text-muted); pointer-events: none; }
    input {
      width: 100%; min-height: var(--touch-min); padding: 0 var(--space-3) 0 40px;
      border: 1px solid var(--color-border-strong); border-radius: var(--radius-sm);
      background: var(--color-surface); color: var(--color-text); font: inherit; font-size: var(--text-md);
    }
    input:focus-visible { outline: 3px solid var(--color-focus); outline-offset: 0; }
    .list { max-height: 300px; overflow-y: auto; overscroll-behavior: contain; margin: 0; padding: 0; list-style: none; }
    .opt {
      display: flex; align-items: center; gap: var(--space-3); min-height: var(--touch-min);
      padding: var(--space-1) var(--space-3); border-radius: var(--radius-sm); cursor: pointer;
    }
    .opt.is-active { background: var(--color-surface-muted); box-shadow: inset 0 0 0 1px var(--color-border-strong); }
    .opt.is-selected { box-shadow: inset 3px 0 0 var(--color-accent); }
    .opt.is-selected .o-name { font-weight: 700; }
    .opt.is-disabled { cursor: not-allowed; }
    .opt.is-disabled .o-name, .opt.is-disabled .crest { opacity: 0.5; }
    .o-name { flex: 1; min-width: 0; font-size: var(--text-sm); }
    .o-rank { font-size: var(--text-xs); color: var(--color-text-muted); }
    .o-tag { font-size: var(--text-xs); color: var(--color-text-muted); border: 1px dashed var(--color-border-strong); border-radius: var(--radius-xs); padding: 0 6px; white-space: nowrap; }
    .none { padding: var(--space-3); font-size: var(--text-sm); color: var(--color-text-muted); }
    @media (prefers-reduced-motion: reduce) { .bone { animation: none; } }
  `,
})
export class TeamPickerComponent {
  readonly side = input.required<Side>();
  readonly label = input.required<string>();
  readonly otherLabel = input.required<string>();
  readonly teams = input.required<readonly TeamOption[]>();
  /** apiFootballId elegido; null = ninguno. */
  readonly value = input<number | null>(null);
  readonly otherValue = input<number | null>(null);
  readonly loading = input(false);
  readonly teamChange = output<number>();

  private readonly host = inject(ElementRef<HTMLElement>);
  private readonly trigger = viewChild<ElementRef<HTMLButtonElement>>('trigger');
  private readonly searchBox = viewChild<ElementRef<HTMLInputElement>>('search');

  protected readonly open = signal(false);
  protected readonly query = signal('');
  protected readonly active = signal(0);

  protected readonly baseId = computed(() => `team-picker-${this.side()}`);
  protected readonly selected = computed(() => this.teams().find((t) => t.apiFootballId === this.value()) ?? null);

  protected readonly filtered = computed(() => {
    const q = fold(this.query().trim());
    const list = this.teams();
    return q ? list.filter((t) => fold(t.name).includes(q)) : list;
  });

  protected optionId(t: TeamOption): string {
    return `${this.baseId()}-opt-${t.apiFootballId}`;
  }

  protected toggle(): void {
    if (this.open()) {
      this.close(false);
      return;
    }
    this.query.set('');
    const idx = this.teams().findIndex((t) => t.apiFootballId === this.value());
    if (idx >= 0) this.active.set(idx);
    else this.move(-1, 1);
    this.open.set(true);
    // El campo de búsqueda existe después del siguiente render.
    setTimeout(() => {
      this.searchBox()?.nativeElement.focus();
      this.scrollActive();
    });
  }

  protected onInput(e: Event): void {
    this.query.set((e.target as HTMLInputElement).value);
    this.move(-1, 1);
  }

  protected choose(t: TeamOption): void {
    if (this.isDisabled(t)) return;
    this.close(true);
    if (t.apiFootballId !== this.value()) this.teamChange.emit(t.apiFootballId);
  }

  protected onKeydown(e: KeyboardEvent): void {
    const n = this.filtered().length;
    switch (e.key) {
      case 'ArrowDown':
        this.move(this.active(), 1);
        break;
      case 'ArrowUp':
        this.move(this.active(), -1);
        break;
      case 'Home':
        if (!e.shiftKey && n && !this.query()) this.move(-1, 1);
        else return;
        break;
      case 'End':
        if (!e.shiftKey && n && !this.query()) this.move(n, -1);
        else return;
        break;
      case 'Enter': {
        const t = this.filtered()[this.active()];
        if (t) this.choose(t);
        break;
      }
      case 'Escape':
        this.close(true);
        break;
      case 'Tab':
        this.close(false);
        return;
      default:
        return;
    }
    e.preventDefault();
    this.scrollActive();
  }

  private isDisabled(t: TeamOption): boolean {
    return t.apiFootballId === this.otherValue();
  }

  /** Mueve la opción activa en `step` (1 o −1) desde `from`, saltando la deshabilitada. */
  private move(from: number, step: 1 | -1): void {
    const list = this.filtered();
    const n = list.length;
    for (let k = 1; k <= n; k++) {
      const i = (((from + step * k) % n) + n) % n;
      if (!this.isDisabled(list[i])) {
        this.active.set(i);
        return;
      }
    }
  }

  protected onDocPointer(e: PointerEvent): void {
    if (this.open() && !(this.host.nativeElement as HTMLElement).contains(e.target as Node)) this.close(false);
  }

  private close(focusTrigger: boolean): void {
    this.open.set(false);
    if (focusTrigger) setTimeout(() => this.trigger()?.nativeElement.focus());
  }

  private scrollActive(): void {
    setTimeout(() => {
      const t = this.filtered()[this.active()];
      if (!t) return;
      document.getElementById(this.optionId(t))?.scrollIntoView({ block: 'nearest' });
    });
  }
}
