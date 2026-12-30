// Simulación pura: sin DOM ni canvas, para poder probarla en Node.
(() => {
  const Z = globalThis.Z;
  const { COLS, ROWS, PLANTS, PESTS } = Z;
  const N = COLS * ROWS;
  const idx = (x, y) => y * COLS + x;
  const inside = (x, y) => x >= 0 && y >= 0 && x < COLS && y < ROWS;
  const DIRS = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, 1.414], [1, -1, 1.414], [-1, 1, 1.414], [-1, -1, 1.414]];
  const WAVE_GAP = 24;
  const SAVE_VERSION = 1; // subir si cambia el formato de la partida guardada

  class Game {
    constructor(gardenIndex, hard = false) {
      const g = (this.garden = Z.GARDENS[gardenIndex]);
      this.gardenIndex = gardenIndex;
      this.hard = hard;
      this.money = g.money;
      this.lives = this.maxLives = g.lives;
      this.wave = 0; // oleadas ya enviadas
      this.timer = Infinity; // la primera la lanza el jugador
      this.time = 0;
      this.kills = 0;
      this.state = 'play';
      this.plants = [];
      this.pests = [];
      this.shots = [];
      this.queue = [];
      this.events = []; // efectos para el dibujo y el sonido
      this.nextId = 1;
      this.solid = new Uint8Array(N);
      this.reserved = new Uint8Array(N);
      for (const [x, y, w, h] of g.blocks)
        for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) this.solid[idx(i, j)] = 1;
      for (const [x, y] of [...g.entries, g.goal]) this.reserved[idx(x, y)] = 1;
      this.at = new Array(N).fill(null);
      this.dist = this.field(this.solid);
    }

    // Distancia de cada casilla a la flor (Dijkstra)
    field(solid) {
      const d = new Float64Array(N).fill(Infinity);
      const [gx, gy] = this.garden.goal;
      d[idx(gx, gy)] = 0;
      const heap = [[0, gx, gy]];
      while (heap.length) {
        const [cd, x, y] = pop(heap);
        if (cd > d[idx(x, y)]) continue;
        for (const [dx, dy, c] of DIRS) {
          const nx = x + dx, ny = y + dy;
          if (!inside(nx, ny) || solid[idx(nx, ny)]) continue;
          if (dx && dy && (solid[idx(x + dx, y)] || solid[idx(x, y + dy)])) continue; // sin cortar esquinas
          const nd = cd + c;
          if (nd < d[idx(nx, ny)] - 1e-9) { d[idx(nx, ny)] = nd; push(heap, [nd, nx, ny]); }
        }
      }
      return d;
    }

    step(x, y, dist = this.dist, solid = this.solid) {
      let best = null, bd = dist[idx(x, y)];
      for (const [dx, dy, c] of DIRS) {
        const nx = x + dx, ny = y + dy;
        if (!inside(nx, ny) || solid[idx(nx, ny)]) continue;
        if (dx && dy && (solid[idx(x + dx, y)] || solid[idx(x, y + dy)])) continue;
        const v = dist[idx(nx, ny)] + c * 0.001;
        if (v < bd) { bd = v; best = [nx, ny]; }
      }
      return best;
    }

    route(entry, dist = this.dist, solid = this.solid) {
      const out = [entry];
      let p = entry;
      while (out.length < N && (p = this.step(p[0], p[1], dist, solid))) out.push(p);
      return out;
    }

    // Devuelve {ok, reason, dist, solid}: dist y solid sirven para previsualizar la ruta
    check(x, y) {
      if (!inside(x, y) || this.solid[idx(x, y)] || this.reserved[idx(x, y)]) return { ok: false, reason: 'Aquí no se puede plantar' };
      for (const e of this.pests)
        if (!e.air && ((Math.round(e.x) === x && Math.round(e.y) === y) || (e.tx === x && e.ty === y))) return { ok: false, reason: 'Hay una plaga en esa casilla' };
      const solid = this.solid.slice();
      solid[idx(x, y)] = 1;
      const dist = this.field(solid);
      const open = this.garden.entries.every(([a, b]) => dist[idx(a, b)] < Infinity) &&
        this.pests.every((e) => e.air || dist[idx(e.tx, e.ty)] < Infinity);
      return open ? { ok: true, dist, solid } : { ok: false, reason: 'No puedes cerrar el camino por completo' };
    }

    build(type, x, y) {
      const def = PLANTS[type];
      if (this.state !== 'play') return { ok: false, reason: 'La partida terminó' };
      if (this.money < def.cost) return { ok: false, reason: 'Te falta néctar' };
      const c = this.check(x, y);
      if (!c.ok) return c;
      const p = { id: this.nextId++, type, x, y, level: 1, spent: def.cost, cd: 0, angle: 0, fired: -9, bonus: 0 };
      this.money -= def.cost;
      this.solid[idx(x, y)] = 1;
      this.at[idx(x, y)] = p;
      this.plants.push(p);
      this.dist = c.dist;
      this.companions();
      this.events.push({ t: 'build', x, y });
      return { ok: true, plant: p };
    }

    sell(p) {
      this.money += this.refund(p);
      this.solid[idx(p.x, p.y)] = 0;
      this.at[idx(p.x, p.y)] = null;
      this.plants.splice(this.plants.indexOf(p), 1);
      this.dist = this.field(this.solid);
      this.companions();
      this.events.push({ t: 'sell', x: p.x, y: p.y });
    }
    refund(p) { return Math.floor(p.spent * 0.75); }

    upgrade(p) {
      if (PLANTS[p.type].wall || p.level >= Z.MAX_LEVEL) return false;
      const c = Z.upgradeCost(p);
      if (this.money < c) return false;
      this.money -= c;
      p.spent += c;
      p.level++;
      this.events.push({ t: 'up', x: p.x, y: p.y });
      return true;
    }

    // Asociación de cultivos: +12 % de daño por cada especie distinta alrededor
    companions() {
      for (const p of this.plants) {
        const kinds = new Set();
        for (const [dx, dy] of DIRS) {
          const q = inside(p.x + dx, p.y + dy) && this.at[idx(p.x + dx, p.y + dy)];
          if (q && q.type !== p.type && !PLANTS[q.type].wall) kinds.add(q.type);
        }
        p.bonus = PLANTS[p.type].wall ? 0 : kinds.size * 0.12;
      }
    }

    get wavesLeft() { return this.garden.waves.length - this.wave; }

    callWave() {
      if (this.state !== 'play' || !this.wavesLeft) return false;
      if (this.timer < Infinity) this.money += Math.floor(this.timer / 3); // premio por adelantarla
      const groups = Z.parseWave(this.garden.waves[this.wave]);
      const scale = this.garden.hp * this.garden.growth ** this.wave * (this.hard ? 1.35 : 1);
      let t = 0, k = 0;
      for (const g of groups) {
        const gap = g.type === 'R' ? 2.5 : g.type === 's' ? 1.3 : g.type === 'c' ? 0.4 : g.type === 'o' ? 0.85 : 0.6;
        for (let i = 0; i < g.n; i++) {
          this.queue.push({ at: this.time + t, type: g.type, scale, wave: this.wave, entry: k++ % this.garden.entries.length });
          t += gap;
        }
        t += 1.5;
      }
      this.wave++;
      this.timer = this.wavesLeft ? WAVE_GAP : Infinity;
      this.events.push({ t: 'wave' });
      return true;
    }

    spawn(type, scale, wave, x, y, tx, ty) {
      const d = PESTS[type];
      const hp = d.hp * scale;
      const e = {
        id: this.nextId++, type, hp, max: hp, x, y, tx, ty, air: !!d.air, armor: (d.armor || 0) * (1 + wave * 0.12),
        bounty: d.bounty + Math.floor(wave / 6), slow: 0, slowT: 0, angle: 0, wave, scale, dead: false, hit: -9,
      };
      this.pests.push(e);
      return e;
    }

    update(dt) {
      if (this.state !== 'play') return;
      this.time += dt;
      if (this.timer < Infinity && (this.timer -= dt) <= 0) { this.timer = 0; this.callWave(); }
      for (let i = 0; i < this.queue.length; i++) {
        const q = this.queue[i];
        if (q.at > this.time) continue;
        const [ex, ey] = this.garden.entries[q.entry];
        const ox = ex === 0 ? -1 : ex === COLS - 1 ? 1 : 0, oy = ox ? 0 : ey === 0 ? -1 : 1;
        this.spawn(q.type, q.scale, q.wave, ex + ox, ey + oy, ex, ey);
        this.queue.splice(i--, 1);
      }
      for (const e of this.pests) this.move(e, dt);
      for (const p of this.plants) this.fire(p, dt);
      for (const s of this.shots) this.fly(s, dt);
      this.shots = this.shots.filter((s) => !s.done);
      this.pests = this.pests.filter((e) => !e.dead);
      if (this.lives <= 0) { this.lives = 0; this.state = 'lost'; }
      else if (!this.wavesLeft && !this.queue.length && !this.pests.length) this.state = 'won';
    }

    move(e, dt) {
      const d = PESTS[e.type];
      if (e.slowT > 0 && (e.slowT -= dt) <= 0) e.slow = 0;
      if (d.regen) e.hp = Math.min(e.max, e.hp + e.max * d.regen * dt);
      let left = d.speed * (1 - e.slow) * dt;
      const [gx, gy] = this.garden.goal;
      if (e.air) { e.tx = gx; e.ty = gy; }
      while (left > 0) {
        const dx = e.tx - e.x, dy = e.ty - e.y, m = Math.hypot(dx, dy);
        if (m > 1e-6) e.angle = Math.atan2(dy, dx);
        if (m > left) { e.x += (dx / m) * left; e.y += (dy / m) * left; break; }
        e.x = e.tx; e.y = e.ty; left -= m;
        if (e.x === gx && e.y === gy) {
          e.dead = true;
          this.lives -= d.lives || 1;
          this.events.push({ t: 'leak', x: gx, y: gy });
          return;
        }
        const n = this.step(e.tx, e.ty);
        if (!n) break;
        [e.tx, e.ty] = n;
      }
    }

    remaining(e) {
      const [gx, gy] = this.garden.goal;
      return e.air ? Math.hypot(gx - e.x, gy - e.y) : this.dist[idx(e.tx, e.ty)] + Math.hypot(e.tx - e.x, e.ty - e.y);
    }

    fire(p, dt) {
      const d = PLANTS[p.type];
      if (d.wall || (p.cd -= dt) > 0) return;
      p.cd = Math.max(p.cd, 0);
      const s = Z.statsOf(p.type, p.level);
      const near = this.pests.filter((e) => !e.dead && (e.air ? d.air : d.ground) && Math.hypot(e.x - p.x, e.y - p.y) <= s.range);
      if (!near.length) return;
      near.sort((a, b) => this.remaining(a) - this.remaining(b));
      const t = near[0], dmg = s.dmg * (1 + p.bonus);
      p.cd = 1 / s.rate;
      p.fired = this.time;
      p.angle = Math.atan2(t.y - p.y, t.x - p.x);
      this.events.push({ t: 'fire', type: p.type, x: p.x, y: p.y, range: s.range, angle: p.angle });
      if (d.slow) {
        for (const e of near) { e.slow = Math.max(e.slow, s.slow); e.slowT = 1.4; this.hurt(e, dmg, true); }
      } else if (d.beam) {
        const cx = Math.cos(p.angle), cy = Math.sin(p.angle);
        for (const e of near) {
          const rx = e.x - p.x, ry = e.y - p.y;
          if (rx * cx + ry * cy > 0 && Math.abs(rx * cy - ry * cx) < 0.4) this.hurt(e, dmg);
        }
      } else if (p.type === 'dionea') this.hurt(t, dmg, true);
      else if (d.bees) for (let i = 0; i < d.bees; i++) this.shot(p, near[i % near.length], dmg, 6);
      else this.shot(p, t, dmg, d.splash ? 6.5 : 13, d.splash);
    }

    shot(p, target, dmg, speed, splash = 0) {
      this.shots.push({ type: p.type, x: p.x, y: p.y, sx: p.x, sy: p.y, target, gx: target.x, gy: target.y, dmg, speed, splash, done: false });
    }

    fly(s, dt) {
      if (!s.target.dead) { s.gx = s.target.x; s.gy = s.target.y; }
      const dx = s.gx - s.x, dy = s.gy - s.y, m = Math.hypot(dx, dy), v = s.speed * dt;
      if (m > v) { s.x += (dx / m) * v; s.y += (dy / m) * v; return; }
      s.done = true;
      if (s.splash) {
        this.events.push({ t: 'boom', x: s.gx, y: s.gy, r: s.splash });
        for (const e of [...this.pests]) if (!e.dead && !e.air && Math.hypot(e.x - s.gx, e.y - s.gy) <= s.splash) this.hurt(e, s.dmg);
      } else if (!s.target.dead) this.hurt(s.target, s.dmg);
    }

    hurt(e, dmg, ignoreArmor = false) {
      if (e.dead) return;
      e.hp -= ignoreArmor ? dmg : Math.max(dmg * 0.25, dmg - e.armor);
      e.hit = this.time;
      if (e.hp > 0) return;
      e.dead = true;
      this.kills++;
      this.money += e.bounty;
      this.events.push({ t: 'die', x: e.x, y: e.y, type: e.type, bounty: e.bounty });
      const hatch = PESTS[e.type].hatch || 0;
      for (let i = 0; i < hatch; i++) this.spawn('p', e.scale * 0.5, e.wave, e.x + (i - 0.5) * 0.5, e.y, ...this.garden.goal);
    }

    // Partida en curso como objeto apto para JSON. Los proyectiles en vuelo se descartan.
    toJSON() {
      const { hard, money, lives, wave, time, kills, plants, pests, queue, nextId } = this;
      return { v: SAVE_VERSION, garden: this.garden.id, hard, money, lives, wave, time, kills, plants, pests, queue, nextId, timer: this.timer < Infinity ? this.timer : null };
    }

    // Devuelve null si el guardado no sirve (dañado o de otra versión)
    static restore(data) {
      try {
        const i = Z.GARDENS.findIndex((g) => g.id === data.garden);
        if (data.v !== SAVE_VERSION || i < 0) return null;
        const { hard, money, lives, wave, time, kills, plants, pests, queue, nextId, timer } = structuredClone(data);
        if (![money, lives, wave, time, kills, nextId].every(Number.isFinite) || lives <= 0 || wave > Z.GARDENS[i].waves.length) return null;
        const g = new Game(i, hard);
        Object.assign(g, { money, lives, wave, time, kills, plants, pests, queue, nextId, timer: timer ?? Infinity });
        for (const p of plants) {
          if (!PLANTS[p.type] || !inside(p.x, p.y) || g.solid[idx(p.x, p.y)]) return null;
          g.solid[idx(p.x, p.y)] = 1;
          g.at[idx(p.x, p.y)] = p;
        }
        if (![...pests, ...queue].every((e) => PESTS[e.type])) return null;
        g.dist = g.field(g.solid);
        g.companions();
        return g;
      } catch { return null; }
    }

    stars() { return this.lives === this.maxLives ? 3 : this.lives >= this.maxLives / 2 ? 2 : 1; }
  }

  function push(h, v) {
    let i = h.push(v) - 1;
    while (i) { const p = (i - 1) >> 1; if (h[p][0] <= h[i][0]) break; [h[p], h[i]] = [h[i], h[p]]; i = p; }
  }
  function pop(h) {
    const top = h[0], last = h.pop();
    if (h.length) {
      h[0] = last;
      for (let i = 0; ;) {
        let c = 2 * i + 1;
        if (c >= h.length) break;
        if (c + 1 < h.length && h[c + 1][0] < h[c][0]) c++;
        if (h[i][0] <= h[c][0]) break;
        [h[c], h[i]] = [h[i], h[c]]; i = c;
      }
    }
    return top;
  }
  Z.WAVE_GAP = WAVE_GAP;
  Z.Game = Game;
  Z.idx = idx;
})();
