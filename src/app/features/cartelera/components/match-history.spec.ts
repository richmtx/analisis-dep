import { TestBed } from '@angular/core/testing';
import { AllCompetitionsFormEntry, Competitor, HeadToHead, StatsAverage } from '../../../core/models';
import { competitionAbbr, competitionAbbrs } from '../../../core/utils/competition';
import { HeadToHeadComponent } from './head-to-head/head-to-head.component';
import { RecentFormComponent } from './recent-form/recent-form.component';
import { StatsComparisonComponent } from './stats-comparison/stats-comparison.component';

const america: Competitor = { id: '10', name: 'América', shortName: 'AME' };
const monterrey: Competitor = { id: '20', name: 'Monterrey', shortName: 'MON' };

const text = (el: HTMLElement) => el.textContent!.replace(/\s+/g, ' ').trim();

describe('competitionAbbr', () => {
  it('abrevia con iniciales y conserva siglas cortas', () => {
    expect(competitionAbbr('Premier League')).toBe('PL');
    expect(competitionAbbr('Liga MX')).toBe('LMX');
    expect(competitionAbbr('FA Cup')).toBe('FAC');
    expect(competitionAbbr('UEFA Champions League')).toBe('UCL');
    expect(competitionAbbr('Copa del Rey')).toBe('CR');
  });

  it('desempata abreviaturas repetidas', () => {
    const abbrs = competitionAbbrs([
      { id: 1, name: 'League Cup' },
      { id: 2, name: 'Leagues Cup' },
    ]);
    expect([abbrs.get(1), abbrs.get(2)]).toEqual(['LC', 'LC2']);
  });
});

describe('HeadToHeadComponent', () => {
  const h2h: HeadToHead = {
    matches: [
      {
        fixtureId: '1',
        date: '2026-05-25T02:00:00Z',
        competition: { id: 262, name: 'Liga MX' },
        home: { id: 20, name: 'Monterrey' },
        away: { id: 10, name: 'América' },
        score: { home: 1, away: 1 },
        penalties: { home: 3, away: 4 },
        winnerTeamId: null,
      },
      {
        fixtureId: '2',
        date: '2025-10-05T02:00:00Z',
        competition: { id: 262, name: 'Liga MX' },
        home: { id: 10, name: 'América' },
        away: { id: 20, name: 'Monterrey' },
        score: { home: 2, away: 0 },
        penalties: null,
        winnerTeamId: 10,
      },
    ],
    summary: { matches: 2, homeTeamWins: 1, awayTeamWins: 0, draws: 1 },
  };

  function render(data: HeadToHead | null) {
    const fixture = TestBed.createComponent(HeadToHeadComponent);
    fixture.componentRef.setInput('data', data);
    fixture.componentRef.setInput('home', america);
    fixture.componentRef.setInput('away', monterrey);
    fixture.detectChanges();
    return fixture.nativeElement as HTMLElement;
  }

  it('resume en texto y marca los penales', () => {
    const el = render(h2h);
    expect(text(el.querySelector('.summary')!)).toBe('América 1 · Empates 1 · Monterrey 0');
    expect(el.querySelectorAll('.row').length).toBe(2);
    expect(text(el.querySelector('.row')!)).toContain('Penales 3–4');
  });

  it('sin enfrentamientos', () => {
    const el = render({ matches: [], summary: { matches: 0, homeTeamWins: 0, awayTeamWins: 0, draws: 0 } });
    expect(text(el)).toContain('Sin enfrentamientos recientes');
  });
});

describe('RecentFormComponent', () => {
  const entry = (id: string, result: 'G' | 'E' | 'P', competition = { id: 262, name: 'Liga MX' }): AllCompetitionsFormEntry => ({
    fixtureId: id,
    date: '2026-11-22T02:00:00Z',
    competition,
    opponent: { id: 30, name: 'Toluca' },
    venue: 'home',
    score: { home: 2, away: 1 },
    penalties: null,
    result,
  });

  it('cambia a todas las competiciones con detalle y abreviatura en cada ficha', () => {
    const fixture = TestBed.createComponent(RecentFormComponent);
    fixture.componentRef.setInput('home', america);
    fixture.componentRef.setInput('away', monterrey);
    fixture.componentRef.setInput('form', { home: ['W', 'D'], away: ['L'] });
    fixture.componentRef.setInput('all', {
      // Del más reciente al más antiguo, como lo manda el backend.
      home: [entry('a1', 'G', { id: 900, name: 'CONCACAF Champions Cup' }), entry('a2', 'P')],
      away: [entry('b1', 'E')],
    });
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelectorAll('app-form-chip').length).toBe(3);

    const [, allButton] = Array.from(el.querySelectorAll<HTMLButtonElement>('.seg button'));
    allButton.click();
    fixture.detectChanges();

    const chips = el.querySelectorAll<HTMLButtonElement>('.matches .chip');
    expect(chips.length).toBe(3);
    // El más reciente queda a la derecha.
    expect(chips[0].getAttribute('aria-label')).toBe('Perdió');
    expect(chips[1].getAttribute('aria-label')).toBe('Ganó');
    const tip = el.querySelector('#' + chips[1].getAttribute('aria-describedby'))!;
    expect(text(tip as HTMLElement)).toContain('CONCACAF Champions Cup');
    expect(text(tip as HTMLElement)).toContain('De local vs Toluca');
    expect(text(tip as HTMLElement)).toContain('América 2–1 Toluca');
    expect(text(el.querySelector('.abbrs')!)).toContain('CCC = CONCACAF Champions Cup');
  });
});

describe('StatsComparisonComponent', () => {
  const avg = (o: Partial<StatsAverage>): StatsAverage => ({
    matches: 5, shots: 12.4, shotsOnGoal: 4.2, possession: 55.6, corners: 5.8, ...o,
  });

  it('muestra los números y avisa si un equipo tiene menos de 5 partidos', () => {
    const fixture = TestBed.createComponent(StatsComparisonComponent);
    fixture.componentRef.setInput('stats', { home: avg({}), away: avg({ matches: 3, possession: null }) });
    fixture.componentRef.setInput('home', america);
    fixture.componentRef.setInput('away', monterrey);
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    const rows = Array.from(el.querySelectorAll('.row')).map((r) => text(r as HTMLElement));
    expect(rows[0]).toContain('12.4');
    expect(rows[2]).toContain('56%');
    expect(rows[2]).toContain('—');
    expect(text(el.querySelector('.note')!)).toBe(
      'Promedio de los últimos 5 partidos de liga (con estadísticas: Monterrey: 3).',
    );
  });
});
