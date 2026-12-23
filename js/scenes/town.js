// A street at dusk, ray-traced. Each ray is un-bent from the driver's view into the town's, then its colour is shifted.
'use strict';
const SPECTRUM = `
// A surface colour treated as a smooth spectrum, so it can be slid along by the Doppler factor D. ir: how bright it is in infrared
float sp(vec3 c,float ir,float l){ if(l<455.) return c.b*exp((l-455.)/70.); if(l<540.) return mix(c.b,c.g,(l-455.)/85.); if(l<625.) return mix(c.g,c.r,(l-540.)/85.); return mix(c.r,ir,smoothstep(625.,820.,l))*pow(820./max(l,820.),2.9); }
vec3 slide(vec3 c,float ir,float D){ return vec3(sp(c,ir,625.*D),sp(c,ir,540.*D),sp(c,ir,455.*D)); }
`;
Scenes.town = {
  needs: ['town'], scrim: [.93, .22, .60], b: 0, to: 0, z: 0, yaw: 0, pitch: 0, C: 50 / 3.6,
  gpu() {
    R.addProgram('town', null, SKY + SPECTRUM + `
in vec2 vUv; out vec4 o; uniform vec4 uRay; uniform mat3 uCam; uniform vec2 uRes; uniform float uTime,uB,uZ,uExpo; uniform vec3 uOn;
float h1(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
const vec2 CELL=vec2(17.,19.);
float moonOn=1.; vec3 skyc(vec3 d,out float ir){ float u=max(d.y,0.); vec3 c=mix(vec3(1.25,.46,.16),vec3(.30,.20,.36),smoothstep(0.,.20,u)); c=mix(c,vec3(.035,.06,.17),smoothstep(.12,.62,u)); float cl=fbm(vec3(d.xz/(u+.16)*1.1,3.)); cl=smoothstep(.45,.8,cl)*smoothstep(.02,.16,u); c=mix(c,vec3(1.3,.42,.26)*mix(1.,.25,smoothstep(.1,.5,u)),cl*.55);
  c*=mix(.55,1.,smoothstep(-.6,1.,-d.z)); vec3 m=normalize(uRes.x<uRes.y*1.1?vec3(.05,.125,-.99):vec3(.12,.27,-.95)); float a=acos(clamp(dot(d,m),-1.,1.)); c+=moonOn*vec3(1.,.95,.85)*(smoothstep(.034,.031,a)*2.2+.06*exp(-a*9.)); ir=max(c.r,c.g)*1.5; return c; }
// building in a cell: footprint half-size and height
bool plot(vec2 id,out vec3 b,out float h){ if(id.x==0.) return false; h=h1(id*1.7+3.1); b=vec3(CELL.x*.5-.0,0.,CELL.y*.5-mix(.6,1.6,h1(id+9.))); float far=abs(id.x)-1.; b.y=(6.+16.*h*h+far*5.*h1(id+4.)+far*3.)*.5; if(mod(id.y,5.)==0.) return false; return true; }
void main(){
  vec3 n=normalize(uCam*vec3((vUv*2.-1.-uRay.xy)*uRay.zw,-1.)); const vec3 F=vec3(0,0,-1); float D; vec3 d=unbend(n,F,uB,D); if(uOn.x<.5){ d=n; float g=1./sqrt(1.-uB*uB); D=g*(1.+uB*dot(n,F)); }
  vec3 ro=vec3(1.9,1.55,-uZ); vec3 c=vec3(0); float ir=0., tH=1e9; vec3 em=vec3(0); float eir=0.; float px=uRay.w*2./uRes.y/max(D,.3);
  vec3 dd=d; dd+=vec3(equal(dd,vec3(0)))*1e-6; vec3 inv=1./dd;
  // walk the street grid
  vec2 g0=(ro.xz+CELL*.5)/CELL, id=floor(g0); vec2 st=sign(dd.xz); vec2 tM=((id+step(0.,st))*CELL-CELL*.5-ro.xz)*inv.xz, tD=abs(CELL*inv.xz); vec3 N=vec3(0); vec2 hid=vec2(0); vec3 hb=vec3(1); float hh=0.; bool hit=false;
  float tG=d.y<0.?-ro.y/d.y:1e9;
  for(int i=0;i<46;i++){ vec3 b; float h; if(plot(id,b,h)){ vec3 ce=vec3(id.x*CELL.x,b.y,id.y*CELL.y); ce.x-=sign(id.x)*0.; vec3 a=(ce-b-ro)*inv,e=(ce+b-ro)*inv; vec3 lo=min(a,e),hi=max(a,e); float t0=max(lo.x,max(lo.y,lo.z)),t1=min(hi.x,min(hi.y,hi.z)); if(t0<t1&&t0>0.){ if(t0<tG){ hit=true; tH=t0; N=-sign(dd)*step(lo.yzx,lo.xyz)*step(lo.zxy,lo.xyz); hid=id; hb=b; hh=h; } break; } }
    float tn=min(tM.x,tM.y); if(tn>tG||tn>520.) break; if(tM.x<tM.y){ id.x+=st.x; tM.x+=tD.x; } else { id.y+=st.y; tM.y+=tD.y; } if(abs(id.x)>9.) break; }
  float sir; vec3 sky=skyc(d,sir); moonOn=0.;
  if(hit){ vec3 p=ro+d*tH; vec2 w; float fw=px*tH; if(abs(N.x)>.5) w=vec2(p.z-hid.y*CELL.y,p.y); else if(abs(N.z)>.5) w=vec2(p.x-hid.x*CELL.x,p.y); else w=vec2(0,-9.);
    vec3 wall=mix(vec3(.30,.13,.10),vec3(.34,.31,.29),step(.38,h1(hid+21.))); wall=mix(wall,vec3(.10,.17,.24),step(.78,h1(hid+5.))); wall=mix(wall,vec3(.36,.28,.13),step(.86,h1(hid+15.)));
    float amb=.55+.45*N.y; vec3 li=vec3(.30,.33,.50)*amb*.75+vec3(1.25,.52,.24)*max(-N.z,0.)*.0+vec3(1.1,.45,.2)*max(dot(N,normalize(vec3(.25,.1,-1.))),0.)*.7+vec3(1.2,.75,.4)*exp(-p.y*.28)*.30; c=wall*li; ir=max(wall.r,wall.g)*(li.r)*1.1;
    if(w.y>-1.){ float fl=3.05; vec2 q=vec2(w.x/1.75+.5,(w.y-3.6)/fl); vec2 ci=floor(q),f=fract(q)-.5; float A=smoothstep(.012+fw*.7,-.012-fw*.7,max(abs(f.x)-.27,abs(f.y-.02)-.30)*1.75); float far=smoothstep(.28,.9,fw); A=mix(A,.42,far);
      float on=step(.52,h1(ci+hid*13.7+N.xz*5.)); on=mix(on,.48,far); float warm=h1(ci*3.1+hid); vec3 wc=mix(vec3(1.5,.82,.36),vec3(1.1,1.05,.95),step(.8,warm)); float top=step(w.y,hb.y*2.-1.)*step(3.6,w.y)*step(abs(w.x),(abs(N.x)>.5?hb.z:hb.x)-.5);
      vec3 rf=reflect(d,N); float xx; vec3 dark=skyc(rf,xx)*.22+.01; vec3 win=mix(dark,wc*(.55+.7*h1(ci+7.)),on); c=mix(c,win,A*top); ir=mix(ir,mix(.05,1.5*on,on),A*top);
      // shop fronts
      float sh=step(w.y,3.0)*step(.35,w.y); float sf=abs(fract(w.x/4.6+.5)-.5); float S1=sh*smoothstep(.46,.44,sf); vec3 sc=mix(vec3(1.6,.95,.45),vec3(.6,1.2,1.4),step(.7,h1(hid+floor(w.x/4.6+.5)))); float hs=h1(hid+floor(w.x/4.6+.5)*1.3+N.xz*3.), um=(fract(w.x/4.6+.5)-.5)*4.6; float dr=hs>.5?1.:-1.; float uu=um*dr; // each shop: a door on one side, a window with things in it, a sill
      float lum=.35+.75*smoothstep(.4,3.,w.y); float item=.7+1.15*h1(vec2(floor(uu*2.1),hs*97.)); float wid=abs(fract(uu*2.1)-.5); float th=smoothstep(.05+fw,.0,w.y-item)*smoothstep(.40+fw,.40-fw,wid)*step(uu,.95)*smoothstep(1.3,.2,fw); lum*=1.-.72*th; float bar=smoothstep(.045+fw*.6,.045-fw*.4,min(min(abs(uu-1.02),abs(uu+.62)),abs(w.y-2.45)))*smoothstep(1.2,.2,fw); lum*=1.-.85*bar; lum*=1.-.75*smoothstep(.75,.70,w.y)*step(uu,1.); c=mix(c,sc*lum*.95,S1); ir=mix(ir,1.05*lum,S1);
      // awning stripe and hanging sign
      if(w.y>3.&&w.y<3.45){ vec3 aw=h1(hid+2.)>.5?vec3(.75,.05,.04):vec3(.03,.33,.16); aw=h1(hid+8.)>.66?vec3(.04,.13,.62):aw; c=aw*(.8+.4*step(.5,fract(w.x*1.1)))*1.1; ir=.5; }
      float s0=h1(hid+31.); if(s0>.42&&abs(N.x)>.5){ vec2 q2=vec2(w.x-(h1(hid+1.)-.5)*9.,w.y-7.2); float bx=max(abs(q2.x)-.62,abs(q2.y)-2.3); vec3 nc=s0>.86?vec3(.05,.35,2.6):s0>.7?vec3(.05,2.,.55):s0>.56?vec3(2.4,.16,.06):vec3(2.2,1.3,.05); float ed=smoothstep(.10+fw,.0,abs(bx+.12)); float gl=step(bx,0.)*(step(.5,fract(q2.y*.86+.2))*step(abs(q2.x),.34)*.9+.10)+ed; if(bx<.1){ c=mix(c,nc*gl*1.25+nc*.04,1.); ir=.35*gl; } else c+=nc*.10*exp(-bx*1.4); } }
    float fg=1.-exp(-tH*.0042); c=mix(c,sky*.0+skyc(normalize(vec3(d.x,.03,d.z)),sir)*.9,fg); ir=mix(ir,sir,fg);
  } else if(d.y<0.){ tH=tG; vec3 p=ro+d*tG; float fw=px*tG/max(-d.y,.02); float ax=abs(p.x); float cz=mod(p.z+CELL.y*.5,CELL.y*5.); bool cross=cz<CELL.y; float road=cross?1.:smoothstep(5.65+fw*.5,5.6-fw*.5,ax);
    float gr=vn(p*vec3(2.,1.,2.))*.5+.5*vn(p*9.); vec3 as=vec3(.055,.058,.07)*(.7+.6*gr); vec3 pv=vec3(.22,.19,.18)*(.8+.3*gr)*(1.-.35*smoothstep(.06+fw,.0,abs(fract(p.z/1.6)-.5)-.44)); vec3 b=mix(pv,as,road);
    float dash=smoothstep(.09+fw,.09-fw*.2,abs(p.x))*smoothstep(.02,.0,abs(fract(p.z/6.)-.5)-.24)*(cross?0.:1.); dash+=(cross?0.:1.)*smoothstep(.07+fw,.07,abs(ax-5.2)); float zb=cz-CELL.y; if(!cross&&(zb<3.4&&zb>.9)&&ax<5.) dash=max(dash,step(.5,fract(p.x*.72))*smoothstep(.8,.3,fw)); b=mix(b,vec3(.85),clamp(dash*min(1.,.12/fw+.2),0.,1.));
    vec3 li=vec3(.20,.22,.36); vec3 lp=vec3(0); for(int k=-1;k<=3;k++) for(int s=-1;s<=1;s+=2){ float z=(floor(p.z/9.5)+float(k)-1.)*9.5+4.75; vec3 q=vec3(float(s)*6.1,4.6,z)-p; float dd2=dot(q,q); lp+=vec3(1.5,.86,.42)*q.y*9./(dd2*sqrt(dd2)); } li+=lp; c=b*li; ir=max(b.r,.1)*(li.r)*1.1;
    float fr=pow(1.-max(-d.y,0.),5.); float wet=smoothstep(.42,.75,vn(p*.35+7.))*road; float xi; vec3 r=vec3(d.x,-d.y,d.z); vec3 rs=skyc(normalize(r+vec3(0,.05,0)),xi); c+=rs*fr*(.25+.55*wet); ir+=xi*fr*.4; float fg=1.-exp(-tG*.0042); c=mix(c,skyc(normalize(vec3(d.x,.03,d.z)),sir)*.9,fg); ir=mix(ir,sir,fg);
  } else { c=sky; ir=sir; }
  // street lamps
  for(int k=0;k<26;k++){ float z=(floor((ro.z+30.)/9.5)-float(k))*9.5+4.75; for(int s=-1;s<=1;s+=2){ vec3 L=vec3(float(s)*6.1,4.6,z)-ro; float t=dot(L,d); if(t<0.||t>tH) continue; float r=length(L-d*t); float w=.13+px*t*.8; float a=exp(-r*r/(w*w))*.0169/(w*w); em+=vec3(2.2,1.35,.7)*(a*4.+.012/(.03+r*r)); // post
      vec2 a2=vec2(float(s)*6.1,z)-ro.xz; float tl=dot(a2,d.xz)/dot(d.xz,d.xz); if(tl>0.&&tl<tH){ float pr=length(a2-d.xz*tl); float y=ro.y+d.y*tl; if(y>0.&&y<4.6){ float m=smoothstep(.055+px*tl,.055,pr); c*=1.-m*.9; ir*=1.-m*.9; } } } }
  c+=em; ir+=max(em.r,em.g)*1.8;
  vec3 col=uOn.y>.5?slide(c,ir,D):c; if(uOn.y>.5&&uOn.z<.5){ const vec3 Y=vec3(.2126,.7152,.0722); col*=min(dot(c,Y)/max(dot(col,Y),1e-5),400.); } /* colour alone: keep the brightness */ if(uOn.z>.5) col*=pow(D,2.6)*uExpo; o=vec4(min(col,vec3(30.)),1.); }`);
  },
  init(S) {
    this.sp = S.speed('Your speed', 0, (v, u) => { this.to = v; if (u) this.auto = 0; }, .99); this.tg = S.toggles([['x', 'Crowding', true], ['y', 'Colour shift', true], ['z', 'Searchlight', true]]);
    this.n = S.nums('your speed', 'of this town’s light speed'); this.auto = 1;
  },
  step(i, S) { S.only([[this.sp, [0, 1]], [this.tg, [1]]]); if (this.auto) { this.t0 = S.t; } },
  update(dt, S) {
    if (this.auto && S.step === 0) { const v = .85 * smooth(1.2, 8, S.t - (this.t0 || 0)); this.sp.set(v, true); this.to = v; }
    this.b = damp(this.b, this.to, 4, dt); const g = Phys.gamma(this.b); this.z += dt * Math.min(this.C * this.b * g, 62); this.n.set(0, Math.round(this.b * 50) + (this.b > .985 ? '' : '') + ' km/h'); this.n.set(1, this.b < .005 ? '0%' : Fmt.pct(this.b));
    const wash = S.step === 1 && this.tg.state.z !== this.tg.state.y ? smooth(.2, .6, this.b) : 0; this.scrim = [mix(.93, .985, wash), .22, mix(.60, .70, wash)];
    this.ex = damp(this.ex || 1, this.tg.state.z ? Math.pow(g * (1 + this.b), -1.95) * Math.max(1, g * (1 + this.b) * .66) ** 2.05 : 1, 6, dt);
  },
  draw(S) {
    R.camera({ target: [0, 0, 0], yaw: S.orbit[0] * 2.6, pitch: -S.orbit[1] * 1.2 - .02, fov: S.narrow ? 82 : 66, dist: 1 }, { ...S.frame, cy: S.frame.cy + .08 }); const t = this.tg.state;
    R.screen('town', { uB: this.b, uZ: this.z % (19 * 60), uExpo: this.ex, uOn: [+t.x, +t.y, +t.z] }, 1, true);
  },
};
