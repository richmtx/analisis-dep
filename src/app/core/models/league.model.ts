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
}

/** Partido del calendario (GET /api/fixtures). Solo se usan los campos necesarios para las fechas. */
export interface FixtureSummary {
  id: number;
  /** Inicio en ISO 8601 (UTC). */
  kickoffAt: string;
  status: string;
}
