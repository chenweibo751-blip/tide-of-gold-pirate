'use strict';
/* Tide of Gold — the charted sea.
   A parchment chart: contour ripples, dashed trade routes, islands with palms,
   a compass rose, reef crosses and a sea serpent in the margin. The static
   chart is painted once onto an offscreen canvas; only the wavelet shimmer
   and the drifting routes animate each frame. */

const Sea = {
  layer: null,
  wavelets: [],

  islands: [
    { x: 170, y: 150, r: 72, palms: 3, name: 'Skull Cay' },
    { x: 1270, y: 760, r: 88, palms: 4, name: 'Rum Island' },
    { x: 1255, y: 135, r: 56, palms: 2, name: 'Gull Rock' },
    { x: 195, y: 790, r: 60, palms: 2, name: 'Turtle Shoal' },
  ],

  reefs: [
    { x: 430, y: 690, r: 26 },
    { x: 1010, y: 180, r: 22 },
    { x: 880, y: 800, r: 30 },
  ],

  /* Paint the static chart once. Called from main.js after the page loads. */
  build: function () {
    const W = SETTINGS.width;
    const H = SETTINGS.height;
    const layer = document.createElement('canvas');
    layer.width = W;
    layer.height = H;
    const c = layer.getContext('2d');
    const rnd = mulberry32(20261130);

    // Parchment ground with a faint mottled wash.
    c.fillStyle = SETTINGS.colors.parchment;
    c.fillRect(0, 0, W, H);
    for (let i = 0; i < 900; i++) {
      c.fillStyle = rnd() > 0.5 ? 'rgba(120, 95, 50, 0.05)' : 'rgba(255, 244, 200, 0.06)';
      c.beginPath();
      c.arc(rnd() * W, rnd() * H, 2 + rnd() * 9, 0, Math.PI * 2);
      c.fill();
    }

    // Chart border: double ink rule with corner ornaments.
    c.strokeStyle = SETTINGS.colors.ink;
    c.lineWidth = 3;
    c.strokeRect(14, 14, W - 28, H - 28);
    c.lineWidth = 1;
    c.strokeRect(22, 22, W - 44, H - 44);
    c.fillStyle = SETTINGS.colors.ink;
    for (const [cx, cy] of [[14, 14], [W - 14, 14], [14, H - 14], [W - 14, H - 14]]) {
      c.beginPath();
      c.arc(cx, cy, 5, 0, Math.PI * 2);
      c.fill();
    }

    // Contour ripples: loose concentric rings drifting across the chart.
    c.strokeStyle = SETTINGS.colors.seaLine;
    c.lineWidth = 1;
    for (let i = 0; i < 26; i++) {
      const cx = 60 + rnd() * (W - 120);
      const cy = 60 + rnd() * (H - 120);
      const rings = 2 + Math.floor(rnd() * 3);
      for (let r = 0; r < rings; r++) {
        c.globalAlpha = 0.5 - r * 0.14;
        c.beginPath();
        c.ellipse(cx, cy, 26 + r * 22 + rnd() * 8, 14 + r * 13 + rnd() * 6, rnd() * 0.6, 0, Math.PI * 2);
        c.stroke();
      }
    }
    c.globalAlpha = 1;

    // Dashed trade routes with tiny arrowheads.
    c.strokeStyle = SETTINGS.colors.seaDeep;
    c.lineWidth = 1.5;
    c.setLineDash([10, 8]);
    const routes = [
      [[70, 830], [420, 560], [760, 620], [1120, 380], [1370, 300]],
      [[90, 120], [430, 300], [720, 240], [1080, 420], [1350, 760]],
    ];
    for (const route of routes) {
      c.beginPath();
      c.moveTo(route[0][0], route[0][1]);
      for (let i = 1; i < route.length; i++) c.lineTo(route[i][0], route[i][1]);
      c.stroke();
      const tip = route[route.length - 1];
      const prev = route[route.length - 2];
      const a = Math.atan2(tip[1] - prev[1], tip[0] - prev[0]);
      c.setLineDash([]);
      c.beginPath();
      c.moveTo(tip[0], tip[1]);
      c.lineTo(tip[0] - 14 * Math.cos(a - 0.4), tip[1] - 14 * Math.sin(a - 0.4));
      c.lineTo(tip[0] - 14 * Math.cos(a + 0.4), tip[1] - 14 * Math.sin(a + 0.4));
      c.closePath();
      c.fillStyle = SETTINGS.colors.seaDeep;
      c.fill();
      c.setLineDash([10, 8]);
    }
    c.setLineDash([]);

    // Depth soundings: small italic numbers scattered on open water.
    c.fillStyle = SETTINGS.colors.inkSoft;
    c.font = 'italic 15px Georgia, serif';
    const soundings = [[560, 180, '12'], [980, 560, '9'], [330, 420, '14'], [1150, 620, '7'], [700, 820, '18'], [240, 520, '11']];
    for (const [x, y, n] of soundings) c.fillText(n, x, y);

    // Reefs: crossed rocks with a warning ring.
    for (const reef of this.reefs) {
      c.strokeStyle = SETTINGS.colors.ink;
      c.lineWidth = 2;
      c.beginPath();
      c.moveTo(reef.x - 10, reef.y - 10);
      c.lineTo(reef.x + 10, reef.y + 10);
      c.moveTo(reef.x + 10, reef.y - 10);
      c.lineTo(reef.x - 10, reef.y + 10);
      c.stroke();
      c.setLineDash([3, 5]);
      c.beginPath();
      c.arc(reef.x, reef.y, reef.r, 0, Math.PI * 2);
      c.stroke();
      c.setLineDash([]);
      c.fillStyle = SETTINGS.colors.inkSoft;
      c.font = '13px Georgia, serif';
      c.fillText('reef', reef.x - 12, reef.y + reef.r + 14);
    }

    // Islands: sand, scrub, palms and a name in cartouche script.
    for (const isl of this.islands) {
      c.fillStyle = '#d9bd7a';
      c.strokeStyle = SETTINGS.colors.ink;
      c.lineWidth = 2;
      c.beginPath();
      c.ellipse(isl.x, isl.y, isl.r, isl.r * 0.62, -0.25, 0, Math.PI * 2);
      c.fill();
      c.stroke();
      c.strokeStyle = SETTINGS.colors.seaLine;
      c.lineWidth = 1;
      c.beginPath();
      c.ellipse(isl.x, isl.y, isl.r * 0.62, isl.r * 0.38, -0.25, 0, Math.PI * 2);
      c.stroke();
      c.fillStyle = '#7d9b4e';
      for (let p = 0; p < isl.palms; p++) {
        const px = isl.x - isl.r * 0.5 + p * (isl.r / (isl.palms - 0.2 || 1));
        const py = isl.y - isl.r * 0.22 + (p % 2) * 10;
        c.beginPath();
        c.arc(px, py, 7, 0, Math.PI * 2);
        c.fill();
        c.strokeStyle = SETTINGS.colors.ink;
        c.beginPath();
        c.moveTo(px, py + 6);
        c.lineTo(px, py - 12);
        c.stroke();
        c.strokeStyle = '#7d9b4e';
        c.lineWidth = 2;
        for (let f = 0; f < 4; f++) {
          const fa = -0.4 - f * 0.55;
          c.beginPath();
          c.moveTo(px, py - 12);
          c.quadraticCurveTo(px + 10 * Math.cos(fa), py - 20, px + 16 * Math.cos(fa), py - 12 + 6 * Math.sin(fa));
          c.stroke();
        }
        c.lineWidth = 1;
      }
      c.fillStyle = SETTINGS.colors.ink;
      c.font = 'italic 16px Georgia, serif';
      c.fillText(isl.name, isl.x - 34, isl.y + isl.r * 0.62 + 20);
    }

    // "Here be monsters": a serpent coiling in the lower-right margin.
    c.strokeStyle = SETTINGS.colors.ink;
    c.lineWidth = 2;
    c.beginPath();
    c.moveTo(1080, 830);
    c.bezierCurveTo(1120, 790, 1150, 850, 1190, 815);
    c.bezierCurveTo(1220, 790, 1240, 835, 1270, 810);
    c.stroke();
    c.fillStyle = SETTINGS.colors.ink;
    c.beginPath();
    c.arc(1278, 806, 7, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = SETTINGS.colors.parchment;
    c.beginPath();
    c.arc(1280, 804, 2, 0, Math.PI * 2);
    c.fill();
    c.font = 'italic 15px Georgia, serif';
    c.fillStyle = SETTINGS.colors.inkSoft;
    c.fillText('hic sunt dracones', 1060, 862);

    this.layer = layer;

    // Fixed wavelet marks that shimmer over the static chart.
    this.wavelets = [];
    for (let i = 0; i < 70; i++) {
      this.wavelets.push({ x: 40 + rnd() * (W - 80), y: 40 + rnd() * (H - 80), r: 5 + rnd() * 9, ph: rnd() * Math.PI * 2 });
    }
  },

  /* Keep a ship out of island sand: push it back to the waterline. */
  pushOut: function (x, y, r) {
    for (const isl of this.islands) {
      let dx = x - isl.x;
      let dy = (y - isl.y) / 0.62;
      let d = Math.hypot(dx, dy);
      const min = isl.r + r * 0.8;
      if (d < min) {
        // Dead centre has no push direction; shove it east off the sand.
        if (d < 0.01) { dx = 1; dy = 0; d = 1; }
        const push = (min - d) / d;
        x += dx * push;
        y += dy * push * 0.62;
      }
    }
    return { x: clamp(x, 40, SETTINGS.width - 40), y: clamp(y, 40, SETTINGS.height - 40) };
  },

  /* Draw the chart, the shimmering wavelets and the compass rose. */
  draw: function (ctx, time, windAngle) {
    if (this.layer) ctx.drawImage(this.layer, 0, 0);
    ctx.strokeStyle = 'rgba(111, 92, 51, 0.55)';
    ctx.lineWidth = 1.2;
    for (const w of this.wavelets) {
      const a = 0.25 + 0.3 * Math.sin(time * 1.4 + w.ph);
      ctx.globalAlpha = a;
      ctx.beginPath();
      ctx.arc(w.x, w.y, w.r, Math.PI * 1.15, Math.PI * 1.85);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
    this.drawCompass(ctx, SETTINGS.width - 105, 105, 62, windAngle, time);
  },

  /* Compass rose: eight-point star, N/E/S/W letters, wind arrow. */
  drawCompass: function (ctx, cx, cy, r, windAngle, time) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.fillStyle = 'rgba(239, 224, 180, 0.92)';
    ctx.strokeStyle = SETTINGS.colors.ink;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.72, 0, Math.PI * 2);
    ctx.stroke();
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4 - Math.PI / 2;
      const len = i % 2 === 0 ? r * 0.92 : r * 0.6;
      ctx.fillStyle = i === 0 ? SETTINGS.colors.enemySail : SETTINGS.colors.ink;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(Math.cos(a - 0.09) * r * 0.3, Math.sin(a - 0.09) * r * 0.3);
      ctx.lineTo(Math.cos(a) * len, Math.sin(a) * len);
      ctx.lineTo(Math.cos(a + 0.09) * r * 0.3, Math.sin(a + 0.09) * r * 0.3);
      ctx.closePath();
      ctx.fill();
    }
    ctx.fillStyle = SETTINGS.colors.ink;
    ctx.font = 'bold 15px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText('N', 0, -r - 10);
    ctx.fillText('S', 0, r + 22);
    ctx.fillText('E', r + 14, 5);
    ctx.fillText('W', -r - 14, 5);
    // Wind arrow: points where the wind blows to, gently bobbing.
    ctx.save();
    ctx.rotate(windAngle);
    ctx.strokeStyle = SETTINGS.colors.enemySail;
    ctx.lineWidth = 3;
    const bob = 3 * Math.sin(time * 2);
    ctx.beginPath();
    ctx.moveTo(-r * 0.42 + bob, 0);
    ctx.lineTo(r * 0.42 + bob, 0);
    ctx.stroke();
    ctx.fillStyle = SETTINGS.colors.enemySail;
    ctx.beginPath();
    ctx.moveTo(r * 0.55 + bob, 0);
    ctx.lineTo(r * 0.34 + bob, -7);
    ctx.lineTo(r * 0.34 + bob, 7);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    ctx.restore();
    ctx.textAlign = 'left';
  },
};
