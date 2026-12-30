// Interfaz: menú, tienda, entrada y bucle principal.
(() => {
  const Z = globalThis.Z;
  const { COLS, ROWS, PLANTS, PESTS, GARDENS } = Z;
  const $ = (id) => document.getElementById(id);
  const canvas = $('board'), ctx = canvas.getContext('2d'), bg = document.createElement('canvas');
  let game = null, paused = false, speed = 1, acc = 0, prev = 0, scale = 40, infoKey = '';
  const ui = { hover: null, type: null, preview: null, selected: null, fx: [], time: 0, routes: [] };

  let save = {};
  try { save = JSON.parse(localStorage.getItem('bugtactic-save')) || {}; } catch {}
  const saveKey = (i, hard) => GARDENS[i].id + (hard ? '-dificil' : '');

  // Una partida en curso por jardín y dificultad: { clave: { at, game } }
  let runs = {};
  try { runs = JSON.parse(localStorage.getItem('bugtactic-runs')) || {}; } catch {}
  function writeRuns() { try { localStorage.setItem('bugtactic-runs', JSON.stringify(runs)); } catch {} }
  function saveRun() {
    if (!game || game.state !== 'play') return;
    const k = saveKey(game.gardenIndex, game.hard);
    if (game.wave || game.plants.length) runs[k] = { at: Date.now(), game: game.toJSON() };
    else delete runs[k];
    writeRuns();
  }
  function dropRun(i, hard) { delete runs[saveKey(i, hard)]; writeRuns(); }
  const savedRun = (i, hard) => Z.Game.restore(runs[saveKey(i, hard)]?.game);
  const waveText = (g) => `oleada ${g.wave} de ${g.garden.waves.length}`;

  function menu() {
    saveRun();
    game = null;
    const last = GARDENS.flatMap((_, i) => [false, true].map((h) => ({ i, h, at: runs[saveKey(i, h)]?.at || 0, g: savedRun(i, h) })))
      .filter((r) => r.g).sort((a, b) => b.at - a.at)[0];
    $('resume').hidden = !last;
    if (last) {
      $('resume').textContent = `Continuar: ${last.g.garden.name}${last.h ? ' (difícil)' : ''}, ${waveText(last.g)}`;
      $('resume').onclick = () => open(last.i, last.h);
    }
    $('menu').hidden = false; $('game').hidden = true;
    const hard = $('hard').checked;
    $('gardens').replaceChildren(...GARDENS.map((g, i) => {
      const b = document.createElement('button');
      const run = savedRun(i, hard);
      const unlocked = i === 0 || run || save[saveKey(i - 1, false)] || save[saveKey(i - 1, true)];
      const stars = save[saveKey(i, hard)] || 0;
      b.className = 'garden';
      b.disabled = !unlocked;
      b.innerHTML = `<canvas></canvas><div><h2>${g.name}</h2><p>${g.note}</p><span class="best">${!unlocked ? 'Completa el jardín anterior' : run ? `En curso: ${waveText(run)}` : stars ? `Superado: ${stars} de 3 flores` : `${g.waves.length} oleadas`}</span></div>`;
      Z.draw.thumb(b.querySelector('canvas'), g);
      b.onclick = () => open(i, hard);
      return b;
    }));
  }

  // Retoma la partida guardada si existe; si no, empieza una nueva
  function open(i, hard) { start(i, hard, savedRun(i, hard)); }

  function start(i, hard, run = null) {
    if (!run) dropRun(i, hard);
    game = run || new Z.Game(i, hard);
    paused = !!run; // al retomar, el jugador decide cuándo seguir
    acc = 0; infoKey = '';
    Object.assign(ui, { hover: null, type: 'cardo', preview: null, selected: null, fx: [] });
    $('menu').hidden = true; $('game').hidden = false; $('end').hidden = true;
    $('gname').textContent = game.garden.name + (hard ? ' (difícil)' : '');
    pauseLabel();
    resize(); refresh();
    if (run) toast('Partida recuperada. Pulsa Seguir');
  }

  function resize() {
    if (!game) return;
    const w = canvas.clientWidth || 960;
    scale = Math.max(16, Math.round((w * (devicePixelRatio || 1)) / COLS));
    for (const c of [canvas, bg]) { c.width = COLS * scale; c.height = ROWS * scale; }
    const b = bg.getContext('2d'); b.scale(scale, scale); Z.draw.garden(b, game.garden);
  }

  // Recalcula la ruta mostrada, incluida la previsualización bajo el cursor
  function refresh() {
    ui.preview = ui.type && ui.hover ? game.check(...ui.hover) : null;
    const p = ui.preview?.ok ? ui.preview : game;
    ui.routes = game.garden.entries.map((e) => game.route(e, p.dist, p.solid));
  }

  let toastT;
  function toast(msg) { $('toast').textContent = msg; $('toast').classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => $('toast').classList.remove('on'), 1600); }

  function pick(type) { ui.type = ui.type === type ? null : type; ui.selected = null; refresh(); }
  function cancel() { ui.type = null; ui.selected = null; refresh(); }
  function upgrade() {
    const p = ui.selected;
    if (p && !game.upgrade(p) && !PLANTS[p.type].wall) toast(p.level >= Z.MAX_LEVEL ? 'Ya está al máximo' : 'Te falta néctar');
  }
  function sell() { if (ui.selected && game.state === 'play') { game.sell(ui.selected); ui.selected = null; refresh(); } }
  function pauseLabel() { $('pause').firstElementChild.textContent = paused ? 'Seguir' : 'Pausa'; }
  function togglePause() { paused = !paused; pauseLabel(); }
  function cycleSpeed() { speed = (speed % 3) + 1; $('speed').firstElementChild.textContent = speed + '×'; }
  function toggleMute() { Z.audio.toggle(); muteLabel(); }
  function muteLabel() { $('mute').firstElementChild.textContent = 'Sonido: ' + (Z.audio.muted ? 'no' : 'sí'); }

  const cell = (ev) => {
    const r = canvas.getBoundingClientRect();
    const x = Math.floor(((ev.clientX - r.left) / r.width) * COLS), y = Math.floor(((ev.clientY - r.top) / r.height) * ROWS);
    return x >= 0 && y >= 0 && x < COLS && y < ROWS ? [x, y] : null;
  };
  canvas.addEventListener('pointermove', (ev) => {
    const h = cell(ev);
    if (String(h) === String(ui.hover)) return;
    ui.hover = h; refresh();
  });
  canvas.addEventListener('pointerleave', () => { ui.hover = null; if (game) refresh(); });
  canvas.addEventListener('contextmenu', (ev) => { ev.preventDefault(); cancel(); });
  canvas.addEventListener('click', (ev) => {
    const h = cell(ev);
    if (!h || game.state !== 'play') return;
    const there = game.at[Z.idx(...h)];
    if (there) { ui.selected = there; ui.type = null; }
    else if (ui.type) { const r = game.build(ui.type, ...h); if (!r.ok) toast(r.reason); }
    else ui.selected = null;
    if (ev.pointerType === 'touch') ui.hover = null;
    refresh();
  });

  addEventListener('keydown', (ev) => {
    if (!game || ev.ctrlKey || ev.metaKey || ev.altKey) return;
    const type = Object.keys(PLANTS).find((t) => PLANTS[t].key === ev.key);
    const act = type ? () => pick(type) : { ' ': togglePause, escape: cancel, n: next, u: upgrade, x: sell, v: cycleSpeed, m: toggleMute }[ev.key.toLowerCase()];
    if (act) { ev.preventDefault(); act(); }
  });
  addEventListener('pointerdown', () => Z.audio.unlock());
  addEventListener('keydown', () => Z.audio.unlock());
  addEventListener('resize', resize);
  document.addEventListener('visibilitychange', () => { if (!document.hidden || !game) return; if (!paused) togglePause(); saveRun(); });
  addEventListener('pagehide', saveRun);
  setInterval(saveRun, 3000); // por si el navegador se cierra de golpe

  // Enviar una oleada reanuda el juego: en pausa quedaría en cola sin que saliera ninguna plaga
  function next() { if (game.callWave() && paused) togglePause(); }
  $('next').onclick = next;
  $('back').onclick = menu;
  $('restart').onclick = () => { if (confirm('¿Empezar este jardín desde la primera oleada? Se borrará la partida en curso.')) start(game.gardenIndex, game.hard); };
  $('pause').onclick = togglePause;
  $('speed').onclick = cycleSpeed;
  $('mute').onclick = toggleMute;
  $('hard').onchange = menu;
  // Sin foco en los botones, para que Espacio siempre sea pausa
  $('game').addEventListener('click', (ev) => { if (ev.detail) ev.target.closest('button')?.blur(); });

  $('shop').append(...Object.entries(PLANTS).map(([t, d]) => {
    const b = document.createElement('button');
    b.dataset.type = t; b.title = `${d.name}: ${d.desc}`; b.setAttribute('aria-label', `${d.name}, ${d.cost} de néctar`);
    b.innerHTML = `<kbd>${d.key}</kbd><canvas></canvas><span>${d.name}</span><b>${d.cost}</b>`;
    Z.draw.icon(b.querySelector('canvas'), t);
    b.onclick = () => pick(t);
    return b;
  }));

  const num = (n) => (n < 10 ? n.toFixed(1) : Math.round(n)).toString().replace('.', ',');
  function stats(type, level, bonus = 0) {
    if (PLANTS[type].wall) return '';
    const s = Z.statsOf(type, level);
    return `<dl><dt>Daño</dt><dd>${num(s.dmg * (1 + bonus))}${PLANTS[type].bees ? ' × 2' : ''}</dd><dt>Alcance</dt><dd>${num(s.range)}</dd><dt>Ataques por segundo</dt><dd>${num(s.rate)}</dd>${s.slow ? `<dt>Ralentiza</dt><dd>${Math.round(s.slow * 100)} %</dd>` : ''}</dl>`;
  }
  function info() {
    const p = ui.selected, el = $('info');
    if (p) {
      const wall = PLANTS[p.type].wall, max = p.level >= Z.MAX_LEVEL, cost = wall || max ? 0 : Z.upgradeCost(p);
      const key = ['p', p.id, p.level, p.bonus, cost && game.money >= cost].join();
      if (key === infoKey) return;
      infoKey = key;
      el.innerHTML = `<h3>${PLANTS[p.type].name}${wall ? '' : `, nivel ${p.level}`}</h3>${wall ? '<p></p>' : `<p>Asociación de cultivos: +${Math.round(p.bonus * 100)} % de daño</p>`}${stats(p.type, p.level, p.bonus)}<div class="acts">${wall ? '' : `<button id="up" ${max || game.money < cost ? 'disabled' : ''}>${max ? 'Nivel máximo' : `Mejorar por ${cost} <kbd>U</kbd>`}</button>`}<button id="sell">Vender por ${game.refund(p)} <kbd>X</kbd></button></div>`;
      if (!wall) $('up').onclick = upgrade;
      $('sell').onclick = sell;
    } else {
      const key = 't' + ui.type;
      if (key === infoKey) return;
      infoKey = key;
      el.innerHTML = ui.type
        ? `<h3>${PLANTS[ui.type].name}</h3><p>${PLANTS[ui.type].desc}</p>${stats(ui.type, 1)}`
        : '<h3>Asociación de cultivos</h3><p>Cada especie distinta que toque a una planta le da +12 % de daño. Los setos no cuentan.</p><p>Toca una planta para mejorarla o venderla.</p>';
    }
  }
  let nextLabel = '', waveShown = null;
  function incoming(wave) {
    if (wave === waveShown) return;
    waveShown = wave;
    $('incoming').replaceChildren(...(wave ? ['Próxima:', ...Z.parseWave(wave).map(({ type, n }) => {
      const el = document.createElement('span');
      el.className = 'pest';
      el.innerHTML = `<canvas aria-hidden="true"></canvas><span>${PESTS[type].name} <b>×${n}</b>${PESTS[type].air ? ' (vuela)' : ''}</span>`;
      Z.draw.pestIcon(el.firstChild, type);
      return el;
    })] : []));
  }
  function hud() {
    $('lives').textContent = game.lives;
    $('money').textContent = game.money;
    $('wave').textContent = `${game.wave}/${game.garden.waves.length}`;
    const n = $('next'), left = game.wavesLeft;
    n.disabled = !left;
    const label = !left ? 'Última oleada en marcha' : game.wave === 0 ? 'Empezar <kbd>N</kbd>' : `Enviar ya: +${Math.floor(game.timer / 3)} néctar (${Math.ceil(game.timer)} s) <kbd>N</kbd>`;
    // Solo si cambia: reescribir en cada cuadro puede tragarse el clic
    if (label !== nextLabel) n.innerHTML = nextLabel = label;
    const timed = left && game.timer < Infinity;
    $('countdown').hidden = !timed;
    if (timed) $('countdown').firstElementChild.style.transform = `scaleX(${game.timer / Z.WAVE_GAP})`;
    incoming(left ? game.garden.waves[game.wave] : '');
    $('s-lives').classList.toggle('low', game.lives <= game.maxLives / 4);
    $('paused').hidden = !paused || game.state !== 'play';
    for (const b of $('shop').children) {
      b.classList.toggle('sel', b.dataset.type === ui.type);
      b.setAttribute('aria-pressed', b.dataset.type === ui.type);
      b.classList.toggle('poor', game.money < PLANTS[b.dataset.type].cost);
    }
    info();
  }

  function finish() {
    const won = game.state === 'won', i = game.gardenIndex, hard = game.hard;
    Z.audio.play(won ? 'won' : 'lost');
    dropRun(i, hard);
    if (won) {
      const k = saveKey(i, hard);
      save[k] = Math.max(save[k] || 0, game.stars());
      try { localStorage.setItem('bugtactic-save', JSON.stringify(save)); } catch {}
    }
    const el = $('end'), more = won && i + 1 < GARDENS.length;
    el.innerHTML = `<h2>${won ? 'El jardín florece' : 'Se comieron la flor'}</h2><p>${won ? `${game.stars()} de 3 flores. Te quedaron ${game.lives} de ${game.maxLives} vidas.` : `Llegaste a la oleada ${game.wave} de ${game.garden.waves.length}.`} Eliminaste ${game.kills} plagas.</p><div>${more ? '<button id="go">Siguiente jardín</button>' : ''}<button id="again">Jugar de nuevo</button><button id="exit">Jardines</button></div>`;
    el.hidden = false;
    if (more) $('go').onclick = () => open(i + 1, hard);
    $('again').onclick = () => start(i, hard);
    $('exit').onclick = menu;
  }

  const LIFE = { boom: 0.35, die: 0.6, leak: 0.7, fire: 0.3 };
  const STEP = 1 / 60;
  function frame(now) {
    const dt = Math.min(0.1, (now - prev) / 1000);
    prev = now;
    if (game) {
      ui.time += dt;
      const was = game.state;
      if (!paused && game.state === 'play') for (acc += dt * speed; acc >= STEP; acc -= STEP) game.update(STEP);
      for (const e of game.events) {
        Z.audio.play(e.t === 'fire' ? e.type : e.t);
        if (LIFE[e.t] && (e.t !== 'fire' || e.type === 'menta' || e.type === 'girasol')) ui.fx.push({ ...e, age: 0, life: LIFE[e.t] });
      }
      game.events.length = 0;
      for (const f of ui.fx) f.age += paused ? 0 : dt * speed;
      ui.fx = ui.fx.filter((f) => f.age < f.life);
      Z.draw.scene(ctx, scale, bg, game, ui);
      hud();
      if (was === 'play' && game.state !== 'play') finish();
    }
    requestAnimationFrame(frame);
  }
  muteLabel();
  menu();
  requestAnimationFrame(frame);
  Z.debug = { get game() { return game; }, ui };
})();
