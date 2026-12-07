/**
 * GET /api/performance?league=…: página "Desempeño del modelo".
 * `historical` viene del servicio de modelos con nombres en español tal cual; todo lo que
 * llega de ahí se marca como opcional y se lee con cuidado (puede cambiar de forma).
 */

// ------------------------------------------------------------- histórico

export interface HistScores {
  partidos: number;
  log_loss: number | null;
  brier: number | null;
  acierto: number | null;
}

/** Diferencia modelo − mercado con intervalo de confianza del 95 % (bootstrap). */
export interface HistDiff {
  media: number | null;
  desde: number | null;
  hasta: number | null;
  /** Fracción de remuestreos en los que el modelo fue mejor. */
  prob_modelo_mejor?: number | null;
}

export interface HistCalibrationBin {
  rango: string;
  desde?: number;
  hasta?: number;
  casos: number;
  prob_media: number | null;
  frecuencia_real: number | null;
}

/** seleccion = 2023 (se eligieron los parámetros), prueba = 2024, prueba_final = 2025. */
export type SeasonRole = 'seleccion' | 'prueba' | 'prueba_final' | string;

export interface HistSeason {
  temporada: number;
  rol: SeasonRole;
  prueba_final?: boolean;
  rol_texto?: string;
  partidos: number;
  partidos_con_mercado: number;
  excluidos?: { promocion_o_desempate?: number; sin_momios_de_cierre?: number };
  /** Modelo y mercado sobre los mismos partidos (los que tienen momio de cierre). */
  modelo?: HistScores;
  mercado?: HistScores;
  diferencia?: { log_loss?: HistDiff; brier?: HistDiff };
  modelo_todos_los_partidos?: HistScores;
  calibracion?: { modelo?: HistCalibrationBin[]; mercado?: HistCalibrationBin[] };
}

export interface HistOneXTwoBlock {
  liga: string;
  api_football_id?: number;
  temporadas: HistSeason[];
}

export interface HistDifferentFavorite {
  partidos: number;
  tuvo_razon_modelo: number;
  tuvo_razon_mercado: number;
  ninguno: number;
}

export interface HistDisagreementGroup {
  id: string;
  etiqueta: string;
  desde: number;
  hasta: number | null;
  partidos: number;
  acierto_modelo: number | null;
  acierto_mercado: number | null;
  log_loss_modelo?: number | null;
  log_loss_mercado?: number | null;
  favorito_distinto?: HistDifferentFavorite;
}

export interface HistDisagreementBlock {
  liga: string;
  partidos: number;
  grupos: HistDisagreementGroup[];
  favorito_distinto?: HistDifferentFavorite;
  desacuerdo_medio_puntos?: number | null;
}

export interface HistDisagreementPeriod {
  temporadas: number[];
  ligas?: Record<string, HistDisagreementBlock>;
  /** Solo sin filtro de liga. */
  total?: HistDisagreementBlock;
}

export interface HistNewMarketLeague {
  liga: string;
  aprobado: boolean;
  motivos?: string[];
  partidos: number;
  log_loss?: { modelo: number | null; referencia: number | null; diferencia?: HistDiff };
  brier?: { modelo: number | null; referencia: number | null; diferencia?: HistDiff };
  distribucion?: {
    log_loss_modelo: number | null;
    log_loss_referencia: number | null;
    diferencia?: HistDiff;
  };
  lineas?: {
    linea: string;
    etiqueta: string;
    frecuencia_real: number | null;
    prob_media_modelo: number | null;
    prob_media_referencia: number | null;
  }[];
  calibracion?: { modelo?: HistCalibrationBin[]; referencia?: HistCalibrationBin[] };
}

export interface HistNewMarket {
  id: string;
  nombre: string;
  ligas: Record<string, HistNewMarketLeague>;
}

export interface HistoricalPerformance {
  temporadas?: number[];
  prueba_final?: number;
  notas_temporadas?: string;
  ligas?: { api_football_id: number; liga: string }[];
  uno_x_dos?: {
    modelo?: string;
    mercado?: string;
    ligas?: Record<string, HistOneXTwoBlock>;
    /** Solo sin filtro de liga. */
    todas_las_ligas?: HistOneXTwoBlock;
  };
  desacuerdo?: {
    medida?: string;
    nota?: string;
    grupos?: { id: string; etiqueta: string; desde: number; hasta: number | null }[];
    periodos?: Record<string, HistDisagreementPeriod>;
  };
  mercados_nuevos?: {
    temporada?: number;
    referencia?: string;
    aprobados?: number;
    combinaciones?: number;
    nota_brier?: string;
    mercados?: HistNewMarket[];
  };
  definiciones?: Record<string, { titulo: string; texto: string }>;
  avisos?: string[];
}

// ------------------------------------------------------------- live

export interface LiveScores {
  matches: number;
  favoriteHits: number;
  accuracy: number | null;
  logLoss: number | null;
  brier: number | null;
}

export interface LiveBlock {
  graded: number;
  withMarket: number;
  withoutMarket: number;
  model: LiveScores;
  market: LiveScores;
  /** modelo − mercado: en log loss y Brier, negativo favorece al modelo. */
  difference: { logLoss: number | null; brier: number | null; accuracy: number | null };
  modelAllMatches: LiveScores;
  lowSample: boolean;
  warning: string | null;
}

export interface LiveWeekPoint {
  weekStart: string;
  weekEnd: string;
  week: LiveBlock;
  cumulative: LiveBlock;
}

export interface LiveDifferentFavorite {
  matches: number;
  modelRight: number;
  marketRight: number;
  neither: number;
}

export interface LiveDisagreementGroup {
  id: string;
  label: string;
  from: number;
  to: number | null;
  matches: number;
  accuracy: { model: number | null; market: number | null };
  logLoss: { model: number | null; market: number | null };
  differentFavorite: LiveDifferentFavorite;
}

export interface LiveCalibrationBin {
  range: string;
  from: number;
  to: number;
  cases: number;
  meanProbability: number | null;
  observedFrequency: number | null;
}

export interface HistoricalStatus {
  available: boolean;
  stale: boolean;
  reason: string | null;
  fetchedAt: string | null;
  lastAttemptAt: string | null;
  refreshEveryHours: number;
}

export interface PerformanceResponse {
  filters: { league: number | null };
  generatedAt: string;
  historical: HistoricalPerformance | null;
  historicalStatus: HistoricalStatus;
  live: {
    since: string | null;
    forecasts: number;
    graded: number;
    withMarket: number;
    withoutMarket: number;
    pending: number;
    excluded: number;
    minMatches: number;
    lowSample: boolean;
    warning: string | null;
    total: LiveBlock;
    leagues: ({ league: { id: number; name: string } } & LiveBlock)[];
    weekly: { timeZone: string; weeks: LiveWeekPoint[] };
    disagreement: {
      matches: number;
      groups: LiveDisagreementGroup[];
      differentFavorite: LiveDifferentFavorite;
      meanPoints: number | null;
    };
    calibration: { matches: number; model: LiveCalibrationBin[]; market: LiveCalibrationBin[] };
    marketsSummary: { url: string; note: string };
  };
  definitions: Partial<Record<string, { title: string; text: string }>>;
}
