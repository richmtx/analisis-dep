import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { RouterLink } from '@angular/router';
import { EventAnalysis, SportEvent } from '../../../../core/models';
import {
  disagreementText,
  EDGE_HELP,
  hasMarket,
  hasModel,
  largestEdge,
  modelIssueText,
  outcomeLabel,
  signed,
} from '../../../../core/utils/edge';
import { IndicatorCardComponent } from '../../../../shared/components/indicator-card/indicator-card.component';
import { OutcomeBarComponent, toTriple } from '../../../../shared/components/outcome-bar/outcome-bar.component';
import {
  forecastOrigin,
  isOffState,
  marketSourceText,
  outcomeOf,
  regulationNote,
  resultSentence,
  scoreText,
} from '../../../../core/utils/match-status';
import { ForecastOriginComponent } from '../../../../shared/components/forecast-origin/forecast-origin.component';
import { MatchStatusComponent } from '../../../../shared/components/match-status/match-status.component';
import { HeadToHeadComponent } from '../head-to-head/head-to-head.component';
import { RecentFormComponent } from '../recent-form/recent-form.component';
import { StatsComparisonComponent } from '../stats-comparison/stats-comparison.component';
import { MxDateTimePipe } from '../../../../shared/pipes/mx-date-time.pipe';
import { MxTimePipe } from '../../../../shared/pipes/mx-time.pipe';
import { liveAgoText } from '../../../../core/utils/date';
import { PctPipe } from '../../../../shared/pipes/pct.pipe';

interface Indicator {
  label: string;
  value: string;
}

@Component({
  selector: 'app-analysis-panel',
  imports: [
    RouterLink,
    MxTimePipe,
    MxDateTimePipe,
    PctPipe,
    OutcomeBarComponent,
    IndicatorCardComponent,
    RecentFormComponent,
    HeadToHeadComponent,
    StatsComparisonComponent,
    MatchStatusComponent,
    ForecastOriginComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './analysis-panel.component.html',
  styleUrl: './analysis-panel.component.css',
})
export class AnalysisPanelComponent {
  readonly event = input.required<SportEvent | null>();
  readonly analysis = input.required<EventAnalysis | null>();
  readonly loading = input(false);
  readonly error = input<string | null>(null);
  /** Instante de referencia para "capturado hace…" (cuando llegó la cartelera). */
  readonly now = input(0);
  /** Reloj de la página (avanza cada 5 s en el navegador). */
  readonly clock = input(0);
  readonly retry = output<void>();
  /** Liga y fecha de la cartelera: la página del partido las usa para su encabezado y para volver. */
  readonly leagueId = input<number | null>(null);
  readonly date = input<string | null>(null);

  protected readonly detailParams = computed(() => {
    const liga = this.leagueId();
    const fecha = this.date();
    return liga != null && fecha ? { liga, fecha } : {};
  });

  /** "actualizado hace 30 s", solo con el partido en juego. */
  protected readonly liveNote = computed(() => {
    const ev = this.event();
    if (ev?.status.state !== 'live') return null;
    const at = ev.liveUpdatedAt ?? this.now();
    return at ? liveAgoText(at, Math.max(this.clock(), this.now())) : null;
  });

  protected readonly signed = signed;
  protected readonly edgeHelp = EDGE_HELP;

  protected readonly modelOk = computed(() => hasModel(this.event()?.probabilities ?? []));
  protected readonly marketOk = computed(() => hasMarket(this.event()?.probabilities ?? []));
  protected readonly off = computed(() => {
    const state = this.event()?.status.state;
    return !!state && isOffState(state);
  });
  /** Origen de las probabilidades si el partido ya empezó; null si no. */
  protected readonly origin = computed(() => {
    const ev = this.event();
    return ev ? forecastOrigin(ev.status.state, ev.hasPreMatchPrediction) : null;
  });

  /** Marca pequeña: "Pronóstico previo", "Calculado después…" o "Datos históricos". */
  protected readonly originKind = computed(() => {
    const ev = this.event();
    if (!ev || this.off() || !this.modelOk()) return null;
    if (ev.hasPreMatchPrediction === true) return 'saved' as const;
    return this.origin()?.kind ?? null;
  });

  protected readonly score = computed(() => {
    const ev = this.event();
    if (!ev?.score || ev.status.state === 'scheduled') return null;
    return { text: scoreText(ev.score), home: ev.score.home, away: ev.score.away, note: regulationNote(ev.score) };
  });

  /** Resultado al minuto 90, solo en partidos terminados. */
  protected readonly result = computed(() => {
    const ev = this.event();
    return ev?.status.state === 'finished' && ev.score ? outcomeOf(ev.score) : null;
  });

  /** Origen del mercado con su detalle: casas, captura y margen retirado. */
  protected readonly market = computed(() => {
    const source = this.analysis()?.marketSource ?? this.event()?.marketSource ?? null;
    if (!source || !this.marketOk()) return null;
    const parts: string[] = [];
    if (source.kind === 'closing') parts.push('Cuota de cierre, justo antes del inicio');
    else if (source.bookmakersCount > 1) parts.push(`Promedio de ${source.bookmakersCount} casas de apuestas`);
    else parts.push('Última captura antes del inicio');
    if (source.margin != null) parts.push(`margen de la casa retirado: ${(source.margin * 100).toFixed(1)} %`);
    return {
      text: marketSourceText(source, this.now() || Date.now()),
      capturedAt: source.kind === 'snapshot' ? source.capturedAt : null,
      detail: parts.join(' · '),
    };
  });

  /** Motivo en lenguaje claro si el modelo no predijo este partido. */
  protected readonly issue = computed(() => {
    const error = this.analysis()?.modelError ?? this.event()?.modelError;
    return error ? modelIssueText(error) : null;
  });

  /** Probabilidades del modelo Elo (secundario) en porcentaje entero. */
  protected readonly elo = computed(() => {
    const elo = this.analysis()?.elo;
    if (!elo) return null;
    const pct = (v: number) => Math.round(v * 100);
    return { home: pct(elo.home), draw: pct(elo.draw), away: pct(elo.away) };
  });

  protected readonly model = computed(() => toTriple(this.event()?.probabilities ?? [], (p) => p.model));
  protected readonly marketProbs = computed(() => toTriple(this.event()?.probabilities ?? [], (p) => p.market));

  /** "Ganó Brentford" o "Empate". */
  protected readonly resultText = computed(() => {
    const ev = this.event();
    const r = this.result();
    return ev && r ? resultSentence(r, ev.home.name, ev.away.name) : null;
  });

  /** "El modelo da a Manchester United 5 puntos menos que el mercado." */
  protected readonly disagreement = computed(() => {
    const ev = this.event();
    if (!ev || !this.modelOk() || !this.marketOk()) return null;
    const edge = largestEdge(ev.probabilities);
    return edge ? disagreementText(edge, ev) : null;
  });

  /** Intervalo de confianza del modelo en texto: "Brentford 35–49 % · Empate 20–30 % · …". */
  protected readonly intervals = computed(() => {
    const ev = this.event();
    const a = this.analysis();
    if (!ev || !a?.intervals?.length || !this.modelOk()) return null;
    const pct = (v: number) => Math.round(v * 100);
    const name = { home: ev.home.name, draw: 'Empate', away: ev.away.name };
    const parts = (['home', 'draw', 'away'] as const)
      .map((k) => a.intervals!.find((i) => i.outcome === k))
      .filter((i) => !!i)
      .map((i) => `${name[i.outcome]} ${pct(i.low)}–${pct(i.high)} %`);
    return { level: Math.round((a.confidenceLevel ?? 0.8) * 100), text: parts.join(' · ') };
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
    if (!ev || !a?.keyFactors) return [];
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
