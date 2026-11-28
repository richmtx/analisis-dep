import { MarketSource } from '../models';
import { openingDay } from '../state/board.store';
import { toCompactMexicoDateTime, toLongMexicoDate, toMexicoDateTime } from './date';
import { forecastOrigin, marketSourceText, outcomeOf, regulationNote } from './match-status';

describe('openingDay', () => {
  const days = ['2026-11-21', '2026-11-27', '2026-11-28', '2026-12-05'];

  it('abre hoy si la liga tiene partidos hoy', () => {
    expect(openingDay(days, { nextMatchDay: { date: '2026-11-28', firstKickoffAt: '' } }, '2026-11-27')).toBe('2026-11-27');
  });

  it('si hoy no hay partidos, abre el próximo día con partidos del backend', () => {
    expect(openingDay(days, { nextMatchDay: { date: '2026-11-28', firstKickoffAt: '' } }, '2026-11-24')).toBe('2026-11-28');
  });

  it('sin próximo día del backend, usa el siguiente o el más cercano guardado', () => {
    expect(openingDay(days, { nextMatchDay: null }, '2026-11-24')).toBe('2026-11-27');
    expect(openingDay(days, { nextMatchDay: null }, '2027-01-10')).toBe('2026-12-05');
  });
});

describe('marketSourceText', () => {
  const now = Date.parse('2026-11-28T08:00:00Z');
  const source = (over: Partial<MarketSource>): MarketSource => ({
    kind: 'snapshot',
    bookmaker: 'pinnacle',
    label: 'Pinnacle',
    capturedAt: '2026-11-28T02:00:00Z',
    bookmakersCount: 1,
    margin: 0.03,
    ...over,
  });

  it('temporada actual: casa y antigüedad de la captura', () => {
    expect(marketSourceText(source({}), now)).toBe('Pinnacle · capturado hace 6 h');
    expect(marketSourceText(source({ bookmaker: 'average', label: 'Promedio de 13 casas', bookmakersCount: 13 }), now)).toBe(
      'Promedio de 13 casas · capturado hace 6 h',
    );
  });

  it('temporadas pasadas: cuota de cierre', () => {
    expect(marketSourceText(source({ kind: 'closing', label: 'Pinnacle al cierre', capturedAt: null }), now)).toBe(
      'Pinnacle al cierre',
    );
  });
});

describe('marcador', () => {
  it('el resultado se decide al minuto 90', () => {
    const aet = { home: 2, away: 1, fulltime: { home: 1, away: 1 } };
    expect(outcomeOf(aet)).toBe('draw');
    expect(regulationNote(aet)).toBe('90 min: 1–1');
    expect(regulationNote({ home: 3, away: 1, fulltime: { home: 3, away: 1 } })).toBeNull();
  });
});

describe('fechas largas', () => {
  it('formatea en hora de México sin "de" ni puntos', () => {
    expect(toLongMexicoDate('2026-11-28T15:00:00Z')).toBe('sáb 28 nov 2026');
    expect(toMexicoDateTime('2026-11-29T01:00:00Z')).toBe('sáb 28 nov 2026 · 19:00');
  });
});

describe('fechas compactas de la bitácora', () => {
  it('omite el año si es el actual y lo agrega si no', () => {
    expect(toCompactMexicoDateTime('2026-11-28T01:28:00Z', '2026-11-27')).toBe('27 nov · 19:28');
    expect(toCompactMexicoDateTime('2025-04-26T15:00:00Z', '2026-11-27')).toBe('26 abr 2025 · 09:00');
  });
});

describe('forecastOrigin', () => {
  it('por jugar: sin marca de origen', () => {
    expect(forecastOrigin('scheduled', true)).toBeNull();
  });

  it('terminado con pronóstico guardado', () => {
    expect(forecastOrigin('finished', true)).toEqual({ kind: 'saved', title: 'Probabilidades antes del partido' });
  });

  it('terminado sin pronóstico guardado (temporada actual) o de temporada pasada', () => {
    expect(forecastOrigin('finished', false)?.kind).toBe('computed');
    expect(forecastOrigin('finished', null)?.kind).toBe('historic');
    expect(forecastOrigin('live', false)?.title).toBe('Probabilidades calculadas con datos previos');
  });
});
