import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { LineupPlayer, TeamLineup } from '../../../core/models';

const POSITION: Record<string, { short: string; long: string }> = {
  G: { short: 'POR', long: 'Portero' },
  D: { short: 'DEF', long: 'Defensa' },
  M: { short: 'MED', long: 'Medio' },
  F: { short: 'DEL', long: 'Delantero' },
};

/** Alineaciones como lista: formación, entrenador, titulares (número y posición) y suplentes. */
@Component({
  selector: 'app-lineups',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @for (t of teams(); track t.side) {
      <section class="team" [attr.aria-labelledby]="'lu-' + t.side">
        <h4 [id]="'lu-' + t.side" class="team-name">{{ t.name }}</h4>
        @if (!t.lineup) {
          <p class="meta">{{ missingText() }}</p>
        } @else {
        <p class="meta">
          Formación <strong class="mono">{{ t.lineup.formation ?? 'sin datos' }}</strong>
          <span aria-hidden="true"> · </span>
          Entrenador <strong>{{ t.lineup.coach?.name ?? 'sin datos' }}</strong>
        </p>
        <h5 class="list-title">Titulares</h5>
        <ol class="players" role="list">
          @for (p of t.starters; track p.key) {
            <li class="player">
              <span class="num mono">{{ p.number }}</span>
              <span class="name">{{ p.name }}</span>
              <abbr class="pos" [attr.title]="p.posLong">{{ p.posShort }}</abbr>
            </li>
          }
        </ol>
        @if (t.subs.length) {
          <h5 class="list-title">Suplentes</h5>
          <ul class="players players--subs" role="list">
            @for (p of t.subs; track p.key) {
              <li class="player">
                <span class="num mono">{{ p.number }}</span>
                <span class="name">{{ p.name }}</span>
                <abbr class="pos" [attr.title]="p.posLong">{{ p.posShort }}</abbr>
              </li>
            }
          </ul>
        }
        }
      </section>
    }
    <p class="note">POR = portero · DEF = defensa · MED = medio · DEL = delantero.</p>
  `,
  styles: `
    :host { display: grid; gap: var(--space-4); grid-template-columns: repeat(auto-fit, minmax(min(100%, 280px), 1fr)); }
    .team {
      display: grid; gap: var(--space-2); align-content: start; min-width: 0;
      padding: var(--space-4);
      border: 1px solid var(--color-border); border-radius: var(--radius-md);
      background: var(--color-surface-raised);
    }
    .team-name { font-size: var(--text-md); font-weight: 700; }
    .meta { font-size: var(--text-sm); color: var(--color-text-muted); }
    .meta strong { color: var(--color-text); }
    .list-title { margin-top: var(--space-2); font-size: var(--text-xs); font-weight: 700; color: var(--color-heading); text-transform: uppercase; letter-spacing: 0.04em; }
    .players { display: grid; margin: 0; }
    .player {
      display: grid; grid-template-columns: 2.4em minmax(0, 1fr) auto; align-items: baseline; gap: var(--space-2);
      padding: 5px 0; border-bottom: 1px solid var(--color-border); font-size: var(--text-sm);
    }
    .player:last-child { border-bottom: 0; }
    .num { font-weight: 700; text-align: right; }
    .name { min-width: 0; overflow-wrap: anywhere; }
    .pos { font-size: var(--text-xs); color: var(--color-text-muted); text-decoration: none; font-family: var(--font-mono); }
    .players--subs .name { color: var(--color-text-muted); }
    .note { grid-column: 1 / -1; font-size: var(--text-xs); color: var(--color-text-muted); }
  `,
})
export class LineupsComponent {
  readonly lineups = input.required<{ home: TeamLineup | null; away: TeamLineup | null }>();
  /** Texto para el equipo que todavía no tiene alineación. */
  readonly missingText = input('Alineación todavía no publicada.');
  readonly homeName = input.required<string>();
  readonly awayName = input.required<string>();

  protected readonly teams = computed(() => {
    const l = this.lineups();
    return (['home', 'away'] as const).map((side) => ({
      side,
      name: side === 'home' ? this.homeName() : this.awayName(),
      lineup: l[side],
      starters: l[side]?.startXI.map(view) ?? [],
      subs: l[side]?.substitutes.map(view) ?? [],
    }));
  });
}

function view(p: LineupPlayer) {
  const pos = p.position ? POSITION[p.position] : undefined;
  return {
    key: p.player.apiFootballId,
    number: p.number ?? '—',
    name: p.player.name,
    posShort: pos?.short ?? p.position ?? '—',
    posLong: pos?.long ?? 'Posición sin datos',
  };
}
