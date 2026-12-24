// Light clocks: one still, one moving. The zigzag is drawn by the pulse itself.
'use strict';
Scenes.clock = {
  room: Props.room('#ff7414', -.24, { size: .13, el: .0 }),
  v: .8, t: 0, ts: 0, ticks: [0, 0], H: 2, C: 2.9, X: 7.4, x: -7.4, trail: [], tau: 0,
  init(S) {
    this.sp = S.speed('Clock’s speed', .8, (v, user) => { this.v = v; if (user) this.reset(); this.eq(); }, .98);
    this.zero = S.button('Restart the count|Restart', () => this.reset()); this.n = S.nums('ticks on your clock', 'ticks on the moving clock'); this.eqEl = document.getElementById('clockEq'); this.eq();
  },
  eq() { const g = Phys.gamma(this.v); this.eqEl.innerHTML = 'At ' + Fmt.pct(this.v) + ' of light speed, one tick over there takes <b>' + (g < 1.0005 ? '1' : g.toFixed(2)) + '</b> of yours.'; },
  reset() { this.ts = this.tau = 0; this.ticks = [0, 0]; this.trail = []; this.x = this.v < .2 ? mix(-2.2, -this.X, this.v / .2) : -this.X; },
  step(i, S) { this.n.el.style.display = i === 1 ? 'none' : ''; S.only([[this.sp, [0, 1, 2]], [this.zero, [0, 2]]]); },
  update(dt, S) {
    this.X = S.narrow ? 5.3 : 7.4; // a shorter road on an upright phone
    const T = 2 * this.H / this.C, g = Phys.gamma(this.v), was = [Math.floor(this.ts / T), Math.floor(this.tau / T)];
    this.ts += dt; this.tau += dt / g; this.x += this.v * this.C * dt; if (this.x > this.X) { this.x = -this.X; this.trail = []; }
    const now = [Math.floor(this.ts / T), Math.floor(this.tau / T)]; if (S.step !== 1) { if (now[0] > was[0]) Sound.tick(true); if (now[1] > was[1]) Sound.tick(false, .22); }
    this.n.set(0, String(now[0])); this.n.set(1, String(now[1])); this.T = T; this.g = g;
    const y = this.y(this.tau); const L = this.trail, q = L[L.length - 1]; if (!q || Math.hypot(this.x - q[0], y - q[1]) > .05) L.push([this.x, y, 0]); if (L.length > 900) L.shift();
  },
  y(tau) { const p = tau / this.T % 1; return .17 + this.H * (1 - Math.abs(2 * p - 1)) + .0; },
  car(x, S, g, wave, still) {
    const col = still ? Props.pal(.95) : V.mul(S.hue, .85), z = still ? -2.6 : 0;
    R.at([x, 0, z], () => { if (!still) R.scale(1 / g, 1, 1); R.box([-.55, -.02 + .05, 0], [1.75, .05, .85], still ? Props.pal(.5) : V.mul(col, .7), { r: .04, rough: .3 }); Props.lightClock([.35, .06, 0], this.H, col); Props.person([-1.35, .08, .1], col, 1.5, { wave }); });
  },
  draw(S) {
    const g = this.g, tri = S.step === 1, d = this.v * g * this.H, H = this.H, w = tri ? Math.max(7.5, 2 * d + 3.6) : S.narrow ? 11.2 : 15.4; this.fw = damp(this.fw || w, w, 4, 1 / 60);
    R.camera({ target: [tri ? 0 : .2, 1.35, tri ? 0 : -.9], yaw: (tri ? -.12 : -.24) + S.orbit[0], pitch: (tri ? .07 : .15) + S.orbit[1], fov: 28, fit: [this.fw, tri ? 4.6 : 6.4] }, S.frame);
    if (!tri) {
      R.box([0, .012, 0], [this.X + 4, .012, 1.0], [.12, .04, .012], { r: .01, rough: .25 });
      this.car(-.35, S, 1, this.ts * 5, true); const ys = this.y(this.ts) + .06; R.pulse([0, ys, -2.6], .8, .9);
      const e = smooth(this.X, this.X - 1.2, Math.abs(this.x)); if (e > .02) { this.car(this.x - .35 / g, S, g, this.tau * 5, false); R.pulse([this.x, this.y(this.tau) + .06, 0], .8, .9 * e); }
      const L = this.trail; if (L.length > 1) { const n = L.length; R.line(L.map(p => [p[0], p[1] + .06, 0]).concat([[this.x, this.y(this.tau) + .06, 0]]), .055, k => { const a = Math.pow(clamp(1 - (1 - k) * n / 420), 1.2); return [3.2, 3, 2.7, a * .95]; }); }
    } else { // one tick, frozen as a triangle
      const per = 2 * H * g / this.C, u = (S.t % (per + 1.1)) / per, k = Math.min(1, u), y0 = .2, x = -d + 2 * d * k, yy = y0 + H * (1 - Math.abs(2 * k - 1)), col = V.mul(S.hue, .85);
      for (const gx of [-d, 0, d]) R.at([gx, 0, 0], () => { R.scale(1 / g, 1, 1); for (const yy of [.05, H + .33]) R.cyl([0, yy, 0], .6, .05, [1, .8, .6], { glass: .10, rough: .2 }); });
      R.at([x, 0, 0], () => { R.scale(1 / g, 1, 1); Props.lightClock([0, 0, 0], H, col); });
      R.pulse([x, yy, 0], .8, 1); const a = [-d, y0, 0], b = [0, y0 + H, 0], c = [0, y0, 0], z = .02;
      R.line([[-d, y0, z], [0, y0 + H, z], [d, y0, z]], .035, [2.6, 2.6, 2.6, .35]); const path = [[-d, y0, z]]; if (k > .5) path.push([0, y0 + H, z]); path.push([x, yy, z]); R.line(path, .075, [4, 4, 4, 1]);
      for (let i = 0; i < 9; i++) R.line([[0, y0 + H * (i + .15) / 9, z], [0, y0 + H * (i + .7) / 9, z]], .05, [...V.mul(hex('#ffb070'), 2), 1]); R.line([a, c], .05, [...V.mul(S.hue, 2.2), 1]);
      S.label('hyp', [-d / 2, y0 + H / 2, 0], g.toFixed(2), { ax: 1, ay: 1, dx: -10, dy: -4, cls: 'big', small: S.small ? 'the path you see' : 'light’s path, as you see it' }); S.label('up', c.map((q, i) => i === 1 ? y0 + H * .42 : q), '1', { ax: 0, dx: 14, cls: 'big', small: S.small ? 'on board' : 'its path on board' }); if (d > .5) S.label('base', [-d / 2, y0, 0], (this.v * g).toFixed(2), { ay: 0, dy: 16, cls: 'big', small: S.small ? 'clock moved' : 'how far the clock moved' });
    }
    R.render(this.room);
  },
};
