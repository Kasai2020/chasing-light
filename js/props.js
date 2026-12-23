// The little models the scenes are built from. "Pale" things stand still; coloured things move; white is light.
'use strict';
const Props = (() => {
  const PALE = [.82, .82, .84], DARK = [.045, .045, .055], METAL = [.72, .73, .76], RUB = [.02, .02, .022];
  const pal = k => [PALE[0] * k, PALE[1] * k, PALE[2] * k];
  function person(p, col, h = 1.7, o = {}) { // a peg figure, feet at p
    R.at(p, () => { if (o.lean) R.rotate([0, 0, 1], o.lean); if (o.yaw) R.rotate([0, 1, 0], o.yaw);
      R.cyl([0, h * .40, 0], h * .165, h * .40, col, { top: h * .115, r: h * .09, rough: .5 });
      R.sphere([0, h * .90, 0], h * .125, col, { rough: .45 });
      if (o.wave != null) { R.push(); R.translate(h * .12, h * .68, 0); R.rotate([0, 0, 1], -1.9 - Math.sin(o.wave) * .35); R.cyl([0, h * .17, 0], h * .04, h * .17, col, { r: h * .04 }); R.pop(); } });
  }
  const wheel = (p, r, turn, w = .08) => R.at(p, () => { R.rotate([1, 0, 0], Math.PI / 2); R.rotate([0, 1, 0], turn); R.cyl([0, 0, 0], r, w, RUB, { r: .02, rough: .7 }); R.cyl([0, w * .35, 0], r * .72, w, METAL, { metal: 1, rough: .28, r: .02 }); for (let i = 0; i < 5; i++) { const a = i / 5 * TAU; R.cyl([Math.cos(a) * r * .42, w * 1.35, Math.sin(a) * r * .42], r * .09, .015, DARK, { r: .005 }); } });
  // Flat truck with a mast to launch from; length about 5, nose towards +x
  function truck(p, col, roll = 0) {
    R.at(p, () => {
      R.box([-.7, .62, 0], [1.95, .1, .78], col, { r: .05, rough: .35 });
      R.box([-.7, .47, 0], [1.85, .06, .5], DARK, { r: .03 });
      R.box([1.75, 1.0, 0], [.62, .62, .78], col, { r: .2, rough: .25 });
      R.box([2.02, 1.22, 0], [.37, .3, .70], [.03, .035, .045], { r: .14, rough: .08 });
      R.box([2.30, .55, 0], [.14, .12, .76], METAL, { metal: 1, rough: .25, r: .05 });
      for (const x of [-2.0, -1.15, 1.7]) for (const z of [-.68, .68]) wheel([x, .36, z], .36, -roll / .36);
    });
  }
  // Light clock: two mirrors on posts. ph: 0..1 bottom to top and back over one tick
  function lightClock(p, h, col, o = {}) {
    R.at(p, () => {
      R.cyl([0, .06, 0], .62, .06, col, { r: .03, rough: .3 });
      R.cyl([0, .145, 0], .46, .025, [.9, .92, .95], { metal: 1, rough: .06, r: .015 });
      R.cyl([0, h + .30, 0], .62, .06, col, { r: .03, rough: .3 });
      R.cyl([0, h + .215, 0], .46, .025, [.9, .92, .95], { metal: 1, rough: .06, r: .015 });
      for (const s of [-1, 1]) R.cyl([0, h / 2 + .18, s * .54], .028, h / 2 + .12, METAL, { metal: 1, rough: .25 });
      if (o.glass !== false) R.cyl([0, h / 2 + .18, 0], .5, h / 2, [1, 1, 1], { glass: .015, rough: .04, r: .01 });
    });
  }
  // Wall clock facing +z. hands: turns of each hand (0..1), biggest last
  function dial(p, r, hand, o = {}) {
    R.at(p, () => { if (o.yaw) R.rotate([0, 1, 0], o.yaw);
      R.push(); R.rotate([1, 0, 0], Math.PI / 2);
      R.cyl([0, 0, 0], r, r * .09, o.rim || DARK, { r: r * .04, rough: .25 }); R.cyl([0, r * .06, 0], r * .9, r * .06, [.95, .95, .95], { r: .005, rough: .5, emit: o.emit ?? .12 }); R.pop();
      const z = r * .125; for (let i = 0; i < 60; i += o.few ? 5 : 1) { const a = i / 60 * TAU, big = i % 5 === 0; R.push(); R.rotate([0, 0, 1], -a); R.box([0, r * (big ? .75 : .81), z], [r * (big ? .028 : .01), r * (big ? .09 : .03), r * .008], [.02, .02, .02], { r: .001 }); R.pop(); }
      hand.forEach(([t, len, w, c], i) => { R.push(); R.rotate([0, 0, 1], -t * TAU); R.box([0, r * len * .42, z + r * .03 * (i + 1)], [r * w, r * len * .58, r * .01], c || [.02, .02, .02], { r: .002, emit: c ? .5 : 0 }); R.pop(); });
      R.push(); R.rotate([1, 0, 0], Math.PI / 2); R.cyl([0, z + r * .1, 0], r * .06, r * .02, hand.length ? hand[hand.length - 1][3] || DARK : DARK, { r: .004 }); R.pop();
    });
  }
  // Train: n cars between x0 and x1 (nose at x1). squash is applied by the caller through R.scale.
  function carriage(L, col, o = {}) { // centred on x=0, floor at y=.55, length L; glassy so you can see inside
    const H = o.h || 2.5, W = o.w || 1.15;
    R.box([0, .55, 0], [L / 2, .13, W], col, { r: .08, rough: .3 });
    R.box([0, .55 + H, 0], [L / 2, .11, W], col, { r: .1, rough: .3 });
    if (o.back !== false) R.box([0, .55 + H * .17, -W + .05], [L / 2, H * .17, .05], col, { r: .04, rough: .3 });
    if (o.front) R.box([0, .55 + H * .17, W - .05], [L / 2, H * .17, .05], col, { r: .04, rough: .3 });
    const n = Math.max(2, Math.round(L / 1.9)); for (let i = 0; i <= n; i++) R.box([mix(-L / 2 + .07, L / 2 - .07, i / n), .55 + H / 2, -W + .05], [.05, H / 2, .05], col, { r: .02 });
    R.box([0, .55 + H * .66, -W + .05], [L / 2 - .1, H * .32, .015], [.9, .95, 1], { glass: .04, rough: .03, r: .005 });
    for (const x of [-L * .36, -L * .28, L * .28, L * .36]) for (const z of [-W * .72, W * .72]) wheel([x, .3, z], .3, -(o.roll || 0) / .3);
    R.box([0, .36, 0], [L / 2 - .3, .07, W * .6], DARK, { r: .03 });
  }
  function rails(x0, x1, z = 0, W = .83) {
    for (const s of [-W, W]) R.box([(x0 + x1) / 2, .035, z + s], [(x1 - x0) / 2, .035, .035], [.45, .46, .5], { metal: .6, rough: .5, r: .01 });
  }
  const GLOBE = `in vec2 vUv; out vec4 o; uniform vec4 uRay; uniform mat3 uCam; uniform vec3 uEye,uC,uSun,uTint; uniform float uRad,uKind,uTime,uSpin,uPx;
void main(){ vec3 d=normalize(uCam*vec3((vUv*2.-1.-uRay.xy)*uRay.zw,-1.)); vec3 oc=uEye-uC; float b=dot(oc,d); vec3 q=oc-d*b; float h=length(q)/uRad; float D=length(oc); float px=uPx*D/uRad; if(b>0.&&D>uRad){ o=vec4(0); return; }
  if(uKind>.5){ float edge=smoothstep(1.+px,1.-px,h); vec3 c=vec3(0); if(h<1.){ float t=-b-sqrt(max(uRad*uRad-dot(q,q),0.)); vec3 n=(oc+d*t)/uRad; float mu=-dot(n,d); float g=fbm(n*9.+vec3(0,uTime*.05,uTime*.03)); float f=fbm(n*3.+vec3(uTime*.02)+g); float hot=smoothstep(.22,.72,g*.55+f*.42); c=mix(vec3(.62,.09,.01),vec3(1.9,.78,.20),hot)*(.35+.85*mu); c+=vec3(3.,1.7,.7)*pow(smoothstep(.62,.9,g*.5+f*.5),2.)*1.6; }
    float a=max(h-1.,0.); vec3 co=vec3(1.5,.55,.16)*(.55*exp(-a*7.)+.16*exp(-a*1.6))*(.75+.5*fbm(normalize(q)*4.+vec3(0,0,uTime*.04-a*2.))); o=vec4((c*edge+co*(1.-edge))*uTint,edge); return; }
  vec3 S=normalize(uSun); vec3 c=vec3(0); float edge=smoothstep(1.+px,1.-px,h);
  if(h<1.){ float t=-b-sqrt(max(uRad*uRad-dot(q,q),0.)); vec3 n=(oc+d*t)/uRad; float cs=cos(uSpin),sn=sin(uSpin); vec3 m=vec3(n.x*cs-n.z*sn,n.y,n.x*sn+n.z*cs); float nl=dot(n,S); float day=smoothstep(-.12,.25,nl);
    float e=fbm(m*1.7+vec3(3.1,1.2,7.7)); e+=.22*fbm(m*6.); float land=smoothstep(.605,.625,e); float ice=smoothstep(.80,.88,abs(m.y)+.12*fbm(m*7.)); vec3 lc=mix(vec3(.05,.10,.03),vec3(.27,.20,.10),smoothstep(.15,.55,fbm(m*4.+9.)+.3*(1.-abs(m.y)*2.))); vec3 oc2=mix(vec3(.006,.03,.085),vec3(.01,.07,.13),smoothstep(.5,.61,e)); vec3 al=mix(oc2,lc,land); al=mix(al,vec3(.75,.8,.85),ice);
    vec3 cw=m+.35*vec3(fbm(m*2.3+uTime*.004),0.,fbm(m*2.1+5.)); float cl=smoothstep(.50,.78,fbm(cw*vec3(3.2,5.,3.2)+vec3(uTime*.006,0,0))); vec3 H=normalize(S-d); float sp=pow(max(dot(n,H),0.),90.)*(1.-land)*(1.-cl)*1.6;
    c=mix(al,vec3(.82,.86,.9),cl*.92)*max(nl,0.)*2.5*vec3(1.,.97,.92)+al*.012+sp*day; float city=land*(1.-cl*.8)*(1.-ice)*smoothstep(.62,.8,fbm(m*22.))*smoothstep(.05,-.2,nl); c+=vec3(1.6,.9,.35)*city*1.4;
    float fr=pow(1.-max(-dot(n,d),0.),3.); c=mix(c,vec3(.20,.48,1.25)*day*1.5,fr*.75)+vec3(.10,.26,.62)*day*.10; }
  float a=max(h-1.,0.); vec3 lm=normalize(q); float sd=smoothstep(-.35,.6,dot(lm,S)); vec3 at=vec3(.18,.45,1.25)*(exp(-a*34.)*1.3+exp(-a*9.)*.16)*sd; o=vec4(c*edge+at*(1.-edge),edge); }`;
  function setup() { R.addProgram('globe', null, SKY + GLOBE); // smooth ship hull, nose at +1, tail at -1, turned around x
    const pr = []; const N = 46; for (let i = 0; i <= N; i++) { const u = i / N, x = 1 - u * 2; const r = .27 * Math.pow(Math.sin(Math.PI * Math.pow(u, .62) * .86 + .0), .85) * (1 + .1 * u); pr.push([x, Math.max(.0001, r)]); } pr.push([-1.0, .0001]);
    R.lathe('hull', pr);
    const eng = [[0, .0001], [0, .12], [-.03, .15], [-.2, .2], [-.24, .195], [-.2, .17], [-.06, .1], [-.05, .0001]]; R.lathe('bell', eng);
  }
  // A planet or star, drawn exactly as a sphere in the scene. kind 0: Earth, 1: Sun
  function globe(c, r, o = {}) {
    R.custom(v => { const gl = R.gl; R.toMain(); gl.disable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      R.use('globe', { uRay: v.ray, uCam: v.rot, uEye: v.eye, uC: c, uRad: r, uSun: V.norm(o.sun || [-.6, .35, .7]), uKind: o.kind || 0, uTime: o.t || 0, uSpin: o.spin || 0, uTint: o.tint || [1, 1, 1], uPx: v.tanY * 2 / R.H }); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.disable(gl.BLEND); gl.enable(gl.DEPTH_TEST); gl.enable(gl.CULL_FACE); }, o.when || 'first');
  }
  // Ship with nose towards +x, length 2*s
  function ship(p, s, col, burn = 0, o = {}) {
    R.at(p, () => { R.scale(s);
      R.mesh('hull', [0, 0, 0], 1, col, { rough: .22 });
      R.mesh('bell', [-.93, 0, 0], .9, METAL, { metal: 1, rough: .25 });
      for (let i = 0; i < 3; i++) { R.push(); R.rotate([1, 0, 0], i / 3 * TAU + Math.PI / 2); R.push(); R.translate(-.74, .33, 0); R.rotate([0, 0, 1], -.62); R.box([0, 0, 0], [.075, .24, .016], col, { r: .012, rough: .25 }); R.pop(); R.pop(); }
      R.push(); R.translate(.5, .15, 0); R.rotate([0, 0, 1], -.28); R.sphere([0, 0, 0], [.19, .1, .115], [.02, .025, .035], { rough: .05 }); R.pop();
      if (burn > 0) { const f = 1 + .12 * Math.sin((o.t || 0) * 61) * burn; R.glow([-1.16, 0, 0], s * .55 * burn * f, [5, 5.4, 6]); R.glow([-1.35, 0, 0], s * .8 * burn * f, V.mul(o.flame || [3, 3.6, 5], burn), 1); R.light([-1.4, 0, 0], V.mul(o.flame || [3, 3.6, 5], burn * s)); }
    });
  }
  function apple(p, r) { R.at(p, () => { R.sphere([-.0, 0, 0], [r, r * .93, r], [.62, .02, .015], { rough: .22 }); R.cyl([r * .06, r * 1.05, 0], r * .06, r * .2, [.09, .05, .02], { r: .005 }); R.push(); R.translate(r * .3, r * 1.1, 0); R.rotate([0, 0, 1], -.9); R.sphere([0, 0, 0], [r * .1, r * .28, r * .04], [.06, .28, .03], { rough: .4 }); R.pop(); }); }
  // A dark room in one colour with a single glowing disc behind the subject, seen along the camera's usual heading
  function room(h, yaw, o = {}) {
    const c = hex(h), k = a => V.mul(c, a), lum = .3 * c[0] + .6 * c[1] + .1 * c[2], e = Math.pow(.35 / Math.max(lum, .06), .35); // even out how bright each colour looks
    return { glow: k((o.glow ?? .15) * e), deep: k((o.deep ?? .035) * e), port: k((o.disc ?? 1.25) * e), portAt: [-Math.sin(yaw + (o.az || 0)), -Math.cos(yaw + (o.az || 0)), o.el ?? .05, o.size ?? .125], haze: [1, 4.2], floor: k((o.floor ?? .10) * e), key: o.key || [-.45, .8, .55], keyCol: o.keyCol || [2.5, 2.4, 2.35], amb: [.09, .09, .095], fog: o.fog ?? .016, gloss: o.gloss ?? .12, ...(o.x || {}) };
  }
  return { room, globe, PALE, DARK, METAL, pal, person, wheel, truck, lightClock, dial, carriage, rails, setup, ship, apple };
})();
