/**
 * Configuración de entorno. `environment.development.ts` la reemplaza en `ng serve`
 * (ver fileReplacements en angular.json).
 */
export const environment = {
  /** URL base del backend analisis-dep-api. */
  apiUrl: 'http://localhost:3000/api',
  /**
   * Liga con la que abre la cartelera (Liga MX en API-Football). La fecha y la temporada
   * salen del backend: hoy si la liga juega, si no su próximo día con partidos.
   */
  defaultLeagueId: 262,
};
