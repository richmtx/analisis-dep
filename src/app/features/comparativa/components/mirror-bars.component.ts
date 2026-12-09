import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { MirrorRow, MirrorSide } from '../compare-view';

/**
 * Filas en espejo: valor de A y su barra hacia la izquierda, el nombre de la medida al
 * centro, y la barra de B hacia la derecha con su valor. A es naranja y B claro en toda la
 * página. El lado mejor lleva la etiqueta "Mejor" y su barra llena; el otro, atenuada
 * (no depende solo del color). La línea vertical en cada barra es el promedio de la liga.
 * En celular el nombre va arriba y los dos lados abajo, cada uno con la mitad del ancho.
 * Cada fila tiene una frase completa para lectores de pantalla.
 */
@Component({
  selector: 'app-mirror-bars',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ul class="rows" role="list">
      @for (r of rows(); track r.key) {
        <li class="row" [class.has-better]="r.better === 'teamA' || r.better === 'teamB'">
          <span class="visually-hidden">{{ sentence(r) }}</span>
          <div class="label" aria-hidden="true">
            <span class="name">{{ r.label }}</span>
            @if (r.sub) { <span class="sub">{{ r.sub }}</span> }
          </div>
          @for (s of [{ side: r.a, key: 'a', win: r.better === 'teamA', lose: r.better === 'teamB' }, { side: r.b, key: 'b', win: r.better === 'teamB', lose: r.better === 'teamA' }]; track s.key) {
            <div [class]="'side side--' + s.key" [class.is-win]="s.win" [class.is-lose]="s.lose" [class.is-missing]="s.side.missing" aria-hidden="true">
              <span class="value mono">{{ s.side.text }}</span>
              <span class="track">
                <span class="fill" [style.width.%]="s.side.frac * 100"></span>
                @if (r.avgFrac != null) {
                  <span class="avg" [style.--pos]="r.avgFrac * 100 + '%'"></span>
                }
              </span>
              @if (s.side.note || s.win || r.better === 'equal') {
                <span class="meta">
                  @if (s.win) { <span class="best">Mejor</span> }
                  @if (r.better === 'equal') { <span class="tie">Igual</span> }
                  @if (s.side.note) { <span class="note">{{ s.side.note }}</span> }
                </span>
              }
            </div>
          }
        </li>
      }
    </ul>
  `,
  styles: `
    :host { display: block; min-width: 0; }
    .rows { display: grid; margin: 0; padding: 0; list-style: none; }
    .row {
      display: grid; align-items: center; min-width: 0;
      grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
      grid-template-areas: 'label label' 'a b';
      gap: var(--space-1) var(--space-4);
      padding: var(--space-3) 0;
      border-bottom: 1px solid var(--color-border);
    }
    .row:last-child { border-bottom: 0; }
    .label { grid-area: label; display: grid; justify-items: center; text-align: center; min-width: 0; }
    .name { font-size: var(--text-sm); font-weight: 700; line-height: 1.3; }
    .sub { font-size: var(--text-xs); color: var(--color-text-muted); line-height: 1.35; }

    .side {
      display: grid; align-items: center; gap: 2px var(--space-2); min-width: 0;
      grid-template-columns: auto minmax(0, 1fr);
      grid-template-areas: 'value track' 'meta meta';
    }
    .side--a { grid-area: a; }
    .side--b { grid-area: b; grid-template-columns: minmax(0, 1fr) auto; grid-template-areas: 'track value' 'meta meta'; }
    .value {
      grid-area: value; min-width: 3.2em;
      font-size: var(--text-md); font-weight: 600; white-space: nowrap;
    }
    .side--b .value { text-align: right; }
    .is-win .value { font-weight: 800; }
    .is-missing .value { font-size: var(--text-xs); font-weight: 500; color: var(--color-text-muted); font-family: var(--font-ui); }

    .track {
      grid-area: track; position: relative; display: flex; height: 12px; min-width: 0;
      border-radius: var(--radius-pill); background: var(--color-track);
    }
    /* A crece hacia la izquierda (desde el centro) y B hacia la derecha. */
    .side--a .track { justify-content: flex-end; }
    .fill { display: block; height: 100%; border-radius: var(--radius-pill); transition: width var(--duration) var(--ease); }
    .side--a .fill { background: var(--color-team-a); }
    .side--b .fill { background: var(--color-team-b); }
    .is-lose .fill { opacity: 0.5; }
    /* Promedio de la liga: raya vertical clara que sobresale de la barra. */
    .avg {
      position: absolute; top: -4px; bottom: -4px; width: 2px; border-radius: 1px;
      background: var(--color-text); box-shadow: 0 0 0 1px var(--color-surface);
    }
    .side--a .avg { right: var(--pos); transform: translateX(50%); }
    .side--b .avg { left: var(--pos); transform: translateX(-50%); }

    .meta {
      grid-area: meta; display: flex; flex-wrap: wrap; align-items: center; gap: 2px var(--space-2);
      font-size: var(--text-xs); line-height: 1.35; color: var(--color-text-muted);
    }
    .side--b .meta { justify-content: flex-end; text-align: right; }
    .best, .tie {
      padding: 0 6px; border-radius: var(--radius-xs); font-weight: 700; color: var(--color-on-team); white-space: nowrap;
    }
    .side--a .best { background: var(--color-team-a); }
    .side--b .best { background: var(--color-team-b); }
    .tie { background: transparent; color: var(--color-text); border: 1px dashed var(--color-border-strong); }

    /* Escritorio: una sola línea, nombre al centro. */
    @media (min-width: 720px) {
      .row {
        grid-template-columns: minmax(0, 1fr) minmax(11em, 15em) minmax(0, 1fr);
        grid-template-areas: 'a label b';
        gap: var(--space-2) var(--space-4);
      }
    }
    @media (prefers-reduced-motion: reduce) { .fill { transition: none; } }
  `,
})
export class MirrorBarsComponent {
  readonly rows = input.required<readonly MirrorRow[]>();
  readonly nameA = input.required<string>();
  readonly nameB = input.required<string>();

  protected sentence(r: MirrorRow): string {
    const part = (name: string, s: MirrorSide) => `${name}: ${s.missing ? 'sin dato' : s.text}${s.note ? ` (${s.note})` : ''}`;
    const best =
      r.better === 'teamA' ? ` Mejor: ${this.nameA()}.`
      : r.better === 'teamB' ? ` Mejor: ${this.nameB()}.`
      : r.better === 'equal' ? ' Iguales.'
      : '';
    return `${r.label}${r.sub ? ` (${r.sub})` : ''}. ${part(this.nameA(), r.a)}; ${part(this.nameB(), r.b)}.${best}`;
  }
}
