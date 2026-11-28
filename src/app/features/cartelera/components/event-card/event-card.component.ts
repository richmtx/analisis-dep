import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { SportEvent } from '../../../../core/models';
import {
  EDGE_HELP,
  edgeText,
  hasMarket,
  hasModel,
  largestEdge,
  modelIssueText,
  outcomeLabel,
} from '../../../../core/utils/edge';
import {
  forecastOrigin,
  isOffState,
  marketSourceText,
  outcomeOf,
  regulationNote,
  scoreText,
} from '../../../../core/utils/match-status';
import { ForecastOriginComponent } from '../../../../shared/components/forecast-origin/forecast-origin.component';
import { MatchStatusComponent } from '../../../../shared/components/match-status/match-status.component';
import { ProbabilityBarComponent } from '../../../../shared/components/probability-bar/probability-bar.component';
import { MxTimePipe } from '../../../../shared/pipes/mx-time.pipe';

@Component({
  selector: 'app-event-card',
  imports: [MxTimePipe, ProbabilityBarComponent, MatchStatusComponent, ForecastOriginComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './event-card.component.html',
  styleUrl: './event-card.component.css',
})
export class EventCardComponent {
  readonly event = input.required<SportEvent>();
  readonly selected = input(false);
  /** Instante de referencia para "capturado hace…" (cuando llegó la cartelera). */
  readonly now = input(0);
  readonly eventSelect = output<string>();

  protected readonly help = EDGE_HELP;
  protected readonly tipId = computed(() => `edge-tip-${this.event().id}`);

  protected readonly state = computed(() => this.event().status.state);
  /** Aplazado, suspendido, cancelado o adjudicado: solo el estado, sin barras. */
  protected readonly off = computed(() => isOffState(this.state()));
  /** En juego o terminado: de dónde salen las probabilidades (guardadas antes, calculadas después o históricas). */
  protected readonly origin = computed(() => forecastOrigin(this.state(), this.event().hasPreMatchPrediction));

  protected readonly modelOk = computed(() => hasModel(this.event().probabilities));
  protected readonly marketOk = computed(() => hasMarket(this.event().probabilities));
  protected readonly showBars = computed(() => !this.off() && (this.modelOk() || this.marketOk()));

  /** Marcador visible junto a los equipos (en juego, terminado o adjudicado con marcador). */
  protected readonly score = computed(() => {
    const score = this.event().score;
    if (!score || this.state() === 'scheduled') return null;
    return { text: scoreText(score), home: score.home, away: score.away, note: regulationNote(score) };
  });

  /** Resultado al minuto 90, solo en partidos terminados. */
  protected readonly result = computed(() => {
    const score = this.event().score;
    return this.state() === 'finished' && score ? outcomeOf(score) : null;
  });

  /** Motivo en lenguaje claro si el modelo no predijo este partido. */
  protected readonly issue = computed(() => {
    if (this.off()) return null;
    const error = this.event().modelError;
    return error ? modelIssueText(error) : null;
  });

  protected readonly edgeLabel = computed(() => {
    const edge = largestEdge(this.event().probabilities);
    return edge ? edgeText(edge, this.event()) : null;
  });

  /** "Mercado: Pinnacle · capturado hace 6 h" o "Mercado: Pinnacle al cierre". */
  protected readonly marketText = computed(() => {
    const source = this.event().marketSource;
    return source && this.marketOk() ? `Mercado: ${marketSourceText(source, this.now() || Date.now())}` : null;
  });

  protected readonly outcomes = computed(() =>
    this.event().probabilities.map((p) => ({
      ...p,
      label: outcomeLabel(p.outcome, this.event()),
      result: p.outcome === this.result(),
    })),
  );

  /** Escape cierra la ayuda (WCAG 1.4.13). */
  protected blur(event: Event): void {
    (event.target as HTMLElement).blur();
  }
}
