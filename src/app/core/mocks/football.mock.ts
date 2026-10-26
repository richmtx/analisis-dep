import { MockAnalysis, MockBoard, team } from './mock-types';

export const FOOTBALL_BOARD: MockBoard = {
  sport: 'futbol',
  competition: 'Liga Genérica',
  round: 'Jornada 12',
  updatedMinutesAgo: 6,
  events: [
    {
      id: 'fut-1', sport: 'futbol', time: '13:00',
      home: team('A'), away: team('B'),
      venue: 'Estadio Central', surface: 'Césped natural',
      probabilities: [
        { outcome: 'home', model: 0.52, market: 0.46 },
        { outcome: 'draw', model: 0.26, market: 0.28 },
        { outcome: 'away', model: 0.22, market: 0.26 },
      ],
    },
    {
      id: 'fut-2', sport: 'futbol', time: '15:30',
      home: team('C'), away: team('D'),
      venue: 'Estadio del Norte', surface: null,
      probabilities: [
        { outcome: 'home', model: 0.38, market: 0.39 },
        { outcome: 'draw', model: 0.3, market: 0.29 },
        { outcome: 'away', model: 0.32, market: 0.32 },
      ],
    },
    {
      id: 'fut-3', sport: 'futbol', time: '17:00',
      home: team('E'), away: team('F'),
      venue: 'Estadio Ribera', surface: 'Césped artificial',
      probabilities: [
        { outcome: 'home', model: 0.3, market: 0.33 },
        { outcome: 'draw', model: 0.27, market: 0.28 },
        { outcome: 'away', model: 0.43, market: 0.39 },
      ],
    },
    {
      id: 'fut-4', sport: 'futbol', time: '19:00',
      home: team('G'), away: team('H'),
      venue: 'Arena Sur', surface: null,
      probabilities: [
        { outcome: 'home', model: 0.61, market: 0.63 },
        { outcome: 'draw', model: 0.22, market: 0.21 },
        { outcome: 'away', model: 0.17, market: 0.16 },
      ],
    },
    {
      id: 'fut-5', sport: 'futbol', time: '21:00',
      home: team('I'), away: team('J'),
      venue: 'Estadio Lagos', surface: 'Césped natural',
      probabilities: [
        { outcome: 'home', model: 0.25, market: 0.31 },
        { outcome: 'draw', model: 0.33, market: 0.3 },
        { outcome: 'away', model: 0.42, market: 0.39 },
      ],
    },
  ],
};

const goals = (home: number, away: number) => ({ label: 'Goles esperados', home, away });
const props = (over: number, btts: number) => [
  { id: 'over-2-5', label: 'Más de 2.5 goles', probability: over },
  { id: 'btts', label: 'Ambos anotan', probability: btts },
];

export const FOOTBALL_ANALYSES: MockAnalysis[] = [
  {
    eventId: 'fut-1', confidenceLevel: 0.8,
    intervals: [
      { outcome: 'home', low: 0.46, high: 0.58 },
      { outcome: 'draw', low: 0.21, high: 0.31 },
      { outcome: 'away', low: 0.17, high: 0.27 },
    ],
    expected: goals(1.6, 1.0),
    propositions: props(0.51, 0.49),
    likelyScores: [
      { home: 1, away: 0, probability: 0.12 },
      { home: 1, away: 1, probability: 0.11 },
      { home: 2, away: 1, probability: 0.1 },
      { home: 2, away: 0, probability: 0.09 },
    ],
    form: { home: ['W', 'W', 'D', 'W', 'L'], away: ['L', 'D', 'W', 'L', 'D'] },
    keyFactors: [
      { description: 'Rendimiento como local en las últimas 10 jornadas', impact: 3.1, outcome: 'home' },
      { description: 'Diferencia de goles esperados acumulada', impact: 2.4, outcome: 'home' },
      { description: 'Baja del delantero titular visitante', impact: 1.8, outcome: 'home' },
      { description: 'Visitante con dos días menos de descanso', impact: 1.2, outcome: 'home' },
    ],
    absences: [
      { side: 'away', playerId: 'jug-1', playerName: 'Delantero titular (n.º 9)', reason: 'Lesión muscular' },
      { side: 'home', playerId: 'jug-2', playerName: 'Lateral izquierdo (n.º 3)', reason: 'Suspensión' },
    ],
    weather: { condition: 'Despejado', temperatureC: 22, windKmh: 9, precipitationChance: 0.05 },
  },
  {
    eventId: 'fut-2', confidenceLevel: 0.8,
    intervals: [
      { outcome: 'home', low: 0.32, high: 0.44 },
      { outcome: 'draw', low: 0.25, high: 0.35 },
      { outcome: 'away', low: 0.26, high: 0.38 },
    ],
    expected: goals(1.2, 1.1),
    propositions: props(0.41, 0.5),
    likelyScores: [
      { home: 1, away: 1, probability: 0.13 },
      { home: 0, away: 0, probability: 0.1 },
      { home: 1, away: 0, probability: 0.1 },
      { home: 0, away: 1, probability: 0.09 },
    ],
    form: { home: ['D', 'W', 'L', 'D', 'W'], away: ['W', 'D', 'D', 'L', 'W'] },
    keyFactors: [
      { description: 'Historial reciente muy parejo entre ambos', impact: 1.1, outcome: 'draw' },
      { description: 'Local con mejor eficacia a balón parado', impact: 0.9, outcome: 'home' },
      { description: 'Visitante con mejor posesión en campo rival', impact: 0.7, outcome: 'away' },
    ],
    // Sin fuente de bajas ni de clima: la interfaz muestra "Sin datos".
    absences: null,
    weather: null,
  },
  {
    eventId: 'fut-3', confidenceLevel: 0.8,
    intervals: [
      { outcome: 'home', low: 0.24, high: 0.36 },
      { outcome: 'draw', low: 0.22, high: 0.32 },
      { outcome: 'away', low: 0.37, high: 0.49 },
    ],
    expected: goals(1.1, 1.5),
    propositions: props(0.54, 0.55),
    likelyScores: [
      { home: 1, away: 1, probability: 0.12 },
      { home: 0, away: 1, probability: 0.1 },
      { home: 1, away: 2, probability: 0.09 },
      { home: 0, away: 2, probability: 0.07 },
    ],
    form: { home: ['L', 'L', 'D', 'W', 'L'], away: ['W', 'W', 'W', 'D', 'L'] },
    keyFactors: [
      { description: 'Racha de tres victorias del visitante', impact: 2.2, outcome: 'away' },
      { description: 'Local recibe 1.8 goles por partido en casa', impact: 1.5, outcome: 'away' },
      { description: 'La superficie artificial favorece al local', impact: -0.8, outcome: 'away' },
    ],
    absences: [{ side: 'home', playerId: 'jug-3', playerName: 'Mediocampista central (n.º 8)', reason: 'Lesión de rodilla' }],
    weather: { condition: 'Lluvia ligera', temperatureC: 14, windKmh: 18, precipitationChance: 0.6 },
  },
  {
    eventId: 'fut-4', confidenceLevel: 0.8,
    intervals: [
      { outcome: 'home', low: 0.55, high: 0.67 },
      { outcome: 'draw', low: 0.17, high: 0.27 },
      { outcome: 'away', low: 0.12, high: 0.22 },
    ],
    expected: goals(2.0, 0.8),
    propositions: props(0.57, 0.41),
    likelyScores: [
      { home: 2, away: 0, probability: 0.13 },
      { home: 1, away: 0, probability: 0.12 },
      { home: 2, away: 1, probability: 0.1 },
      { home: 3, away: 0, probability: 0.08 },
    ],
    form: { home: ['W', 'W', 'W', 'W', 'D'], away: ['L', 'L', 'D', 'L', 'W'] },
    keyFactors: [
      { description: 'Local invicto en las últimas 9 jornadas', impact: 2.6, outcome: 'home' },
      { description: 'Rotación prevista por partido entre semana', impact: -1.9, outcome: 'home' },
      { description: 'Portero suplente con menos minutos esta temporada', impact: -1.2, outcome: 'home' },
    ],
    absences: [{ side: 'home', playerId: 'jug-4', playerName: 'Portero titular (n.º 1)', reason: 'Molestias en el hombro' }],
    weather: { condition: 'Despejado', temperatureC: 19, windKmh: 6, precipitationChance: 0 },
  },
  {
    eventId: 'fut-5', confidenceLevel: 0.8,
    intervals: [
      { outcome: 'home', low: 0.19, high: 0.31 },
      { outcome: 'draw', low: 0.28, high: 0.38 },
      { outcome: 'away', low: 0.36, high: 0.48 },
    ],
    expected: goals(0.9, 1.3),
    propositions: props(0.38, 0.44),
    likelyScores: [
      { home: 0, away: 1, probability: 0.13 },
      { home: 1, away: 1, probability: 0.12 },
      { home: 0, away: 0, probability: 0.11 },
      { home: 1, away: 2, probability: 0.08 },
    ],
    form: { home: ['L', 'D', 'L', 'D', 'L'], away: ['D', 'W', 'D', 'W', 'D'] },
    keyFactors: [
      { description: 'Local sin victorias en las últimas cinco jornadas', impact: -3.4, outcome: 'home' },
      { description: 'Tres bajas confirmadas en la defensa local', impact: -2.1, outcome: 'home' },
      { description: 'Visitante con la defensa menos goleada del torneo', impact: 1.4, outcome: 'away' },
    ],
    absences: [
      { side: 'home', playerId: 'jug-5', playerName: 'Defensa central (n.º 4)', reason: 'Suspensión' },
      { side: 'home', playerId: 'jug-6', playerName: 'Defensa central (n.º 5)', reason: 'Lesión' },
      { side: 'home', playerId: 'jug-7', playerName: 'Lateral derecho (n.º 2)', reason: 'Lesión' },
    ],
    weather: { condition: 'Viento moderado', temperatureC: 16, windKmh: 27, precipitationChance: 0.15 },
  },
];
