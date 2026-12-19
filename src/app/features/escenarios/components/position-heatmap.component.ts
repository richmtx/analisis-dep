import { ChangeDetectionStrategy, Component, computed, input, signal } from '@angular/core';
import { ScenarioTeamRow, ScenarioZone } from '../../../core/models';
import { deltaPp, positionsText, probText, ZoneBand, zoneBands } from '../scenario-view';

const SHORT: Record<string, string> = {
  champion: 'Campeón',
  champions_league: 'Champions',
  champions_league_qualifying: 'UCL prev.',
  europa_league: 'Europa',
  conference_league: 'Conf.',
  relegation_playoff: 'Playoff',
  relegation: 'Descenso',
};

interface HeatCell {
  pos: number;
  p: number;
  /** Texto dentro de la celda: entero sin "%" (solo desde 1 %). */
  text: string;
  title: string;
  dark: boolean;
  bandStart: boolean;
}

interface HeatRow {
  id: number;
  name: string;
  logo: string | null;
  expected: string;
  cells: HeatCell[];
}

/** Medidas del SVG de la gráfica de barras (se escala al ancho disponible). */
const W = 340;
const H = 182;
const PAD_L = 30;
const PAD_R = 6;
const TOP = 16;
const BASE = 128;

/**
 * "¿En qué lugar puede terminar?". En escritorio, mapa de calor equipos × lugar final: la
 * opacidad del naranja es la probabilidad, con bandas arriba que marcan las zonas. En
 * celular, una lista de equipos: al tocar uno se abre su gráfica de barras por lugar.
 */
@Component({
  selector: 'app-position-heatmap',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <!-- Escritorio: mapa de calor -->
    <div class="heat-wrap">
      <table class="heat">
        <caption class="visually-hidden">
          Probabilidad de que cada equipo termine en cada lugar de la tabla. Equipos ordenados por lugar esperado.
        </caption>
        <colgroup>
          <col class="col-team" />
          @for (b of positions(); track b) { <col /> }
        </colgroup>
        <thead>
          @if (marks().length) {
            <tr class="marks">
              <td></td>
              @for (m of markCells(); track m.pos) {
                <td>
                  @if (m.label) {
                    <span class="mark" [attr.title]="m.label + ' (' + m.pos + '.º)'">
                      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0V4ZM7 6H4a3 3 0 0 0 3 4M17 6h3a3 3 0 0 1-3 4" /></svg>
                      {{ m.label }}
                    </span>
                  }
                </td>
              }
            </tr>
          }
          <tr class="bands">
            <td></td>
            @for (b of bands(); track b.from) {
              <th scope="colgroup" [attr.colspan]="b.to - b.from + 1" [class.band]="!!b.key" [attr.title]="b.key ? b.label + ' (' + bandPos(b) + ')' : null">
                @if (b.key) {
                  <span class="band-label" aria-hidden="true">{{ short(b) }}</span>
                  <span class="visually-hidden">{{ b.label }}, {{ bandPos(b) }}</span>
                }
              </th>
            }
          </tr>
          <tr>
            <th scope="col" class="h-team">Equipo</th>
            @for (pos of positions(); track pos) {
              <th scope="col" class="h-pos mono" [class.band-start]="bandStarts().has(pos)">
                <span aria-hidden="true">{{ pos }}</span><span class="visually-hidden">{{ pos }}.º lugar</span>
              </th>
            }
          </tr>
        </thead>
        <tbody>
          @for (r of rows(); track r.id) {
            <tr>
              <th scope="row" class="r-team">
                <span class="team">
                  @if (r.logo) { <img class="crest" [src]="r.logo" alt="" width="20" height="20" loading="lazy" /> }
                  <span class="t-name">{{ r.name }}</span>
                </span>
              </th>
              @for (c of r.cells; track c.pos) {
                <td class="cell mono" [class.band-start]="c.bandStart" [class.is-dark]="c.dark" [style.--a]="c.p" [attr.title]="c.title">
                  <span aria-hidden="true">{{ c.text }}</span>
                  <span class="visually-hidden">{{ c.title }}</span>
                </td>
              }
            </tr>
          }
        </tbody>
      </table>
      <p class="note">Cada celda es el porcentaje de simulaciones en que el equipo terminó en ese lugar; más intenso, más probable. Pasa el cursor o el foco para ver el valor exacto.</p>
    </div>

    <!-- Celular: lista con gráfica por equipo -->
    <ul class="list" role="list">
      @for (r of rows(); track r.id) {
        <li class="item" [class.is-open]="open() === r.id">
          <button
            type="button"
            class="item-btn"
            [attr.aria-expanded]="open() === r.id"
            [attr.aria-controls]="'pos-chart-' + r.id"
            (click)="toggle(r.id)"
          >
            @if (r.logo) { <img class="crest" [src]="r.logo" alt="" width="24" height="24" loading="lazy" /> }
            <span class="t-name">{{ r.name }}</span>
            <span class="exp-pos">Lugar esperado <strong class="mono">{{ r.expected }}</strong></span>
            <span class="chev" aria-hidden="true"></span>
          </button>
          @if (open() === r.id && chart(); as c) {
            <div class="chart" [id]="'pos-chart-' + r.id">
              <svg [attr.viewBox]="'0 0 ' + c.w + ' ' + c.h" role="img" [attr.aria-label]="c.label">
                @for (g of c.grid; track g.y) {
                  <line class="grid" [attr.x1]="c.padL" [attr.x2]="c.w - c.padR" [attr.y1]="g.y" [attr.y2]="g.y" />
                  <text class="axis" [attr.x]="c.padL - 4" [attr.y]="g.y + 3" text-anchor="end">{{ g.label }}</text>
                }
                @for (s of c.seps; track s) {
                  <line class="sep" [attr.x1]="s" [attr.x2]="s" [attr.y1]="c.top - 6" [attr.y2]="c.base + 34" />
                }
                @for (b of c.bars; track b.pos) {
                  <rect class="bar" [attr.x]="b.x" [attr.y]="b.y" [attr.width]="b.w" [attr.height]="b.h" rx="1.5" />
                  @if (b.label) {
                    <text class="val" [attr.x]="b.x + b.w / 2" [attr.y]="b.y - 3" text-anchor="middle">{{ b.label }}</text>
                  }
                  <text class="axis" [attr.x]="b.x + b.w / 2" [attr.y]="c.base + 11" text-anchor="middle">{{ b.pos }}</text>
                }
                @for (z of c.bandLabels; track z.x) {
                  <text class="zone" [attr.x]="z.x" [attr.y]="c.base + 28" text-anchor="middle">{{ z.text }}</text>
                }
                @for (m of c.markLabels; track m.x) {
                  <path class="mark-tri" [attr.d]="'M' + m.x + ' ' + (c.base + 34) + 'l-4 6h8z'" />
                  <text class="zone" [attr.x]="m.x - 4" [attr.y]="c.base + 49" text-anchor="start">{{ m.text }}</text>
                }
              </svg>
              <p class="chart-cap">Lugar final y % de simulaciones. Las líneas punteadas separan las zonas.</p>
            </div>
          }
        </li>
      }
    </ul>

    <ul class="zones-legend" role="list" aria-label="Zonas de la tabla">
      @for (z of zones(); track z.key) {
        <li><strong>{{ z.label }}</strong>: {{ zonePos(z) }}</li>
      }
    </ul>
  `,
  styles: `
    :host { display: grid; gap: var(--space-3); container-type: inline-size; min-width: 0; }
    .note, .chart-cap { font-size: var(--text-xs); color: var(--color-text-muted); }

    /* ---------- Mapa de calor ---------- */
    .heat-wrap { display: none; gap: var(--space-2); }
    .heat { width: 100%; table-layout: fixed; border-collapse: separate; border-spacing: 2px; font-size: var(--text-xs); }
    .col-team { width: 180px; }
    .bands th, .bands td { height: 26px; padding: 0; }
    .band {
      border: 1px solid var(--color-border-strong); border-radius: var(--radius-xs);
      background: var(--color-surface-raised); font-weight: 700; font-size: 0.6875rem; line-height: 1.1;
      overflow: hidden;
    }
    /* Hasta dos renglones: una etiqueta de dos palabras en una sola columna («UCL prev.») se parte en vez de cortarse. */
    .band-label {
      display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 2; line-clamp: 2;
      padding: 0 2px; overflow: hidden; overflow-wrap: normal; word-break: keep-all;
    }
    .h-team { text-align: left; font-weight: 700; }
    .h-pos { font-weight: 600; color: var(--color-text-muted); padding: 2px 0; }
    .r-team { text-align: left; font-weight: 600; padding: 0 var(--space-2) 0 0; }
    .team { display: flex; align-items: center; gap: 6px; min-width: 0; }
    .crest { flex: none; width: 20px; height: 20px; object-fit: contain; }
    .t-name { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .cell {
      height: 28px; padding: 0; text-align: center; border-radius: 3px;
      background: color-mix(in srgb, var(--color-line) calc(var(--a, 0) * 100%), var(--color-surface-muted));
      color: var(--color-text); font-size: 0.6875rem;
    }
    /* Desde 55 % de opacidad el texto pasa al principal (oscuro), que se lee mejor sobre naranja intenso. */
    .cell.is-dark { color: var(--color-on-secondary); font-weight: 700; }
    .band-start { box-shadow: inset 2px 0 0 var(--color-border-strong); }
    /* Fila bajo el cursor: fondo sutil en el nombre (sin cambiar su color, que se leía como resaltado fijo). */
    tbody tr:hover .r-team { background: var(--color-surface-muted); }
    /* La marca puede salirse de su columna hacia la derecha (arriba no hay nada más). */
    .marks td { padding: 0 0 2px; height: 22px; vertical-align: bottom; overflow: visible; white-space: nowrap; }
    .mark {
      position: relative; z-index: 1; display: inline-flex; align-items: center; gap: 3px;
      padding: 1px 6px 1px 4px; border-radius: var(--radius-xs); border: 1px dashed var(--color-line);
      background: var(--color-surface); font-size: 0.6875rem; font-weight: 700; line-height: 1.3; white-space: nowrap;
    }
    .mark svg { flex: none; width: 12px; height: 12px; color: var(--color-line); }

    /* ---------- Lista (celular) ---------- */
    .list { display: grid; gap: var(--space-1); margin: 0; padding: 0; list-style: none; }
    .item { border: 1px solid var(--color-border); border-radius: var(--radius-md); background: var(--color-surface-raised); }
    .item.is-open { border-color: var(--color-border-strong); }
    .item-btn {
      display: flex; align-items: center; gap: var(--space-2); width: 100%; min-height: var(--touch-min);
      padding: var(--space-2) var(--space-3); border: 0; background: transparent; color: var(--color-text);
      text-align: left; cursor: pointer; border-radius: var(--radius-md);
    }
    .item-btn .crest { width: 24px; height: 24px; }
    .item-btn .t-name { flex: 1; font-weight: 600; font-size: var(--text-sm); white-space: normal; overflow-wrap: anywhere; }
    .exp-pos { flex: none; font-size: var(--text-xs); color: var(--color-text-muted); }
    .exp-pos strong { color: var(--color-text); }
    .chev { flex: none; width: 8px; height: 8px; margin: 0 4px 3px; border-right: 2px solid var(--color-text); border-bottom: 2px solid var(--color-text); transform: rotate(45deg); transition: transform var(--duration) var(--ease); }
    .is-open .chev { transform: rotate(-135deg); margin-bottom: -3px; }
    .chart { display: grid; gap: var(--space-1); padding: 0 var(--space-3) var(--space-3); }
    svg { display: block; width: 100%; height: auto; }
    .grid { stroke: var(--color-border); stroke-width: 1; }
    .sep { stroke: var(--color-border-strong); stroke-width: 1; stroke-dasharray: 3 3; }
    .bar { fill: var(--color-line); }
    .axis { fill: var(--color-text-muted); font-size: 9px; font-family: var(--font-mono); }
    .val { fill: var(--color-text); font-size: 9px; font-weight: 700; font-family: var(--font-mono); }
    .zone { fill: var(--color-text); font-size: 9px; font-weight: 600; }
    .mark-tri { fill: var(--color-line); }

    .zones-legend { display: flex; flex-wrap: wrap; gap: var(--space-1) var(--space-4); margin: 0; padding: 0; list-style: none; font-size: var(--text-xs); color: var(--color-text-muted); }
    .zones-legend strong { color: var(--color-text); font-weight: 600; }

    @container (min-width: 820px) {
      .heat-wrap { display: grid; }
      .list { display: none; }
    }
  `,
})
export class PositionHeatmapComponent {
  readonly teams = input.required<readonly ScenarioTeamRow[]>();
  readonly zones = input.required<readonly ScenarioZone[]>();
  /** Agrega la diferencia contra la base al texto de cada celda (escenario activo). */
  readonly showDelta = input(false);

  /** Equipo con la gráfica abierta (celular). */
  protected readonly open = signal<number | null>(null);

  protected readonly nTeams = computed(() => this.teams()[0]?.positions.length ?? this.teams().length);
  protected readonly positions = computed(() => Array.from({ length: this.nTeams() }, (_, i) => i + 1));
  protected readonly bands = computed(() => zoneBands(this.zones(), this.nTeams()));
  /** Lugares donde empieza una banda (menos el primero): llevan una línea a la izquierda. */
  protected readonly bandStarts = computed(() => new Set(this.bands().slice(1).map((b) => b.from)));

  /**
   * Zonas que quedan dentro de otra más amplia y no tienen banda propia (el «Campeón» dentro
   * de Champions): se marcan arriba de su columna.
   */
  protected readonly marks = computed(() => {
    const owners = new Set(this.bands().map((b) => b.key));
    return this.zones().filter((z) => !owners.has(z.key) && z.positions.length);
  });
  protected readonly markCells = computed(() => {
    const at = new Map<number, string>();
    for (const z of this.marks()) for (const p of z.positions) at.set(p, z.label);
    return this.positions().map((pos) => ({ pos, label: at.get(pos) ?? null }));
  });

  protected short(b: ZoneBand): string {
    return SHORT[b.key ?? ''] ?? b.label;
  }

  protected bandPos(b: ZoneBand): string {
    return b.from === b.to ? `${b.from}.º` : `${b.from}.º al ${b.to}.º`;
  }

  protected zonePos(z: ScenarioZone): string {
    return positionsText(z.positions);
  }

  protected toggle(id: number): void {
    this.open.update((cur) => (cur === id ? null : id));
  }

  protected readonly rows = computed<HeatRow[]>(() => {
    const starts = this.bandStarts();
    const delta = this.showDelta();
    return [...this.teams()]
      .sort((a, b) => a.expected_position - b.expected_position)
      .map((t) => {
        const name = t.name ?? `Equipo ${t.team_id}`;
        return {
          id: t.team_id,
          name,
          logo: t.logo,
          expected: t.expected_position.toFixed(1),
          cells: t.positions.map((p, i) => {
            const d = delta ? deltaPp(t.delta_vs_base?.positions_pp[i]) : null;
            return {
              pos: i + 1,
              p,
              text: p >= 0.01 ? String(Math.round(p * 100)) : '',
              title: `${name}, ${i + 1}.º lugar: ${probText(p)}${d ? ` (${d.text} contra la base)` : ''}`,
              dark: p >= 0.55,
              bandStart: starts.has(i + 1),
            };
          }),
        };
      });
  });

  /** Gráfica de barras del equipo abierto. */
  protected readonly chart = computed(() => {
    const t = this.teams().find((x) => x.team_id === this.open());
    if (!t) return null;
    const n = t.positions.length;
    const max = Math.max(0.1, Math.ceil(Math.max(...t.positions) * 10) / 10);
    const slot = (W - PAD_L - PAD_R) / n;
    const bw = Math.max(3, slot * 0.72);
    const y = (p: number) => BASE - (p / max) * (BASE - TOP);
    const bars = t.positions.map((p, i) => ({
      pos: i + 1,
      x: PAD_L + i * slot + (slot - bw) / 2,
      y: y(p),
      w: bw,
      h: Math.max(p > 0 ? 1 : 0, BASE - y(p)),
      label: p >= 0.01 ? String(Math.round(p * 100)) : '',
    }));
    const bands = zoneBands(this.zones(), n);
    const seps = bands.slice(1).map((b) => PAD_L + (b.from - 1) * slot);
    const bandLabels = bands
      .filter((b) => b.key && (b.to - b.from + 1) * slot >= 44)
      .map((b) => ({ x: PAD_L + ((b.from - 1 + b.to) / 2) * slot, text: SHORT[b.key!] ?? b.label }));
    const marked = this.marks();
    const markLabels = marked.flatMap((z) => z.positions.map((p) => ({ x: PAD_L + (p - 0.5) * slot, text: `${z.label} (${p}.º)` })));
    const grid = [0, max / 2, max].map((g) => ({ y: y(g), label: `${Math.round(g * 100)}%` }));
    const top = t.positions
      .map((p, i) => ({ p, pos: i + 1 }))
      .filter((x) => x.p >= 0.01)
      .sort((a, b) => b.p - a.p)
      .slice(0, 4)
      .map((x) => `${x.pos}.º ${probText(x.p)}`)
      .join(', ');
    const label = `${t.name ?? 'Equipo'}: lugares más probables ${top || 'sin datos'}.`;
    return { w: W, h: H, padL: PAD_L, padR: PAD_R, top: TOP, base: BASE, bars, seps, bandLabels, markLabels, grid, label };
  });
}
