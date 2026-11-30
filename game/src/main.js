'use strict';
/* Tide of Gold — the helm: state, the fixed 120 Hz loop, and sound.
   Canvas 1440x900, every HUD element drawn on the canvas, no network calls.
   Sounds are synthesized with Web Audio (cannon boom, splash, coin, hit)
   and start only after the player's first key or click. */

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

/* --- sound: small synthesized effects, no audio files --- */
window.AudioSys = (function () {
  let ac = null;
  function ensure() {
    if (!ac) {
      try {
        const AC = window.AudioContext || window.webkitAudioContext;
        ac = new AC();
      } catch (err) {
        ac = null;
      }
    }
    if (ac && ac.state === 'suspended') ac.resume();
  }
  function noiseBurst(dur, freq, gain) {
    if (!ac) return;
    const len = Math.floor(ac.sampleRate * dur);
    const buf = ac.createBuffer(1, len, ac.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ac.createBufferSource();
    src.buffer = buf;
    const filter = ac.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = freq;
    const g = ac.createGain();
    g.gain.value = gain;
    src.connect(filter);
    filter.connect(g);
    g.connect(ac.destination);
    src.start();
  }
  function tone(freq, dur, type, gain, when) {
    if (!ac) return;
    const t = ac.currentTime + (when || 0);
    const osc = ac.createOscillator();
    osc.type = type || 'sine';
    osc.frequency.value = freq;
    const g = ac.createGain();
    g.gain.setValueAtTime(gain || 0.12, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(g);
    g.connect(ac.destination);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }
  return {
    ensure: ensure,
    boom: function () {
      ensure();
      noiseBurst(0.35, 320, 0.5);
      tone(70, 0.3, 'sine', 0.4);
    },
    splash: function () { noiseBurst(0.3, 1200, 0.18); },
    hit: function () { tone(180, 0.08, 'square', 0.12); noiseBurst(0.08, 2400, 0.12); },
    coin: function () { tone(880, 0.09, 'sine', 0.14); tone(1318, 0.14, 'sine', 0.12, 0.07); },
  };
})();

/* --- state --- */
function newGameState() {
  return {
    phase: 'title', // title | playing | over
    time: 0,
    windAngle: -0.6,
    windT: SETTINGS.wind.changeEvery,
    player: makePlayer(),
    enemies: [],
    balls: [],
    parts: [],
    pickups: [],
    wave: 1,
    sunk: 0,
    shake: 0,
    message: '',
    messageT: 0,
    barrelT: 12,
    autoFire: false,
    stats: { shots: 0, hits: 0 },
  };
}

let S = newGameState();

function startGame() {
  S = newGameState();
  window.__game = S;
  S.phase = 'playing';
  S.message = 'Weigh anchor! Find the frigates, take their gold.';
  S.messageT = 3.5;
}

function update(dt) {
  S.time += dt;
  // The wind veers slowly, a little at a time.
  S.windT -= dt;
  if (S.windT <= 0) {
    S.windT = SETTINGS.wind.changeEvery;
    S.windAngle += (Math.random() - 0.5) * 2 * SETTINGS.wind.maxShift;
  }
  if (S.phase === 'title') {
    // The title ship keeps sailing behind the card.
    const p = S.player;
    p.speed = SETTINGS.player.sailSpeeds[p.sail] * windFactor(p.angle, S.windAngle);
    p.x += Math.cos(p.angle) * p.speed * dt;
    p.y += Math.sin(p.angle) * p.speed * dt;
    const fixed = Sea.pushOut(p.x, p.y, SETTINGS.player.radius);
    p.x = fixed.x;
    p.y = fixed.y;
    if (p.x > SETTINGS.width - 60 || p.x < 60 || p.y > SETTINGS.height - 60 || p.y < 60) {
      p.angle += Math.PI * 0.7;
    }
    updateEffects(dt, S);
    return;
  }
  if (S.phase === 'over') {
    updateEnemies(dt, S);
    updateEffects(dt, S);
    return;
  }

  // Playing: read the helm, then run the world.
  const input = {
    left: Input.left,
    right: Input.right,
    sailUp: Input.take('KeyW') || Input.take('ArrowUp'),
    sailDown: Input.take('KeyS') || Input.take('ArrowDown'),
    drink: Input.take('KeyR'),
    steerX: Input.steerX,
    steerY: Input.steerY,
  };
  if (Input.take('KeyQ')) S.player.side = -1;
  if (Input.take('KeyE')) S.player.side = 1;
  if (Input.fire) tryFire(S);
  if (S.autoFire && S.player.cooldown <= 0) tryFire(S);

  updatePlayer(dt, S, input);
  Input.steerX = input.steerX;
  Input.steerY = input.steerY;
  updateEnemies(dt, S);
  updateBalls(dt, S);
  updatePickups(dt, S);
  updateEffects(dt, S);
  spawnWaveEnemies(S);
}

function draw() {
  ctx.save();
  if (S.shake > 0) {
    ctx.translate((Math.random() - 0.5) * S.shake * 14, (Math.random() - 0.5) * S.shake * 14);
  }
  Sea.draw(ctx, S.time, S.windAngle);
  drawArc(ctx, S);
  drawPickups(ctx, S, S.time);
  for (const e of S.enemies) drawEnemyShip(ctx, e, S.time);
  if (S.phase !== 'over' || S.player.hull > 0) drawPlayerShip(ctx, S.player, S.time);
  drawBalls(ctx, S);
  drawEffects(ctx, S);
  drawPanel(ctx, S);
  drawToast(ctx, S);
  if (S.phase === 'title') drawTitle(ctx, S);
  if (S.phase === 'over') drawGameOver(ctx, S);
  ctx.restore();
}

/* Fixed 120 Hz steps, decoupled from the display refresh. */
let last = performance.now();
let acc = 0;
const STEP = 1 / SETTINGS.stepHz;
function frame(now) {
  let elapsed = (now - last) / 1000;
  last = now;
  if (elapsed > 0.25) elapsed = 0.25;
  acc += elapsed;
  let n = 0;
  while (acc >= STEP && n < 10) {
    update(STEP);
    acc -= STEP;
    n++;
  }
  draw();
  requestAnimationFrame(frame);
}

window.addEventListener('keydown', (ev) => {
  if (S.phase === 'title' && ev.code === 'Space') startGame();
  else if (S.phase === 'over' && ev.code === 'KeyR') startGame();
});

/* Boot: paint the chart, stage any screenshot, expose the state for tests. */
Sea.build();
Input.attach(canvas);
applyShot(S);
window.__game = S;
window.__newGame = newGameState;
requestAnimationFrame(frame);
