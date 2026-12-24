// 100 m train, 60 m tunnel. Door events are fixed on the ground, then viewed from either seat. 1 unit = 10 m.
'use strict';
Scenes.tunnel = {
  room: Props.room('#12b4f0', -.12, { size: .13, el: .0 }), b: .5, u: 0, view: 'ground', k: -1, play: true, A: 3, L: 5,
  init(S) {
    this.sp = S.speed('Train speed', .5, v => { this.b = v; this.k = Math.min(this.k, -.35); }, .99);
    this.vw = S.choice([['ground', 'Stand by the tunnel|By the tunnel'], ['driver', 'Drive the train|Driving the train']], 'ground', v => { this.view = v; if (this.play) this.k = -1; }, 'Point of view');
    this.vw.el.classList.add('many'); this.mo = S.slider({ label: 'Time', value: 0, min: -1, max: 1, step: .001, fmt: v => this.play ? 'playing' : 'paused', on: (v, user) => { if (user) { this.k = v; this.play = false; this.pp.textContent = 'Play'; } } });
    this.pp = S.button('Pause', () => { this.play = !this.play; this.pp.textContent = this.play ? 'Pause' : 'Play'; }, true); this.n = S.nums('train', 'tunnel');
  },
  step(i, S) { S.only([[this.sp, S.small ? [0] : [0, 1, 2]], [this.vw, [1, 2]], [this.mo, [1, 2]], [this.pp, [1, 2]]]); if (i === 0) { this.vw.set('ground'); this.play = true; } if (i > 0) { if (this.b < .8) this.sp.set(.87); if (i === 1 && !this.saw) { this.saw = 1; this.vw.set('driver'); } } },
  update(dt, S) {
    const goal = this.view === 'driver' ? this.b : 0; this.u = Math.abs(goal - this.u) < .002 ? goal : damp(this.u, goal, 5, dt);
    const b = this.b, g = Phys.gamma(b), fits = this.A - this.L / g, gu = Phys.gamma(this.u); this.fits = fits > 0; this.de = fits > 0 ? Math.min(.3, fits / b * .42) : 0; this.dw = fits > 0 ? fits / b - this.de : 0; // fully shut for dw either side of the middle (ground time); closing takes de, and only starts once the tail is in
    const span = this.span = (11 / Math.max(b, .15)) * (1 + (gu - 1) * .55), kc = gu * this.u * this.A / span, slow = .13 + .87 * smooth(.02, .26, Math.min(Math.abs(this.k - kc), Math.abs(this.k + kc))); /* linger where each door shuts */ if (this.play) { const was = this.k; this.k += dt * slow * Math.max(.24, 3.4 / span); if (this.k > 1) this.k = -1; this.mo.set(this.k, true); if (was < 0 && this.k >= 0 && S.step === 0) this.fits ? Sound.good() : Sound.thump(); }
    const w = Phys.addSpeed(b, -this.u), tl = this.L * 2 / Phys.gamma(w) * 10, tu = this.A * 2 / gu * 10; this.n.set(0, Math.round(tl) + ' m'); this.n.set(1, Math.round(tu) + ' m');
    if (S.step === 0) S.note(this.k > -.02 && this.k < .5 ? (this.fits ? (this.both ? 'It fits. Both doors are shut with the whole train inside.' : 'It fitted. For a moment both doors were shut.') : tl < 60.5 ? 'Only just too long. Go a touch faster.' : 'Too long by ' + Math.round(tl - 60) + (tl < 61.5 ? ' metre' : ' metres') + '. The doors can’t shut.') : ''); else S.note(this.msg || '');
  },
  draw(S) {
    const { b, u, A, L } = this, T = this.k * this.span, w = Phys.addSpeed(b, -u), gw = Phys.gamma(w), gu = Phys.gamma(u), col = V.mul(S.hue, .6);
    const tx = w * T, cx = -u * T; // centres of train and tunnel, both pass 0 at T = 0
    R.camera({ target: [0, 1.7, 0], yaw: -.12 + S.orbit[0], pitch: .12 + S.orbit[1], fov: 28, fit: [S.narrow ? 13.2 : 15.4, 6.2] }, S.frame);
    const wr = X => ((X / gu + cx + 40) % (80 / gu) + 80 / gu) % (80 / gu) - 40 / gu; Props.rails(-60, 60); for (let i = 0; i < 54; i++) R.box([wr(i * 80 / 54), .012, 0], [.13 / gu, .012, 1.15], [.04, .05, .06], { r: .005 });
    // doors: shut between the same two ground moments, seen from this viewpoint
    const g2 = gu, ev = (t, x) => g2 * (t - u * x), shut = (x) => { if (!this.fits) { const q = Math.abs(ev(0, x) - T); return .32 * Math.exp(-q * q * 6); } const a = ev(-this.dw, x), c = ev(this.dw, x), e = this.de * g2; return smooth(a - e, a, T) * (1 - smooth(c, c + e, T)); };
    const s0 = shut(-A), s1 = shut(A); this.both = s0 > .6 && s1 > .6; this.msg = this.view === 'driver' ? (s1 > .6 ? 'The far door is shut. Your nose isn’t there yet.' : s0 > .6 ? 'The near door is shut. Your nose is already out.' : '') : (s0 > .6 && s1 > .6 ? 'Both doors are shut.' : '');
    R.at([cx, 0, 0], () => { R.scale(1 / gu, 1, 1);
      for (let i = 0; i <= 6; i++) { const x = mix(-A, A, i / 6), end = i % 6 === 0; R.push(); R.translate(x, 1.35, 0); R.rotate([0, 1, 0], Math.PI / 2); const pts = []; for (let j = 0; j <= 28; j++) { const q = j / 28 * Math.PI; pts.push([Math.cos(q) * 1.62, Math.sin(q) * 1.62, 0]); } pts.unshift([1.62, -1.35, 0]); pts.push([-1.62, -1.35, 0]); R.line(pts, end ? .14 : .05, [...Props.pal(end ? 1.1 : .75), 1]); R.pop(); }
      R.box([0, .28, -1.62], [A, .28, .05], Props.pal(.75), { r: .02 }); R.box([0, 1.5, -1.62], [A, 1.0, .02], [.8, .95, 1], { glass: .05, rough: .05 }); });
    for (const [x, s, n] of [[-A, s0, 'near door'], [A, s1, 'far door']]) { const X = cx + x / gu, y = 1.45 + (1 - s) * 2.55; R.box([X, y, 0], [.05, 1.42, 1.4], [1, 1, 1], { r: .04, emit: .25 + s * 1.2, rough: .3 }); if (s > .3) R.light([X, 1.6, .4], V.mul([2, 2.6, 3], s)); const lo = S.short || S.narrow; S.label(n, [X, lo ? 0 : 4.35 + (s > .5 ? 0 : 1.2), lo ? 1.4 : 0], S.narrow ? n.replace(' door', s > .6 ? ': shut' : ': open') : n, { small: S.narrow ? '' : s > .6 ? 'shut' : 'open', ay: lo ? 0 : 1, dy: lo ? 6 : 0, ax: S.narrow && gu > 1.3 ? (x < 0 ? 1 : 0) : x < 0 ? 1 - .5 / gu : .5 / gu, alpha: smooth(8.4, 7.6, Math.abs(X)) }); }
    R.at([tx, 0, 0], () => { R.scale(1 / gw, 1, 1); const c = L * 2, seg = c / 3; for (let i = 0; i < 3; i++) R.at([-L + seg * (i + .5) - (i === 2 ? .25 : 0), 0, 0], () => Props.carriage(seg - .16 - (i === 2 ? .3 : 0), col, { h: 2.0, w: .88, roll: tx * gw, front: true }));
      R.push(); R.translate(L - .62, .55, 0); R.box([.0, .95, 0], [.5, 1.0, .86], col, { r: .42, rough: .22 }); R.box([.25, 1.35, 0], [.3, .34, .72], [.02, .03, .04], { r: .2, rough: .05 }); R.pop(); });
    R.glow([tx + L / gw, .95, 0], .5, [3, 3, 2.8]);
    R.render(this.room);
  },
};
