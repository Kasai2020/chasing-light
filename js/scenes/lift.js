// A sealed room that might be on Earth or in a rocket, and a beam of light crossing it.
'use strict';
Scenes.lift = {
  room: Props.room('#8a4dff', 0, { size: .13, el: 0, disc: 1.1 }), where: 'earth', shown: 0, state: 'ask', drop: 0, a: .6, view: 'in', fall: 0, W: 2.5, H: 3.5,
  init(S) {
    this.ge = S.button('I’m on Earth', () => this.guess('earth', S)); this.gr = S.button('I’m in a rocket', () => this.guess('rocket', S)); this.ag = S.button('Wake up somewhere else', () => { this.state = 'ask'; this.where = Math.random() < .5 ? 'earth' : 'rocket'; this.step(0, S); });
    this.wh = S.choice([['earth', 'On Earth'], ['rocket', 'Rocket, engine on|Rocket'], ['cut', 'Lift with its cable cut|Falling lift'], ['drift', 'Drifting in space|In space']], 'earth', v => { this.where = v; this.drop = 0; this.fall = 0; }, 'Where the room is');
    this.vw = S.choice([['in', 'From inside|Inside'], ['out', 'From outside|Outside']], 'in', v => { this.view = v; this.bt = 0; }, 'Point of view'); this.ac = S.slider({ label: 'Engine', value: .6, step: .01, fmt: v => v < .01 ? 'off' : Math.round(v * 100) + '%', on: v => { this.a = v; } }); this.where = Math.random() < .5 ? 'earth' : 'rocket'; this.bt = 0;
  },
  guess(g, S) { this.state = 'told'; this.right = g === this.where; this.step(0, S); this.right ? Sound.good() : Sound.thump(); },
  step(i, S) { const ask = this.state === 'ask'; S.only([[this.ge, ask ? [0] : []], [this.gr, ask ? [0] : []], [this.ag, ask ? [] : [0]], [this.wh, [1]], [this.vw, [2]], [this.ac, [2]]]); if (S._dock) S.dockH = S._dock.offsetHeight; if (i === 1) { this.wh.set(this.where === 'earth' || this.where === 'rocket' ? this.where : 'earth'); } if (i === 2) { this.where = 'rocket'; this.bt = 0; if (!this.lit) { this.lit = 1; this.ac.set(0); } } },
  update(dt, S) {
    const open = S.step > 0 || this.state === 'told'; this.shown = damp(this.shown, open ? 1 : 0, 2.2, dt); this.drop += dt; if (this.drop > 4.2) this.drop = 0; const thrust = this.where === 'rocket' ? (S.step === 2 ? this.a : 1) : 0; this.th = damp(this.th || 0, thrust, 4, dt); this.vel = damp(this.vel || 0, this.where === 'rocket' ? 5 + this.th * 9 : this.where === 'drift' ? .5 : 0, 1.5, dt); this.sky = (this.sky || 0) + this.vel * dt; if (this.where === 'cut') this.fall += dt * Math.min(16, 2 + S.t % 1e9 * 0 + (this.fv = Math.min(16, (this.fv || 0) + dt * 5))); else this.fv = 0;
    if (S.step === 0) S.note(this.state === 'told' ? (this.right ? 'Right, but it was a lucky guess. ' : '') + (this.where === 'earth' ? 'You were on Earth.' : 'You were in a rocket.') + (this.right ? '' : ' Nothing in the room could have told you.') : 'Where are you?');
    else if (S.step === 1) S.note({ earth: 'The floor holds you up and the apple falls.', rocket: 'The floor pushes you along and catches up with the apple.', cut: 'You, the apple and the room all fall together, so nothing seems to fall.', drift: 'Nothing pulls on anything. It feels just like falling.' }[this.where]);
    else { const Tc = 2.6; this.bt += dt; if (this.bt > Tc + 1.6) this.bt = 0; S.note(this.a < .01 ? 'Engine off. The beam goes straight across.' : this.view === 'in' ? 'From inside, the beam curves down.' : 'From outside, the beam is straight. It’s the room that climbs.'); }
  },
  cabin(S, lit = 1, ghost) {
    const W = this.W, H = this.H, D = 1.35, wall = Props.pal(ghost ? .5 : .78);
    if (ghost) { R.line([[-W, 0, D], [W, 0, D], [W, H, D], [-W, H, D], [-W, 0, D]], .03, [...V.mul(S.hue, 1.6), ghost]); return; }
    R.box([0, -.08, 0], [W + .16, .08, D + .1], wall, { r: .04 }); R.box([0, H + .08, 0], [W + .16, .08, D + .1], wall, { r: .04 }); R.box([0, H / 2, -D - .02], [W + .1, H / 2, .06], Props.pal(.62), { r: .02 }); for (const s of [-1, 1]) R.box([s * (W + .08), H / 2, 0], [.08, H / 2, D + .1], wall, { r: .04 });
    for (let i = -2; i <= 2; i++) R.box([i * .95, H / 2, -D + .05], [.012, H / 2 - .1, .012], Props.pal(.4), { r: .004 }); R.box([0, H - .03, 0], [.8, .03, .3], [1, 1, 1], { emit: 2.6 * lit, r: .02 }); R.light([0, H - .5, .2], [1.5 * lit, 1.45 * lit, 1.6 * lit]);
  },
  world(S, k) { // what's outside, faded in by k
    const W = this.W, H = this.H, w = this.where;
    if (w === 'earth') { R.box([0, -.28, 0], [W + .5, .14, 1.9], Props.pal(.45), { r: .05 }); const g = [.05, .22, .07]; R.push(); R.translate(0, -5.4 - (1 - k) * 6, -1); R.sphere([0, 0, 0], [15, 5.15, 9], g, { rough: .9 }); R.pop(); for (const [x, z, s] of [[-4.6, -2, 1.2], [4.5, -2.6, 1.5], [5.7, .3, .9], [-5.9, .4, .85]]) R.at([x, -.55 - (1 - k) * 7 - Math.abs(x) * .06, z], () => { R.cyl([0, .5 * s, 0], .09 * s, .5 * s, [.16, .08, .04], { rough: .8 }); R.sphere([0, 1.55 * s, 0], [.62 * s, .85 * s, .62 * s], [.05, .30, .09], { rough: .8 }); }); }
    else if (w === 'rocket') { const c = V.mul(S.hue, .55), y = (1 - k) * 9; R.at([0, 0, 0], () => { R.cyl([0, H + 1.9 + y, 0], 3.0, 1.55, c, { top: .28, r: .12, rough: .25 }); R.cyl([0, H + .28 + y * .6, 0], 3.1, .14, Props.pal(.9), { r: .05 }); R.cyl([0, -.62 - y * .6, 0], 3.1, .36, c, { r: .08, rough: .25 }); R.cyl([0, -1.35 - y, 0], 1.6, .5, Props.METAL, { top: .9, metal: 1, rough: .25 }); for (const s of [-1, 1]) { R.push(); R.translate(s * (3.25 + y * .5), -1.0, 0); R.rotate([0, 0, 1], s * .32); R.box([0, 0, 0], [.10, 1.05, .8], c, { r: .06, rough: .25 }); R.pop(); } R.cyl([0, H / 2, 0], 3.08, H / 2 + .2, [1, 1, 1], { glass: .012 * k, rough: .04, r: .02 }); });
      const f = this.th * k * (1 + .1 * Math.sin(S.t * 47)); if (f > .02) { R.glow([0, -2.2, 0], 1.7 * f, [7, 6.4, 8]); R.glow([0, -3.2, 0], 2.3 * f, V.mul(S.hue, 4 * f), 1); R.glow([0, -4.4, 0], 1.7 * f, V.mul(S.hue, 1.8 * f), 1); R.light([0, -2.4, 1.0], [5 * f, 4.4 * f, 6 * f]); } }
    else if (w === 'cut') { for (const s of [-1, 1]) R.box([s * 3.3, 1.7, -.9], [.07, 14, .07], Props.METAL, { metal: 1, rough: .3 }); for (let i = 0; i < 9; i++) { const y = ((i * 2.6 + this.fall) % 23.4) - 9.5; for (const s of [-1, 1]) { R.box([s * 3.5, y, -.6], [.14, .42, .10], [1, 1, 1], { emit: 1.8 * k, r: .04 }); } R.box([0, y + 1.3, -2.2], [3.5, .05, .05], Props.pal(.5)); } R.line([[0, H + .2, 0], [.1, H + .9, .05], [-.12, H + 1.5, 0], [.16, H + 2.0, 0]], .06, [1.1, 1, 1.2, 1]); }
    if (w === 'rocket' || w === 'drift') for (let i = 0; i < 90; i++) { const x = (hash(i) - .5) * 34, z = -3 - hash(i + 50) * 14, y = 15 - (hash(i + 99) * 30 + this.sky * (.6 + hash(i + 7) * .5)) % 30; if (Math.abs(x) < 3.4 && z > -3.5) continue; const l = this.vel * .055; R.line([[x, y, z], [x, y + .03 + l, z]], .035, [2.4, 2.3, 2.8, k * (.35 + .65 * hash(i + 3))]); }
  },
  inside(S, float) {
    const t = this.drop, bob = Math.sin(S.t * 1.1) * .10, g = 3.4, hx = .55, hy = 1.85; let y = hy; if (float) y = 1.75 + Math.sin(S.t * .8) * .16; else if (t > .9) { const q = t - .9, tf = Math.sqrt(2 * (hy - .24) / g); y = q < tf ? hy - .5 * g * q * q : .24 + Math.abs(Math.sin((q - tf) * 5.2)) * .20 * Math.exp(-(q - tf) * 3.2); }
    R.push(); if (float) { R.translate(-.6, .75 + bob, 0); R.rotate([0, 0, 1], .28 + Math.sin(S.t * .5) * .12); Props.person([0, -.1, 0], V.mul(S.hue, .8), 1.7, { wave: S.t * 1.2 }); } else Props.person([-.35, 0, 0], V.mul(S.hue, .8), 1.8, { wave: t < .9 ? 0 : S.t * .2 }); R.pop(); Props.apple([float ? .95 + Math.sin(S.t * .4) * .2 : hx, y, .3], .22);
  },
  draw(S) {
    const k = this.shown, out = S.step === 2 && this.view === 'out', H = this.H, W = this.W; this.pan = damp(this.pan || 0, S.step === 2 ? .45 : k, 3, 1 / 60); const floor = this.where === 'earth' || k < .5; void floor;
    R.camera({ target: [0, H / 2 + (this.where === 'rocket' ? .35 : -.1) * this.pan + (out ? .7 : 0), 0], yaw: S.orbit[0] + .10, pitch: .05 + S.orbit[1], fov: 28, fit: [mix(6.4, 9.6, this.pan) + (out ? 1.5 : 0), mix(4.7, 9.6, this.pan) + (out ? .6 : 0)] }, S.frame);
    const float = this.where === 'cut' || this.where === 'drift';
    if (S.step < 2) { this.cabin(S); this.inside(S, float); if (k > .02) this.world(S, k); }
    else { // beam across the room; c is slowed a lot so the climb shows
      const Tc = 2.6, u = clamp(this.bt / Tc), a = this.a * 1.55, y0 = 2.55, x0 = -W + .12, x1 = W - .12, lift = out ? a * u * u : 0; const yb = q => y0 - a * q * q; // seen from inside
      if (out) { for (let i = 1; i <= 4; i++) { const q = i / 5; if (q < u) R.at([0, a * q * q, 0], () => this.cabin(S, 1, .25)); } }
      R.at([0, lift, 0], () => { this.cabin(S, .8); Props.person([.75, 0, -.55], V.mul(S.hue, .8), 1.7); this.world(S, 1); R.box([-W + .04, y0, 0], [.10, .10, .13], Props.DARK, { r: .03 }); if (!out) { const d = []; for (let i = 0; i < 24; i++) if (i % 2 === 0) R.line([[mix(x0, x1, i / 24), y0, .3], [mix(x0, x1, (i + 1) / 24), y0, .3]], .018, [1.4, 1.3, 1.6, .5]); void d; } });
      const pt = []; const n = 40; for (let i = 0; i <= n * u; i++) { const q = i / n; pt.push([mix(x0, x1, q), out ? y0 : yb(q), .3]); } const hx = mix(x0, x1, u), hy = out ? y0 : yb(u); pt.push([hx, hy, .3]); if (pt.length > 1) R.line(pt, .06, [4, 4, 4, 1]); R.pulse([hx, hy, .3], .75, u < 1 ? 1 : .8);
      if (u >= 1 && a > .02) { R.line([[x1, out ? y0 : yb(1), .3], [x1, out ? y0 + a : y0, .3]], .04, [...V.mul(S.hue, 3), 1]); S.label('gap', [x1 - .05, y0 + (out ? a : -a) / 2, .3], 'lower by this much', { ax: 1, dx: -12 }); }
    }
    R.render(this.where === 'earth' && k > .3 ? { ...this.room, floor: null } : { ...this.room, floor: k > .25 || S.step ? null : this.room.floor });
  },
};
