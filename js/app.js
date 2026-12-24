// Ties scrolling, scenes, quizzes and the page's own relativity together.
'use strict';
const App = (() => {
  const $ = s => document.querySelector(s), cv = $('#gl'), root = document.documentElement, still = matchMedia('(prefers-reduced-motion:reduce)');
  const stages = [...document.querySelectorAll('section[data-scene]')].map(el => { const S = new Stage(el, el.id); S.scene = Scenes[el.dataset.scene]; S.name = el.dataset.name || 'Chasing light'; return S; });
  // Part one climbs the spectrum as you speed up; part two slides back down it as you fall in.
  const HUE = { top: ['#ff4a2e', '#0a0203'], light: ['#ff4427', '#1d0302'], time: ['#ff7a1a', '#1f0a01'], budget: ['#ffb81f', '#1c1100'], now: ['#1fd1a0', '#00150f'], length: ['#22bdf2', '#00121d'], see: ['#7fb2ff', '#05070d'], trip: ['#5c8bff', '#030a22'], energy: ['#8f8cff', '#07061a'], falling: ['#b48cff', '#0e0620'], curve: ['#6fa0ff', '#040a1c'], lens: ['#8fd0ff', '#04060b'], gps: ['#46c8e6', '#02101a'], hole: ['#ff9a4a', '#0a0403'], waves: ['#ff6d5c', '#180406'], you: ['#ff5134', '#1a0403'] };
  for (const S of stages) { const h = HUE[S.id]; S.el.style.setProperty('--a', h[0]); S.el.style.setProperty('--d', h[1]); S.hue = hex(h[0]); S.accent = h[0]; }

  let ok = false, time = 0, last = 0, narrow = false, land = false, level = 0, acc = 0, nfr = 0, slow = 0, vis = [], frozen = false, resizeNext = false, big = 1, lost = false, place = null, size = '';
  const LEVELS = [1, .85, .7, .56, .45];
  try { ok = R.init(cv); } catch (e) { console.error(e); }
  if (ok) Props.setup();
  for (const S of stages) if (S.scene) { try { if (ok && S.scene.gpu) S.scene.gpu(S); S.scene.init && S.scene.init(S); } catch (e) { console.error(S.id, e); S.scene = null; } }

  // Phones: held upright, the picture sits on top and the words run underneath; held sideways, words on the left, picture on the right
  const sideways = matchMedia('(orientation:landscape) and (max-height:500px)'); let textEnd = 0, gutter = 0;
  function layout() {
    const w = innerWidth, H = cv.clientHeight || innerHeight; land = sideways.matches; narrow = w <= 940 && !land;
    const cap = narrow || land ? 2 : 1.5, dpr = Math.min(devicePixelRatio || 1, cap), px = Math.sqrt(Math.min(1, 3.4e6 / (w * H * dpr * dpr)));
    if (ok && !lost) R.resize(w * dpr * px * LEVELS[level], H * dpr * px * LEVELS[level]);
    big = narrow || land ? 1 : clamp(Math.min(w / 1700, H / 920), 1, 1.5); document.documentElement.style.setProperty('--k', big.toFixed(3)); // roomier type on big screens
    for (const S of stages) { S.w = S.box.clientWidth; S.h = S.box.clientHeight; S.cw = w; S.ch = H; S.narrow = narrow; S.land = land; if (S.short !== w <= 1260 || S.small !== (narrow || land)) { S.short = w <= 1260; S.small = narrow || land; S.words(); S.noteH = 0; } if (S._dock) { S.dockH = S._dock.offsetHeight; S.box.style.setProperty('--dh', S.dockH + 'px'); } }
    if (size && size !== w + 'x' + H && place) { const e = place.e, b = e.getBoundingClientRect(); scrollBy({ top: b.top + b.height * place.k - middle(), behavior: 'instant' }); page.y = scrollY; } size = w + 'x' + H; if (land) { const a = stages[1].steps[0].getBoundingClientRect(); textEnd = a.right; gutter = Math.max(12, w - stages[1]._dock.getBoundingClientRect().right); } // same words on screen after the window changes shape
  }
  const edge = () => land ? textEnd : Math.max(innerWidth * .05, 20) + 400 * big; // where the text column ends
  const middle = () => narrow ? (innerHeight + (vis[0] ? vis[0].h : 0)) / 2 : innerHeight / 2;
  // Where the picture's subject should sit, in the canvas's -1..1 space, given the text column and the controls
  function frame(S) {
    const w = S.cw, H = S.ch, hero = S.id === 'top', side = Math.max(w * .05, 20);
    let x0, x1, y0, y1; const dockH = S._dock && !S._dock.hidden ? (S.dockH || 96) : 0;
    if (hero) { x0 = 0; x1 = w; y0 = 0; y1 = S.h * (narrow ? .62 : .74); }
    else if (narrow || land) { x0 = land ? textEnd + w * .025 : 10; x1 = w - (land ? gutter : 10); y0 = S.numBox ? S.numBox[1] + 10 : 14; y1 = S.h - dockH - (land ? 18 : 8) - (S.noteH ? S.noteH + 8 : 0); }
    else { x0 = side + 400 * big + w * .035; x1 = w - side * .6; y0 = 70; y1 = S.h - dockH - 44; }
    if (S._nums && S._nums.style.display !== 'none' && !hero && !S.small) y0 = 158;
    const f = S.fr, k = S.t - (S.frT ?? -9) < .2 ? .12 : 1; S.frT = S.t; const e = S.fr = f ? [mix(f[0], y0, k), mix(f[1], y1, k)] : [y0, y1]; y0 = e[0]; y1 = e[1]; const o = S.top; return { cx: (x0 + x1) / w - 1, hx: (x1 - x0) / w, cy: 1 - (y0 + y1 + 2 * o) / H, hy: (y1 - y0) / H };
  }

  // ---- the page obeys relativity too: scroll speed against a light speed of 3,000 pixels a second
  const page = { w: 0, y: scrollY, top: 0, far: 0, ahead: 0, start: performance.now() };
  function relativity(dt) {
    const y = scrollY, dy = y - page.y; page.y = y; if (Math.abs(dy) < innerHeight * 3) page.far += Math.abs(dy);
    const w = Math.abs(dy) > innerHeight * 3 ? 0 : dy / Math.max(dt, .004) / 3000; // distance on the page per second of your own time
    page.w = damp(page.w, w, Math.abs(w) > Math.abs(page.w) ? 30 : 9, dt); if (Math.abs(page.w) < .004) page.w = 0;
    const g = Math.sqrt(1 + page.w * page.w), b = Math.abs(page.w) / g; page.top = Math.max(page.top, b); page.ahead += (g - 1) * dt; page.beta = b; page.sign = Math.sign(page.w); page.g = g;
    if (still.matches) return;
    const sp = b > .02 ? 'scrolling at ' + Fmt.pct(Math.min(b, .999)) + ' of light speed' : ''; if (hud.textContent !== sp) hud.textContent = sp;
    if (g > 1.002 || page.was) { root.style.setProperty('--g', g > 1.002 ? g.toFixed(3) : 1); page.was = g > 1.002; const [r, bl] = tints; const up = page.w < 0; r.style.opacity = up ? 0 : b * .5; bl.style.opacity = up ? 0 : b * .55; if (up) { r.style.opacity = 0; bl.style.opacity = 0; } }
  }
  const tints = document.querySelectorAll('#tint i'), hud = $('#hud');

  function visible() {
    vis = []; const H = innerHeight;
    for (const S of stages) { const r = S.box.getBoundingClientRect(); if (r.bottom > 1 && r.top < H - 1 && S.scene) { S.top = r.top; S.y0 = Math.max(0, r.top); S.y1 = Math.min(S.ch, r.bottom + (S === stages[stages.length - 1] || !narrow ? 200 : 0)); vis.push(S); } }
    if (vis.length === 2 && !narrow) vis[0].y1 = vis[1].y0;
    const mid = middle(); for (const S of vis) for (const e of S.steps.length ? S.steps : [S.el]) { const r = e.getBoundingClientRect(); if (r.top <= mid && r.bottom > mid) place = { e, k: (mid - r.top) / r.height }; }
    for (const S of vis) {
      let k = 0, p = 0; S.steps.forEach((s, i) => { const r = s.getBoundingClientRect(); if (r.top < mid) { k = i; p = i + clamp((mid - r.top) / r.height); } }); S.p = p;
      if (k !== S.step || !S.seen) { S.step = k; S.seen = true; S.noteH = 0; S.scene.step && S.scene.step(k, S); if (S._dock) { S.dockH = S._dock.offsetHeight; S.box.style.setProperty('--dh', S.dockH + 'px'); } }
    }
  }

  function tick(now) {
    requestAnimationFrame(tick); if (frozen) return;
    const raw = (now - last) / 1000 || .016; last = now; if (raw > .24) acc = nfr = slow = 0; run(Math.min(.05, raw)); // a hidden or covered window gets very few frames: that's no reason to lower the quality
  }
  function run(dt) {
    began = performance.now();
    if (resizeNext) { resizeNext = false; layout(); } // resizing wipes the canvas, so only ever do it right before drawing
    time += dt; relativity(dt); visible(); here(); if (narrow || land) tuck();
    if (!ok) { const S = vis.find(S => S.id === 'you'); if (S) S.scene.update(dt, S); }
    if (!ok || lost) return;
    if (!R.progReady('post') || !R.progReady('mesh')) return;
    R.begin(time); let cut = 0, cutOn = 0;
    for (const S of vis) {
      S.t += dt; for (const i of [0, 1]) { S.orbit[i] = damp(S.orbit[i], S.orbitTo[i], 9, dt); if (!S.dragging) S.orbitTo[i] = damp(S.orbitTo[i], 0, .5, dt); }
      if (S.scene.needs && !S.scene.needs.every(R.progReady)) continue;
      R.setRegion(1 - S.y1 / S.ch, 1 - S.y0 / S.ch); S.frame = frame(S); if (narrow || S.id === 'top') R.veil(0, 0); else { const q = edge(); R.veil((q - 40) / S.cw, (q + S.cw * .06) / S.cw); }
      try { S.scene.update && S.scene.update(dt, S); S.scene.draw(S); } catch (e) { if (!S.err) { S.err = 1; console.error(S.id, e); } }
      S.sweep();
    }
    if (vis.length > 1) { cut = 1 - vis[1].y0 / vis[1].ch; cutOn = smooth(0, .03, cut) * smooth(1, .97, cut); }
    const top = vis[0], fl = vis.map(S => S.flash).find(f => f && f[3] > .003) || [0, 0, 0, 0];
    const hero = vis.find(S => S.id === 'top'), sc = narrow ? [0, 0, 1, hero ? .55 : 0] : [...(land ? [.93, textEnd / innerWidth * .9, textEnd / innerWidth + .07] : (vis[0] && vis[0].scene.scrim) || [.78, .02, Math.min(.66, (540 + innerWidth * .1) / innerWidth)]), hero ? .6 * smooth(.2, 1, hero.y1 / hero.ch) : 0];
    if (hero && !narrow) sc[0] *= 1 - hero.y1 / hero.ch;
    R.end({ uCut: cut, uCutOn: cutOn, uScrim: sc, uFlash: fl, uBloom: .04 });
    if (narrow) { const b = Math.max(...vis.map(S => Math.min(S.ch, S.top + S.h)), 0); cv.style.clipPath = 'inset(0 0 ' + Math.max(0, cv.clientHeight - b) + 'px 0)'; } else if (cv.style.clipPath) cv.style.clipPath = '';
    if (!narrow && !land && (App.tick = (App.tick || 0) + 1) % 8 === 0) { // darken the header's left end only while text is passing under it
      const under = vis.some(S => S.steps.some(e => { const a = e.firstElementChild, b = e.lastElementChild; return a && a.getBoundingClientRect().top < 64 && b.getBoundingClientRect().bottom > 8; })); if (under !== App.under) { App.under = under; document.getElementById('bar').style.setProperty('--bf', under ? 1 : 0); } }
    adapt(dt);
  }
  // On phones the header tucks away while you read on, and comes back when you scroll up
  let ty = 0, upBy = 0; const setAway = v => { if (v !== App.away) { App.away = v; root.classList.toggle('away', v); } };
  function tuck() {
    const y = scrollY, d = y - ty; ty = y; if (!menu.hidden || y < innerHeight * .5) { upBy = 0; setAway(false); return; }
    if (d > 0 || Math.abs(d) > innerHeight) { upBy = 0; if (d > 1 || Math.abs(d) > innerHeight) setAway(true); } else if (d < 0 && (upBy -= d) > 50) setAway(false);
  }
  let probe = false, trust = 0, began = 0;
  function adapt(dt) { // trade sharpness for smoothness when the machine can't keep up
    if (probe) { // slow frames can also mean a phone saving power by drawing less often: time one frame's real work before blurring anything
      R.gl.readPixels(0, 0, 1, 1, R.gl.RGBA, R.gl.UNSIGNED_BYTE, new Uint8Array(4)); if (performance.now() - began < 13) trust = 10; else { level++; resizeNext = true; } probe = false; acc = nfr = slow = 0; return;
    }
    acc += dt; nfr++; if (acc < 1) return; const ms = acc / nfr * 1000; acc = nfr = 0;
    if (ms > 21 && level < LEVELS.length - 1) { if (trust > 0) trust--; else if (++slow > 1) probe = true; }
    else { slow = 0; if (ms < 17.2 && level > 0 && (App.calm = (App.calm || 0) + 1) > 12) { level--; App.calm = 0; resizeNext = true; } }
  }

  // ---- navigation
  const line = $('#line'), spec = $('#spec'), menu = $('#menu'), hereEl = $('#here'), chapters = stages.filter(S => S.id !== 'top'); let marks = [];
  chapters.forEach((S, i) => { const x = (i + .7) / (chapters.length + .4) * 100, a = document.createElement('a'); a.href = '#' + S.id; a.style.left = x + '%'; a.tabIndex = -1; a.title = S.name; spec.append(a); marks.push(x); const m = document.createElement('a'); m.href = '#' + S.id; m.textContent = S.name; m.style.setProperty('--c', S.accent); menu.append(m); });
  let curId = '';
  function here() {
    const mid = scrollY + innerHeight * .5; let x = 0; const tops = chapters.map(S => S.el.offsetTop); let i = tops.findIndex(t => t > mid); if (i < 0) i = tops.length;
    const a = i ? marks[i - 1] : 0, b = i < marks.length ? marks[i] : 100, t0 = i ? tops[i - 1] : 0, t1 = i < tops.length ? tops[i] : root.scrollHeight; x = mix(a, b, clamp((mid - t0) / (t1 - t0)));
    hereEl.style.left = x + '%'; if (narrow || land) line.style.clipPath = 'inset(0 ' + (100 - x).toFixed(2) + '% 0 0)'; const id = i ? chapters[i - 1].id : ''; if (id !== curId) { curId = id; root.style.setProperty('--a', i ? chapters[i - 1].accent : HUE.top[0]); [...menu.children].forEach((m, k) => m.setAttribute('aria-current', k === i - 1)); }
  }
  const setMenu = v => { menu.hidden = !v; $('#menuBtn').setAttribute('aria-expanded', v); $('#menuBtn').textContent = v ? 'Close' : 'Chapters'; if (v) menu.querySelector('a').focus({ preventScroll: true }); };
  $('#menuBtn').addEventListener('click', () => setMenu(menu.hidden)); menu.addEventListener('click', e => { if (e.target.closest('a')) setMenu(false); }); addEventListener('keydown', e => { if (e.key === 'Escape' && !menu.hidden) { setMenu(false); $('#menuBtn').focus(); } });
  $('#snd').addEventListener('click', () => Sound.set(!Sound.on)); Sound.onChange(v => { $('#snd span').textContent = v ? 'Sound on' : 'Sound off'; $('#snd').setAttribute('aria-pressed', v); });

  // ---- gut-feeling questions
  const gut = { asked: 0, right: 0 };
  document.querySelectorAll('.ask').forEach(q => { const bs = [...q.querySelectorAll('button')], right = +q.dataset.right, say = q.querySelector('.say'); bs.forEach((b, i) => b.addEventListener('click', () => { gut.asked++; if (i === right) gut.right++; else b.classList.add('no'); bs[right].classList.add('yes'); bs.forEach(x => x.disabled = true); say.textContent = (i === right ? 'Right. ' : 'A sensible guess, but no. ') + say.textContent; say.hidden = false; say.setAttribute('role', 'status'); i === right ? Sound.good() : Sound.thump(); const S = stages.find(s => s.el.contains(q)); S && S.scene.answered && S.scene.answered(i === right, S); })); });

  // ---- pointer on a scene: scenes can take it, otherwise dragging leans the camera
  for (const S of stages) {
    const pos = e => { const r = S.box.getBoundingClientRect(); return [(e.clientX / S.cw) * 2 - 1, 1 - (e.clientY / S.ch) * 2, e.clientX - r.left, e.clientY - r.top]; };
    let from = null; const mine = e => e.target === S.box || e.target.closest('.herotext') && !e.target.closest('button,a');
    S.box.addEventListener('pointerdown', e => { if (!mine(e) || e.button) return; const q = pos(e); if (S.scene && S.scene.down && S.scene.down(q, S, e) !== false) { from = 'scene'; S.box.setPointerCapture(e.pointerId); return; } if (S.scene && S.scene.fixed) return; from = [e.clientX, e.clientY, ...S.orbitTo]; S.dragging = true; S.box.setPointerCapture(e.pointerId); });
    S.box.addEventListener('pointermove', e => { if (!from) { S.scene && S.scene.hover && S.scene.hover(pos(e), S, e); return; } if (from === 'scene') { S.scene.move && S.scene.move(pos(e), S, e); return; } S.orbitTo[0] = clamp(from[2] - (e.clientX - from[0]) * .004, -1.1, 1.1); S.orbitTo[1] = clamp(from[3] + (e.clientY - from[1]) * .003, -.25, .6); });
    S.box.addEventListener('touchstart', e => { if (e.touches.length === 1 && mine(e) && S.scene && S.scene.grabs && S.scene.grabs(pos(e.touches[0]), S)) e.preventDefault(); }, { passive: false }); // a finger on something you can drag moves it; anywhere else it scrolls the page
    const up = e => { if (from === 'scene') S.scene.up && S.scene.up(pos(e), S, e); from = null; S.dragging = false; }; S.box.addEventListener('pointerup', up); S.box.addEventListener('pointercancel', up);
  }

  // the browser can take the graphics card away at any time: rebuild everything when it comes back
  let notice = null;
  cv.addEventListener('webglcontextlost', e => { e.preventDefault(); lost = true; notice = setTimeout(() => { const b = document.createElement('button'); b.type = 'button'; b.className = 'cta again'; b.textContent = 'Restart the 3D scenes'; b.onclick = () => location.reload(); document.body.append(b); }, 4000); });
  cv.addEventListener('webglcontextrestored', () => { try { clearTimeout(notice); document.querySelector('.again')?.remove(); GLX.forget(); ok = R.init(cv); Props.setup(); for (const S of stages) if (S.scene && S.scene.gpu) S.scene.gpu(S); lost = false; resizeNext = true; } catch (e) { console.error(e); } });
  addEventListener('resize', () => { resizeNext = true; }); layout();
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { layout(); for (const S of stages) S.labs.forEach(L => { L.vis = undefined; }); });
  requestAnimationFrame(t => { last = t; tick(t); });
  if (!ok) { document.body.classList.add('flat'); const n = document.createElement('p'); n.className = 'nogl'; n.textContent = 'This browser can’t draw the 3D scenes, which need WebGL 2. The explanations below still work without them.'; $('#top .herotext').prepend(n); }
  return { stages, page, gut, run, layout, still, set frozen(v) { frozen = v; }, get level() { return level; }, set level(v) { level = v; layout(); }, get narrow() { return narrow; }, get land() { return land; }, get: id => stages.find(S => S.id === id) };
})();
