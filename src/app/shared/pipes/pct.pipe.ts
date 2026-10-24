import { Pipe, PipeTransform } from '@angular/core';

/** Convierte una probabilidad (0 a 1) en porcentaje entero: 0.523 → "52%". */
@Pipe({ name: 'pct' })
export class PctPipe implements PipeTransform {
  transform(value: number | null | undefined): string {
    if (value == null || Number.isNaN(value)) return '—';
    return `${Math.round(value * 100)}%`;
  }
}
