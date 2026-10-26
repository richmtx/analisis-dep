import { competitor, MockAnalysis, MockBoard, team } from './mock-types';

export const BASEBALL_BOARD: MockBoard = {
  sport: 'beisbol',
  competition: 'Liga de Béisbol',
  round: 'Serie regular',
  updatedMinutesAgo: 11,
  events: [
    {
      id: 'bei-1', sport: 'beisbol', time: '18:10',
      home: team('K'), away: team('L'),
      venue: 'Parque Central', surface: 'Pasto natural',
      probabilities: [
        { outcome: 'home', model: 0.56, market: 0.53 },
        { outcome: 'away', model: 0.44, market: 0.47 },
      ],
    },
    {
      id: 'bei-2', sport: 'beisbol', time: '20:05',
      home: team('M'), away: team('N'),
      venue: 'Estadio Bahía', surface: 'Pasto artificial',
      probabilities: [
        { outcome: 'home', model: 0.47, market: 0.52 },
        { outcome: 'away', model: 0.53, market: 0.48 },
      ],
    },
  ],
};

export const AMERICAN_FOOTBALL_BOARD: MockBoard = {
  sport: 'americano',
  competition: 'Liga de Fútbol Americano',
  round: 'Semana 7',
  updatedMinutesAgo: 18,
  events: [
    {
      id: 'ame-1', sport: 'americano', time: '12:00',
      home: team('O'), away: team('P'),
      venue: 'Estadio Metropolitano', surface: 'Césped natural',
      probabilities: [
        { outcome: 'home', model: 0.64, market: 0.6 },
        { outcome: 'away', model: 0.36, market: 0.4 },
      ],
    },
    {
      id: 'ame-2', sport: 'americano', time: '15:25',
      home: team('Q'), away: team('R'),
      venue: 'Domo del Valle', surface: 'Césped artificial',
      probabilities: [
        { outcome: 'home', model: 0.49, market: 0.5 },
        { outcome: 'away', model: 0.51, market: 0.5 },
      ],
    },
    {
      id: 'ame-3', sport: 'americano', time: '19:20',
      home: team('S'), away: team('T'),
      venue: 'Campo Costero', surface: 'Césped natural',
      probabilities: [
        { outcome: 'home', model: 0.41, market: 0.44 },
        { outcome: 'away', model: 0.59, market: 0.56 },
      ],
    },
  ],
};

export const BOXING_BOARD: MockBoard = {
  sport: 'boxeo',
  competition: 'Velada de boxeo',
  round: 'Cartelera estelar',
  updatedMinutesAgo: 25,
  events: [
    {
      id: 'box-1', sport: 'boxeo', time: '22:00',
      home: competitor('Peleador', 'A'), away: competitor('Peleador', 'B'),
      venue: 'Arena Ciudad', surface: 'Ring de 20 pies',
      probabilities: [
        { outcome: 'home', model: 0.58, market: 0.62 },
        { outcome: 'draw', model: 0.04, market: 0.03 },
        { outcome: 'away', model: 0.38, market: 0.35 },
      ],
    },
  ],
};

export const OTHER_ANALYSES: MockAnalysis[] = [
  {
    eventId: 'bei-1', confidenceLevel: 0.8,
    intervals: [{ outcome: 'home', low: 0.5, high: 0.62 }, { outcome: 'away', low: 0.38, high: 0.5 }],
    expected: { label: 'Carreras esperadas', home: 4.6, away: 3.9 },
    propositions: [
      { id: 'over-8-5', label: 'Más de 8.5 carreras', probability: 0.47 },
      { id: 'f5-home', label: 'Local gana 5 entradas', probability: 0.52 },
    ],
    likelyScores: [
      { home: 4, away: 3, probability: 0.06 },
      { home: 5, away: 3, probability: 0.05 },
      { home: 3, away: 2, probability: 0.05 },
      { home: 3, away: 4, probability: 0.04 },
    ],
    form: { home: ['W', 'L', 'W', 'W', 'W'], away: ['L', 'W', 'L', 'W', 'L'] },
    keyFactors: [
      { description: 'Abridor local con mejor efectividad reciente', impact: 2.3, outcome: 'home' },
      { description: 'Bullpen visitante con alta carga de lanzamientos', impact: 1.1, outcome: 'home' },
    ],
    absences: [{ side: 'away', playerId: 'jug-8', playerName: 'Campocorto titular', reason: 'Lista de lesionados' }],
    weather: { condition: 'Despejado', temperatureC: 26, windKmh: 12, precipitationChance: 0.05 },
  },
  {
    eventId: 'bei-2', confidenceLevel: 0.8,
    intervals: [{ outcome: 'home', low: 0.41, high: 0.53 }, { outcome: 'away', low: 0.47, high: 0.59 }],
    expected: { label: 'Carreras esperadas', home: 3.8, away: 4.3 },
    propositions: [
      { id: 'over-8-5', label: 'Más de 8.5 carreras', probability: 0.44 },
      { id: 'f5-home', label: 'Local gana 5 entradas', probability: 0.45 },
    ],
    likelyScores: [
      { home: 3, away: 4, probability: 0.06 },
      { home: 2, away: 4, probability: 0.05 },
      { home: 4, away: 3, probability: 0.05 },
      { home: 3, away: 5, probability: 0.04 },
    ],
    form: { home: ['L', 'L', 'W', 'L', 'W'], away: ['W', 'W', 'L', 'W', 'W'] },
    keyFactors: [
      { description: 'Visitante con mejor ofensiva ante zurdos', impact: 2.8, outcome: 'away' },
      { description: 'Viento a favor del bateo hacia el jardín derecho', impact: 0.9, outcome: 'away' },
    ],
    absences: [],
    weather: { condition: 'Parcialmente nublado', temperatureC: 24, windKmh: 20, precipitationChance: 0.2 },
  },
  {
    eventId: 'ame-1', confidenceLevel: 0.8,
    intervals: [{ outcome: 'home', low: 0.57, high: 0.71 }, { outcome: 'away', low: 0.29, high: 0.43 }],
    expected: { label: 'Puntos esperados', home: 26.4, away: 20.1 },
    propositions: [
      { id: 'over-45-5', label: 'Más de 45.5 puntos', probability: 0.53 },
      { id: 'spread', label: 'Local cubre −3.5', probability: 0.55 },
    ],
    likelyScores: [],
    form: { home: ['W', 'W', 'L', 'W', 'W'], away: ['L', 'W', 'L', 'L', 'W'] },
    keyFactors: [
      { description: 'Línea ofensiva local con menos capturas permitidas', impact: 2.5, outcome: 'home' },
      { description: 'Visitante viaja tres husos horarios', impact: 1.3, outcome: 'home' },
    ],
    absences: [{ side: 'away', playerId: 'jug-9', playerName: 'Receptor abierto titular', reason: 'Conmoción' }],
    weather: { condition: 'Despejado', temperatureC: 18, windKmh: 10, precipitationChance: 0 },
  },
  {
    eventId: 'ame-2', confidenceLevel: 0.8,
    intervals: [{ outcome: 'home', low: 0.42, high: 0.56 }, { outcome: 'away', low: 0.44, high: 0.58 }],
    expected: { label: 'Puntos esperados', home: 22.8, away: 23.2 },
    propositions: [
      { id: 'over-44-5', label: 'Más de 44.5 puntos', probability: 0.5 },
      { id: 'spread', label: 'Local cubre +1.5', probability: 0.51 },
    ],
    likelyScores: [],
    form: { home: ['W', 'W', 'L', 'W', 'L'], away: ['W', 'L', 'W', 'L', 'W'] },
    keyFactors: [{ description: 'Equipos muy parejos en eficiencia por jugada', impact: 0.4, outcome: 'away' }],
    absences: [],
    weather: 'indoor',
  },
  {
    eventId: 'ame-3', confidenceLevel: 0.8,
    intervals: [{ outcome: 'home', low: 0.34, high: 0.48 }, { outcome: 'away', low: 0.52, high: 0.66 }],
    expected: { label: 'Puntos esperados', home: 19.7, away: 24.9 },
    propositions: [
      { id: 'over-43-5', label: 'Más de 43.5 puntos', probability: 0.48 },
      { id: 'spread', label: 'Visitante cubre −2.5', probability: 0.54 },
    ],
    likelyScores: [],
    form: { home: ['L', 'W', 'L', 'W', 'L'], away: ['W', 'W', 'W', 'L', 'W'] },
    keyFactors: [
      { description: 'Mariscal visitante en racha de pases completos', impact: 2.0, outcome: 'away' },
      { description: 'Viento lateral fuerte reduce el juego aéreo', impact: -0.8, outcome: 'away' },
    ],
    absences: [{ side: 'home', playerId: 'jug-10', playerName: 'Esquinero titular', reason: 'Lesión de tobillo' }],
    weather: { condition: 'Viento fuerte', temperatureC: 12, windKmh: 34, precipitationChance: 0.3 },
  },
  {
    eventId: 'box-1', confidenceLevel: 0.8,
    intervals: [
      { outcome: 'home', low: 0.5, high: 0.66 },
      { outcome: 'draw', low: 0.02, high: 0.07 },
      { outcome: 'away', low: 0.3, high: 0.46 },
    ],
    expected: null,
    propositions: [
      { id: 'ko', label: 'Termina antes del límite', probability: 0.46 },
      { id: 'distance', label: 'Llega a las tarjetas', probability: 0.54 },
    ],
    likelyScores: [],
    form: { home: ['W', 'W', 'W', 'L', 'W'], away: ['W', 'D', 'W', 'W', 'L'] },
    keyFactors: [
      { description: 'Ventaja de alcance del peleador A', impact: 1.7, outcome: 'home' },
      { description: 'Peleador B con mejor resistencia en rounds finales', impact: 2.4, outcome: 'away' },
    ],
    absences: [],
    weather: 'indoor',
  },
];
