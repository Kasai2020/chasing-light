// A truck and a roadside post launch at the same instant. Balls add up; light never does.
// The truck is always somewhere sensible: rolling back to its start, waiting there, or on a run at a speed fixed when it set off.
'use strict';
Scenes.light = {
  room: Props.room('#ff3018', -.36, { size: .13, el: .09, az: -.04 }),
  roomN: Props.room('#ff3018', -.5, { size: .12, el: .15, az: -.05 }), // upright phones look more along the road, so everything is bigger
  mode: 'light', v: .5, km: 50, state: 'wait', END: 10, RUNUP: .7, Y: 1.92, // Y: launch height, clear of the cab roof
  x: 0, vx: 0, run: 0, idle: 0, load: 1, fade: 0, hit: [0, 0], arrow: 0, m: 0, left: -12, right: 14, msg: '',
  init(S) {
    this.kind = S.choice([['ball', 'Balls'], ['light', 'Light']], 'light', v => { this.setMode(v, S); this.back(true); }, 'What to launch');
    const ball = () => this.mode === 'ball', k = 2.2; // town speeds run evenly along the track; light speeds are squeezed towards the top end
    this.sp = S.slider({ label: 'Truck speed|Speed', value: .5, speedy: true,
      from: x => ball() ? Math.round(x * 100) : Math.min(.999, 1 - (1 - x) ** k), to: v => ball() ? v / 100 : 1 - (1 - v) ** (1 / k),
      fmt: v => ball() ? v + ' km/h' : v < .0005 ? 'standing still' : Fmt.pct(v) + (S.short ? ' of light' : ' of light speed'),
      on: v => { if (ball()) this.km = v; else this.v = v; this.numbers(); this.back(); this.arrow = Math.max(this.arrow, .01); this.moved = 1; } });
    this.go = S.button('Fire', () => this.back(true), true); this.n = S.nums('', ''); this.setMode('light', S);
  },
  setMode(m) {
    const same = m === this.mode; this.mode = m; this.kind.set(m, true); this.sp.el.classList.toggle('speedy', m === 'light'); this.sp.set(m === 'ball' ? this.km : this.v, true); this.numbers(); return !same;
  },
  numbers() {
    const ball = this.mode === 'ball';
    this.n.set(0, ball ? (40 + this.km) + ' km/h' : '299,792 km/s', ball ? 'Truck’s ball, measured from the road|Truck’s ball, from the road' : 'Truck’s flash, measured from the road|Truck’s flash, from the road'); this.n.set(1, ball ? '40 km/h' : '299,792 km/s', ball ? 'Roadside ball' : 'Roadside flash');
  },
  step(i, S) {
    const to = i === 0 && !this.asked ? 'ball' : i >= 1 ? 'light' : this.mode, changed = this.setMode(to);
    if (this.state === 'wait') { this.state = 'back'; this.x = this.start(); this.m = to === 'light' ? 1 : 0; this.idle = 0; } else if (changed) this.back();
  },
  answered(ok, S) { this.asked = true; this.v = .5; this.setMode('light'); this.back(); },
  speeds() { // scene units per second
    if (this.mode === 'light') return { light: true, a: 4.6, b: 4.6, t: 4.6 * this.v }; const u = 2 / 40; return { light: false, a: u * (40 + this.km), b: u * 40, t: u * this.km };
  },
  start() { return -this.speeds().t * this.RUNUP / 2; }, // far enough back to be at full speed as it passes the post
  back(now, calm) { // end this run and return to the start. now: set off again without waiting; calm: nobody asked, so take it slower
    this.idle = 0; this.hurry = !!now; this.k = calm ? 5 : 7.5; if (this.state !== 'go') return;
    this.state = 'back'; this.msg = ''; this.fade = this.run > 0 ? 1 : 0; if (this.run > 0) this.load = 0; this.vx = this.run > 0 ? this.cur.t : this.cur.t * (1 + this.run / this.RUNUP);
    if (this.x - 3.8 > this.right) { this.x = this.left; this.vx = 0; } // already gone past the right edge: come round again from the left
  },
  update(dt, S) {
    this.END = S.narrow ? 8.2 : 10;
    this.idle += dt; this.m = damp(this.m, this.mode === 'light' ? 1 : 0, 9, dt); this.hit = this.hit.map(h => Math.max(0, h - dt / 1.3));
    if (this.moved && this.state === 'go') this.moved = 0; this.arrow = damp(this.arrow, this.moved ? 1 : 0, this.moved ? 12 : 6, dt);
    if (this.state === 'back') {
      const to = this.start(), k = this.k || 7.5, d = this.x - to, c = this.vx + k * d, e = Math.exp(-k * dt); // brakes, reverses and settles, with no sudden change of speed
      this.x = to + (d + c * dt) * e; this.vx = (this.vx - k * c * dt) * e;
      this.fade = Math.max(0, this.fade - dt / .16); this.run += dt; if (!this.fade) this.load = Math.min(1, this.load + dt / .25);
      if (this.idle > (this.hurry ? 0 : .3) && Math.abs(d) < .03 && Math.abs(this.vx) < .2 && this.load === 1) { this.state = 'go'; this.run = -this.RUNUP; this.cur = this.speeds(); this.off = this.x - to; this.from = to; this.done = [false, false]; this.hurry = false; }
    } else if (this.state === 'go') {
      const s = this.cur, was = this.run, t = this.run += dt, T = this.RUNUP;
      this.x = t < 0 ? this.from + s.t * (t + T) ** 2 / (2 * T) - this.off * t / T : s.t * t;
      if (was < 0 && t >= 0) { this.load = 0; s.light ? Sound.flash() : Sound.tone(300, .1, .2); }
      const ta = (this.END - .2) / s.a, tb = (this.END - .2) / s.b; [ta, tb].forEach((q, i) => { if (t >= q && !this.done[i]) { this.done[i] = true; this.hit[i] = 1; Sound.tone(880, .15, .15); } });
      if (!this.msg && (this.done[0] || this.done[1])) this.msg = Math.abs(ta - tb) < 1e-3 ? 'A dead heat.' : 'The truck’s ball wins.';
      const out = (this.right + 3.9 - this.x) / Math.max(s.t, .01); // seconds until the truck has left the picture: worth waiting for if it's soon
      if (this.done[0] && this.done[1] && t > Math.max(ta, tb) + 1.6 && (out <= 0 || out > 2.6)) this.back(false, true);
    }
    S.note(this.msg);
  },
  draw(S) {
    const { x: tx, Y, END } = this, col = V.mul(S.hue, .8), zt = 1.45, zr = -2.3, white = Props.pal(1), steel = { metal: 1, rough: .25 };
    const n = S.narrow; R.camera({ target: [n ? 2.55 : 3.4, 1.3, -.2], yaw: (n ? -.5 : -.36) + S.orbit[0], pitch: .26 + S.orbit[1], fov: 28, fit: [n ? 13 : 15.2, 5.8] }, S.frame);
    // where the truck is out of sight on either side, for whatever shape the window is
    const seen = (x, z) => { const q = R.project([x, 1, z]); return q ? q[0] : 2; }, f = S.frame, edge = S.narrow ? -.02 : (f.cx + 1 - f.hx) / 2 - .06;
    for (this.right = END; this.right < 40 && seen(this.right, zt) < 1.01; this.right++); for (this.left = -4; this.left > -24 && seen(this.left + 1.5, zt) > edge; this.left--);
    for (const [z, w] of [[zt, 1.05], [zr, .55]]) R.box([6, .012, z], [34, .012, w], [.10, .022, .018], { r: .01, rough: .3 });

    // the truck, with its launcher on a mast above the cab; and the same launcher on a post by the road
    const gun = (x, z) => { R.box([x - .06, Y, z], [.2, .11, .13], Props.DARK, { r: .05 }); R.cyl([x - .06, Y - .13, z], .09, .04, Props.METAL, steel); };
    if (tx - 3.8 < this.right) { Props.truck([tx - 1.0, .02, zt], col, tx); R.cyl([tx - .06, (Y + .6) / 2, zt], .05, (Y - .74) / 2, Props.METAL, steel); gun(tx, zt); Props.person([tx - 1.3, .74, zt], col, 1.35); }
    R.cyl([-.06, Y / 2 - .05, zr], .05, Y / 2 - .05, Props.METAL, steel); R.cyl([-.06, .05, zr], .3, .05, Props.pal(.8)); gun(0, zr); Props.person([-1.0, 0, zr], Props.pal(.9), 1.7);

    // finish gate, tall enough to drive through; each lane's bar lights up as its ball or flash crosses
    const top = 3.05; for (const z of [zt + 1.2, (zt + zr) / 2 + .12, zr - .75]) R.cyl([END, top / 2, z], .045, top / 2, Props.METAL, steel);
    R.box([END, top, (zt + zr) / 2 + .2], [.07, .07, (zt - zr) / 2 + 1.0], Props.METAL, { ...steel, r: .03 }); R.box([END, .03, (zt + zr) / 2 + .2], [.05, .012, (zt - zr) / 2 + .95], white, { emit: .5, r: .005 });
    [[zt, .98], [zr, .62]].forEach(([z, w], i) => { const h = this.hit[i] ** 2; R.box([END, top - .16, z], [.05, .06, w], white, { emit: .12 + h * 6, r: .03 }); if (h > .01) R.light([END, top - .5, z], [h * 3, h * 3, h * 3]); });

    // while you change the speed, an arrow shows how fast the truck will go
    if (this.arrow > .02) { const L = this.speeds().t * .62, a = this.arrow * smooth(.05, .4, L), x0 = tx + 1.62, x1 = x0 + L, y = 1.0, h = Math.min(.24, L * .6), c = [2.6, 2.5, 2.4, a]; if (a > .02) { R.line([[x0, y, zt], [x1, y, zt]], .07, c); R.line([[x1 - h, y + h, zt], [x1, y, zt], [x1 - h, y - h, zt]], .07, c); } }

    // loaded and waiting: a ball in each launcher, or a lamp that warms up during the run-up
    const warm = this.state === 'go' && this.run < 0 ? 1 + this.run / this.RUNUP : 0, muzzle = [[tx + .2, zt, col], [.2, zr, white]];
    for (const [x, z, c] of muzzle) { const r = .17 * this.load * (1 - this.m); if (r > .012) R.sphere([x, Y, z], r, c, { rough: .25, emit: .3 }); if (this.m > .05) { R.sphere([x - .06, Y, z], [.035, .085 * this.m, .1 * this.m], [1, 1, 1], { emit: .5 + 5 * warm * warm }); } }
    // in flight
    const s = this.cur, t = this.run, k = this.state === 'go' ? (t > 0 ? 1 : 0) : this.fade; if (!k) { R.render(n ? this.roomN : this.room); return; }
    for (const [z, v, c] of [[zt, s.a, col], [zr, s.b, white]]) { const x = v * t + .2; if (x > this.right + 4) continue; const p = [x, Y, z];
      if (s.light) { R.pulse(p, .95 * k, k); R.line([[Math.max(.2, x - 3.4), Y, z], p], .07, q => [4, 4, 4, q * q * k]); }
      else { R.sphere(p, .17 * k, c, { rough: .25, emit: .3 }); R.line([[Math.max(.2, x - v * .22), Y, z], p], .1, q => [c[0] * 1.6, c[1] * 1.6, c[2] * 1.6, q * q * .5 * k]); } }
    R.render(n ? this.roomN : this.room);
  },
};
