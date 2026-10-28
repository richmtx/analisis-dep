/**
 * Configuración de entorno. `environment.development.ts` la reemplaza en `ng serve`
 * (ver fileReplacements en angular.json).
 */
export const environment = {
  /** URL base del backend analisis-dep-api. */
  apiUrl: 'http://localhost:3000/api',
  /** Liga MX en API-Football. */
  leagueId: 262,
  /**
   * El plan gratuito de la API solo cubre la temporada 2024 (julio de 2024 a mayo de 2025).
   * La cartelera abre en este día y la navegación se limita a ese rango.
   */
  defaultDate: '2025-05-25',
  seasonStart: '2024-07-01',
  seasonEnd: '2025-05-31',
  seasonLabel: 'Liga MX 2024',
};
