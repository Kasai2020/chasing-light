// Two black holes spiral together; the sheet carries the ripples outward at light speed.
'use strict';
Scenes.waves = {
  needs: ['waves'], m1: 36, m2: 29, T: 9, t: -99, going: false, room: { glow: [.050, .010, .008], deep: [.010, .0022, .0022], haze: [1, 4], stars: .5, key: [-.4, .8, .5], keyCol: [2.4, 2.2, 2.1], amb: [.08, .06, .06], fog: 0, shadow: false },
  gpu() {
    R.addProgram('waves', `uniform mat4 uVP; uniform vec3 uEye; uniform float uTau,uPx,uAmp,uRing; uniform vec2 uN; uniform vec3 uHue; out vec3 vC;
float amp(float s){ return s>0.?pow(s+.20,-.25)*.52:.777*exp(s*2.6); } float pha(float s){ return s>0.?-13.*pow(s+.02,.625):-13.*pow(.02,.625)-s*13.5; }
void main(){ float i=float(gl_VertexID%int(uN.x)), j=float(gl_VertexID/int(uN.x)); float k=(j+.5)/uN.y; float r=.03+13.7*pow(k,1.12); float a=(i+.5*mod(j,2.))/uN.x*6.2831853; float s=uTau+(r-.75)/2.6; float A=amp(s)*uAmp; float ph=pha(s); float w=sin(2.*a-ph); float rd=1.-smoothstep(-.45,.05,s); float fall=smoothstep(.6+.5*rd,2.4+2.2*rd,r)/(1.+r*.115); float y=A*w*fall*.85-1.15*exp(-r*.62)*smoothstep(-3.,1.,s*.4+1.)*smoothstep(-.6,.9,r);
  vec3 p=vec3(cos(a)*r,y,-sin(a)*r); vec4 q=uVP*vec4(p,1.); gl_Position=q; float d=length(p-uEye); float sz=uPx*.040/d*sqrt(900./uN.x); float e=smoothstep(13.6,9.,r); float hi=smoothstep(-.6,.9,w*A*fall*1.6); vec3 c=mix(uHue*.30,vec3(1.,.86,.78)*1.25,pow(hi,3.)); c*=.35+1.1*A*fall+.35*exp(-r*.4); gl_PointSize=clamp(sz,1.2,9.); vC=c*e*min(1.,sz/1.2)*.85; }`,
      `in vec3 vC; out vec4 o; uniform vec2 uVeil; void main(){ vec2 q=gl_PointCoord*2.-1.; float r=dot(q,q); if(r>1.) discard; float v=uVeil.y>uVeil.x?smoothstep(uVeil.x,uVeil.y,gl_FragCoord.x):1.; o=vec4(vC*(1.-r)*1.5*v,0.); }`);
  },
  init(S) {
    const f = v => Math.round(v) + ' Suns'; this.a = S.slider({ label: 'First black hole|First hole', value: 36, min: 5, max: 80, step: 1, fmt: f, on: v => { this.m1 = v; this.calc(); } }); this.b = S.slider({ label: 'Second black hole|Second hole', value: 29, min: 5, max: 80, step: 1, fmt: f, on: v => { this.m2 = v; this.calc(); } });
    this.go = S.button('Let them go', () => { this.release(); }, true); this.hear = S.button('Hear it', () => { Sound.set(true); this.release(); this.t = -3; }); this.n = S.nums('', ''); this.calc(); document.getElementById('wobble').addEventListener('click', () => this.wobble(S));
  },
  calc() { this.c = Phys.chirp(this.m1, this.m2); }, show(i, S) { S.only([[this.a, [0]], [this.b, [0]], [this.go, [0, 1]], [this.hear, [0, 1]]]); },
  step(i, S) { this.show(i, S); if (i === 1 && (this.m1 !== 36 || this.m2 !== 29)) { this.a.set(36); this.b.set(29); this.release(true); } if (!this.going) this.release(true); }, // the second step is about one real event
  release(quiet) { this.going = true; this.t = -this.T; this.rang = false; this.quiet = quiet; },
  // the wave itself, at its true pitch
  wave(sec = 1.6) {
    const c = this.c, sr = 44100, n = Math.floor(sr * (sec + .35)), a = new Float32Array(n), t0 = c.tauAt(c.fPeak); let ph = 0, fr = 0, am = 0, tm = -1; for (let i = 0; i < n; i++) { const t = i / sr; let f, A; if (tm < 0) { const tau = sec - t + t0; f = c.f(tau); A = Math.pow(f / c.fPeak, 2 / 3); if (t >= sec) { tm = t; fr = f; am = A; } } if (tm >= 0) { const q = t - tm; f = fr + (c.fRing - fr) * (1 - Math.exp(-q / (c.tauRing * .6))); A = am * 1.15 * Math.exp(-q / (c.tauRing * 1.6)) ; } ph += TAU * f / sr; const s = Math.sin(ph); a[i] = (s + .22 * Math.sin(2 * ph) * Math.min(1, 90 / f)) * A * smooth(0, .25, t) * .9; } return a;
  },
  update(dt, S) {
    if (this.going) { const was = this.t; this.t += dt; if (!this.quiet && was < -1.6 && this.t >= -1.6 && Sound.on) Sound.samples(this.wave(1.6), .9); if (this.t > 7.5) this.release(true); }
    const t = this.t, c = this.c, tau = Math.max(0, -t) * .32; const fr = t < 0 ? Math.min(c.f(tau + c.tauAt(c.fPeak)), c.fPeak) : c.fRing; if (S.step === 0) { this.n.show(0, true); this.n.show(1, true); this.n.set(0, Math.round(fr) + ' Hz', t < 0 ? 'pitch of the ripples' : 'final note'); this.n.set(1, t < 0 ? f1(c.m) + ' Suns' : f1(c.lost) + ' Suns', t < 0 ? 'total mass' : 'turned into ripples'); } else { this.n.show(0, false); this.n.show(1, false); }
    S.note(t > 1 ? 'One black hole of ' + f1(c.mf) + ' Suns is left.' : '');
    function f1(v) { return v >= 20 ? String(Math.round(v)) : v.toFixed(1); }
  },
  wobble(S) { // stretch one way, squeeze the other, following the real wave's shape in slow motion
    const els = [...document.querySelectorAll('.steps,.dock,.nums,#bar')].filter(e => { const r = e.getBoundingClientRect(); return r.bottom > 0 && r.top < innerHeight; }).concat(document.getElementById('gl')), b = document.getElementById('wobble'); if (this.wob) return; this.wob = true; b.disabled = true; Sound.samples(this.wave(1.6), .9); const T0 = performance.now(), D = 1.6, mid = els.map(e => { const r = e.getBoundingClientRect(); return [innerWidth / 2 - r.left, innerHeight / 2 - r.top]; }), old = els.map(e => e.style.transform); els.forEach((e, i) => { e.style.transformOrigin = mid[i][0] + 'px ' + mid[i][1] + 'px'; e.classList.add('wob'); });
    const calm = App.still.matches ? .25 : 1, run = now => { const t = (now - T0) / 1000, tau = D - t; let h; if (tau > 0) { h = .055 * Math.pow(tau + .12, -.25) * smooth(0, .4, t) * Math.sin(-15 * Math.pow(tau + .015, .625)); } else h = .085 * Math.exp(tau * 5.5) * Math.sin(-15 * Math.pow(.015, .625) - tau * 34); h *= calm; els.forEach(e => { e.style.transform = 'scale(' + (1 + h).toFixed(4) + ',' + (1 - h).toFixed(4) + ')'; }); if (t < D + 1.1) requestAnimationFrame(run); else { els.forEach((e, i) => { e.style.transform = old[i]; e.style.transformOrigin = ''; e.classList.remove('wob'); }); this.wob = false; b.disabled = false; } }; requestAnimationFrame(run); this.release(true); this.t = -1.6;
  },
  draw(S) {
    R.camera({ target: [0, -.35, 0], yaw: S.orbit[0] + .15, pitch: .42 + S.orbit[1], fov: 30, fit: [13.5, 7] }, S.frame); const t = this.t, gl = R.gl, tau = -t * .55, N = [Math.round(clamp(R.W * .42, 360, 1000)), Math.round(clamp(R.H * .15, 90, 220))];
    R.custom(v => { gl.enable(gl.DEPTH_TEST); gl.depthMask(false); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); R.use('waves', { uVP: v.vp, uEye: v.eye, uTau: tau, uPx: R.H / 2 / v.tanY, uAmp: 1, uN: N, uHue: S.hue }); gl.drawArrays(gl.POINTS, 0, N[0] * N[1]); gl.disable(gl.BLEND); gl.depthMask(true); });
    const s = Math.max(0, tau), sep = 1.62 * Math.pow(s + .0, .25) * .78, ph = (s > 0 ? -13 * Math.pow(s + .02, .625) : 0) / 2, m = this.m1 + this.m2, sz = x => .62 * x / 65 + .10, hole = (p, r) => { R.sphere(p, r, [-.10, -.075, -.065], { rough: 1, metal: 1, emit: 1 }); /* a touch below zero, to cancel bloom spilling in from the ring */ const e = R.view.eye, d = V.norm(V.sub(e, p)), up = V.norm(V.cross(d, V.cross([0, 1, 0], d))), rt = V.cross(up, d), L = []; for (let i = 0; i <= 48; i++) { const a = i / 48 * TAU; L.push(V.add(p, V.add(V.mul(rt, Math.cos(a) * r * 1.10), V.mul(up, Math.sin(a) * r * 1.10)))); } R.line(L, r * .10, [3.2, 2.3, 1.8, 1]); R.glow(V.add(p, V.mul(d, -r * 1.4)), r * 3.0, [.6, .21, .13], 1); };
    if (s > .004) { const a1 = sep * this.m2 / m * 1.9, a2 = sep * this.m1 / m * 1.9; hole([Math.cos(ph) * a1, .28, -Math.sin(ph) * a1], sz(this.m1)); hole([-Math.cos(ph) * a2, .28, Math.sin(ph) * a2], sz(this.m2)); } else { const f = Math.exp(t * -3), w = 1 + .28 * f * Math.sin(-t * 24); hole([0, .28, 0], sz(this.c.mf) * w); }
    R.render(this.room);
  },
};
