// Renderer: lit instanced shapes, a mirror floor, soft shadows, fat lines, glows, bloom.
// Scenes push shapes into per-frame lists; nothing here knows about relativity.
'use strict';
const R = (() => {
  let gl, cv, P = {}, T = {}, W = 2, H = 2, geo = {}, U = {}, time = 0;
  const { use, bind, tri } = GLX;
  const HEAD = `#version 300 es
precision highp float; precision highp int; precision highp sampler2DShadow;
`;
  const FS_VS = HEAD + `out vec2 vUv; void main(){ vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2); vUv=p; gl_Position=vec4(p*2.-1.,1.,1.); }`;

  // The "room": a field of coloured light. Background, reflections and fog all read it, so objects always belong to it.
  const ROOM = `
uniform vec3 uEye; uniform vec3 uGlow,uDeep,uPortCol; uniform vec4 uPort; uniform vec2 uHaze; uniform float uStars;
uniform vec2 uVeil; float veil(){ return uVeil.y>uVeil.x?1.-smoothstep(uVeil.x,uVeil.y,gl_FragCoord.x):0.; }
vec3 room(vec3 d){
  float up=d.y; float h=exp(-abs(up)*uHaze.y);
  float side=dot(normalize(d.xz+1e-5),normalize(uPort.xy+1e-5))*.5+.5;
  vec3 c=uDeep+uGlow*uHaze.x*h*mix(.25,1.,side*side);
  vec3 pd=normalize(vec3(uPort.x,uPort.z,uPort.y));
  float a=acos(clamp(dot(d,pd),-1.,1.));
  float r=uPort.w;
  if(r>0.){ c+=uPortCol*(smoothstep(r+.012,r-.012,a)*mix(.72,1.,smoothstep(-.4,.5,(d.y-pd.y)/r)) + .16*exp(-max(a-r,0.)*4.5)); }
  return c; }
float h13(vec3 p){ p=fract(p*.1031); p+=dot(p,p.zyx+31.32); return fract((p.x+p.y)*p.z); }
vec3 starField(vec3 d){ vec3 c=vec3(0); for(int k=0;k<2;k++){ float s=k==0?90.:190.; vec3 p=d*s, i=floor(p), f=fract(p)-.5; float h=h13(i+float(k)*37.); if(h>.985){ vec3 o=(vec3(h13(i+1.),h13(i+2.),h13(i+3.))-.5)*.5; float b=pow(h13(i+7.),6.)*6.+.25; c+=mix(vec3(1.,.72,.5),vec3(.65,.8,1.),h13(i+5.))*b*exp(-dot(f-o,f-o)*90.); } } return c; }
`;
  const LIGHT = `
uniform vec3 uKeyDir,uKeyCol,uAmb; uniform highp sampler2DShadow uShadow; uniform mat4 uShM; uniform float uShOn;
uniform int uNL; uniform vec4 uL[10]; uniform vec4 uLC[10];
float shadow(vec3 p,vec3 n){ if(uShOn<.5) return 1.; vec4 s=uShM*vec4(p+n*.03,1.); vec3 q=s.xyz*.5+.5; if(any(lessThan(q,vec3(0.)))||any(greaterThan(q,vec3(1.)))) return 1.;
  float o=0.; vec2 e=vec2(1.7/1536.); q.z-=.0012;
  for(int i=0;i<9;i++){ vec2 k=vec2(float(i%3)-1.,float(i/3)-1.); o+=texture(uShadow,vec3(q.xy+k*e,q.z)); } return o/9.; }
vec3 irr(vec3 n){ // very soft version of the room
  vec3 pd=normalize(vec3(uPort.x,uPort.z,uPort.y));
  return uDeep*1.2+uGlow*uHaze.x*.55+uPortCol*uPort.w*uPort.w*1.6*max(0.,.35+.65*dot(n,pd))+uAmb*(.65+.35*n.y); }
`;

  const MESH_VS = HEAD + `
layout(location=0) in vec3 aP; layout(location=1) in vec3 aN; layout(location=2) in vec3 aS;
layout(location=3) in vec4 m0; layout(location=4) in vec4 m1; layout(location=5) in vec4 m2;
layout(location=6) in vec4 aSize; layout(location=7) in vec4 aCol; layout(location=8) in vec4 aMat;
uniform mat4 uVP; uniform int uKind; uniform float uMirror;
out vec3 vP,vN,vO; flat out vec4 vCol,vMat; flat out vec4 vSz;
void main(){
  vec3 p,n=aN; float r=aSize.w;
  if(uKind==1){ p=aS*(aSize.xyz-r)+aN*r; }                                   // rounded box
  else if(uKind==2){ float R=mix(aSize.x,aSize.z,aS.y*.5+.5); vec2 d=aS.xz; float sl=(aSize.x-aSize.z)/(2.*aSize.y);
    p=vec3(d.x*(R-r)+aN.x*r, aS.y*(aSize.y-r)+aN.y*r, d.y*(R-r)+aN.z*r); n=normalize(aN+vec3(0,sl*length(aN.xz),0)); } // cylinder or cone
  else if(uKind==3){ p=aS*aSize.x+aN*r; }                                    // torus
  else { p=aP*aSize.xyz; n=normalize(aN/max(aSize.xyz,1e-5)); }
  mat3 M=mat3(vec3(m0.x,m1.x,m2.x),vec3(m0.y,m1.y,m2.y),vec3(m0.z,m1.z,m2.z)); vec3 t=vec3(m0.w,m1.w,m2.w);
  vec3 w=M*p+t; vO=p;
  mat3 C=mat3(cross(M[1],M[2]),cross(M[2],M[0]),cross(M[0],M[1]));           // stays right under squashing
  vN=normalize(C*n); vP=w; vCol=aCol; vMat=aMat; vSz=aSize;
  vec3 q=w; q.y*=uMirror; gl_Position=uVP*vec4(q,1.);
}`;
  const MESH_FS = HEAD + ROOM + LIGHT + `
in vec3 vP,vN,vO; flat in vec4 vCol,vMat,vSz; out vec4 o; uniform float uMirror,uFog,uGlass; uniform vec3 uFloorCol;
vec3 env(vec3 r,float ro){ vec3 c=mix(room(r),irr(r),ro*.8);
  float s=smoothstep(.82-ro*.4,.90+ro*.1,r.y)*(1.-smoothstep(.12,.2+ro,abs(r.x*.9+r.z*.35)));  // long ceiling softbox
  float s2=smoothstep(.93-ro*.4,.97,dot(r,uKeyDir));
  c+=uKeyCol*(s*1.5+s2*2.2)*(1.-ro*.7);
  if(r.y<0.) c=mix(c,uFloorCol*(irr(vec3(0,1,0))+uKeyCol*.3),smoothstep(0.,.35,-r.y)*.8);
  return c; }
void main(){
  if(uMirror<0.&&vP.y<-.002) discard;
  vec3 N=normalize(vN), Vv=normalize(uEye-vP); if(!gl_FrontFacing) N=-N;
  float ro=vMat.x, me=vMat.y, al=vMat.z; vec3 base=vCol.rgb;
  float nv=clamp(dot(N,Vv),0.,1.); vec3 f0=mix(vec3(.045),base,me); vec3 F=f0+(max(vec3(1.-ro),f0)-f0)*pow(1.-nv,5.);
  float sh=shadow(vP,N); float nk=max(dot(N,uKeyDir),0.);
  float ao=mix(.55,1.,smoothstep(-.1,.7,vP.y+max(N.y,0.)));
  vec3 dif=irr(N)*ao+uKeyCol*nk*sh; vec3 spe=vec3(0);
  float a=max(ro*ro,.004), a2=a*a;
  for(int i=0;i<uNL;i++){ vec3 l=uL[i].xyz-vP; float d2=dot(l,l); vec3 L=l*inversesqrt(d2+1e-6); float w=max((dot(N,L)+.25)/1.25,0.); vec3 e=uLC[i].rgb/(d2+uL[i].w); dif+=e*w;
    vec3 hh=normalize(L+Vv); float nh=max(dot(N,hh),0.); float dn=nh*nh*(a2-1.)+1.; spe+=e*min(a2/(dn*dn+1e-5),40.)*.25*max(dot(N,L),0.); }
  { vec3 hh=normalize(uKeyDir+Vv); float nh=max(dot(N,hh),0.); float dn=nh*nh*(a2-1.)+1.; spe+=uKeyCol*min(a2/(dn*dn+1e-5),12.)*.12*nk*sh; }
  vec3 rf=env(reflect(-Vv,N),ro);
  vec3 c=base*(1.-me)*dif+rf*F*mix(1.,.55,ro)*mix(ao,1.,.4)+spe*mix(vec3(.25),base,me);
  c+=base*vCol.a;
  float d=length(uEye-vP); float fg=1.-exp(-pow(d*uFog,2.)); fg=max(fg,veil()); c=mix(c,room(vec3(-Vv.x,abs(Vv.y),-Vv.z)),fg);
  c=min(c,vec3(40.));
  if(uGlass>.5){ float e=pow(1.-nv,2.2); float A=clamp(al+e*.55,0.,1.); o=vec4((base*dif*al+rf*(F+e*.35)+spe+base*vCol.a)*(1.-fg),A*(1.-fg)); }
  else o=vec4(c,1.);
}`;
  const SHADOW_FS = HEAD + `void main(){}`;

  const FLOOR_VS = HEAD + `uniform mat4 uVP; uniform vec4 uFl; out vec3 vP; void main(){ vec2 p=vec2(gl_VertexID&1,(gl_VertexID>>1)&1)*2.-1.; vP=vec3(uFl.x+p.x*uFl.z,0.,uFl.y+p.y*uFl.z); gl_Position=uVP*vec4(vP,1.); }`;
  const FLOOR_FS = HEAD + ROOM + LIGHT + `
in vec3 vP; out vec4 o; uniform sampler2D uRefl; uniform vec2 uRes; uniform vec3 uFloorCol; uniform float uFog,uGloss,uFloorA; uniform vec4 uRule; uniform vec4 uMarkCol;
float ln(float x,float w){ float f=fwidth(x); float d=abs(fract(x-.5)-.5); return (1.-smoothstep(w*.5,w*.5+f*1.2,d))*min(1.,w/f+.15); }
void main(){
  vec3 d=normalize(vP-uEye); float dist=length(vP-uEye); vec3 n=vec3(0,1,0);
  vec3 dif=irr(n)+uKeyCol*max(uKeyDir.y,0.)*shadow(vP,n);
  for(int i=0;i<uNL;i++){ vec3 l=uL[i].xyz-vP; float d2=dot(l,l); dif+=uLC[i].rgb/(d2+uL[i].w)*max(l.y*inversesqrt(d2),0.); }
  vec3 b=uFloorCol;
  if(uMarkCol.a>0.){ float g=0.; float q=(vP.x-uRule.x)/uRule.y; // ruler ticks along x
    float z=abs(vP.z-uRule.z); g=ln(q,.03)*step(z,uRule.w); g=max(g,ln(q*5.,.05)*step(z,uRule.w*.45)); b=mix(b,uMarkCol.rgb,g*uMarkCol.a*exp(-dist*.02)); }
  vec2 uv=gl_FragCoord.xy/uRes; float lod=clamp(log2(1.+dist*.12)+uGloss*3.,0.,5.);
  vec2 e=exp2(lod)*2./uRes; vec3 rf=vec3(0); float wt=0.; for(int j=-1;j<=1;j++) for(int i=-1;i<=1;i++){ float w=float(2-abs(i))*float(2-abs(j)); rf+=min(textureLod(uRefl,uv+vec2(float(i),float(j)*1.5)*e,lod).rgb,vec3(6.))*w; wt+=w; } rf/=wt;
  float F=mix(.10,1.,pow(1.-max(-d.y,0.),4.))*mix(1.,.35,uGloss);
  vec3 c=b*dif*(1.-F)+rf*F;
  float fg=1.-exp(-pow(dist*uFog,2.)); c=mix(c,room(vec3(d.x,abs(d.y),d.z))*mix(.62,1.,smoothstep(.10,.0,-d.y)),fg);
  o=vec4(min(c,vec3(40.)),1.)*1.; }`;
  const BG_FS = HEAD + ROOM + `in vec2 vUv; out vec4 o; uniform vec4 uRay; uniform mat3 uCam; uniform float uMirror;
void main(){ vec3 d=normalize(uCam*vec3((vUv*2.-1.-uRay.xy)*uRay.zw,-1.)); d.y*=uMirror; vec3 c=room(d); if(uStars>0.) c+=starField(d)*uStars; o=vec4(c,1.); }`;

  // Fat lines: each instance is one segment of a polyline and also sees its neighbours, for mitred corners.
  const LINE_VS = HEAD + `
layout(location=0) in vec4 a0; layout(location=1) in vec4 a1; layout(location=2) in vec4 c1; layout(location=3) in vec4 a2; layout(location=4) in vec4 c2; layout(location=5) in vec4 a3;
uniform mat4 uVP; uniform vec2 uRes; uniform float uPxW,uMirror; out vec4 vC; out vec2 vE; out vec3 vW;
vec3 mir(vec3 p){ return vec3(p.x,p.y*uMirror,p.z); }
void main(){
  if(a1.w<=0.||a2.w<=0.){ gl_Position=vec4(2,2,2,1); return; }
  int k=gl_VertexID; float e=float(k&1), s=float((k>>1)&1)*2.-1.;
  vec4 A=uVP*vec4(mir(a1.xyz),1.),B=uVP*vec4(mir(a2.xyz),1.);
  float nr=.02; if(A.w<nr&&B.w<nr){ gl_Position=vec4(2,2,2,1); return; }
  if(A.w<nr) A=mix(A,B,(nr-A.w)/(B.w-A.w)); if(B.w<nr) B=mix(B,A,(nr-B.w)/(A.w-B.w));
  vec4 Z=a0.w>0.?uVP*vec4(mir(a0.xyz),1.):A, Q=a3.w>0.?uVP*vec4(mir(a3.xyz),1.):B;
  vec2 h=uRes*.5, pa=A.xy/A.w*h, pb=B.xy/B.w*h, pz=Z.w>nr?Z.xy/Z.w*h:pa, pq=Q.w>nr?Q.xy/Q.w*h:pb;
  vec2 d=pb-pa; float L=length(d); d=L>1e-4?d/L:vec2(1,0); vec2 n=vec2(-d.y,d.x);
  vec2 dn=e<.5?pa-pz:pq-pb; vec2 m=n; float ex=0.;
  bool open=e<.5?a0.w<=0.:a3.w<=0.;
  if(!open&&dot(dn,dn)>1e-4){ dn=normalize(dn); vec2 t=normalize(dn+d); m=vec2(-t.y,t.x); m/=max(dot(m,n),.5); }
  vec4 C=e<.5?A:B; float w=mix(a1.w,a2.w,e); float px=w*uPxW/C.w; float al=min(px/1.3,1.); px=max(px,1.3);
  float hw=px*.5+1.; vec2 off=m*s*hw+(open?d*(e*2.-1.)*0.:vec2(0));
  C.xy+=off/h*C.w; gl_Position=C; vE=vec2(s*hw,px*.5); vC=mix(c1,c2,e); vC.a*=al; vW=mix(a1.xyz,a2.xyz,e);
}`;
  const LINE_FS = HEAD + `in vec4 vC; in vec2 vE; in vec3 vW; out vec4 o; uniform float uAdd,uMirror,uFog; uniform vec3 uEye; uniform vec2 uVeil;
void main(){ if(uMirror<0.&&vW.y<0.) discard; float a=clamp(vE.y+.5-abs(vE.x)+.5,0.,1.)*vC.a; float d=length(vW-uEye); a*=exp(-pow(d*uFog,2.)); if(uVeil.y>uVeil.x) a*=smoothstep(uVeil.x,uVeil.y,gl_FragCoord.x); o=vec4(min(vC.rgb,vec3(60.))*a,a*(1.-uAdd)); }`;

  const GLOW_VS = HEAD + `
layout(location=0) in vec4 aP; layout(location=1) in vec4 aC; uniform mat4 uVP; uniform vec2 uRes; uniform float uPxW,uMirror; out vec2 q; out vec4 vC; flat out float vK; out float vY;
void main(){ vec2 c=vec2(gl_VertexID&1,(gl_VertexID>>1)&1)*2.-1.; vec4 p=uVP*vec4(aP.x,aP.y*uMirror,aP.z,1.); float px=max(abs(aP.w)*uPxW/max(p.w,.01),1.); p.xy+=c*px/uRes*2.*p.w; gl_Position=p; q=c; vC=aC; vK=aC.a; vY=aP.y; }`;
  const GLOW_FS = HEAD + `in vec2 q; in vec4 vC; flat in float vK; in float vY; out vec4 o; uniform float uMirror; uniform vec2 uVeil;
void main(){ if(uMirror<0.&&vY<0.) discard; float r=length(q); if(r>1.) discard; float a;
  if(vK<.5){ float k=1.-r; a=k*k*k*.35+exp(-r*r*60.)*3.; }          // light pulse: hot core and halo
  else if(vK<1.5){ float k=1.-r*r; a=k*k; }                          // soft blob
  else { a=exp(-pow((r-.86)*22.,2.)); }                              // ring
  if(uVeil.y>uVeil.x) a*=smoothstep(uVeil.x,uVeil.y,gl_FragCoord.x); o=vec4(vC.rgb*a,0.); }`;

  const PRE_FS = HEAD + `in vec2 vUv; out vec4 o; uniform sampler2D uT; uniform vec2 uPx; uniform float uFirst;
vec3 s(vec2 k){ vec3 c=min(texture(uT,vUv+k*uPx).rgb,vec3(30.)); return uFirst>.5?c/(1.+max(c.r,max(c.g,c.b))*.12):c; }
void main(){ vec3 a=s(vec2(0))*.125; a+=(s(vec2(-1,-1))+s(vec2(1,-1))+s(vec2(-1,1))+s(vec2(1,1)))*.125; a+=(s(vec2(-2,0))+s(vec2(2,0))+s(vec2(0,-2))+s(vec2(0,2)))*.0625; a+=(s(vec2(-2,-2))+s(vec2(2,-2))+s(vec2(-2,2))+s(vec2(2,2)))*.03125; o=vec4(a,1.); }`;
  const UPS_FS = HEAD + `in vec2 vUv; out vec4 o; uniform sampler2D uT,uB; uniform vec2 uPx; uniform float uK;
vec3 s(vec2 k){ return texture(uT,vUv+k*uPx).rgb; }
void main(){ vec3 a=s(vec2(0))*4.+(s(vec2(-1,0))+s(vec2(1,0))+s(vec2(0,-1))+s(vec2(0,1)))*2.+s(vec2(-1,-1))+s(vec2(1,-1))+s(vec2(-1,1))+s(vec2(1,1)); o=vec4(texture(uB,vUv).rgb+a/16.*uK,1.); }`;
  const POST_FS = HEAD + `in vec2 vUv; out vec4 o; uniform sampler2D uT,uB; uniform vec2 uRes; uniform float uBloom,uTime,uExp,uCut,uCutOn; uniform vec4 uScrim; uniform vec4 uFlash;
float h12(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
vec3 tone(vec3 x){ // filmic, gently desaturating highlights so white light reads as white
  x=max(x,0.);
  float l=max(x.r,max(x.g,x.b)); x=mix(x,vec3(l),smoothstep(2.,14.,l)*.75);
  return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.); }
void main(){ vec2 c=vUv-.5; vec3 h=vec3(texture(uT,vUv+c*.0006).r,texture(uT,vUv).g,texture(uT,vUv-c*.0006).b);
  h+=texture(uB,vUv).rgb*uBloom; h*=uExp;
  if(uScrim.x>0.){ float s=smoothstep(uScrim.y,uScrim.z,vUv.x); h*=mix(1.-uScrim.x,1.,s); }
  if(uScrim.w>0.) h*=mix(1.-uScrim.w,1.,smoothstep(0.,.42,vUv.y));
  h+=uFlash.rgb*uFlash.a;
  if(uCutOn>0.){ float d=(vUv.y-uCut)*uRes.y; h+=vec3(1.)*uCutOn*(exp(-d*d*.35)*2.2+.10*exp(-abs(d)*.012)); }
  h*=1.-dot(c,c)*.42; vec3 k=tone(h*.82); k=pow(k,vec3(1./2.2)); k+=(h12(gl_FragCoord.xy+fract(uTime)*91.7)-.5)*.014; o=vec4(k,1.); }`;
  const COPY_FS = HEAD + `in vec2 vUv; out vec4 o; uniform sampler2D uT; uniform vec2 uPx,uOff,uScl; void main(){ vec2 u=vUv; // sharp bicubic upscale
  vec2 s=1./uPx, p=u*s-.5, f=fract(p); p=floor(p); vec2 w0=f*(-.5+f*(1.-.5*f)), w1=1.+f*f*(-2.5+1.5*f), w2=f*(.5+f*(2.-1.5*f)), w3=f*f*(-.5+.5*f); vec2 w12=w1+w2, o12=w2/w12; vec2 t0=(p-.5)*uPx,t3=(p+2.5)*uPx,t12=(p+.5+o12)*uPx; vec3 r=vec3(0); float W=0.;
  #define S(U,K) { float k=K; r+=min(textureLod(uT,U,0.).rgb,vec3(20.))*k; W+=k; }
  S(vec2(t12.x,t0.y),w12.x*w0.y) S(vec2(t0.x,t12.y),w0.x*w12.y) S(t12,w12.x*w12.y) S(vec2(t3.x,t12.y),w3.x*w12.y) S(vec2(t12.x,t3.y),w12.x*w3.y)
  o=vec4(max(r/W,vec3(0)),1.); }`;

  const FXAA_FS = HEAD + `in vec2 vUv; out vec4 o; uniform sampler2D uT; uniform vec2 uPx;
float L(vec3 c){ c=c/(1.+c); return sqrt(dot(c,vec3(.299,.587,.114))); } vec3 t(vec2 u){ return min(textureLod(uT,u,0.).rgb,vec3(20.)); }
void main(){ vec3 m=t(vUv); float a=L(t(vUv+vec2(-1,-1)*uPx)),b=L(t(vUv+vec2(1,-1)*uPx)),c=L(t(vUv+vec2(-1,1)*uPx)),d=L(t(vUv+vec2(1,1)*uPx)),e=L(m); float lo=min(e,min(min(a,b),min(c,d))),hi=max(e,max(max(a,b),max(c,d)));
  if(hi-lo<max(.03,hi*.10)){ o=vec4(m,1.); return; } vec2 g=vec2(-((a+b)-(c+d)),(a+c)-(b+d)); float r=max((a+b+c+d)*.03,1./128.); g=clamp(g/(min(abs(g.x),abs(g.y))+r),-8.,8.)*uPx;
  vec3 A=.5*(t(vUv+g*(1./3.-.5))+t(vUv+g*(2./3.-.5))), B=A*.5+.25*(t(vUv+g*-.5)+t(vUv+g*.5)); float l=L(B); o=vec4(l<lo||l>hi?A:B,1.); }`;

  // ---- programs ------------------------------------------------------------
  const src = {
    mesh: [MESH_VS, MESH_FS], shadow: [MESH_VS, SHADOW_FS], floor: [FLOOR_VS, FLOOR_FS], bg: [FS_VS, BG_FS], line: [LINE_VS, LINE_FS],
    glow: [GLOW_VS, GLOW_FS], pre: [FS_VS, PRE_FS], ups: [FS_VS, UPS_FS], post: [FS_VS, POST_FS], copy: [FS_VS, COPY_FS], fxaa: [FS_VS, FXAA_FS],
  };
  function addProgram(name, vs, fs) { src[name] = [vs ? HEAD + vs : FS_VS, HEAD + fs]; if (gl) P[name] = GLX.program(name, ...src[name]); }
  function prog(n) { const p = P[n]; if (!p.u) GLX.finish(p); return p; }
  const progReady = n => P[n].u || GLX.ready(P[n]);

  // ---- geometry ------------------------------------------------------------
  function makeGeo(name, kind, pos, nor, aux, idx) {
    const vao = gl.createVertexArray(); gl.bindVertexArray(vao);
    [pos, nor, aux].forEach((d, i) => { gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(d), gl.STATIC_DRAW); gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 3, gl.FLOAT, false, 0, 0); });
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(idx), gl.STATIC_DRAW);
    const ib = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, ib);
    for (let i = 0; i < 6; i++) { gl.enableVertexAttribArray(3 + i); gl.vertexAttribPointer(3 + i, 4, gl.FLOAT, false, 96, i * 16); gl.vertexAttribDivisor(3 + i, 1); }
    gl.bindVertexArray(null);
    geo[name] = { vao, ib, n: idx.length, kind, solid: [], glass: [], cap: 0, a: null, one: [] };
  }
  function grid(nu, nv, f, closeU) { // f(u,v) -> [pos, nor, aux]
    const p = [], n = [], s = [], ix = [];
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const o = f(i / nu, j / nv); p.push(...o[0]); n.push(...o[1]); s.push(...(o[2] || [0, 0, 0])); }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i, b = a + 1, c = a + nu + 1, d = c + 1; ix.push(a, c, b, b, c, d); }
    return [p, n, s, ix];
  }
  function geometry() {
    // rounded box: a small sphere cut into eight corners
    { const p = [], n = [], s = [], ix = [], K = 4;
      for (const [ax, sg] of [[0, 1], [0, -1], [1, 1], [1, -1], [2, 1], [2, -1]]) {
        const b = p.length / 3, u = (ax + 1) % 3, v = (ax + 2) % 3, m = 2 * K + 2;
        for (let j = 0; j < m; j++) for (let i = 0; i < m; i++) {
          const f = i <= K ? i / K - 1 : (i - K - 1) / K, g = j <= K ? j / K - 1 : (j - K - 1) / K; // -1..0 , 0..1
          const c = [0, 0, 0]; c[ax] = sg; c[u] = Math.tan(f * Math.PI / 4); c[v] = Math.tan(g * Math.PI / 4);
          const q = V.norm(c), sn = [0, 0, 0]; sn[ax] = sg; sn[u] = i <= K ? -1 : 1; sn[v] = j <= K ? -1 : 1;
          p.push(...q); n.push(...q); s.push(...sn);
        }
        for (let j = 0; j < m - 1; j++) for (let i = 0; i < m - 1; i++) { const a = b + j * m + i, c = a + 1, d = a + m, e = d + 1; sg > 0 ? ix.push(a, c, d, c, e, d) : ix.push(a, d, c, c, d, e); }
      }
      makeGeo('box', 1, p, n, s, ix); }
    makeGeo('sphere', 0, ...grid(48, 28, (u, v) => { const a = u * TAU, b = v * Math.PI, q = [Math.sin(b) * Math.cos(a), Math.cos(b), -Math.sin(b) * Math.sin(a)]; return [q, q]; }));
    { // cylinder profile: centre of the bottom, bevel, wall, bevel, centre of the top
      const pr = [[0, -1, 0, -1]]; for (let i = 0; i <= 5; i++) { const a = i / 5 * Math.PI / 2; pr.push([1, -1, Math.sin(a), -Math.cos(a)]); }
      for (let i = 0; i <= 5; i++) { const a = i / 5 * Math.PI / 2; pr.push([1, 1, Math.cos(a), Math.sin(a)]); } pr.push([0, 1, 0, 1]);
      makeGeo('cyl', 2, ...grid(56, pr.length - 1, (u, v) => { const q = pr[Math.round((1 - v) * (pr.length - 1))], a = u * TAU, c = Math.cos(a), s = -Math.sin(a); const cen = q[0] === 0; return [[0, 0, 0], [c * q[2], q[3], s * q[2]], [cen ? 0 : c, q[1], cen ? 0 : s]]; })); }
    makeGeo('torus', 3, ...grid(96, 16, (u, v) => { const a = u * TAU, b = v * TAU, c = Math.cos(a), s = Math.sin(a), k = Math.cos(b); return [[0, 0, 0], [c * k, s * k, Math.sin(b)], [c, s, 0]]; }));
  }
  // A smooth shape turned around the x axis from a [x, radius] outline.
  function lathe(name, prof, nu = 48) {
    const nv = prof.length - 1;
    const nr = prof.map((q, i) => { const a = prof[Math.max(0, i - 1)], b = prof[Math.min(nv, i + 1)], dx = b[0] - a[0], dr = b[1] - a[1], l = Math.hypot(dx, dr) || 1; return [-dr / l, dx / l]; });
    makeGeo(name, 0, ...grid(nu, nv, (u, v) => { const i = Math.round(v * nv), a = u * TAU, q = prof[i], m = nr[i]; return [[q[0], q[1] * Math.cos(a), q[1] * Math.sin(a)], [m[0], m[1] * Math.cos(a), m[1] * Math.sin(a)]]; }));
  }

  // ---- frame lists ---------------------------------------------------------
  let mst = [M.id()], lines = [], lineN = 0, glows = [], lights = [], customs = [];
  const top = () => mst[mst.length - 1];
  const push = f => { mst.push(top()); if (f) { f(); pop(); } };
  const pop = () => { mst.pop(); };
  const xf = m => { mst[mst.length - 1] = M.mul(top(), m); };
  const translate = (x, y, z) => xf(M.translate(x, y, z)), scale = (x, y, z) => xf(M.scale(x, y ?? x, z ?? x)), rotate = (ax, a) => xf(M.rot(ax, a));
  const at = (p, f) => { push(); translate(...p); f(); pop(); };
  const world = p => M.point(top(), p).slice(0, 3);
  function shape(g, pos, size, r, col, o = {}) {
    const m = pos ? M.mul(top(), M.translate(...pos)) : top();
    const L = o.glass != null ? geo[g].glass : geo[g].solid;
    L.push(m[0], m[4], m[8], m[12], m[1], m[5], m[9], m[13], m[2], m[6], m[10], m[14], size[0], size[1], size[2], r, col[0], col[1], col[2], o.emit || 0, o.rough ?? .45, o.metal || 0, o.glass ?? 1, 0);
  }
  const box = (p, half, col, o = {}) => shape('box', p, half, Math.min(o.r ?? .03, half[0], half[1], half[2]), col, o);
  const sphere = (p, r, col, o) => shape('sphere', p, Array.isArray(r) ? r : [r, r, r], 0, col, o);
  const cyl = (p, r, hh, col, o = {}) => shape('cyl', p, [r, hh, o.top ?? r], Math.min(o.r ?? .02, r, hh, (o.top ?? r) || 1), col, o); // stands along y
  const torus = (p, r, t, col, o) => shape('torus', p, [r, r, r], t, col, o); // lies in the xy plane
  const mesh = (g, p, s, col, o) => shape(g, p, Array.isArray(s) ? s : [s, s, s], 0, col, o);
  function line(pts, w, col, o = {}) { // pts in local space; col may be a function of 0..1 giving [r,g,b,a]
    const n = pts.length; if (n < 2) return;
    const T4 = top(), put = (p, k, wd) => { const q = o.world ? p : M.point(T4, p), c = typeof col === 'function' ? col(k) : col; lines.push(q[0], q[1], q[2], wd, c[0], c[1], c[2], c[3] ?? 1); lineN++; };
    put(pts[0], 0, -1); for (let i = 0; i < n; i++) put(pts[i], i / (n - 1), typeof w === 'function' ? w(i / (n - 1)) : w); put(pts[n - 1], 1, -1);
  }
  const glow = (p, size, col, kind = 0) => { const q = world(p); glows.push(q[0], q[1], q[2], size, col[0], col[1], col[2], kind); };
  const light = (p, col, soft = .15) => { if (lights.length < 10) lights.push([...world(p), soft, ...col]); };
  const pulse = (p, size = 1, b = 1, col = [1, 1, 1]) => { glow(p, size, V.mul(col, 9 * b)); light(p, V.mul(col, 2.2 * b * size), .08); };
  const custom = (f, when) => { f.when = when; customs.push(f); };

  // ---- targets -------------------------------------------------------------
  function resize(w, h) {
    w = Math.max(16, Math.round(w)); h = Math.max(16, Math.round(h)); if (w === W && h === H) return;
    W = w; H = h; cv.width = w; cv.height = h;
    if (T.ms) { gl.deleteFramebuffer(T.ms.fb); gl.deleteRenderbuffer(T.ms.c); gl.deleteRenderbuffer(T.ms.d); }
    ['hdr', 'refl', 'low'].forEach(k => { GLX.dispose(T[k]); T[k] = null; }); (T.dn || []).forEach(GLX.dispose); (T.up || []).forEach(GLX.dispose);
    const fb = gl.createFramebuffer(), c = gl.createRenderbuffer(), d = gl.createRenderbuffer(), smp = Math.min(4, (gl.getInternalformatParameter(gl.RENDERBUFFER, gl.RGBA16F, gl.SAMPLES) || [])[0] || 0);
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
    gl.bindRenderbuffer(gl.RENDERBUFFER, c); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, smp, gl.RGBA16F, w, h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, c);
    gl.bindRenderbuffer(gl.RENDERBUFFER, d); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, smp, gl.DEPTH_COMPONENT24, w, h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, d);
    T.ms = { fb, c, d, w, h }; T.hdr = GLX.target(w, h, 'rgba16f');
    // half-size mirror image, with mips so it can blur with distance
    const rw = Math.max(8, w >> 1), rh = Math.max(8, h >> 1), t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texStorage2D(gl.TEXTURE_2D, 6, gl.RGBA16F, rw, rh); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    const rf = gl.createFramebuffer(), rd = gl.createRenderbuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, rf); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
    gl.bindRenderbuffer(gl.RENDERBUFFER, rd); gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT16, rw, rh); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, rd);
    T.refl = { fb: rf, t: [{ t, target: gl.TEXTURE_2D, w: rw, h: rh }], w: rw, h: rh };
    T.dn = []; T.up = []; let x = w, y = h; for (let i = 0; i < 6; i++) { x = Math.max(2, x >> 1); y = Math.max(2, y >> 1); T.dn.push(GLX.target(x, y, 'r11')); if (i < 5) T.up.push(GLX.target(x, y, 'r11')); }
    lowKey = '';
  }
  let lowKey = '';
  function shadowMap() {
    const n = 1536, t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, n, n);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE], [gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    const fb = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, t, 0); gl.drawBuffers([gl.NONE]);
    T.sh = { fb, w: n, h: n, t: { t, target: gl.TEXTURE_2D } };
  }

  // ---- frame ---------------------------------------------------------------
  let region = [0, 0, 2, 2];
  function begin(t) { time = t; gl.bindFramebuffer(gl.FRAMEBUFFER, T.ms.fb); gl.viewport(0, 0, W, H); gl.disable(gl.SCISSOR_TEST); gl.clearColor(0, 0, 0, 1); gl.depthMask(true); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); }
  function setRegion(y0, y1) { region = [0, Math.floor(y0 * H), W, Math.ceil((y1 - y0) * H)]; reset(); }
  function reset() { mst = [M.id()]; lines = []; lineN = 0; glows = []; lights = []; customs = []; for (const k in geo) { geo[k].solid.length = 0; geo[k].glass.length = 0; } }
  const toMain = () => { gl.bindFramebuffer(gl.FRAMEBUFFER, T.ms.fb); gl.viewport(0, 0, W, H); gl.enable(gl.SCISSOR_TEST); gl.scissor(...region); };

  let view = null, veilX = [0, 0];
  const veil = (a, b) => { veilX = [a * W, b * W]; };
  // cam: {target, yaw, pitch, fov, fit:[w,h], roll}; frame: focus rectangle in clip space {cx,cy,hx,hy}
  function camera(cam, frame) {
    const tanY = Math.tan((cam.fov || 32) * Math.PI / 360), asp = W / H;
    const dist = cam.dist || Math.max(cam.fit[1] / (frame.hy * tanY), cam.fit[0] / (frame.hx * tanY * asp)) / 2 * 1;
    const cy = Math.cos(cam.pitch), dir = [Math.sin(cam.yaw) * cy, Math.sin(cam.pitch), Math.cos(cam.yaw) * cy];
    const eye = V.add(cam.target, V.mul(dir, dist)), vm = M.look(eye, cam.target), near = cam.near || Math.max(.05, dist * .02), far = cam.far || dist * 12 + 60;
    const pm = M.persp(tanY, asp, near, far, frame.cx, frame.cy);
    view = { eye, vm, pm, vp: M.mul(pm, vm), tanY, asp, dist, cam, frame, near, far,
      rot: [vm[0], vm[4], vm[8], vm[1], vm[5], vm[9], vm[2], vm[6], vm[10]], ray: [frame.cx, frame.cy, tanY * asp, tanY] };
    return view;
  }
  const project = p => { const q = M.point(view.vp, p); return q[3] <= .01 ? null : [(q[0] / q[3] * .5 + .5), (.5 - q[1] / q[3] * .5), q[3]]; };
  function rayAt(nx, ny) { const x = (nx - view.ray[0]) * view.ray[2], y = (ny - view.ray[1]) * view.ray[3], r = view.rot; return V.norm([r[0] * x + r[3] * y - r[6], r[1] * x + r[4] * y - r[7], r[2] * x + r[5] * y - r[8]]); }

  function upload(g, L) {
    const k = L.length; if (g.cap < k) { g.cap = Math.max(k, 960) * 2; g.a = new Float32Array(g.cap); }
    g.a.set(L); gl.bindBuffer(gl.ARRAY_BUFFER, g.ib); gl.bufferData(gl.ARRAY_BUFFER, g.a.subarray(0, k), gl.DYNAMIC_DRAW);
  }
  function drawShapes(pr, glass, reuse) {
    for (const k in geo) { const g = geo[k], L = glass ? g.glass : g.solid; if (!L.length) continue; gl.bindVertexArray(g.vao); if (!reuse) upload(g, L); use(pr, { uKind: g.kind }); gl.drawElementsInstanced(gl.TRIANGLES, g.n, gl.UNSIGNED_SHORT, 0, L.length / 24); }
    gl.bindVertexArray(null);
  }
  let lineBuf, lineVao, glowBuf, glowVao, lineArr = new Float32Array(8192), glowArr = new Float32Array(1024);
  function dynBuffers() {
    lineBuf = gl.createBuffer(); lineVao = gl.createVertexArray(); gl.bindVertexArray(lineVao); gl.bindBuffer(gl.ARRAY_BUFFER, lineBuf);
    [[0, 0], [1, 32], [2, 48], [3, 64], [4, 80], [5, 96]].forEach(([l, o]) => { gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, 4, gl.FLOAT, false, 32, o); gl.vertexAttribDivisor(l, 1); });
    glowBuf = gl.createBuffer(); glowVao = gl.createVertexArray(); gl.bindVertexArray(glowVao); gl.bindBuffer(gl.ARRAY_BUFFER, glowBuf);
    [[0, 0], [1, 16]].forEach(([l, o]) => { gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, 4, gl.FLOAT, false, 32, o); gl.vertexAttribDivisor(l, 1); }); gl.bindVertexArray(null);
  }
  function uploadLines() {
    if (lines.length > lineArr.length) lineArr = new Float32Array(lines.length * 2); lineArr.set(lines); gl.bindBuffer(gl.ARRAY_BUFFER, lineBuf); gl.bufferData(gl.ARRAY_BUFFER, lineArr.subarray(0, lines.length), gl.DYNAMIC_DRAW);
    if (glows.length > glowArr.length) glowArr = new Float32Array(glows.length * 2); glowArr.set(glows); gl.bindBuffer(gl.ARRAY_BUFFER, glowBuf); gl.bufferData(gl.ARRAY_BUFFER, glowArr.subarray(0, glows.length), gl.DYNAMIC_DRAW);
  }
  function drawLinesGlows(res, pxW, mirror, add) {
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false);
    if (lineN > 3) { gl.bindVertexArray(lineVao); use(prog('line'), { uVP: view.vp, uRes: res, uPxW: pxW, uMirror: mirror, uAdd: add, uEye: view.eye, uFog: U.uFog * .6, uVeil: res[0] === W ? U.uVeil : [0, 0] }); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, lineN - 3); }
    if (glows.length) { gl.bindVertexArray(glowVao); use(prog('glow'), { uVP: view.vp, uRes: res, uPxW: pxW, uMirror: mirror, uVeil: res[0] === W ? U.uVeil : [0, 0] }); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, glows.length / 8); }
    gl.bindVertexArray(null); gl.disable(gl.BLEND); gl.depthMask(true);
  }

  // Draw everything the scene pushed. room: colours and lighting (see scenes).
  function render(room) {
    const nl = Math.min(10, lights.length), uL = new Float32Array(40), uLC = new Float32Array(40);
    lights.forEach((l, i) => { uL.set(l.slice(0, 4), i * 4); uLC.set(l.slice(4, 7), i * 4); });
    const key = V.norm(room.key || [.45, .8, .5]), rad = room.shR || Math.max(4, view.dist * view.tanY * 1.6), c = room.shC || view.cam.target;
    const lv = M.look(V.add(c, V.mul(key, rad * 3)), c, Math.abs(key[1]) > .95 ? [0, 0, 1] : [0, 1, 0]), shM = M.mul(M.ortho(-rad, rad, -rad, rad, rad * .5, rad * 6), lv);
    U = { uEye: view.eye, uGlow: room.glow, uDeep: room.deep, uPortCol: room.port || [0, 0, 0], uPort: room.portAt || [0, -1, .1, 0], uHaze: room.haze || [1, 3], uStars: room.stars || 0, uKeyDir: key, uKeyCol: room.keyCol || [1, 1, 1], uAmb: room.amb || [0, 0, 0],
      uShadow: T.sh.t, uShM: shM, uShOn: room.shadow === false ? 0 : 1, uNL: nl, uL, uLC, uFog: (room.fog ?? .02) * Math.min(1, 30 / view.dist), uFloorCol: room.floor || [.2, .2, .2], uGloss: room.gloss ?? .25, uVeil: veilX };
    const up = customs.filter(f => !f.when), under = customs.filter(f => f.when === 'first');
    gl.disable(gl.BLEND); gl.enable(gl.CULL_FACE); gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.depthFunc(gl.LEQUAL);
    let first = true;
    if (U.uShOn) {
      gl.disable(gl.SCISSOR_TEST); bind(T.sh); gl.clear(gl.DEPTH_BUFFER_BIT); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1.5, 3);
      drawShapes(use2('shadow', { uVP: shM, uMirror: 1 }), false, false); first = false; gl.disable(gl.POLYGON_OFFSET_FILL);
    }
    uploadLines();
    const floor = room.floor && view.eye[1] > 0;
    if (floor) { // mirror pass
      gl.disable(gl.SCISSOR_TEST); bind(T.refl); gl.clear(gl.DEPTH_BUFFER_BIT); bg(-1);
      gl.frontFace(gl.CW); drawShapes(use2('mesh', U, { uVP: view.vp, uMirror: -1, uGlass: 0, uVeil: [0, 0] }), false, !first); first = false; gl.frontFace(gl.CCW);
      drawLinesGlows([T.refl.w, T.refl.h], T.refl.h / 2 / view.tanY, -1, .6);
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, T.refl.t[0].t); gl.generateMipmap(gl.TEXTURE_2D);
    }
    toMain(); gl.enable(gl.DEPTH_TEST); gl.clear(gl.DEPTH_BUFFER_BIT);
    if (!room.noBg) bg(1);
    for (const f of under) { f(view, U); GLX.forget(); }
    gl.enable(gl.DEPTH_TEST); gl.enable(gl.CULL_FACE); toMain();
    drawShapes(use2('mesh', U, { uVP: view.vp, uMirror: 1, uGlass: 0 }), false, !first);
    if (floor) { gl.disable(gl.CULL_FACE); const mk = room.rule; use(prog('floor'), U, { uVP: view.vp, uRefl: T.refl.t[0], uRes: [W, H], uFl: [view.eye[0], view.eye[2], Math.min(view.far * .9, 4000), 0], uRule: mk ? mk.at : [0, 1, 0, 0], uMarkCol: mk ? mk.col : [0, 0, 0, 0] }); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); gl.enable(gl.CULL_FACE); }
    for (const f of up) { f(view, U); GLX.forget(); }
    gl.enable(gl.DEPTH_TEST); toMain();
    drawLinesGlows([W, H], H / 2 / view.tanY, 1, .55);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false);
    const g = use2('mesh', U, { uVP: view.vp, uMirror: 1, uGlass: 1 }); gl.cullFace(gl.FRONT); drawShapes(g, true, false); gl.cullFace(gl.BACK); drawShapes(g, true, true);
    gl.disable(gl.BLEND); gl.depthMask(true); gl.disable(gl.CULL_FACE); gl.disable(gl.DEPTH_TEST);
    for (const f of customs) if (f.when === 'late') { f(view, U); GLX.forget(); }
  }
  const use2 = (n, ...s) => { const p = prog(n); use(p, { uVeil: veilX }, ...s); return p; };
  function bg(mirror) { gl.disable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE); use(prog('bg'), U, { uRay: view.ray, uCam: view.rot, uMirror: mirror }); tri(); gl.enable(gl.DEPTH_TEST); gl.enable(gl.CULL_FACE); }

  // Full-screen shader scene, optionally marched at lower resolution and scaled up.
  function screen(name, u, scale = 1, aa = false) {
    gl.disable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE); gl.disable(gl.BLEND);
    const base = { uVeil: veilX, uRay: view ? view.ray : [0, 0, 1, 1], uCam: view ? view.rot : [1, 0, 0, 0, 1, 0, 0, 0, 1], uTime: time };
    if (scale >= .99 && !aa) { toMain(); use(prog(name), base, u, { uRes: [W, H] }); tri(); return; }
    const w = Math.round(W * scale), h = Math.round(H * scale), k = w + 'x' + h; if (lowKey !== k) { GLX.dispose(T.low); T.low = GLX.target(w, h, 'rgba16f'); lowKey = k; }
    bind(T.low); gl.enable(gl.SCISSOR_TEST); gl.scissor(0, Math.max(0, Math.floor(region[1] * scale) - 2), w, Math.ceil(region[3] * scale) + 4);
    use(prog(name), base, u, { uRes: [w, h] }); tri();
    toMain(); use(prog(aa && scale > .9 ? 'fxaa' : 'copy'), { uT: T.low.t[0], uPx: [1 / w, 1 / h] }); tri();
  }

  function end(post) {
    gl.disable(gl.SCISSOR_TEST); gl.disable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE); gl.disable(gl.BLEND);
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, T.ms.fb); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, T.hdr.fb); gl.blitFramebuffer(0, 0, W, H, 0, 0, W, H, gl.COLOR_BUFFER_BIT, gl.NEAREST);
    let s = T.hdr; for (let i = 0; i < 6; i++) { bind(T.dn[i]); use(prog('pre'), { uT: s.t[0], uPx: [1 / s.w, 1 / s.h], uFirst: i ? 0 : 1 }); tri(); s = T.dn[i]; }
    for (let i = 4; i >= 0; i--) { bind(T.up[i]); use(prog('ups'), { uT: s.t[0], uB: T.dn[i].t[0], uPx: [1 / s.w, 1 / s.h], uK: 1.05 }); tri(); s = T.up[i]; }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, W, H);
    use(prog('post'), { uT: T.hdr.t[0], uB: s.t[0], uRes: [W, H], uBloom: .035, uTime: time, uExp: 1, uCut: 0, uCutOn: 0, uScrim: [0, 0, 1, 0], uFlash: [0, 0, 0, 0] }, post || {}); tri();
  }

  function init(canvas) {
    cv = canvas; gl = GLX.init(canvas); if (!gl) return false; T = {}; W = H = 2;
    for (const n in src) P[n] = GLX.program(n, ...src[n]);
    geometry(); shadowMap(); dynBuffers(); return true;
  }
  return { init, veil, addProgram, prog, progReady, lathe, resize, begin, setRegion, render, screen, end, camera, project, rayAt, push, pop, translate, scale, rotate, xf, at, world, box, sphere, cyl, torus, mesh, line, glow, light, pulse, custom, reset, toMain, use: use2, HEAD, ROOM, get view() { return view; }, get W() { return W; }, get H() { return H; }, get gl() { return gl; }, names: () => Object.keys(src) };
})();
