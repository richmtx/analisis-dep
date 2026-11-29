import { NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { DixonColesMarkets } from '../../../core/models';
import { pctText, widthOf } from '../partido-format';

interface Meter {
  label: string;
  value: string;
  width: number;
  /** El mayor del bloque: negritas (no solo el largo de la barra). */
  top: boolean;
}

/**
 * Mercados derivados del mapa de marcadores en bloques compactos: más y menos goles,
 * goles por equipo, doble oportunidad, portería a cero y margen de victoria.
 * Cada valor está escrito; las barras solo ayudan a comparar.
 */
@Component({
  selector: 'app-goal-markets',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="block" aria-labelledby="gm-totals">
      <h4 id="gm-totals" class="title">Más y menos goles</h4>
      <table class="grid-table">
        <caption class="visually-hidden">Probabilidad de más y menos goles en el partido por línea</caption>
        <thead>
          <tr><th scope="col">Línea</th><th scope="col">Más de</th><th scope="col">Menos de</th></tr>
        </thead>
        <tbody>
          @for (t of totals(); track t.line) {
            <tr>
              <th scope="row" class="mono">{{ t.line }}</th>
              <td class="mono" [class.strong]="t.over >= t.under">{{ t.overText }}</td>
              <td class="mono" [class.strong]="t.under > t.over">{{ t.underText }}</td>
            </tr>
          }
        </tbody>
      </table>
      <p class="hint">En negritas, el lado más probable de cada línea.</p>
    </section>

    <section class="block" aria-labelledby="gm-team">
      <h4 id="gm-team" class="title">Goles por equipo</h4>
      <table class="grid-table">
        <caption class="visually-hidden">Probabilidad de que cada equipo anote 0, 1, 2 o 3 o más goles</caption>
        <thead>
          <tr>
            <th scope="col">Equipo</th>
            <th scope="col" class="num">0</th><th scope="col" class="num">1</th><th scope="col" class="num">2</th><th scope="col" class="num">3+</th>
          </tr>
        </thead>
        <tbody>
          @for (t of teamTotals(); track t.name) {
            <tr>
              <th scope="row" class="team">{{ t.name }}</th>
              @for (v of t.values; track $index) { <td class="mono num" [class.strong]="v.top">{{ v.text }}</td> }
            </tr>
          }
        </tbody>
      </table>
    </section>

    <section class="block" aria-labelledby="gm-double">
      <h4 id="gm-double" class="title">Doble oportunidad</h4>
      <ul class="meters" role="list">
        @for (x of doubleChance(); track x.label) { <ng-container *ngTemplateOutlet="meterTpl; context: { $implicit: x }" /> }
      </ul>
    </section>

    <section class="block" aria-labelledby="gm-clean">
      <h4 id="gm-clean" class="title">Portería a cero</h4>
      <ul class="meters" role="list">
        @for (x of cleanSheet(); track x.label) { <ng-container *ngTemplateOutlet="meterTpl; context: { $implicit: x }" /> }
      </ul>
    </section>

    <section class="block block--wide" aria-labelledby="gm-margin">
      <h4 id="gm-margin" class="title">Margen de victoria</h4>
      <ul class="meters" role="list">
        @for (x of margin(); track x.label) { <ng-container *ngTemplateOutlet="meterTpl; context: { $implicit: x }" /> }
      </ul>
    </section>

    <ng-template #meterTpl let-x>
      <li class="meter-row" [class.strong]="x.top">
        <span class="meter-label">{{ x.label }}</span>
        <span class="meter-value mono">{{ x.value }}</span>
        <span class="meter" aria-hidden="true"><span class="meter-fill" [style.width.%]="x.width"></span></span>
      </li>
    </ng-template>
  `,
  styles: `
    :host {
      display: grid; gap: var(--space-4);
      grid-template-columns: repeat(auto-fit, minmax(min(100%, 260px), 1fr));
      align-items: start;
    }
    .block {
      display: grid; gap: var(--space-2); min-width: 0;
      padding: var(--space-4);
      border: 1px solid var(--color-border); border-radius: var(--radius-md);
      background: var(--color-surface-raised);
    }
    .block--wide { grid-column: 1 / -1; }
    .title { font-size: var(--text-sm); font-weight: 700; }
    .hint { font-size: var(--text-xs); color: var(--color-text-muted); }

    .grid-table { width: 100%; border-collapse: collapse; font-size: var(--text-sm); table-layout: fixed; }
    .grid-table th, .grid-table td { padding: 6px 4px; text-align: right; border-bottom: 1px solid var(--color-border); }
    .grid-table thead th { font-size: var(--text-xs); font-weight: 600; color: var(--color-text-muted); }
    .grid-table th:first-child { text-align: left; }
    .grid-table tbody tr:last-child > * { border-bottom: 0; }
    .team { font-weight: 600; width: 38%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .num { width: 15.5%; }
    .strong { font-weight: 800; }
    .grid-table td:not(.strong) { color: var(--color-text-muted); }

    .meters { display: grid; gap: var(--space-2); margin: 0; }
    .meter-row {
      display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: 2px var(--space-3);
      font-size: var(--text-sm);
    }
    .meter-label { min-width: 0; }
    .meter-value { text-align: right; }
    .meter { grid-column: 1 / -1; height: 6px; border-radius: var(--radius-pill); background: var(--color-track); overflow: hidden; }
    .meter-fill { display: block; height: 100%; background: var(--seg-home); border-radius: inherit; }
    .meter-row:not(.strong) .meter-fill { background: var(--seg-away); }
    @media (min-width: 900px) {
      .block--wide .meters { grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); column-gap: var(--space-6); }
    }
  `,
  imports: [NgTemplateOutlet],
})
export class GoalMarketsComponent {
  readonly markets = input.required<DixonColesMarkets>();
  readonly homeName = input.required<string>();
  readonly awayName = input.required<string>();

  protected readonly totals = computed(() =>
    this.markets().totals.map((t) => ({ ...t, overText: pctText(t.over), underText: pctText(t.under) })),
  );

  protected readonly teamTotals = computed(() => {
    const t = this.markets().teamTotals;
    return [
      { name: this.homeName(), d: t.home },
      { name: this.awayName(), d: t.away },
    ].map(({ name, d }) => {
      const values = [d['0'], d['1'], d['2'], d['3_plus']];
      const max = Math.max(...values);
      return { name, values: values.map((v) => ({ text: pctText(v), top: v === max })) };
    });
  });

  protected readonly doubleChance = computed(() => {
    const d = this.markets().doubleChance;
    const h = this.homeName();
    const a = this.awayName();
    return meters([
      [`${h} o empate`, d.homeOrDraw],
      [`${h} o ${a}`, d.homeOrAway],
      [`Empate o ${a}`, d.drawOrAway],
    ]);
  });

  protected readonly cleanSheet = computed(() => {
    const c = this.markets().cleanSheet;
    return meters([
      [`${this.homeName()} no recibe gol`, c.home],
      [`${this.awayName()} no recibe gol`, c.away],
    ]);
  });

  protected readonly margin = computed(() => {
    const m = this.markets().margin;
    const h = this.homeName();
    const a = this.awayName();
    return meters([
      [`Gana ${h} por 3 o más`, m.home3Plus],
      [`Gana ${h} por 2`, m.home2],
      [`Gana ${h} por 1`, m.home1],
      ['Empate', m.draw],
      [`Gana ${a} por 1`, m.away1],
      [`Gana ${a} por 2`, m.away2],
      [`Gana ${a} por 3 o más`, m.away3Plus],
    ]);
  });
}

function meters(items: [string, number][]): Meter[] {
  const max = Math.max(...items.map(([, v]) => v));
  // Ancho absoluto (sobre 100 %): la barra no exagera probabilidades pequeñas.
  return items.map(([label, v]) => ({ label, value: pctText(v), width: widthOf(v, 1), top: v === max }));
}
