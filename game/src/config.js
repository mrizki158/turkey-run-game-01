// Gobble Dash — every tuning number and colour in one place.
// The playfield is a fixed 1280x720 logical area; the renderer scales it to the
// window, so no rule below depends on the screen size.
export const FIELD = { width: 1280, height: 720, groundY: 600 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** 40 scrolled pixels = 1 metre of escape. 1000 m and the turkey is free. */
export const PX_PER_METRE = 40;
export const ESCAPE_METRES = 1000;

/** Where the turkey runs (its x never moves; the world scrolls past it). */
export const TURKEY = {
  x: 300,
  width: 76,
  height: 68,
  jumpVelocity: 1150,
  gravity: 2400,
  dashSpeed: 260,
  dashSeconds: 0.55,
  dashCooldown: 2.2,
  invulnerableAfterHit: 1.6,
};

/** The farmer starts this far behind the turkey, in pixels. */
export const FARMER = {
  startGap: 210,
  width: 84,
  height: 96,
  /** px the farmer closes in on every stumble. */
  stumbleCloseIn: 78,
  /** px the farmer falls back when the turkey grabs corn. */
  cornFallBack: 5,
  /** px the farmer falls back when the turkey dashes. */
  dashFallBack: 26,
  /** Below this gap the farmer lunges and the warning shows. */
  lungeGap: 110,
  /** px the farmer closes in per second while lunging. */
  lungeCloseIn: 46,
};

export const LIVES = 3;

/** Scroll speed in px/s at each stage, and how much faster it gets per stage. */
export const SPEED = { base: 330, perStage: 34 };

/** Stage boundaries in metres: farmyard, barn, kitchen. */
export const STAGES = [
  { name: 'THE FARMYARD', until: 300 },
  { name: 'THE BARN', until: 700 },
  { name: 'THE KITCHEN', until: ESCAPE_METRES },
];

export const OBSTACLE = {
  /** Seconds between spawns at stage 0; shrinks per stage. */
  interval: 1.15,
  intervalPerStage: 0.13,
  minInterval: 0.55,
  intervalJitter: 0.5,
};

export const PICKUP = {
  cornInterval: 1.7,
  cornJitter: 1.1,
  cornPoints: 10,
  featherPoints: 50,
  /** Seconds of invulnerability a golden feather grants. */
  featherShield: 3,
};

export const SCORE = {
  /** Points per metre run. */
  perMetre: 1,
  /** Bonus for clearing an obstacle cleanly. */
  dodge: 2,
};

/** How many obstacles / pickups can exist at once; pools are allocated once, at boot. */
export const POOL_SIZE = 48;

export const PALETTE = {
  // Autumn, all through: golds, rusts, browns, cream.
  skyTop: ['#f7b733', '#e88a2e', '#c96a3b'],
  skyBottom: ['#fde6a8', '#f6c177', '#e9a06b'],
  sun: '#fff3c4',
  cloud: 'rgba(255, 248, 230, 0.92)',
  hillFar: ['#b98a4a', '#8a6a44', '#6e4f38'],
  hillNear: ['#8a5a2e', '#6b4a30', '#4a3226'],
  ground: ['#c98f3d', '#a5712f', '#7c4f24'],
  grass: ['#7fae4c', '#5d8a38', '#3f6b2a'],
  fence: '#7a4a26',
  barnRed: '#a03a2a',
  barnTrim: '#f3e2c2',
  pumpkin: '#e8762a',
  turkeyBody: '#8a5230',
  turkeyWing: '#6e3f22',
  turkeyHead: '#d9a05b',
  turkeyBeak: '#e8a33c',
  turkeyWattle: '#e5534b',
  tailFeathers: ['#a0522d', '#d2691e', '#e8a33c', '#c96a3b', '#8a5a2e'],
  farmerShirt: '#b03a2e',
  farmerOveralls: '#3a5a8a',
  farmerSkin: '#e8b98a',
  farmerHat: '#6e4a1e',
  ovenBody: '#2e2a28',
  ovenDoor: '#4a4440',
  flame: ['#ffcf4d', '#ff8a2a', '#e5534b'],
  knifeBlade: '#d7dde6',
  knifeHandle: '#5a3a22',
  corn: '#f2c94c',
  cornHusk: '#5d8a38',
  featherGold: '#ffd94d',
  pie: '#b06a2e',
  panel: 'rgba(43, 26, 14, 0.82)',
  panelEdge: '#e8a33c',
  text: '#fff6e0',
  muted: '#e8c890',
  danger: '#ff5a3c',
  good: '#8fd14f',
};

export const FONT = '"Trebuchet MS", "Segoe UI", system-ui, sans-serif';

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'gobble-dash.best';
