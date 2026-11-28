import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { JournalAggregate, JournalSummary } from '../../../../core/models';
import { signed } from '../../../../core/utils/edge';
import { fixed, pct, TIE } from '../../journal-format';

interface MetricRow {
  name: string;
  /** "menor es mejor" / "mayor es mejor". */
  direction: string;
  model: string;
  market: string;
  diff: string;
  /** "Favorece al modelo", "Favorece al mercado" o "Sin diferencia" (siempre en estilo neutro). */
  verdict: string | null;
}

/**
 * Resumen de la bitácora: conteos, modelo contra mercado (log loss, Brier y acierto del
 * favorito), aviso de pocos partidos y una explicación breve de cada métrica.
 */
@Component({
  selector: 'app-journal-summary',
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './journal-summary.component.html',
  styleUrl: './journal-summary.component.css',
})
export class JournalSummaryComponent {
  readonly summary = input.required<JournalSummary>();
  /** "Premier League · 2026/27". */
  readonly scope = input('');
  /** "en esta liga" o "en estas ligas". */
  readonly where = input('en esta liga');

  protected readonly metricRows = computed(() => metricRows(this.summary()));

  /** Partidos sobre los que se compara modelo y mercado, y los del modelo solo si son más. */
  protected readonly comparisonNote = computed(() => {
    const s = this.summary();
    const cmp = s.comparison.matches;
    const all = s.model.matches;
    const base = `Comparación sobre ${cmp} ${cmp === 1 ? 'partido terminado' : 'partidos terminados'} con pronóstico del modelo y del mercado.`;
    if (all > cmp) {
      return `${base} Contando también los que no tienen mercado (${all}), el modelo tiene log loss ${fixed(s.model.logLoss)} y Brier ${fixed(s.model.brier)}.`;
    }
    return base;
  });
}

/** Veredicto neutral de una diferencia modelo − mercado. */
function verdict(diff: number | null, lowerIsBetter: boolean): string | null {
  if (diff == null) return null;
  if (Math.abs(diff) < TIE) return 'Sin diferencia';
  const modelBetter = lowerIsBetter ? diff < 0 : diff > 0;
  return modelBetter ? 'Favorece al modelo' : 'Favorece al mercado';
}

function metricRows(s: JournalSummary): MetricRow[] {
  const hasComparison = s.comparison.matches > 0;
  // Sin partidos con mercado, la columna del modelo usa todos sus terminados.
  const model: JournalAggregate = hasComparison ? s.comparison.model : s.model;
  const market = s.comparison.market;
  const d = s.comparison.difference;
  const favorite = (a: JournalAggregate) =>
    a.favoriteAccuracy == null ? '—' : `${pct(a.favoriteAccuracy)} (${a.favoriteHits}/${a.matches})`;
  return [
    {
      name: 'Log loss',
      direction: 'menor es mejor',
      model: fixed(model.logLoss),
      market: hasComparison ? fixed(market.logLoss) : '—',
      diff: d.logLoss == null ? '—' : signed(d.logLoss, 3),
      verdict: verdict(d.logLoss, true),
    },
    {
      name: 'Brier',
      direction: 'menor es mejor',
      model: fixed(model.brier),
      market: hasComparison ? fixed(market.brier) : '—',
      diff: d.brier == null ? '—' : signed(d.brier, 3),
      verdict: verdict(d.brier, true),
    },
    {
      name: 'Acierto del favorito',
      direction: 'mayor es mejor',
      model: favorite(model),
      market: hasComparison ? favorite(market) : '—',
      diff: d.favoriteAccuracy == null ? '—' : `${signed(d.favoriteAccuracy * 100, 1)} pts`,
      verdict: verdict(d.favoriteAccuracy, false),
    },
  ];
}
