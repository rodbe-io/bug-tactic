// Jugador automático sencillo: sirve para medir el balance de cada jardín.
import '../src/data.js';
import '../src/sim.js';
const Z = globalThis.Z;
export function play(gi, hard = false, seed = 1, skill = 1) {
  let r = seed * 7919;
  const rnd = () => ((r = (r * 16807) % 2147483647) / 2147483647);
  const g = new Z.Game(gi, hard);
  const mix = ['cardo', 'cardo', 'calabaza', 'menta', 'colmena', 'dionea', 'cardo', 'girasol', 'calabaza', 'colmena'];
  let n = 0;
  const spend = () => {
    let noWall = false;
    for (let guard = 0; guard < 40; guard++) {
      const ups = g.plants.filter((p) => p.type !== 'seto' && p.level < Z.MAX_LEVEL);
      const wantUp = n > 8 && rnd() < 0.5 && ups.length;
      if (wantUp) { if (!g.upgrade(ups[(rnd() * ups.length) | 0])) return; continue; }
      const walls = g.plants.length - n;
      const type = skill && !noWall && n > 2 && walls < n * 2 ? 'seto' : mix[n % mix.length];
      if (g.money < Z.PLANTS[type].cost) return;
      const cells = g.garden.entries.flatMap((e) => g.route(e));
      const guards = g.plants.filter((p) => p.type !== 'seto' && p.type !== 'colmena');
      // Valor de una ruta: cuántas casillas quedan bajo fuego
      const cover = (route) => route.reduce((a, [x, y]) => a + 0.2 + guards.filter((p) => Math.hypot(p.x - x, p.y - y) < Z.PLANTS[p.type].range).length, 0);
      let best = null, bs = type === 'seto' ? cover(cells) : -1;
      for (let i = 0; i < 14; i++) {
        const c = cells[(rnd() * cells.length) | 0];
        const x = c[0] + ((rnd() * 3) | 0) - 1, y = c[1] + ((rnd() * 3) | 0) - 1;
        const k = g.check(x, y);
        if (!k.ok) continue;
        const route = g.garden.entries.flatMap((e) => g.route(e, k.dist, k.solid));
        const s = type === 'seto' ? cover(route) : cover(route) + 2 * route.filter(([a, b]) => Math.hypot(a - x, b - y) < Z.PLANTS[type].range).length;
        if (s > bs) { bs = s; best = [x, y]; }
      }
      if (!best && type === 'seto') { noWall = true; continue; }
      if (!best || !g.build(type, ...best).ok) return;
      if (type !== 'seto') n++;
    }
  };
  spend(); g.callWave();
  for (let i = 0; g.state === 'play' && i < 60000; i++) { g.update(1 / 30); g.events.length = 0; if (i % 90 === 0) spend(); }
  return { state: g.state, lives: g.lives, wave: g.wave, of: g.garden.waves.length, plants: g.plants.length, time: g.time | 0 };
}
if (process.argv[1]?.endsWith('bot.mjs'))
  for (let gi = 0; gi < 4; gi++) for (const [hard, skill] of [[false, 0], [false, 1], [true, 1]]) {
    const rs = [1, 2, 3, 4].map((s) => play(gi, hard, s, skill));
    console.log(gi, hard ? 'difícil' : 'normal ', skill ? 'laberinto' : 'sin muros', rs.map((x) => `${x.state === 'won' ? 'W' : 'L' + x.wave}/${x.lives}`).join(' '), rs[0].time + 's');
  }
