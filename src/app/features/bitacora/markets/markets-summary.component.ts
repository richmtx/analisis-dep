import { ChangeDetectionStrategy, Component, computed, input, signal } from '@angular/core';
import { JournalMarketsSummary, MarketSummaryItem } from '../../../core/models';
import { marketGenericName, pct } from '../../../core/utils/markets';
import { CalibrationChartComponent } from './calibration-chart.component';

/** Filas visibles antes de "Ver todas". */
const FIRST_ROWS = 12;

interface RowView {
  key: string;
  item: MarketSummaryItem;
  league: string;
  market: string;
  line: string;
  cases: number;
  accuracy: string;
  logLoss: string;
  brier: string;
  low: boolean;
  /** "Liga MX · Goles totales · 2.5", para el selector de la gráfica. */
  title: string;
}

/**
 * Resumen de la bitácora de mercados: por liga, mercado y línea, casos calificados,
 * acierto del lado más probable, log loss y Brier, y los partidos que esperan
 * calificación. Debajo, la gráfica de calibración del mercado elegido.
 * Con menos de 30 casos la fila y la gráfica se atenúan con el aviso de pocos datos.
 */
@Component({
  selector: 'app-markets-summary',
  imports: [CalibrationChartComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './markets-summary.component.html',
  styleUrl: './markets-summary.component.css',
})
export class MarketsSummaryComponent {
  readonly summary = input.required<JournalMarketsSummary>();
  /** "Premier League · 2026/27 · Córners por equipo". */
  readonly scope = input('');

  protected readonly showAll = signal(false);
  /** Fila elegida para la gráfica; null = la de más casos. */
  private readonly chosen = signal<string | null>(null);

  protected readonly defs = computed(() => this.summary().definitions ?? {});
  protected readonly minCases = computed(() => this.summary().minCases);

  protected readonly rows = computed<RowView[]>(() =>
    this.summary().items.map((i) => {
      const market = marketGenericName(i.market);
      const line = i.line || '—';
      return {
        key: `${i.league.id}|${i.market}|${i.line}`,
        item: i,
        league: i.league.name,
        market,
        line,
        cases: i.predictions,
        accuracy: pct(i.favoriteAccuracy),
        logLoss: i.logLoss == null ? '—' : i.logLoss.toFixed(3),
        brier: i.brier == null ? '—' : i.brier.toFixed(3),
        low: i.lowSample,
        title: `${i.league.name} · ${market}${i.line ? ` · línea ${i.line}` : ''}`,
      };
    }),
  );

  protected readonly visibleRows = computed(() => (this.showAll() ? this.rows() : this.rows().slice(0, FIRST_ROWS)));
  protected readonly hiddenCount = computed(() => Math.max(0, this.rows().length - FIRST_ROWS));

  protected readonly awaiting = computed(() => this.summary().items.reduce((a, i) => a + i.awaitingGrading, 0));
  protected readonly hasMatchResult = computed(() => this.summary().items.some((i) => i.market === 'match_result'));

  protected readonly selected = computed<RowView | null>(() => {
    const rows = this.rows();
    if (!rows.length) return null;
    const key = this.chosen();
    return rows.find((r) => r.key === key) ?? [...rows].sort((a, b) => b.cases - a.cases)[0];
  });

  protected choose(select: HTMLSelectElement): void {
    this.chosen.set(select.value);
  }
}
