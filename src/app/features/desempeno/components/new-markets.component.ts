import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  computed,
  ElementRef,
  inject,
  Injector,
  input,
  signal,
  viewChild,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { HistDiff, HistNewMarket, JournalMarketsSummary } from '../../../core/models';
import { CalibrationChartComponent } from '../../bitacora/markets/calibration-chart.component';
import { fmt3, fromHistBins, liveMarketAccuracy, matchesText, NEW_MARKET_LINKS, pct, signed3 } from '../performance-view';

interface Col {
  id: number;
  name: string;
}

/**
 * Mercados nuevos (córners, tiros a puerta, tarjetas, primer tiempo): cuadrícula de
 * mercado por liga con el estado como texto ("Aprobado" / "No aprobado"). Al elegir una
 * celda se ven sus métricas de la prueba 2025 contra la referencia histórica, su
 * calibración y su acierto en la bitácora real (de /api/journal/markets/summary).
 * En celular la tabla pasa a tarjetas: una por mercado, con un botón por liga.
 */
@Component({
  selector: 'app-new-markets',
  imports: [RouterLink, CalibrationChartComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <table class="grid-table">
      <caption class="visually-hidden">Estado de cada mercado nuevo por liga en la prueba {{ season() }}. Elige una celda para ver sus métricas.</caption>
      <thead>
        <tr>
          <th scope="col">Mercado</th>
          @for (c of cols(); track c.id) { <th scope="col">{{ c.name }}</th> }
        </tr>
      </thead>
      <tbody>
        @for (m of markets(); track m.id) {
          <tr>
            <th scope="row">{{ m.nombre }}</th>
            @for (c of cols(); track c.id) {
              @let cell = m.ligas[c.id];
              <td [attr.data-label]="c.name">
                @if (cell) {
                  <button
                    type="button"
                    class="cell"
                    [class.is-ok]="cell.aprobado"
                    [class.is-selected]="selected()?.key === m.id + '|' + c.id"
                    [attr.aria-pressed]="selected()?.key === m.id + '|' + c.id"
                    [attr.aria-label]="m.nombre + ', ' + c.name + ': ' + (cell.aprobado ? 'Aprobado' : 'No aprobado')"
                    (click)="choose(m.id, c.id)"
                  >
                    {{ cell.aprobado ? 'Aprobado' : 'No aprobado' }}
                  </button>
                } @else {
                  <span class="cell cell--none">Sin evaluar</span>
                }
              </td>
            }
          </tr>
        }
      </tbody>
    </table>

    @if (selected(); as s) {
      <section #detail class="detail" aria-live="polite" [attr.aria-label]="'Detalle: ' + s.title">
        <div class="detail-head">
          <h3 class="detail-title">{{ s.title }}</h3>
          <span class="status" [class.is-ok]="s.cell.aprobado">{{ s.cell.aprobado ? 'Aprobado' : 'No aprobado' }}</span>
        </div>
        <p class="note">
          Prueba {{ season() }} · {{ matches(s.cell.partidos) }}. Se compara contra la referencia histórica (la frecuencia de la
          liga en partidos anteriores), no contra casas de apuestas. Se aprueba solo si el modelo la supera con claridad.
        </p>

        <div class="detail-grid">
          <dl class="metrics">
            <div class="metric">
              <dt>Log loss</dt>
              <dd>
                <span class="pair"><span class="tag tag--model">Modelo</span> <span class="mono">{{ f3(s.cell.log_loss?.modelo) }}</span></span>
                <span class="pair"><span class="tag">Referencia</span> <span class="mono">{{ f3(s.cell.log_loss?.referencia) }}</span></span>
                <span class="diff">Diferencia: <span class="mono">{{ ci(s.cell.log_loss?.diferencia) }}</span></span>
              </dd>
            </div>
            <div class="metric">
              <dt>Brier</dt>
              <dd>
                <span class="pair"><span class="tag tag--model">Modelo</span> <span class="mono">{{ f3(s.cell.brier?.modelo) }}</span></span>
                <span class="pair"><span class="tag">Referencia</span> <span class="mono">{{ f3(s.cell.brier?.referencia) }}</span></span>
                <span class="diff">Diferencia: <span class="mono">{{ ci(s.cell.brier?.diferencia) }}</span></span>
              </dd>
            </div>
            @if (s.cell.distribucion; as dist) {
              <div class="metric">
                <dt>Distribución completa (log loss)</dt>
                <dd>
                  <span class="pair"><span class="tag tag--model">Modelo</span> <span class="mono">{{ f3(dist.log_loss_modelo) }}</span></span>
                  <span class="pair"><span class="tag">Referencia</span> <span class="mono">{{ f3(dist.log_loss_referencia) }}</span></span>
                  <span class="diff">Diferencia: <span class="mono">{{ ci(dist.diferencia) }}</span></span>
                </dd>
              </div>
            }
            <p class="note">Más bajo es mejor. Diferencia = modelo − referencia (negativo favorece al modelo), con su intervalo del 95 %.</p>

            @if (s.cell.motivos?.length) {
              <div class="reasons">
                <p class="sub-title">{{ s.cell.aprobado ? 'Observaciones' : 'Por qué no se aprobó' }}</p>
                <ul>
                  @for (r of s.cell.motivos; track r) { <li>{{ r }}</li> }
                </ul>
              </div>
            }

            <div class="live">
              <p class="sub-title">En la bitácora real</p>
              @if (summaryError()) {
                <p class="note">No se pudo cargar el acierto de la bitácora de mercados.</p>
              } @else if (!summary()) {
                <p class="note"><span class="spinner" aria-hidden="true"></span> Cargando acierto de la bitácora…</p>
              } @else {
                @let lv = s.live!;
                @if (lv.predictions) {
                  <p>
                    Acierta <strong class="mono">{{ p(lv.accuracy) }}</strong> en {{ lv.predictions }}
                    {{ lv.predictions === 1 ? 'predicción calificada' : 'predicciones calificadas' }}.
                    @if (lv.low) { <span class="low-tag">Pocos datos</span> }
                  </p>
                } @else {
                  <p class="note">Todavía no hay predicciones calificadas de este mercado en esta liga.</p>
                }
                @if (s.linkNote) { <p class="note">{{ s.linkNote }}</p> }
              }
              <a class="detail-link" routerLink="/bitacora" [queryParams]="s.link">
                Ver en Bitácora › Mercados
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m9 6 6 6-6 6" /></svg>
              </a>
            </div>
          </dl>

          <div class="calib">
            <p class="sub-title">Calibración en la prueba {{ season() }}</p>
            <app-calibration-chart
              [bins]="s.calModel"
              [compare]="s.calRef"
              seriesLabel="Modelo"
              compareLabel="Referencia"
              [label]="s.title"
            />
          </div>
        </div>
      </section>
    }
  `,
  styles: `
    :host { display: grid; gap: var(--space-4); min-width: 0; }
    .grid-table { width: 100%; border-collapse: collapse; font-size: var(--text-sm); }
    .grid-table th, .grid-table td { padding: var(--space-1); text-align: left; border-bottom: 1px solid var(--color-border); }
    .grid-table thead th { font-size: var(--text-xs); font-weight: 700; color: var(--color-text-muted); vertical-align: bottom; }
    .grid-table tbody th { font-weight: 600; padding-right: var(--space-3); }
    .cell {
      display: inline-flex; align-items: center; justify-content: center; width: 100%;
      min-height: var(--touch-min); padding: 0 var(--space-2);
      border: 1px dashed var(--color-border-strong); border-radius: var(--radius-sm);
      background: transparent; color: var(--color-text-muted);
      font-size: var(--text-xs); font-weight: 600; white-space: nowrap; cursor: pointer;
      transition: background-color var(--duration) var(--ease), border-color var(--duration) var(--ease);
    }
    button.cell:hover { border-color: var(--color-line); color: var(--color-text); }
    .cell.is-ok { border: 1px solid var(--seg-home); background: color-mix(in srgb, var(--seg-home) 16%, transparent); color: var(--color-text); }
    .cell.is-selected { outline: 2px solid var(--color-accent); outline-offset: 1px; }
    .cell--none { cursor: default; border-style: dotted; }

    .detail {
      scroll-margin-top: var(--space-4);
      display: grid; gap: var(--space-3); padding: var(--space-4);
      border: 1px solid var(--color-border-strong); border-radius: var(--radius-md); background: var(--color-surface-raised);
    }
    .detail-head { display: flex; flex-wrap: wrap; align-items: center; gap: var(--space-2) var(--space-3); }
    .detail-title { font-size: var(--text-md); font-weight: 700; }
    .status {
      padding: 2px 8px; border-radius: var(--radius-xs); border: 1px dashed var(--color-border-strong);
      font-size: var(--text-xs); font-weight: 700; color: var(--color-text-muted);
    }
    .status.is-ok { border: 1px solid var(--seg-home); color: var(--color-text); background: color-mix(in srgb, var(--seg-home) 16%, transparent); }
    .detail-grid { display: grid; gap: var(--space-4); grid-template-columns: minmax(0, 1fr); }
    @media (min-width: 900px) { .detail-grid { grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); } }
    .metrics { display: grid; gap: var(--space-3); align-content: start; margin: 0; }
    .metric dt { font-size: var(--text-xs); font-weight: 700; color: var(--color-text-muted); }
    .metric dd { display: flex; flex-wrap: wrap; gap: 2px var(--space-4); margin: 0; font-size: var(--text-sm); }
    .pair { display: inline-flex; align-items: center; gap: 6px; }
    .tag { padding: 0 6px; border-radius: var(--radius-xs); background: var(--mkt-home); color: var(--mkt-text); font-size: var(--text-xs); font-weight: 700; }
    .tag--model { background: var(--seg-home); color: var(--seg-text); }
    .diff { flex-basis: 100%; color: var(--color-text-muted); font-size: var(--text-xs); }
    .sub-title { font-size: var(--text-sm); font-weight: 700; }
    .note { font-size: var(--text-xs); color: var(--color-text-muted); max-width: 75ch; display: flex; align-items: center; gap: var(--space-2); flex-wrap: wrap; }
    .reasons ul { margin: var(--space-1) 0 0; padding-left: 1.2em; font-size: var(--text-sm); color: var(--color-text-muted); display: grid; gap: 2px; }
    .live { display: grid; gap: var(--space-1); padding-top: var(--space-3); border-top: 1px solid var(--color-border); font-size: var(--text-sm); }
    .low-tag {
      display: inline-block; margin-left: var(--space-1); padding: 0 6px;
      border: 1px dashed var(--color-border-strong); border-radius: var(--radius-xs);
      font-size: var(--text-xs); font-weight: 500; white-space: nowrap;
    }
    .detail-link {
      display: inline-flex; align-items: center; gap: var(--space-1); min-height: var(--touch-min); justify-self: start;
      font-size: var(--text-sm); font-weight: 600;
      text-decoration: underline; text-decoration-color: var(--color-border-strong); text-underline-offset: 4px;
    }
    .detail-link:hover { text-decoration-color: var(--color-line); }
    .detail-link svg { width: 18px; height: 18px; }
    .calib { display: grid; gap: var(--space-2); align-content: start; min-width: 0; }

    /* Celular: cada mercado es una tarjeta con un botón por liga (con su nombre). */
    @media (max-width: 767.98px) {
      .grid-table thead { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); }
      .grid-table, .grid-table tbody { display: block; }
      .grid-table tr {
        display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: var(--space-2);
        padding: var(--space-3) 0; border-bottom: 1px solid var(--color-border);
      }
      .grid-table th, .grid-table td { display: block; padding: 0; border: 0; }
      .grid-table tbody th { grid-column: 1 / -1; font-size: var(--text-md); }
      .grid-table td { display: grid; gap: 2px; }
      .grid-table td::before { content: attr(data-label); font-size: var(--text-xs); color: var(--color-text-muted); }
    }
  `,
})
export class NewMarketsComponent {
  readonly markets = input.required<readonly HistNewMarket[]>();
  /** Ligas en el orden de la página (columnas). */
  readonly cols = input.required<readonly Col[]>();
  readonly season = input<number | string>(2025);
  readonly summary = input<JournalMarketsSummary | null>(null);
  readonly summaryError = input(false);

  private readonly chosen = signal<string | null>(null);
  private readonly injector = inject(Injector);
  private readonly detail = viewChild<ElementRef<HTMLElement>>('detail');

  protected readonly f3 = fmt3;
  protected readonly p = pct;
  protected readonly matches = matchesText;

  protected ci(d: HistDiff | undefined): string {
    if (!d || d.media == null) return '—';
    if (d.desde == null || d.hasta == null) return `${signed3(d.media)} (sin intervalo)`;
    return `${signed3(d.media)} (de ${signed3(d.desde)} a ${signed3(d.hasta)})`;
  }

  protected choose(marketId: string, leagueId: number): void {
    this.chosen.set(`${marketId}|${leagueId}`);
    // Lleva el detalle a la vista (en celular queda debajo de toda la cuadrícula).
    afterNextRender(
      () => {
        const el = this.detail()?.nativeElement;
        if (!el) return;
        // Solo si el inicio del detalle no se alcanza a ver (en escritorio suele estar justo debajo).
        const top = el.getBoundingClientRect().top;
        if (top >= 0 && top < window.innerHeight * 0.6) return;
        const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        el.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
      },
      { injector: this.injector },
    );
  }

  /** Celda elegida; si no hay (o ya no existe con el filtro), la primera aprobada. */
  protected readonly selected = computed(() => {
    const cells = this.markets().flatMap((m) =>
      this.cols()
        .filter((c) => m.ligas[c.id])
        .map((c) => ({ m, c, cell: m.ligas[c.id], key: `${m.id}|${c.id}` })),
    );
    if (!cells.length) return null;
    const key = this.chosen();
    const pick = cells.find((x) => x.key === key) ?? cells.find((x) => x.cell.aprobado) ?? cells[0];
    const sum = this.summary();
    const link = NEW_MARKET_LINKS[pick.m.id];
    return {
      key: pick.key,
      cell: pick.cell,
      title: `${pick.m.nombre} · ${pick.c.name}`,
      calModel: fromHistBins(pick.cell.calibracion?.modelo),
      calRef: fromHistBins(pick.cell.calibracion?.referencia),
      live: sum ? liveMarketAccuracy(sum.items, pick.m.id, pick.c.id, sum.minCases) : null,
      linkNote: link?.note ?? null,
      link: { vista: 'mercados', liga: pick.c.id, mercado: link?.family ?? null },
    };
  });
}
