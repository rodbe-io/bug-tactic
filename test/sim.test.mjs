import test from 'node:test';
import assert from 'node:assert/strict';
import { play } from './bot.mjs';
const Z = globalThis.Z;
const run = (g, s) => { for (let i = 0; i < s * 60; i++) g.update(1 / 60); };

test('todos los jardines tienen camino desde cada entrada', () => {
  Z.GARDENS.forEach((_, i) => { const g = new Z.Game(i); for (const e of g.garden.entries) assert.deepEqual(g.route(e).at(-1), g.garden.goal); });
});
test('no se puede cerrar el paso por completo', () => {
  const g = new Z.Game(0); g.money = 999;
  let refused = 0;
  for (let y = 0; y < Z.ROWS; y++) if (!g.build('seto', 9, y).ok) refused++;
  assert.equal(refused, 1);
  assert.deepEqual(g.route([0, 7]).at(-1), g.garden.goal);
});
test('sin defensas se pierde', () => {
  const g = new Z.Game(0); g.callWave(); run(g, 200);
  assert.equal(g.state, 'lost'); assert.equal(g.lives, 0);
});
test('las plagas rodean un muro levantado a mitad de camino', () => {
  const g = new Z.Game(0); g.money = 999; g.callWave(); run(g, 4);
  for (let y = 2; y < 13; y++) g.build('seto', 10, y);
  for (let i = 0; i < 1200; i++) { g.update(1 / 60); for (const e of g.pests) if (e.x >= 0) assert.ok(!g.solid[Z.idx(e.tx, e.ty)]); }
  assert.ok(g.lives < g.maxLives);
});
test('asociación de cultivos y venta', () => {
  const g = new Z.Game(0); g.money = 100;
  const a = g.build('cardo', 5, 7).plant, b = g.build('menta', 6, 7).plant;
  g.build('seto', 4, 7);
  assert.equal(a.bonus, 0.12);
  g.sell(b); assert.equal(a.bonus, 0); assert.equal(g.money, 100 - 12 - 28 - 3 + 21);
});
test('las defensas de suelo no tocan a las voladoras', () => {
  const g = new Z.Game(0); g.money = 999; g.build('dionea', 10, 6); g.build('calabaza', 11, 6);
  const e = g.spawn('p', 1, 0, 8, 7, 22, 7); run(g, 4); assert.equal(e.hp, e.max);
});
test('el primer jardín se puede ganar', () => {
  assert.ok([1, 2, 3, 4, 5, 6].some((s) => play(0, false, s).state === 'won'));
});
test('una partida guardada se retoma igual y sigue siendo la misma', () => {
  const g = new Z.Game(1); g.money = 300;
  for (const [t, x, y] of [['cardo', 5, 3], ['menta', 6, 4], ['calabaza', 5, 10], ['seto', 7, 3]]) assert.ok(g.build(t, x, y).ok);
  g.upgrade(g.plants[0]); g.callWave(); run(g, 5);
  while (g.shots.length) g.update(1 / 60);
  const r = Z.Game.restore(JSON.parse(JSON.stringify(g)));
  assert.ok(g.pests.length && g.queue.length);
  assert.deepEqual(r.toJSON(), g.toJSON());
  run(g, 40); run(r, 40);
  assert.deepEqual(r.toJSON(), g.toJSON());
});
test('conserva la espera infinita antes de la primera oleada', () => {
  const g = new Z.Game(0); g.build('cardo', 5, 7);
  assert.equal(Z.Game.restore(JSON.parse(JSON.stringify(g))).timer, Infinity);
});
test('un guardado dañado se ignora', () => {
  for (const d of [undefined, null, {}, { v: 1, garden: 'parterre' }, { v: 99, garden: 'parterre' }]) assert.equal(Z.Game.restore(d), null);
});
