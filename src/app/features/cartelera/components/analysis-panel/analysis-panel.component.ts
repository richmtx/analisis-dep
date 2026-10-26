import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { EventAnalysis, SportEvent } from '../../../../core/models';
import { outcomeLabel, outcomeLongLabel, signed } from '../../../../core/utils/edge';
import { FormChipComponent } from '../../../../shared/components/form-chip/form-chip.component';
import { IndicatorCardComponent } from '../../../../shared/components/indicator-card/indicator-card.component';
import { ProbabilityBarComponent } from '../../../../shared/components/probability-bar/probability-bar.component';
import { MxTimePipe } from '../../../../shared/pipes/mx-time.pipe';
import { PctPipe } from '../../../../shared/pipes/pct.pipe';

interface Indicator {
  label: string;
  value: string;
}

@Component({
  selector: 'app-analysis-panel',
  imports: [MxTimePipe, PctPipe, ProbabilityBarComponent, IndicatorCardComponent, FormChipComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './analysis-panel.component.html',
  styleUrl: './analysis-panel.component.css',
})
export class AnalysisPanelComponent {
  readonly event = input.required<SportEvent | null>();
  readonly analysis = input.required<EventAnalysis | null>();
  readonly loading = input(false);

  protected readonly signed = signed;

  protected readonly outcomes = computed(() => {
    const ev = this.event();
    if (!ev) return [];
    const intervals = this.analysis()?.intervals ?? [];
    return ev.probabilities.map((p) => ({
      ...p,
      label: outcomeLongLabel(p.outcome, ev),
      ci: intervals.find((i) => i.outcome === p.outcome) ?? null,
    }));
  });

  protected readonly indicators = computed<Indicator[]>(() => {
    const a = this.analysis();
    if (!a) return [];
    const items: Indicator[] = [];
    if (a.expected) {
      items.push({ label: a.expected.label, value: `${a.expected.home.toFixed(1)} – ${a.expected.away.toFixed(1)}` });
    }
    for (const p of a.propositions.slice(0, 3 - items.length)) {
      items.push({ label: p.label, value: `${Math.round(p.probability * 100)}%` });
    }
    return items;
  });

  protected readonly factors = computed(() => {
    const ev = this.event();
    const a = this.analysis();
    if (!ev || !a) return [];
    return [...a.keyFactors]
      .sort((x, y) => Math.abs(y.impact) - Math.abs(x.impact))
      .map((f) => ({ ...f, target: outcomeLabel(f.outcome, ev) }));
  });

  /** null cuando no hay fuente de bajas: la plantilla muestra "Sin datos". */
  protected readonly absences = computed(() => {
    const ev = this.event();
    const a = this.analysis();
    if (!ev || !a?.absences) return null;
    return a.absences.map((b) => ({ ...b, team: b.side === 'home' ? ev.home.name : ev.away.name }));
  });
}
