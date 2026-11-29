import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { JournalEntry, JournalGroup, JournalPage, OutcomeKey } from '../../../../core/models';
import { resultSentence, scoreText } from '../../../../core/utils/match-status';
import { MatchStatusComponent } from '../../../../shared/components/match-status/match-status.component';
import { OutcomeBarComponent, OutcomeTriple } from '../../../../shared/components/outcome-bar/outcome-bar.component';
import { MxCompactDateTimePipe } from '../../../../shared/pipes/mx-compact-date-time.pipe';
import { fixed, TIE } from '../../journal-format';

type Closer = 'model' | 'market' | 'tie';

interface EntryView {
  id: string;
  entry: JournalEntry;
  competition: string;
  score: string | null;
  scoreSr: string | null;
  /** Resultado al minuto 90 (solo terminados que cuentan). */
  result: OutcomeKey | null;
  /** "Ganó Brentford" o "Empate". */
  resultText: string | null;
  model: OutcomeTriple;
  market: OutcomeTriple | null;
  marketLabel: string | null;
  metrics: { model: string; market: string | null } | null;
  closerText: string | null;
}

/**
 * Una sección de la bitácora ("Próximos" o "Terminados") con su contador, su paginación y sus
 * estados de carga, error y vacío. En pantallas anchas es una tabla; en angostas, tarjetas
 * (sin scroll horizontal). Modelo y mercado se muestran como barras únicas de tres segmentos.
 */
@Component({
  selector: 'app-journal-list',
  imports: [MatchStatusComponent, MxCompactDateTimePipe, OutcomeBarComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './journal-list.component.html',
  styleUrl: './journal-list.component.css',
})
export class JournalListComponent {
  readonly group = input.required<JournalGroup>();
  /** null mientras llega la primera página (muestra el esqueleto). */
  readonly page = input.required<JournalPage | null>();
  readonly loading = input(false);
  readonly error = input<string | null>(null);
  /** "Premier League · 2026/27". */
  readonly scope = input('');
  readonly pageChange = output<number>();
  readonly retry = output<void>();

  protected readonly skeleton = [1, 2, 3];
  protected readonly title = computed(() => (this.group() === 'finished' ? 'Terminados' : 'Próximos'));
  /** Id del encabezado; la página lo usa para llevar la vista al inicio de la sección. */
  protected readonly titleId = computed(() => journalSectionTitleId(this.group()));
  /** Contenido anterior en pantalla mientras llega la página nueva. */
  protected readonly stale = computed(() => this.loading() && this.page() !== null);
  protected readonly entries = computed(() => (this.page()?.items ?? []).map(toView));
}

export function journalSectionTitleId(group: JournalGroup): string {
  return `journal-${group}-title`;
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
    scoreSr: goals ? `${e.home.name} ${goals.home}, ${e.away.name} ${goals.away}` : null,
    result,
    resultText: result ? resultSentence(result, e.home.name, e.away.name) : null,
    model: { home: e.model.home, draw: e.model.draw, away: e.model.away },
    market: e.market ? { home: e.market.home, draw: e.market.draw, away: e.market.away } : null,
    marketLabel: e.market?.source.label ?? null,
    metrics: e.metrics
      ? { model: fixed(e.metrics.model.logLoss), market: e.metrics.market ? fixed(e.metrics.market.logLoss) : null }
      : null,
    closerText,
  };
}
