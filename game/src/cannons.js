'use strict';
/* Tide of Gold — cannons, shot and shell.
   A broadside fires from the chosen side, five balls fanned across the guns'
   arc, on a 2.5-second reload. The range arc is always drawn on the water:
   a dashed fan from the ship's side out to gun range, so the player can see
   exactly what the guns can reach. Balls that find a hull spark and bite;
   balls that fall short throw up a column of spray. */

function broadsideAngle(p) {
  return p.angle + (p.side * Math.PI) / 2;
}

/* Fire the broadside. Returns true when the guns spoke. */
function tryFire(S, side) {
  const p = S.player;
  if (S.phase !== 'playing') return false;
  if (p.cooldown > 0) return false;
  if (p.balls < SETTINGS.cannon.ballsPerSide) {
    S.message = 'Out of shot! Sail on — the guns are empty.';
    S.messageT = 2.5;
    return false;
  }
  if (side !== undefined) p.side = side;
  p.cooldown = SETTINGS.cannon.cooldown;
  p.flash = 0.22;
  p.balls -= SETTINGS.cannon.ballsPerSide;
  S.stats.shots += 1;
  const base = broadsideAngle(p);
  for (let i = 0; i < SETTINGS.cannon.ballsPerSide; i++) {
    const t = (i / (SETTINGS.cannon.ballsPerSide - 1) - 0.5) * 2; // -1..1
    const a = base + t * SETTINGS.cannon.spread;
    const along = (i - (SETTINGS.cannon.ballsPerSide - 1) / 2) * 14;
    S.balls.push({
      x: p.x + Math.cos(p.angle) * along + Math.cos(base) * 30,
      y: p.y + Math.sin(p.angle) * along + Math.sin(base) * 30,
      vx: Math.cos(a) * SETTINGS.cannon.ballSpeed + Math.cos(p.angle) * p.speed * 0.4,
      vy: Math.sin(a) * SETTINGS.cannon.ballSpeed + Math.sin(p.angle) * p.speed * 0.4,
      life: SETTINGS.cannon.range / SETTINGS.cannon.ballSpeed,
      from: 'player',
    });
  }
  S.parts.push({
    x: p.x + Math.cos(base) * 30, y: p.y + Math.sin(base) * 30,
    vx: 0, vy: 0, life: 0.2, maxLife: 0.2, kind: 'fire', size: 26,
  });
  S.shake = Math.max(S.shake, 0.35);
  sfx('boom');
  return true;
}

/* Move every ball; resolve hits on hulls and splashes on open water. */
function updateBalls(dt, S) {
  const p = S.player;
  const keep = [];
  for (const b of S.balls) {
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    b.life -= dt;
    let spent = b.life <= 0 || b.x < 30 || b.x > SETTINGS.width - 30 || b.y < 30 || b.y > SETTINGS.height - 30;
    if (spent && b.life <= 0) {
      // Fell short: a white column where the shot went in.
      S.parts.push({
        x: b.x, y: b.y, vx: 0, vy: -30, life: 0.5, maxLife: 0.5, kind: 'splash', size: 10,
      });
      sfx('splash');
    }
    if (!spent) {
      if (b.from === 'player') {
        for (const e of S.enemies) {
          if (e.sinking >= 0) continue;
          if (Math.hypot(b.x - e.x, b.y - e.y) < SETTINGS.enemy.radius + 4) {
            e.hull -= SETTINGS.cannon.damage;
            S.stats.hits += 1;
            spent = true;
            for (let i = 0; i < 6; i++) {
              S.parts.push({
                x: b.x, y: b.y,
                vx: (Math.random() - 0.5) * 160, vy: (Math.random() - 0.5) * 160,
                life: 0.35, maxLife: 0.35, kind: 'spark', size: 3 + Math.random() * 3,
              });
            }
            sfx('hit');
            if (e.hull <= 0) sinkEnemy(S, e);
            break;
          }
        }
      } else if (Math.hypot(b.x - p.x, b.y - p.y) < SETTINGS.player.radius + 2) {
        p.hull -= SETTINGS.enemy.ballDamage;
        spent = true;
        S.shake = Math.max(S.shake, 0.3);
        S.parts.push({
          x: b.x, y: b.y, vx: 0, vy: 0, life: 0.3, maxLife: 0.3, kind: 'spark', size: 8,
        });
        sfx('hit');
        if (p.hull <= 0) {
          p.hull = 0;
          S.phase = 'over';
          sfx('splash');
        }
      }
    }
    if (!spent) keep.push(b);
  }
  S.balls = keep;
}

/* Pickups drift, bob and wait to be sailed over. */
function updatePickups(dt, S) {
  const p = S.player;
  const keep = [];
  for (const pk of S.pickups) {
    pk.bob += dt * 2;
    if (Math.hypot(pk.x - p.x, pk.y - p.y) < SETTINGS.pickups.collectRadius) {
      if (pk.kind === 'gold') {
        p.gold += pk.amount;
        S.message = '+' + pk.amount + ' gold pieces!';
        sfx('coin');
      } else if (pk.kind === 'repair') {
        p.hull = Math.min(SETTINGS.player.hull, p.hull + SETTINGS.pickups.repairValue);
        S.message = 'Salvaged timber — hull +' + SETTINGS.pickups.repairValue;
        sfx('coin');
      } else if (pk.kind === 'crew') {
        p.crew += SETTINGS.pickups.crewValue;
        p.balls += 10;
        S.message = '+' + SETTINGS.pickups.crewValue + ' hands joined the crew (+10 shot)';
        sfx('coin');
      }
      S.messageT = 2.2;
      continue;
    }
    keep.push(pk);
  }
  S.pickups = keep;
  // A drifting barrel now and then, so the sea always offers something.
  S.barrelT -= dt;
  if (S.barrelT <= 0 && S.phase === 'playing') {
    S.barrelT = 14 + Math.random() * 10;
    const kinds = ['gold', 'repair', 'crew'];
    S.pickups.push({
      x: 120 + Math.random() * (SETTINGS.width - 240),
      y: 120 + Math.random() * (SETTINGS.height - 240),
      kind: kinds[Math.floor(Math.random() * kinds.length)],
      amount: SETTINGS.pickups.goldValue,
      bob: Math.random() * Math.PI * 2,
    });
  }
}

/* Foam, fire, spray, sparks, bubbles and gold glints. */
function updateEffects(dt, S) {
  S.parts = S.parts.filter((pt) => {
    pt.life -= dt;
    pt.x += pt.vx * dt;
    pt.y += pt.vy * dt;
    return pt.life > 0;
  });
  if (S.shake > 0) S.shake = Math.max(0, S.shake - dt * 1.4);
  if (S.messageT > 0) S.messageT -= dt;
}

/* The range arc, always on the water: a dashed fan from the firing side. */
function drawArc(ctx, S) {
  const p = S.player;
  if (S.phase === 'over') return;
  const base = broadsideAngle(p);
  const half = SETTINGS.cannon.arcHalfAngle;
  const R = SETTINGS.cannon.range;
  ctx.save();
  ctx.translate(p.x, p.y);
  // Faint wash across the whole fan.
  ctx.fillStyle = p.cooldown > 0 ? 'rgba(168, 58, 44, 0.05)' : 'rgba(168, 58, 44, 0.09)';
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.arc(0, 0, R, base - half, base + half);
  ctx.closePath();
  ctx.fill();
  // Dashed outer edge and the two bearing lines.
  ctx.strokeStyle = p.cooldown > 0 ? 'rgba(120, 40, 28, 0.55)' : 'rgba(120, 40, 28, 0.9)';
  ctx.lineWidth = 2;
  ctx.setLineDash([12, 9]);
  ctx.beginPath();
  ctx.arc(0, 0, R, base - half, base + half);
  ctx.stroke();
  ctx.setLineDash([6, 7]);
  ctx.beginPath();
  ctx.moveTo(Math.cos(base - half) * 34, Math.sin(base - half) * 34);
  ctx.lineTo(Math.cos(base - half) * R, Math.sin(base - half) * R);
  ctx.moveTo(Math.cos(base + half) * 34, Math.sin(base + half) * 34);
  ctx.lineTo(Math.cos(base + half) * R, Math.sin(base + half) * R);
  ctx.stroke();
  ctx.setLineDash([]);
  // Reload tick: a short inner arc that fills as the guns come ready.
  if (p.cooldown > 0) {
    const frac = 1 - p.cooldown / SETTINGS.cannon.cooldown;
    ctx.strokeStyle = 'rgba(46, 38, 32, 0.7)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, 52, base - half, base - half + frac * half * 2);
    ctx.stroke();
  }
  ctx.restore();
}

function drawBalls(ctx, S) {
  ctx.fillStyle = '#1c1410';
  for (const b of S.balls) {
    ctx.beginPath();
    ctx.arc(b.x, b.y, 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(28, 20, 16, 0.35)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(b.x - b.vx * 0.03, b.y - b.vy * 0.03);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
  }
}

function drawPickups(ctx, S, time) {
  for (const pk of S.pickups) {
    const bob = Math.sin(pk.bob + time) * 3;
    ctx.save();
    ctx.translate(pk.x, pk.y + bob);
    if (pk.kind === 'gold') {
      ctx.fillStyle = '#8a6a2f';
      ctx.strokeStyle = SETTINGS.colors.ink;
      ctx.lineWidth = 1.5;
      ctx.fillRect(-13, -9, 26, 18);
      ctx.strokeRect(-13, -9, 26, 18);
      ctx.fillStyle = SETTINGS.colors.gold;
      ctx.fillRect(-13, -3, 26, 5);
      ctx.beginPath();
      ctx.arc(0, -9, 4, Math.PI, 0);
      ctx.stroke();
    } else if (pk.kind === 'repair') {
      ctx.fillStyle = '#7d5a33';
      ctx.strokeStyle = SETTINGS.colors.ink;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.ellipse(0, 0, 12, 15, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = 'rgba(46, 38, 32, 0.6)';
      ctx.beginPath();
      ctx.moveTo(-11, -6);
      ctx.lineTo(11, -6);
      ctx.moveTo(-12, 6);
      ctx.lineTo(12, 6);
      ctx.stroke();
    } else {
      // Crew: a sailor waving from a spar.
      ctx.fillStyle = '#31456b';
      ctx.beginPath();
      ctx.arc(0, -4, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = SETTINGS.colors.ink;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(-8, 4);
      ctx.lineTo(8, 4);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(6, -2);
      ctx.lineTo(14, -12);
      ctx.stroke();
    }
    ctx.restore();
  }
}

function drawEffects(ctx, S) {
  for (const pt of S.parts) {
    const frac = clamp(pt.life / pt.maxLife, 0, 1);
    ctx.save();
    ctx.globalAlpha = frac;
    if (pt.kind === 'wake') {
      ctx.strokeStyle = 'rgba(255, 250, 230, 0.9)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, pt.size * (1.6 - frac * 0.6), Math.PI, Math.PI * 2);
      ctx.stroke();
    } else if (pt.kind === 'fire') {
      ctx.fillStyle = '#ffb347';
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, pt.size * frac + 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#f5edd6';
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, pt.size * frac * 0.5 + 2, 0, Math.PI * 2);
      ctx.fill();
    } else if (pt.kind === 'splash') {
      ctx.strokeStyle = 'rgba(240, 244, 230, 0.95)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(pt.x - pt.size * 0.6, pt.y);
      ctx.lineTo(pt.x - pt.size * 0.9, pt.y - pt.size * (1 - frac) * 2.4);
      ctx.moveTo(pt.x, pt.y);
      ctx.lineTo(pt.x, pt.y - pt.size * (1 - frac) * 3);
      ctx.moveTo(pt.x + pt.size * 0.6, pt.y);
      ctx.lineTo(pt.x + pt.size * 0.9, pt.y - pt.size * (1 - frac) * 2.4);
      ctx.stroke();
    } else if (pt.kind === 'spark') {
      ctx.fillStyle = '#ffb347';
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, pt.size * frac + 1, 0, Math.PI * 2);
      ctx.fill();
    } else if (pt.kind === 'bubble') {
      ctx.strokeStyle = 'rgba(240, 244, 230, 0.9)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, pt.size * (1.4 - frac * 0.4), 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }
}
