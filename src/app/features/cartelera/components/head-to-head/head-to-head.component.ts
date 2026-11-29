import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { Competitor, HeadToHead } from '../../../../core/models';
import { toCompactMexicoDate } from '../../../../core/utils/date';
import { scoreText } from '../../../../core/utils/match-status';

/**
 * Historial entre ambos equipos: resumen en texto ("América 2 · Empates 1 · Monterrey 2") y
 * los últimos 5 enfrentamientos con fecha, competición, local, visitante y marcador.
 * El ganador va en negrita y el marcador siempre se lee en texto.
 */
@Component({
  selector: 'app-head-to-head',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <h3 id="ap-h2h" class="section-title">Historial entre ambos equipos</h3>
    @let h = data();
    @if (!h) {
      <p class="muted">Sin datos</p>
    } @else if (!h.summary.matches) {
      <p class="muted">Sin enfrentamientos recientes</p>
    } @else {
      <p class="summary">
        <!-- Los espacios van dentro del texto: Angular quita los que quedan solos entre etiquetas. -->
        <span class="team">{{ home().name }} <b class="mono">{{ h.summary.homeTeamWins }}</b></span>
        <span class="sep">{{ ' · ' }}</span>
        <span class="team">Empates <b class="mono">{{ h.summary.draws }}</b></span>
        <span class="sep">{{ ' · ' }}</span>
        <span class="team">{{ away().name }} <b class="mono">{{ h.summary.awayTeamWins }}</b></span>
      </p>
      <p class="note">
        {{ h.summary.matches === 1 ? 'Último enfrentamiento' : 'Últimos ' + h.summary.matches + ' enfrentamientos' }}
        en cualquier competición; victorias por goles.
      </p>
      <ul class="list" role="list">
        @for (m of rows(); track m.id) {
          <li class="row">
            <span class="meta"><time class="mono" [attr.datetime]="m.date">{{ m.dateText }}</time> · {{ m.competition }}</span>
            <span class="line">
              <span [class.win]="m.homeWon">{{ m.home }}</span>
              <span class="match-score mono" aria-hidden="true">{{ m.score }}</span>
              <span class="visually-hidden">{{ ' ' + m.scoreSr + ' ' }}</span>
              <span [class.win]="m.awayWon">{{ m.away }}</span>
              @if (m.penalties) { <span class="tag"><span class="visually-hidden">{{ ', ' }}</span>{{ m.penalties }}</span> }
            </span>
          </li>
        }
      </ul>
    }
  `,
  styles: `
    :host { display: grid; gap: var(--space-2); font-size: var(--text-sm); }
    .summary { font-size: var(--text-md); }
    .summary b { font-size: var(--text-lg); }
    .team { font-weight: 500; white-space: nowrap; }
    .sep { white-space: pre; color: var(--color-text-muted); }
    .note, .muted { font-size: var(--text-xs); color: var(--color-text-muted); }
    .muted { font-size: var(--text-sm); }
    .list { display: grid; margin: 0; }
    .row { display: grid; gap: 2px; padding: var(--space-2) 0; border-top: 1px solid var(--color-border); }
    .meta { font-size: var(--text-xs); color: var(--color-text-muted); }
    .line { display: flex; flex-wrap: wrap; align-items: center; gap: 2px var(--space-2); }
    .win { font-weight: 700; }
    .tag {
      padding: 0 7px; border: 1px dashed var(--color-border-strong); border-radius: var(--radius-pill);
      font-size: var(--text-xs); color: var(--color-text);
    }
  `,
})
export class HeadToHeadComponent {
  readonly data = input.required<HeadToHead | null>();
  readonly home = input.required<Competitor>();
  readonly away = input.required<Competitor>();

  protected readonly rows = computed(() =>
    (this.data()?.matches ?? []).map((m) => ({
      id: m.fixtureId,
      date: m.date,
      dateText: toCompactMexicoDate(m.date),
      competition: m.competition.name,
      home: m.home.name,
      away: m.away.name,
      score: scoreText(m.score),
      scoreSr: `${m.score.home} a ${m.score.away}`,
      homeWon: m.winnerTeamId === m.home.id,
      awayWon: m.winnerTeamId === m.away.id,
      penalties: m.penalties ? `Penales ${scoreText(m.penalties)}` : null,
    })),
  );
}
