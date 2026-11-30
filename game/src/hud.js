'use strict';
/* Tide of Gold — the ship's papers: the crew and cargo panel, title screen,
   and the reckoning at the end. Everything is drawn on the canvas so the
   screenshots show the whole game, panel included. */

function windName(angle) {
  const names = ['E', 'SE', 'S', 'SW', 'W', 'NW', 'N', 'NE'];
  const idx = Math.round(angleWrap(angle) / (Math.PI / 4)) % 8;
  return names[(idx + 8) % 8];
}

function drawPanel(ctx, S) {
  const p = S.player;
  const x = 34;
  const y = 34;
  const w = 268;
  const h = 330;
  ctx.save();
  // Parchment panel with a double ink edge.
  ctx.fillStyle = 'rgba(239, 224, 180, 0.94)';
  ctx.strokeStyle = SETTINGS.colors.panelEdge;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.fill();
  ctx.stroke();
  ctx.lineWidth = 1;
  ctx.strokeRect(x + 5, y + 5, w - 10, h - 10);

  ctx.fillStyle = SETTINGS.colors.ink;
  ctx.textAlign = 'left';
  ctx.font = 'bold 21px Georgia, serif';
  ctx.fillText('TIDE OF GOLD', x + 16, y + 34);
  ctx.font = 'italic 13px Georgia, serif';
  ctx.fillStyle = SETTINGS.colors.inkSoft;
  ctx.fillText('the Black Gull — Captain Dario', x + 16, y + 54);

  ctx.strokeStyle = SETTINGS.colors.seaLine;
  ctx.beginPath();
  ctx.moveTo(x + 16, y + 64);
  ctx.lineTo(x + w - 16, y + 64);
  ctx.stroke();

  // Hull bar.
  ctx.font = 'bold 15px Georgia, serif';
  ctx.fillStyle = SETTINGS.colors.ink;
  ctx.fillText('Hull', x + 16, y + 92);
  ctx.fillStyle = 'rgba(46, 38, 32, 0.25)';
  ctx.fillRect(x + 76, y + 80, 150, 13);
  ctx.fillStyle = p.hull > 50 ? '#5d7d3a' : p.hull > 25 ? '#c9922e' : '#a83a2c';
  ctx.fillRect(x + 77, y + 81, 148 * clamp(p.hull / SETTINGS.player.hull, 0, 1), 11);
  ctx.strokeStyle = SETTINGS.colors.ink;
  ctx.lineWidth = 1;
  ctx.strokeRect(x + 76, y + 80, 150, 13);
  ctx.fillStyle = SETTINGS.colors.ink;
  ctx.font = '13px Georgia, serif';
  ctx.fillText(Math.ceil(p.hull) + '', x + 232, y + 92);

  // Crew and cargo rows.
  const rows = [
    ['Crew', p.crew + ' hands'],
    ['Gold', p.gold + ' pieces'],
    ['Shot', p.balls + ' balls'],
    ['Rum', p.rum + ' cask' + (p.rum === 1 ? '' : 's') + '  (R: drink)'],
    ['Wave', 'No. ' + S.wave + ' — ' + S.sunk + ' sunk'],
  ];
  let ry = y + 122;
  ctx.font = '15px Georgia, serif';
  for (const [label, value] of rows) {
    ctx.fillStyle = SETTINGS.colors.inkSoft;
    ctx.fillText(label, x + 16, ry);
    ctx.fillStyle = SETTINGS.colors.ink;
    ctx.fillText(value, x + 86, ry);
    ry += 26;
  }

  // Wind row: a small arrow and the point of the compass.
  ctx.fillStyle = SETTINGS.colors.inkSoft;
  ctx.fillText('Wind', x + 16, ry);
  ctx.save();
  ctx.translate(x + 116, ry - 5);
  ctx.rotate(S.windAngle);
  ctx.strokeStyle = SETTINGS.colors.enemySail;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(-12, 0);
  ctx.lineTo(12, 0);
  ctx.stroke();
  ctx.fillStyle = SETTINGS.colors.enemySail;
  ctx.beginPath();
  ctx.moveTo(17, 0);
  ctx.lineTo(8, -5);
  ctx.lineTo(8, 5);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  ctx.fillStyle = SETTINGS.colors.ink;
  ctx.fillText('from ' + windName(S.windAngle + Math.PI), x + 138, ry);
  ry += 26;

  // Sail gear row.
  ctx.fillStyle = SETTINGS.colors.inkSoft;
  ctx.fillText('Sail', x + 16, ry);
  ctx.fillStyle = SETTINGS.colors.ink;
  const gear = ['Furled', 'Slow', 'Cruise', 'Full sail'][p.sail];
  ctx.fillText(gear + '  (W/S)', x + 86, ry);
  ry += 26;

  // Cannon readiness.
  ctx.fillStyle = SETTINGS.colors.inkSoft;
  ctx.fillText('Guns', x + 16, ry);
  ctx.fillStyle = p.cooldown > 0 ? SETTINGS.colors.enemySail : '#5d7d3a';
  ctx.fillText(p.cooldown > 0 ? 'Reloading ' + p.cooldown.toFixed(1) + 's' : 'Ready — ' + (p.side === 1 ? 'starboard' : 'port'), x + 86, ry);

  // Bottom hint strip.
  ctx.font = '13px Georgia, serif';
  ctx.fillStyle = SETTINGS.colors.inkSoft;
  ctx.fillText('A/D steer · Space fire · Q/E choose side', x + 16, y + h - 14);
  ctx.restore();
}

function drawTitle(ctx, S) {
  const W = SETTINGS.width;
  const H = SETTINGS.height;
  ctx.save();
  ctx.fillStyle = 'rgba(46, 38, 32, 0.45)';
  ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#f5edd6';
  ctx.font = 'bold 64px Georgia, serif';
  ctx.fillText('TIDE OF GOLD', W / 2, 250);
  ctx.font = 'italic 24px Georgia, serif';
  ctx.fillStyle = '#e9d6a4';
  ctx.fillText('— Black sails, broadside guns, and a sea full of gold —', W / 2, 292);
  ctx.font = '18px Georgia, serif';
  ctx.fillStyle = '#f5edd6';
  const lines = [
    'W / S — raise and lower sail      A / D — work the helm',
    'SPACE — fire a broadside      Q / E — choose port or starboard',
    'R — drink rum to patch the hull      Click the sea to set a course',
    'Sink frigates, scoop their gold, and mind the wind.',
  ];
  let ly = 360;
  for (const line of lines) {
    ctx.fillText(line, W / 2, ly);
    ly += 32;
  }
  const blink = 0.75 + 0.25 * Math.sin(S.time * 3);
  ctx.globalAlpha = blink;
  ctx.font = 'bold 26px Georgia, serif';
  ctx.fillText('Press SPACE to set sail', W / 2, 540);
  ctx.globalAlpha = 1;
  ctx.restore();
  ctx.textAlign = 'left';
}

function drawGameOver(ctx, S) {
  const W = SETTINGS.width;
  const H = SETTINGS.height;
  const p = S.player;
  ctx.save();
  ctx.fillStyle = 'rgba(46, 38, 32, 0.55)';
  ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#f5edd6';
  ctx.font = 'bold 52px Georgia, serif';
  ctx.fillText(p.hull <= 0 ? 'THE GULL GOES DOWN' : 'THE TIDE IS YOURS', W / 2, 260);
  ctx.font = 'italic 22px Georgia, serif';
  ctx.fillStyle = '#e9d6a4';
  ctx.fillText(
    p.hull <= 0 ? 'Your hull gave out — but the gold stays counted.' : 'Every frigate on the chart has struck its colours.',
    W / 2, 300,
  );
  ctx.font = '22px Georgia, serif';
  ctx.fillStyle = '#f5edd6';
  const acc = S.stats.shots > 0 ? Math.round((100 * S.stats.hits) / S.stats.shots) : 0;
  const rows = [
    'Gold plundered:  ' + p.gold + ' pieces',
    'Frigates sunk:  ' + S.sunk + '   ·   Wave reached:  ' + S.wave,
    'Shots fired:  ' + S.stats.shots + '   ·   Hits:  ' + acc + '%',
    'Crew standing:  ' + p.crew + ' hands',
  ];
  let ry = 380;
  for (const row of rows) {
    ctx.fillText(row, W / 2, ry);
    ry += 40;
  }
  const blink = 0.75 + 0.25 * Math.sin(S.time * 3);
  ctx.globalAlpha = blink;
  ctx.font = 'bold 24px Georgia, serif';
  ctx.fillText('Press R to sail again', W / 2, 580);
  ctx.globalAlpha = 1;
  ctx.restore();
  ctx.textAlign = 'left';
}

function drawToast(ctx, S) {
  if (S.messageT <= 0 || !S.message) return;
  ctx.save();
  ctx.globalAlpha = clamp(S.messageT, 0, 1);
  ctx.font = 'bold 20px Georgia, serif';
  ctx.textAlign = 'center';
  const W = SETTINGS.width;
  const tw = ctx.measureText(S.message).width;
  ctx.fillStyle = 'rgba(239, 224, 180, 0.95)';
  ctx.strokeStyle = SETTINGS.colors.ink;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.rect(W / 2 - tw / 2 - 18, 46, tw + 36, 36);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = SETTINGS.colors.ink;
  ctx.fillText(S.message, W / 2, 71);
  ctx.restore();
  ctx.textAlign = 'left';
}
