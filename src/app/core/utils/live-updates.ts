import { DOCUMENT, isPlatformBrowser } from '@angular/common';
import { DestroyRef, effect, inject, NgZone, PLATFORM_ID, Signal, signal, untracked } from '@angular/core';

/** Cada cuánto se vuelven a pedir datos en vivo. */
export const LIVE_POLL_MS = 60_000;
/** Cada cuánto avanza el reloj de "actualizado hace…" (pasos de 5 s). */
export const LIVE_CLOCK_MS = 5_000;

export interface LiveClock {
  /** Hora actual; avanza cada 5 s solo con la pestaña visible y solo en el navegador. */
  clock: Signal<number>;
  /** false con la pestaña del navegador oculta. */
  visible: Signal<boolean>;
}

/**
 * Reloj de la página y visibilidad de la pestaña. Debe llamarse en un contexto de inyección
 * (constructor o inicializador de campo). En el servidor (SSR) no arranca ningún temporizador.
 * Los temporizadores corren fuera de la zona de Angular para no retrasar la hidratación;
 * los signals siguen actualizando la vista. Todo se detiene al destruirse el componente.
 */
export function liveClock(): LiveClock {
  const clock = signal(Date.now());
  const visible = signal(true);
  if (!isPlatformBrowser(inject(PLATFORM_ID))) return { clock, visible };

  const doc = inject(DOCUMENT);
  const zone = inject(NgZone);
  visible.set(doc.visibilityState !== 'hidden');
  const onVisibility = () => {
    visible.set(doc.visibilityState !== 'hidden');
    clock.set(Date.now());
  };
  doc.addEventListener('visibilitychange', onVisibility);
  inject(DestroyRef).onDestroy(() => doc.removeEventListener('visibilitychange', onVisibility));

  effect((onCleanup) => {
    if (!visible()) return;
    const id = zone.runOutsideAngular(() => setInterval(() => clock.set(Date.now()), LIVE_CLOCK_MS));
    onCleanup(() => clearInterval(id));
  });

  return { clock: clock.asReadonly(), visible: visible.asReadonly() };
}

/**
 * Vuelve a pedir datos cada 60 s mientras `active()` sea true y la pestaña esté visible.
 * Al activarse (o al volver a la pestaña) con datos de hace más de 60 s, actualiza en ese
 * momento. Solo en el navegador; se detiene al destruirse el componente.
 */
export function pollWhile(opts: {
  active: Signal<boolean>;
  visible: Signal<boolean>;
  /** Instante (ms) en que llegaron los datos en pantalla. */
  lastUpdate: () => number;
  refresh: () => void;
  intervalMs?: number;
}): void {
  if (!isPlatformBrowser(inject(PLATFORM_ID))) return;
  const zone = inject(NgZone);
  const every = opts.intervalMs ?? LIVE_POLL_MS;
  effect((onCleanup) => {
    if (!opts.visible() || !opts.active()) return;
    untracked(() => {
      if (Date.now() - opts.lastUpdate() >= every) opts.refresh();
    });
    const id = zone.runOutsideAngular(() => setInterval(() => opts.refresh(), every));
    onCleanup(() => clearInterval(id));
  });
}
