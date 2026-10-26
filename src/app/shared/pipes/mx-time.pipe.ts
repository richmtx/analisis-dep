import { Pipe, PipeTransform } from '@angular/core';
import { toMexicoTime } from '../../core/utils/date';

/** Hora HH:mm en America/Mexico_City a partir de un ISO con zona (la API entrega UTC). */
@Pipe({ name: 'mxTime' })
export class MxTimePipe implements PipeTransform {
  transform(value: string | null | undefined): string {
    if (!value) return '—';
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? '—' : toMexicoTime(date);
  }
}
