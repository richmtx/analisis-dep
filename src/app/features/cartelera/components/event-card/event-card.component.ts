import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { SportEvent } from '../../../../core/models';
import { edgeText, largestEdge, outcomeLabel } from '../../../../core/utils/edge';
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

  protected readonly edge = computed(() => largestEdge(this.event().probabilities));
  protected readonly edgeLabel = computed(() => {
    const edge = this.edge();
    return edge ? edgeText(edge, this.event()) : 'Sin datos de mercado';
  });

  protected readonly outcomes = computed(() =>
    this.event().probabilities.map((p) => ({ ...p, label: outcomeLabel(p.outcome, this.event()) })),
  );
}
