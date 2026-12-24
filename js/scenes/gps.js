// A clock lifted into orbit, then the map error if nobody corrected for it.
'use strict';
Scenes.gps = {
  needs: ['globe'], h: 420e3, on: true, days: 0, err: 0, sky: { glow: [.002, .010, .020], deep: [.0012, .0022, .0060], haze: [1, 2], stars: 1.1, shadow: false, key: [-.5, .5, .75], keyCol: [2.6, 2.6, 2.6], amb: [.05, .07, .10], fog: 0 },
  room: Props.room('#18b6dc', 0, { size: .11, el: 0, disc: 0, glow: .10, floor: .06 }),
  init(S) {
    this.al = S.slider({ label: 'Height of the clock', value: 420e3, step: .0001, from: x => x < .004 ? 0 : 1e3 * (Math.pow(10, x * 4.56) - 1), to: h => Math.log10(h / 1e3 + 1) / 4.56, fmt: h => Fmt.int(h < 1e6 ? h / 1e3 : +(h / 1e3).toPrecision(3)) + ' km', on: (h, u) => { this.h = h; if (u) this.pr.set(null, true); } }); this.pr = S.choice([[420e3, 'Space Station'], [20180e3, 'GPS satellite'], [35786e3, 'TV satellite']], 420e3, v => this.al.set(v), 'Examples');
    this.tg = S.choice([[true, 'Einstein on'], [false, 'Einstein off']], true, v => { this.on = v; if (!v) { this.days = 0; } }, 'Correction'); this.n = S.nums('', '', '');
  },
  step(i, S) { S.only([[this.al, [0]], [this.pr, [0]], [this.tg, [1]]]); if (i === 1 && !this.seen) { this.seen = 1; } },
  us: v => (v > 0 ? '+' : v < 0 ? '−' : '') + Math.abs(v).toFixed(1),
  update(dt, S) {
    this.hs = damp(this.hs ?? this.h, this.h, 6, dt);
    if (S.step === 0) { const e = Phys.earthClock(this.h, this.h > 1e4); for (const i of [0, 1, 2]) this.n.show(i, true); this.n.set(0, this.us(e.height), 'from height'); this.n.set(1, this.us(e.speed), 'from speed'); this.n.set(2, this.us(e.net), 'millionths of a second a day, in total|millionths of a second a day'); S.note(this.h < 1e4 ? 'On the ground, beside your own clock.' : Math.abs(e.net) < 1.2 ? 'Here the two effects cancel out.' : e.net > 0 ? 'Height wins. This clock runs fast.' : 'Speed wins. This clock runs slow.'); }
    else { if (!this.on) this.days = Math.min(2.75, this.days + dt / 5); this.err = this.on ? damp(this.err, 0, 5, dt) : this.days * Phys.earthClock(20180e3).net * 1e-6 * Phys.c / 1e3; this.n.show(2, false); this.n.set(0, this.on ? 'on time' : this.days < 2 ? Math.floor(this.days * 24) + ' hours' : this.days.toFixed(1) + ' days', this.on ? 'satellite clocks' : 'since the correction stopped'); this.n.set(1, this.err < .05 ? '0 km' : this.err.toFixed(1) + ' km', 'error in every distance'); S.note(this.on ? 'Three distances, one crossing point: you.' : this.days > 2.6 ? 'Two and a half days later, they’re all off the map.' : this.days > .2 ? 'The distances no longer meet where you are.' : ''); }
  },
  draw(S) { S.step === 0 ? this.orbit(S) : this.map(S); },
  orbit(S) {
    const Rr = 2, r = Rr * (1 + Math.max(this.hs, 6e4) / Phys.Re), w = Math.max(6.6, r * 2 + 2.4); this.fw = damp(this.fw || w, w, 5, 1 / 60); R.camera({ target: [0, 0, 0], yaw: S.orbit[0] + .3, pitch: .26 + S.orbit[1], fov: 28, fit: [this.fw, this.fw * .56] }, S.frame); const sc = this.fw / 9;
    Props.globe([0, 0, 0], Rr, { sun: [-.55, .4, .8], spin: S.t * .04 + 1, t: S.t }); const a = 1.25 + S.t * .32 / Math.pow(r / Rr, 1.5) * 1.2, ti = .32, P = q => [Math.cos(q) * r, Math.sin(q) * r * Math.sin(ti), Math.sin(q) * r * Math.cos(ti)];
    const hid = p => { const e = R.view.eye, d = V.sub(p, e), L = V.len(d), n = V.mul(d, 1 / L), b = V.dot(e, n), c = V.dot(e, e) - Rr * Rr, k = b * b - c; return k > 0 && -b - Math.sqrt(k) < L; }; let seg = []; const N = 160; for (let i = 0; i <= N; i++) { const p = P(i / N * TAU); if (hid(p)) { if (seg.length > 1) R.line(seg, .022 * sc, [...V.mul(S.hue, 1.6), .7]); seg = []; } else seg.push(p); } if (seg.length > 1) R.line(seg, .022 * sc, [...V.mul(S.hue, 1.6), .7]);
    const p = P(a); if (!hid(p)) { R.push(); R.translate(...p); R.rotate([0, 1, 0], S.orbit[0] + .3); R.scale(Math.min(sc * .5, 1.05)); if (this.h > 1e4) for (const s of [-1, 1]) { R.box([s * 1.28, 0, 0], [.62, .30, .02], [.05, .10, .42], { rough: .2, metal: .3, r: .01 }); for (let i = -2; i <= 2; i++) R.box([s * 1.28 + i * .24, 0, .022], [.008, .29, .004], Props.pal(.9), { r: .001 }); R.box([s * .58, 0, 0], [.10, .03, .03], Props.METAL, { metal: 1 }); } Props.dial([0, 0, 0], .5, [[S.t / 6, .82, .05, V.mul(S.hue, .8)]], { few: true, emit: .35 }); R.pop(); S.label('sat', p, this.pr.value === 420e3 ? 'Space Station' : this.pr.value === 20180e3 ? 'GPS satellite' : this.pr.value ? 'TV satellite' : 'your clock', { ay: 1, dy: -40 }); }
    R.render(this.sky);
  },
  map(S) { // a 42 km wide map; a fast clock makes every distance come out short, so each line slides towards its satellite; each satellite says "you are somewhere on this line"
    const k = .2, e = this.err; R.camera({ target: [0, .5, 0], yaw: .22 + S.orbit[0], pitch: .62 + S.orbit[1] * .5, fov: 28, fit: [10.6, 7.4] }, S.frame); const Z = 4.2;
    R.box([0, -.10, 0], [Z + .15, .1, Z + .15], [.015, .05, .07], { r: .06, rough: .5 }); const st = [.26, .42, .48];
    for (let i = -10; i <= 10; i++) { const o = i * .42, b = i % 5 === 0; for (const v of [0, 1]) { const w = b ? .022 : .008; if (!b && hash(i * 3 + v * 40) < .2) continue; const a0 = -Z + (b ? 0 : hash(i + 50 * v) * 2.4), a1 = Z - (b ? 0 : hash(i + 9 + 50 * v) * 2.4); R.box(v ? [(a0 + a1) / 2, .004, o] : [o, .004, (a0 + a1) / 2], v ? [(a1 - a0) / 2, .004, w] : [w, .004, (a1 - a0) / 2], V.mul(st, b ? 1.1 : .55), { r: .001, rough: .7, emit: .08 }); } }
    for (let i = 0; i < 150; i++) { const x = (Math.floor(hash(i) * 19) - 9) * .42 + .21, z = (Math.floor(hash(i + 300) * 19) - 9) * .42 + .21, h = .03 + .30 * Math.pow(hash(i + 77), 4) * Math.exp(-(x * x + z * z) * .10) * 2.2; R.box([x, h, z], [.13, h, .13], [.13, .24, .29], { r: .012, rough: .5 }); }
    const rv = []; for (let i = 0; i <= 40; i++) { const x = mix(-Z, Z, i / 40); rv.push([x, .012, 1.9 + Math.sin(x * .9) * .55 + x * .22]); } R.line(rv, .26, [.03, .26, .42, .95]);
    const C = [[1, .75, .3], [.35, .9, .55], [.95, .45, .75]]; [[.25, 0], [2.45, 1], [4.45, 2]].forEach(([a, i]) => { const d = [Math.cos(a), Math.sin(a)], off = e * k, pt = []; for (let j = 0; j <= 60; j++) { const s = mix(-7, 7, j / 60); const x = d[0] * off - d[1] * s, z = d[1] * off + d[0] * s; if (Math.abs(x) < Z && Math.abs(z) < Z) pt.push([x, .05, z]); } if (pt.length > 1) R.line(pt, .06, [...V.mul(C[i], 2.6), 1]); const sat = [d[0] * 6.2, 5.4, d[1] * 6.2 - 1.5]; const foot = [d[0] * off, .05, d[1] * off]; R.line([foot, sat], .02, u => [...V.mul(C[i], 1.4), .75 * (1 - u) * (1 - u * .5)]); });
    R.cyl([0, .05, 0], .10, .05, [1, 1, 1], { emit: 1, r: .02 }); Props.person([0, .08, 0], V.mul(S.hue, 1), .62); R.glow([0, .3, 0], .5, [1, 1.6, 1.9], 1); S.label('you', [0, .78, 0], 'you', { ay: 1, cls: 'big' }); R.line([[-Z, .03, Z + .32], [-Z + 10 * k, .03, Z + .32]], .03, [1.6, 1.6, 1.6, 1]); S.label('sc', [-Z + 5 * k, 0, Z + .32], '10 km', { ay: 0, dy: 6 });
    R.render(this.room);
  },
};
