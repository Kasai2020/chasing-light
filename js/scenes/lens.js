// An invisible mass in front of a field of galaxies. Thin-lens formula, solved per pixel.
'use strict';
Scenes.lens = {
  needs: ['lens', 'eclipse'], sun: [0, 0], sg: [0, 0], k: 100, mk: 1, scrim: [.92, .22, .58], p: [-.62, .2], v: [0, 0], m: .3, show: 0, src: [.0, 0], won: 0,
  gpu() {
    R.addProgram('lens', null, SKY + `
in vec2 vUv; out vec4 o; uniform vec4 uRay; uniform vec2 uRes,uP; uniform float uTime,uM,uShow,uS;
vec3 h3(vec2 p){ vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973)); q+=dot(q,q.yxz+33.33); return fract((q.xxy+q.yzz)*q.zyx); }
vec3 gal(vec2 d,float s,vec3 r,float big){ // one galaxy: tilted disc with arms, or a smooth elliptical
  float a=r.x*6.283, ca=cos(a), sa=sin(a); vec2 q=mat2(ca,-sa,sa,ca)*d/s; q.y/=mix(.28,1.,r.y); float l=length(q); if(l>7.) return vec3(0); float th=atan(q.y,q.x);
  float core=exp(-l*3.2)*1.6+.35/(1.+l*l*90.); float disc=exp(-l*1.15); if(r.z>.38||big>.5){ float arm=pow(.5+.5*cos(2.*(th-log(l+.09)*3.1)),2.2); float cl=vn(vec3(q*5.,r.z*40.)); disc*=.22+1.5*arm*(.5+cl); vec3 c=bb(mix(5200.,14000.,arm*cl*1.4))*disc*smoothstep(.05,.8,l+.1)*.9+bb(4200.)*core; c+=vec3(1.4,.25,.35)*smoothstep(.72,.95,cl*arm)*exp(-l*.9)*.5; return c; }
  return bb(mix(3300.,4600.,r.z*2.))*(core+disc*.35); }
vec3 field(vec2 p){ vec3 c=vec3(0);
  for(int L=0;L<3;L++){ float s=L==0?2.2:L==1?4.6:9.5; vec2 q=p*s+float(L)*vec2(17.3,9.1); vec2 i=floor(q); for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ vec2 id=i+vec2(x,y); vec3 r=h3(id); if(r.x>(L==0?.55:.72)) continue; vec3 r2=h3(id+71.); vec2 ce=id+.5+(r2.xy-.5)*.9; float sz=(L==0?.055:.06)*mix(.45,1.4,r2.z*r2.z); vec2 d=q-ce; if(dot(d,d)>sz*sz*49.) continue; if(L==0&&length(ce/s)<.32) continue; c+=gal(d,sz,h3(id+13.),0.)*(L==0?.75:L==1?.55:.42); } }
  c+=gal(p,.075,vec3(.12,.72,.9),1.)*1.75; return c; }
void main(){ float asp=uRes.x/uRes.y; vec2 q=(vUv*2.-1.-uRay.xy)*vec2(asp,1.)/uS; vec2 t=q-uP; float r2=dot(t,t); vec2 al=uM*uM*t/(r2+.0016); vec2 b=q-al; // light from b arrives at q
  vec3 c=field(b); vec2 dd=fwidth(b); c*=1.; // stars in front, not lensed
  vec2 sq=q*26.; vec2 si=floor(sq); vec3 sr=h3(si+5.); if(sr.x>.90){ vec2 e=fract(sq)-.5-(sr.yz-.5)*.7; float R2=dot(e,e); float I=pow(h3(si+9.).x,5.)*5.+.12; c+=bb(mix(3000.,11000.,sr.z))*I*(exp(-R2*520.)+.012/(1.+R2*300.)*0.); }
  c+=vec3(.0022,.0030,.0052); float r=length(t); float ring=exp(-pow((r-uM)*160.,2.)); float da=step(.5,fract(atan(t.y,t.x)*14./6.2832*2.)); c+=vec3(.55,.8,1.)*ring*da*uShow*.8+vec3(.5,.75,1.)*exp(-r*r*3000.)*uShow*2.;
  o=vec4(min(c*1.25,vec3(24.)),1.); }`);
    // The eclipse. A star's light bends by 1.75 arcseconds at the Sun's edge, less further out (angle = 1.75 / distance in solar radii). uK is that bend, usually enlarged.
    R.addProgram('eclipse', null, SKY + `
in vec2 vUv; out vec4 o; uniform vec4 uRay; uniform vec2 uRes,uP; uniform vec3 uC; uniform float uTime,uK,uS,uR,uShow,uH;
vec3 h3(vec2 p){ vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973)); q+=dot(q,q.yxz+33.33); return fract((q.xxy+q.yzz)*q.zyx); }
float seg(vec2 p,vec2 a,vec2 b){ vec2 d=b-a; return length(p-a-d*clamp(dot(p-a,d)/max(dot(d,d),1e-9),0.,1.)); }
void main(){ float asp=uRes.x/uRes.y; vec2 q=(vUv*2.-1.-uRay.xy)*vec2(asp,1.)/uS; float px=2./uH/uS; vec2 t=(q-uP)/uR; float r=max(length(t),1e-4); vec2 n=t/r;
  vec3 c=vec3(.0016,.0036,.0105)+vec3(.006,.011,.024)*exp(-r*.42);
  // corona: soft inner glow, long streamers near the Sun's equator, fine plumes at its poles
  float tw=.16*log(r)*sin(3.*atan(n.y,n.x)+.7); n=mat2(cos(tw),sin(tw),-sin(tw),cos(tw))*n; float w=.42, eq=dot(n,vec2(cos(w),sin(w))); float e2=eq*eq; float s1=vn(vec3(n*2.1,3.)), s2=vn(vec3(n*6.5,r*.16+7.)), s3=vn(vec3(n*21.,r*.22)), s4=vn(vec3(n*62.,r*.3+uTime*.02));
  float reach=mix(.55,1.75,smoothstep(.15,.85,e2))*(.45+1.1*s1); float ray=(.16+.95*s2*s2)*(.62+.5*s3)*(.86+.28*s4);
  float cor=1.7*exp(-(r-1.)*5.)*(.7+.6*s3)+1.75*ray*exp(-(r-1.)*1.75/reach)+.07*pow(r,-2.4); float edge=smoothstep(-1.,1.,(r-1.)*uR/px); vec3 cc=mix(vec3(1.,.97,.93),vec3(.70,.82,1.05),smoothstep(1.,2.6,r));
  // the thin red layer at the edge, and the great arch that really was there in 1919
  float an=atan(t.y,t.x); vec3 pink=vec3(3.2,.40,.44)*(exp(-(r-1.)*70.)*(.35+.9*smoothstep(.45,.8,vn(vec3(n*9.,1.))))); vec2 ap=vec2((an-2.35)*1.,r-1.); float arc=abs(length(ap*vec2(1.,1.4))-.19+.05*(vn(vec3(ap*13.,4.))-.5)); float ph=vn(vec3(ap*52.,2.)); pink+=vec3(7.,.42,.55)*(exp(-arc*arc*2600.)*(.3+1.1*ph)+exp(-ap.x*ap.x*260.-ap.y*ap.y*120.)*ph*.5)*step(-.02,ap.y);
  float hide=exp(-dot(pink,vec3(.55)))*edge; c=mix(vec3(-.012),c+cc*cor*hide+pink,edge);
  float sz=clamp(uR*uS*uH/165.,.42,1.);
  for(int L=0;L<2;L++){ float s=L==0?4.3:12.; vec2 g=q*s+float(L)*vec2(31.7,12.9); vec2 id0=floor(g); for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ vec2 id=id0+vec2(x,y); vec3 h=h3(id+3.); if(h.x>(L==0?.44:.5)) continue; vec3 h2=h3(id+91.);
      vec2 a=(id+.5+(h2.xy-.5)*.8-float(L)*vec2(31.7,12.9))/s; vec2 b=(a-uP)/uR; float bl=max(length(b),1e-4); float th=.5*(bl+sqrt(bl*bl+4.*uK)); if(th<1.) continue; vec2 z=uP+b/bl*th*uR; float d=length(q-z)/px; // where the bent light says the star is
      float m=L==0?mix(1.6,8.,h2.z*h2.z):.10+.5*h2.z*h2.z; m*=mix(sz,1.,.2); float k=(L==0?1.5+m*.14:.85)*mix(sz,1.,.35); c+=bb(mix(3600.,11000.,h.y))*m*(exp(-d*d/(k*k))+(L==0?.035/(1.+d*d*.02)*exp(-d*.05):0.));
      if(L==0&&uShow>.01){ float mv=(th-bl)*uR/px, f=uShow*max(smoothstep(1.6*sz,4.5*sz,mv),step(.4,h2.z)*.55); if(f>.01){ float da=length(q-a)/px, R0=min(8.,4.6+mv*.5); c+=uC*f*(smoothstep(1.4,.2,abs(da-R0))*1.5+smoothstep(1.3,.1,seg(q,a+(z-a)*min(1.,R0*px/max(length(z-a),1e-6)),z)/px)*.75); } } } }
  o=vec4(min(c,vec3(20.)),1.); }`);
  },
  init(S) {
    S.box.classList.add('grab'); this.ms = S.slider({ label: 'Hidden mass', value: .3, min: .08, max: .5, step: .002, from: x => x, to: x => x, fmt: v => Fmt.big(+(Math.pow(v / .3, 2) * 1e12).toPrecision(2)) + ' Suns', on: v => { this.m = v; } });
    this.tg = S.toggles([['s', 'Show where it is|Show it', false]]);
    this.ks = S.slider({ label: 'Shift shown', value: 100, step: .005, from: x => 10 ** (2 * x), to: v => Math.log10(v) / 2, fmt: v => v < 1.5 ? 'true size' : S.small ? '×' + Math.round(v) : 'enlarged ' + Math.round(v) + ' times', on: v => { this.k = v; } }); this.tm = S.toggles([['s', 'Mark the true places|True places', true]]);
  },
  step(i, S) { S.only([[this.ms, [0]], [this.tg, [0]], [this.ks, [1]], [this.tm, [1]]]); this.held = false; },
  scale: S => Math.min(S.frame.hy, S.frame.hx * S.cw / S.ch) * 1.02,
  at(q, S) { const k = this.scale(S), a = S.cw / S.ch; return [(q[0] - S.frame.cx) * a / k, (q[1] - S.frame.cy) / k]; },
  grabs(q, S) { const a = this.at(q, S), p = S.step === 1 ? this.sun : this.p; return Math.hypot(a[0] - p[0], a[1] - p[1]) < .42; },
  down(q, S) { const ec = S.step === 1; this.off = V.sub([...(ec ? this.sun : this.p), 0], [...this.at(q, S), 0]); if (Math.hypot(this.off[0], this.off[1]) > .5) this.off = [0, 0, 0]; this.held = true; if (ec) this.usedSun = true; else this.used = true; }, move(q, S) { const a = this.at(q, S); this[S.step === 1 ? 'sg' : 'goal'] = [clamp(a[0] + this.off[0], -1.5, 1.5), clamp(a[1] + this.off[1], -.95, .95)]; }, up() { this.held = false; },
  update(dt, S) {
    if (S.step === 1) { if (!this.usedSun) { const t = S.t * .32; this.sg = [.34 * Math.sin(t), .13 * Math.sin(t * 1.7)]; } this.sun = this.sun.map((v, i) => damp(v, this.sg[i], 9, dt)); this.mk = damp(this.mk, this.tm.state.s ? 1 : 0, 8, dt); S.note(this.k < 3 ? 'The real shift. Far too small to see here, and they measured it.' : this.usedSun ? '' : 'Drag the Sun across the stars.'); return; }
    if (!this.used) { const t = S.t * .5; this.goal = [-.66 * Math.cos(t * .9), .26 * Math.sin(t * 1.4)]; }
    if (this.goal) { const pull = this.used ? smooth(.05, .13, Math.hypot(...this.goal)) : 1; this.p[0] = damp(this.p[0], this.goal[0] * pull, 11, dt); this.p[1] = damp(this.p[1], this.goal[1] * pull, 11, dt); } // the last little bit snaps into line
    const d = Math.hypot(this.p[0], this.p[1]), near = d < .035; if (near && this.used && this.held && d < .06) { this.p[0] = damp(this.p[0], 0, 5, dt); this.p[1] = damp(this.p[1], 0, 5, dt); }
    if (near && !this.was && this.used) Sound.good(); this.was = near; this.show = damp(this.show, this.tg.state.s ? 1 : 0, 8, dt);
    S.note(near ? (this.m < .14 ? 'Lined up. Add mass and the ring opens out.' : 'An Einstein ring. One galaxy, seen all the way round.') : d < .16 && this.used ? 'Nearly there.' : this.used ? '' : 'Drag to move the hidden mass.');
  },
  draw(S) {
    if (S.step === 1) { R.camera({ target: [0, 0, 0], yaw: 0, pitch: 0, fov: 40, dist: 1 }, S.frame); R.screen('eclipse', { uP: this.sun, uK: 1.75 / 959.6 * this.k, uS: this.scale(S), uR: .235, uShow: this.mk, uH: innerHeight, uC: V.mix([1, 1, 1], S.hue, .85).map(v => v * 1.9) }, 1); return; }
    R.camera({ target: [0, 0, 0], yaw: 0, pitch: 0, fov: 40, dist: 1 }, S.frame); R.screen('lens', { uP: this.p, uM: this.m, uShow: this.show, uS: this.scale(S) }, 1);
  },
};
