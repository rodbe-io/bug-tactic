// Efectos sintetizados con Web Audio; no hay archivos de sonido.
(() => {
  const Z = globalThis.Z;
  let ctx, out;
  const last = {};
  const read = () => { try { return localStorage.getItem('bugtactic-mute') === '1'; } catch { return false; } };
  const A = (Z.audio = {
    muted: read(),
    toggle() { A.muted = !A.muted; try { localStorage.setItem('bugtactic-mute', A.muted ? '1' : '0'); } catch {} },
    unlock() {
      if (!ctx) { ctx = new AudioContext(); out = ctx.createGain(); out.gain.value = 0.22; out.connect(ctx.destination); }
      if (ctx.state === 'suspended') ctx.resume();
    },
    play(name) {
      if (!ctx || A.muted) return;
      const now = ctx.currentTime;
      if (now - (last[name] ?? -1) < 0.06) return; // evita saturar con muchas plantas
      last[name] = now;
      for (const [wave, f0, f1, len, vol, delay = 0] of SOUNDS[name] || []) {
        const o = ctx.createOscillator(), g = ctx.createGain(), t = now + delay;
        o.type = wave;
        o.frequency.setValueAtTime(f0, t);
        o.frequency.exponentialRampToValueAtTime(f1, t + len);
        g.gain.setValueAtTime(vol, t);
        g.gain.exponentialRampToValueAtTime(0.001, t + len);
        o.connect(g).connect(out);
        o.start(t); o.stop(t + len);
      }
    },
  });
  const SOUNDS = {
    cardo: [['triangle', 1500, 700, 0.05, 0.12]],
    menta: [['sine', 420, 640, 0.3, 0.12]],
    colmena: [['sawtooth', 210, 250, 0.12, 0.07]],
    calabaza: [['sine', 170, 90, 0.14, 0.4]],
    dionea: [['square', 260, 70, 0.09, 0.2]],
    girasol: [['sine', 880, 1320, 0.25, 0.2], ['sine', 1108, 1660, 0.25, 0.12]],
    boom: [['triangle', 120, 40, 0.2, 0.5]],
    die: [['triangle', 340, 130, 0.09, 0.18]],
    build: [['sine', 260, 390, 0.1, 0.4]],
    up: [['sine', 392, 392, 0.12, 0.3], ['sine', 587, 587, 0.2, 0.3, 0.09]],
    sell: [['sine', 390, 230, 0.13, 0.3]],
    leak: [['sawtooth', 190, 80, 0.4, 0.4]],
    wave: [['triangle', 294, 294, 0.18, 0.35], ['triangle', 440, 440, 0.3, 0.35, 0.15]],
    won: [392, 494, 587, 784].map((f, i) => ['sine', f, f, 0.45, 0.4, i * 0.14]),
    lost: [330, 277, 220].map((f, i) => ['triangle', f, f * 0.97, 0.5, 0.4, i * 0.22]),
  };
})();
