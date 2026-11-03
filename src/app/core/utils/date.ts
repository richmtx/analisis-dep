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

/** ¿Es una fecha YYYY-MM-DD válida? */
export function isIsoDate(value: string | null | undefined): value is string {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  return addDays(value, 0) === value;
}

/** Días distintos (YYYY-MM-DD, hora de México) de una lista de instantes, en orden. */
export function uniqueMexicoDates(instants: string[]): string[] {
  return [...new Set(instants.map(toMexicoDate))].sort();
}

/**
 * Día de `days` (ordenados) más cercano a `target`. Si `target` está en la lista, es él mismo;
 * en empate gana el posterior. null si la lista está vacía.
 */
export function nearestDate(days: readonly string[], target: string): string | null {
  if (!days.length) return null;
  const t = Date.parse(target);
  let best = days[0];
  for (const day of days) {
    const diff = Math.abs(Date.parse(day) - t);
    const bestDiff = Math.abs(Date.parse(best) - t);
    if (diff < bestDiff || (diff === bestDiff && day > best)) best = day;
  }
  return best;
}
