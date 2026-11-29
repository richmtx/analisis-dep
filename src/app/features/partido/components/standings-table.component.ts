import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { StandingsView } from '../../../core/models';

const FORM_LETTER: Record<string, string> = { W: 'G', D: 'E', L: 'P' };

/**
 * Tabla de posiciones con los dos equipos del partido resaltados: fondo, negritas, marcador
 * lateral y la etiqueta "Local" o "Visitante" (nada depende solo del color).
 * En pantallas angostas solo quedan posición, equipo, PJ, puntos y diferencia; si aun así no
 * cabe, la tabla se desplaza dentro de su contenedor, nunca la página.
 */
@Component({
  selector: 'app-standings-table',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @let s = standings();
    @if (!s) {
      <p class="muted">{{ reason() ?? 'Sin tabla de posiciones.' }}</p>
    } @else {
      <div class="scroll" role="region" tabindex="0" [attr.aria-label]="'Tabla de posiciones: ' + s.group">
        <table class="table">
          <caption class="visually-hidden">Tabla de posiciones de {{ s.group }}</caption>
          <thead>
            <tr>
              <th scope="col" class="c-rank"><abbr title="Posición">#</abbr></th>
              <th scope="col" class="c-team">Equipo</th>
              <th scope="col" class="num"><abbr title="Partidos jugados">PJ</abbr></th>
              <th scope="col" class="num opt"><abbr title="Ganados">G</abbr></th>
              <th scope="col" class="num opt"><abbr title="Empatados">E</abbr></th>
              <th scope="col" class="num opt"><abbr title="Perdidos">P</abbr></th>
              <th scope="col" class="num opt"><abbr title="Goles a favor">GF</abbr></th>
              <th scope="col" class="num opt"><abbr title="Goles en contra">GC</abbr></th>
              <th scope="col" class="num"><abbr title="Diferencia de goles">DG</abbr></th>
              <th scope="col" class="num"><abbr title="Puntos">Pts</abbr></th>
              <th scope="col" class="c-form opt">Forma</th>
            </tr>
          </thead>
          <tbody>
            @for (r of rows(); track r.team.id) {
              <tr [class.is-team]="r.highlight">
                <td class="c-rank mono">{{ r.rank }}</td>
                <th scope="row" class="c-team">
                  {{ r.team.name }}
                  @if (r.highlight) { <span class="tag">{{ r.highlight === 'home' ? 'Local' : 'Visitante' }}</span> }
                </th>
                <td class="num mono">{{ r.played }}</td>
                <td class="num mono opt">{{ r.win }}</td>
                <td class="num mono opt">{{ r.draw }}</td>
                <td class="num mono opt">{{ r.lose }}</td>
                <td class="num mono opt">{{ r.goalsFor }}</td>
                <td class="num mono opt">{{ r.goalsAgainst }}</td>
                <td class="num mono">{{ r.diffText }}</td>
                <td class="num mono pts">{{ r.points }}</td>
                <td class="c-form mono opt">
                  @if (r.formText) {
                    <span aria-hidden="true">{{ r.formText }}</span>
                    <span class="visually-hidden">{{ r.formSr }}</span>
                  } @else { — }
                </td>
              </tr>
            }
          </tbody>
        </table>
      </div>
      <p class="note">
        {{ s.group }}. Resaltados con negritas, borde lateral y etiqueta: los equipos de este partido.
        Forma: G = ganó · E = empató · P = perdió, el más reciente a la derecha.
      </p>
    }
  `,
  styles: `
    :host { display: grid; gap: var(--space-2); min-width: 0; }
    .muted { font-size: var(--text-sm); color: var(--color-text-muted); }
    .note { font-size: var(--text-xs); color: var(--color-text-muted); }
    .scroll {
      max-width: 100%; overflow-x: auto; overscroll-behavior-x: contain;
      border: 1px solid var(--color-border); border-radius: var(--radius-md);
    }
    .table { width: 100%; border-collapse: collapse; font-size: var(--text-sm); }
    .table th, .table td { padding: 7px 8px; text-align: left; border-bottom: 1px solid var(--color-border); white-space: nowrap; }
    .table thead th { background: var(--color-surface-muted); font-size: var(--text-xs); font-weight: 600; color: var(--color-text-muted); }
    .table tbody tr:last-child > * { border-bottom: 0; }
    abbr { text-decoration: none; }
    .num { text-align: right !important; }
    .c-rank { width: 2.5em; }
    .c-team { font-weight: 500; }
    .pts { font-weight: 700; }
    .c-form { letter-spacing: 0.08em; }
    /* Equipos del partido: fondo, negritas, borde lateral naranja y etiqueta en texto. */
    .is-team > * { background: var(--color-surface-raised); font-weight: 700; }
    .is-team > :first-child { box-shadow: inset 4px 0 0 var(--color-line); }
    .tag {
      display: inline-block; margin-left: 6px; padding: 0 6px;
      border: 1px solid var(--color-line); border-radius: var(--radius-pill);
      font-size: 0.75rem; font-weight: 600; vertical-align: 1px;
    }
    @media (max-width: 639.98px) {
      .opt { display: none; }
    }
  `,
})
export class StandingsTableComponent {
  readonly standings = input.required<StandingsView | null>();
  readonly reason = input<string | null>(null);

  protected readonly rows = computed(() =>
    (this.standings()?.rows ?? []).map((r) => {
      // API-Football entrega la forma con el más reciente a la izquierda; aquí va a la derecha,
      // igual que en la forma reciente del panel.
      const letters = (r.form ?? '').split('').reverse().map((c) => FORM_LETTER[c] ?? c);
      return {
        ...r,
        diffText: r.goalsDiff > 0 ? `+${r.goalsDiff}` : r.goalsDiff < 0 ? `−${Math.abs(r.goalsDiff)}` : '0',
        formText: letters.join(' '),
        formSr: letters.length
          ? `Forma: ${letters.map((l) => (l === 'G' ? 'ganó' : l === 'E' ? 'empató' : l === 'P' ? 'perdió' : l)).join(', ')}`
          : '',
      };
    }),
  );
}
