export type PowerUpType = 'RUN_FAST' | 'DOG_FREEZE' | 'INVISIBLE' | 'SPEED_BOOST';

export interface LevelConfig {
  level: number;
  name: string;
  teluguTagline: string;
  cols: number;
  rows: number;
  playerSpeed: number;
  dogSpeed: number;
  repathMs: number;
  braidFactor: number; // 0 = pure tree maze, 0.35 = lots of escape loops
  extraObstacles: number;
  powerUpCount: number;
  wallTheme: {
    primary: number;
    highlight: number;
    floorA: number;
    floorB: number;
    accent: number;
  };
}

export const TILE_SIZE = 56;

export const DIALOGUES = {
  chase: [
    'పట్టుకుంటా రా హర్షా!',
    'ఎక్కడికి పారిపోతావ్ రా!',
    'మాల కుక్క వచ్చేస్తోంది!',
    'ఆగరా హర్షా! ఒక్క కొరుకే కదా!',
    'పరుగెత్తు రా బాబూ... వెనకే ఉంది!',
  ],
  church: 'హర్షా! మాల కుక్క ఈ చర్చ్ నుంచే తెచ్చారు!',
  caughtBig: 'మాల కుక్కకి దొరికిపోయాన్రోఓఓ!!!',
  caughtSub: 'అరేయ్! హర్షా రా నువ్వు!',
  caughtVoice: 'దొరికిపోయా రా మాల కుక్కకి!',
  levelComplete: 'అబ్బా! ఈసారి తప్పించుకున్నా!',
} as const;

export const LEVELS: LevelConfig[] = [
  {
    level: 1,
    name: 'Galli Warmup',
    teluguTagline: 'కొత్తగా పరుగు మొదలు!',
    cols: 15,
    rows: 13,
    playerSpeed: 215,
    dogSpeed: 122,
    repathMs: 280,
    braidFactor: 0.35,
    extraObstacles: 0,
    powerUpCount: 3,
    wallTheme: { primary: 0x3b4d8f, highlight: 0x627de8, floorA: 0x15192b, floorB: 0x1a2036, accent: 0x38bdf8 },
  },
  {
    level: 2,
    name: 'Basti Bypass',
    teluguTagline: 'గల్లీలు పెరిగాయి జాగ్రత్త!',
    cols: 17,
    rows: 15,
    playerSpeed: 218,
    dogSpeed: 136,
    repathMs: 260,
    braidFactor: 0.32,
    extraObstacles: 2,
    powerUpCount: 3,
    wallTheme: { primary: 0x2e6f68, highlight: 0x43b5a7, floorA: 0x132022, floorB: 0x17282b, accent: 0x2dd4bf },
  },
  {
    level: 3,
    name: 'Obstacle Galli',
    teluguTagline: 'అడ్డంకులు దాటుకుంటూ పరుగెత్తు!',
    cols: 19,
    rows: 15,
    playerSpeed: 220,
    dogSpeed: 148,
    repathMs: 240,
    braidFactor: 0.3,
    extraObstacles: 5,
    powerUpCount: 4,
    wallTheme: { primary: 0x6b468c, highlight: 0xa26ad6, floorA: 0x1c1528, floorB: 0x231a33, accent: 0xc084fc },
  },
  {
    level: 4,
    name: 'Church Courtyard',
    teluguTagline: 'చర్చ్ దగ్గర మాల కుక్క సీక్రెట్!',
    cols: 19,
    rows: 17,
    playerSpeed: 222,
    dogSpeed: 160,
    repathMs: 220,
    braidFactor: 0.28,
    extraObstacles: 4,
    powerUpCount: 4,
    wallTheme: { primary: 0x8a5a2b, highlight: 0xd9944a, floorA: 0x211912, floorB: 0x292016, accent: 0xfbbf24 },
  },
  {
    level: 5,
    name: 'Turbo Kukka',
    teluguTagline: 'కుక్క స్పీడ్ పెరిగింది రా!',
    cols: 21,
    rows: 17,
    playerSpeed: 225,
    dogSpeed: 172,
    repathMs: 200,
    braidFactor: 0.26,
    extraObstacles: 6,
    powerUpCount: 4,
    wallTheme: { primary: 0x8f3348, highlight: 0xe05172, floorA: 0x211218, floorB: 0x29171e, accent: 0xfb7185 },
  },
  {
    level: 6,
    name: 'Bhool Bhulaiyaa',
    teluguTagline: 'తిక్కతిక్క మలుపులు!',
    cols: 23,
    rows: 17,
    playerSpeed: 228,
    dogSpeed: 182,
    repathMs: 185,
    braidFactor: 0.24,
    extraObstacles: 7,
    powerUpCount: 5,
    wallTheme: { primary: 0x2c5e8a, highlight: 0x4ca3ef, floorA: 0x111c28, floorB: 0x152333, accent: 0x60a5fa },
  },
  {
    level: 7,
    name: 'Crate Chaos',
    teluguTagline: 'ప్రతి మలుపులో అడ్డంకి!',
    cols: 23,
    rows: 19,
    playerSpeed: 230,
    dogSpeed: 191,
    repathMs: 170,
    braidFactor: 0.23,
    extraObstacles: 10,
    powerUpCount: 5,
    wallTheme: { primary: 0x4f772d, highlight: 0x80b94b, floorA: 0x151e12, floorB: 0x1a2616, accent: 0xa3e635 },
  },
  {
    level: 8,
    name: 'Furious Maala Kukka',
    teluguTagline: 'మాల కుక్క ఫుల్ ఆగ్రహం!',
    cols: 25,
    rows: 19,
    playerSpeed: 232,
    dogSpeed: 199,
    repathMs: 150,
    braidFactor: 0.2,
    extraObstacles: 9,
    powerUpCount: 5,
    wallTheme: { primary: 0x993d20, highlight: 0xeb6236, floorA: 0x231410, floorB: 0x2b1813, accent: 0xf97316 },
  },
  {
    level: 9,
    name: 'No Safe Alley',
    teluguTagline: 'తప్పించుకోవడానికి దారులు తక్కువ!',
    cols: 27,
    rows: 21,
    playerSpeed: 235,
    dogSpeed: 207,
    repathMs: 135,
    braidFactor: 0.14,
    extraObstacles: 10,
    powerUpCount: 5,
    wallTheme: { primary: 0x5c2b6e, highlight: 0xa855f7, floorA: 0x181020, floorB: 0x1f1429, accent: 0xe879f9 },
  },
  {
    level: 10,
    name: 'The Great Escape',
    teluguTagline: 'ఫైనల్ ఛేజ్ – ప్రాణాలు కాపాడుకో హర్షా!',
    cols: 29,
    rows: 21,
    playerSpeed: 238,
    dogSpeed: 216,
    repathMs: 120,
    braidFactor: 0.16,
    extraObstacles: 12,
    powerUpCount: 6,
    wallTheme: { primary: 0x9e1c2c, highlight: 0xf43f5e, floorA: 0x1d0f14, floorB: 0x261219, accent: 0xfacc15 },
  },
];

export function getLevelConfig(levelNumber: number): LevelConfig {
  const index = Math.max(0, Math.min(LEVELS.length - 1, levelNumber - 1));
  return LEVELS[index];
}
