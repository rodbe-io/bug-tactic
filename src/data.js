// Datos del juego: plantas, plagas y jardines. Todo el balance vive aquí.
(() => {
  const Z = (globalThis.Z = globalThis.Z || {});
  Z.COLS = 24;
  Z.ROWS = 15;
  Z.MAX_LEVEL = 4;

  // range en casillas, rate en disparos por segundo
  Z.PLANTS = {
    seto: { name: 'Seto', key: '1', cost: 3, wall: true, desc: 'No ataca. Barato y útil para alargar el camino.' },
    cardo: { name: 'Cardo', key: '2', cost: 12, range: 2.7, dmg: 5, rate: 2.2, ground: true, air: true, desc: 'Espinas rápidas contra todo.' },
    menta: { name: 'Menta', key: '3', cost: 28, range: 2.1, dmg: 2, rate: 1, slow: 0.35, ground: true, air: true, desc: 'Su aroma ralentiza a todas las plagas cercanas.' },
    colmena: { name: 'Colmena', key: '4', cost: 26, range: 4.6, dmg: 13, rate: 1.3, bees: 2, ground: false, air: true, desc: 'Abejas que persiguen solo a plagas voladoras.' },
    calabaza: { name: 'Calabaza', key: '5', cost: 36, range: 4.2, dmg: 17, rate: 0.6, splash: 1.25, ground: true, air: false, desc: 'Lanza semillas que estallan en área. Solo suelo.' },
    dionea: { name: 'Dionea', key: '6', cost: 46, range: 1.7, dmg: 75, rate: 0.45, pierce: true, ground: true, air: false, desc: 'Mordisco enorme que ignora la coraza. Solo suelo, muy corta.' },
    girasol: { name: 'Girasol', key: '7', cost: 64, range: 5.6, dmg: 48, rate: 0.4, beam: true, ground: true, air: true, desc: 'Rayo de sol que atraviesa toda la fila de plagas.' },
  };
  Z.upgradeCost = (p) => Math.round(Z.PLANTS[p.type].cost * [0, 0.9, 1.7, 3][p.level]);
  Z.statsOf = (type, level) => {
    const d = Z.PLANTS[type];
    if (d.wall) return { range: 0, dmg: 0, rate: 0 };
    return {
      range: d.range * (1 + 0.07 * (level - 1)),
      dmg: d.dmg * 1.85 ** (level - 1),
      rate: d.rate * (1 + 0.06 * (level - 1)),
      slow: d.slow ? d.slow + 0.08 * (level - 1) : 0,
    };
  };

  // speed en casillas por segundo
  Z.PESTS = {
    h: { name: 'Hormiga', hp: 20, speed: 1.6, bounty: 2, r: 0.26 },
    c: { name: 'Ciempiés', hp: 15, speed: 2.8, bounty: 2, r: 0.26 },
    e: { name: 'Escarabajo', hp: 36, speed: 1.15, bounty: 4, armor: 2.5, r: 0.33 },
    p: { name: 'Polilla', hp: 17, speed: 1.7, bounty: 3, air: true, r: 0.32 },
    o: { name: 'Oruga', hp: 42, speed: 1.25, bounty: 3, hatch: 2, r: 0.32 },
    s: { name: 'Caracol', hp: 110, speed: 0.75, bounty: 7, regen: 0.012, r: 0.36 },
    R: { name: 'Ciervo volante', hp: 620, speed: 0.85, bounty: 50, armor: 3, lives: 5, r: 0.5 },
  };

  // Obstáculos: [x, y, ancho, alto, tipo]
  Z.GARDENS = [
    {
      id: 'parterre', name: 'El parterre', note: 'Una sola entrada y mucho terreno para tu primer laberinto.',
      money: 90, lives: 20, hp: 0.9, growth: 1.145,
      entries: [[0, 7]], goal: [22, 7],
      blocks: [[5, 2, 2, 2, 'maceta'], [11, 11, 2, 2, 'maceta'], [17, 3, 2, 2, 'maceta']],
      waves: ['h8', 'h12', 'c10', 'h10 e4', 'p8', 'h16 c8', 'e10', 'o8', 'p10 c12', 'R1', 'h24 e6', 's6', 'p14 o6', 'c24 e8', 'R2 h16'],
    },
    {
      id: 'estanque', name: 'El estanque', note: 'El agua parte el jardín en dos orillas y llegan por ambas.',
      money: 120, lives: 20, hp: 1, growth: 1.14,
      entries: [[0, 3], [0, 11]], goal: [22, 7],
      blocks: [[8, 5, 7, 5, 'agua'], [18, 1, 2, 2, 'maceta'], [18, 12, 2, 2, 'maceta']],
      waves: ['h10', 'c10', 'h14 e4', 'p8', 'e10', 'h12 c12', 'o10', 's6', 'p16', 'R1 h10', 'e16', 'c30', 'o12 p8', 's10', 'e14 c14', 'p22', 'h30 s6', 'R2 p10'],
    },
    {
      id: 'patio', name: 'El patio del pozo', note: 'Dos caminos que se cruzan. Defiende donde se juntan.',
      money: 140, lives: 15, hp: 0.97, growth: 1.122,
      entries: [[0, 7], [12, 0]], goal: [20, 12],
      blocks: [[11, 6, 3, 3, 'agua'], [4, 0, 1, 5, 'muro'], [4, 10, 1, 5, 'muro'], [17, 3, 5, 1, 'muro'], [16, 9, 1, 3, 'muro']],
      waves: ['h12', 'e6', 'c14', 'p10', 'h16 e6', 'o10', 's8', 'c18 p8', 'e18', 'R1 c10', 'p20', 'o16', 's10 h12', 'c34', 'e20 p10', 'R2', 'h40', 'o20 s6', 'p28', 'R3 e10'],
    },
    {
      id: 'ruina', name: 'La ruina', note: 'La flor está en el centro y la plaga entra por tres lados.',
      money: 170, lives: 12, hp: 1.05, growth: 1.135,
      entries: [[0, 1], [0, 13], [23, 7]], goal: [11, 7],
      blocks: [[7, 4, 4, 1, 'muro'], [13, 4, 3, 1, 'muro'], [7, 10, 3, 1, 'muro'], [12, 10, 4, 1, 'muro'], [4, 6, 1, 3, 'muro'], [19, 2, 2, 2, 'maceta'], [19, 11, 2, 2, 'maceta']],
      waves: ['h15', 'c15', 'e9', 'p12', 'h18 o6', 's9', 'c24', 'e15 p9', 'o18', 'R1 h15', 'p24', 's12 c12', 'e24', 'h36 p9', 'R3', 'o24', 'c42', 's18', 'p30 e12', 'R3 o12', 'e30 c20', 'R5 p15'],
    },
  ];
  Z.parseWave = (w) => w.split(' ').map((g) => ({ type: g[0], n: +g.slice(1) }));
})();
