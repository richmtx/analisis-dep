import { updatedAgoText } from './date';

describe('updatedAgoText', () => {
  const now = Date.parse('2026-11-26T18:00:00Z');
  const ago = (minutes: number) => new Date(now - minutes * 60_000).toISOString();

  it('muestra minutos por debajo de una hora', () => {
    expect(updatedAgoText(ago(0), now)).toBe('actualizado hace un momento');
    expect(updatedAgoText(ago(5), now)).toBe('actualizado hace 5 min');
    expect(updatedAgoText(ago(59), now)).toBe('actualizado hace 59 min');
  });

  it('muestra horas por debajo de un día', () => {
    expect(updatedAgoText(ago(60), now)).toBe('actualizado hace 1 h');
    expect(updatedAgoText(ago(23 * 60 + 59), now)).toBe('actualizado hace 23 h');
  });

  it('muestra días por debajo de 30', () => {
    expect(updatedAgoText(ago(24 * 60), now)).toBe('actualizado hace 1 día');
    expect(updatedAgoText(ago(29 * 24 * 60), now)).toBe('actualizado hace 29 días');
  });

  it('muestra la fecha a partir de 30 días', () => {
    expect(updatedAgoText('2026-11-02T18:00:00Z', Date.parse('2026-12-10T18:00:00Z'))).toBe(
      'actualizado el 2 nov 2026',
    );
  });
});
