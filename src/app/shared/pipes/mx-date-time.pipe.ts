import { Pipe, PipeTransform } from '@angular/core';
import { toMexicoDateTime } from '../../core/utils/date';

/** "sáb 28 nov 2026 · 09:00" en America/Mexico_City a partir de un ISO con zona. */
@Pipe({ name: 'mxDateTime' })
export class MxDateTimePipe implements PipeTransform {
  transform(value: string | null | undefined): string {
    if (!value) return '—';
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? '—' : toMexicoDateTime(date);
  }
}
