// Opening: a ship accelerating through stars and rings of light. Every ray is bent and recoloured by the exact formulas.
'use strict';
const SKY = `
// Blackbody colour (linear light, brightest channel about 1)
vec3 bb(float T){ T=clamp(T,700.,40000.)/100.; vec3 c; c.r=T<=66.?1.:1.292936*pow(T-60.,-.1332047); c.g=T<=66.?.39008157*log(T)-.63184144:1.1298908*pow(T-60.,-.0755148); c.b=T>=66.?1.:T<=19.?0.:.5432067*log(T-10.)-1.196254; return pow(clamp(c,0.,1.),vec3(2.2)); }
// Direction n seen from a ship moving along F at speed b -> direction in the still world; D is the colour shift
vec3 unbend(vec3 n,vec3 F,float b,out float D){ float c=dot(n,F), g=1./sqrt(1.-b*b); D=1./(g*(1.-b*c)); float c0=(c-b)/(1.-b*c); vec3 s=n-F*c; float l=length(s); return F*c0+(l>1e-6?s/l:vec3(0))*sqrt(max(0.,1.-c0*c0)); }
float vh(vec3 p){ p=fract(p*.1031); p+=dot(p,p.zyx+31.32); return fract((p.x+p.y)*p.z); }
float vn(vec3 p){ vec3 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(mix(vh(i),vh(i+vec3(1,0,0)),f.x),mix(vh(i+vec3(0,1,0)),vh(i+vec3(1,1,0)),f.x),f.y),mix(mix(vh(i+vec3(0,0,1)),vh(i+vec3(1,0,1)),f.x),mix(vh(i+vec3(0,1,1)),vh(i+vec3(1,1,1)),f.x),f.y),f.z); }
float fbm(vec3 p){ float a=.5,s=0.; for(int i=0;i<5;i++){ s+=a*vn(p); p=p*2.03+vec3(7.1,3.7,1.9); a*=.5; } return s; }
// Milky Way: returns brightness and temperature
vec2 galaxy(vec3 d,vec3 N){ float z=dot(d,N); float w=fbm(d*2.6+4.)*.5; float band=exp(-pow((z+(w-.25)*.16)*4.6,2.)); float dust=smoothstep(.34,.66,fbm(d*5.5+vec3(1.7,9.2,3.1)))*exp(-pow(z*7.,2.)); float gl=band*(.35+1.1*fbm(d*7.+2.))*(1.-dust*.86); return vec2(gl,mix(4300.,7800.,fbm(d*3.+11.))-dust*1800.); }
`;
Scenes.hero = {
  needs: ['hero', 'stars'], fixed: true, phi: .1, z: 0, hold: false, look: [0, 0],
  gpu() {
    R.addProgram('hero', null, SKY + `
in vec2 vUv; out vec4 o; uniform vec4 uRay; uniform mat3 uCam; uniform vec2 uRes; uniform float uTime,uB,uZ,uExpo;
void main(){
  vec3 n=normalize(uCam*vec3((vUv*2.-1.-uRay.xy)*uRay.zw,-1.)); const vec3 F=vec3(0,0,-1); float D; vec3 d=unbend(n,F,uB,D);
  vec2 g=galaxy(d,normalize(vec3(.55,.62,.28))); float beam=pow(D,2.2)*uExpo;
  vec3 c=bb(g.y*D)*g.x*.105*beam;
  float neb=pow(fbm(d*3.1+vec3(20.,0,5.)),3.); c+=bb(2300.*D)*neb*.16*beam;
  // rings of light along the way
  float px=uRay.w*2./uRes.y, sp=16.; float dz=-d.z; float sg=dz>0.?1.:-1.; float f=fract(uZ/sp);
  if(abs(dz)>1e-4) for(int i=0;i<30;i++){ float k=sg>0.?(float(i)+1.-f):-(float(i)+f); float s=k*sp/dz; if(s<=0.) continue; vec2 q=d.xy*s+vec2(0.,.0); float r=length(q); float id=floor(uZ/sp)+k+f;
    float w=.055, fp=s*px/max(D,.2)*1.0; float R0=8.6; float a=exp(-pow((r-R0)/(w+fp),2.))*w/(w+fp); float halo=.010/(.05+pow(abs(r-R0),1.6));
    float fade=exp(-s*.0065); c+=bb(3300.*D)*(a*7.+halo*.55)*fade*beam*mix(.55,1.,step(.5,fract(id*.5+.25))); }
  // the beam you are chasing
  float ah=acos(clamp(n.z*-1.,-1.,1.)); c+=vec3(1.)*(exp(-ah*ah*5200.)*9.+exp(-ah*34.)*.28);
  o=vec4(min(c,vec3(30.)),1.); }`);
    R.addProgram('stars', SKY + `
layout(location=0) in vec4 aS; layout(location=1) in float aT; uniform vec4 uRay; uniform mat3 uCam; uniform vec2 uRes; uniform float uB,uZ,uExpo,uPx; out vec3 vC;
void main(){ vec3 p=aS.xyz; p.z=-mod(p.z-uZ,400.)+100.; float r=length(p); vec3 d=p/r; const vec3 F=vec3(0,0,-1);
  float c0=dot(d,F), g=1./sqrt(1.-uB*uB), D=g*(1.+uB*c0), c=(c0+uB)/(1.+uB*c0); vec3 s=d-F*c0; float l=length(s); vec3 n=F*c+(l>1e-6?s/l:vec3(0))*sqrt(max(0.,1.-c*c));
  vec3 v=n*uCam; if(v.z>-.02){ gl_Position=vec4(2,2,2,1); gl_PointSize=1.; return; } vec2 q=v.xy/-v.z/uRay.zw+uRay.xy;
  float near=smoothstep(3.,14.,r)*smoothstep(300.,190.,r); float I=aS.w*pow(D,2.4)*uExpo*near*260./(r*r*.12+60.);
  float sz=clamp(1.15*uPx*(1.+sqrt(I)*.7),1.4,11.*uPx); vC=bb(aT*D)*I*min(3.,6./sz); gl_PointSize=sz; gl_Position=vec4(q,0.,1.); }`,
      `in vec3 vC; out vec4 o; void main(){ vec2 q=gl_PointCoord*2.-1.; float r=dot(q,q); if(r>1.) discard; o=vec4(min(vC*exp(-r*4.5)*3.,vec3(30.)),0.); }`);
    const gl = R.gl, n = 26000, a = new Float32Array(n * 5); for (let i = 0; i < n; i++) { const an = Math.random() * TAU, r = 4 + 150 * Math.sqrt(Math.random()); a.set([Math.cos(an) * r, Math.sin(an) * r, Math.random() * 400, .12 + Math.pow(Math.random(), 7) * 5, 2800 + Math.pow(Math.random(), 1.8) * 11000], i * 5); }
    this.vao = gl.createVertexArray(); this.n = n; gl.bindVertexArray(this.vao); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, a, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 20, 0); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 1, gl.FLOAT, false, 20, 16); gl.bindVertexArray(null);
  },
  init(S) {
    holdable(document.getElementById('chase'), v => { this.hold = v; this.used = this.used || v; if (v) Sound.noise(1.2, 200, 3000, .1); });
    this.title = document.getElementById('title'); if (document.fonts) document.fonts.addEventListener('loadingdone', () => { this.w0 = this.k = 0; }); this.out = document.getElementById('heroSpeed'); this.hint = document.getElementById('heroHint');
    addEventListener('pointermove', e => { this.aim = [(e.clientX / innerWidth - .5), (e.clientY / innerHeight - .5)]; }, { passive: true });
  },
  down(q, S, e) { if (e.pointerType !== 'mouse') return false; this.hold = true; this.used = true; }, up() { this.hold = false; },
  update(dt, S) {
    const intro = smooth(0, 3.2, S.t) * .22, goal = this.hold ? 3.05 : this.used ? .22 : intro;
    this.phi = this.hold ? Math.min(goal, this.phi + dt * (.75 + this.phi * .25)) : damp(this.phi, goal, .8, dt);
    const b = Math.tanh(this.phi), g = Math.cosh(this.phi); this.b = b; this.z += dt * Math.min(26, 9 * Math.sinh(this.phi) + 3);
    const a = this.aim || [0, 0]; this.look[0] = damp(this.look[0], a[0] * .22, 2, dt); this.look[1] = damp(this.look[1], a[1] * .16, 2, dt);
    const txt = Fmt.pct(b); if (txt !== this.txt) { this.txt = txt; this.out.textContent = txt; }
    if (this.used && b > .8) { if (this.cue) { this.cue = 0; this.hint.textContent = this.hint0; } this.hint.classList.add('on'); }
    else if (S.small && !this.used && !this.cue && S.t > 2) { this.cue = 1; this.hint0 = this.hint.textContent; this.hint.textContent = 'Hold the button, or scroll down to begin.'; this.hint.classList.add('on'); }
    if (!App.still.matches) { // the title is standing still, so for you it shrinks along the way you're going
      const k = Math.round(400 / g) / 400; if (k !== this.k) { this.k = k; const wd = clamp(125 * Math.pow(k, .8), 62, 125); this.title.style.fontVariationSettings = '"wdth" ' + wd.toFixed(1); if (!this.w0 || this.cw !== S.cw) { this.cw = S.cw; this.title.style.transform = 'none'; this.title.style.fontVariationSettings = '"wdth" 125'; this.w0 = Math.min(this.title.offsetWidth, this.title.closest('.herotext').clientWidth); this.title.style.fontVariationSettings = '"wdth" ' + wd.toFixed(1); } this.title.style.transform = 'scaleX(' + (this.w0 * k / Math.max(1, this.title.offsetWidth)).toFixed(4) + ')'; }
    }
  },
  draw(S) {
    R.camera({ target: [0, 0, 0], yaw: -this.look[0], pitch: this.look[1], fov: S.narrow ? 74 : 62, dist: 1 }, S.frame);
    const u = { uB: this.b, uZ: this.z, uExpo: Math.pow(Math.cosh(this.phi), -1.35), uPx: R.H / 900 };
    R.screen('hero', u, .8); const gl = R.gl; R.toMain(); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); gl.bindVertexArray(this.vao); R.use('stars', { uRay: R.view.ray, uCam: R.view.rot, uRes: [R.W, R.H] }, u); gl.drawArrays(gl.POINTS, 0, this.n); gl.bindVertexArray(null); gl.disable(gl.BLEND);
  },
};
