// A hand of fixed length: up is speed through time, across is speed through space.
'use strict';
Scenes.budget = {
  room: Props.room('#ffae14', 0, { size: .13, el: .0, az: -.03 }), b: .3, turn: 0, road: 0, R: 4.4,
  init(S) {
    this.sp = S.slider({ label: 'Speed through space', value: .3, step: 'any', speedy: true, from: x => Math.sin(x * Math.PI / 2), to: v => Math.asin(v) / Math.PI * 2, fmt: v => v < 1e-9 ? 'standing still' : v >= 1 ? 'light speed' : v < 1e-5 ? Fmt.int(+(v * 1.0792528e9).toPrecision(2)) + ' km/h' : this.pc(v), on: (v, user) => { this.to = v; if (user) { this.b = v; this.name = ''; } } });
    this.pre = S.choice([[0, 'Sitting still|Still'], [2.5e-7 / .3, 'Jet'], [6.41e-4, 'Fastest spacecraft|Probe'], [.5, 'Half light speed|Half'], [.9999999905, 'CERN proton|Proton'], [1, 'Light']], null, v => { this.name = v; this.to = v; this.sp.set(v, true); this.said = this.say(v); }, 'Examples');
    this.n = S.nums('of light speed, on space', 'of light speed, on time'); this.to = .3;
  },
  pc: v => { if (v >= 1) return '100%'; if (v <= 0) return '0%'; if (v < .01) return +(v * 100).toPrecision(2) + '%'; if (v < .995) return (v * 100).toFixed(v < .1 ? 1 : 0) + '%'; const d = Math.max(1, Math.ceil(-Math.log10(1 - v)) - 2), k = 10 ** d; return (Math.floor(v * 100 * k + 1e-7) / k).toFixed(d) + '%'; },
  say: v => ({ 0: 'All of it goes on time. One second per second.', 0.000641: 'NASA’s Parker Solar Probe, 690,000 km/h. Keep that up and its clock loses 6 seconds a year.', 0.5: 'The clock still runs at 87%.', 0.9999999905: 'Its clock runs about 7,000 times slower than yours.', 1: 'Nothing left for time at all.' })[v] || (v < 1e-5 ? 'Nine hundred kilometres an hour. The hand hasn’t visibly moved.' : ''),
  step(i, S) { S.only([[this.sp, [0, 1]], [this.pre, [1]]]); if (i === 0) S.note(''); },
  pick(q) { const d = R.rayAt(q[0], q[1]), e = R.view.eye, t = -e[2] / d[2]; return [e[0] + d[0] * t - this.O[0], e[1] + d[1] * t - this.O[1]]; },
  grabs(q) { const p = this.pick(q); return Math.hypot(p[0] - Math.sin(this.a) * this.R, p[1] - Math.cos(this.a) * this.R) < 1.6; },
  down(q) { const p = this.pick(q), r = Math.hypot(p[0], p[1]); if (r > this.R * 1.35 || r < .8 || p[0] < -1.2 || p[1] < -1.2) return false; this.move(q); },
  move(q) { const p = this.pick(q), a = clamp(Math.atan2(Math.max(0, p[0]), Math.max(0, p[1])), 0, Math.PI / 2); this.to = this.b = Math.sin(a); this.sp.set(this.b, true); this.name = ''; },
  update(dt, S) {
    const a0 = Math.asin(clamp(this.b)), a1 = Math.asin(clamp(this.to)), a = damp(a0, a1, 7, dt); this.b = Math.abs(a - a1) < 1e-5 ? this.to : Math.sin(a); this.ct = Math.sqrt(Math.max(0, 1 - this.b * this.b)); this.a = Math.asin(clamp(this.b));
    this.turn += dt * this.ct / 6; this.road += dt * this.b * 9; const nb = Math.abs(a - a1) < .03 ? this.to : this.b; this.n.set(0, this.pc(nb)); this.n.set(1, this.pc(Math.sqrt(Math.max(0, 1 - nb * nb)))); // the numbers snap to the exact value once the hand is close
    if (S.step === 1) S.note(this.name !== '' && this.name != null ? this.said : '');
  },
  draw(S) {
    const Rr = this.R, O = this.O = [-1.1, .75, 0], hue = V.mul(S.hue, 1), a = this.a;
    R.camera({ target: [.55, S.narrow ? 2.5 : 2.75, 0], yaw: S.orbit[0] - .0, pitch: .06 + S.orbit[1], fov: 28, fit: [S.narrow ? 7.6 : 8.4, S.narrow ? 6.6 : 6.1] }, S.frame);
    R.at(O, () => {
      const arc = []; for (let i = 0; i <= 60; i++) { const q = i / 60 * Math.PI / 2; arc.push([Math.sin(q) * Rr, Math.cos(q) * Rr, 0]); } R.line(arc, .035, [1.4, 1.3, 1.1, .9]);
      for (let i = 0; i <= 90; i += 3) { const q = i / 90 * Math.PI / 2, L = i % 15 === 0 ? .28 : .13; R.push(); R.rotate([0, 0, 1], -q); R.box([0, Rr + .12 + L / 2, 0], [.014, L / 2, .02], Props.pal(1), { r: .004, emit: .25 }); R.pop(); }
      R.box([0, Rr / 2, -.03], [.02, Rr / 2, .02], Props.pal(.6), { r: .005 }); R.box([Rr / 2, 0, -.03], [Rr / 2, .02, .02], Props.pal(.6), { r: .005 });
      const x = Math.sin(a) * Rr, y = Math.cos(a) * Rr;
      if (y > .02) R.box([-.13, y / 2, 0], [.075, y / 2, .075], Props.pal(1), { r: .03, emit: .3 }); if (x > .02) R.box([x / 2, -.13, 0], [x / 2, .075, .075], hue, { r: .03, emit: .5 });
      for (let i = 0; i < 14; i++) { const u = (i + .2) / 14, w = (i + .75) / 14; if (x > .1) R.line([[x * u, y, 0], [x * w, y, 0]], .02, [1.2, 1.1, .9, .6]); if (y > .1) R.line([[x, y * u, 0], [x, y * w, 0]], .02, [1.2, 1.1, .9, .6]); }
      R.push(); R.rotate([0, 0, 1], -a); R.cyl([0, Rr / 2, .1], .05, Rr / 2, [1, 1, 1], { r: .04, emit: 3.4, top: .035 }); R.pop(); R.pulse([x, y, .1], .95, 1); R.sphere([0, 0, .1], .17, Props.METAL, { metal: 1, rough: .2 });
      S.label('t', R.world([-.3, Rr * .42, 0]), 'time', { ax: 1, dx: -6, cls: 'big' }); S.label('s', R.world([Rr * (S.small ? .62 : .5), S.small ? .1 : -.24, 0]), 'space', { ay: S.small ? 1 : 0, dy: S.small ? -2 : 4, cls: 'big' });
    });
    Props.dial([O[0] - 1.35, O[1] + Rr - .75, 0], .78, [[this.turn, .8, .035, V.mul(S.hue, .9)]], { few: true }); S.label('ob', [O[0] - 1.35, O[1] + Rr - .75 + (S.small ? .86 : -.9), 0], 'clock on board', { ay: S.small ? 1 : 0, dy: S.small ? -2 : 2 });
    const sx = O[0] + Rr * .5; Props.ship([sx + 1.7, .34, 1.5], .62, hue, this.b > .001 ? .25 + this.b * .8 : 0, { t: S.t, flame: [4, 3.2, 1.6] });
    for (let i = 0; i < 16; i++) { const X = ((i * 1.3 - this.road) % 20.8 + 20.8) % 20.8 - 8.4; R.box([X, .01, 1.5], [.28 * this.ct + .02, .01, .035], Props.pal(1), { r: .004, emit: .2 }); }
    R.render(this.room);
  },
};
