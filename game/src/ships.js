'use strict';
/* Tide of Gold — ships: the player's three-master and the enemy frigates.
   Sailing is wind and canvas: W/S raise and lower sail through four gears,
   A/D work the helm, and speed answers the wind. Enemy frigates close from
   the chart edge, hold their fire until in range, and go down listing,
   bubbling, and spilling gold. */

function makePlayer() {
  return {
    x: SETTINGS.width / 2,
    y: SETTINGS.height / 2 + 60,
    angle: -Math.PI / 2,
    sail: 2,
    speed: 0,
    hull: SETTINGS.player.hull,
    crew: SETTINGS.player.crew,
    gold: SETTINGS.player.gold,
    balls: SETTINGS.player.balls,
    rum: SETTINGS.player.rum,
    cooldown: 0,
    side: 1, // 1 starboard, -1 port
    wakeT: 0,
    flash: 0,
  };
}

function makeEnemy(x, y, wave) {
  return {
    x: x,
    y: y,
    angle: 0,
    hull: SETTINGS.enemy.hull,
    speed: SETTINGS.enemy.speed + wave * 6,
    fireCd: 2 + Math.random() * 2,
    sinking: -1, // -1 afloat; 0..1 going down
    sinkT: 0,
    bob: Math.random() * Math.PI * 2,
    wakeT: 0,
  };
}

/* One simulation step for the player. Input: {left, right, up, down, fire,
   steerX, steerY} where steer is a mouse click-to-steer target, or null. */
function updatePlayer(dt, S, input) {
  const p = S.player;
  if (p.cooldown > 0) p.cooldown -= dt;
  if (p.flash > 0) p.flash -= dt;

  // Sail handling: W raises canvas, S lowers it (edge-triggered in main.js).
  if (input.sailUp) p.sail = Math.min(3, p.sail + 1);
  if (input.sailDown) p.sail = Math.max(0, p.sail - 1);

  // Helm: A/D turn, faster with way on; a mouse click sets a course instead.
  const turnAuthority = 0.35 + 0.65 * clamp(p.speed / 120, 0, 1);
  if (input.steerX !== null && input.steerX !== undefined) {
    const want = Math.atan2(input.steerY - p.y, input.steerX - p.x);
    const diff = angleDiff(p.angle, want);
    p.angle += clamp(diff, -SETTINGS.player.turnRate * turnAuthority * dt, SETTINGS.player.turnRate * turnAuthority * dt);
    if (Math.abs(diff) < 0.05) input.steerX = null;
  } else {
    if (input.left) p.angle -= SETTINGS.player.turnRate * turnAuthority * dt;
    if (input.right) p.angle += SETTINGS.player.turnRate * turnAuthority * dt;
  }

  // Way on: sail gear times the wind.
  const target = SETTINGS.player.sailSpeeds[p.sail] * windFactor(p.angle, S.windAngle);
  p.speed += (target - p.speed) * Math.min(1, dt * 1.4);
  p.x += Math.cos(p.angle) * p.speed * dt;
  p.y += Math.sin(p.angle) * p.speed * dt;
  const fixed = Sea.pushOut(p.x, p.y, SETTINGS.player.radius);
  p.x = fixed.x;
  p.y = fixed.y;

  // Wake: a fading foam curl astern.
  p.wakeT -= dt;
  if (p.speed > 20 && p.wakeT <= 0) {
    p.wakeT = 0.09;
    S.parts.push({
      x: p.x - Math.cos(p.angle) * 30 + (Math.random() - 0.5) * 14,
      y: p.y - Math.sin(p.angle) * 30 + (Math.random() - 0.5) * 14,
      vx: 0, vy: 0, life: 0.7, maxLife: 0.7, kind: 'wake', size: 5 + Math.random() * 5,
    });
  }

  // Rum: drink to patch the hull (pressed in main.js).
  if (input.drink && p.rum > 0 && p.hull < SETTINGS.player.hull) {
    p.rum -= 1;
    p.hull = Math.min(SETTINGS.player.hull, p.hull + SETTINGS.pickups.repairValue);
    S.message = 'Rum below decks — hull patched +' + SETTINGS.pickups.repairValue;
    S.messageT = 2.5;
    sfx('coin');
  }
}

/* One simulation step for every enemy frigate. */
function updateEnemies(dt, S) {
  const p = S.player;
  for (const e of S.enemies) {
    if (e.sinking >= 0) {
      // Going down: list over, settle, bubble, then the wreck is gone.
      e.sinkT += dt;
      e.sinking = Math.min(1, e.sinkT / 2.2);
      if (Math.random() < dt * 14) {
        S.parts.push({
          x: e.x + (Math.random() - 0.5) * 30,
          y: e.y + (Math.random() - 0.5) * 18,
          vx: 0, vy: -28, life: 0.9, maxLife: 0.9, kind: 'bubble', size: 3 + Math.random() * 5,
        });
      }
      continue;
    }
    const dx = p.x - e.x;
    const dy = p.y - e.y;
    const dist = Math.hypot(dx, dy);
    const want = Math.atan2(dy, dx);
    // Close until inside gun range, then hold off and trade broadsides.
    const hold = dist < SETTINGS.enemy.fireRange * 0.72;
    const chase = hold ? want + Math.PI / 2.4 : want;
    const diff = angleDiff(e.angle, chase);
    e.angle += clamp(diff, -1.1 * dt, 1.1 * dt);
    const sail = hold ? 0.45 : 1;
    e.x += Math.cos(e.angle) * e.speed * sail * dt;
    e.y += Math.sin(e.angle) * e.speed * sail * dt;
    const fixed = Sea.pushOut(e.x, e.y, SETTINGS.enemy.radius);
    e.x = fixed.x;
    e.y = fixed.y;
    e.bob += dt;

    // Fire a broadside at the player when the guns bear.
    e.fireCd -= dt;
    if (e.fireCd <= 0 && dist < SETTINGS.enemy.fireRange && Math.abs(angleDiff(e.angle, want)) < 1.2) {
      e.fireCd = SETTINGS.enemy.fireCooldown * (0.85 + Math.random() * 0.4);
      fireEnemyBroadside(S, e, want);
    }

    e.wakeT -= dt;
    if (e.wakeT <= 0) {
      e.wakeT = 0.12;
      S.parts.push({
        x: e.x - Math.cos(e.angle) * 26 + (Math.random() - 0.5) * 12,
        y: e.y - Math.sin(e.angle) * 26 + (Math.random() - 0.5) * 12,
        vx: 0, vy: 0, life: 0.6, maxLife: 0.6, kind: 'wake', size: 4 + Math.random() * 4,
      });
    }
  }
  // Wrecks that have settled are cleared away.
  S.enemies = S.enemies.filter((e) => e.sinking < 1);
}

/* Keep the sea busy: alive frigates up to the wave's count, spawned on the
   chart edge farthest from the player — a sail on the horizon. */
function spawnWaveEnemies(S) {
  const alive = S.enemies.filter((e) => e.sinking < 0).length;
  const want = Math.min(S.wave, SETTINGS.waves.maxAlive);
  if (alive >= want || S.phase !== 'playing') return;
  const W = SETTINGS.width;
  const H = SETTINGS.height;
  const p = S.player;
  let x = 0;
  let y = 0;
  let tries = 0;
  do {
    const edge = Math.floor(Math.random() * 4);
    const m = SETTINGS.waves.spawnEdge;
    if (edge === 0) { x = m + Math.random() * (W - 2 * m); y = m; }
    if (edge === 1) { x = m + Math.random() * (W - 2 * m); y = H - m; }
    if (edge === 2) { x = m; y = m + Math.random() * (H - 2 * m); }
    if (edge === 3) { x = W - m; y = m + Math.random() * (H - 2 * m); }
    tries++;
  } while (Math.hypot(x - p.x, y - p.y) < 520 && tries < 12);
  const foe = makeEnemy(x, y, S.wave);
  foe.angle = Math.atan2(p.y - y, p.x - x);
  S.enemies.push(foe);
  S.message = 'Sail on the horizon — a frigate closes in!';
  S.messageT = 3;
}

/* A frigate's broadside: three balls fanned at the player. */
function fireEnemyBroadside(S, e, aim) {
  for (let i = -1; i <= 1; i++) {
    const a = aim + i * 0.09;
    S.balls.push({
      x: e.x + Math.cos(a) * 26,
      y: e.y + Math.sin(a) * 26,
      vx: Math.cos(a) * SETTINGS.cannon.ballSpeed * 0.8,
      vy: Math.sin(a) * SETTINGS.cannon.ballSpeed * 0.8,
      life: SETTINGS.cannon.range / SETTINGS.cannon.ballSpeed,
      from: 'enemy',
    });
  }
  S.parts.push({
    x: e.x + Math.cos(aim) * 26, y: e.y + Math.sin(aim) * 26,
    vx: 0, vy: 0, life: 0.18, maxLife: 0.18, kind: 'fire', size: 20,
  });
  sfx('boom');
}

/* Sink a frigate: count the wave, spill gold, leave a wreck. */
function sinkEnemy(S, e) {
  e.sinking = 0;
  e.sinkT = 0;
  S.sunk += 1;
  S.wave = S.sunk + 1;
  S.player.gold += SETTINGS.enemy.goldDrop;
  const n = 3;
  for (let i = 0; i < n; i++) {
    S.pickups.push({
      x: e.x + (Math.random() - 0.5) * 70,
      y: e.y + (Math.random() - 0.5) * 50,
      kind: 'gold',
      amount: Math.floor(SETTINGS.enemy.goldDrop / n),
      bob: Math.random() * Math.PI * 2,
    });
  }
  S.message = 'Frigate sunk! +' + SETTINGS.enemy.goldDrop + ' gold — wave ' + S.wave;
  S.messageT = 3;
  S.shake = 0.5;
  sfx('splash');
}

/* --- drawing --- */

function drawShipHull(ctx, x, y, angle, len, beam, hullColor, sailColor, opts) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  if (opts.sink > 0) ctx.rotate(opts.sink * 0.5);
  if (opts.sink > 0) ctx.translate(0, opts.sink * 14);
  // Hull: a long leaf shape with a stern castle.
  ctx.fillStyle = hullColor;
  ctx.strokeStyle = SETTINGS.colors.ink;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(len / 2, 0);
  ctx.quadraticCurveTo(len * 0.2, beam / 2, -len / 2 + 8, beam * 0.32);
  ctx.lineTo(-len / 2, -beam * 0.3);
  ctx.quadraticCurveTo(len * 0.2, -beam / 2, len / 2, 0);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // Deck planks and gun ports.
  ctx.strokeStyle = 'rgba(233, 214, 164, 0.7)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(-len / 2 + 12, 0);
  ctx.lineTo(len / 2 - 14, 0);
  ctx.stroke();
  ctx.fillStyle = '#1c1410';
  for (let i = 0; i < 4; i++) {
    ctx.beginPath();
    ctx.arc(-len * 0.28 + i * len * 0.19, beam * 0.3, 2.6, 0, Math.PI * 2);
    ctx.fill();
  }
  // Stern lantern.
  ctx.fillStyle = '#f2c14e';
  ctx.beginPath();
  ctx.arc(-len / 2 + 2, 0, 4, 0, Math.PI * 2);
  ctx.fill();
  // Three masts, billowing sails, rigging.
  const masts = [-len * 0.3, 0, len * 0.3];
  for (let m = 0; m < 3; m++) {
    const mx = masts[m];
    const sailH = m === 1 ? 46 : 36;
    const sailW = m === 1 ? 30 : 24;
    ctx.strokeStyle = SETTINGS.colors.ink;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(mx, -6);
    ctx.lineTo(mx, -sailH - 8);
    ctx.stroke();
    ctx.fillStyle = sailColor;
    ctx.strokeStyle = SETTINGS.colors.ink;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(mx - sailW / 2, -10);
    ctx.quadraticCurveTo(mx, -sailH - 2, mx + sailW / 2, -10);
    ctx.quadraticCurveTo(mx, -16, mx - sailW / 2, -10);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Belly of the sail.
    ctx.strokeStyle = 'rgba(46, 38, 32, 0.5)';
    ctx.beginPath();
    ctx.moveTo(mx - sailW / 2 + 3, -14);
    ctx.quadraticCurveTo(mx, -sailH + 8, mx + sailW / 2 - 3, -14);
    ctx.stroke();
  }
  // Rigging lines to bow and stern.
  ctx.strokeStyle = 'rgba(46, 38, 32, 0.65)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(masts[2], -40);
  ctx.lineTo(len / 2 - 2, 0);
  ctx.moveTo(masts[0], -40);
  ctx.lineTo(-len / 2 + 4, 0);
  ctx.stroke();
  ctx.restore();
}

function drawPlayerShip(ctx, p, time) {
  // Muzzle flash glow while the guns are hot.
  if (p.flash > 0) {
    ctx.save();
    ctx.globalAlpha = clamp(p.flash * 3, 0, 0.8);
    ctx.fillStyle = '#ffb347';
    ctx.beginPath();
    ctx.arc(p.x + Math.cos(p.angle + (p.side * Math.PI) / 2) * 30, p.y + Math.sin(p.angle + (p.side * Math.PI) / 2) * 30, 26, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  const bob = Math.sin(time * 1.8) * 1.5;
  drawShipHull(ctx, p.x, p.y + bob, p.angle, 96, 34, SETTINGS.colors.playerHull, SETTINGS.colors.playerSail, { sink: 0 });
  // Skull flag on the mainmast.
  ctx.save();
  ctx.translate(p.x, p.y + bob);
  ctx.rotate(p.angle);
  const fx = 0;
  const fy = -58;
  const flutter = Math.sin(time * 6) * 2;
  ctx.fillStyle = '#1c1410';
  ctx.beginPath();
  ctx.moveTo(fx, fy);
  ctx.lineTo(fx + 20, fy + 3 + flutter);
  ctx.lineTo(fx, fy + 11);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = SETTINGS.colors.playerSail;
  ctx.beginPath();
  ctx.arc(fx + 6, fy + 5, 3.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#1c1410';
  ctx.beginPath();
  ctx.arc(fx + 5, fy + 4.4, 0.9, 0, Math.PI * 2);
  ctx.arc(fx + 7.4, fy + 4.4, 0.9, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawEnemyShip(ctx, e, time) {
  const bob = Math.sin(time * 1.6 + e.bob) * 1.5;
  const alpha = e.sinking >= 0 ? 1 - e.sinking * 0.85 : 1;
  ctx.save();
  ctx.globalAlpha = Math.max(0.05, alpha);
  drawShipHull(ctx, e.x, e.y + bob, e.angle, 84, 30, SETTINGS.colors.enemyHull, SETTINGS.colors.enemySail, { sink: e.sinking < 0 ? 0 : e.sinking });
  ctx.restore();
  // Health bar over a fighting frigate.
  if (e.sinking < 0) {
    ctx.save();
    ctx.translate(e.x, e.y - 52 + bob);
    ctx.fillStyle = 'rgba(46, 38, 32, 0.75)';
    ctx.fillRect(-22, -4, 44, 6);
    ctx.fillStyle = '#c0392b';
    ctx.fillRect(-21, -3, 42 * clamp(e.hull / SETTINGS.enemy.hull, 0, 1), 4);
    ctx.restore();
  }
}
