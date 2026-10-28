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
import { ProbabilityBarComponent } from '../../../../shared/components/probability-bar/probability-bar.component';
import { MxTimePipe } from '../../../../shared/pipes/mx-time.pipe';

@Component({
  selector: 'app-event-card',
  imports: [MxTimePipe, ProbabilityBarComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './event-card.component.html',
  styleUrl: './event-card.component.css',
})
export class EventCardComponent {
  readonly event = input.required<SportEvent>();
  readonly selected = input(false);
  readonly eventSelect = output<string>();

  protected readonly help = EDGE_HELP;
  protected readonly tipId = computed(() => `edge-tip-${this.event().id}`);

  protected readonly modelOk = computed(() => hasModel(this.event().probabilities));
  protected readonly marketOk = computed(() => hasMarket(this.event().probabilities));

  /** Motivo en lenguaje claro si el modelo no predijo este partido. */
  protected readonly issue = computed(() => {
    const error = this.event().modelError;
    return error ? modelIssueText(error) : null;
  });

  protected readonly edgeLabel = computed(() => {
    const edge = largestEdge(this.event().probabilities);
    return edge ? edgeText(edge, this.event()) : null;
  });

  protected readonly outcomes = computed(() =>
    this.event().probabilities.map((p) => ({ ...p, label: outcomeLabel(p.outcome, this.event()) })),
  );

  /** Escape cierra la ayuda (WCAG 1.4.13). */
  protected blur(event: Event): void {
    (event.target as HTMLElement).blur();
  }
}
