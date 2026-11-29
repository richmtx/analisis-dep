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

/** Une listas de días YYYY-MM-DD sin repetidos y en orden ascendente. */
export function mergeDays(lists: readonly (readonly string[])[]): string[] {
  return [...new Set(lists.flat())].sort();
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

const shortDateFormat = new Intl.DateTimeFormat('es-MX', {
  timeZone: APP_TIME_ZONE,
  day: 'numeric',
  month: 'short',
  year: 'numeric',
});

/** "2 nov 2026" en hora de México (sin el punto de abreviatura que agregan algunos motores). */
export function toShortMexicoDate(value: Date | string): string {
  return shortDateFormat.format(typeof value === 'string' ? new Date(value) : value).replace(/\./g, '');
}

/**
 * Antigüedad legible: "hace un momento", "hace 5 min", "hace 3 h", "hace 2 días";
 * a partir de 30 días, la fecha: "el 2 nov 2026".
 */
export function agoText(instant: string, now: number): string {
  const minutes = Math.max(0, Math.floor((now - Date.parse(instant)) / 60_000));
  if (minutes < 1) return 'hace un momento';
  if (minutes < 60) return `hace ${minutes} min`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `hace ${hours} h`;
  const days = Math.floor(hours / 24);
  if (days < 30) return `hace ${days} ${days === 1 ? 'día' : 'días'}`;
  return `el ${toShortMexicoDate(instant)}`;
}

/** "actualizado hace 5 min", "actualizado el 2 nov 2026"… */
export function updatedAgoText(updatedAt: string, now: number): string {
  return `actualizado ${agoText(updatedAt, now)}`;
}

/**
 * Nota corta para datos en vivo, en pasos de 5 s para que no parpadee cada segundo:
 * "actualizado hace un momento", "actualizado hace 30 s", "actualizado hace 2 min".
 */
export function liveAgoText(updatedAt: string | number, now: number): string {
  const at = typeof updatedAt === 'number' ? updatedAt : Date.parse(updatedAt);
  const seconds = Math.max(0, Math.floor((now - at) / 1000));
  if (seconds < 5) return 'actualizado hace un momento';
  if (seconds < 60) return `actualizado hace ${Math.floor(seconds / 5) * 5} s`;
  if (seconds < 3600) return `actualizado hace ${Math.floor(seconds / 60)} min`;
  return `actualizado ${agoText(new Date(at).toISOString(), now)}`;
}

const dateTimeFormat = new Intl.DateTimeFormat('es-MX', {
  timeZone: APP_TIME_ZONE,
  weekday: 'short',
  day: 'numeric',
  month: 'short',
  year: 'numeric',
});

/** "sáb 28 nov 2026" en hora de México (sin "de", puntos ni comas que agregan algunos motores). */
export function toLongMexicoDate(value: Date | string): string {
  const parts = dateTimeFormat.formatToParts(typeof value === 'string' ? new Date(value) : value);
  const part = (type: Intl.DateTimeFormatPartTypes) =>
    (parts.find((p) => p.type === type)?.value ?? '').replace(/[.,]/g, '');
  return `${part('weekday')} ${part('day')} ${part('month')} ${part('year')}`;
}

/** "sáb 28 nov 2026 · 09:00" en hora de México. */
export function toMexicoDateTime(value: Date | string): string {
  return `${toLongMexicoDate(value)} · ${toMexicoTime(value)}`;
}

const compactFormat = new Intl.DateTimeFormat('es-MX', {
  timeZone: APP_TIME_ZONE,
  day: 'numeric',
  month: 'short',
  year: 'numeric',
});

/**
 * Fecha y hora compactas en hora de México: "27 nov · 19:28"; con año solo si no es el
 * año actual: "26 abr 2025 · 09:00".
 */
export function toCompactMexicoDateTime(value: Date | string, today = todayInMexico()): string {
  const date = typeof value === 'string' ? new Date(value) : value;
  const parts = compactFormat.formatToParts(date);
  const part = (type: Intl.DateTimeFormatPartTypes) =>
    (parts.find((p) => p.type === type)?.value ?? '').replace(/[.,]/g, '');
  const year = part('year');
  const day = `${part('day')} ${part('month')}${year === today.slice(0, 4) ? '' : ` ${year}`}`;
  return `${day} · ${toMexicoTime(date)}`;
}

/** Solo la fecha compacta en hora de México: "27 nov"; con año si no es el actual: "12 abr 2025". */
export function toCompactMexicoDate(value: Date | string, today = todayInMexico()): string {
  return toCompactMexicoDateTime(value, today).split(' · ')[0];
}
