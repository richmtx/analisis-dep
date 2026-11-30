import { ChangeDetectionStrategy, Component, computed, input, output, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { JournalGroup, JournalMarketsPage, MarketJournalItem } from '../../../core/models';
import { toMexicoDate } from '../../../core/utils/date';
import { decidingScore, scoreText } from '../../../core/utils/match-status';
import { MarketListComponent } from '../../../shared/components/market-list/market-list.component';
import { MatchStatusComponent } from '../../../shared/components/match-status/match-status.component';
import { MxCompactDateTimePipe } from '../../../shared/pipes/mx-compact-date-time.pipe';

interface ItemView {
  id: string;
  item: MarketJournalItem;
  competition: string;
  score: string | null;
  scoreSr: string | null;
  started: boolean;
  /** "28 mercados · 3 calificados · 25 pendientes". */
  counts: string;
  /** "Se cumplió el lado más probable en 2 de 3 mercados calificados." */
  hits: string | null;
  link: { liga: number; fecha: string };
}

export function marketsSectionTitleId(group: JournalGroup): string {
  return `markets-${group}-title`;
}

/**
 * Una sección de la bitácora de mercados ("Próximos" o "Terminados"): por partido, sus
 * conteos y, al abrirlo, cada mercado con la probabilidad del modelo, el lado más probable,
 * el resultado real y su estado en texto. Con paginación y estados de carga, error y vacío.
 */
@Component({
  selector: 'app-market-journal-list',
  imports: [RouterLink, MatchStatusComponent, MxCompactDateTimePipe, MarketListComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './market-journal-list.component.html',
  styleUrl: './market-journal-list.component.css',
})
export class MarketJournalListComponent {
  readonly group = input.required<JournalGroup>();
  readonly page = input.required<JournalMarketsPage | null>();
  readonly loading = input(false);
  readonly error = input<string | null>(null);
  readonly pageChange = output<number>();
  readonly retry = output<void>();

  protected readonly skeleton = [1, 2, 3];
  protected readonly expanded = signal<ReadonlySet<string>>(new Set());
  protected readonly title = computed(() => (this.group() === 'finished' ? 'Terminados' : 'Próximos'));
  protected readonly titleId = computed(() => marketsSectionTitleId(this.group()));
  protected readonly stale = computed(() => this.loading() && this.page() !== null);
  protected readonly items = computed(() => (this.page()?.items ?? []).map(toView));

  protected toggle(id: string): void {
    this.expanded.update((set) => {
      const next = new Set(set);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }
}

function toView(i: MarketJournalItem): ItemView {
  const started = i.status.state !== 'scheduled' && i.score != null;
  const goals = started && i.score ? decidingScore(i.score) : null;
  const c = i.counts;
  const counts = [
    `${c.markets} ${c.markets === 1 ? 'mercado' : 'mercados'}`,
    `${c.graded} ${c.graded === 1 ? 'calificado' : 'calificados'}`,
    `${c.pending} ${c.pending === 1 ? 'pendiente' : 'pendientes'}`,
  ].join(' · ');
  return {
    id: i.fixtureId,
    item: i,
    competition: i.round ? `${i.league.name} · ${i.round}` : i.league.name,
    score: goals ? scoreText(goals) : null,
    scoreSr: goals ? `${i.home.name} ${goals.home}, ${i.away.name} ${goals.away}` : null,
    started,
    counts,
    hits: c.graded
      ? `Se cumplió el lado más probable en ${c.favoriteHits} de ${c.graded} ${c.graded === 1 ? 'mercado calificado' : 'mercados calificados'}.`
      : null,
    link: { liga: i.league.id, fecha: toMexicoDate(i.kickoffAt) },
  };
}
