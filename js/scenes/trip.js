// The trip planner, then the same trip drawn as two strings through spacetime.
'use strict';
Scenes.trip = {
  needs: ['globe'], ly: 4.24, e: .05, k: 0, hold: 0, climb: 0, play: true, bd: false,
  space: { glow: [.004, .016, .09], deep: [.0016, .004, .018], haze: [1, 2.2], stars: 1, shadow: false, key: [-.5, .5, .7], keyCol: [2.6, 2.6, 2.7], amb: [.07, .09, .16], fog: 0 },
  room: Props.room('#2f6bff', .35, { size: .16, el: .0, disc: 1.1 }),
  init(S) {
    this.ds = S.choice([[4.24, 'Nearest star'], [40.7, 'TRAPPIST-\u20601'], [26700, 'Centre of the galaxy|Galaxy centre'], [2.5e6, 'Andromeda galaxy|Andromeda']], 4.24, v => { this.ly = v; this.k = 0; if (v > 1000 && this.e > 1e-5) this.sp.set(1e-9); }, 'Destination');
    this.sp = S.slider({ label: 'Speed', value: .05, step: .0005, speedy: true, min: .012, max: 1, from: x => 10 ** (-12 * x), to: e => -Math.log10(e) / 12, fmt: e => e > .005 ? ((1 - e) * 100).toFixed(e > .02 ? 0 : 1) + '%' : this.nines(e), on: (e) => { this.e = e; this.k = Math.min(this.k, .05); } });
    this.tw = S.speed('Traveller’s speed', .8, v => { this.b = v; }, .99); this.b = .8; this.pp = S.button('Play again|Replay', () => { this.climb = 0; this.done = 0; }, true); this.tg = S.toggles([['m', 'Send birthday messages', false]]);
    this.n = S.nums('', '');
  },
  nines(e) { const n = Math.floor(-Math.log10(e) + 1e-9); return (100 - e * 100).toFixed(Math.max(1, Math.min(11, n - 1))) + '%'; },
  step(i, S) { S.only([[this.ds, [0]], [this.sp, [0]], [this.tw, [1, 2]], [this.pp, [1, 2]], [this.tg, [1, 2]]]); this.climb = 0; if (i === 0) this.k = 0; },
  update(dt, S) {
    const e = this.e, b = 1 - e, g = Phys.gammaNear(e), home = 2 * this.ly / b, ship = home / g; S.box.style.setProperty('--sm', 1);
    if (S.step === 0) {
      if (this.k < 1) this.k = Math.min(1, this.k + dt / 7); else if ((this.hold += dt) > 5) { this.k = 0; this.hold = 0; } const q = this.k; this.n.set(0, Fmt.span(home * q), 'pass on Earth'); this.n.set(1, Fmt.span(ship * q), 'pass for you');
      S.note(q >= 1 ? 'You arrive ' + Fmt.span(home - ship) + ' into everyone else’s future.' : q > .47 && q < .55 ? 'Turn round.' : '');
    } else { const T = 10, gb = Phys.gamma(this.b); if (this.climb < T) { const was = this.climb; this.climb = Math.min(T, this.climb + dt * 1.6); if (Math.floor(was) < Math.floor(this.climb)) Sound.tick(true); if (Math.floor(was / gb) < Math.floor(this.climb / gb)) Sound.tick(false, .2); } else if ((this.done = (this.done || 0) + dt) > 6) { this.climb = 0; this.done = 0; }
      const a = Math.floor(this.climb + 1e-6), c = Math.floor(this.climb / gb + 1e-6); this.n.set(0, String(a), a === 1 ? 'birthday at home' : 'birthdays at home'); this.n.set(1, String(c), c === 1 ? 'birthday on the ship' : 'birthdays on the ship'); S.note(this.climb >= T ? 'Home again, ' + (T - T / gb < .1 ? Fmt.span(T - T / gb) : (T - T / gb).toFixed(1) + ' years') + ' younger than your twin.' : this.tg.state.m ? 'Each white line is a birthday message, travelling at light speed. Most catch the ship on its way home.' : ''); }
  },
  draw(S) { S.step === 0 ? this.map(S) : this.strings(S); },
  map(S) {
    R.camera({ target: [.4, .2, 0], yaw: .28 + S.orbit[0], pitch: .24 + S.orbit[1], fov: 30, fit: [12.4, 6.4] }, S.frame);
    const E = [-4.3, -.2, 0], D = [4.9, .5, -2.4], far = this.ly > 1e6, gal = this.ly > 1000 && !far, col = gal || far ? [1.6, 1.3, 1] : this.ly > 10 ? [1.5, .5, .25] : [1.6, .62, .3];
    Props.globe(E, 1.25, { sun: [.5, .45, .8], spin: S.t * .05, t: S.t });
    const path = (q, s) => { const m = [mix(E[0] + 1.3, D[0] - .5, q), mix(E[1], D[1], q) + Math.sin(q * Math.PI) * 1.25 * s, mix(E[2], D[2], q) + Math.sin(q * Math.PI) * 1.9 * s]; return m; };
    const out = [], back = []; for (let i = 0; i <= 60; i++) { out.push(path(i / 60, .9)); back.push(path(1 - i / 60, -.35)); }
    const k = this.k, u = k < .5 ? k * 2 : 2 - k * 2; R.line(out, .03, [.5, .8, 2, .55]); R.line(back, .03, [.5, .8, 2, .55]);
    const lit = k < .5 ? out.slice(0, Math.ceil(60 * k * 2) + 1) : out; if (lit.length > 1) R.line(lit, .05, [1.6, 2.2, 4, 1]); if (k > .5) { const l2 = back.slice(0, Math.ceil(60 * (k * 2 - 1)) + 1); if (l2.length > 1) R.line(l2, .05, [1.6, 2.2, 4, 1]); }
    // the ship's own bends, drawn nose first along the path
    const s = k < .5 ? .9 : -.35, p = path(u, s), p2 = path(clamp(u + (k < .5 ? .01 : -.01)), s), dir = V.norm(V.sub(p2, p)); if (k < 1 && k > 0) { R.push(); R.translate(...p); R.rotate([0, 1, 0], Math.atan2(-dir[2], dir[0])); R.rotate([0, 0, 1], Math.asin(clamp(dir[1], -1, 1))); Props.ship([0, 0, 0], .42, V.mul(S.hue, 1.1), .9, { t: S.t }); R.pop(); }
    if (gal || far) { // Andromeda: a tilted spiral. The centre of our own galaxy, seen from inside it: a bright bulge in a thin band
      const N = far ? 420 : 300, ax = far ? .62 : .10, tl = far ? -.45 : -.12, ct = Math.cos(tl), st = Math.sin(tl);
      for (let i = 0; i < N; i++) { const u = (i + .5) / N, j = hash(i + 4) - .5, h = hash(i + 9); let x, y, c, w;
        if (far) { const r = .12 + 1.08 * Math.pow(u, .7), a = Math.log(r + .12) * 3.6 + (i % 2) * Math.PI + j * .55 + S.t * .02; x = Math.cos(a) * r; y = Math.sin(a) * r * ax; w = .035 + .05 * h; c = V.mul(V.mix([1.5, 1.05, .7], [.45, .75, 1.9], smooth(.15, .7, r)), .34 * (1.15 - .6 * r)); }
        else { x = (hash(i) + hash(i + 50) - 1) * 1.35; y = (j + hash(i + 70) - .5) * (.13 + .30 * Math.exp(-x * x * 9)); w = .03 + .05 * h; c = V.mul([1.7, .95, .45], .5 * Math.exp(-x * x * 1.4)); }
        R.glow([D[0] + x * ct - y * st, D[1] + x * st + y * ct, D[2]], w, c, 1); }
      R.glow(D, far ? .42 : .55, far ? [1.5, 1.2, .9] : [3, 1.9, .9], 1); if (far) { R.glow([D[0] + .55, D[1] - .72, D[2]], .13, [.7, .65, .75], 1); R.glow([D[0] - .35, D[1] + .5, D[2]], .08, [.6, .55, .6], 1); } }
    else { Props.globe(D, .62, { kind: 1, t: S.t, tint: this.ly > 10 ? [1.1, .55, .4] : [1.1, .8, .75] }); if (this.ly > 10) for (let i = 0; i < 7; i++) { const r = .5 + i * .16, a = S.t * (.9 / Math.pow(r, 1.5)) + i * 2; R.sphere([D[0] + Math.cos(a) * r, D[1] + Math.sin(a) * r * .12, D[2] + Math.sin(a) * r], .035, [.7, .6, .55], { emit: .5 }); } }
    S.label('e', [E[0], E[1] - 1.35, 0], 'Earth', { ay: 0, dy: 8 }); S.label('d', [D[0], D[1] - .8, D[2]], ({ 4.24: 'Proxima Centauri', 40.7: 'TRAPPIST-1', 26700: 'Centre of the Milky Way', 2.5e6: 'Andromeda' })[this.ly], { ay: 0, small: (this.ly < 100 ? this.ly : Fmt.big(this.ly)) + ' light years away' });
    R.render(this.space);
  },
  strings(S) { // time runs up, one unit = one year
    const k = .56, T = 10, b = this.b, g = Phys.gamma(b), H = T * k, c = this.climb, X = t => (t < T / 2 ? b * t : b * (T - t)) * k, hue = V.mul(S.hue, 1), y0 = .45, x0 = -1.7;
    R.camera({ target: [x0 + 1.25, 3.15, 0], yaw: .35 + S.orbit[0], pitch: .08 + S.orbit[1], fov: 28, fit: [7.6, 7.0] }, S.frame);
    R.at([x0, y0, 0], () => {
      R.cyl([0, -.4, 0], .5, .05, Props.pal(.8)); Props.person([-.95, -.45, .2], Props.pal(1), 1.0); R.line([[0, 0, 0], [0, H, 0]], .045, [1.1, 1.1, 1.15, .75]); R.line([[0, 0, 0], [X(T / 2), H / 2, 0], [0, H, 0]], .045, [...V.mul(hue, 1.3), .85]);
      const up = [[0, 0, 0], [0, c * k, 0]]; R.line(up, .085, [2.6, 2.6, 2.6, 1]); const tr = [[0, 0, 0]]; if (c > T / 2) tr.push([X(T / 2), H / 2, 0]); tr.push([X(c), c * k, 0]); R.line(tr, .085, [...V.add(V.mul(hue, 3.2), [.25, .25, .25]), 1]);
      for (let i = 1; i <= T; i++) { const on = c >= i - 1e-6, f = on ? Math.exp(-(c - i) * 2) : 0; R.sphere([0, i * k, 0], .115 + f * .05, Props.pal(1), { emit: on ? .7 + f * 4 : 0, rough: .3 }); if (on) R.glow([0, i * k, 0], .22 + f * .5, [1.2 + f * 6, 1.2 + f * 6, 1.2 + f * 6]); }
      const n = Math.floor(T / g + 1e-6); for (let i = 1; i <= n; i++) { const t = i * g, on = c >= t - 1e-6, f = on ? Math.exp(-(c - t) * 2) : 0; R.sphere([X(t), t * k, 0], .125 + f * .05, V.mul(hue, 1.1), { emit: on ? 1.2 + f * 4 : 0, rough: .3 }); if (on) R.glow([X(t), t * k, 0], .25 + f * .5, V.mul(hue, 2.5 + f * 9)); }
      if (this.tg.state.m) for (let i = 1; i < T; i++) { const t0 = i; if (c < t0) continue; const t1 = t0 / (1 - b) < T / 2 ? t0 / (1 - b) : (t0 + b * T) / (1 + b); const e = Math.min(c, t1), fd = 1; R.line([[0, t0 * k, 0], [(e - t0) * k, e * k, 0]], .022, [2.4, 2.4, 2.4, .8 * fd]); if (c < t1) R.glow([(e - t0) * k, e * k, 0], .3, [5, 5, 5]); else R.glow([(t1 - t0) * k, t1 * k, 0], .2, [2, 2, 2]); }
      const tip = [X(c), c * k, 0], out = c < T / 2; if (c < T) { R.push(); R.translate(tip[0], tip[1] + .0, .0); R.rotate([0, 1, 0], out ? 0 : Math.PI); Props.ship([0.02, 0, .32], .3, hue, .8, { t: S.t }); R.pop(); }
      const near = Math.exp(-Math.pow((c - T / 2) * 1.4, 2)); if (near > .02 || S.step === 2) { const q = Math.max(near, S.step === 2 ? .35 + .2 * Math.sin(S.t * 3) : 0); R.glow([X(T / 2), H / 2, 0], .5 + q * .6, V.mul([1, 1, 1], q * 5)); }
      S.label('h', R.world([0, H, 0]), 'they meet again', { ax: 0, dx: 16, ay: .7 }); S.label('t', R.world([X(T / 2), H / 2, 0]), 'turns round', { ax: 0, dx: 20, alpha: S.step === 2 ? 1 : .85 }); S.label('s', R.world([0, H * .28, 0]), 'stays home', { ax: 1, dx: -16 }); S.label('g', R.world([X(1.6), 1.6 * k, 0]), 'travels', { ax: 0, dx: 18, dy: 8 });
    });
    R.render(this.room);
  },
};
