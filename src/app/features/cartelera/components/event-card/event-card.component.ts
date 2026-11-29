import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { SportEvent } from '../../../../core/models';
import { hasModel, modelIssueText } from '../../../../core/utils/edge';
import {
  forecastOrigin,
  isOffState,
  outcomeOf,
  regulationNote,
  resultSentence,
  scoreText,
} from '../../../../core/utils/match-status';
import { ForecastOriginComponent } from '../../../../shared/components/forecast-origin/forecast-origin.component';
import { MatchStatusComponent } from '../../../../shared/components/match-status/match-status.component';
import { OutcomeBarComponent, toTriple } from '../../../../shared/components/outcome-bar/outcome-bar.component';
import { MxTimePipe } from '../../../../shared/pipes/mx-time.pipe';

/**
 * Tarjeta de partido de la cartelera, en tres partes:
 * 1. Hora (o marcador) con el estado, equipos y estadio.
 * 2. Una sola barra de tres segmentos con las probabilidades del modelo.
 * 3. Una línea de texto con el mercado. El detalle (desacuerdo, origen del mercado) va en el panel.
 */
@Component({
  selector: 'app-event-card',
  imports: [MxTimePipe, OutcomeBarComponent, MatchStatusComponent, ForecastOriginComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './event-card.component.html',
  styleUrl: './event-card.component.css',
})
export class EventCardComponent {
  readonly event = input.required<SportEvent>();
  readonly selected = input(false);
  /** Lo sigue enviando la lista; el "capturado hace…" ahora solo se muestra en el panel. */
  readonly now = input(0);
  readonly eventSelect = output<string>();

  protected readonly state = computed(() => this.event().status.state);
  /** Aplazado, suspendido, cancelado o adjudicado: solo el estado, sin barra. */
  protected readonly off = computed(() => isOffState(this.state()));
  /** Origen de las probabilidades: pronóstico previo, calculado después o histórico. */
  protected readonly origin = computed(() => {
    const ev = this.event();
    if (this.off() || !this.modelOk()) return null;
    if (ev.hasPreMatchPrediction === true) return 'saved' as const;
    return forecastOrigin(this.state(), ev.hasPreMatchPrediction)?.kind ?? null;
  });

  protected readonly modelOk = computed(() => hasModel(this.event().probabilities));

  /** Marcador en lugar de la hora cuando el partido ya empezó o terminó. */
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

  /** "Ganó Brentford" o "Empate". */
  protected readonly resultText = computed(() => {
    const r = this.result();
    return r ? resultSentence(r, this.event().home.name, this.event().away.name) : null;
  });

  /** Motivo en lenguaje claro si el modelo no predijo este partido. */
  protected readonly issue = computed(() => {
    const error = this.event().modelError;
    return error ? modelIssueText(error) : null;
  });

  protected readonly model = computed(() => toTriple(this.event().probabilities, (p) => p.model));
  protected readonly market = computed(() => toTriple(this.event().probabilities, (p) => p.market));

  /** "42 % · 25 % · 32 %". */
  protected readonly marketText = computed(() => {
    const m = this.market();
    if (!m) return null;
    return [m.home, m.draw, m.away].map((v) => `${Math.round(v * 100)} %`).join(' · ');
  });
}
