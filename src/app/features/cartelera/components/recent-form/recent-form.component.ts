import { ChangeDetectionStrategy, Component, computed, input, signal } from '@angular/core';
import { AllCompetitionsFormEntry, Competitor, TeamForm } from '../../../../core/models';
import { competitionAbbrs } from '../../../../core/utils/competition';
import { toLongMexicoDate } from '../../../../core/utils/date';
import { scoreText } from '../../../../core/utils/match-status';
import { FormChipComponent } from '../../../../shared/components/form-chip/form-chip.component';

type Scope = 'league' | 'all';

const RESULT_TEXT = { G: 'Ganó', E: 'Empató', P: 'Perdió' } as const;

interface MatchView {
  key: string;
  tipId: string;
  result: AllCompetitionsFormEntry['result'];
  resultText: string;
  abbr: string;
  /** Líneas del detalle: fecha, competición, condición y marcador. */
  lines: string[];
}

/**
 * Forma reciente con selector: "Solo liga" (5 partidos) o "Todas las competiciones" (10).
 * En todas las competiciones, cada ficha muestra el partido al pasar el mouse o al enfocarla,
 * y lleva debajo la abreviatura de su competición (texto, no solo color).
 */
@Component({
  selector: 'app-recent-form',
  imports: [FormChipComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './recent-form.component.html',
  styleUrl: './recent-form.component.css',
})
export class RecentFormComponent {
  readonly home = input.required<Competitor>();
  readonly away = input.required<Competitor>();
  readonly form = input.required<TeamForm>();
  /** Últimos 10 partidos de cada equipo, del más reciente al más antiguo; null si no llegan. */
  readonly all = input<{ home: AllCompetitionsFormEntry[]; away: AllCompetitionsFormEntry[] } | null>(null);

  /** Se conserva al cambiar de partido (el panel no se vuelve a crear). */
  protected readonly scope = signal<Scope>('league');
  protected readonly showAll = computed(() => this.scope() === 'all' && !!this.all());

  /** Abreviatura de cada competición presente, única dentro del panel. */
  private readonly abbrs = computed(() => {
    const all = this.all();
    return competitionAbbrs(all ? [...all.home, ...all.away].map((e) => e.competition) : []);
  });

  /** Leyenda de abreviaturas: "PL = Premier League · FAC = FA Cup". */
  protected readonly legend = computed(() => {
    const all = this.all();
    if (!all) return [];
    const seen = new Map<number, { abbr: string; name: string }>();
    for (const e of [...all.home, ...all.away]) {
      if (!seen.has(e.competition.id)) {
        seen.set(e.competition.id, { abbr: this.abbrs().get(e.competition.id) ?? '—', name: e.competition.name });
      }
    }
    return [...seen.values()];
  });

  protected readonly teams = computed(() => {
    const all = this.all();
    if (!all) return [];
    return (['home', 'away'] as const).map((side) => {
      const team = side === 'home' ? this.home() : this.away();
      return {
        side,
        name: team.name,
        // El más antiguo a la izquierda y el más reciente a la derecha, como en "Solo liga".
        matches: [...all[side]].reverse().map((e) => this.view(side, team.name, e)),
      };
    });
  });

  protected select(scope: Scope): void {
    this.scope.set(scope);
  }

  /** Escape oculta el detalle de la ficha (WCAG 1.4.13). */
  protected blur(event: Event): void {
    (event.target as HTMLElement).blur();
  }

  private view(side: 'home' | 'away', teamName: string, e: AllCompetitionsFormEntry): MatchView {
    const homeName = e.venue === 'home' ? teamName : e.opponent.name;
    const awayName = e.venue === 'home' ? e.opponent.name : teamName;
    const pens = e.penalties ? ` (pen. ${scoreText(e.penalties)})` : '';
    return {
      key: `${side}-${e.fixtureId}`,
      tipId: `form-${side}-${e.fixtureId}`,
      result: e.result,
      resultText: RESULT_TEXT[e.result],
      abbr: this.abbrs().get(e.competition.id) ?? '—',
      lines: [
        toLongMexicoDate(e.date),
        e.competition.name,
        `${e.venue === 'home' ? 'De local' : 'De visitante'} vs ${e.opponent.name}`,
        `${homeName} ${scoreText(e.score)} ${awayName}${pens}`,
      ],
    };
  }
}
