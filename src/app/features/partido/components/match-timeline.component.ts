import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { MatchEvent } from '../../../core/models';

type Kind = 'goal' | 'card' | 'sub' | 'var' | 'other';

interface Row {
  key: string;
  minute: string;
  minuteSr: string;
  side: 'home' | 'away' | null;
  team: string;
  kind: Kind;
  /** "Gol", "Tarjeta amarilla", "Cambio"… */
  title: string;
  /** Jugador, asistencia o quién entra y sale. */
  detail: string;
}

const CARD_TEXT: Record<string, string> = {
  'Yellow Card': 'Tarjeta amarilla',
  'Red Card': 'Tarjeta roja',
  'Second Yellow card': 'Segunda amarilla (expulsión)',
};

const GOAL_TEXT: Record<string, string> = {
  'Normal Goal': 'Gol',
  'Own Goal': 'Gol en propia puerta',
  Penalty: 'Gol de penal',
  'Missed Penalty': 'Penal fallado',
};

const VAR_TEXT: Record<string, string> = {
  'Goal cancelled': 'VAR: gol anulado',
  'Goal Disallowed': 'VAR: gol anulado',
  'Penalty confirmed': 'VAR: penal confirmado',
  'Penalty cancelled': 'VAR: penal anulado',
  'Goal confirmed': 'VAR: gol confirmado',
};

/**
 * Línea de tiempo del partido por minuto: goles (con asistencia), tarjetas y cambios (sale y
 * entra), con el equipo de cada evento a su lado. El tipo siempre va escrito; la marca lateral
 * (forma distinta por tipo) solo refuerza.
 */
@Component({
  selector: 'app-match-timeline',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (!rows().length) {
      <p class="muted">Sin eventos registrados.</p>
    } @else {
      <ol class="timeline" role="list">
        @for (r of rows(); track r.key) {
          <li class="row" [class]="'row k-' + r.kind" [class.is-away]="r.side === 'away'">
            <span class="minute mono" aria-hidden="true">{{ r.minute }}</span>
            <span class="visually-hidden">{{ r.minuteSr }}: </span>
            <span class="body">
              <span class="title"><i class="mark" aria-hidden="true"></i>{{ r.title }}</span>
              @if (r.detail) { <span class="detail">{{ r.detail }}</span> }
            </span>
            <span class="team">{{ r.team }}</span>
          </li>
        }
      </ol>
    }
  `,
  styles: `
    :host { display: block; min-width: 0; }
    .muted { font-size: var(--text-sm); color: var(--color-text-muted); }
    .timeline { display: grid; margin: 0; }
    .row {
      display: grid; grid-template-columns: 3.4em minmax(0, 1fr); grid-template-areas: 'min body' '. team';
      gap: 2px var(--space-3); align-items: baseline;
      padding: var(--space-2) 0; border-bottom: 1px solid var(--color-border); font-size: var(--text-sm);
    }
    .row:last-child { border-bottom: 0; }
    .minute { grid-area: min; font-weight: 700; text-align: right; }
    .body { grid-area: body; display: grid; gap: 1px; min-width: 0; }
    .title { display: inline-flex; align-items: center; gap: 6px; font-weight: 700; }
    .detail { color: var(--color-text-muted); overflow-wrap: anywhere; }
    .team {
      grid-area: team; justify-self: start;
      padding: 0 7px; border: 1px solid var(--color-border-strong); border-radius: var(--radius-pill);
      font-size: 0.75rem; font-weight: 600;
    }
    .is-away .team { border-style: dashed; }
    /* Marca por tipo: forma distinta (círculo, rectángulo, flechas) además del texto. */
    .mark { flex: none; display: inline-block; width: 10px; height: 10px; }
    .k-goal .mark { border-radius: 50%; background: var(--seg-home); }
    .k-card .mark { width: 8px; height: 11px; border-radius: 1px; border: 2px solid var(--color-line); }
    .k-sub .mark { width: 10px; height: 2px; background: var(--color-text-muted); }
    .k-var .mark, .k-other .mark { border: 2px dashed var(--color-text-muted); border-radius: 2px; }
    .k-goal { background: color-mix(in srgb, var(--palette-secondary) 8%, transparent); }
    @media (min-width: 640px) {
      .row { grid-template-columns: 3.4em minmax(0, 1fr) auto; grid-template-areas: 'min body team'; }
      .team { justify-self: end; }
    }
  `,
})
export class MatchTimelineComponent {
  readonly events = input.required<MatchEvent[]>();
  /** teams.id del local y del visitante (Competitor.id). */
  readonly homeId = input<string | null>(null);
  readonly awayId = input<string | null>(null);
  readonly homeName = input.required<string>();
  readonly awayName = input.required<string>();

  protected readonly rows = computed<Row[]>(() =>
    [...this.events()]
      .sort((a, b) => a.minute - b.minute || (a.extra ?? 0) - (b.extra ?? 0))
      .map((e, i) => {
        const side = String(e.teamId) === this.homeId() ? 'home' : String(e.teamId) === this.awayId() ? 'away' : null;
        const minute = e.extra ? `${e.minute}+${e.extra}'` : `${e.minute}'`;
        const { kind, title, detail } = describe(e);
        return {
          key: `${i}-${e.minute}-${e.kind}`,
          minute,
          minuteSr: e.extra ? `Minuto ${e.minute} más ${e.extra}` : `Minuto ${e.minute}`,
          side,
          team: side === 'home' ? this.homeName() : side === 'away' ? this.awayName() : 'Equipo sin datos',
          kind,
          title,
          detail,
        };
      }),
  );
}

function describe(e: MatchEvent): { kind: Kind; title: string; detail: string } {
  const detail = e.detail ?? '';
  switch (e.kind.toLowerCase()) {
    case 'goal': {
      const who = e.player?.name ?? 'Jugador sin datos';
      const assist = e.assist?.name && detail !== 'Own Goal' ? ` · asistencia: ${e.assist.name}` : '';
      return { kind: 'goal', title: GOAL_TEXT[detail] ?? 'Gol', detail: `${who}${assist}` };
    }
    case 'card':
      return { kind: 'card', title: CARD_TEXT[detail] ?? 'Tarjeta', detail: e.player?.name ?? '' };
    case 'subst':
    case 'substitution': {
      const parts = [
        e.playerIn?.name ? `Entra ${e.playerIn.name}` : null,
        e.playerOut?.name ? `sale ${e.playerOut.name}` : null,
      ].filter(Boolean);
      return { kind: 'sub', title: 'Cambio', detail: parts.join(', ') };
    }
    case 'var':
      return { kind: 'var', title: VAR_TEXT[detail] ?? 'Revisión del VAR', detail: e.player?.name ?? '' };
    default:
      return { kind: 'other', title: detail || e.kind, detail: e.player?.name ?? '' };
  }
}
