// Pushing towards light speed, then what a little mass is worth.
'use strict';
Scenes.energy = {
  needs: ['globe', 'city'], E: 0, push: false, kg: .001, lit: 0, shown: 0,
  room: Props.room('#6a5cff', -.16, { size: .12, el: 0, disc: .9, glow: .12 }), night: { glow: [.012, .010, .05], deep: [.004, .004, .012], haze: [1, 5], stars: .9, key: [-.5, .7, .6], keyCol: [2.4, 2.4, 2.6], amb: [.10, .10, .13], fog: 0, shR: 5 },
  sunny: { glow: [.02, .005, .001], deep: [.003, .002, .004], haze: [1, 2], stars: 1, shadow: false, fog: 0 },
  // A plain of homes seen from just above it: one light each. Far away, one dot stands for a block, so the lights never blur into a pattern.
  gpu() { R.addProgram('city', null, SKY + `in vec2 vUv; out vec4 o; uniform vec4 uRay; uniform mat3 uCam; uniform vec3 uEye; uniform vec2 uRes,uVeil; uniform float uCell,uRad,uFront,uTime;
float h1(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
float town(vec2 p){ vec2 q=p/uRad; float a=vn(vec3(q*9.,2.))*.6+vn(vec3(q*31.,5.))*.4; float b=vn(vec3(p*.8,7.)); return .10+1.9*smoothstep(.36,.74,a)*(.35+1.3*b); }
void main(){ vec3 d=normalize(uCam*vec3((vUv*2.-1.-uRay.xy)*uRay.zw,-1.)); float vl=uVeil.y>uVeil.x?smoothstep(uVeil.x*.55,uVeil.y*1.35,gl_FragCoord.x):1.; float lit=smoothstep(0.,uRad,uFront); vec3 hz=vec3(.85,.36,.15)*(.01+.34*smoothstep(12.,200.,uRad)*lit); const vec3 base=vec3(.013,.011,.050);
  float up=abs(d.y); vec3 glow=hz*exp(-up*13.)*vl; if(d.y>=0.){ o=vec4(glow,0.); return; }
  float t=uEye.y/up; vec3 p=uEye+d*t; float px=uRay.w*2./uRes.y*t; float fz=px/max(up,.02); // size of a pixel on the ground, across and along the view
  vec2 f=normalize(d.xz), s=vec2(-f.y,f.x); vec3 c=vec3(0); float lv=max(0.,log2(fz*1.5/uCell)), l0=floor(lv), fr=lv-l0;
  for(int k=0;k<2;k++){ float w=k==0?1.-fr:fr; if(w<.004) continue; float cell=uCell*exp2(l0+float(k)); vec2 q=p.xz/cell, id0=floor(q); float sx=max(uCell*.055,px*.75), sz=max(uCell*.055,fz*.60); vec3 a=vec3(0);
    for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ vec2 id=id0+vec2(x,y); vec2 at=(id+vec2(h1(id+l0*7.+float(k)*7.),h1(id+19.)))*cell; float rr=length(at); if(rr>uFront) continue; vec2 e=p.xz-at; float ex=dot(e,s)/sx, ez=dot(e,f)/sz; float h=h1(id+3.); float nw=1.+5.*exp(-pow((uFront-rr)/(uCell+uRad*.06),2.)); vec3 tn=h<.16?vec3(.75,1.05,1.7):h<.42?vec3(1.5,1.3,1.05):vec3(1.75,.86,.32); a+=tn*exp(-ex*ex-ez*ez)*(.35+1.5*h*h)*nw*town(at); }
    c+=a*w*min(cell*cell/(sx*sz)*.020,26.); }
  float fg=1.-exp(-t*t/(uRad*uRad*1.6+400.)); c=c*(1.-fg*.55)*1.5+base*.35; c=mix(c,base+glow,smoothstep(.022,.0,up)*.8+.2*fg)+glow*.25; c=mix(base,c,vl); o=vec4(min(c,vec3(20.)),1.); }`); },
  init(S) {
    this.pb = S.hold('Hold to push', v => { this.push = v; if (v) this.used = 1; }); this.rs = S.button('Start again', () => { this.E = 0; this.used = 1; });
    this.ob = S.choice([[.001, 'Paper clip'], [.15, 'Apple'], [4.5, 'Cat'], [70, 'You']], .001, v => { this.kg = v; this.lit = 0; Sound.noise(1.4, 120, 1600, .16); }, 'What to convert'); this.n = S.nums('', '', '');
  },
  step(i, S) { S.only([[this.pb, [0]], [this.rs, [0]], [this.ob, [1]]]); this.lit = 0; this.t0 = S.t; },
  update(dt, S) {
    const real = E => { const g = 1 + E; return Math.sqrt(1 - 1 / (g * g)); }, newt = E => Math.sqrt(2 * E);
    if (S.step === 0) { if (this.push) this.E = Math.min(12, this.E + dt * (.10 + this.E * .42)); this.b = real(this.E); this.bn = newt(this.E); this.n.set(0, Fmt.pct(this.b), 'of light speed, really|of light, really'); this.n.set(1, this.bn < 9.99 ? Math.round(this.bn * 100) + '%' : '', 'of light speed, says Newton|says Newton'); this.n.show(1, true); const hd = (1 + this.E) ** 3; this.n.show(2, this.E > .1); this.n.set(2, (hd < 10 ? hd.toFixed(1) : Fmt.int(hd)) + '×', 'harder to push, really|harder to push');
      S.note(this.E < .02 ? (this.used ? '' : 'Hold the button to push both ships.') : 'For a 1,000-tonne ship, that push took ' + (this.E * 145 < 10 ? (this.E * 145).toFixed(1) : Fmt.int(this.E * 145)) + ' years of all the world’s energy.'); }
    else if (S.step === 1) { this.lit = Math.min(1, this.lit + dt / 2.4); const h = Phys.homes(this.kg), k = 1 - Math.pow(1 - this.lit, 3); this.n.set(0, Fmt.big(h * k), 'US homes powered for a year'); this.n.show(1, false); this.n.show(2, false); this.k = k; S.note(this.lit < 1 ? '' : ({ .001: 'That’s one gram.', .15: 'Eaten normally, an apple runs you for about an hour.', 4.5: 'Do not try this with a cat.', 70: 'More than every home in the United States.' })[this.kg]); }
    else { this.n.show(1, false); this.n.show(2, false); this.n.set(0, Fmt.big((S.t - (this.t0 || 0)) * 4.26e6), 'tonnes lighter since you arrived here'); S.note(''); }
  },
  draw(S) { [this.race, this.city, this.sun][S.step].call(this, S); },
  race(S) { // two lanes, one above the other, and a wall of light at 100%
    const L = 8, X = b => -4 + b * L, col = [.34, .20, 1.0], real = Math.min(3, this.E * .5); R.camera({ target: [S.small ? -.95 : -.2, S.small ? 1.7 : 1.95, 0], yaw: -.20 + S.orbit[0], pitch: .085 + S.orbit[1], fov: 24, fit: [12.4, S.small ? 6.2 : 5.4] }, S.frame);
    for (let i = 0; i < 4; i++) { const x = X(i / 4); R.box([x, .012, 0], [.025, .012, 1.5], Props.pal(.9), { emit: .3, r: .005 }); S.label('m' + i, [x, 0, 1.6], i ? i * 25 + '%' : '0', { ay: 0, dy: 6 }); }
    const w = X(1), fl = Math.max(0, 1 - Math.abs(this.bn - 1) * 5), Hh = 4.0; for (const z of [-1.6, 1.6]) R.box([w, Hh / 2, z], [.045, Hh / 2, .045], [1, 1, 1], { emit: 5, r: .02 }); R.box([w, Hh, 0], [.045, .045, 1.64], [1, 1, 1], { emit: 5, r: .02 }); R.box([w, .04, 0], [.045, .04, 1.64], [1, 1, 1], { emit: 5, r: .02 }); R.box([w, Hh / 2, 0], [.012, Hh / 2 - .04, 1.56], [1, 1, 1], { glass: .07 + fl * .3, emit: .35 + fl * 3, rough: .3, r: .005 }); R.light([w - .6, 2, 0], [3, 3, 3.4]); S.label('c', [w, Hh, 0], 'light speed', { ay: 1, dy: -8 });
    const nose = 1.35, sh = (b, y, z, c, burn, o) => Props.ship([X(b) - nose * .98, y, z], nose, c, burn, { t: S.t, ...o }), y1 = 2.95, y0 = 1.2, xr = X(this.b) - nose, xn = X(this.bn) - nose;
    R.line([[X(0) - nose, y1, 0], [xn - nose * .9, y1, 0]], .03, k => [1.1, 1.05, 1.5, .5 * k]); R.line([[X(0) - nose, y0, 0], [xr - nose * .9, y0, 0]], .05, k => [1.5, 1.1, 5, .9 * k]);
    if (this.bn < 2.6) { sh(this.bn, y1, 0, Props.pal(1), this.push ? .9 : .15); S.label('nw', [xn, y1 + .5, 0], this.bn > 1.3 ? 'Newton’s ship →' : 'Newton’s ship', { ay: 1, alpha: smooth(.1, .22, Math.abs(this.bn - 1)) }); } else S.label('nw', [6.2, y1, 0], 'Newton’s ship →', {}); sh(this.b, y0, 0, col, this.push ? 1.2 : .15); R.glow([xr, y0, 0], 1.2 + real * .5, [real * .5, real * .3, real * 1.5], 1); R.light([xr, y0 + .6, 1.4], [real * .8, real * .6, real * 2]); S.label('rl', [xr, y0 - .48, 0], 'the real one', { ay: 0 });
    R.render(this.room);
  },
  city(S) {
    const N = Phys.homes(this.kg), far = ({ .001: 13, .15: 34, 4.5: 90, 70: 210 })[this.kg], cell = far / Math.sqrt(N / Math.PI); R.camera({ target: [0, 1.55, 0], yaw: S.orbit[0], pitch: .135 + S.orbit[1] * .6, fov: 32, fit: [6.2, 4.6] }, { ...S.frame, cy: S.frame.cy - .02 }); const eye = R.view.eye;
    R.custom(v => { const gl = R.gl; R.toMain(); gl.disable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); R.use('city', { uRay: v.ray, uCam: v.rot, uEye: eye, uRes: [R.W, R.H], uCell: cell, uRad: far, uFront: far * Math.pow(this.k || 0, .5) + .001, uTime: S.t }); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.disable(gl.BLEND); gl.enable(gl.DEPTH_TEST); gl.enable(gl.CULL_FACE); }, 'first');
    const fl = Math.pow(1 - this.lit, 3), py = .8, w = 1 + fl * 5; R.cyl([0, .4, 0], .72, .4, [.05, .05, .07], { r: .04, rough: .25 }); R.cyl([0, .8, 0], .66, .02, [1, 1, 1], { emit: 1.2 + fl * 8, r: .01 }); R.light([0, 1.1, 0], V.mul([1.4, 1.35, 1.5], w)); R.light([1.4, 2.6, 2], [2, 2, 2.2]); R.glow([0, py + .55, 0], 1.3 + fl * 4, V.mul([1.4, 1.3, 1.6], .14 + fl * 7), 1);
    R.at([0, py + .03, 0], () => { R.rotate([0, 1, 0], this.kg === .001 ? Math.sin(S.t * .5) * .8 : S.t * .45);
      if (this.kg === .001) { const P = [], arc = (cx, cy, r, a, b) => { for (let i = 0; i <= 10; i++) { const q = mix(a, b, i / 10); P.push([cx + Math.cos(q) * r, cy + Math.sin(q) * r, P.length * .0012]); } }; P.push([-.16, .34, 0]); arc(-.0, .92, .16, Math.PI, 0); arc(-.04, .28, .20, 0, -Math.PI); arc(.03, 1.02, .27, Math.PI, 0); P.push([.30, .42, .06]); const p2 = P.map(p => p); for (let i = 0; i < p2.length - 1; i++) { const a = p2[i], b = p2[i + 1], d = V.sub(b, a), l = V.len(d); R.push(); R.translate(...V.mix(a, b, .5)); R.rotate([0, 0, 1], Math.atan2(d[1], d[0]) - Math.PI / 2); R.cyl([0, 0, 0], .028, l / 2 + .012, [.8, .82, .86], { metal: 1, rough: .18, r: .012 }); R.pop(); } }
      else if (this.kg === .15) Props.apple([0, .47, 0], .5);
      else if (this.kg === 4.5) { const c = [.36, .19, .08]; R.sphere([0, .42, -.10], [.34, .42, .46], c); R.sphere([0, .95, .2], [.27, .25, .25], c); for (const s of [-1, 1]) { R.push(); R.translate(s * .16, 1.19, .18); R.rotate([0, 0, 1], -s * .25); R.cyl([0, 0, 0], .10, .11, c, { top: .012, r: .008 }); R.pop(); R.sphere([s * .10, .99, .43], .036, [.25, .8, .2], { emit: .5 }); R.cyl([s * .14, .24, .24], .075, .24, c, { r: .07 }); R.sphere([s * .06, .90, .43], [.07, .05, .05], [.7, .62, .55]); } R.sphere([0, .935, .475], .024, [.5, .12, .12]); const P = []; for (let i = 0; i <= 12; i++) { const a = i / 12 * 3.6; P.push([.30 + .2 * Math.sin(a), .10 + i * .055, -.42 - .12 * Math.cos(a)]); } P.forEach((p, i) => R.sphere(p, .075 - i * .0025, c)); }
      else Props.person([0, 0, 0], V.mul(S.hue, .9), 1.75, { wave: S.t * 5 }); });
    R.render(this.night);
  },
  sun(S) { R.camera({ target: [0, 0, 0], yaw: S.orbit[0], pitch: S.orbit[1], fov: 30, fit: [6.2, 5.6] }, S.frame); Props.globe([0, 0, 0], 2.0, { kind: 1, t: S.t }); R.render(this.sunny); },
};
