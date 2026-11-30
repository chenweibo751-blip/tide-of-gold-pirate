'use strict';
/* Tide of Gold — screenshot hooks.
   ?shot=start|play|end&seed=N stages a fixed scene so the three screenshots
   are the same on every run. The game itself never depends on this file. */

const Shot = (function () {
  const params = new URLSearchParams(window.location.search);
  const mode = params.get('shot') || '';
  const seed = parseInt(params.get('seed') || '1', 10) || 1;
  const shot = { mode: mode, seed: seed };
  window.__shot = shot;
  return shot;
})();

/* Stage the scene for the requested screenshot. Called once by main.js. */
function applyShot(S) {
  const mode = Shot.mode;
  if (!mode) return;
  const rnd = mulberry32(Shot.seed * 7919 + 13);
  const p = S.player;
  if (mode === 'start') {
    // Title over a ship under sail on the charted sea, panel in view.
    S.phase = 'title';
    p.x = 720;
    p.y = 640;
    p.angle = -0.7;
    p.sail = 2;
    p.speed = 120;
    S.enemies = [makeEnemy(1150, 220, 1)];
    S.enemies[0].angle = Math.atan2(p.y - 220, p.x - 1150);
    S.pickups = [
      { x: 950, y: 700, kind: 'gold', amount: 15, bob: 0 },
      { x: 420, y: 640, kind: 'repair', amount: 0, bob: 1 },
    ];
  } else if (mode === 'play') {
    // Mid-battle: the arc on the water, a sail on the horizon, shot flying.
    S.phase = 'playing';
    p.x = 560;
    p.y = 560;
    // Bow up-left, starboard broadside bearing on the frigate up-right.
    p.angle = -2.06;
    p.sail = 1;
    p.speed = 60;
    p.cooldown = 0;
    p.side = 1;
    p.gold = 120;
    const foe = makeEnemy(1180, 210, 2);
    foe.angle = Math.atan2(p.y - 210, p.x - 1180);
    foe.hull = 48;
    const foe2 = makeEnemy(1290, 700, 2);
    foe2.angle = Math.atan2(p.y - 700, p.x - 1290);
    S.enemies = [foe, foe2];
    S.pickups = [
      { x: 880, y: 640, kind: 'gold', amount: 15, bob: 0 },
      { x: 420, y: 300, kind: 'crew', amount: 0, bob: 2 },
    ];
    S.wave = 2;
    S.sunk = 1;
    tryFire(S, 1);
    // Keep the guns talking so shot is always in the air for the photo.
    S.autoFire = true;
  } else if (mode === 'end') {
    // A frigate going down and the reckoning, gold counted.
    S.phase = 'over';
    p.x = 480;
    p.y = 660;
    p.angle = -0.6;
    p.sail = 1;
    p.speed = 30;
    p.hull = 62;
    p.gold = 340;
    p.crew = 14;
    S.sunk = 3;
    S.wave = 4;
    S.stats.shots = 25;
    S.stats.hits = 17;
    const wreck = makeEnemy(1080, 640, 3);
    wreck.angle = 0.4;
    wreck.sinking = 0.3;
    wreck.sinkT = 0.66;
    wreck.hull = 0;
    S.enemies = [wreck];
    for (let i = 0; i < 8; i++) {
      S.parts.push({
        x: wreck.x + (rnd() - 0.5) * 60,
        y: wreck.y + (rnd() - 0.5) * 36,
        vx: 0, vy: -24 - rnd() * 20, life: 0.8, maxLife: 0.8,
        kind: 'bubble', size: 3 + rnd() * 5,
      });
    }
    S.pickups = [
      { x: 1180, y: 720, kind: 'gold', amount: 15, bob: 0 },
      { x: 980, y: 560, kind: 'gold', amount: 15, bob: 1 },
      { x: 1160, y: 560, kind: 'gold', amount: 15, bob: 2 },
    ];
  }
}
