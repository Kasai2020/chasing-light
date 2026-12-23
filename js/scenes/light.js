// A truck and a roadside post launch at the same instant. Balls add up; light never does.
'use strict';
Scenes.light = {
  room: Props.room('#ff3018', -.36, { size: .13, el: .0, az: -.04 }),
  mode: 'light', v: .5, run: 0, state: 'wait', END: 10,
  init(S) {
    this.kind = S.choice([['ball', 'Balls'], ['light', 'Light']], 'light', v => { this.mode = v; this.relabel(S); this.fire(); }, 'What to launch');
    this.sp = S.speed('Truck speed', .5, v => { this.v = v; this.relabel(S); }, .999);
    this.go = S.button('Fire', () => this.fire(), true); this.n = S.nums('', ''); this.relabel(S);
  },
  kmh() { return Math.round(this.v * 100); },
  relabel(S) {
    const ball = this.mode === 'ball'; const o = this.sp.el.querySelector('output'); o.textContent = ball ? this.kmh() + ' km/h' : (this.v < .0005 ? 'standing still' : Fmt.pct(this.v) + ' of light speed');
    this.n.set(0, ball ? (40 + this.kmh()) + ' km/h' : '299,792 km/s', ball ? 'Truck’s ball, measured from the road' : 'Truck’s flash, measured from the road'); this.n.set(1, ball ? '40 km/h' : '299,792 km/s', ball ? 'Roadside ball' : 'Roadside flash');
  },
  step(i, S) { if (i === 0 && !this.asked) { this.mode = 'ball'; this.kind.set('ball', true); this.relabel(S); } if (i >= 1) { this.kind.set('light', true); this.mode = 'light'; this.relabel(S); } if (this.state === 'wait') this.fire(); this.n.el.hidden = false; },
  answered(ok, S) { this.asked = true; this.mode = 'light'; this.kind.set('light', true); this.v = .5; this.sp.set(.5, true); this.relabel(S); this.fire(); },
  speeds() { const L = 4.6; if (this.mode === 'light') return { a: L, b: L, t: L * this.v }; const u = 1.5; return { a: u * (40 + this.kmh()) / 40, b: u, t: u * this.kmh() / 40 }; }, // scene units per second
  fire() { this.run = -1.1; this.state = 'go'; this.done = [0, 0]; this.msg = ''; },
  update(dt, S) {
    if (this.state !== 'go') return; const was = this.run; this.run += dt; const s = this.speeds(), t = this.run;
    if (was < 0 && t >= 0) this.mode === 'light' ? Sound.flash() : Sound.tone(300, .1, .2);
    if (t > 0) { const ta = this.END / s.a, tb = this.END / s.b; if (t >= ta && !this.done[0]) { this.done[0] = t; Sound.tone(880, .15, .15); } if (t >= tb && !this.done[1]) { this.done[1] = t; Sound.tone(880, .15, .15); }
      if (!this.msg && (this.done[0] || this.done[1])) this.msg = Math.abs(ta - tb) < 1e-3 ? 'A dead heat.' : 'The truck’s ball wins.'; if (this.done[0] && this.done[1] && t > Math.max(ta, tb) + 1.9) this.fire(); }
    S.note(this.msg || (S.step === 0 ? '' : ''));
  },
  draw(S) {
    const s = this.speeds(), t = this.run, tx = s.t * t, col = V.mul(S.hue, .8), light = this.mode === 'light';
    R.camera({ target: [3.6, 1.15, 0], yaw: -.36 + S.orbit[0], pitch: .17 + S.orbit[1], fov: 28, fit: [14.6, 5.4] }, S.frame);
    const zt = 1.35, zr = -1.7;
    for (const [z, w] of [[zt, 1.05], [zr, .55]]) R.box([4, .012, z], [15, .012, w], [.10, .022, .018], { r: .01, rough: .3 });
    if (tx < 24) { Props.truck([tx - 1.0, .02, zt], col, tx); R.cyl([tx - .15, 1.12, zt], .05, .42, Props.METAL, { metal: 1, rough: .25 }); R.box([tx - .02, 1.56, zt], [.22, .13, .15], Props.DARK, { r: .05 }); Props.person([tx - 1.4, .74, zt], col, 1.35); }
    // roadside post
    R.cyl([-.15, .78, zr], .05, .78, Props.METAL, { metal: 1, rough: .25 }); R.cyl([-.15, .05, zr], .3, .05, Props.pal(.8)); R.box([-.02, 1.56, zr], [.22, .13, .15], Props.DARK, { r: .05 }); Props.person([-1.0, 0, zr - .1], Props.pal(.9), 1.6);
    // finish line and posts
    R.box([this.END, .03, (zt + zr) / 2], [.05, .012, (zt - zr) / 2 + .9], Props.pal(1), { emit: .5, r: .005 }); R.line([[this.END, 1.56, zr + .55], [this.END, 1.56, zt - .55]], .03, [1.5, 1.4, 1.35, .8]);
    [[zt, 0], [zr, 1]].forEach(([z, i]) => { const hit = this.done && this.done[i] && t - this.done[i] < 1.6 ? 1 - (t - this.done[i]) / 1.6 : 0; R.push(); R.translate(this.END, 1.56, z); R.rotate([0, 1, 0], Math.PI / 2); R.torus([0, 0, 0], .55, .045, Props.pal(1), { emit: .1 + hit * 5, rough: .3 }); R.pop(); R.cyl([this.END, .5, z], .04, .5, Props.METAL, { metal: 1, rough: .25 }); if (hit) R.light([this.END, 1.56, z], [hit * 3, hit * 3, hit * 3]); });
    if (t > 0) for (const [z, v] of [[zt, s.a], [zr, s.b]]) { const x = v * t + .2; if (x > this.END + 9) continue; const p = [x, 1.56, z];
      if (light) { R.pulse(p, .95, 1); R.line([[Math.max(.2, x - 3.4), 1.56, z], [x, 1.56, z]], .07, k => [4, 4, 4, k * k]); }
      else { R.sphere(p, .2, z === zt ? col : Props.pal(1), { rough: .25, emit: .15 }); } }
    R.render(this.room);
  },
};
