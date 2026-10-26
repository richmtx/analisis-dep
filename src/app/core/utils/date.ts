/** Zona en la que se muestran todas las fechas y horas. La API entrega UTC. */
export const APP_TIME_ZONE = 'America/Mexico_City';

const isoDateFormat = new Intl.DateTimeFormat('en-CA', {
  timeZone: APP_TIME_ZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

const timeFormat = new Intl.DateTimeFormat('es-MX', {
  timeZone: APP_TIME_ZONE,
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
});

/** Día (YYYY-MM-DD) en hora de México de un instante. "2025-05-26T01:00:00+00:00" → "2025-05-25". */
export function toMexicoDate(value: Date | string): string {
  return isoDateFormat.format(typeof value === 'string' ? new Date(value) : value);
}

/** Hora HH:mm en hora de México. "2025-05-26T01:00:00+00:00" → "19:00". */
export function toMexicoTime(value: Date | string): string {
  return timeFormat.format(typeof value === 'string' ? new Date(value) : value);
}

/** Fecha de hoy en hora de México (YYYY-MM-DD). */
export function todayInMexico(): string {
  return toMexicoDate(new Date());
}

/** Suma días a una fecha YYYY-MM-DD. Opera en UTC para no depender de la zona del equipo. */
export function addDays(isoDate: string, days: number): string {
  const [y, m, d] = isoDate.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d + days)).toISOString().slice(0, 10);
}
