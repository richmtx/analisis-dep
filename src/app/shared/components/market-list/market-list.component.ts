import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { MarketView, OutcomeKey, PickHistory } from '../../../core/models';
import {
  actualText,
  historyView,
  HistoryView,
  MarketOutcomeTone,
  marketName,
  marketStatus,
  pct,
  sideName,
} from '../../../core/utils/markets';
import { OutcomeBarComponent, OutcomeTriple } from '../outcome-bar/outcome-bar.component';

/** Un mercado de /api/picks (con acierto histórico) o de la bitácora (sin él). */
export type MarketItem = MarketView & { history?: PickHistory };

interface SideChip {
  key: string;
  name: string;
  pct: string;
  favorite: boolean;
}

interface Row {
  key: string;
  /** Barra apilada de tres segmentos para resultados (local, empate, visitante). */
  triple: OutcomeTriple | null;
  result: OutcomeKey | null;
  /** Resultado más probable (para resaltarlo en la barra). */
  favoriteOutcome: OutcomeKey | null;
  sides: SideChip[];
  /** null si la probabilidad más alta empata (redondeada) con otra opción. */
  favorite: SideChip | null;
  history: HistoryView | null;
  actual: string | null;
  status: { text: string; tone: MarketOutcomeTone; detail: string | null } | null;
}

interface Group {
  key: string;
  name: string;
  expected: string | null;
  rows: Row[];
}

const UNIT_LABEL: Record<string, string> = {
  goals_total: 'goles',
  first_half_goals: 'goles',
  corners_total: 'córners',
  corners_home: 'córners',
  corners_away: 'córners',
  shots_on_target_total: 'tiros a puerta',
  shots_on_target_home: 'tiros a puerta',
  shots_on_target_away: 'tiros a puerta',
  cards_total: 'tarjetas',
};

/**
 * Mercados de un partido agrupados por mercado y línea. En cada línea: la probabilidad de
 * cada lado (el más probable en negritas y con borde), el acierto histórico (atenuado con
 * "Pocos datos" si hay menos de 30 casos) y, si el partido ya empezó, el resultado real y
 * si se cumplió, siempre en texto.
 */
@Component({
  selector: 'app-market-list',
  imports: [OutcomeBarComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @for (g of groups(); track g.key) {
      <section class="group" [attr.aria-label]="g.name">
        <h4 class="name">
          {{ g.name }}
          @if (g.expected) {<span class="expected">{{ ' · ' + g.expected }}</span>}
        </h4>
        <ul class="rows" role="list">
          @for (r of g.rows; track r.key) {
            <li class="row" [class.row--result]="!!r.triple">
              <div class="sides">
                @if (r.triple) {
                  <!-- Mismas etiquetas que la barra del 1X2: local, Empate y visitante. -->
                  <app-outcome-bar
                    size="sm"
                    [probs]="r.triple"
                    [homeName]="homeName()"
                    [awayName]="awayName()"
                    [names]="true"
                    [favorite]="r.favoriteOutcome"
                    [result]="r.result"
                    [label]="g.name"
                  />
                } @else {
                  @for (s of r.sides; track s.key) {
                    <span class="chip" [class.is-fav]="s.favorite">
                      <span class="chip-name">{{ s.name }}</span>
                      <span class="mono">{{ s.pct }}</span>
                      @if (s.favorite) {<span class="visually-hidden">{{ ' (más probable)' }}</span>}
                    </span>
                  }
                }
              </div>
              @if (r.triple && r.favorite) {
                <!-- Lado más probable con el mismo estilo que en los demás mercados. -->
                <span class="chip is-fav">
                  <span class="chip-name">{{ 'Más probable: ' + r.favorite.name }}</span>
                  <span class="mono">{{ r.favorite.pct }}</span>
                </span>
              }
              @if (r.history; as h) {
                <p class="history" [class.is-low]="h.lowSample" [attr.title]="h.long">
                  <span class="k">Acierto histórico</span>
                  @if (h.lowSample) {
                    <span>{{ h.pct === '—' ? '' : h.pct + ' · ' }}{{ h.text }}</span>
                  } @else {
                    <span><strong class="mono">{{ h.pct }}</strong>{{ ' (' + h.cases + ')' }}</span>
                  }
                </p>
              }
              @if (r.status; as st) {
                <p class="outcome">
                  @if (r.actual) {<span class="actual">{{ 'Real: ' + r.actual }}</span>}
                  <span class="status" [class]="'status status--' + st.tone" [attr.title]="st.detail">{{ st.text }}</span>
                </p>
              }
            </li>
          }
        </ul>
      </section>
    }
  `,
  styles: `
    :host { display: grid; gap: var(--space-3); container-type: inline-size; min-width: 0; }
    .group { display: grid; gap: var(--space-1); min-width: 0; }
    .name { font-size: var(--text-sm); font-weight: 700; color: var(--color-text); overflow-wrap: anywhere; }
    .expected { font-weight: 500; color: var(--color-text-muted); }
    .rows { display: grid; margin: 0; }
    .row {
      display: grid; gap: var(--space-1) var(--space-3); align-items: center;
      grid-template-columns: minmax(0, 1fr);
      padding: var(--space-2) 0; border-bottom: 1px solid var(--color-border);
    }
    .row:last-child { border-bottom: 0; }
    .sides { display: flex; flex-wrap: wrap; gap: var(--space-1); min-width: 0; }
    /*
     * Resultado (1X2, descanso): la barra va sola en su renglón y debajo el lado más probable,
     * el acierto y el estado. --mk-result-indent (lo pone la página) la alinea con la barra
     * principal del 1X2 para que midan lo mismo; sin él, ocupa todo el ancho.
     */
    .row--result {
      display: flex; flex-wrap: wrap; align-items: center; gap: var(--space-1) var(--space-3);
      padding-left: var(--mk-result-indent, 0);
    }
    .row--result .sides { flex: 1 1 100%; }
    .sides app-outcome-bar { flex: 1 1 100%; min-width: 0; }
    .chip {
      display: inline-flex; align-items: baseline; gap: 6px;
      padding: 2px var(--space-2); border: 1px solid var(--color-border); border-radius: var(--radius-xs);
      font-size: var(--text-sm); color: var(--color-text-muted);
    }
    /* Lado más probable: borde naranja, fondo y negritas (no depende solo del color). */
    .chip.is-fav { border-color: var(--color-line); background: var(--color-surface-raised); color: var(--color-text); font-weight: 700; }
    .chip-name { overflow-wrap: anywhere; }
    .history, .outcome { display: flex; flex-wrap: wrap; gap: 2px var(--space-2); font-size: var(--text-xs); color: var(--color-text); }
    .history .k { color: var(--color-text-muted); }
    .history.is-low { color: var(--color-text-muted); opacity: 0.8; }
    .actual { color: var(--color-text-muted); }
    .status { font-weight: 700; }
    .status--pending { font-weight: 500; color: var(--color-text-muted); }

    @container (min-width: 640px) {
      .row { grid-template-columns: minmax(0, 1fr) 17rem 14rem; }
      .row:not(:has(.outcome)) { grid-template-columns: minmax(0, 1fr) 17rem; }
      .row:not(:has(.history)) { grid-template-columns: minmax(0, 1fr) 14rem; }
      .row:not(:has(.history)):not(:has(.outcome)) { grid-template-columns: minmax(0, 1fr); }
      .history, .outcome { justify-content: flex-end; text-align: right; }
    }
  `,
})
export class MarketListComponent {
  readonly markets = input.required<readonly MarketItem[]>();
  readonly homeName = input.required<string>();
  readonly awayName = input.required<string>();
  /** Muestra el resultado real y el estado (partido ya empezado o bitácora). */
  readonly showOutcome = input(false);

  protected readonly groups = computed<Group[]>(() => {
    const home = this.homeName();
    const away = this.awayName();
    const out: Group[] = [];
    for (const m of this.markets()) {
      let g = out.at(-1);
      if (!g || g.key !== m.market) {
        const unit = UNIT_LABEL[m.market];
        g = {
          key: m.market,
          name: marketName(m.market, home, away),
          expected: m.expected != null && unit ? `esperado ${m.expected.toFixed(1)} ${unit}` : null,
          rows: [],
        };
        out.push(g);
      }
      g.rows.push(toRow(m, home, away, this.showOutcome()));
    }
    return out;
  });
}

function toRow(m: MarketItem, home: string, away: string, showOutcome: boolean): Row {
  // Si la opción más probable empata en el porcentaje mostrado (redondeado) con otra, no se
  // resalta ninguna: "50 %" contra "50 %" no tiene favorita a la vista.
  const shown = m.sides.map((s) => pct(s.probability));
  const favIdx = m.sides.findIndex((s) => s.isFavorite);
  const tied = favIdx >= 0 && shown.some((t, i) => i !== favIdx && t === shown[favIdx]);
  const sides: SideChip[] = m.sides.map((s, i) => ({
    key: s.side,
    name: sideName(s.side, s.label, m.line, home, away),
    pct: shown[i],
    favorite: s.isFavorite && !tied,
  }));
  const p = (k: string) => m.sides.find((s) => s.side === k)?.probability;
  const h = p('home');
  const d = p('draw');
  const a = p('away');
  const isResult = (m.market === 'match_result' || m.market === 'first_half_result') && h != null && d != null && a != null;
  const actual = m.actual;
  const fav = m.favoriteSide;
  return {
    key: `${m.market}|${m.line}`,
    triple: isResult ? { home: h!, draw: d!, away: a! } : null,
    result: isResult && (actual === 'home' || actual === 'draw' || actual === 'away') ? actual : null,
    favoriteOutcome: isResult && !tied && (fav === 'home' || fav === 'draw' || fav === 'away') ? fav : null,
    sides,
    favorite: sides.find((s) => s.favorite) ?? null,
    history: historyView(m.history),
    actual: showOutcome ? actualText(m, home, away) : null,
    status: showOutcome ? marketStatus(m) : null,
  };
}
