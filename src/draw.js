// Dibujo vectorial con aire de lámina botánica. Las unidades son casillas.
(() => {
  const Z = globalThis.Z;
  const { COLS, ROWS, PLANTS, PESTS } = Z;
  const INK = '#22372d', T = Math.PI * 2;
  const D = (Z.draw = {});

  const calm = globalThis.matchMedia('(prefers-reduced-motion: reduce)');

  function blob(c, x, y, rx, ry, fill, rot = 0, stroke = true) {
    c.beginPath(); c.ellipse(x, y, rx, ry, rot, 0, T); c.fillStyle = fill; c.fill(); if (stroke) c.stroke();
  }
  function petals(c, n, r, rx, ry, fill, off = 0) {
    for (let i = 0; i < n; i++) { const a = off + (i / n) * T; blob(c, Math.cos(a) * r, Math.sin(a) * r, rx, ry, fill, a); }
  }
  function line(c, ...p) { c.beginPath(); c.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]); c.stroke(); }

  D.plant = (c, type, x, y, { level = 1, angle = 0, kick = 0, time = 0 } = {}) => {
    c.save();
    c.translate(x, y);
    c.strokeStyle = INK; c.lineWidth = 0.035; c.lineCap = c.lineJoin = 'round';
    if (type === 'seto') {
      c.beginPath(); c.roundRect(-0.47, -0.47, 0.94, 0.94, 0.2); c.fillStyle = '#5d8f54'; c.fill(); c.stroke();
      c.lineWidth = 0.03; c.strokeStyle = '#33593a';
      for (const [a, b] of [[-0.24, -0.2], [0.18, -0.26], [0, 0.04], [-0.26, 0.26], [0.26, 0.24]]) { c.beginPath(); c.arc(a, b, 0.11, 0.3, 3.4); c.stroke(); }
      c.restore(); return;
    }
    blob(c, 0, 0, 0.46, 0.46, '#b98d62');
    const s = 0.86 + level * 0.04 + kick * 0.1;
    c.scale(s, s);
    if (type === 'cardo') {
      petals(c, 6, 0.26, 0.17, 0.07, '#6f9a5b');
      c.rotate(angle);
      for (let i = -3; i <= 3; i++) { c.save(); c.rotate(i * 0.32); line(c, 0.1, 0, 0.44 - Math.abs(i) * 0.03, 0); c.restore(); }
      blob(c, 0, 0, 0.19, 0.19, '#9a4fa3');
    } else if (type === 'menta') {
      petals(c, 4, 0.24, 0.21, 0.13, '#7cc9a4', Math.sin(time) * 0.08);
      petals(c, 4, 0.13, 0.14, 0.09, '#b5ead0', T / 8);
    } else if (type === 'colmena') {
      [[0.4, 0.12], [0.36, -0.03], [0.27, -0.17], [0.15, -0.29]].forEach(([w, yy]) => blob(c, 0, yy, w, 0.13, '#f0b93a'));
      blob(c, 0, 0.13, 0.09, 0.08, INK, 0, false);
    } else if (type === 'calabaza') {
      for (const k of [-0.24, 0.24, -0.12, 0.12, 0]) blob(c, k, 0.03, 0.17, 0.32, '#e67b2e');
      blob(c, 0, 0, 0.11, 0.11, INK, 0, false);
      c.rotate(angle); c.fillStyle = '#4d7a42'; c.beginPath(); c.roundRect(0.02, -0.09, 0.38 - kick * 0.12, 0.18, 0.05); c.fill(); c.stroke();
    } else if (type === 'dionea') {
      petals(c, 5, 0.26, 0.17, 0.09, '#6f9a5b');
      c.rotate(angle);
      const open = 0.55 * (1 - kick);
      for (const k of [-1, 1]) {
        c.save(); c.rotate(k * open);
        c.beginPath(); c.moveTo(-0.1, 0); c.quadraticCurveTo(0.12, k * 0.4, 0.46, 0); c.closePath(); c.fillStyle = '#d4476a'; c.fill(); c.stroke();
        for (let i = 0; i < 4; i++) line(c, 0.08 + i * 0.1, 0, 0.1 + i * 0.1, -k * 0.08);
        c.restore();
      }
    } else if (type === 'girasol') {
      petals(c, 12, 0.32, 0.14, 0.065, '#f4c542');
      blob(c, 0, 0, 0.21, 0.21, kick > 0.3 ? '#fff3b0' : '#7a4a26');
      c.rotate(angle); blob(c, 0.1, 0, 0.05, 0.05, '#f4c542', 0, false);
    }
    c.restore();
    if (level > 1) for (let i = 0; i < level - 1; i++) { c.strokeStyle = INK; c.lineWidth = 0.025; blob(c, x + (i - (level - 2) / 2) * 0.2, y + 0.4, 0.075, 0.075, '#fff'); }
  };

  D.pest = (c, e, time) => {
    const d = PESTS[e.type], r = d.r, w = Math.sin(time * d.speed * 9 + e.id);
    c.save();
    c.translate(e.x, e.y);
    c.strokeStyle = INK; c.lineCap = 'round'; c.lineWidth = 0.035;
    if (e.air) { c.globalAlpha = 0.18; blob(c, 0.12, 0.35, r * 0.9, r * 0.5, INK, 0, false); c.globalAlpha = 1; }
    c.rotate(e.angle);
    const legs = (n, len, span) => { for (let i = 0; i < n; i++) { const lx = -span / 2 + (span * i) / (n - 1), k = (i % 2 ? w : -w) * 0.06; line(c, lx, 0, lx + k, len); line(c, lx, 0, lx - k, -len); } };
    if (e.type === 'h') {
      legs(3, 0.23, 0.2);
      blob(c, -0.17, 0, 0.13, 0.1, '#8c2f1d'); blob(c, 0, 0, 0.08, 0.07, '#8c2f1d'); blob(c, 0.14, 0, 0.09, 0.08, '#c93f25');
    } else if (e.type === 'c') {
      legs(6, 0.17, 0.56);
      for (let i = 0; i < 6; i++) blob(c, -0.32 + i * 0.12, Math.sin(time * 14 + i) * 0.04, 0.085, 0.085, i === 5 ? '#c93f25' : '#e0913c');
    } else if (e.type === 'e') {
      legs(3, 0.38, 0.32); blob(c, 0.26, 0, 0.11, 0.15, INK); blob(c, -0.03, 0, 0.3, 0.26, '#2f6f8f'); line(c, -0.33, 0, 0.26, 0);
    } else if (e.type === 'p') {
      const f = 0.65 + Math.abs(w) * 0.35;
      for (const k of [-1, 1]) { blob(c, 0.03, k * 0.2 * f, 0.15, 0.22 * f, '#cdb7dd', k * 0.4); blob(c, -0.15, k * 0.14 * f, 0.11, 0.15 * f, '#a98bc2'); }
      blob(c, 0, 0, 0.2, 0.06, '#5c4670');
    } else if (e.type === 'o') {
      for (let i = 0; i < 5; i++) blob(c, -0.28 + i * 0.14, w * 0.03 * (i % 2 ? 1 : -1), 0.13, 0.15, i === 4 ? '#c93f25' : i % 2 ? '#a9c94b' : '#7fa63a');
    } else if (e.type === 's') {
      blob(c, 0.08, 0, 0.4, 0.13, '#d9c08c'); line(c, 0.42, 0.05, 0.54, 0.12); line(c, 0.42, -0.05, 0.54, -0.12);
      blob(c, -0.07, 0, 0.26, 0.26, '#a8623f'); c.beginPath(); c.arc(-0.07, 0, 0.15, 0, 4.8); c.stroke(); blob(c, -0.07, 0, 0.05, 0.05, INK, 0, false);
    } else {
      legs(3, 0.58, 0.5);
      c.lineWidth = 0.09;
      for (const k of [-1, 1]) { c.beginPath(); c.moveTo(0.42, k * 0.08); c.quadraticCurveTo(0.72, k * 0.36, 0.86, k * 0.06); c.stroke(); }
      c.lineWidth = 0.04;
      blob(c, 0.36, 0, 0.17, 0.24, '#451a14'); blob(c, -0.08, 0, 0.44, 0.38, '#8c2f1d'); line(c, -0.52, 0, 0.36, 0);
    }
    c.restore();
    if (e.slow) { c.strokeStyle = '#3fa37a'; c.lineWidth = 0.05; c.beginPath(); c.arc(e.x, e.y, r + 0.08, 0, T); c.stroke(); }
    if (e.hp < e.max) {
      const y = e.y - r - 0.2;
      c.fillStyle = INK; c.fillRect(e.x - 0.33, y, 0.66, 0.1);
      c.fillStyle = e.hp / e.max > 0.4 ? '#8fce5a' : '#f0653f'; c.fillRect(e.x - 0.31, y + 0.02, 0.62 * Math.max(0, e.hp / e.max), 0.06);
    }
  };

  D.flower = (c, x, y, time, health = 1) => {
    c.save(); c.translate(x, y); c.strokeStyle = INK; c.lineWidth = 0.04;
    petals(c, 5, 0.44, 0.24, 0.16, '#5d8f54', 0.3);
    const n = Math.max(1, Math.ceil(8 * health));
    for (let i = 0; i < n; i++) { const a = (i / 8) * T + Math.sin(time * 0.8) * 0.06; blob(c, Math.cos(a) * 0.33, Math.sin(a) * 0.33, 0.26, 0.15, '#d8472b', a); }
    blob(c, 0, 0, 0.19, 0.19, '#f4c542');
    c.restore();
  };

  // Fondo: c ya está escalado a casillas, con (0,0) en la esquina
  D.garden = (c, g) => {
    c.fillStyle = '#dfe5c3'; c.fillRect(0, 0, COLS, ROWS);
    let s = 7; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
    c.strokeStyle = '#a9b98a'; c.lineWidth = 0.03; c.lineCap = 'round';
    for (let i = 0; i < 240; i++) { const x = rnd() * COLS, y = rnd() * ROWS; line(c, x, y, x + 0.06, y - 0.17); line(c, x, y, x - 0.08, y - 0.12); }
    c.fillStyle = '#22372d30';
    for (let y = 1; y < ROWS; y++) for (let x = 1; x < COLS; x++) { c.beginPath(); c.arc(x, y, 0.035, 0, T); c.fill(); }
    for (const [x, y, w, h, kind] of g.blocks) {
      c.strokeStyle = INK; c.lineWidth = 0.05;
      c.beginPath(); c.roundRect(x + 0.05, y + 0.05, w - 0.1, h - 0.1, kind === 'agua' ? 0.9 : kind === 'muro' ? 0.12 : 0.5);
      c.fillStyle = { agua: '#8fc3cf', muro: '#c9c0ae', maceta: '#c8754c' }[kind]; c.fill(); c.stroke();
      if (kind === 'agua') {
        c.lineWidth = 0.035; c.strokeStyle = '#4f8c9c';
        for (let i = 0; i < w * h * 0.5; i++) { const a = x + 0.7 + rnd() * (w - 1.6), b = y + 0.6 + rnd() * (h - 1.2); c.beginPath(); c.arc(a, b, 0.2, 3.5, 5.9); c.stroke(); }
        c.strokeStyle = INK; blob(c, x + w * 0.3, y + h * 0.65, 0.34, 0.26, '#6f9a5b'); blob(c, x + w * 0.72, y + h * 0.3, 0.28, 0.22, '#6f9a5b');
      } else if (kind === 'muro') {
        c.lineWidth = 0.03;
        for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { if (i) line(c, x + i, y + j + 0.08, x + i, y + j + 0.5); if (j) line(c, x + 0.08, y + j, x + w - 0.08, y + j); line(c, x + i + 0.5, y + j + 0.5, x + i + 0.5, y + j + 0.92); line(c, x + i + 0.08, y + j + 0.5, x + i + 0.92, y + j + 0.5); }
      } else {
        blob(c, x + w / 2, y + h / 2, w * 0.36, h * 0.36, '#6b4a33');
        c.save(); c.translate(x + w / 2, y + h / 2); petals(c, 7, 0.4, 0.34, 0.13, '#4d7a42'); petals(c, 5, 0.18, 0.2, 0.1, '#7fa63a', 0.4); c.restore();
      }
    }
    for (const [x, y] of g.entries) {
      blob(c, x + 0.5, y + 0.5, 0.46, 0.46, '#6b4a33'); blob(c, x + 0.5, y + 0.5, 0.29, 0.29, '#35241a', 0, false);
    }
  };

  D.icon = (canvas, type) => {
    canvas.width = canvas.height = 96;
    const c = canvas.getContext('2d'); c.scale(88, 88); c.translate(0.545, 0.545);
    D.plant(c, type, 0, 0, { angle: -0.6 });
  };
  D.pestIcon = (canvas, type) => {
    canvas.width = canvas.height = 64;
    const c = canvas.getContext('2d'), s = 64 / Math.max(PESTS[type].r * 2.9, 0.95);
    c.scale(s, s); c.translate(32 / s, 32 / s);
    D.pest(c, { type, x: 0, y: 0, angle: 0, id: 0, hp: 1, max: 1 }, 0);
  };
  D.thumb = (canvas, g) => {
    canvas.width = COLS * 20; canvas.height = ROWS * 20;
    const c = canvas.getContext('2d'); c.scale(20, 20); D.garden(c, g); D.flower(c, g.goal[0] + 0.5, g.goal[1] + 0.5, 0);
  };

  // Escena completa. ui: {hover, type, preview, selected, fx, time, routes}
  D.scene = (c, scale, bg, game, ui) => {
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.drawImage(bg, 0, 0);
    c.setTransform(scale, 0, 0, scale, scale / 2, scale / 2); // el centro de cada casilla es entero
    c.setLineDash([0.02, 0.34]); c.lineCap = 'round'; c.lineWidth = 0.12; c.lineDashOffset = calm.matches ? 0 : -ui.time * 0.7;
    c.strokeStyle = ui.preview?.ok ? '#c93f25' : '#7d6a49';
    for (const r of ui.routes) line(c, ...r.flat());
    c.setLineDash([]);
    D.flower(c, ...game.garden.goal, ui.time, game.lives / game.maxLives);
    for (const p of game.plants)
      D.plant(c, p.type, p.x, p.y, { level: p.level, angle: p.angle, kick: Math.max(0, 1 - (game.time - p.fired) / 0.2), time: ui.time });
    for (const e of game.pests) if (!e.air) D.pest(c, e, game.time);
    for (const e of game.pests) if (e.air) D.pest(c, e, game.time);
    c.strokeStyle = INK; c.lineWidth = 0.03;
    for (const s of game.shots) {
      if (s.type === 'calabaza') {
        const all = Math.hypot(s.gx - s.sx, s.gy - s.sy) || 1, k = Math.min(1, Math.hypot(s.x - s.sx, s.y - s.sy) / all);
        blob(c, s.x, s.y - Math.sin(k * Math.PI) * 0.9, 0.15, 0.15, '#e67b2e');
      } else if (s.type === 'colmena') blob(c, s.x, s.y + Math.sin(ui.time * 30) * 0.06, 0.1, 0.08, '#f4c542');
      else { const a = Math.atan2(s.gy - s.y, s.gx - s.x); c.lineWidth = 0.06; line(c, s.x, s.y, s.x - Math.cos(a) * 0.25, s.y - Math.sin(a) * 0.25); c.lineWidth = 0.03; }
    }
    for (const f of ui.fx) {
      const k = f.age / f.life;
      c.globalAlpha = 1 - k;
      if (f.t === 'boom') { c.strokeStyle = '#e67b2e'; c.lineWidth = 0.14 * (1 - k) + 0.02; c.beginPath(); c.arc(f.x, f.y, f.r * (0.35 + 0.65 * k), 0, T); c.stroke(); }
      else if (f.t === 'die') {
        c.fillStyle = '#8c2f1d';
        for (let i = 0; i < 6; i++) { const a = i * 1.05 + f.x * 9; c.beginPath(); c.arc(f.x + Math.cos(a) * k * 0.55, f.y + Math.sin(a) * k * 0.55, 0.07 * (1 - k), 0, T); c.fill(); }
        c.fillStyle = INK; c.font = '600 0.36px system-ui'; c.textAlign = 'center'; c.lineWidth = 0.09; c.strokeStyle = '#fff'; c.strokeText('+' + f.bounty, f.x, f.y - 0.3 - k * 0.5); c.fillText('+' + f.bounty, f.x, f.y - 0.3 - k * 0.5);
      } else if (f.t === 'leak') { c.strokeStyle = '#c93f25'; c.lineWidth = 0.12; c.beginPath(); c.arc(f.x, f.y, 0.5 + k * 1.2, 0, T); c.stroke(); }
      else if (f.type === 'menta') { c.fillStyle = '#7cc9a455'; c.beginPath(); c.arc(f.x, f.y, f.range * (0.4 + 0.6 * k), 0, T); c.fill(); }
      else if (f.type === 'girasol') { c.strokeStyle = '#f4c542'; c.lineWidth = 0.34 * (1 - k); line(c, f.x, f.y, f.x + Math.cos(f.angle) * f.range, f.y + Math.sin(f.angle) * f.range); }
      c.globalAlpha = 1;
    }
    const ring = (x, y, r) => { if (!r) return; c.fillStyle = '#ffffff22'; c.strokeStyle = INK; c.lineWidth = 0.04; c.beginPath(); c.arc(x, y, r, 0, T); c.fill(); c.stroke(); };
    if (ui.selected) {
      const p = ui.selected; ring(p.x, p.y, Z.statsOf(p.type, p.level).range);
      c.strokeStyle = '#c93f25'; c.lineWidth = 0.07; c.strokeRect(p.x - 0.5, p.y - 0.5, 1, 1);
    }
    if (ui.type && ui.hover) {
      const [x, y] = ui.hover;
      if (ui.preview?.ok) { ring(x, y, PLANTS[ui.type].range); c.globalAlpha = 0.7; D.plant(c, ui.type, x, y); c.globalAlpha = 1; }
      else { c.fillStyle = '#c93f2570'; c.fillRect(x - 0.5, y - 0.5, 1, 1); c.strokeStyle = INK; c.lineWidth = 0.09; line(c, x - 0.28, y - 0.28, x + 0.28, y + 0.28); line(c, x + 0.28, y - 0.28, x - 0.28, y + 0.28); }
    }
  };
})();
