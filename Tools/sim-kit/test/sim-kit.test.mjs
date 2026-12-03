// sim-kit.test.mjs — SimKit (_shared/sim-kit.js), improvement list S01, part (a).
// The pure half of the simulation kit and the two DOM builders that part (a) ships, with no
// browser: the numbers (clamp, roundTo, snapTo, nudge), the fixed-step core of the loop, the
// reduced-motion reader, and drag() and controls() run against the small stand-in document
// below (createElement, attributes, listeners: no layout, no real pointer). Then each rule is
// checked against a deliberately broken copy of the module, a "mutant", which must fail.
// What a stand-in document cannot say (that a real range input moves on a key, that a real
// pointer is captured, that axe is content) is smoke-controls.mjs's job.
//   node Tools/sim-kit/test/sim-kit.test.mjs   (npm run test:sim-kit)
// Pure Node, no browser, no port. Exits 1 on any failure.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const site = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const KIT = fs.readFileSync(path.join(site, '_shared/sim-kit.js'), 'utf8');

/* ── a stand-in document ─────────────────────────────────────────────── */

function fakeDom() {
  const byId = new Map();
  class El {
    constructor(tag) {
      this.tagName = tag; this.children = []; this.parentNode = null;
      this.attrs = {}; this.listeners = {}; this.style = {};
      this.textContent = ''; this.hidden = false; this.disabled = false;
      this.checked = false; this.value = ''; this.className = '';
      this.ownerSVGElement = null; this.captured = null; this.focused = 0;
      this._id = '';
      const self = this;
      this.classList = {
        add(c) { const s = new Set(self.className.split(/\s+/).filter(Boolean)); s.add(c); self.className = [...s].join(' '); },
        remove(c) { self.className = self.className.split(/\s+/).filter(x => x && x !== c).join(' '); },
        contains(c) { return self.className.split(/\s+/).includes(c); }
      };
    }
    get id() { return this._id; }
    set id(v) { if (this._id) byId.delete(this._id); this._id = v; if (v) byId.set(v, this); }
    set innerHTML(v) { throw new Error('the kit must not write innerHTML'); }
    setAttribute(k, v) { this.attrs[k] = String(v); }
    getAttribute(k) { return k in this.attrs ? this.attrs[k] : null; }
    hasAttribute(k) { return k in this.attrs; }
    removeAttribute(k) { delete this.attrs[k]; }
    appendChild(c) { c.parentNode = this; this.children.push(c); return c; }
    removeChild(c) { this.children = this.children.filter(x => x !== c); c.parentNode = null; return c; }
    addEventListener(t, fn) { (this.listeners[t] = this.listeners[t] || []).push(fn); }
    removeEventListener(t, fn) { this.listeners[t] = (this.listeners[t] || []).filter(f => f !== fn); }
    fire(t, ev = {}) {
      ev.type = t; ev.target = ev.target || this; ev.prevented = false;
      ev.preventDefault = () => { ev.prevented = true; }; ev.stopPropagation = () => {};
      (this.listeners[t] || []).slice().forEach(fn => fn(ev));
      return ev;
    }
    count(t) { return (this.listeners[t] || []).length; }
    focus() { this.focused++; }
    setPointerCapture(id) { this.captured = id; }
    releasePointerCapture() { this.captured = null; }
    getBoundingClientRect() { return this.rect || { left: 0, top: 0, width: 0, height: 0 }; }
    find(pred) {
      for (const c of this.children) { if (pred(c)) return c; const d = c.find(pred); if (d) return d; }
      return null;
    }
    all(pred, out = []) { for (const c of this.children) { if (pred(c)) out.push(c); c.all(pred, out); } return out; }
  }
  const document = new El('#document');
  document.body = new El('body');
  document.documentElement = new El('html');
  document.createElement = (tag) => new El(tag);
  document.getElementById = (id) => byId.get(id) || null;
  return { document, El };
}

/* A media query the suite can flip, as the OS would. */
function fakeMedia(initial) {
  const mq = { matches: initial, fns: [], addEventListener(t, fn) { mq.fns.push(fn); } };
  return { mq, flip(v) { mq.matches = v; mq.fns.forEach(fn => fn({ matches: v })); } };
}

function load(mutate, { reduced = false } = {}) {
  let src = KIT;
  if (mutate) { const o = mutate(src); if (o === src) throw new Error('mutant changed nothing'); src = o; }
  const dom = fakeDom();
  const media = fakeMedia(reduced);
  const ctx = { document: dom.document, matchMedia: () => media.mq };
  ctx.window = ctx; vm.createContext(ctx);
  vm.runInContext(src, ctx);
  return { S: ctx.SimKit, dom, media };
}

const near = (a, b, e = 1e-9) => Math.abs(a - b) < e;
const part = (wrap, name) => wrap.find(n => n.attrs['data-sim-part'] === name);

function check(mutate) {
  const bad = [];
  const ok = (c, m) => { if (!c) bad.push(m); };
  let env;
  try { env = load(mutate); } catch (e) { return ['the module did not load: ' + e.message]; }
  const { S, dom, media } = env;
  const doc = dom.document;

  try {
    /* 1. numbers ------------------------------------------------------- */
    ok(S.clamp(5, 0, 3) === 3 && S.clamp(-1, 0, 3) === 0 && S.clamp(2, 0, 3) === 2, 'clamp holds a value between its ends');
    ok(S.clamp(9, undefined, 3) === 3 && S.clamp(-9, 0, undefined) === 0 && S.clamp(9, 0, undefined) === 9, 'clamp: a side left out is open');
    ok(S.roundTo(0.1 + 0.2, 0.1) === 0.3, 'roundTo(0.1 + 0.2, 0.1) is 0.3, got ' + S.roundTo(0.1 + 0.2, 0.1));
    ok(S.roundTo(1.005, 0.01) === 1 || S.roundTo(1.005, 0.01) === 1.01, 'roundTo gives two places for step 0.01');
    ok(S.roundTo(7, 0) === 7 && S.roundTo(7.3, 0.5) === 7.5 && S.roundTo(-7.3, 0.5) === -7.5, 'roundTo: halves, negatives, and a zero step changes nothing');
    ok(S.roundTo(3 * 1.1, 1.1) === 3.3, 'roundTo(3 * 1.1, 1.1) is 3.3');
    ok(S.snapTo(37, 25, 0) === 25, 'snapTo(37, 25, 0) is 25, got ' + S.snapTo(37, 25, 0));
    ok(S.snapTo(38, 25, 0) === 50 && S.snapTo(37, 25, 10) === 35 && S.snapTo(47.6, 25, 10) === 60, 'snapTo counts from its origin');
    ok(S.snapTo(0.35, 0.1, 0.05) === 0.35 && S.snapTo(0.31, 0.1, 0.05) === 0.35, 'snapTo keeps decimals clean off a decimal origin');
    ok(S.snapTo(12, 5) === 10, 'snapTo with no origin counts from 0');
    const N = { step: 1, big: 10, min: 0, max: 100 };
    ok(S.nudge(5, 'ArrowRight', false, N) === 6, "nudge(5, 'ArrowRight') is 6");
    ok(S.nudge(5, 'ArrowRight', true, N) === 15, "nudge with Shift is 15");
    ok(S.nudge(5, 'End', false, N) === 100 && S.nudge(5, 'Home', false, N) === 0, 'End is 100 and Home is 0');
    ok(S.nudge(95, 'ArrowRight', true, N) === 100 && S.nudge(100, 'ArrowUp', false, N) === 100, 'nudge stops at 100');
    ok(S.nudge(3, 'ArrowLeft', true, N) === 0 && S.nudge(5, 'ArrowDown', false, N) === 4, 'Left and Down go down, and stop at 0');
    ok(S.nudge(50, 'PageUp', false, N) === 60 && S.nudge(50, 'PageDown', false, N) === 40, 'PageUp and PageDown move by the big step');
    ok(S.nudge(5, 'a', false, N) === null && S.nudge(5, 'Enter', false, N) === null, 'a key that moves nothing gives null');
    ok(S.nudge(0.1, 'ArrowRight', false, { step: 0.1 }) === 0.2 && S.nudge(0.7, 'ArrowRight', false, { step: 0.1 }) === 0.8, 'nudge by 0.1 leaves no float noise');
    ok(S.nudge(5, 'End', false, { step: 1 }) === 5 && S.nudge(5, 'ArrowRight', false, {}) === 6, 'no bound: End stays, and the default step is 1');

    /* 2. fixedStepper -------------------------------------------------- */
    let st = S.fixedStepper({ dt: 1 / 60 });
    let r = st.advance(3 / 60, 1);
    ok(r.steps === 3 && r.alpha === 0, 'dt 1/60, advance(3/60, 1) is 3 steps, alpha 0; got ' + r.steps + ', ' + r.alpha);
    // 0.3 / 0.1 and 0.7 / 0.1 are 2.9999999999999996 and 6.999999999999999: the epsilon's cases
    r = S.fixedStepper({ dt: 0.1, maxFrame: 1 }).advance(0.3, 1);
    ok(r.steps === 3 && r.alpha === 0, 'dt 0.1, advance(0.3, 1) is 3 steps, alpha 0; got ' + r.steps + ', ' + r.alpha);
    r = S.fixedStepper({ dt: 0.1, maxFrame: 1 }).advance(0.7, 1);
    ok(r.steps === 7 && r.alpha === 0, 'dt 0.1, advance(0.7, 1) is 7 steps; got ' + r.steps);
    st = S.fixedStepper({ dt: 0.01 });
    r = st.advance(0.035, 1);
    ok(r.steps === 3 && near(r.alpha, 0.5), 'dt 0.01, advance(0.035, 1) is 3 steps, alpha 0.5; got ' + r.steps + ', ' + r.alpha);
    r = st.advance(0.005, 1);
    ok(r.steps === 1 && r.alpha === 0, 'the half step left over is spent by the next frame');
    st = S.fixedStepper({ dt: 0.01 });
    r = st.advance(0.035, 2);
    ok(r.steps === 7 && near(r.alpha, 0), 'advance(0.035, 2) is 7 steps; got ' + r.steps);
    st = S.fixedStepper({ dt: 0.01, maxFrame: 0.1 });
    r = st.advance(5, 1);
    ok(r.steps === 10, 'a 5 second gap with maxFrame 0.1 is 10 steps; got ' + r.steps);
    r = S.fixedStepper({ dt: 0.01, maxFrame: 0.1 }).advance(5, 4);
    ok(r.steps === 40, 'the clamp is on wall time, so 4x after a gap is 40 steps; got ' + r.steps);
    st = S.fixedStepper({ dt: 1 / 120 });
    let total = 0;
    for (let i = 0; i < 600; i++) total += st.advance(1 / 60, 1).steps;
    ok(total === 1200, '600 frames of 1/60 at dt 1/120 are exactly 1200 steps; got ' + total);
    st = S.fixedStepper({ dt: 1 / 120 });
    total = 0;
    for (let i = 0; i < 480; i++) total += st.advance(1 / 60, 0.25).steps;
    ok(total === 240, 'at 0.25x, 480 frames are exactly 240 steps; got ' + total);
    st = S.fixedStepper({ dt: 0.01 });
    ok(st.advance(-1, 1).steps === 0 && st.advance(NaN, 1).steps === 0 && st.advance(0.05, 0).steps === 0, 'a negative gap, NaN and speed 0 take no step');
    st.advance(0.005, 1);
    ok(near(st.pending(), 0.005), 'pending() is the time not yet stepped');
    st.reset();
    ok(st.pending() === 0 && st.advance(0.01, 1).steps === 1, 'reset() forgets the remainder');
    st = S.fixedStepper();
    ok(near(st.dt, 1 / 120) && st.maxFrame === 0.1, 'defaults: dt 1/120, maxFrame 0.1');

    /* 3. motion -------------------------------------------------------- */
    ok(S.motion.reduced() === false, 'motion.reduced() reads the media query (not reduced)');
    const seen = [];
    const off = S.motion.onChange(v => seen.push(v));
    S.motion._force(true);
    ok(S.motion.reduced() === true, 'motion._force(true) is honoured');
    S.motion._force(false);
    ok(S.motion.reduced() === false, 'motion._force(false) is honoured');
    S.motion._force(null);
    ok(seen.join() === 'true,false', 'onChange hears a forced change and not a null that changes nothing: ' + seen.join());
    media.flip(true);
    ok(S.motion.reduced() === true && seen.join() === 'true,false,true', 'a change of the OS setting is read live and heard');
    S.motion._force(false);
    ok(S.motion.reduced() === false, '_force(false) wins over a reducing OS');
    S.motion._force(null);
    ok(S.motion.reduced() === true, '_force(null) goes back to the media query');
    off();
    media.flip(false);
    ok(seen.length === 5, 'the off function stops the listener: ' + seen.length);
    ok(load(null, { reduced: true }).S.motion.reduced() === true, 'a page opened under reduced motion says so at once');

    /* 4. drag: a two-axis handle in an svg ------------------------------ */
    const svg = doc.createElement('svg');
    // the svg is drawn at half size, 100px in and 50px down: client = user / 2 + (100, 50)
    svg.getScreenCTM = () => ({ inverse: () => ({ a: 2, b: 0, c: 0, d: 2, e: -200, f: -100 }) });
    const bob = doc.createElement('circle');
    bob.ownerSVGElement = svg;
    let pos = { x: 300, y: 200 };
    const log = [];
    const d = S.drag(bob, {
      position: () => pos, bounds: { minX: 0, maxX: 900, minY: 0, maxY: 600 }, label: 'Bob',
      onStart: p => log.push(['start', p.x, p.y]),
      onMove: p => { pos = { x: p.x, y: p.y }; log.push(['move', p.x, p.y, p.dx, p.dy]); },
      onEnd: p => log.push(['end', p.x, p.y]),
      onCancel: p => log.push(['cancel', p.x, p.y]),
      valueText: p => p.x + ', ' + p.y
    });
    ok(bob.attrs.role === 'button' && bob.attrs['aria-roledescription'] === 'draggable', 'a two-axis handle is a button described as draggable');
    ok(bob.attrs.tabindex === '0' && bob.style.touchAction === 'none' && bob.classList.contains('sim-drag'), 'tabindex 0, touch-action none, class sim-drag');
    const note = doc.getElementById(bob.attrs['aria-describedby']);
    ok(note && /arrow keys/i.test(note.textContent) && /Shift/.test(note.textContent), 'its description names the keys');
    ok(bob.attrs['aria-label'] === 'Bob: 300, 200', 'its name carries valueText: ' + bob.attrs['aria-label']);
    // grabbed 10 user units right of and below its centre: client (255, 155) is user (310, 210)
    bob.fire('pointerdown', { pointerId: 7, button: 0, clientX: 255, clientY: 155 });
    ok(d.dragging === true && bob.captured === 7 && bob.classList.contains('sim-dragging'), 'pointerdown captures the pointer and marks the drag');
    ok(log[0].join() === 'start,300,200', 'onStart gives where the handle is, not where the pointer is: ' + log[0]);
    bob.fire('pointermove', { pointerId: 7, clientX: 305, clientY: 180 });
    ok(log[1].join() === 'move,400,250,100,50', 'the grab offset is kept and the point is in svg units: ' + log[1]);
    bob.fire('pointermove', { pointerId: 9, clientX: 0, clientY: 0 });
    ok(log.length === 2, 'another pointer does not move it');
    bob.fire('pointermove', { pointerId: 7, clientX: 900, clientY: -400 });
    ok(log[2].join() === 'move,900,0,600,-200', 'the bounds hold it: ' + log[2]);
    bob.fire('pointerup', { pointerId: 7, clientX: 355, clientY: 205 });
    ok(log[3].join() === 'move,900,0,600,-200' || log[3].join() === 'end,500,300', 'pointerup ends at the last point: ' + log[3]);
    ok(log[log.length - 1].join() === 'end,500,300' && d.dragging === false && bob.captured === null, 'onEnd, capture released, dragging false');
    pos = { x: 500, y: 300 };
    // Escape mid-drag puts it back
    log.length = 0;
    bob.fire('pointerdown', { pointerId: 1, button: 0, clientX: 350, clientY: 200 });
    bob.fire('pointermove', { pointerId: 1, clientX: 400, clientY: 260 });
    ok(pos.x === 600 && pos.y === 420, 'dragged to 600, 420: ' + pos.x + ', ' + pos.y);
    const esc = doc.fire('keydown', { key: 'Escape' });
    ok(pos.x === 500 && pos.y === 300, 'Escape restores the start: ' + pos.x + ', ' + pos.y);
    ok(log[log.length - 1].join() === 'cancel,500,300' && esc.prevented && d.dragging === false, 'onCancel is called and the drag is over');
    ok(doc.count('keydown') === 0, 'the Escape listener is taken off the document');
    bob.fire('pointermove', { pointerId: 1, clientX: 800, clientY: 300 });
    ok(pos.x === 500, 'a move after the cancel does nothing');
    // a right button never starts a drag
    bob.fire('pointerdown', { pointerId: 2, button: 2, clientX: 350, clientY: 200 });
    ok(d.dragging === false, 'a right button does not start a drag');
    // keys are spatial
    log.length = 0;
    let ev = bob.fire('keydown', { key: 'ArrowRight' });
    ok(pos.x === 510 && pos.y === 300 && ev.prevented, 'ArrowRight moves +x by keyboardStep 10');
    bob.fire('keydown', { key: 'ArrowDown' });
    ok(pos.x === 510 && pos.y === 310, 'ArrowDown moves +y (down the screen)');
    bob.fire('keydown', { key: 'ArrowUp', shiftKey: true });
    ok(pos.y === 260, 'Shift+ArrowUp moves -y by keyboardBig 50: ' + pos.y);
    bob.fire('keydown', { key: 'PageDown' });
    ok(pos.y === 310, 'PageDown moves down by the big step: ' + pos.y);
    bob.fire('keydown', { key: 'End' });
    ok(pos.x === 900, 'End goes to the right bound');
    bob.fire('keydown', { key: 'Home' });
    ok(pos.x === 0, 'Home goes to the left bound');
    ev = bob.fire('keydown', { key: 'a' });
    ok(!ev.prevented, 'a letter is left alone');
    ev = bob.fire('keydown', { key: 'ArrowRight', ctrlKey: true });
    ok(!ev.prevented && pos.x === 0, 'Ctrl+arrow is left to the browser');
    ok(bob.attrs['aria-label'] === 'Bob: 0, 310', 'the name follows the handle: ' + bob.attrs['aria-label']);
    d.setValueText('at the wall');
    ok(bob.attrs['aria-label'] === 'Bob: at the wall', 'setValueText');
    d.destroy();
    ok(bob.count('pointerdown') === 0 && bob.count('keydown') === 0, 'destroy removes its listeners');

    /* 5. drag: one axis, snapped, measured from an element -------------- */
    const track = doc.createElement('div');
    track.rect = { left: 40, top: 10, width: 450, height: 300 };
    const knob = doc.createElement('div');
    const moves = [], nudges = [];
    const d2 = S.drag(knob, {
      coords: 'element', frame: track, logical: { w: 900, h: 600 }, axis: 'x', snap: 25,
      bounds: () => ({ minX: 0, maxX: 800 }), keyboardStep: 25, keyboardBig: 100,
      onMove: p => moves.push([p.x, p.y]), onNudge: (dx, dy, e, p) => nudges.push([dx, dy, p.x]),
      valueText: p => p.x + ' cm'
    });
    ok(knob.attrs.role === 'slider' && knob.attrs['aria-orientation'] === 'horizontal', 'a one-axis handle is a slider');
    ok(knob.attrs['aria-valuemin'] === '0' && knob.attrs['aria-valuemax'] === '800' && knob.attrs['aria-valuenow'] === '0', 'aria-valuemin, max and now');
    ok(knob.attrs['aria-valuetext'] === '0 cm' && !('aria-describedby' in knob.attrs), 'aria-valuetext from valueText');
    d2.setPosition({ x: 100, y: 50 });
    ok(knob.attrs['aria-valuenow'] === '100', 'setPosition tells the kit where the sim put it');
    // pointer at client (140, 60) is logical (200, 100): grab offset (100, 50)
    knob.fire('pointerdown', { pointerId: 3, button: 0, clientX: 140, clientY: 60 });
    knob.fire('pointermove', { pointerId: 3, clientX: 208, clientY: 200 });   // logical x 336, less 100 is 236, snapped 225
    ok(moves[0].join() === '225,50', 'element space scaled to the logical size, y locked, x snapped to 25: ' + moves[0]);
    knob.fire('pointermove', { pointerId: 3, clientX: 2000, clientY: 0 });
    ok(moves[1].join() === '800,50', 'a bounds function is read: ' + moves[1]);
    knob.fire('pointercancel', { pointerId: 3 });
    ok(moves[2].join() === '100,50' && d2.dragging === false, 'a cancelled pointer puts it back: ' + moves[2]);
    knob.fire('keydown', { key: 'ArrowUp' });
    ok(nudges[0].join() === '25,0,125', 'on an x-only handle ArrowUp is ArrowRight, and onNudge is used: ' + nudges[0]);
    knob.fire('keydown', { key: 'PageUp' });
    ok(nudges[1].join() === '100,0,225', 'PageUp is +big along x: ' + nudges[1]);
    ok(moves.length === 3 && knob.attrs['aria-valuenow'] === '225' && knob.attrs['aria-valuetext'] === '225 cm', 'onMove is not also called for a key; aria follows');
    d2.cancel();
    ok(moves.length === 3, 'cancel() with no drag under way does nothing');
    // a vertical one
    const lift = doc.createElement('div');
    let ly = 100;
    S.drag(lift, { coords: 'client', axis: 'y', position: () => ({ x: 0, y: ly }), bounds: { minY: 0, maxY: 300 }, onMove: p => { ly = p.y; } });
    ok(lift.attrs['aria-orientation'] === 'vertical' && lift.attrs['aria-valuemax'] === '300', 'a y-only handle is a vertical slider');
    lift.fire('keydown', { key: 'ArrowUp' });
    ok(ly === 90, 'ArrowUp moves it up the screen (-y): ' + ly);
    const lr = lift.fire('keydown', { key: 'ArrowRight' });
    ok(ly === 90 && !lr.prevented, 'ArrowRight does nothing on a y-only handle');
    lift.fire('keydown', { key: 'End' });
    ok(ly === 300, 'End goes to the far bound of y');

    /* 6. controls ------------------------------------------------------ */
    const host = doc.createElement('div');
    const inputs = [];
    const panel = S.controls(host, [
      { type: 'slider', id: 'length', label: 'Length', min: 0.1, max: 2, step: 0.05, value: 1, unit: 'm', hint: 'Of the string.', ticks: [0.5, 1, 1.5], onInput: v => inputs.push(v) },
      { type: 'stepper', id: 'bobs', label: 'Bobs', min: 1, max: 3, step: 1, value: 1 },
      { type: 'group', legend: 'Display', controls: [
        { type: 'toggle', id: 'trail', label: 'Show the trail', value: true },
        { type: 'choice', id: 'planet', label: 'Gravity', options: [{ value: 9.81, label: 'Earth' }, { value: 1.62, label: 'Moon' }], value: 1.62 }
      ] },
      { type: 'button', id: 'release', label: 'Release', onClick: () => inputs.push('click') }
    ], { legend: 'Pendulum' });
    ok(panel.el.parentNode === host && panel.el.tagName === 'fieldset' && panel.el.children[0].textContent === 'Pendulum', 'a legend makes the panel a fieldset');
    const wraps = panel.el.all(n => 'data-sim-control' in n.attrs);
    ok(wraps.map(n => n.attrs['data-sim-control']).join() === 'length,bobs,trail,planet,release', 'every control carries data-sim-control, in order');
    ok(JSON.stringify(panel.values()) === JSON.stringify({ length: 1, bobs: 1, trail: true, planet: 1.62 }), 'values() has every control but the button: ' + JSON.stringify(panel.values()));
    ok(!('release' in panel.values()) && Object.keys(panel.values()).length === 4, 'the button is not a key of values()');
    const lw = panel.control('length');
    const range = part(lw, 'input'), out = part(lw, 'output');
    ok(range.type === 'range' && range.min === '0.1' && range.max === '2' && range.step === '0.05' && range.value === '1', 'the slider is a native range with min, max, step and value');
    ok(range.attrs['aria-valuetext'] === '1.00 m' && out.textContent === '1.00 m', 'aria-valuetext and the output are the formatted value and unit: ' + range.attrs['aria-valuetext']);
    const hint = doc.getElementById(range.attrs['aria-describedby']);
    ok(hint && hint.textContent === 'Of the string.', 'aria-describedby is the hint');
    const label = lw.find(n => n.tagName === 'label');
    ok(label.htmlFor === range.id && label.textContent === 'Length', 'the label is for the input');
    ok(doc.getElementById(range.attrs.list).children.length === 3, 'ticks become a datalist');
    const heard = [];
    const offChange = panel.onChange((id, v, all) => heard.push([id, v, all.length]));
    // the teacher drags the slider
    range.value = '1.35'; range.fire('input');
    ok(panel.get('length') === 1.35 && inputs[0] === 1.35 && heard[0].join() === 'length,1.35,1.35', 'an input event updates the value, calls onInput and onChange');
    ok(range.attrs['aria-valuetext'] === '1.35 m', 'aria-valuetext follows: ' + range.attrs['aria-valuetext']);
    // set clamps, snaps, and can be silent
    panel.set('length', 99);
    ok(panel.get('length') === 2 && range.value === '2', 'set() clamps to max: ' + panel.get('length'));
    panel.set('length', 0.33);
    ok(panel.get('length') === 0.35, 'set() rounds to the step, counted from min: ' + panel.get('length'));
    panel.set('length', 'x');
    ok(panel.get('length') === 0.1, 'set() with a non-number goes to min: ' + panel.get('length'));
    let n = heard.length;
    panel.set('length', 1.5, { silent: true });
    ok(panel.get('length') === 1.5 && heard.length === n && out.textContent === '1.50 m', 'a silent set() moves the control and tells nobody');
    panel.set('length', 1.5);
    ok(heard.length === n, 'setting the value it already has tells nobody');
    // stepper
    const bw = panel.control('bobs');
    const minus = part(bw, 'minus'), plus = part(bw, 'plus');
    ok(minus.disabled === true && plus.disabled === false && part(bw, 'output').textContent === '1', 'the stepper opens at 1 with minus disabled');
    ok(minus.attrs['aria-label'] === 'Decrease Bobs' && plus.attrs['aria-label'] === 'Increase Bobs', 'the stepper buttons are named');
    plus.fire('click'); plus.fire('click'); plus.fire('click');
    ok(panel.get('bobs') === 3 && plus.disabled === true && minus.disabled === false, 'plus stops at max and is disabled there');
    ok(heard.filter(h => h[0] === 'bobs').length === 2, 'a press at the end changes nothing and tells nobody');
    // toggle and choice
    const check = part(panel.control('trail'), 'input');
    check.checked = false; check.fire('change');
    ok(panel.get('trail') === false && heard[heard.length - 1][0] === 'trail', 'the toggle reads its checkbox');
    const radios = panel.control('planet').all(x => x.attrs['data-sim-part'] === 'option');
    ok(radios.length === 2 && radios[1].checked && !radios[0].checked && radios[0].name === radios[1].name, 'the choice is a radio group opened on its value');
    panel.set('planet', 9.81);
    ok(panel.get('planet') === 9.81 && radios[0].checked && !radios[1].checked, 'set() on a choice gives the option\'s own value back');
    panel.set('planet', 3.7);
    ok(panel.get('planet') === 9.81, 'a value that is not an option changes nothing');
    // button
    part(panel.control('release'), 'button').fire('click');
    ok(inputs[inputs.length - 1] === 'click' && panel.get('release') === undefined, 'a button calls onClick and has no value');
    // setValues
    panel.setValues({ length: 0.5, trail: true, nope: 1 }, { silent: true });
    ok(panel.get('length') === 0.5 && panel.get('trail') === true, 'setValues sets what it knows and skips what it does not');
    // disable with a reason
    panel.disable(['length', 'bobs'], true, 'Pause to change this.');
    const why = lw.find(x => x.className === 'sim-why');
    ok(range.disabled === true && why.hidden === false && why.textContent === 'Pause to change this.', 'disable greys the control and says why');
    ok(range.attrs['aria-describedby'] === hint.id + ' ' + why.id, 'the reason joins aria-describedby');
    ok(minus.disabled && plus.disabled && lw.classList.contains('sim-disabled'), 'both stepper buttons are disabled');
    panel.disable('length', false);
    panel.disable('bobs', false);
    ok(range.disabled === false && why.hidden === true && range.attrs['aria-describedby'] === hint.id, 'enable takes the reason away again');
    ok(minus.disabled === false && plus.disabled === true, 'an enabled stepper at max still has plus disabled');
    // errors
    let threw = '';
    try { S.controls(null, [{ type: 'toggle', id: 'a', label: 'A' }, { type: 'toggle', id: 'a', label: 'B' }]); } catch (e) { threw = e.message; }
    ok(/share the id/.test(threw), 'two controls with one id throw');
    threw = '';
    try { S.controls(null, [{ type: 'dial', id: 'a' }]); } catch (e) { threw = e.message; }
    ok(/unknown control type/.test(threw), 'an unknown type throws');
    threw = '';
    try { panel.get('nope'); } catch (e) { threw = e.message; }
    ok(/no control/.test(threw), 'get() of an unknown id throws');
    ok(S.controls(null, []).el.tagName === 'div', 'no legend: the panel is a div, and no container is fine');
    // a format function and no unit
    const p2 = S.controls(null, [{ type: 'slider', id: 'angle', label: 'Angle', min: -90, max: 90, step: 5, value: 12, format: v => v + '°' }]);
    ok(p2.get('angle') === 10 && part(p2.control('angle'), 'input').attrs['aria-valuetext'] === '10°', 'format() is used, and the opening value is snapped: ' + p2.get('angle'));
    offChange();
    n = heard.length;
    panel.set('length', 1);
    ok(heard.length === n, 'the off function stops onChange');
    panel.destroy();
    ok(host.children.length === 0 && range.count('input') === 0, 'destroy removes the panel and its listeners');
  } catch (e) {
    bad.push('threw: ' + (e && e.stack ? e.stack.split('\n').slice(0, 3).join(' | ') : e));
  }
  return bad;
}

const MUTANTS = [
  ['fixedStepper: the epsilon dropped', s => s.replace('Math.floor(acc / dt + EPS)', 'Math.floor(acc / dt)')],
  ['fixedStepper: the maxFrame clamp dropped', s => s.replace('if (wall > maxFrame) wall = maxFrame;', '')],
  ['fixedStepper: the clamp after the speed', s => s.replace('acc += wall * sp;', 'acc += Math.min(wall * sp, maxFrame);')],
  ['fixedStepper: the remainder thrown away', s => s.replace('acc -= steps * dt;', 'acc = 0;')],
  ['fixedStepper: reset does nothing', s => s.replace('reset: function () { acc = 0; }', 'reset: function () {}')],
  ['roundTo: float noise left in', s => s.replace('return tidy(Math.round(v / step) * step, decimals(step));', 'return Math.round(v / step) * step;')],
  ['snapTo: the origin ignored', s => s.replace('tidy(o + Math.round((v - o) / step) * step,', 'tidy(Math.round(v / step) * step,')],
  ['snapTo: floors', s => s.replace('o + Math.round((v - o) / step) * step', 'o + Math.floor((v - o) / step) * step')],
  ['nudge: no clamp', s => s.replace('return clamp(next, hasMin ? o.min : undefined, hasMax ? o.max : undefined);', 'return next;')],
  ['nudge: Shift ignored', s => s.replace('var by = shift ? big : step;', 'var by = step;')],
  ['nudge: every key moves', s => s.replace("else if (key === 'End') next = hasMax ? o.max : value;\n    else return null;", "else next = hasMax ? o.max : value;")],
  ['motion: _force ignored', s => s.replace('if (forced !== null) return forced;', '')],
  ['motion: the OS change not heard', s => s.replace("if (m.addEventListener) m.addEventListener('change', emit);", '')],
  ['drag: the grab offset dropped', s => s.replace('grabX: pt.x - start.x, grabY: pt.y - start.y', 'grabX: 0, grabY: 0')],
  ['drag: client pixels, not svg units', s => s.replace("if (coords === 'svg' && svg && svg.getScreenCTM) {", 'if (false) {')],
  ['drag: the bounds dropped', s => s.replace("if (o.axis !== 'y') x = clamp(x, b.minX, b.maxX);", '')],
  ['drag: the axis lock dropped', s => s.replace("if (o.axis === 'x') y = start.y;", '')],
  ['drag: no snap', s => s.replace("if (s.x > 0 && o.axis !== 'y') x = snapTo(x, s.x, s.originX);", '')],
  ['drag: Escape does not put it back', s => s.replace('if (o.onMove) o.onMove(p, ev || null);\n      if (o.onCancel)', 'if (o.onCancel)')],
  ['drag: the Escape listener left on the document', s => s.replace("doc.removeEventListener('keydown', onDocKey, true);", '')],
  ['drag: any pointer moves it', s => s.replace('if (!active || ev.pointerId !== active.id) return;\n      var pt = toSpace(ev);\n      var p = constrain(pt.x - active.grabX', 'if (!active) return;\n      var pt = toSpace(ev);\n      var p = constrain(pt.x - active.grabX')],
  ['drag: ArrowDown moves up', s => s.replace("nudge(y, k === 'ArrowDown' ? 'ArrowUp' : 'ArrowDown', ev.shiftKey, ny)", 'nudge(y, k, ev.shiftKey, ny)')],
  ['drag: the logical size ignored', s => s.replace('px *= o.logical.w / r.width;', '')],
  ['drag: a slider with no orientation or value', s => s.replace("el.setAttribute('aria-valuenow', String(tidy(o.axis === 'x' ? p.x : p.y, 3)));", '')],
  ['controls: set() does not clamp', s => s.replace('return clamp(snapTo(n, step, min), min, max);', 'return snapTo(n, step, min);')],
  ['controls: set() does not snap', s => s.replace('return clamp(snapTo(n, step, min), min, max);', 'return clamp(n, min, max);')],
  ['controls: silent is not silent', s => s.replace('if (silent) return;', '')],
  ['controls: no aria-valuetext', s => s.replace("input.setAttribute('aria-valuetext', t);", '')],
  ['controls: the unit left off', s => s.replace("return String(f(v)) + (spec.unit ? ' ' + spec.unit : '');", 'return String(f(v));')],
  ['controls: a button has a value', s => s.replace('wrap: wrap, hasValue: false,', 'wrap: wrap, hasValue: true,')],
  ['controls: a repeated id is accepted', s => s.replace("if (items[id]) throw new Error('SimKit.controls: two controls share the id \"' + id + '\"');", '')],
  ['controls: the stepper runs past its end', s => s.replace('plus.disabled = !enabled || value >= n.max;', 'plus.disabled = !enabled;')],
  ['controls: disable gives no reason', s => s.replace("it.why(on ? '' : (why || ''));", "it.why('');")],
  ['controls: a choice takes any value', s => s.replace('if (!pick(v)) pick(keep);', 'pick(v);')],
  ['controls: destroy leaves its listeners', s => s.replace('cleanup.forEach(function (off) { off(); });', '')]
];

let failed = 0;
const base = check();
if (base.length) { failed++; base.forEach(m => console.log('  FAIL ' + m)); }
else console.log('  ok  sim-kit cases');

// The kit builds with createElement and textContent only: no markup string anywhere in it.
// (The stand-in document above also throws if innerHTML is ever written.)
const code = KIT.replace(/\/\*[\s\S]*?\*\//g, '');
if (/innerHTML|outerHTML|insertAdjacentHTML|document\.write/.test(code)) { failed++; console.log('  FAIL the kit names a markup sink'); }
else console.log('  ok  no innerHTML, outerHTML, insertAdjacentHTML or document.write in the kit');
if (/localStorage|sessionStorage|indexedDB|fetch\(|XMLHttpRequest/.test(code)) { failed++; console.log('  FAIL the kit names storage or the network'); }
else console.log('  ok  no storage and no network call in the kit');
// Reported, not asserted: the spec's target for the whole kit is 40,000 bytes, and part (a) with
// its header is most of that already, so parts (b) and (c) will pass it. See BACKLOG.md.
console.log('  note the kit is ' + Buffer.byteLength(KIT) + ' bytes with comments, ' + Buffer.byteLength(code) + ' without');

for (const [name, m] of MUTANTS) {
  const bad = check(m);
  if (bad.length) console.log('  ok  mutant caught: ' + name);
  else { failed++; console.log('  FAIL mutant survived: ' + name); }
}
console.log(failed ? `${failed} FAILED` : 'sim-kit: all passed');
process.exit(failed ? 1 : 0);
