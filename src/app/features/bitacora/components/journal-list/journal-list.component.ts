import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { JournalEntry, JournalPage, OutcomeKey, Probs } from '../../../../core/models';
import { scoreText } from '../../../../core/utils/match-status';
import { MatchStatusComponent } from '../../../../shared/components/match-status/match-status.component';
import { MxCompactDateTimePipe } from '../../../../shared/pipes/mx-compact-date-time.pipe';
import { fixed, pct, TIE } from '../../journal-format';

const OUTCOMES: OutcomeKey[] = ['home', 'draw', 'away'];

/** Probabilidad de un resultado para mostrar. */
interface ProbCell {
  outcome: OutcomeKey;
  pct: string;
  /** Fue el resultado del partido. */
  hit: boolean;
}

type Closer = 'model' | 'market' | 'tie';

interface EntryView {
  id: string;
  entry: JournalEntry;
  competition: string;
  score: string | null;
  scoreSr: string | null;
  resultText: string | null;
  model: ProbCell[];
  modelSr: string;
  market: ProbCell[] | null;
  marketSr: string | null;
  marketLabel: string | null;
  metrics: { model: string; market: string | null } | null;
  closerText: string | null;
}

/**
 * Lista de pronósticos, del más reciente al más antiguo, con paginación.
 * En pantallas anchas es una tabla; en angostas, tarjetas (sin scroll horizontal).
 */
@Component({
  selector: 'app-journal-list',
  imports: [MatchStatusComponent, MxCompactDateTimePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './journal-list.component.html',
  styleUrl: './journal-list.component.css',
})
export class JournalListComponent {
  readonly page = input.required<JournalPage>();
  readonly scope = input('');
  readonly where = input('en esta liga');
  readonly pageChange = output<number>();

  protected readonly entries = computed(() => this.page().items.map(toView));

  protected goToPage(page: number): void {
    this.pageChange.emit(page);
  }
}

function cells(p: Probs, result: OutcomeKey | null): ProbCell[] {
  return OUTCOMES.map((o) => ({ outcome: o, pct: pct(p[o]), hit: o === result }));
}

function probsSr(who: string, p: Probs, e: JournalEntry): string {
  return `${who}: ${e.home.name} ${pct(p.home)}, empate ${pct(p.draw)}, ${e.away.name} ${pct(p.away)}`;
}

function toView(e: JournalEntry): EntryView {
  const result = e.metricsGroup === 'finished' ? e.result : null;
  const goals = e.score && e.status.state !== 'scheduled' ? (e.score.fulltime ?? { home: e.score.home, away: e.score.away }) : null;

  // Quién se acercó más: el de menor log loss en este partido.
  let closerText: string | null = null;
  if (e.metrics?.market) {
    const diff = e.metrics.model.logLoss - e.metrics.market.logLoss;
    const closer: Closer = Math.abs(diff) < TIE ? 'tie' : diff < 0 ? 'model' : 'market';
    closerText = closer === 'tie' ? 'Igual de cerca' : `Más cerca: ${closer === 'model' ? 'modelo' : 'mercado'}`;
  }

  return {
    id: e.fixtureId,
    entry: e,
    competition: e.round ? `${e.league.name} · ${e.round}` : e.league.name,
    score: goals ? scoreText(goals) : null,
    scoreSr: goals ? `${goals.home} a ${goals.away}` : null,
    resultText: result ? (result === 'draw' ? 'Empate' : `Gana ${result === 'home' ? e.home.name : e.away.name}`) : null,
    model: cells(e.model, result),
    modelSr: probsSr('Modelo', e.model, e),
    market: e.market ? cells(e.market, result) : null,
    marketSr: e.market ? probsSr('Mercado', e.market, e) : null,
    marketLabel: e.market?.source.label ?? null,
    metrics: e.metrics
      ? { model: fixed(e.metrics.model.logLoss), market: e.metrics.market ? fixed(e.metrics.market.logLoss) : null }
      : null,
    closerText,
  };
}
