import { afterNextRender, DestroyRef, ElementRef, inject, signal, Signal } from '@angular/core';

/**
 * Ancho real (px) del elemento anfitrión de una gráfica, para dibujar el SVG a escala 1:1:
 * la gráfica llena el ancho disponible y el texto conserva su tamaño, sin estirarse.
 * En el servidor (y hasta el primer render) vale `fallback`; el SVG lleva su altura fija,
 * así que medir no cambia la altura de la página (sin saltos de diseño).
 * Debe llamarse en el contexto de inyección del componente.
 */
export function chartWidth(fallback: number, min = 260): Signal<number> {
  const host = inject(ElementRef<HTMLElement>);
  const width = signal(fallback);
  const destroyRef = inject(DestroyRef);
  afterNextRender(() => {
    const el = host.nativeElement as HTMLElement;
    const set = (w: number) => {
      const next = Math.max(min, Math.floor(w));
      if (next !== width()) width.set(next);
    };
    set(el.clientWidth);
    if (typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver((entries) => set(entries[0].contentRect.width));
    ro.observe(el);
    destroyRef.onDestroy(() => ro.disconnect());
  });
  return width;
}
