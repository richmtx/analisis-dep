/** Temporada resumida: "2026/27", "Apertura 2026", "Apertura 2025 / Clausura 2026". */
export interface SeasonRef {
  /** Año de inicio (2026 = 2026/27 o Apertura 2026). */
  year: number;
  /** Etiqueta para mostrar, tal como la manda el backend. */
  label: string;
  isCurrent: boolean;
}

/** Liga del catálogo del backend (GET /api/leagues). */
export interface League {
  /** Id de la liga en API-Football (262 = Liga MX, 39 = Premier League…). */
  apiFootballId: number;
  /** Nombre en español. */
  name: string;
  /** País en español. */
  country: string;
  /** Código corto ("MX", "EPL"). */
  code: string;
  /** URL del logo. El backend aún no lo envía; si llega, se muestra. */
  logo?: string | null;
  /** Temporada en curso; null si la liga está entre temporadas. */
  currentSeason: (SeasonRef & { startDate: string; endDate: string }) | null;
  /** Próximo día con partidos por jugar o en juego (hora de México); null si no hay. */
  nextMatchDay: { date: string; firstKickoffAt: string } | null;
}

/** Temporada guardada de una liga (GET /api/leagues/:id/seasons). */
export interface SeasonView extends SeasonRef {
  /** YYYY-MM-DD. */
  startDate: string;
  endDate: string;
  fixtures: number;
  /** Días con partidos en hora de México (YYYY-MM-DD), ascendentes. */
  matchDays: string[];
}
