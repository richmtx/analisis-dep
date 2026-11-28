import { Pipe, PipeTransform } from '@angular/core';
import { toCompactMexicoDateTime } from '../../core/utils/date';

/** "27 nov · 19:28" en hora de México; agrega el año solo si no es el actual. */
@Pipe({ name: 'mxCompactDateTime' })
export class MxCompactDateTimePipe implements PipeTransform {
  transform(value: string | null | undefined): string {
    if (!value) return '—';
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? '—' : toCompactMexicoDateTime(date);
  }
}
