/**
 * Configuración de entorno. `environment.development.ts` la reemplaza en `ng serve`
 * (ver fileReplacements en angular.json).
 */
export const environment = {
  /** URL base del backend analisis-dep-api. */
  apiUrl: 'http://localhost:3000/api',
  /** Liga por defecto (Liga MX en API-Football). */
  defaultLeagueId: 262,
  /**
   * El plan gratuito de la API solo cubre la temporada 2024 (2024/25 en Europa).
   * Las fechas de cada liga salen de su calendario (GET /api/fixtures).
   */
  season: 2024,
  /** Día con el que abre la cartelera; si la liga no juega ese día, se usa el día con partidos más cercano. */
  defaultDate: '2025-05-25',
};
