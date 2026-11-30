'use strict';
/* Tide of Gold — shared tuning and small helpers.
   Every number the game runs on lives here so the other files stay readable. */

const SETTINGS = {
  width: 1440,
  height: 900,
  stepHz: 120,

  player: {
    hull: 100,
    crew: 12,
    gold: 0,
    balls: 40,
    rum: 3,
    sailLevels: 4, // 0 furled, 1 slow, 2 cruise, 3 full sail
    sailSpeeds: [0, 55, 105, 150],
    turnRate: 1.45, // radians per second at cruise
    radius: 26,
  },

  cannon: {
    cooldown: 2.5,
    range: 330,
    ballSpeed: 520,
    ballsPerSide: 5,
    damage: 12,
    spread: 0.32, // radians of fan across the broadside
    arcHalfAngle: 0.62, // half-width of the range arc drawn on the water
  },

  enemy: {
    hull: 60,
    speed: 92,
    fireRange: 300,
    fireCooldown: 4.2,
    radius: 24,
    ballDamage: 8,
    goldDrop: 30, // gold the wreck spills, split across pickups
  },

  wind: {
    changeEvery: 30, // seconds between slow shifts
    maxShift: 0.9,
    tailwindBonus: 1.32,
    headwindPenalty: 0.58,
  },

  waves: {
    maxAlive: 3,
    spawnEdge: 60, // enemies appear this far inside the chart edge
  },

  pickups: {
    collectRadius: 34,
    goldValue: 15,
    repairValue: 25,
    crewValue: 2,
  },

  colors: {
    parchment: '#e9d6a4',
    parchmentDark: '#dcc78f',
    ink: '#2e2620',
    inkSoft: '#5c4f3d',
    seaLine: '#8a7648',
    seaDeep: '#6f5c33',
    playerSail: '#f5edd6',
    playerHull: '#3a2c22',
    enemySail: '#a83a2c',
    enemyHull: '#4a2420',
    gold: '#c9922e',
    panel: '#efe0b4',
    panelEdge: '#8a7648',
  },
};

/* Clamp a value into [lo, hi]. */
function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

/* Wrap an angle into (-PI, PI]. */
function angleWrap(a) {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a <= -Math.PI) a += Math.PI * 2;
  return a;
}

/* Shortest signed turn from angle a to angle b. */
function angleDiff(a, b) {
  return angleWrap(b - a);
}

/* Deterministic PRNG (mulberry32) so screenshots seed the same chart every run. */
function mulberry32(seed) {
  let s = seed >>> 0;
  return function () {
    s |= 0;
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/* How much the wind helps or hurts a heading: 1.0 across, up to a tailwind
   bonus running with it, down to a headwind penalty beating into it. */
function windFactor(heading, windAngle) {
  const along = Math.cos(angleDiff(heading, windAngle));
  if (along >= 0) return 1 + (SETTINGS.wind.tailwindBonus - 1) * along;
  return 1 + (SETTINGS.wind.headwindPenalty - 1) * -along;
}

/* Sound hook: main.js installs window.AudioSys; the simulation stays silent
   (and safe) in node tests where there is no audio at all. */
function sfx(name) {
  if (typeof window !== 'undefined' && window.AudioSys && window.AudioSys[name]) {
    window.AudioSys[name]();
  }
}
