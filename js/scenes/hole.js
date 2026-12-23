// Black hole, ray by ray. Valid for someone hovering or falling, outside or inside the horizon. Lengths in horizon radii.
'use strict';
Scenes.hole = {
  needs: ['hole'], scrim: [.985, .31, .62], e: 20, RS: 12.7e9, TS: 42.4, bend: 1, mode: 'hover', tau: 0, incl: .16, look: 0,
  gpu() {
    R.addProgram('hole', null, SKY + `
in vec2 vUv; out vec4 o; uniform vec4 uRay; uniform mat3 uCam; uniform vec2 uRes; uniform float uTime,uR,uE0,uW,uBend,uExpo,uDisc,uDot; uniform vec3 uPos;
vec3 h3(vec3 p){ p=fract(p*vec3(.1031,.1030,.0973)); p+=dot(p,p.yxz+33.33); return fract((p.xxy+p.yxx)*p.zyx); }
float dD=1.; vec3 haze(vec3 d,float D){ vec2 g=galaxy(d,normalize(vec3(.35,.86,.36))); return bb(g.y*D)*g.x*.16; }
vec3 points(vec3 d,float D){ vec3 c=vec3(0); for(int k=0;k<2;k++){ float s=k==0?46.:95.; vec3 p=d*s,i=floor(p),f=fract(p)-.5; vec3 h=h3(i+float(k)*31.); if(h.x>.955){ vec3 r=h3(i+9.); vec3 of=(r-.5)*.5; float e=dot(f-of,f-of); float b=pow(h.y,7.)*9.+.35; c+=bb(mix(3000.,13000.,h.z*h.z)*D)*b*exp(-e*160.)*1.6; } } return c; }
// hot gas at radius r, angle a; g: its colour shift
vec4 gas(float r,float a,float g){ float om=.70711/(r*sqrt(r)); float t=uTime*2.2; float ph=a+om*t*3.; vec2 q=vec2(log(r)*9.,0.); float n=0.; { vec3 p=vec3(cos(ph)*2.6,sin(ph)*2.6,q.x*1.5); n=fbm(p)*.62+fbm(p*vec3(1.6,1.6,5.)+7.)*.52; }
  float x=r/3.; float T=9800.*pow(x,-.75)*pow(max(1.-sqrt(1./x),0.),.25)*1.35; float in1=smoothstep(3.,3.5,r), ou=smoothstep(12.5,6.5,r); float den=in1*ou*smoothstep(.28,.85,n+.12*in1);
  vec3 c=bb(T*g)*pow(g,3.2)*pow(T/6200.,2.6)*(.25+1.6*n*n)*.62; return vec4(c*den*1.25,clamp(den*1.15,0.,.97)); }
vec3 dirOut; float skyK; float crit;
vec3 trace(vec3 n,bool stars){ vec3 P=uPos; dirOut=vec3(0); skyK=0.; crit=9.; float nr=dot(n,P); vec3 t=n-P*nr; float s=length(t); t=s>1e-5?t/s:normalize(cross(P,vec3(0,1,.01))); s=max(s,1e-5);
  float E=uE0+uW*nr; if(uBend>.5&&E<=0.) return vec3(0); // energy of this light as measured far away, if it reaches your eye with energy 1
  float u=1./uR, v=-(uW+nr*uE0)/(uR*s); if(uBend<.5) v=-nr/(uR*s);
  crit=E>0.?abs(uR*s/E-2.598):9.; float ps=0.; vec3 col=vec3(0); float tr=1.; vec3 dp=P; bool out1=false; float y0=dp.y; vec3 Lv=cross(P,-n)*uR; float Lz=Lv.y; float k15=1.5*uBend;
  for(int i=0;i<230;i++){ float h=clamp(.22*(u+.12)/(abs(v)+1e-4),2e-4,.085); if(ps>12.) break;
    float a1=-u+k15*u*u; float um=u+v*h*.5, vm=v+a1*h*.5; float a2=-um+k15*um*um; float u2=um+a1*0.; float un=u+vm*h, vn=v+a2*h; float pn=ps+h; vec3 dn=P*cos(pn)+t*sin(pn);
    if(un<=0.){ float f=u/(u-un); ps=mix(ps,pn,f); out1=true; } else if(un>14.){ break; }
    float y1=dn.y; if(uDisc>0.&&y0*y1<0.){ float f=y0/(y0-y1); float r=1./max(mix(u,un,f),1e-4); if(r>3.&&r<12.5){ vec3 q=normalize(mix(dp,dn,f)); float ut=1./sqrt(max(1.-1.5/r,.05)); float om=.70711/(r*sqrt(r)); float g=1./max(ut*(E-om*Lz),.02); if(uBend<.5) g=1.; if(g>1.5) g=1.5+.9*(1.-exp(-(g-1.5)/.9)); vec4 G=gas(r,atan(q.z,q.x),g); col+=tr*G.rgb*uDisc; tr*=1.-G.a*uDisc; if(tr<.02) break; } }
    if(out1) break; u=un; v=vn; ps=pn; dp=dn; y0=y1; }
  if(out1&&E>0.||uBend<.5&&out1){ vec3 d=P*cos(ps)+t*sin(ps); float D=uBend<.5?1.:1./max(E,1e-6); D=min(D,30.); dirOut=d; skyK=tr*min(pow(D,2.4),40.); crit=min(crit,9.); if(!stars) col+=skyK*haze(d,D); dD=D; }
  return col; }
void main(){ if(uExpo<.00005){ o=vec4(0,0,0,1); return; } vec2 px=2./uRes; vec2 q=vUv*2.-1.-uRay.xy; vec3 n=normalize(uCam*vec3(q*uRay.zw,-1.)); vec3 c=trace(n,true); float cr=uBend>.5?crit:9.; vec3 d=dirOut; float k=skyK,D=dD; float fw=max(length(dFdx(d)),length(dFdy(d))); float pn=px.y*uRay.w; float mag=pn/max(fw,1e-6); // how much the bending spreads or squeezes the sky here
  if(k>0.){ float pw=clamp(mag*mag*2.5,0.,1.)*step(fw,.2); c+=k*(haze(d,D)+points(d,D)*pw+bb(6500.*D)*.016*(1.-pw)*step(fw,.6)); }
  if(cr<.16){ vec3 a=vec3(0); for(int i=0;i<5;i++){ vec2 j=vec2(float(i)*.2-.4,fract(float(i)*.4+.1)-.5); vec3 e=trace(normalize(uCam*vec3((q+j*px)*uRay.zw,-1.)),false)*uExpo; a+=e/(1.+max(e.r,max(e.g,e.b))); } a/=5.; c=a/max(1.-max(a.r,max(a.g,a.b)),.03)/uExpo; }
  c*=uExpo; if(uDot>0.){ float an=acos(clamp(dot(n,uPos),-1.,1.))/uRay.w; c+=vec3(.75,.88,1.)*uDot*(9.*exp(-an*an*9e4)+.35*exp(-an*42.)); }
  o=vec4(min(c,vec3(30.)),1.); }`);
  },
  init(S) {
    this.al = S.slider({ label: 'Your height', value: 20, step: .0005, from: x => 10 ** (x < .8 ? mix(1.35, -5, x / .8) : mix(-5, -9.6, (x - .8) / .2)), to: e => { const q = Math.log10(e); return q > -5 ? (1.35 - q) / 6.35 * .8 : .8 + (-5 - q) / 4.6 * .2; }, fmt: e => { const m = e * this.RS; return m > 1e9 ? +(m / 1e9).toPrecision(2) + ' million km' : m > 1e6 ? Fmt.int(+(m / 1e3).toPrecision(2)) + ' km' : m > 2e3 ? Fmt.int(+(m / 1e3).toPrecision(2)) + ' km' : Fmt.int(+m.toPrecision(2)) + ' m'; }, on: e => { this.e = e; } });
    this.tg = S.choice([[true, 'Light bends'], [false, 'Light goes straight']], true, () => {}, 'Path of light'); this.go = S.button('Let go', () => this.drop(S), true); this.n = S.nums('', '');
  },
  step(i, S) { S.only([[this.al, [0]], [this.tg, [1]], [this.go, [2]]]); if (i !== 2) { this.mode = 'hover'; this.go.textContent = 'Let go'; } if (i > 0) this.e = i === 2 ? 13 : 20; else this.e = this.al.value; },
  drop() { if (this.mode === 'fall') { this.mode = 'hover'; this.e = 13; this.go.textContent = 'Let go'; this.fadeIn = 1; return; } this.mode = 'fall'; this.q = 0; this.go.textContent = 'Go back'; Sound.noise(3, 90, 900, .2); },
  update(dt, S) {
    this.le = damp(this.le ?? Math.log(this.e), Math.log(this.e), 5, dt); const e = Math.exp(this.le); this.fadeIn = damp(this.fadeIn || 0, 0, 1.2, dt); let want = 0;
    if (this.mode === 'hover') { this.r = 1 + e; this.E0 = Phys.hoverAt(e); this.w = 0; const sa = Math.min(1, 2.598 * this.E0 / this.r), al = this.r > 1.5 ? Math.asin(sa) : Math.PI - Math.asin(sa); want = clamp((al - .28) * 1.24, 0, Math.PI); // near the horizon, look up: that's where the sky has gone
      if (S.step === 0) { const k = 1 / Phys.hoverAt(this.e); this.n.set(0, k < 2 ? '1 h ' + Math.round((k - 1) * 60) + ' min' : Fmt.span(k / 8766), 'pass at home for each hour here'); this.n.show(1, false); this.n.show(0, true); S.note(this.e < 2e-4 ? 'The whole universe has shrunk to one bright point overhead.' : this.e < .35 ? 'Looking up. The sky is closing over you.' : ''); } else { this.n.show(0, false); this.n.show(1, false); S.note(S.step === 2 && this.over ? '' : ''); } }
    else { this.q = Math.min(1.12, this.q + dt / 23); const q = this.q, r0 = 14, le = Math.log(r0), x = Math.min(1, q), s = x < .16 ? x * x / .32 : x - .08; this.r = Math.exp(mix(le, -3.6, s / .92)); const eta = Math.acos(clamp(2 * this.r / r0 - 1, -1, 1)), tot = Math.PI / 2 * r0 ** 1.5, tau = r0 ** 1.5 / 2 * (eta + Math.sin(eta)); this.E0 = Phys.hover(14); this.w = Math.sqrt(Math.max(0, this.E0 * this.E0 - (1 - 1 / this.r))); const left = (tot - tau) * this.TS; want = Math.max(1.15 * smooth(3.6, .8, this.r), Math.acos(clamp(this.E0 / Math.max(this.w, 1e-6))) + .14);
      this.n.show(0, true); this.n.show(1, true); this.n.set(0, q >= .97 ? '0 s' : left > 90 ? Math.round(left / 60) + ' min' : left.toFixed(left < 10 ? 1 : 0) + ' s', 'left on your watch'); this.n.set(1, this.r > 1 ? ((this.r - 1) * this.RS / 1e9).toFixed(1) + ' million km' : 'inside', this.r > 1 ? 'to the horizon' : 'the horizon'); S.note(q >= .9 ? 'And that’s all anybody knows.' : this.r < 1 ? (this.r > .35 ? 'You’re inside. Nothing special happened.' : 'The sky you left is squeezed into a band around you.') : ''); }
    this.look = damp(this.look, want, 2.2, dt); this.bend = this.tg.value || S.step !== 1 ? 1 : 0; const dark = this.mode === 'fall' ? smooth(.80, .905, this.q) : 0; this.dim = (1 - dark) * (1 - this.fadeIn);
  },
  draw(S) {
    const a = this.incl, P = [0, Math.sin(a), Math.cos(a)]; R.camera({ target: [0, 0, 0], yaw: 0, pitch: 0, fov: S.narrow ? 58 : 42, dist: 1 }, S.frame); // build a view that faces the hole, then turns by "look"
    const f0 = V.mul(P, -1), up0 = V.norm(V.sub([0, 1, 0], V.mul(f0, V.dot([0, 1, 0], f0)))), rt = V.cross(f0, up0), tilt = .10, pa = -S.orbit[1] * 1.6 + this.look, ya = S.orbit[0] * 1.8; let f = V.add(V.mul(f0, Math.cos(pa)), V.mul(up0, Math.sin(pa))), u = V.add(V.mul(up0, Math.cos(pa)), V.mul(f0, -Math.sin(pa))); const r1 = V.add(V.mul(rt, Math.cos(ya)), V.mul(f, Math.sin(ya))); f = V.add(V.mul(f, Math.cos(ya)), V.mul(rt, -Math.sin(ya))); const r2 = V.add(V.mul(r1, Math.cos(tilt)), V.mul(u, Math.sin(tilt))); u = V.add(V.mul(u, Math.cos(tilt)), V.mul(r1, -Math.sin(tilt)));
    const hot = this.mode === 'hover' ? Math.pow(this.E0, 2.0) : 1; R.screen('hole', { uCam: [...r2, ...u, ...V.mul(f, -1)], uPos: P, uR: this.r, uE0: this.E0, uW: this.w, uBend: this.bend, uDisc: 1, uDot: this.mode === 'hover' ? smooth(.02, .003, this.E0) : 0, uExpo: this.dim * Math.max(.0004, hot) * .92 }, S.narrow ? .8 : .85);
  },
};
