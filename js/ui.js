// Everything a scene puts on top of its picture: controls, numbers, labels.
'use strict';
const Scenes = {}; // each scene file adds itself here
class Stage {
  constructor(section, id) {
    this.el = section; this.id = id; this.box = section.querySelector('.stage'); this.steps = [...section.querySelectorAll('.step')];
    this.step = 0; this.p = 0; this.labs = new Map(); this.w = 1; this.h = 1; this.orbit = [0, 0]; this.orbitTo = [0, 0]; this.t = 0; this.seen = false; this.narrow = false;
  }
  // Wording can come as 'long|short'; phones get the short one
  say(t) { const i = t.indexOf('|'); return i < 0 ? t : this.small ? t.slice(i + 1) : t.slice(0, i); }
  word(e, t) { e.textContent = this.say(t); if (t.includes('|')) (this.wordy ||= []).push([e, t]); }
  words() { for (const [e, t] of this.wordy || []) e.textContent = this.say(t); (this.sliders || []).forEach(f => f()); this._renum && this._renum(); }
  add(cls, tag = 'div') { const e = document.createElement(tag); e.className = cls; this.box.append(e); return e; }
  get dock() { return this._dock || (this._dock = this.add('dock')); }
  // Range control. from/to map between the 0..1 track and the value.
  slider({ label, value, from = x => x, to = x => x, fmt = v => v.toFixed(2), on, speedy, min = 0, max = 1, step = .001 }) {
    const w = document.createElement('label'), id = this.id + '-' + label.split('|')[0].toLowerCase().replace(/[^a-z]+/g, '-'); w.className = 'ctl' + (speedy ? ' speedy' : '');
    w.innerHTML = '<span class="row" aria-hidden="true"><span></span><output aria-live="off"></output></span><span class="track"><input type="range"></span>';
    const inp = w.querySelector('input'), out = w.querySelector('output'); this.word(w.querySelector('.row span'), label); label = label.split('|')[0];
    inp.id = w.htmlFor = id; inp.setAttribute('aria-label', label); inp.min = min; inp.max = max; inp.step = step;
    const show = () => { const v = from(+inp.value); out.textContent = fmt(v); inp.setAttribute('aria-valuetext', fmt(v)); inp.style.setProperty('--p', (inp.value - min) / (max - min) * 100 + '%'); return v; };
    inp.addEventListener('input', () => { const v = show(); on && on(v, true); });
    inp.addEventListener('keydown', e => { const d = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1, PageUp: 5, PageDown: -5 }[e.key]; if (!d) return; e.preventDefault(); inp.value = clamp(+inp.value + d * Math.max(+step || 0, (max - min) / (e.shiftKey ? 500 : 50)), min, max); inp.dispatchEvent(new Event('input')); });
    // With a finger the whole control is the handle: tap or slide anywhere along it. An up or down swipe still scrolls the page.
    let grab = null; const put = e => { const r = inp.getBoundingClientRect(); inp.value = min + clamp((e.clientX - r.left - 13) / (r.width - 26)) * (max - min); inp.dispatchEvent(new Event('input')); };
    w.addEventListener('pointerdown', e => { if (getComputedStyle(inp).pointerEvents === 'none') grab = [e.clientX, e.clientY, false]; });
    w.addEventListener('pointermove', e => { if (!grab) return; const dx = Math.abs(e.clientX - grab[0]); if (!grab[2] && dx > 4 && dx > Math.abs(e.clientY - grab[1])) { grab[2] = true; w.setPointerCapture(e.pointerId); w.classList.add('on'); } if (grab[2]) put(e); });
    const drop = e => { if (grab && !grab[2] && e.type === 'pointerup') put(e); grab = null; w.classList.remove('on'); }; w.addEventListener('pointerup', drop); w.addEventListener('pointercancel', drop);
    const api = { el: w, input: inp, get value() { return from(+inp.value); }, set(v, quiet) { inp.value = to(v); const r = show(); if (!quiet && on) on(r, false); } };
    inp.value = to(value); show(); this.dock.append(w); (this.sliders ||= []).push(show); return api;
  }
  // Speed slider: even steps at first, then squeezed towards light so 99.9% is reachable by hand
  speed(label, value, on, top = .999) { const k = 2.2, from = x => Math.min(top, 1 - (1 - x) ** k), to = v => 1 - (1 - v) ** (1 / k); return this.slider({ label, value, from, to, on, speedy: true, fmt: v => v < .0005 ? 'standing still' : Fmt.pct(v) + (this.short ? ' of light' : ' of light speed') }); }
  choice(options, value, on, label) { // one of several
    const g = document.createElement('div'); g.className = 'btns pick' + (options.length > 2 ? ' many' : '') + (options.length === 4 ? ' four' : ''); g.setAttribute('role', 'group'); if (label) g.setAttribute('aria-label', label);
    const bs = options.map(([v, t]) => { const b = document.createElement('button'); b.type = 'button'; this.word(b, t); b.addEventListener('click', () => api.set(v)); g.append(b); return [v, b]; });
    const api = { el: g, value, set(v, quiet) { api.value = v; for (const [x, b] of bs) { b.setAttribute('aria-pressed', x === v); if (x === v && g.scrollWidth > g.clientWidth + 2) { const a = g.getBoundingClientRect(), c = b.getBoundingClientRect(); g.scrollBy({ left: (c.left + c.right - a.left - a.right) / 2, behavior: 'smooth' }); } } if (!quiet) on(v); } };
    api.set(value, true); this.dock.append(g); return api;
  }
  toggles(options, on) { // any of several; options: [key, text, initial]
    const g = document.createElement('div'); g.className = 'btns'; const state = {};
    for (const [k, t, v] of options) { const b = document.createElement('button'); b.type = 'button'; this.word(b, t); state[k] = v; b.setAttribute('aria-pressed', v); b.addEventListener('click', () => { state[k] = !state[k]; b.setAttribute('aria-pressed', state[k]); on && on(state, k); }); g.append(b); }
    this.dock.append(g); return { el: g, state };
  }
  button(text, on, main) { const b = document.createElement('button'); b.type = 'button'; this.word(b, text); if (main) b.className = 'main'; b.addEventListener('click', on); this.dock.append(b); return b; }
  hold(text, on) { const b = this.button(text, () => {}, true); holdable(b, on); return b; }
  nums(...names) { // big live numbers, top right
    const w = this._nums = this.add('nums'), out = names.map(n => { const d = document.createElement('div'); d.innerHTML = '<b></b><span></span>'; d.lastChild.textContent = this.say(n); d.raw = n; w.append(d); return d; }); this._renum = () => { for (const d of out) d.lastChild.textContent = this.say(d.raw); };
    return { el: w, set: (i, v, name) => { const b = out[i].firstChild; if (b.textContent !== v) { b.textContent = v; w.classList.toggle('long', out.reduce((n, d) => n + d.firstChild.textContent.length, 0) > 18); } if (name != null && out[i].raw !== name) { out[i].raw = name; out[i].lastChild.textContent = this.say(name); } }, show(i, on) { out[i].style.display = on ? '' : 'none'; } };
  }
  note(text) { if (!this._note) this._note = this.add('note'); if (this._note.textContent !== text) { this._note.textContent = text; if (text) this.noteH = Math.max(this.noteH || 0, this._note.offsetHeight); } } // room for a note is kept once one has shown, so the scene never shifts under a finger
  // Label pinned to a point in the scene. ax, ay: which part of the label sits on the point (0..1)
  label(key, p, text, { ax = .5, ay = .5, dx = 0, dy = 0, small, cls = '', color, alpha = 1 } = {}) {
    let L = this.labs.get(key); if (!L) { const e = this.add('lab ' + cls); L = { e, t: null }; this.labs.set(key, L); }
    L.used = true; const q = R.project(p); if (!q || alpha <= .01) { if (L.vis !== false) { L.e.style.display = 'none'; L.vis = false; } return; }
    const tx = text + '\u0001' + (small || ''); if (L.t !== tx) { L.t = tx; L.e.textContent = text; if (small) { const s = document.createElement('small'); s.textContent = small; L.e.append(s); } L.w = L.e.offsetWidth; L.h = L.e.offsetHeight; }
    if (L.vis === false || L.vis === undefined) { L.e.style.display = ''; L.vis = true; L.w = L.e.offsetWidth; L.h = L.e.offsetHeight; }
    if (color && L.c !== color) { L.c = color; L.e.style.color = color; } L.e.style.opacity = alpha;
    let x = q[0] * this.cw + dx - L.w * ax, y = q[1] * this.ch - this.top + dy - L.h * ay; // canvas pixels to stage pixels
    x = clamp(x, 6, this.w - L.w - 6); if (this.small) y = Math.max(y, 4); const nb = this.numBox, nt = nb && nb[1] + (this.small && !App.away ? 48 : 4); if (nb && x + L.w > nb[0] - 10 && y < nt) y = nt; // never slide under the big numbers
    L.e.style.transform = 'translate(' + x.toFixed(1) + 'px,' + y.toFixed(1) + 'px)';
  }
  sweep() { if (this._nums && (this.nbt = (this.nbt || 0) + 1) % 20 === 1) { const e = this._nums; this.numBox = e.offsetHeight > 8 ? [e.offsetLeft, e.offsetTop + e.offsetHeight] : null; } for (const L of this.labs.values()) { if (!L.used && L.vis !== false) { L.e.style.display = 'none'; L.vis = false; } L.used = false; } }
  only(map) { // show controls for the current step: [[control, [steps]], ...]
    for (const [c, st] of map) { const e = c.el || c; e.hidden = !st.includes(this.step); }
    if (this._dock) this._dock.hidden = ![...this._dock.children].some(e => !e.hidden);
  }
}
// Press and hold: mouse, touch or keyboard.
function holdable(b, on) {
  let down = false; const set = v => { if (v === down) return; down = v; b.classList.toggle('on', v); on(v); };
  b.addEventListener('pointerdown', e => { if (e.button) return; try { b.setPointerCapture(e.pointerId); } catch (_) {} set(true); });
  for (const n of ['pointerup', 'pointercancel', 'lostpointercapture', 'blur']) b.addEventListener(n, () => set(false));
  b.addEventListener('keydown', e => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); set(true); } });
  b.addEventListener('keyup', e => { if (e.key === ' ' || e.key === 'Enter') set(false); });
  b.addEventListener('contextmenu', e => e.preventDefault());
}
