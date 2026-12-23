// Small synthesised sounds. Silent until the reader turns sound on.
'use strict';
const Sound = (() => {
  let ax, out, on = false; const subs = [];
  function boot() { if (ax) return; const C = window.AudioContext || window.webkitAudioContext; if (!C) return; ax = new C(); out = ax.createGain(); out.gain.value = 0; const k = ax.createDynamicsCompressor(); out.connect(k); k.connect(ax.destination); }
  function set(v) { on = v; if (v) { boot(); if (!ax) return; ax.resume(); } if (ax) out.gain.setTargetAtTime(v ? .8 : 0, ax.currentTime, .05); subs.forEach(f => f(v)); }
  const env = (g, t, a, peak, d) => { g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(.0001, t + a + d); };
  function tone(f, d = .12, v = .2, type = 'sine', slide = 1) { if (!on || !ax) return; const t = ax.currentTime, o = ax.createOscillator(), g = ax.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (slide !== 1) o.frequency.exponentialRampToValueAtTime(f * slide, t + d); env(g, t, .004, v, d); o.connect(g); g.connect(out); o.start(t); o.stop(t + d + .1); }
  function noise(d = .4, f0 = 400, f1 = 2400, v = .15) { if (!on || !ax) return; const t = ax.currentTime, n = Math.ceil(ax.sampleRate * d), b = ax.createBuffer(1, n, ax.sampleRate), a = b.getChannelData(0); for (let i = 0; i < n; i++) a[i] = Math.random() * 2 - 1; const s = ax.createBufferSource(), q = ax.createBiquadFilter(), g = ax.createGain(); s.buffer = b; q.type = 'bandpass'; q.Q.value = 1.2; q.frequency.setValueAtTime(f0, t); q.frequency.exponentialRampToValueAtTime(f1, t + d); env(g, t, d * .3, v, d * .7); s.connect(q); q.connect(g); g.connect(out); s.start(t); }
  const samples = (a, v = .5) => { if (!on || !ax) return; const b = ax.createBuffer(1, a.length, 44100); b.copyToChannel(a, 0); const s = ax.createBufferSource(), g = ax.createGain(); g.gain.value = v; s.buffer = b; s.connect(g); g.connect(out); s.start(); return s; };
  return { set, tone, noise, samples, tick: (hi, v = .16) => { tone(hi ? 1760 : 990, .07, v, 'triangle'); }, thump: () => tone(110, .35, .5, 'sine', .45), flash: () => { tone(2400, .25, .09, 'sine', .5); noise(.18, 5000, 900, .1); }, good: () => { tone(660, .2, .16); setTimeout(() => tone(990, .4, .16), 110); }, onChange: f => subs.push(f), get on() { return on; }, get ctx() { return ax; } };
})();
