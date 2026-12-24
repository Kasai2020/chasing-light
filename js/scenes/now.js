// The flash, the two doors, and who says which opened first. Positions come from exact changes of viewpoint.
'use strict';
Scenes.now = {
  room: Props.room('#10c890', -.1, { size: .13, el: .0 }), V: .6, L: 4, u: .6, view: 'train', t: -2.4, tilt: .5, s: -1.6,
  init(S) {
    this.vw = S.choice([['train', 'Ride the train|On the train'], ['platform', 'Stand on the platform|On the platform']], 'train', v => { this.view = v; this.t = -2; this.told = 0; }, 'Point of view');
    this.go = S.button('Play again|Replay', () => { this.t = -2; this.told = 0; }, true);
    this.sp = S.slider({ label: 'Train passes you at|Train passes at', value: .5, min: -.9, max: .9, step: .01, fmt: v => Math.abs(v) < .005 ? 'you’re on board' : Fmt.pct(Math.abs(v)) + (v > 0 ? ' of light →' : ' of light ←'), on: v => { this.tilt = v; } });
  },
  step(i, S) { S.only([[this.vw, [0, 1]], [this.go, [0, 1]], [this.sp, [2]]]); if (i === 0 && !this.asked) this.vw.set('train'); if (i === 1 && this.view === 'train') this.vw.set('platform'); S.note(''); },
  answered() { this.asked = true; this.vw.set('platform'); },
  update(dt, S) {
    const goal = this.view === 'train' ? this.V : 0; this.u = Math.abs(goal - this.u) < .002 ? goal : damp(this.u, goal, 5, dt);
    if (S.step < 2) {
      const w = this.w = Phys.addSpeed(this.V, -this.u), g = Phys.gamma(w), l = this.L / g; this.tb = l / (1 + w); this.tf = l / (1 - w); const was = this.t; this.t += dt * 1.75 * (this.t < 0 ? .8 : 1);
      if (was < 0 && this.t >= 0) Sound.flash(); if (was < this.tb && this.t >= this.tb) Sound.tone(660, .2, .2); if (was < this.tf && this.t >= this.tf) Sound.tone(880, .2, .2);
      if (this.t > Math.max(this.tf, this.tb) + 4.2) this.t = -2; const same = Math.abs(this.tf - this.tb) < .05;
      S.note(this.t > this.tf ? (same ? 'Both doors opened at the same moment.' : 'The back door opened first.') : this.t > this.tb && !same ? 'The back door is open. The front one is still waiting.' : '');
    } else { const was = this.s; this.s += dt * 2.0; if (this.s > 8.6) this.s = -1.8; const b = this.tilt, tb = this.L * (1 - b), tf = this.L * (1 + b); this.o = [tb, tf]; for (const [q, f] of [[tb, 660], [tf, 880], [0, 1300]]) if (was < q && this.s >= q) Sound.tone(f, .2, .16);
      S.note(this.s < 0 ? '' : this.s < Math.min(tb, tf) ? 'First, the flash.' : Math.abs(b) < .02 ? 'Then both doors, together.' : this.s < Math.max(tb, tf) ? 'Then the ' + (b > 0 ? 'back' : 'front') + ' door.' : 'Then the ' + (b > 0 ? 'front' : 'back') + ' door.'); }
  },
  door(x, y0, open, hit, col) { const h = 1.12; R.box([x, y0 + h + open * 2.05, 0], [.07, h, .82], col, { r: .04, rough: .3, emit: .15 + hit * 5 }); if (hit > .02) R.light([x, y0 + h, 0], V.mul([1.6, 3, 2.4], hit)); },
  draw(S) { S.step === 2 ? this.loaf(S) : this.train(S); },
  train(S) {
    const w = this.w, g = Phys.gamma(w), t = this.t, x0 = w * t, col = V.mul(S.hue, .55), pu = -this.u, pg = Phys.gamma(this.u);
    R.camera({ target: [w * 2.6, 1.55, 0], yaw: -.1 + S.orbit[0], pitch: .13 + S.orbit[1], fov: 28, fit: [S.narrow ? 10 + 2.6 * Math.min(1, Math.abs(w) / .5) : 13.4, 5.6] }, S.frame);
    // platform world: rails, lamp posts, person; all moving left at the viewer's own speed
    const px = pu * t, wrap = X => ((X / pg + px + 30) % (60 / pg) + 60 / pg) % (60 / pg) - 30 / pg;
    Props.rails(-40, 40, 0); for (let i = 0; i < 40; i++) R.box([wrap(i * 1.5), .012, 0], [.13 / pg, .012, 1.15], [.05, .06, .055], { r: .005 });
    for (let i = 0; i < 5; i++) { const X = wrap(i * 12 + 3); R.cyl([X, 1.5, -2.6], .04 , 1.5, Props.METAL, { metal: 1, rough: .3 }); R.sphere([X, 3.1, -2.6], .16, [1, 1, 1], { emit: 1.4 }); }
    R.at([px + .0, 0, 2.35], () => { R.scale(1 / pg, 1, 1); R.box([0, .1, 0], [1.5, .1, .5], Props.pal(.6), { r: .04 }); Props.person([0, .2, 0], Props.pal(1), 1.35); });
    const hb = clamp((t - this.tb) * 2.4), hf = clamp((t - this.tf) * 2.4), fl = (q) => t > q ? Math.exp(-(t - q) * 2.2) : 0;
    R.at([x0, 0, 0], () => { R.scale(1 / g, 1, 1); Props.carriage(this.L * 2, col, { roll: w * t, h: 2.45, w: .95 }); Props.person([-1.1, .68, .1], col, 1.35); R.cyl([0, 2.62, 0], .02, .3, Props.DARK); R.sphere([0, 2.15, 0], .17, [1, 1, 1], { emit: t < 0 ? .5 : 1.2 + 9 * Math.exp(-t * 2) }); });
    this.door(x0 - this.L / g, .68, hb, fl(this.tb), Props.pal(1)); this.door(x0 + this.L / g, .68, hf, fl(this.tf), Props.pal(1));
    if (t >= 0) { const y = 2.15, a = Math.min(1, t), ends = [[-1, this.tb], [1, this.tf]]; for (const [d, q] of ends) { const x = d * Math.min(t, q); if (t < q + .0) { R.pulse([x, y, 0], .85, 1); R.line([[x - d * Math.min(t, 2.6), y, 0], [x, y, 0]], .06, k => [4, 4, 4, k * k]); } }
      if (t < this.tf) { const pt = []; for (let i = 0; i <= 72; i++) { const q = i / 72 * TAU; pt.push([Math.cos(q) * t, y + Math.sin(q) * t, 0]); } R.line(pt, .025, [2, 2.6, 2.4, .38 * Math.exp(-t * .1)]); }
      if (w > .05) { R.sphere([0, y, 0], .05, [1, 1, 1], { emit: 2 }); S.label('o', [0, y, 0], 'where it flashed', { ay: S.narrow ? 0 : 1, dy: S.narrow ? 12 : -14, alpha: clamp(t) * .9 }); } }
    S.label('b', [x0 - this.L / g, 3.55, 0], 'back door', { alpha: .95 }); S.label('f', [x0 + this.L / g, 3.55, 0], 'front door', { alpha: .95 });
    R.render(this.room);
  },
  loaf(S) { // x across, time up. The slice is everything one observer calls "now".
    const L = this.L, b = this.tilt, col = V.mul(S.hue, .55), H = 8.2, D = 1.5;
    R.camera({ target: [0, 4.0, 0], yaw: .5 + S.orbit[0], pitch: .2 + S.orbit[1], fov: 28, fit: [12.6, 10.2] }, S.frame);
    R.at([0, .35, 0], () => {
      for (const x of [-L, L]) for (const z of [-D, D]) R.line([[x, 0, z], [x, H, z]], .03, [...V.mul(S.hue, .9), .55]);
      for (let i = 0; i <= 8; i++) { const y = i * H / 8; R.line([[-L, y, -D], [L, y, -D], [L, y, D], [-L, y, D], [-L, y, -D]], .018, [...V.mul(S.hue, .8), .34]); R.at([0, y, 0], () => { R.box([0, 0, 0], [L, .012, D], V.mul(S.hue, .5), { glass: .055, rough: 1, r: .004 }); }); }
      const y0 = 0, ev = [[-L, L, this.o[0], 'back door opens'], [L, L, this.o[1], 'front door opens']];
      R.line([[0, y0, 0], [-L, L, 0]], .06, [3.4, 3.4, 3.4, 1]); R.line([[0, y0, 0], [L, L, 0]], .06, [3.4, 3.4, 3.4, 1]);
      const hit = q => this.s > q ? Math.exp(-(this.s - q) * 1.1) : 0; const hf = hit(0); R.sphere([0, 0, 0], .17 + hf * .1, [1, 1, 1], { emit: 1.5 + hf * 6 }); R.glow([0, 0, 0], .5 + hf * 1.3, [2 + hf * 6, 2 + hf * 6, 2 + hf * 6]);
      for (const [x, y, q, n] of ev) { const h = hit(q), done = this.s > q; R.sphere([x, y, 0], .2 + h * .12, [1, 1, 1], { emit: done ? 1.6 + h * 5 : .15 }); if (done) R.glow([x, y, 0], .5 + h * 1.6, V.mul([1, 1, 1], 1.4 + h * 7)); S.label(n, R.world([x, y, 0]), n, { ax: x < 0 ? 1 : 0, dx: x < 0 ? -18 : 18, ay: .5 }); }
      S.label('fl', R.world([0, 0, 0]), 'flash', { ay: 0, dy: 16 });
      const W = L + 1.3, th = Math.atan(b); R.push(); R.translate(0, this.s, 0); R.rotate([0, 0, 1], -th); R.box([0, 0, 0], [W / Math.cos(th), .015, D + .35], [.75, 1, .92], { glass: .30, rough: .1, r: .005, emit: .35 }); R.pop();
      const e = (x, z) => [x, this.s - b * x, z]; R.line([e(-W, D + .35), e(W, D + .35), e(W, -D - .35), e(-W, -D - .35), e(-W, D + .35)], .045, [2.6, 3, 2.8, 1]); { const q = b >= 0 ? 1 : -1; S.label('now', R.world(e(-W * .8 * q, -D - .35)), 'your “now”', { ax: q > 0 ? 0 : 1, ay: 1, dx: 4 * q, dy: -5, cls: '' }); }
      R.line([[-L - .9, 0, D], [-L - .9, H, D]], .025, [1.5, 1.6, 1.6, .7]); S.label('ti', R.world([-L - .9, H, D]), 'later ↑', { ay: 1, dy: -4 });
    });
    R.render(this.room);
  },
};
