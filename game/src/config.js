// Gecko Cup — pitch, teams and tuning constants.
// Canvas is a fixed 1280x720 stage; the HUD bar sits on top of the pitch.
export const VIEW = { w: 1280, h: 720, hud: 78 };

export const PITCH = {
  x0: 90,
  x1: 1190,
  y0: 96,
  y1: 656,
  goalHalf: 95, // goal mouth is 190px tall, centred on the pitch
  goalDepth: 26,
};

export const MATCH_SECONDS = 120;
export const SIM_STEP = 1 / 60;
export const CELEBRATION_SECONDS = 1.85;

export const TEAMS = [
  {
    id: 'gecko',
    name: 'Sunny Gecko FC',
    short: 'GECKO',
    kit: '#a3e635',
    trim: '#4d7c0f',
    attacks: 1, // attacks the right-hand goal
  },
  {
    id: 'coral',
    name: 'Coral Strikers',
    short: 'CORAL',
    kit: '#fb7185',
    trim: '#9f1239',
    attacks: -1, // attacks the left-hand goal
  },
];

// Formation: [along-attack fraction, across fraction, shirt number]
// GK, two defenders, two forwards. The human plays home #10.
export const FORMATION = [
  { along: 0.04, across: 0.5, num: 1, role: 'gk' },
  { along: 0.24, across: 0.26, num: 4, role: 'df' },
  { along: 0.24, across: 0.74, num: 5, role: 'df' },
  { along: 0.46, across: 0.32, num: 9, role: 'fw' },
  { along: 0.46, across: 0.68, num: 10, role: 'fw' },
];

export const TUNE = {
  playerRadius: 15,
  baseSpeed: 178,
  sprintMult: 1.45,
  dribbleSpeed: 172,
  ballRadius: 9,
  trapDistance: 26,
  trapMaxSpeed: 300,
  dribbleAhead: 24,
  tackleDistance: 18,
  tackleGrace: 1.0,
  tackleRate: 1.5, // steals per second of sustained contact
  shootSpeed: 690,
  shootCooldown: 0.65,
  passSpeed: 570,
  aiShootRange: 295,
  aiShootSpread: 29,
  humanShootSpread: 16,
  gkCatchRadius: 26,
  gkCatchChance: 0.55,
  gkHoldSeconds: 0.55,
  carrierStallPass: 3.0,
  pressSprintRange: 170,
};
