// Gecko Cup — pitch, teams and tuning constants.
// Canvas is a fixed 1280x720 stage; the broadcast HUD bar sits above the pitch.
export const VIEW = { w: 1280, h: 720, hud: 76, footer: 32 };

export const PITCH = {
  x0: 84,
  x1: 1196,
  y0: 102,
  y1: 662,
  goalHalf: 96, // goal mouth is 192px tall, centred on the pitch
  goalDepth: 34,
};

export const MATCH_SECONDS = 120;
export const CELEBRATION_SECONDS = 1.9;

export const TEAMS = [
  {
    id: 'gecko',
    name: 'Sunny Gecko FC',
    short: 'GECKO',
    kit: '#a3e635',
    kitLight: '#d9f99d',
    trim: '#365314',
    gkKit: '#22d3ee',
    gkTrim: '#155e75',
    accent: '#bef264',
    attacks: 1, // attacks the right-hand goal
  },
  {
    id: 'coral',
    name: 'Coral Strikers',
    short: 'CORAL',
    kit: '#fb7185',
    kitLight: '#fecdd3',
    trim: '#881337',
    gkKit: '#f59e0b',
    gkTrim: '#78350f',
    accent: '#fda4af',
    attacks: -1, // attacks the left-hand goal
  },
];

// Formation: [along-attack fraction, across fraction, shirt number, role]
// GK, two defenders, two forwards. The human plays home #10.
export const FORMATION = [
  { along: 0.035, across: 0.5, num: 1, role: 'gk' },
  { along: 0.25, across: 0.25, num: 4, role: 'df' },
  { along: 0.25, across: 0.75, num: 5, role: 'df' },
  { along: 0.45, across: 0.30, num: 9, role: 'fw' },
  { along: 0.45, across: 0.70, num: 10, role: 'fw' },
];

export const TUNE = {
  playerRadius: 15,
  baseSpeed: 214,
  sprintMult: 1.24,
  dribbleSpeed: 184,
  ballRadius: 9,
  trapDistance: 25,
  trapMaxSpeed: 365,
  dribbleAhead: 21,
  tackleDistance: 26,
  tackleLungeRange: 46,
  tackleLungeSpeed: 375,
  tackleLungeDur: 0.18,
  tackleLungeCooldown: 0.62,
  tackleGrace: 0.42,
  tackleStun: 0.36,
  tackleRate: 2.75, // steals per second of sustained contact
  kickIgnoreSeconds: 0.22,
  shootSpeed: 640,
  passSpeed: 555,
  shootCooldown: 0.72,
  aiShootRange: 295,
  aiShootSpread: 44,
  humanShootSpread: 36,
  gkLineOffset: 22,
  gkSpeed: 222,
  gkCatchRadius: 33,
  gkCatchChance: 0.58,
  gkSaveBase: 0.91, // probability of blocking a fast shot inside reach (scaled by offset/speed)
  gkHoldSeconds: 0.65,
  carrierStallPass: 2.0,
  pressSprintRange: 235,
  ballDrag: 0.95,
};
