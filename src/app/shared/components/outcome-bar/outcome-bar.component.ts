import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { OutcomeKey } from '../../../core/models';

/** Probabilidades de los tres resultados, de 0 a 1. */
export interface OutcomeTriple {
  home: number;
  draw: number;
  away: number;
}

const ORDER: OutcomeKey[] = ['home', 'draw', 'away'];

/**
 * Barra única de tres segmentos proporcionales: local a la izquierda, empate al centro y
 * visitante a la derecha, con el porcentaje dentro de cada segmento. Los segmentos se
 * distinguen por tono (naranjas en el modelo, grises en el mercado) y, sobre todo, por su
 * posición y su texto.
 * El resultado del partido (si lo hay) lleva un borde grueso y texto en negritas.
 * Si el contenedor es muy angosto, la barra se cambia por el texto "40 · 30 · 30".
 */
@Component({
  selector: 'app-outcome-bar',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '[class.size-sm]': 'size() === "sm"', '[class.tone-market]': 'tone() === "market"' },
  template: `
    @if (names()) {
      <div class="names" aria-hidden="true">
        <span class="name name--home" [class.is-fav]="favorite() === 'home'" [attr.title]="homeName()">{{ homeName() }}</span>
        <span class="name name--draw" [class.is-fav]="favorite() === 'draw'">Empate</span>
        <span class="name name--away" [class.is-fav]="favorite() === 'away'" [attr.title]="awayName()">{{ awayName() }}</span>
      </div>
    }
    <div class="bar" aria-hidden="true">
      @for (s of segments(); track s.key) {
        <span class="seg mono" [class]="'seg mono seg--' + s.key" [class.is-result]="s.result" [class.is-fav]="s.favorite" [style.flex-grow]="s.grow">{{ s.pct }}&nbsp;%</span>
      }
    </div>
    <span class="fallback mono" aria-hidden="true">
      @for (s of segments(); track s.key; let last = $last) {
        <span [class.is-result]="s.result">{{ s.pct }}</span>@if (!last) {<span class="sep">{{ ' · ' }}</span>}
      }
    </span>
    <span class="visually-hidden">{{ srText() }}</span>
  `,
  styles: `
    :host { display: grid; gap: 6px; min-width: 0; container-type: inline-size; }

    .names {
      display: grid; grid-template-columns: minmax(0, 1fr) auto minmax(0, 1fr);
      gap: var(--space-2); align-items: baseline;
      font-size: var(--text-xs); font-weight: 600; line-height: 1.3;
    }
    .name { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .name--draw { color: var(--color-text-muted); font-weight: 500; }
    .name--away { text-align: right; }
    /* Opción más probable (si se indica): nombre en negritas y con el color del texto. */
    .name.is-fav { font-weight: 800; color: var(--color-text); }
    .seg.is-fav { font-weight: 800; }

    .bar {
      display: flex; gap: 2px;
      height: var(--bar-lg);
      padding: 0;
      border-radius: var(--radius-xs);
      background: var(--seg-gap);
    }
    .seg {
      position: relative;
      display: flex; align-items: center; justify-content: center;
      flex: 1 1 0; min-width: max-content;
      padding: 0 5px;
      font-size: var(--text-sm); font-weight: 500; line-height: 1;
      white-space: nowrap;
      transition: flex-grow var(--duration) var(--ease);
    }
    /* Modelo: naranja intenso, medio y claro. Texto oscuro en los tres (≥7.8:1). */
    .seg--home { background: var(--seg-home); color: var(--seg-text); border-radius: 4px 0 0 4px; }
    .seg--draw { background: var(--seg-draw); color: var(--seg-text); }
    .seg--away { background: var(--seg-away); color: var(--seg-text); border-radius: 0 4px 4px 0; }
    /* Mercado: grises derivados del principal, también con texto oscuro (≥5.3:1). */
    :host(.tone-market) .seg--home { background: var(--mkt-home); color: var(--mkt-text); }
    :host(.tone-market) .seg--draw { background: var(--mkt-draw); color: var(--mkt-text); }
    :host(.tone-market) .seg--away { background: var(--mkt-away); color: var(--mkt-text); }

    /* Lo que pasó: borde grueso claro (separado por un aro del color de la tarjeta) y negritas. */
    .seg.is-result {
      z-index: 1;
      font-weight: 800;
      box-shadow: 0 0 0 2px var(--seg-gap), 0 0 0 5px var(--color-result-ring);
    }

    :host(.size-sm) { gap: 4px; }
    :host(.size-sm) .bar { height: var(--bar-sm); }
    :host(.size-sm) .seg { font-size: 0.75rem; padding: 0 4px; }
    :host(.size-sm) .seg.is-result { box-shadow: 0 0 0 1px var(--seg-gap), 0 0 0 3px var(--color-result-ring); }

    .fallback { display: none; font-size: var(--text-sm); white-space: nowrap; }
    .fallback .is-result { font-weight: 800; text-decoration: underline; text-underline-offset: 3px; }
    .sep { white-space: pre; color: var(--color-text-muted); }

    @container (max-width: 150px) {
      .bar, .names { display: none; }
      .fallback { display: block; }
    }

    @media (prefers-reduced-motion: reduce) { .seg { transition: none; } }
  `,
})
export class OutcomeBarComponent {
  readonly probs = input.required<OutcomeTriple>();
  readonly homeName = input.required<string>();
  readonly awayName = input.required<string>();
  /** Muestra arriba el nombre del local, "Empate" y el nombre del visitante. */
  readonly names = input(false);
  readonly size = input<'lg' | 'sm'>('lg');
  /** model: tonos de naranja; market: grises (se distingue por color además de por su etiqueta). */
  readonly tone = input<'model' | 'market'>('model');
  /** Resultado del partido (al minuto 90), o null si no ha terminado. */
  readonly result = input<OutcomeKey | null>(null);
  /** Opción más probable para resaltar (negritas en su segmento y su nombre); null = ninguna. */
  readonly favorite = input<OutcomeKey | null>(null);
  /** Para lectores de pantalla: "Modelo", "Mercado"… */
  readonly label = input('Probabilidad');

  protected readonly segments = computed(() => {
    const p = this.probs();
    return ORDER.map((key) => ({
      key,
      grow: Math.max(0, p[key]),
      pct: Math.round(p[key] * 100),
      result: key === this.result(),
      favorite: key === this.favorite(),
    }));
  });

  protected readonly srText = computed(() => {
    const [h, d, a] = this.segments();
    const base = `${this.label()}: ${this.homeName()} ${h.pct} %, empate ${d.pct} %, ${this.awayName()} ${a.pct} %.`;
    const r = this.result();
    if (!r) return base;
    return `${base} Resultado: ${r === 'draw' ? 'empate' : `ganó ${r === 'home' ? this.homeName() : this.awayName()}`}.`;
  });
}

/** Convierte las probabilidades por resultado en una terna; null si falta algún valor. */
export function toTriple<T extends { outcome: OutcomeKey }>(items: T[], pick: (item: T) => number | null): OutcomeTriple | null {
  const get = (k: OutcomeKey) => {
    const item = items.find((i) => i.outcome === k);
    return item ? pick(item) : null;
  };
  const home = get('home');
  const draw = get('draw');
  const away = get('away');
  return home == null || draw == null || away == null ? null : { home, draw, away };
}
