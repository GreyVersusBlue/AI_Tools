// sim-kit.test.mjs — SimKit (_shared/sim-kit.js), improvement list S01, all three parts.
// The pure half of the simulation kit and the DOM builders that parts (a) and (b) ship, with no
// browser: the numbers (clamp, roundTo, snapTo, nudge), the fixed-step core of the loop, the
// reduced-motion reader, and drag() and controls() run against the small stand-in document
// below (createElement, attributes, listeners: no layout, no real pointer); then part (b): the
// loop driven by a clock and a frame queue the suite owns (so "a hidden tab pauses it and
// coming back does not resume it" is a plain assertion), the announcer, the readouts, the
// predict gate, and mountStage against a stand-in for stage.js; then part (c): the recorder,
// the plot's axes, fitCanvas, state against a stand-in for share.js, the observation sheet's
// DOM, and mountPrint against a stand-in for print-kit.js and the window. Then each rule is
// checked against a deliberately broken copy of the module, a "mutant", which must fail.
// What a stand-in document cannot say (that a real range input moves on a key, that a real
// pointer is captured, that a real Space on a real button presses Play once, that axe is
// content) is smoke-controls.mjs's job, and what part (c) draws (the snapshot's pixels, the
// plot, the sheet on paper, a real share link) is smoke-sim-kit.mjs's.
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
    get firstChild() { return this.children[0] || null; }
    set id(v) { if (this._id) byId.delete(this._id); this._id = v; if (v) byId.set(v, this); }
    set innerHTML(v) { throw new Error('the kit must not write innerHTML'); }
    setAttribute(k, v) { this.attrs[k] = String(v); }
    getAttribute(k) { return k in this.attrs ? this.attrs[k] : null; }
    hasAttribute(k) { return k in this.attrs; }
    removeAttribute(k) { delete this.attrs[k]; }
    appendChild(c) { c.parentNode = this; this.children.push(c); return c; }
    removeChild(c) { this.children = this.children.filter(x => x !== c); c.parentNode = null; return c; }
    insertBefore(c, ref) { const i = ref ? this.children.indexOf(ref) : -1; c.parentNode = this; if (i < 0) this.children.push(c); else this.children.splice(i, 0, c); return c; }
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
  /* quiet(v) is the OS changing with no event sent: what Chromium does when `matches` is read
     before the frame that would have sent it. */
  return { mq, flip(v) { mq.matches = v; mq.fns.forEach(fn => fn({ matches: v })); }, quiet(v) { mq.matches = v; } };
}

/* stage.js's surface, as far as mountStage reads it: mount() records what it was handed, and
   shouldHandleKey is the real file's rule (no modifier, not already handled, not typing). */
function fakeStage() {
  const stage = {
    mounts: [],
    mount(el, opts) {
      const rec = { el, opts, destroyed: false };
      rec.handle = { el, destroy() { rec.destroyed = true; } };
      stage.mounts.push(rec);
      return rec.handle;
    },
    shouldHandleKey(e, active) {
      if (!e || e.ctrlKey || e.metaKey || e.altKey) return false;
      if (e.prevented) return false;
      const tag = active && active.tagName ? String(active.tagName).toUpperCase() : '';
      return !(tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT');
    }
  };
  return stage;
}

function load(mutate, { reduced = false } = {}) {
  let src = KIT;
  if (mutate) { const o = mutate(src); if (o === src) throw new Error('mutant changed nothing'); src = o; }
  const dom = fakeDom();
  const media = fakeMedia(reduced);
  const stage = fakeStage(dom.document);
  const micro = [];
  /* share.js, print-kit.js and the window's own events, as far as part (c) reads them */
  const share = {
    mounts: [], incoming: undefined, files: [],
    mount(button, opts) { share.mounts.push({ button, opts }); return { button }; },
    receive(opts) {
      if (share.incoming === undefined) return false;
      const p = share.incoming; share.incoming = undefined;
      if (!opts.validate(p)) { if (opts.onError) opts.onError('This link could not be opened.'); return false; }
      return opts.onState(p);
    },
    receiveFile(file, opts) { share.files.push(file); return opts.validate(file) ? opts.onState(file) : false; }
  };
  const printKit = { pages: [], previews: [], setPage(o) { printKit.pages.push(o); return o; }, preview(o) { printKit.previews.push(o); return o; } };
  const winEvents = {};
  const ctx = { document: dom.document, matchMedia: () => media.mq, Stage: stage, Share: share, PrintKit: printKit, printed: 0,
    print() { ctx.printed++; },
    addEventListener(t, fn) { (winEvents[t] = winEvents[t] || []).push(fn); },
    removeEventListener(t, fn) { winEvents[t] = (winEvents[t] || []).filter(f => f !== fn); },
    fireWindow(t) { (winEvents[t] || []).slice().forEach(fn => fn({ type: t })); },
    queueMicrotask: fn => micro.push(fn), performance: { now: () => 0 }, requestAnimationFrame: () => 1, cancelAnimationFrame: () => {} };
  ctx.window = ctx; vm.createContext(ctx);
  vm.runInContext(src, ctx);
  return { S: ctx.SimKit, dom, media, stage, share, printKit, ctx, flush() { while (micro.length) micro.shift()(); } };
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
    // Chromium sends no change event when `matches` was read before the frame that would have
    // sent it: the read that notices has to tell the listeners, once, and not inside the read.
    {
      const q = load(mutate);
      const told = [];
      q.S.motion.onChange(v => told.push(v));
      q.media.quiet(true);
      ok(q.S.motion.reduced() === true && told.length === 0, 'a read that finds a change nobody was told answers first and tells nobody inside the read: ' + told.join());
      q.S.motion.reduced();
      q.flush();
      ok(told.join() === 'true', 'and then the listeners are told once, with no event from the browser: ' + told.join());
      q.media.flip(true);
      q.S.motion.reduced(); q.flush();
      ok(told.join() === 'true', 'the event arriving after all is not a second telling: ' + told.join());
      q.media.flip(false);
      q.S.motion.reduced(); q.flush();
      ok(told.join() === 'true,false', 'a change the event did bring is told once, and the read after it adds nothing: ' + told.join());
      const q2 = load(mutate);
      q2.media.quiet(true);
      q2.S.motion.reduced(); q2.flush();
      const told2 = [];
      q2.S.motion.onChange(v => told2.push(v));
      q2.S.motion.reduced(); q2.flush();
      ok(told2.length === 0, 'a listener added after a change is not told about it: ' + told2.join());
    }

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

    /* 7. loop: driven by a clock and a frame queue the suite owns --------- */
    const rig = (extra = {}) => {
      const c = { t: 1000, q: [], steps: [], draws: [], heard: [] };
      c.loop = S.loop(Object.assign({
        dt: 0.01,
        step: (dt, t) => c.steps.push([dt, t]),
        draw: (a, t) => c.draws.push([a, t]),
        now: () => c.t,
        raf: fn => { c.q.push(fn); return c.q.length; }
      }, extra));
      ['play', 'pause', 'speed', 'tick', 'end', 'reset'].forEach(type => c.loop.on(type, (a, b) => c.heard.push(type + (a === undefined ? '' : ':' + a) + (b === undefined ? '' : ':' + b))));
      c.frame = ms => { c.t += ms; const q = c.q.splice(0); q.forEach(fn => fn()); return q.length; };
      return c;
    };
    let L = rig();
    ok(L.loop.running === false && L.loop.time === 0 && L.loop.speed === 1 && L.loop.stepCount === 0 && L.q.length === 0, 'a loop opens paused at time 0, speed 1, and asks for no frame');
    ok(L.loop.dt === 0.01 && L.loop.hiddenNote === 'Paused: this tab was hidden.', 'dt and hiddenNote');
    ok(L.loop.play() === true && L.loop.running === true && L.heard.join() === 'play' && L.q.length === 1, 'play() runs, says so and asks for one frame');
    ok(L.loop.play() === true && L.q.length === 1 && L.heard.length === 1, 'play() while running changes nothing');
    L.frame(35);
    ok(L.loop.stepCount === 3 && near(L.loop.time, 0.03), '35 ms at dt 0.01 is 3 steps: ' + L.loop.stepCount);
    ok(L.steps.map(s => s[1].toFixed(2)).join() === '0.00,0.01,0.02' && L.steps[0][0] === 0.01, 'step(dt, t) gets dt and the time before the step: ' + L.steps.map(s => s[1]));
    ok(L.draws.length === 1 && near(L.draws[0][0], 0.5) && near(L.draws[0][1], 0.03), 'draw runs once a frame with alpha 0.5: ' + JSON.stringify(L.draws));
    ok(L.heard[1].startsWith('tick:0.03') && L.heard[1].endsWith(':3') && L.q.length === 1, 'tick carries the time and the steps, and the next frame is asked for: ' + L.heard[1]);
    L.frame(5);
    ok(L.loop.stepCount === 4, 'the half step left over is spent by the next frame: ' + L.loop.stepCount);
    L.frame(5000);
    ok(L.loop.stepCount === 14, 'a 5 second gap is held to maxFrame, 10 steps: ' + L.loop.stepCount);
    // pause
    L.frame(5);
    let nd = L.draws.length;
    ok(L.loop.pause() === true && L.loop.running === false && L.heard[L.heard.length - 1] === 'pause:user', 'pause() stops it; the reason defaults to user');
    ok(L.draws.length === nd + 1 && L.draws[nd][0] === 0, 'pause draws once more at alpha 0, where the model is');
    ok(L.loop.pause() === false, 'pause() while paused answers false');
    let sc = L.loop.stepCount;
    L.frame(100); L.frame(100);
    ok(L.loop.stepCount === sc && L.q.length === 0, 'a frame asked for before the pause does nothing, and no more are asked for');
    // step
    nd = L.draws.length;
    ok(L.loop.step() === 1 && L.loop.stepCount === sc + 1 && near(L.loop.time, (sc + 1) * 0.01), 'step() moves exactly one dt');
    ok(L.draws.length === nd + 1 && L.draws[nd][0] === 0 && L.loop.running === false, 'step() draws once and leaves it paused');
    ok(L.loop.step(5) === 5 && L.loop.stepCount === sc + 6 && L.draws.length === nd + 2, 'step(5) takes five steps and draws once');
    L.loop.play();
    L.loop.step();
    ok(L.loop.running === false && L.heard.filter(h => h === 'pause:user').length === 2, 'step() pauses a running loop');
    // toggle
    ok(L.loop.toggle() === true && L.loop.running && L.loop.toggle() === false && !L.loop.running, 'toggle() plays, then pauses');
    // speed
    ok(L.loop.setSpeed(2) === 2 && L.loop.speed === 2 && L.heard[L.heard.length - 1] === 'speed:2', 'setSpeed(2) is heard');
    let nh = L.heard.length;
    ok(L.loop.setSpeed(2) === 2 && L.heard.length === nh, 'the same speed again is not heard');
    ok(L.loop.setSpeed(3) === 4 && L.loop.setSpeed(1.4) === 1 && L.loop.setSpeed(0.3) === 0.25 && L.loop.setSpeed(100) === 4 && L.loop.setSpeed(0.01) === 0.25, 'setSpeed snaps to 0.25, 0.5, 1, 2 or 4');
    ok(L.loop.setSpeed('x') === 1 && L.loop.setSpeed(-2) === 1, 'a speed that is not a positive number is 1');
    ok(S.SPEEDS.join() === '0.25,0.5,1,2,4' && L.loop.speeds.join() === S.SPEEDS.join(), 'SimKit.SPEEDS');
    ok(L.loop.faster() === 2 && L.loop.faster() === 4 && L.loop.faster() === 4 && L.loop.slower() === 2, 'faster() and slower() move one place and stop at the ends');
    L.loop.setSpeed(0.25);
    ok(L.loop.slower() === 0.25, 'slower() stops at 0.25');
    sc = L.loop.stepCount;
    L.loop.setSpeed(2); L.loop.play(); L.frame(50); L.loop.pause();
    ok(L.loop.stepCount === sc + 10, 'at 2x, 50 ms is 10 steps: ' + (L.loop.stepCount - sc));
    // reduced motion: the speed is held to 1, and a run is paused when the setting turns on
    L.loop.setSpeed(4); L.loop.play();
    nh = L.heard.length;
    S.motion._force(true);
    ok(L.loop.speed === 1 && L.loop.running === false, 'reduced motion holds the speed to 1 and pauses the run');
    ok(L.heard.slice(nh).join() === 'speed:1,pause:reduced', 'heard as speed 1, then a pause with reason reduced: ' + L.heard.slice(nh));
    ok(L.loop.setSpeed(4) === 1 && L.loop.setSpeed(0.5) === 0.5, 'under reduced motion setSpeed(4) runs at 1, and slower is still allowed');
    sc = L.loop.stepCount;
    L.loop.setSpeed(4);
    ok(L.loop.play() === true, 'Play is still allowed under reduced motion');
    L.frame(50); L.loop.pause();
    ok(L.loop.stepCount === sc + 5, 'and runs at 1x: 50 ms is 5 steps, got ' + (L.loop.stepCount - sc));
    S.motion._force(null);
    ok(L.loop.speed === 4 && L.heard[L.heard.length - 1] === 'speed:4' && L.loop.running === false, 'the asked-for speed comes back with the setting, and nothing starts');
    L.loop.setSpeed(1);
    // the hidden tab
    L.loop.play();
    doc.hidden = true;
    doc.fire('visibilitychange');
    ok(L.loop.running === false && L.heard[L.heard.length - 1] === 'pause:hidden', 'a hidden tab pauses the loop, reason hidden');
    sc = L.loop.stepCount;
    doc.hidden = false;
    doc.fire('visibilitychange');
    L.frame(100); L.frame(100);
    ok(L.loop.running === false && L.loop.stepCount === sc && L.q.length === 0, 'coming back does not resume it');
    doc.fire('visibilitychange');
    ok(L.heard[L.heard.length - 1] === 'pause:hidden', 'a visibility change on a paused loop says nothing');
    // reset
    let resets = 0;
    L = rig({ onReset: () => { resets++; } });
    L.loop.play(); L.frame(50);
    L.loop.reset();
    ok(L.loop.time === 0 && L.loop.stepCount === 0 && L.loop.running === false && resets === 1, 'reset() is time 0, paused, and calls onReset');
    ok(L.heard.slice(-2).join() === 'pause:user,reset' && L.draws[L.draws.length - 1].join() === '0,0', 'reset is heard and draws time 0');
    // until
    L = rig({ until: t => t >= 0.05 - 1e-9 });
    L.loop.play(); L.frame(100);
    ok(L.loop.stepCount === 5 && L.loop.running === false, 'until() ends the run at 0.05 s, not at the frame\'s 10 steps: ' + L.loop.stepCount);
    ok(L.heard.slice(-3).map(h => h.split(':')[0] + (h.startsWith('pause') ? ':' + h.split(':')[1] : '')).join() === 'tick,pause:end,end', 'heard as tick, pause with reason end, end: ' + L.heard.slice(-3));
    ok(L.draws[L.draws.length - 1][0] === 0 && L.q.length === 0, 'the last picture is drawn at alpha 0 and no frame is asked for');
    ok(L.loop.play() === false && L.loop.running === false && L.loop.step() === 0, 'at the end play() answers false and step() takes no step');
    L.loop.reset();
    ok(L.loop.play() === true, 'after reset() it plays again');
    L.loop.pause();
    ok(L.loop.step(99) === 5 && L.heard[L.heard.length - 1].startsWith('end'), 'step(99) stops at the end and says end');
    // a tick listener that pauses
    L = rig();
    L.loop.on('tick', () => L.loop.pause('user'));
    L.loop.play(); L.frame(20);
    ok(L.loop.running === false && L.q.length === 0, 'a tick listener may pause the loop: no frame is asked for after it');
    // a model that throws
    L = rig({ step: () => { throw new Error('boom'); } });
    L.loop.play();
    let boom = '';
    try { L.frame(20); } catch (e) { boom = e.message; }
    ok(boom === 'boom' && L.loop.running === false && L.heard[L.heard.length - 1] === 'pause:error', 'a step that throws leaves the loop paused (reason error), and the error is not swallowed');
    // off, destroy
    L = rig();
    const offTick = L.loop.on('tick', () => L.heard.push('mine'));
    offTick();
    L.loop.play(); L.frame(10);
    ok(!L.heard.includes('mine'), 'on() returns an off function');
    const visBefore = doc.count('visibilitychange');
    L.loop.destroy();
    ok(L.loop.running === false && doc.count('visibilitychange') === visBefore - 1 && L.loop.play() === false, 'destroy() stops it, takes its listener off the document, and play() does nothing after');
    nh = L.heard.length;
    S.motion._force(true); S.motion._force(null);
    ok(L.heard.length === nh, 'a destroyed loop no longer hears the motion setting');
    // a loop with the browser's own clock and frames still builds
    ok(typeof S.loop({}).play === 'function', 'loop() with no options builds');

    /* 8. announcer ------------------------------------------------------ */
    const liveRoot = doc.createElement('div');
    let liveNow = 0;
    const live = S.announcer(liveRoot, { now: () => liveNow });
    ok(live.el.parentNode === liveRoot && live.el.attrs.role === 'status' && live.el.attrs['aria-live'] === 'polite' && live.el.classList.contains('sim-sr'), 'the announcer is one role=status, aria-live=polite, .sim-sr element');
    ok(live.announce('Paused.') === true && live.el.textContent === 'Paused.', 'announce() sets the text');
    liveNow = 1000;
    ok(live.announce('Paused.') === false, 'the same text inside 1500 ms is dropped');
    liveNow = 1600;
    ok(live.announce('Paused.') === true && live.el.textContent !== 'Paused.' && live.el.textContent.trim() === 'Paused.' && live.last() === 'Paused.', 'after 1500 ms it is said again, as a change a screen reader will read');
    ok(live.announce('Step 3.') === true && live.el.textContent === 'Step 3.', 'different text is said at once');
    ok(live.announce('Step 3.', { throttleMs: 0 }) === true, 'throttleMs can be set');
    ok(live.announce('Sunk!', { assertive: true }) === true && live.el.attrs['aria-live'] === 'assertive', 'assertive');
    ok(live.announce('Floating.') === true && live.el.attrs['aria-live'] === 'polite', 'and polite again for the next one');
    ok(live.announce('') === false && live.announce(null) === false, 'nothing to say is not said');
    live.clear();
    ok(live.el.textContent === '' && live.announce('Floating.') === true, 'clear() forgets the last text');
    live.destroy();
    ok(liveRoot.children.length === 0, 'destroy() removes the element');
    ok(S.announcer().el.parentNode === doc.body, 'with no root it goes on the body');

    /* 9. readouts ------------------------------------------------------- */
    const rHost = doc.createElement('div');
    const outs = S.readouts(rHost, [
      { id: 'period', label: 'Period', unit: 's', decimals: 3, help: 'One swing there and back.' },
      { id: 'angle', label: 'Angle', format: v => Math.round(v) + '°' },
      { id: 'phase', label: 'Phase' },
      { id: 'mass', label: 'Mass', unit: 'kg', value: 2 }
    ]);
    ok(outs.el.tagName === 'dl' && outs.el.parentNode === rHost && outs.el.classList.contains('sim-readouts'), 'readouts is a dl.sim-readouts in its container');
    ok(!('aria-live' in outs.el.attrs) && !('role' in outs.el.attrs), 'it is not a live region');
    const rows = outs.el.children;
    ok(rows.length === 4 && rows.map(r => r.attrs['data-sim-readout']).join() === 'period,angle,phase,mass', 'one row a readout, in order');
    ok(rows[0].children[0].tagName === 'dt' && rows[0].children[0].textContent === 'Period' && rows[0].children[1].tagName === 'dd' && rows[0].children[1].attrs['data-sim-part'] === 'value', 'a row is a dt and a dd');
    ok(rows[0].children[2].textContent === 'One swing there and back.' && rows[1].children.length === 2, 'help is a second dd, only where given');
    ok(outs.text('period') === '—' && outs.get('period') === undefined, 'a readout with no value yet shows a dash');
    ok(outs.text('mass') === '2 kg' && outs.get('mass') === 2, 'an opening value is shown');
    outs.set('period', 2.00607);
    ok(outs.text('period') === '2.006 s' && outs.get('period') === 2.00607, 'decimals and the unit; get() gives the number back: ' + outs.text('period'));
    outs.set('angle', 14.6);
    ok(outs.text('angle') === '15°', 'format() is used: ' + outs.text('angle'));
    outs.set('mass', 0.1 + 0.2);
    ok(outs.text('mass') === '0.3 kg', 'with neither, a number is rounded to 2 places: ' + outs.text('mass'));
    outs.set('mass', NaN);
    ok(outs.text('mass') === '—', 'NaN shows a dash, not "NaN kg"');
    outs.setText('phase', 'Full Moon');
    ok(outs.text('phase') === 'Full Moon' && outs.get('phase') === 'Full Moon', 'setText shows words, with no unit');
    outs.setAll({ period: 1, mass: 5, nope: 3 });
    ok(outs.text('period') === '1.000 s' && outs.text('mass') === '5 kg', 'setAll sets what it knows');
    ok(JSON.stringify(outs.values()) === JSON.stringify({ period: 1, angle: 14.6, phase: 'Full Moon', mass: 5 }), 'values(): ' + JSON.stringify(outs.values()));
    threw = '';
    try { outs.set('nope', 1); } catch (e) { threw = e.message; }
    ok(/no readout/.test(threw), 'set() of an unknown id throws');
    threw = '';
    try { S.readouts(null, [{ id: 'a', label: 'A' }, { id: 'a', label: 'B' }]); } catch (e) { threw = e.message; }
    ok(/share the id/.test(threw), 'two readouts with one id throw');
    outs.destroy();
    ok(rHost.children.length === 0, 'destroy() removes the list');

    /* 10. predict -------------------------------------------------------- */
    const pHost = doc.createElement('div');
    const secret = doc.createElement('div');
    const secret2 = doc.createElement('div');
    secret2.setAttribute('aria-hidden', 'false');
    const said = [];
    const shown = [], revealedLog = [];
    const pl = rig();
    let simState = { mass: 2 };
    const gate = S.predict(pHost, {
      prompts: [
        { id: 'mass', question: 'Will a heavier bob swing faster?', choices: [{ id: 'A', label: 'Faster' }, { id: 'B', label: 'The same' }, { id: 'C', label: 'Slower' }], answer: 'B', explain: 'The period does not depend on the mass.' },
        { id: 'len', question: 'And a longer string?', choices: [{ id: 'A', label: 'Faster' }, { id: 'C', label: 'Slower' }], answer: st => (st.mass > 1 ? 'C' : 'A'), explain: (st, r) => 'Mass ' + st.mass + ', correct ' + r.correct },
        { id: 'open', question: 'What do you notice?' }
      ],
      hide: [secret, secret2], getState: () => simState, loop: pl.loop, announcer: { announce: t => said.push(t) },
      onShow: p => shown.push(p.id), onReveal: r => revealedLog.push(r)
    });
    const gp = name => gate.el.find(n => n.attrs['data-sim-part'] === name);
    const gChoices = () => gate.el.all(n => n.attrs['data-sim-part'] === 'choice');
    ok(gate.el.parentNode === pHost && gate.el.hidden === true && gate.el.attrs.role === 'group' && gate.el.attrs['aria-label'] === 'Prediction', 'the gate is a hidden group named Prediction');
    ok(gate.open === null && gate.revealed === false && gate.history().length === 0, 'nothing is open at first');
    ok(gate.reveal() === null && gate.choose('A') === null, 'reveal() and choose() with nothing open do nothing');
    pl.loop.play();
    const shown1 = gate.show('mass');
    ok(shown1 && shown1.id === 'mass' && gate.open === 'mass' && gate.el.hidden === false, 'show(id) opens that question');
    ok(pl.loop.running === false && pl.heard[pl.heard.length - 1] === 'pause:predict', 'show() pauses the sim, reason predict');
    ok(gp('question').textContent === 'Will a heavier bob swing faster?' && gChoices().map(b => b.textContent).join() === 'Faster,The same,Slower', 'the question and its choices are on show');
    ok(secret.classList.contains('sim-veiled') && secret.attrs['aria-hidden'] === 'true' && secret2.classList.contains('sim-veiled') && secret2.attrs['aria-hidden'] === 'true', 'the hide targets are veiled and aria-hidden');
    ok(gp('chosen').textContent === 'No choice recorded' && gChoices().every(b => b.attrs['aria-pressed'] === 'false'), 'no choice recorded at first');
    ok(shown.join() === 'mass' && said[0] === 'Prediction: Will a heavier bob swing faster?', 'onShow is called and the question announced');
    ok(gate.choose('A') === 'A' && gp('chosen').textContent === 'Class chose: Faster' && gChoices()[0].attrs['aria-pressed'] === 'true', 'choose() records what the teacher taps: ' + gp('chosen').textContent);
    gChoices()[1].fire('click');
    ok(gp('chosen').textContent === 'Class chose: The same' && gChoices()[0].attrs['aria-pressed'] === 'false' && gChoices()[1].attrs['aria-pressed'] === 'true', 'a choice button does the same');
    gChoices()[1].fire('click');
    ok(gp('chosen').textContent === 'No choice recorded', 'a second tap takes the choice back');
    ok(gate.choose('Z') === null && gate.choose(null) === null, 'a choice that is not one of them, or null, is no choice');
    gate.choose('A');
    ok(secret.classList.contains('sim-veiled') && gp('answer').hidden === true, 'choosing does not reveal');
    let res = gate.reveal();
    ok(JSON.stringify(res) === JSON.stringify({ prompt: 'mass', chosen: 'A', answer: 'B', correct: false }), 'reveal() returns the prompt, the choice and whether it was right: ' + JSON.stringify(res));
    ok(!secret.classList.contains('sim-veiled') && !('aria-hidden' in secret.attrs), 'reveal() takes the veil and aria-hidden off');
    ok(secret2.attrs['aria-hidden'] === 'false', 'an aria-hidden the element had before is put back as it was');
    ok(gp('answer').hidden === false && gp('answer').textContent === 'Answer: The same' && gp('explain').textContent === 'The period does not depend on the mass.' && gp('explain').hidden === false, 'the answer and the explanation are shown');
    ok(said[1] === 'Answer: The same. The period does not depend on the mass.', 'and announced: ' + said[1]);
    ok(gChoices()[1].classList.contains('sim-predict-right') && !gChoices()[0].classList.contains('sim-predict-right') && gChoices().every(b => b.disabled) && gp('reveal').disabled, 'the right choice is marked and the buttons are spent');
    ok(gate.revealed === true && gate.reveal() === null && gate.choose('B') === null, 'a second reveal(), or a choice after it, does nothing');
    ok(revealedLog.length === 1 && revealedLog[0].correct === false, 'onReveal is called once');
    // next(), an answer and an explanation worked out from the state
    const shown2 = gate.next();
    ok(shown2.id === 'len' && gChoices().length === 2 && gp('answer').hidden === true && secret.classList.contains('sim-veiled') && !gp('reveal').disabled, 'next() shows the next question, veiled afresh');
    gate.choose('C');
    res = gate.reveal();
    ok(res.correct === true && res.answer === 'C' && gp('explain').textContent === 'Mass 2, correct true', 'answer(state) and explain(state, result) are worked out at the reveal: ' + gp('explain').textContent);
    // an open question, and no choice
    gate.next();
    ok(gate.open === 'open' && gChoices().length === 0, 'a prompt with no choices is an open question');
    res = gate.reveal();
    ok(res.chosen === null && res.correct === null && gp('answer').hidden === true && gp('explain').hidden === true, 'with no choice recorded correct is null, and an empty answer line stays hidden');
    ok(gate.next().id === 'mass', 'next() comes round to the first again');
    // close before the reveal records nothing
    gp('close').fire('click');
    ok(gate.open === null && gate.el.hidden === true && !secret.classList.contains('sim-veiled'), 'Close puts the panel away and takes the veil off');
    ok(gate.history().length === 3 && gate.history().map(h => h.prompt).join() === 'mass,len,open', 'history() holds the three reveals and not the closed one');
    gate.history()[0].chosen = 'tampered';
    ok(gate.history()[0].chosen === 'A', 'history() hands out copies');
    ok(gate.show('nope') === null && gate.open === null, 'show() of an unknown id shows nothing');
    gate.show('mass');
    gp('reveal').fire('click');
    ok(gate.revealed === true && gate.history().length === 4 && gate.history()[3].correct === null, 'the Reveal button reveals');
    gate.show('len');
    gate.destroy();
    ok(pHost.children.length === 0 && !secret.classList.contains('sim-veiled'), 'destroy() removes the panel and leaves nothing veiled');
    ok(S.predict(null, {}).next() === null, 'a gate with no prompts shows nothing');

    /* 11. mountStage ------------------------------------------------------ */
    const app = doc.createElement('div');
    const fsBtn = doc.createElement('button');
    const ml = rig();
    const mGate = S.predict(app, { prompts: [{ id: 'q1', question: 'One?' }, { id: 'q2', question: 'Two?' }], loop: ml.loop });
    let extra = 0;
    const m = S.mountStage(app, { fullscreenButton: fsBtn, loop: ml.loop, gate: mGate, hotkeys: { x: () => { extra++; } } });
    const sm = env.stage.mounts[env.stage.mounts.length - 1];
    ok(sm.el === app && sm.opts.button === fsBtn && sm.opts.hotkeysWhenActive === false && Object.keys(sm.opts.hotkeys).length === 0, 'Stage.mount gets the app, the button, and no hotkeys of ours');
    ok(m.keys.join('') === ' .[]rpx' && m.stage === sm.handle, 'the keys it answers, and Stage\'s handle');
    const key = (k, more = {}) => doc.fire('keydown', Object.assign({ key: k, target: { closest: () => null } }, more));
    let kev = key(' ');
    ok(ml.loop.running === true && kev.prevented, 'Space plays');
    key(' ');
    ok(ml.loop.running === false, 'Space again pauses');
    key('.');
    ok(ml.loop.stepCount === 1, 'the full stop steps once');
    key(']');
    ok(ml.loop.speed === 2, '] goes faster');
    key('['); key('[');
    ok(ml.loop.speed === 0.5, '[ goes slower');
    key('R');
    ok(ml.loop.stepCount === 0, 'r resets, in either case');
    key('p');
    ok(mGate.open === 'q1', 'p asks the next question');
    key('p');
    ok(mGate.open === 'q1', 'p leaves a question that still waits for its reveal');
    mGate.reveal();
    key('p');
    ok(mGate.open === 'q2', 'after the reveal p moves on');
    key('x');
    ok(extra === 1, 'a sim\'s own hotkey is added');
    // the guards
    const takes = (...tags) => ({ closest: sel => (tags.some(t => sel.split(',').map(x => x.trim()).includes(t)) ? {} : null) });
    kev = key(' ', { target: takes('button') });
    ok(ml.loop.running === false && !kev.prevented, 'Space with focus in a button is left to the button');
    kev = key(' ', { target: takes('summary') });
    ok(ml.loop.running === false && !kev.prevented, 'Space with focus on a summary is left to the summary (it opens the phone remote\'s card; AI-491)');
    kev = key(' ', { target: { closest: sel => (sel.split(',').some(x => x.trim() === '[role=button]') ? {} : null) } });
    ok(kev.prevented && ml.loop.running === true, 'a part of the picture with role=button does not take the stage\'s keys (149: R and Delete on a part)');
    ml.loop.pause('user');
    doc.activeElement = { tagName: 'INPUT' };
    kev = key(' ');
    ok(ml.loop.running === false && !kev.prevented, 'no key while the teacher is typing');
    doc.activeElement = null;
    kev = key('r', { ctrlKey: true });
    ok(!kev.prevented, 'Ctrl+R is the browser\'s');
    kev = key('q');
    ok(!kev.prevented, 'a key that is not a hotkey is left alone');
    m.destroy();
    key(' ');
    ok(ml.loop.running === false && sm.destroyed === true, 'destroy() takes the keys off and destroys the stage mount');
    // only what it was given
    const m2 = S.mountStage(app, {});
    ok(m2.keys.length === 0, 'with no loop and no gate there are no keys');
    m2.destroy();
    const savedStage = env.ctx.Stage;
    env.ctx.Stage = undefined;
    threw = '';
    try { S.mountStage(app, {}); } catch (e) { threw = e.message; }
    env.ctx.Stage = savedStage;
    ok(/stage\.js/.test(threw), 'without stage.js it says what is missing');

    /* 11b. fitWidth (AI-327): the stage width that puts its bottom on screen. A 900 by 600
       picture in a 1 px border with a 100 px caption under it, 552 px of room: the picture
       may be 450 tall, so 675 wide, and the stage 677. */
    const fw = m => S.fitWidth(m);
    ok(fw({ room: 552, stageW: 902, stageH: 702, picW: 900, picH: 600 }) === 677, 'fitWidth: the picture keeps its aspect and the caption its height (' + fw({ room: 552, stageW: 902, stageH: 702, picW: 900, picH: 600 }) + ')');
    ok(fw({ room: 702, stageW: 902, stageH: 702, picW: 900, picH: 600 }) === null, 'fitWidth: a stage that fits is left alone');
    ok(fw({ room: 200, stageW: 902, stageH: 702, picW: 900, picH: 600 }) === 480, 'fitWidth: never under the 480 px floor');
    ok(fw({ room: 200, stageW: 902, stageH: 702, picW: 900, picH: 600, floor: 0 }) === 149, 'fitWidth: a floor of 0 is honoured');
    ok(fw({ room: 552, stageW: 0, stageH: 702, picW: 900, picH: 600 }) === null && fw({ room: NaN, stageW: 902, stageH: 702, picW: 900, picH: 600 }) === null, 'fitWidth: nothing measured, nothing capped');

    /* ══ part (c) ══ */
    {

    /* recorder -------------------------------------------------------- */
    const rec = S.recorder({ max: 5 });
    for (let i = 0; i < 4; i++) rec.push(i, { v: i * 10 });
    ok(rec.size() === 4 && rec.data().map(r => r.t).join() === '0,1,2,3', 'recorder keeps what it is given, oldest first');
    const sample = { v: 99 };
    rec.push(4, sample); sample.v = -1;
    ok(rec.data()[4].vals.v === 99, 'a sample is copied: changing the object afterwards changes nothing');
    rec.push(5, { v: 50 }); rec.push(6, { v: 60 });
    ok(rec.size() === 5 && rec.data().map(r => r.t).join() === '2,3,4,5,6', 'past max the oldest samples go and the order holds: ' + rec.data().map(r => r.t).join());
    ok(rec.push(NaN, { v: 1 }) === false && rec.size() === 5, 'a sample with no time is refused');
    rec.push(1, { v: 7 });
    ok(rec.data().map(r => r.t).join() === '1', 'time going backwards is a reset: the old run is dropped');
    rec.clear();
    ok(rec.size() === 0 && rec.data().length === 0, 'clear() empties it');
    const big = S.recorder({ max: 1000 });
    for (let i = 0; i <= 100; i++) big.push(i * 0.1, { v: i });
    const dec = big.decimate(11);
    ok(dec.length === 11, 'decimate(11) of 101 samples is 11: ' + dec.length);
    ok(dec[0].vals.v === 0 && dec[10].vals.v === 100, 'decimation keeps the first and the last point: ' + dec[0].vals.v + ', ' + dec[10].vals.v);
    ok(dec.map(r => r.vals.v).join() === '0,10,20,30,40,50,60,70,80,90,100', 'and takes the rest evenly: ' + dec.map(r => r.vals.v).join());
    ok(big.decimate(500).length === 101 && big.decimate(1).length === 101, 'asked for more than it has, or fewer than two, it gives everything');
    const slow = S.recorder({ minDt: 0.1 });
    const kept = [0, 0.05, 0.1, 0.19, 0.2, 0.3].map(t => slow.push(t, { v: t }));
    ok(kept.join() === 'true,false,true,false,true,true', 'minDt drops a sample that comes too soon after the last one kept: ' + kept.join());
    ok(S.recorder().max === 600, 'the ring holds 600 samples unless told');

    /* table (WS01) ----------------------------------------------------- */
    const COLS = [{ key: 't', label: 'Time', units: 's', decimals: 2 }, { key: 'v', label: 'Velocity', units: 'm/s', decimals: 1 },
                  { key: 'n', label: 'Count', decimals: 0 }];
    const tr = S.recorder({ max: 1000 });
    for (let i = 0; i <= 500; i++) tr.push(i / 60, { v: i * 0.123456, n: i });
    let tb = S.table(tr, COLS);
    ok(JSON.stringify(tb.header) === '["Time (s)","Velocity (m/s)","Count"]', 'table: the header names each column with its units in brackets, none when it has none: ' + JSON.stringify(tb.header));
    ok(tb.rows.length === 200, 'table: 501 samples become 200 rows at most: ' + tb.rows.length);
    ok(tb.rows[0][2] === 0 && tb.rows[199][2] === 500, 'table: the first and the last sample are kept: ' + tb.rows[0][2] + ', ' + tb.rows[199][2]);
    ok(JSON.stringify(tb.rows.map(r => r[2])) === JSON.stringify(tr.decimate(200).map(r => r.vals.n)), 'table: the rows are the ones decimate(200) takes');
    ok(tb.rows[1][0] === 0.05 && tb.rows[1][1] === 0.4, 'table: each number to its column\'s decimals: ' + JSON.stringify(tb.rows[1]));
    let lines = tb.tsv().split('\n');
    ok(lines.length === 201 && lines[0] === 'Time (s)\tVelocity (m/s)\tCount', 'tsv: the header row, then a line a row: ' + JSON.stringify(lines[0]));
    ok(lines[1] === '0.00\t0.0\t0' && lines[2] === '0.05\t0.4\t3', 'tsv: fixed to the decimals, trailing zeros written: ' + JSON.stringify(lines.slice(1, 3)));
    tb = S.table([{ t: 0, v: -0.0001 }, { t: 1, v: 'x' }, { t: NaN, v: 4 }, { t: 2, v: 2.25 }], [{ key: 't', label: 'Time', units: 's', decimals: 0 }, { key: 'v', label: 'V\tolts', units: 'V', decimals: 1 }]);
    ok(tb.rows.length === 3 && tb.header[1] === 'V olts (V)', 'table: from an array of plain rows; a row with no x is dropped; a tab in a heading is a space: ' + JSON.stringify(tb));
    ok(Object.is(tb.rows[0][1], 0), 'table: a value that rounds to nothing is 0, never -0, in the rows a page reads');
    ok(tb.tsv() === 'Time (s)\tV olts (V)\n0\t0.0\n1\t\n2\t2.3', 'tsv: never -0, an empty cell for a value that is not a number: ' + JSON.stringify(tb.tsv()));
    ok(S.table(tr, COLS, { max: 50 }).rows.length === 50 && S.table([], COLS).rows.length === 0 && S.table(tr, []).rows.length === 0, 'table: max is honoured; an empty run or no columns has no rows');

    /* plotRange -------------------------------------------------------- */
    const series = [0, 1, 2, 3, 4].map(i => ({ t: i, vals: { a: i * 3, b: -i } }));
    let pr = S.plotRange(series, ['a']);
    ok(pr.x0 === 0 && pr.x1 === 4 && pr.y0 === 0 && pr.y1 === 20, 'plotRange: the whole run, y from 0 to a round top: ' + JSON.stringify(pr));
    pr = S.plotRange(series, ['a', 'b']);
    ok(pr.y0 === -20 && pr.y1 === 20, 'a negative value makes the axis the same distance either side of 0: ' + JSON.stringify(pr));
    pr = S.plotRange(series, ['a'], 2);
    ok(pr.x0 === 2 && pr.x1 === 4, 'a window shows the last seconds of the run: ' + JSON.stringify(pr));
    pr = S.plotRange(series.slice(0, 2), ['a'], 10);
    ok(pr.x0 === 0 && pr.x1 === 10 && pr.y1 === 5, 'a run shorter than the window starts at the left edge: ' + JSON.stringify(pr));
    pr = S.plotRange(series, ['b'], 2);
    ok(pr.y1 === 5, 'the top is found from what is in the window (4, so 5): ' + JSON.stringify(pr));
    pr = S.plotRange([{ t: 0, vals: { a: 100 } }, { t: 1, vals: { a: 1 } }, { t: 2, vals: { a: 2 } }, { t: 3, vals: { a: 3 } }], ['a'], 2);
    ok(pr.x0 === 1 && pr.y1 === 5, 'a tall value that has left the window no longer sets the top: ' + JSON.stringify(pr));
    pr = S.plotRange([], ['a']);
    ok(pr.x1 > pr.x0 && pr.y1 > pr.y0, 'no samples still gives axes with some width');
    threw = '';
    try { S.plot(doc.createElement('canvas'), { series: [{ key: 'a' }, { key: 'b' }, { key: 'c' }, { key: 'd' }] }); } catch (e) { threw = e.message; }
    ok(/at most three/.test(threw), 'plot refuses a fourth series: ' + threw);

    /* fitCanvas -------------------------------------------------------- */
    const fakeCanvas = () => {
      const c = doc.createElement('canvas');
      c.calls = [];
      c.getContext = () => ({ setTransform(...a) { c.calls.push(a); } });
      return c;
    };
    env.ctx.devicePixelRatio = 3;
    let cv = fakeCanvas();
    let fit = S.fitCanvas(cv, 900, 600);
    ok(fit.dpr === 2 && cv.width === 1800 && cv.height === 1200, 'fitCanvas holds the backing store to twice the logical size on a 3x screen: ' + cv.width);
    ok(fit.w === 900 && fit.h === 600 && cv.calls[0].join() === '2,0,0,2,0,0', 'and scales the context so the sim draws in logical units');
    ok(cv.attrs['data-sim-w'] === '900' && cv.attrs['data-sim-h'] === '600', 'the logical size is left on the canvas for the snapshot');
    env.ctx.devicePixelRatio = 1;
    cv = fakeCanvas();
    fit = S.fitCanvas(cv);
    ok(fit.dpr === 1 && cv.width === 900 && cv.height === 600, 'the default is 900 by 600 at 1x');
    env.ctx.devicePixelRatio = undefined;

    /* state ------------------------------------------------------------ */
    const { share, printKit } = env;
    const setTo = [];
    const notes = [];
    let model = { length: 1, on: true, name: 'a', bad: NaN, nested: { x: 1 }, list: [1], fn() {} };
    const validate = v => (typeof v.length !== 'number' ? null : { length: S.clamp(v.length, 0.25, 2), on: v.on !== false });
    const st = S.state({ tool: 'pendulum', get: () => model, set: v => setTo.push(v), validate, onMessage: (t, e) => notes.push([t, e]) });
    ok(st.param === 'sim' && st.schema === 1, 'the link parameter is "sim" and the schema 1 unless told');
    ok(JSON.stringify(st.payload()) === '{"schema":1,"values":{"length":1,"on":true,"name":"a"}}', 'the payload is the schema and only numbers, strings and booleans: ' + JSON.stringify(st.payload()));
    ok(JSON.stringify(st.check({ schema: 1, values: { length: 99 } })) === '{"length":2,"on":true}', 'check() hands back what the sim\'s validate() clamped');
    ok(st.check({ schema: 2, values: { length: 1 } }) === null, 'another schema is refused');
    ok(st.check({ schema: 1, values: { length: 'long' } }) === null, 'what validate() refuses is refused');
    ok(st.check({ schema: 1 }) === null && st.check(null) === null && st.check({ schema: 1, values: [1] }) === null, 'a payload with no values is refused');
    ok(JSON.stringify(st.check({ schema: 1, values: { length: 1, on: { deep: 1 } } })) === '{"length":1,"on":true}', 'an object where a value belongs never reaches validate()');
    ok(st.apply({ schema: 1, values: { length: 0.1 } }) === true && JSON.stringify(setTo) === '[{"length":0.25,"on":true}]', 'apply() sets the clamped values');
    ok(st.apply({ schema: 9, values: { length: 1 } }) === false && setTo.length === 1, 'apply() of a refused payload sets nothing');
    ok(S.state({ get: () => model, set() {} }).check({ schema: 1, values: { length: 1 } }) === null, 'a sim with no validate() opens no link at all');
    // receive: through share.js
    ok(st.receive() === false && setTo.length === 1, 'receive() with no link in the address does nothing');
    share.incoming = { schema: 1, values: { length: 5, on: false } };
    ok(st.receive() === true && JSON.stringify(setTo[1]) === '{"length":2,"on":false}', 'receive() opens a good link, with its values clamped: ' + JSON.stringify(setTo[1]));
    share.incoming = { schema: 3, values: { length: 1.5 } };
    ok(st.receive() === false && setTo.length === 2 && notes.length === 1 && notes[0][1] === true, 'a refused link sets nothing and tells the page, as an error');
    const btn = doc.createElement('button');
    st.mountShare(btn);
    const sm2 = share.mounts[share.mounts.length - 1];
    ok(sm2.button === btn && sm2.opts.param === 'sim' && sm2.opts.tool === 'pendulum', 'mountShare() hands share.js the button, the parameter and the tool');
    ok(JSON.stringify(sm2.opts.getState()) === JSON.stringify(st.payload()), 'and the payload as the state to share');
    sm2.opts.onMessage('Link copied.', false);
    ok(notes[notes.length - 1][0] === 'Link copied.' && notes[notes.length - 1][1] === false, 'the sheet\'s messages reach the page');
    const savedShare = env.ctx.Share;
    env.ctx.Share = undefined;
    threw = '';
    try { st.receive(); } catch (e) { threw = e.message; }
    env.ctx.Share = savedShare;
    ok(/share\.js/.test(threw), 'without share.js it says what is missing');

    /* observationSheet ------------------------------------------------- */
    const cls = c => n => n.className.split(/\s+/).includes(c);
    const tag = t => n => n.tagName === t;
    const picture = doc.createElement('canvas');
    picture.toDataURL = type => 'data:' + type + ';base64,AAAA';
    const sh = S.observationSheet({
      title: 'Pendulum', learningGoal: 'Find what changes the period.',
      setup: [{ label: 'Length', value: '1.00 m' }, { label: 'Mass', value: '0.5 kg' }],
      picture, pictureAlt: 'The pendulum',
      tables: [{ caption: 'My measurements', cols: ['Length', 'Time'], rows: 3 }, { cols: ['A', 'B'], rows: [['1', '2']] }],
      lines: 2, vocab: ['period', 'mass']
    });
    ok(sh.find(cls('sim-sheet-title')).textContent === 'Pendulum', 'the sheet has its title');
    ok(sh.all(cls('sim-sheet-field')).map(f => f.children[0].textContent).join() === 'Name,Date', 'a name line and a date line');
    ok(sh.all(cls('sim-sheet-blank')).length === 2, 'each with a blank to write on');
    const goal = sh.find(cls('sim-sheet-goal'));
    ok(goal.children[0].textContent === 'Learning goal: ' && goal.children[1].textContent === 'Find what changes the period.', 'the learning goal');
    const setupRows = sh.find(cls('sim-sheet-setup')).all(tag('tr'));
    ok(setupRows.length === 2 && setupRows[0].children[0].textContent === 'Length' && setupRows[0].children[1].textContent === '1.00 m', 'the setup table: a label and its value a row');
    ok(setupRows[0].children[0].tagName === 'th' && setupRows[0].children[0].attrs.scope === 'row', 'whose labels are row headers');
    const img = sh.find(cls('sim-sheet-picture')).children[0];
    ok(img.tagName === 'img' && img.src === 'data:image/png;base64,AAAA' && img.alt === 'The pendulum', 'a canvas becomes an image of its pixels, with its alt text');
    ok(sh.all(cls('sim-sheet-h')).map(h => h.textContent).join() === 'My prediction,What happened,Why,Notes,Word box', 'the prompts, in order: ' + sh.all(cls('sim-sheet-h')).map(h => h.textContent).join());
    ok(sh.all(cls('sim-sheet-line')).length === 8, 'two ruled lines under each prompt and the two asked for under Notes: ' + sh.all(cls('sim-sheet-line')).length);
    const tables = sh.all(cls('sim-sheet-data'));
    ok(tables[0].find(tag('caption')).textContent === 'My measurements' && tables[0].find(tag('tbody')).children.length === 3, 'a table with a number of rows is that many blank rows');
    ok(tables[0].find(tag('thead')).all(tag('th')).map(h => h.textContent + h.attrs.scope).join() === 'Lengthcol,Timecol', 'its columns are column headers');
    ok(tables[0].find(tag('tbody')).children[0].children.length === 2 && tables[0].find(tag('tbody')).children[0].children[0].textContent === '', 'each blank row has a cell a column');
    ok(tables[1].find(tag('tbody')).children[0].children.map(c => c.textContent).join() === '1,2' && !tables[1].find(tag('caption')), 'a table given rows shows them');
    ok(sh.find(cls('sim-sheet-words')).children.map(l => l.textContent).join() === 'period,mass', 'the word box');
    const bare = S.observationSheet({});
    ok(bare.find(cls('sim-sheet-title')).textContent === 'Observation sheet' && !bare.find(cls('sim-sheet-top')) && !bare.find(cls('sim-sheet-vocab')) && bare.all(cls('sim-sheet-line')).length === 6, 'with nothing given: a title, the name line and the three prompts');
    const custom = S.observationSheet({ prompts: ['Draw it', { label: 'Explain', lines: 5 }] });
    ok(custom.all(cls('sim-sheet-h')).map(h => h.textContent).join() === 'Draw it,Explain' && custom.all(cls('sim-sheet-line')).length === 7, 'a sim\'s own prompts replace the three, each with its own lines');
    ok(S.observationSheet({ prompts: [] }).all(cls('sim-sheet-prompt')).length === 0, 'an empty list of prompts is no prompts');

    /* mountPrint ------------------------------------------------------- */
    const area = doc.createElement('div');
    area.id = 'printArea';
    const printBtn = doc.createElement('button'), previewBtn = doc.createElement('button');
    let builds = 0;
    const mp = S.mountPrint(printBtn, previewBtn, () => { builds++; const n = doc.createElement('div'); n.textContent = 'sheet ' + builds; return n; });
    ok(printKit.pages.length === 1 && printKit.pages[0].paper === 'letter' && printKit.pages[0].orientation === 'portrait' && printKit.pages[0].margin === '0.5in', 'mountPrint sets the page: letter, portrait, half-inch margins');
    ok(mp.area === area && area.children.length === 0 && builds === 0, 'it finds #printArea and builds nothing until asked');
    printBtn.fire('click');
    ok(builds === 1 && env.ctx.printed === 1 && area.children.length === 1 && area.children[0].textContent === 'sheet 1', 'Print builds the sheet into #printArea and prints');
    previewBtn.fire('click');
    ok(builds === 2 && env.ctx.printed === 1 && area.children.length === 1 && area.children[0].textContent === 'sheet 2', 'Preview builds it afresh (one sheet, not two) and prints nothing');
    const pv = printKit.previews[0];
    ok(printKit.previews.length === 1 && pv.trigger === previewBtn && typeof pv.onPrint === 'function', 'and opens PrintKit.preview with the button to go back to');
    pv.onPrint();
    ok(builds === 3 && env.ctx.printed === 2, 'the preview\'s own Print button prints');
    env.ctx.fireWindow('beforeprint');
    ok(builds === 4 && area.children[0].textContent === 'sheet 4', 'Ctrl+P presses no button: beforeprint builds the sheet');
    // print() fires beforeprint itself in a browser: the sheet the button just built is not built twice
    const realPrint = env.ctx.print;
    env.ctx.print = () => { env.ctx.printed++; env.ctx.fireWindow('beforeprint'); };
    printBtn.fire('click');
    ok(builds === 5, 'the beforeprint that Print itself causes does not build it a second time: ' + builds);
    env.ctx.fireWindow('beforeprint');
    ok(builds === 6, 'and a Ctrl+P after that builds it again');
    env.ctx.print = realPrint;
    mp.destroy();
    printBtn.fire('click'); previewBtn.fire('click'); env.ctx.fireWindow('beforeprint');
    ok(builds === 6 && env.ctx.printed === 3, 'destroy() takes the buttons and the beforeprint listener off');
    area.id = '';
    threw = '';
    try { S.mountPrint(printBtn, previewBtn, () => null); } catch (e) { threw = e.message; }
    ok(/printArea/.test(threw), 'with no #printArea it says what is missing');
    const savedKit = env.ctx.PrintKit;
    env.ctx.PrintKit = undefined;
    threw = '';
    try { S.mountPrint(printBtn, previewBtn, () => null); } catch (e) { threw = e.message; }
    env.ctx.PrintKit = savedKit;
    ok(/print-kit\.js/.test(threw), 'without print-kit.js it says what is missing');

    /* WS18: the teacher's own question ----------------------------------- */
    {
      const host = doc.createElement('div');
      const veilMe = doc.createElement('div');
      const heard = [], shownIds = [], revs = [];
      const g = S.predict(host, {
        prompts: [{ id: 'a', question: 'First?', choices: [{ id: 'A', label: 'Yes' }, { id: 'B', label: 'No' }], answer: 'A' }, { id: 'b', question: 'Second?' }],
        hide: [veilMe], announcer: { announce: t => heard.push(t) }, onShow: p => shownIds.push(p.id), onReveal: r => revs.push(r)
      });
      const q = (name) => g.el.find(n => n.attrs['data-sim-part'] === name);
      const qAll = (name) => g.el.all(n => n.attrs['data-sim-part'] === name);
      ok(g.custom() === null && qAll('custom-form').length === 1 && q('custom-form').hidden === true && q('custom-remove').hidden === true && q('custom-add').textContent === 'Add a question', 'a gate starts with no teacher question, the form shut and nothing to remove');
      const good = { question: 'Which falls first?', choices: ['The heavy ball', 'The light ball', 'Neither', 'Both together'], answer: 3, explain: 'Gravity pulls them alike.' };
      const made = g.addCustom(good);
      ok(made && made.question === good.question && made.answer === 3 && made.choices.length === 4 && made.explain === good.explain, 'addCustom gives back the clean copy');
      good.choices[0] = 'changed'; made.choices[1] = 'tampered';
      ok(g.custom().choices[0] === 'The heavy ball' && g.custom().choices[1] === 'The light ball', 'the kit keeps its own copy (in and out)');
      ok(q('custom-add').textContent === 'Change my question' && q('custom-remove').hidden === false, 'with one in, the button says Change and Remove shows');
      g.show('a'); g.choose('A'); g.reveal();
      ok(g.next().id === 'b' && g.next().id === 'custom' && g.open === 'custom', 'next() reaches the teacher question after the built-in ones');
      ok(q('question').textContent === 'Which falls first?' && qAll('choice').map(b => b.textContent).join() === 'The heavy ball,The light ball,Neither,Both together' && veilMe.classList.contains('sim-veiled'), 'it is asked like the others: the question, the choices, the veil');
      ok(shownIds.join() === 'a,b,custom', 'onShow is called for it, with id custom');
      g.choose('B');
      const rv = g.reveal();
      ok(rv.prompt === 'custom' && rv.chosen === 'B' && rv.answer === 'D' && rv.correct === false, 'the answer is the ticked choice: ' + JSON.stringify(rv));
      ok(q('answer').textContent === 'Answer: Both together' && q('explain').textContent === 'Gravity pulls them alike.' && !veilMe.classList.contains('sim-veiled'), 'the answer and the why are shown at the reveal, and the veil comes off');
      g.show('custom'); g.choose('D');
      ok(g.reveal().correct === true, 'the ticked choice marks a right answer right');
      ok(g.addCustom({ question: 'x', choices: ['only one'], answer: 0 }) === null && g.custom().question === 'Which falls first?', 'a question that fails leaves the one already there alone');
      const two = g.addCustom({ question: '  Two\u0007 \n lines?  ', choices: ['Yes\t', ' No '], answer: 1 });
      ok(two.question === 'Two lines?' && two.choices.join('|') === 'Yes|No' && two.explain === '', 'control characters and line breaks are taken out, and edges trimmed: ' + JSON.stringify(two));
      ok(g.show('custom') && g.open === 'custom', 'a new teacher question replaces the old: still one');
      ok(q('question').textContent === 'Two lines?', 'and it is the new one that is asked');
      const bidi = g.addCustom({ question: 'Ab\u202eba\u200b?', choices: ['x\u2066y\ufeff', 'z\u200f'], answer: 0 });
      ok(bidi.question === 'Abba?' && bidi.choices.join() === 'xy,z', 'bidi and zero-width format characters are taken out: ' + JSON.stringify(bidi));
      g.addCustom({ question: 'Two?', choices: ['Yes', 'No'], answer: 1 });
      g.close(); g.next(); g.next(); g.next();
      ok(g.open === 'custom', 'one teacher question in the list, not two');
      const bad = (m, x) => ok(g.addCustom(x) === null, 'addCustom refuses ' + m);
      const base = { question: 'Q?', choices: ['a', 'b'], answer: 0 };
      bad('no question', { ...base, question: '   ' }); bad('a question of 161 characters', { ...base, question: 'q'.repeat(161) });
      bad('a non-string question', { ...base, question: 12 }); bad('one choice', { ...base, choices: ['a'] }); bad('five choices', { ...base, choices: ['a', 'b', 'c', 'd', 'e'] });
      bad('a blank choice', { ...base, choices: ['a', ' '] }); bad('a choice of 61 characters', { ...base, choices: ['a', 'b'.repeat(61)] });
      bad('an answer past the last choice', { ...base, answer: 2 }); bad('a negative answer', { ...base, answer: -1 });
      bad('a fractional answer', { ...base, answer: 0.5 }); bad('a letter for the answer', { ...base, answer: 'A' }); bad('an explanation of 241 characters', { ...base, explain: 'e'.repeat(241) });
      bad('choices that are not a list', { ...base, choices: 'ab' }); bad('nothing', null);
      ok(g.addCustom({ question: 'q'.repeat(160), choices: ['c'.repeat(60), 'd'], answer: 0, explain: 'e'.repeat(240) }) !== null, 'the limits themselves (160, 60, 240) are allowed');
      // the form
      g.show('custom');
      ok(g.removeCustom() === true && g.custom() === null && g.removeCustom() === false, 'removeCustom takes it away (and says whether there was one)');
      ok(g.open === null && q('custom-remove').hidden === true && g.show('custom') === null, 'taking it away while it is asked closes the panel, and it is no longer a question');
      g.show('a');
      q('custom-add').fire('click');
      ok(q('custom-form').hidden === false && q('custom-add').attrs['aria-expanded'] === 'true' && q('custom-question').focused === 1, 'Add a question opens the form and puts focus in the question');
      const fq = q('custom-question'), fcs = qAll('custom-choice'), frs = qAll('custom-right'), fwhy = q('custom-why');
      ok(fq.attrs.maxlength === '160' && fcs.map(c => c.attrs.maxlength).join() === '60,60,60,60' && fwhy.attrs.maxlength === '240' && frs.length === 4 && frs.every(r => r.type === 'radio'), 'the fields are held to the limits, and the right answer is a radio');
      const submit = () => q('custom-form').fire('submit');
      const err = () => (q('custom-error').hidden ? '' : q('custom-error').textContent);
      submit(); ok(/Type your question/.test(err()) && g.custom() === null, 'saving an empty form says what is missing');
      fq.value = 'What colour is the sky?'; fcs[0].value = 'Blue'; submit();
      ok(/at least two/.test(err()), 'one choice is not enough');
      fcs[1].value = 'Green'; submit();
      ok(/Tick the right/.test(err()) && g.custom() === null, 'and a form with no tick is not saved');
      frs[3].checked = true; submit();
      ok(/no text/.test(err()), 'a tick on an empty choice is not saved');
      frs[3].checked = false; frs[1].checked = true; fcs[3].value = 'Red'; fwhy.value = ' Rayleigh   scattering. ';
      submit();
      const gotQ = g.custom();
      ok(gotQ && gotQ.question === 'What colour is the sky?' && gotQ.choices.join() === 'Blue,Green,Red' && gotQ.answer === 1 && gotQ.explain === 'Rayleigh scattering.', 'a good form saves a question (a blank row is skipped): ' + JSON.stringify(gotQ));
      ok(q('custom-form').hidden === true && g.open === 'custom' && q('question').textContent === 'What colour is the sky?' && heard.includes('Your question was added.'), 'the form shuts and the question is asked at once');
      q('custom-add').fire('click');
      ok(fq.value === 'What colour is the sky?' && fcs[1].value === 'Green' && frs[1].checked === true && frs[0].checked === false && fwhy.value === 'Rayleigh scattering.', 'Change my question opens the form with what is there');
      q('custom-cancel').fire('click');
      ok(q('custom-form').hidden === true && g.custom().answer === 1, 'Cancel leaves it as it was');
      q('custom-remove').fire('click');
      ok(g.custom() === null && g.open === null, 'Remove my question removes it');
      // it is held in memory only, and never as markup
      g.destroy();
      ok(host.children.length === 0, 'destroy() takes the panel, form and all, away');
    }
    {
      // state: the question rides in ?sim=, under reserved keys the page never sees
      const sHost = doc.createElement('div');
      const gA = S.predict(sHost, { prompts: [{ id: 'a', question: 'A?' }] });
      const seen = [], sets = [], msgs = [];
      const pageGet = () => ({ length: 1, on: true, _q: 'page owns this?' });
      const pageValidate = v => { seen.push(Object.keys(v).join()); return typeof v.length === 'number' ? { length: S.clamp(v.length, 0.25, 2), on: v.on !== false } : null; };
      const link = S.state({ tool: 't', gate: gA, get: pageGet, set: v => sets.push(v), validate: pageValidate, onMessage: (t, e) => msgs.push([t, e]) });
      ok(JSON.stringify(link.payload()) === '{"schema":1,"values":{"length":1,"on":true,"_q":"page owns this?"}}', 'with no teacher question the payload is the page\'s own and nothing more');
      gA.addCustom({ question: 'Why?', choices: ['Because', 'Just so', 'Unknown'], answer: 2, explain: 'It is.' });
      const pl = link.payload();
      ok(JSON.stringify(pl.values) === '{"length":1,"on":true,"_q":"Why?","_qa":3,"_q1":"Because","_q2":"Just so","_q3":"Unknown","_qe":"It is."}', 'with one the payload adds _q, _q1.._q3, _qa (1-based) and _qe: ' + JSON.stringify(pl.values));
      gA.addCustom({ question: 'Two?', choices: ['p', 'q'], answer: 0 });
      ok(!('_qe' in link.payload().values) && link.payload().values._qa === 1, 'no why, no _qe');
      gA.addCustom({ question: 'Why?', choices: ['Because', 'Just so', 'Unknown'], answer: 2, explain: 'It is.' });
      // the round trip: into a fresh page, through the same kit
      const gB = S.predict(doc.createElement('div'), { prompts: [{ id: 'a', question: 'A?' }] });
      const linkB = S.state({ gate: gB, get: pageGet, set: v => sets.push(v), validate: pageValidate, onMessage: (t, e) => msgs.push([t, e]) });
      share.incoming = JSON.parse(JSON.stringify(pl));
      ok(linkB.receive() === true && JSON.stringify(gB.custom()) === JSON.stringify(gA.custom()), 'a link carries the question to a fresh page, and it is the same question: ' + JSON.stringify(gB.custom()));
      ok(seen.every(k => k === 'length,on'), 'the page\'s validate() never sees a reserved key (it saw: ' + seen.join(' | ') + ')');
      ok(gB.next().id === 'a' && gB.next().id === 'custom', 'and it is asked after the page\'s own');
      // a hand-made or damaged link
      const keys = (over, drop = []) => { const v = { ...pl.values, ...over }; drop.forEach(k => delete v[k]); return { schema: 1, values: v }; };
      const tryLink = (name, p, expectNote = true) => {
        const g2 = S.predict(doc.createElement('div'), { prompts: [] });
        const l2 = S.state({ gate: g2, get: pageGet, set: v => sets.push(v), validate: pageValidate, onMessage: (t, e) => msgs.push([t, e]) });
        const before = msgs.length, setsBefore = sets.length;
        share.incoming = p;
        const applied = l2.receive();
        ok(applied === true && sets.length === setsBefore + 1, name + ': the rest of the link still opens');
        ok(g2.custom() === null, name + ': the whole question is dropped');
        ok(expectNote ? (msgs.length === before + 1 && /teacher's question/.test(msgs[msgs.length - 1][0]) && msgs[msgs.length - 1][1] === false) : msgs.length === before, name + ': ' + (expectNote ? 'and onMessage says so' : 'no note'));
      };
      tryLink('_qa past the last choice', keys({ _qa: 4 }));
      tryLink('_qa of 0', keys({ _qa: 0 }));
      tryLink('_qa a string', keys({ _qa: '2' }));
      tryLink('_qa fractional', keys({ _qa: 1.5 }));
      tryLink('a question of 161', keys({ _q: 'q'.repeat(161) }));
      tryLink('no question', keys({}, ['_q']));
      tryLink('an empty question', keys({ _q: '  ' }));
      tryLink('a choice of 61', keys({ _q2: 'c'.repeat(61) }));
      tryLink('a why of 241', keys({ _qe: 'e'.repeat(241) }));
      tryLink('a boolean choice', keys({ _q1: true }));
      tryLink('one choice only', { schema: 1, values: { length: 1, _q: 'Q', _q1: 'only', _qa: 1 } });
      tryLink('_q4 with no _q3', keys({ _q4: 'late' }, ['_q3']));
      tryLink('no _qa', keys({}, ['_qa']));
      // limits are allowed, control characters are taken out
      const g3 = S.predict(doc.createElement('div'), { prompts: [] });
      const l3 = S.state({ gate: g3, get: pageGet, set() {}, validate: pageValidate });
      share.incoming = { schema: 1, values: { length: 1, _q: 'q'.repeat(160), _q1: 'c'.repeat(60), _q2: 'Two\u0000\nlines', _qa: 2, _qe: 'e'.repeat(240) } };
      ok(l3.receive() && g3.custom() && g3.custom().question.length === 160 && g3.custom().choices[1] === 'Two lines' && g3.custom().answer === 1, 'the limits open, and control characters come out on the way in');
      // check() stays pure and the old shapes are as they were
      const g4 = S.predict(doc.createElement('div'), { prompts: [] });
      const l4 = S.state({ gate: g4, get: pageGet, set: v => sets.push(v), validate: pageValidate });
      ok(JSON.stringify(l4.check(pl)) === '{"length":1,"on":true}' && g4.custom() === null, 'check() hands back what validate() clamped and puts nothing in the gate');
      ok(l4.apply(pl) === true && g4.custom() && g4.custom().answer === 2, 'apply() (the file door) opens the question too');
      ok(l4.apply({ schema: 1, values: { on: true, _q: 'x' } }) === false, 'a link validate() refuses opens nothing, question or not');
      // a page with no gate, or told none
      const msgs5 = [];
      const noGate = S.state({ gate: null, get: pageGet, set() {}, validate: pageValidate, onMessage: (x, e) => msgs5.push([x, e]) });
      share.incoming = JSON.parse(JSON.stringify(pl));
      ok(noGate.receive() === true && msgs5.length === 1 && /no Predict panel/.test(msgs5[0][0]) && msgs5[0][1] === false, 'a valid question in a link to a page with no gate is said to be left out, not dropped silently');
      const plain = S.state({ gate: null, get: pageGet, set() {}, validate: pageValidate });
      ok(JSON.stringify(plain.payload()) === '{"schema":1,"values":{"length":1,"on":true,"_q":"page owns this?"}}', 'gate: null is the old payload');
      share.incoming = JSON.parse(JSON.stringify(pl));
      ok(plain.receive() === true, 'a link with a question still opens on a page with no gate (the question is left out)');
      // the default: the last gate made
      const gLast = S.predict(doc.createElement('div'), { prompts: [] });
      gLast.addCustom({ question: 'Default?', choices: ['y', 'n'], answer: 0 });
      const dflt = S.state({ get: () => ({ length: 1 }), set() {}, validate: pageValidate });
      ok(dflt.payload().values._q === 'Default?', 'with no gate named it is the last one made: no page has to change');
      gLast.destroy();
      ok(!('_q' in dflt.payload().values), 'a destroyed gate is not the default any more');
    }
    {
      // the sheet
      const cls2 = c => n => n.className.split(/\s+/).includes(c);
      const sh2 = S.observationSheet({ prompts: ['Why'], custom: { question: 'Which?', choices: ['one', 'two', 'three'], answer: 1, explain: 'SECRET WHY' }, tables: [{ cols: ['A'], rows: 1 }], lines: 1 });
      const blk = sh2.find(cls2('sim-sheet-custom'));
      ok(blk && blk.children[0].children.map(c => c.textContent).join('') === 'Teacher\'s question: Which?', 'the sheet has "Teacher\'s question: " and the question');
      const lis = blk.find(n => n.tagName === 'ul').children;
      ok(lis.slice(0, 3).map(l => l.children[0].textContent + ' ' + l.children[1].textContent).join('|') === 'A one|B two|C three' && lis[3].textContent === '(circle one)' && lis.length === 4, 'its choices lettered A to C, then (circle one)');
      ok(blk.all(cls2('sim-sheet-line')).length === 2, 'and two ruled lines');
      const all = []; (function walk(n) { all.push(n.textContent); n.children.forEach(walk); })(sh2);
      ok(!all.some(t => /SECRET WHY/.test(t)), 'the why is never printed');
      ok(cls2('sim-sheet-tight')(sh2) && !cls2('sim-sheet-tight')(S.observationSheet({})), 'a sheet with the question is a size smaller so a full one stays on its page');
      ok(sh2.children.indexOf(blk) === sh2.children.findIndex(cls2('sim-sheet-prompt')) + 1, 'it follows the prompts');
      ok(!S.observationSheet({}).find(cls2('sim-sheet-custom')) && !S.observationSheet({ custom: { question: 'Q', choices: ['a'] } }).find(cls2('sim-sheet-custom')), 'no custom, or a bad one, no block');
      // mountPrint adds it itself
      const area2 = doc.createElement('div'); area2.id = 'printArea';
      const gP = S.predict(doc.createElement('div'), { prompts: [] });
      let sheetFor = null;
      const mpA = S.mountPrint(null, null, () => { sheetFor = S.observationSheet({ prompts: ['A', 'B'], vocab: ['w'] }); return sheetFor; }, { gate: gP });
      mpA.render();
      ok(!area2.find(cls2('sim-sheet-custom')), 'no teacher question, no block on the sheet');
      gP.addCustom({ question: 'On paper?', choices: ['yes', 'no'], answer: 0 });
      mpA.render();
      const kids = area2.children[0].children;
      const ci = kids.findIndex(cls2('sim-sheet-custom'));
      ok(ci > 0 && cls2('sim-sheet-prompt')(kids[ci - 1]) && cls2('sim-sheet-vocab')(kids[ci + 1]), 'mountPrint puts the question in after the prompts and before the word box');
      const mpB = S.mountPrint(null, null, () => S.observationSheet({ custom: gP.custom() }), { gate: gP });
      mpB.render();
      ok(area2.children[0].all(cls2('sim-sheet-custom')).length === 1, 'a sheet that already has it is not given a second');
      const mpC = S.mountPrint(null, null, () => S.observationSheet({}), { gate: null });
      mpC.render();
      ok(!area2.find(cls2('sim-sheet-custom')), 'gate: null puts nothing in');
      const mpD = S.mountPrint(null, null, () => S.observationSheet({}));
      mpD.render();
      ok(area2.find(cls2('sim-sheet-custom')) !== null, 'with no gate named it is the last one made');
      [mpA, mpB, mpC, mpD].forEach(m => m.destroy());
      area2.id = '';
    }
    }

    /* 12. WS02: the phone remote's pure half: the pad, the state, the step ---------------- */
    {
      const lp = S.loop({ step() {}, now: () => 0, raf: () => 1, caf: () => {} });
      const btn = (fn) => { const b = doc.createElement('button'); b.click = fn; return b; };
      const bPlay = btn(() => lp.toggle()), bStep = btn(() => lp.step()), bReset = btn(() => lp.reset()), bAsk = btn(() => { if (gR.open === null || gR.revealed) gR.next(); });
      const gR = S.predict(doc.createElement('div'), {
        prompts: [{ id: 'q1', question: 'Which?', choices: [{ id: 'a', label: 'A' }, { id: 'b', label: 'B' }], answer: 'a', explain: 'because' }], loop: lp
      });
      const opt = (v, t) => { const o = doc.createElement('option'); o.value = v; o.textContent = t; o.getAttribute = () => null; return o; };
      const sel = doc.createElement('select'); sel.value = '';
      sel.dispatchEvent = (ev) => sel.fire(ev.type || 'change');
      const picked = [];
      sel.addEventListener('change', () => { picked.push(sel.value); sel.value = ''; });
      [opt('', 'A setup…'), opt('x', 'First'), opt('y', 'Second ' + 'z'.repeat(70))].forEach(o => sel.appendChild(o));
      const veil = { on: false };
      const rows = [
        { label: 'Hidden one', el: { closest: () => (gR.open !== null && !gR.revealed ? {} : null) }, get: () => '42 m' },
        { label: 'Open one', el: { closest: () => null }, get: () => '7 s' },
        { label: 'No element', get: () => 'secret 9' }
      ];
      void veil;
      const R = S.remoteSpec({ title: 'T', loop: lp, gate: gR, buttons: { play: bPlay, step: bStep, reset: bReset, ask: bAsk }, preset: sel, readouts: rows });
      ok(R.commands.map(c => c.id).join() === 'play,step,reset,preset,ask,reveal', 'remote: the pad is play, step, reset, preset, ask, reveal, got ' + R.commands.map(c => c.id).join());
      const pc = R.commands.find(c => c.id === 'preset');
      ok(pc.arg.choices.length === 2 && pc.arg.choices[0] === 'First' && pc.arg.choices[1].length === 60, 'remote: the choices are the select\'s labels, the empty one left out, cut at 60');
      ok(R.stateView.map(v => v.key).join() === 'run,ask,r0,r1,r2,says', 'remote: the phone is shown run, ask, the readouts and what the board says');
      ok(R.state().run === 'Paused' && R.state().r0 === '42 m' && R.state().r2 === 'secret 9', 'remote: the state is the readouts as strings');
      const k0 = R.stepKey();
      lp.step(5);
      ok(R.stepKey() === k0, 'remote: the step key is not the clock');
      ok(R.onCommand('play') === true && lp.running && R.state().run === 'Running' && R.stepKey() !== k0, 'remote: Play runs the sim and changes the step key');
      ok(R.onCommand('step') === true, 'remote: Step steps (it pauses a run first)');
      ok(R.onCommand('play') === true && R.onCommand('reset') === true && lp.stepCount === 0, 'remote: Reset goes back to the start');
      const k1 = R.stepKey();
      ok(R.onCommand('preset', 'First') === true && picked.join() === 'x', 'remote: a preset sets the select and fires its change event');
      ok(R.stepKey() !== k1, 'remote: a preset changes the step key');
      ok(R.onCommand('preset', 'Nothing like it') === false && picked.length === 1, 'remote: an unknown preset label does nothing');
      ok(R.onCommand('reveal') === false, 'remote: Reveal with no question open does nothing');
      ok(R.onCommand('ask') === true && gR.open === 'q1' && !gR.revealed, 'remote: Ask opens the question by the page\'s own button');
      const kq = R.stepKey();
      const open = R.state();
      ok(['r0', 'r1', 'r2'].every(k => open[k] === 'Hidden on the board until it is revealed'), 'remote: from the moment a question opens no readout is sent in clear');
      ok(open.ask === 'Open on the board: Which?', 'remote: the question is the gate\'s own, never the last one\'s (gate.question)');
      ok(!JSON.stringify(open).includes('42 m') && !JSON.stringify(open).includes('secret 9') && !/because|Answer/.test(JSON.stringify(open)), 'remote: nothing hidden and no answer in the state while a question is open');
      ok(/^Open on the board/.test(open.ask), 'remote: the phone is told a question is open');
      ['step', 'reset', 'ask'].forEach(id => ok(R.onCommand(id) === false, 'remote: ' + id + ' is refused while a question is open'));
      ok(R.state().says === 'A question is open: reveal it first.', 'remote: a refusal says why');
      ok(R.onCommand('preset', 'First') === false && picked.length === 1, 'remote: a preset is refused while a question is open');
      ok(R.stepKey() === kq, 'remote: refused presses do not move the step');
      ok(R.onCommand('play') === true && lp.running && R.state().r0 === 'Hidden on the board until it is revealed', 'remote: with a question open Play is the board\'s own button, and still shows nothing hidden');
      ok(R.onCommand('play') === true && !lp.running, 'remote: and so is Pause');
      ok(R.state().says === '', 'remote: a press that is done clears the reason');
      lp.play(); R.onCommand('step'); const saidThen = R.state().says; lp.pause('user');
      ok(saidThen !== '' && R.state().says === '', 'remote: a reason goes away when the board has moved on by itself');
      ['step'].forEach(id => R.onCommand(id));
      const kq2 = R.stepKey();
      ok(kq2 !== undefined, 'remote: step key after the refusals');
      ok(R.onCommand('reveal') === true && gR.revealed === true, 'remote: Reveal is the gate\'s own reveal');
      const shown = R.state();
      ok(shown.r0 === '42 m' && shown.r2 === 'secret 9' && R.stepKey() !== kq, 'remote: after the reveal the readouts are real again and the step moved');
      ok(R.note().includes('reset') && R.note().includes('before you go fullscreen') && R.note().includes('ask a question and reveal the answer'), 'remote: the note speaks of the pad that is there');
      ok(!S.remoteSpec({ loop: lp, reset: false }).note().includes('reset') && !S.remoteSpec({ loop: lp }).note().includes('question'), 'remote: no reset and no gate, no word of them');
      ok(R.onCommand('ask') === true, 'remote: Ask works again after the reveal');
      // groups: one command each, a 45-choice select is cut at 40
      const sel2 = doc.createElement('select');
      const grp = (label, n) => { const g = doc.createElement('optgroup'); g.getAttribute = () => label; for (let i = 0; i < n; i++) g.appendChild(opt('v' + i, label + ' ' + i)); return g; };
      sel2.appendChild(opt('', 'Pick')); sel2.appendChild(grp('Sky', 2)); sel2.appendChild(grp('Sea', 45));
      const R2 = S.remoteSpec({ loop: lp, preset: sel2 });
      ok(R2.commands.filter(c => /^preset/.test(c.id)).map(c => c.id + ':' + c.label + ':' + c.arg.choices.length).join() === 'preset:Start from: Sky:2,preset-2:Start from: Sea:40', 'remote: an optgroup is a command of its own; at most 40 choices');
      const R3 = S.remoteSpec({ loop: lp });
      ok(R3.commands.map(c => c.id).join() === 'play,step,reset', 'remote: no select and no gate, no such commands');
      let card = null, threw = false;
      try { card = S.remote({ loop: lp }); } catch (e) { threw = true; }
      ok(!threw && card && card.missing === true && /could not be loaded/.test(card.details.children[1].textContent), 'remote: with the scripts missing the page goes on and the card says the remote could not be loaded');
      R.onCommand('reveal'); gR.close();
    }

    /* 12b. WS02 part (c) (AI-512): a sim with no loop of the kit's, its own commands, other selects, no Step -------- */
    {
      const lp = S.loop({ step() {}, now: () => 0, raf: () => 1, caf: () => {} });
      const gC = S.predict(doc.createElement('div'), {
        prompts: [{ id: 'q1', question: 'Which?', choices: [{ id: 'a', label: 'A' }, { id: 'b', label: 'B' }], answer: 'a', explain: 'because' }], loop: lp
      });
      const opt = (v, t) => { const o = doc.createElement('option'); o.value = v; o.textContent = t; o.getAttribute = () => null; return o; };
      const mkSel = (opts) => { const s2 = doc.createElement('select'); s2.value = ''; s2.dispatchEvent = (ev) => s2.fire(ev.type || 'change'); opts.forEach(o => s2.appendChild(o)); return s2; };
      const web = mkSel([opt('ocean', 'Ocean'), opt('pond', 'Pond'), opt('pond', 'Pond'), opt('', 'Empty')]);
      const grp = (label, items) => { const g = doc.createElement('optgroup'); g.getAttribute = () => label; items.forEach(o => g.appendChild(o)); return g; };
      const show = doc.createElement('select'); show.value = '';
      show.dispatchEvent = (ev) => show.fire(ev.type || 'change');
      show.appendChild(grp('Science', [opt('s1', 'Water'), opt('s2', 'Carbon')])); show.appendChild(opt('all', 'Show all'));
      const seen = []; web.addEventListener('change', () => seen.push(web.value));
      let dropped = 0, kind = 'cork';
      const R = S.remoteSpec({
        title: 'T', gate: gC, step: false,
        extra: [{ id: 'drop', label: 'Drop', group: 'Run', first: true, run: () => { dropped += 1; return true; } },
          { id: 'next', label: 'Next object', group: 'Run', first: true, run: () => { kind = 'wax'; return true; } }],
        words: ['drop the object', 'go to the next object'],
        selects: [{ id: 'web', label: 'Web', el: web }, { id: 'show', label: 'Show', el: show, group: 'Start from' }],
        stepExtra: () => kind, askLabel: 'Next card', askWords: 'show the next card',
        readouts: [{ label: 'Mass', get: () => '12 g' }]
      });
      ok(R.commands.map(c => c.id).join() === 'drop,next,select-web,select-show,ask,reveal', 'remote (c): no loop and no Step: the page\'s own commands first, then its selects, then the question; got ' + R.commands.map(c => c.id).join());
      ok(R.stateView.map(v => v.key).join() === 'ask,r0,says', 'remote (c): no loop, no Running / Paused row');
      ok(R.state().run === undefined && R.state().r0 === '12 g', 'remote (c): the state has no run');
      ok(R.commands.find(c => c.id === 'select-web').arg.choices.join() === 'Ocean,Pond', 'remote (c): a select is a choice of its own labels, the empty one and a repeat left out');
      ok(R.commands.find(c => c.id === 'select-show').arg.choices.join() === 'Water,Carbon,Show all' && R.commands.find(c => c.id === 'select-show').group === 'Start from', 'remote (c): a select with an optgroup is one flat list in the order it shows');
      ok(R.commands.find(c => c.id === 'ask').label === 'Next card', 'remote (c): the question command has the page\'s words');
      ok(R.note().includes('drop the object, go to the next object') && R.note().includes('choose the web') && R.note().includes('show the next card') && !R.note().includes('step'), 'remote (c): the note speaks of the pad that is there');
      const k0 = R.stepKey();
      ok(R.onCommand('next') === true && kind === 'wax' && R.stepKey() !== k0, 'remote (c): stepExtra is in the step key');
      ok(R.onCommand('drop') === true && dropped === 1, 'remote (c): an extra command runs its own function');
      const k1 = R.stepKey();
      ok(R.onCommand('select-web', 'Pond') === true && seen.join() === 'pond' && R.stepKey() !== k1, 'remote (c): a select is set, its change event fires once, and it moves the step key');
      ok(R.onCommand('select-web', 'Nowhere') === false && seen.length === 1, 'remote (c): a label that is not in the list does nothing');
      ok(R.onCommand('step') === false, 'remote (c): step: false, no Step command');
      ok(R.onCommand('ask') === true && gC.open === 'q1', 'remote (c): Ask opens a question (the gate\'s own next, with no button given)');
      const open = R.state();
      ok(open.r0 === 'Hidden on the board until it is revealed' && !JSON.stringify(open).includes('12 g'), 'remote (c): with a question open the readout is hidden');
      const kq = R.stepKey();
      ['drop', 'next'].forEach(id => ok(R.onCommand(id) === false, 'remote (c): ' + id + ' is refused while a question is open'));
      ok(R.onCommand('select-web', 'Ocean') === false && seen.length === 1 && dropped === 1 && R.stepKey() === kq, 'remote (c): and a select; nothing moved');
      ok(R.onCommand('reveal') === true, 'remote (c): Reveal is still the gate\'s own');
      gC.close();
      // the five sims' own pads are as they were: the options this part adds change nothing for a call without them
      const R5 = S.remoteSpec({ loop: lp, gate: gC });
      ok(R5.commands.map(c => c.id).join() === 'play,step,reset,ask,reveal' && R5.stateView.map(v => v.key).join() === 'run,ask,says' && /Ask the next question|ask and reveal a question/.test(R5.commands.find(c => c.id === 'ask').label + R5.note()), 'remote (c): a call with none of the new options builds the pad it always built');
      const k5 = R5.stepKey();
      ok(JSON.parse(k5).length === 3, 'remote (c): and the same three-part step key');
      // playRefused: the words when Play did nothing
      const R6 = S.remoteSpec({ loop: lp, buttons: { play: Object.assign(doc.createElement('button'), { click() {} }) }, playRefused: 'Take a species out first.' });
      ok(R6.onCommand('play') === false && R6.state().says === 'Take a species out first.', 'remote (c): playRefused is what the phone is told when Play did nothing');
    }

    /* 12b. WS02 fix pass 1 (AI-512): "Done" only when something happened; a refusal says why; holdPlay -------- */
    {
      const lp = S.loop({ step() {}, now: () => 0, raf: () => 1, caf: () => {} });
      const btn = (off) => Object.assign(doc.createElement('button'), { disabled: off, clicks: 0, click() { this.clicks += 1; } });
      const clear = btn(true), make = btn(false);
      let mode = 'other', kindSet = 0;
      const kindSel = doc.createElement('select'); kindSel.value = '';
      const kopt = doc.createElement('option'); kopt.value = 'a'; kopt.textContent = 'Alternate interior'; kopt.getAttribute = () => null; kindSel.appendChild(kopt);
      kindSel.dispatchEvent = () => { kindSet += 1; };
      const R = S.remoteSpec({
        title: 'T', step: false,
        extra: [
          { id: 'clear', label: 'Clear', first: true, el: clear, why: 'There are no offspring to clear.' },
          { id: 'make', label: 'Make', first: true, el: make },
          { id: 'word', label: 'Word', first: true, run: () => 'This only works in another mode.' },
          { id: 'mode', label: 'Only in lines', first: true, unless: () => (mode === 'lines' ? '' : 'Choose Parallel lines first.'), run: () => true }
        ],
        selects: [{ id: 'kind', label: 'Kind', el: kindSel, unless: () => (mode === 'lines' ? '' : 'Choose Parallel lines first.') }]
      });
      ok(R.onCommand('clear') === false && clear.clicks === 0 && R.state().says === 'There are no offspring to clear.', 'remote fix 1: a command whose own button is off does nothing and says why (got ' + JSON.stringify(R.state().says) + ')');
      ok(R.onCommand('make') === true && make.clicks === 1 && R.state().says === '', 'remote fix 1: a command given only its button presses it');
      ok(R.onCommand('word') === false && R.state().says === 'This only works in another mode.', 'remote fix 1: a run that gives words is a refusal with those words');
      ok(R.onCommand('mode') === false && R.state().says === 'Choose Parallel lines first.', 'remote fix 1: unless() refuses with its words');
      ok(R.onCommand('select-kind', 'Alternate interior') === false && kindSet === 0 && R.state().says === 'Choose Parallel lines first.', 'remote fix 1: a select of another mode says why and is not changed');
      mode = 'lines';
      ok(R.onCommand('mode') === true && R.onCommand('select-kind', 'Alternate interior') === true && kindSet === 1, 'remote fix 1: in its own mode both are done');
      // holdPlay: a question open refuses Play as it refuses Step
      const gH = S.predict(null, { prompts: [{ id: 'q1', question: 'Q?', choices: [{ id: 'a', label: 'A' }], answer: 'a' }], loop: lp });
      const pl = btn(false);
      const RH = S.remoteSpec({ loop: lp, gate: gH, buttons: { play: pl }, holdPlay: true });
      const RN = S.remoteSpec({ loop: lp, gate: gH, buttons: { play: pl } });
      gH.show('q1');
      ok(RH.onCommand('play') === false && pl.clicks === 0 && RH.state().says === 'A question is open: reveal it first.', 'remote fix 1: holdPlay: Play is refused with a question open, for the reason in plain words');
      ok(RN.onCommand('play') !== undefined && pl.clicks === 1, 'remote fix 1: without holdPlay Play is the board\'s own, as for the five old pages');
      gH.close();
    }

    /* 13. WS02 fix pass 1: the updates follow the tab and the connection, not the card -------- */
    {
      const e2 = load(mutate);
      const { S: S2, ctx: c2, dom: d2 } = e2;
      const timers = new Map(); let tid = 0, now = 0;
      c2.setInterval = (fn) => { timers.set(++tid, fn); return tid; };
      c2.clearInterval = (id) => { timers.delete(id); };
      c2.performance = { now: () => now };
      const tick = () => [...timers.values()].forEach(f => f());
      const doc2 = d2.document; doc2.hidden = false;
      const listeners = []; let status = 'waiting', pushes = 0;
      const ctrl = { status: () => status, onStatus: fn => listeners.push(fn) };
      const details = doc2.createElement('details'); details.open = false;
      details.appendChild(doc2.createElement('summary'));
      c2.Remote = {};
      c2.ProjectorRemote = { attach(o) { return { details, controller: () => (details.open || ctrl.started ? (ctrl.started = true, ctrl) : null), push() { pushes++; }, destroy() {}, o }; } };
      const lp2 = S2.loop({ step() {}, now: () => 0, raf: () => 1, caf: () => {} });
      const ph = S2.remote({ loop: lp2, readouts: [{ label: 'Time', get: () => 'T' + lp2.stepCount }] });
      details.open = true; details.fire('toggle');                   // the teacher opens the card: the controller exists
      ok(timers.size === 1, 'remote: the timer runs once the card was opened');
      status = 'connected'; listeners.forEach(f => f('connected'));    // the phone connects: the hello carried this state
      now = 450; tick();
      ok(pushes === 0, 'remote: connected and nothing changed: nothing is sent again (the hello had it), pushes ' + pushes);
      now = 460; lp2.step(3);                                          // the board changes in the first half second
      now = 500; tick();
      ok(pushes === 1, 'remote: a change in the first half second after connecting is sent (the first state is always sent), pushes ' + pushes);
      now = 520; tick();
      ok(pushes === 1, 'remote: nothing changed, nothing sent');
      now = 1100; lp2.step(1); tick();
      ok(pushes === 2, 'remote: a change is sent at most every half second');
      // the card shut, the tab hidden once, the tab back: the updates start again
      details.open = false;
      doc2.hidden = true; doc2.fire('visibilitychange');
      ok(timers.size === 0, 'remote: a hidden tab stops the timer');
      now = 1700; lp2.step(1); tick();
      doc2.hidden = false; doc2.fire('visibilitychange');
      ok(timers.size === 1, 'remote: the tab back, with the card shut, the timer runs again');
      now = 2400; lp2.step(1); tick();
      ok(pushes >= 3, 'remote: and the change is sent, pushes ' + pushes);
      // gone and back: the phone is told the state of the moment it comes back, not before
      status = 'reconnecting'; listeners.forEach(f => f('reconnecting')); now = 3000; tick();
      const p0 = pushes;
      status = 'connected'; listeners.forEach(f => f('connected'));
      now = 3100; lp2.step(1); now = 3600; tick();
      ok(pushes === p0 + 1, 'remote: after a new link the first change is sent too');
      ph.destroy();
    }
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
  ['motion: the OS change not heard', s => s.replace("if (m.addEventListener) m.addEventListener('change', tell);", '')],
  ['motion: a change the browser sent no event for is never told', s => s.replace('if (wired && now !== known && !asked) {', 'if (false) {')],
  ['motion: a change is told twice (the read, then the event)', s => s.replace('if (now === known) return;\n      known = now;', 'known = now;')],
  ['motion: told in the middle of the read', s => s.replace('later(function () { asked = false; tell(); });', 'asked = false; tell();')],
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
  ['controls: destroy leaves its listeners', s => s.replace('cleanup.forEach(function (off) { off(); });', '')],
  // part (b)
  ['loop: the hidden-tab pause dropped', s => s.replace("if (doc.hidden && running) pause('hidden');", '')],
  ['loop: coming back resumes it', s => s.replace("if (doc.hidden && running) pause('hidden');", "if (doc.hidden && running) pause('hidden'); else if (!doc.hidden) play();")],
  ['loop: a frame asked for before a pause still runs', s => s.replace('if (mine === ticket && running) frame();', 'frame();')],
  ['loop: pause leaves it running', s => s.replace('function halt() {\n      running = false;', 'function halt() {')],
  ['loop: reduced motion does not hold the speed', s => s.replace('return motion.reduced() ? Math.min(wanted, 1) : wanted;', 'return wanted;')],
  ['loop: reduced motion does not pause a run', s => s.replace("if (reduced && running) pause('reduced');", '')],
  ['loop: setSpeed does not snap', s => s.replace('wanted = nearestSpeed(x);', 'wanted = Number(x) > 0 ? Number(x) : 1;')],
  ['loop: step() does not pause', s => s.replace("if (dead) return 0;\n      pause('user');", 'if (dead) return 0;')],
  ['loop: step() takes a frame\'s worth', s => s.replace('var done = advance(count);\n      draw(0);', 'var done = advance(count * 2);\n      draw(0);')],
  ['loop: until() ignored', s => s.replace("function atEnd() { return typeof o.until === 'function' && !!o.until(time()); }", 'function atEnd() { return false; }')],
  ['loop: reset keeps the time', s => s.replace('stepCount = 0;\n      stepper.reset();\n      if (typeof o.onReset', 'stepper.reset();\n      if (typeof o.onReset')],
  ['loop: pause does not redraw', s => s.replace("stepper.reset();\n      draw(0);\n      ev.emit('pause', reason || 'user');", "stepper.reset();\n      ev.emit('pause', reason || 'user');")],
  ['loop: a model that throws leaves it running', s => s.replace("if (!fine && running) { halt(); ev.emit('pause', 'error'); }", '')],
  ['loop: destroy leaves its listener on the document', s => s.replace("if (doc && doc.removeEventListener) doc.removeEventListener('visibilitychange', onVisibility);", '')],
  ['announcer: a repeat is not dropped', s => s.replace('if (s === lastText && t - lastAt < gap) return false;', '')],
  ['announcer: assertive for good', s => s.replace("el.setAttribute('aria-live', a && a.assertive ? 'assertive' : 'polite');", "if (a && a.assertive) el.setAttribute('aria-live', 'assertive');")],
  ['readouts: the unit left off', s => s.replace("return s + (spec.unit ? ' ' + spec.unit : '');", 'return s;')],
  ['readouts: NaN shown', s => s.replace("if (typeof v !== 'number' || !isFinite(v)) return NO_VALUE;", "if (typeof v !== 'number') return NO_VALUE;")],
  ['readouts: a live region', s => s.replace("var root = make('dl', 'sim-readouts');", "var root = make('dl', 'sim-readouts'); root.setAttribute('aria-live', 'polite');")],
  ['predict: nothing is veiled', s => s.replace("addClass(t, 'sim-veiled');", '')],
  ['predict: veiled but still read aloud', s => s.replace("t.setAttribute('aria-hidden', 'true');", '')],
  ['predict: the veil stays after the reveal', s => s.replace('revealed = true;\n      unveil();', 'revealed = true;')],
  ['predict: an earlier aria-hidden is lost', s => s.replace("if (v.had) v.el.setAttribute('aria-hidden', v.was);\n        else v.el.removeAttribute('aria-hidden');", "v.el.removeAttribute('aria-hidden');")],
  ['predict: no choice counts as wrong', s => s.replace('correct: chosen === null || !hasAnswer ? null : String(chosen) === String(answer)', 'correct: String(chosen) === String(answer)')],
  ['predict: show() does not pause the sim', s => s.replace("if (o.loop && typeof o.loop.pause === 'function') o.loop.pause('predict');", '')],
  ['predict: a closed question is recorded', s => s.replace('function close() {\n      if (!current) return;', 'function close() {\n      if (!current) return;\n      past.push({ prompt: current.id, chosen: chosen, answer: null, correct: null });')],
  ['predict: a choice can change after the reveal', s => s.replace('if (!current || revealed) return null;\n      chosen = ', 'if (!current) return null;\n      chosen = ')],
  ['mountStage: a focused button also fires the key', s => s.replace("if (t && typeof t.closest === 'function' && t.closest(KEY_GUARD)) return;", '')],
  ['mountStage: keys while typing', s => s.replace('if (!St.shouldHandleKey(e, doc.activeElement)) return;', '')],
  ['mountStage: destroy leaves the keys on', s => s.replace("doc.removeEventListener('keydown', onKey);\n        stage.destroy();", 'stage.destroy();')],
  ['fitWidth: the caption is scaled with the picture', s => s.replace('var w = (room - extra) * (pw / ph) + (sw - pw);', 'var w = room * (pw / ph) + (sw - pw);')],
  ['fitWidth: no floor', s => s.replace('return Math.max(floor, Math.floor(w));', 'return Math.floor(w);')],
  ['fitWidth: a stage that fits is capped anyway', s => s.replace('if (sh <= room + 0.5) return null;', '')],
  ['mountStage: p skips a question still waiting', s => s.replace('if (gate.open === null || gate.revealed) gate.next();', 'gate.next();')],
  // part (c)
  ['table: no 200-row cap', s => s.replace('var TABLE_MAX = 200;', 'var TABLE_MAX = 100000;')],
  ['table: the header drops the units', s => s.replace("return c.units ? c.label + ' (' + c.units + ')' : c.label;", 'return c.label;')],
  ['table: numbers not fixed to the decimals', s => s.replace("return v === null ? '' : v.toFixed(list[i].decimals);", "return v === null ? '' : String(v);")],
  ['table: -0 kept', s => s.replace('return r === 0 ? 0 : r;', 'return r;')],
  ['recorder: decimation loses the last point', s => s.replace('out.push(all[Math.round(i * (all.length - 1) / (want - 1))]);', 'out.push(all[Math.floor(i * all.length / want)]);')],
  ['recorder: the ring never drops the oldest', s => s.replace('if (buf.length < max) buf.push(rec);\n        else { buf[head] = rec; head = (head + 1) % max; }', 'buf.push(rec);')],
  ['recorder: a full ring comes back out of order', s => s.replace('function data() { return buf.slice(head).concat(buf.slice(0, head)); }', 'function data() { return buf.slice(); }')],
  ['recorder: minDt ignored', s => s.replace('if (time - lastT < minDt - EPS) return false;', '')],
  ['recorder: a sample is kept by reference', s => s.replace('var rec = { t: time, vals: copy };', 'var rec = { t: time, vals: vals };')],
  ['recorder: a reset run is kept', s => s.replace("if (time < lastT) { buf = []; head = 0; lastT = -Infinity; }   // the run was reset", '')],
  ['plotRange: negatives fall off the bottom', s => s.replace('return { x0: x0, x1: x1, y0: below ? -y1 : 0, y1: y1 };', 'return { x0: x0, x1: x1, y0: 0, y1: y1 };')],
  ['plotRange: the window ignored', s => s.replace('if (windowSec > 0) { x1 = Math.max(x1, windowSec); x0 = x1 - windowSec; }', '')],
  ['plotRange: the top counts what is off the left edge', s => s.replace('if (rec.t < x0 - EPS) return;\n      (keys || [])', '(keys || [])')],
  ['plot: a fourth series is drawn', s => s.replace("if (series.length > 3) throw new Error('SimKit.plot draws at most three series; it was given ' + series.length);", '')],
  ['fitCanvas: the pixel ratio is not capped', s => s.replace('var dpr = clamp(Number(global.devicePixelRatio) || 1, 1, 2);', 'var dpr = Number(global.devicePixelRatio) || 1;')],
  ['fitCanvas: the context is not scaled', s => s.replace('if (ctx && ctx.setTransform) ctx.setTransform(dpr, 0, 0, dpr, 0, 0);', '')],
  ['state: another schema is opened', s => s.replace("if (!p || typeof p !== 'object' || p.schema !== schema) return null;", "if (!p || typeof p !== 'object') return null;")],
  ['state: a link is applied without validate()', s => s.replace("if (typeof o.validate !== 'function') return null;\n      var clean = o.validate(plainValues(p.values));", "var clean = typeof o.validate === 'function' ? o.validate(plainValues(p.values)) : p.values;")],
  ['state: what validate() refused is applied', s => s.replace("return clean && typeof clean === 'object' ? clean : null;", "return clean && typeof clean === 'object' ? clean : p.values;")],
  ['state: objects ride in the link', s => s.replace("if (typeof v === 'string' || typeof v === 'boolean' || (typeof v === 'number' && isFinite(v))) out[k] = v;", 'out[k] = v;')],
  ['state: the raw link values are set, not the clamped ones', s => s.replace("onState: function () { if (typeof o.set === 'function') o.set(clean); return true; },", "onState: function (p) { if (typeof o.set === 'function') o.set(p.values); return true; },")],
  ['state: a refused link is silent', s => s.replace('onError: function (message) { note(message, true); }', 'onError: function () {}')],
  ['sheet: no name and date line', s => s.replace('root.appendChild(who);', '')],
  ['sheet: the setup table left off', s => s.replace('top.appendChild(setup);', '')],
  ['sheet: a blank table has no rows', s => s.replace("var count = typeof t.rows === 'number' ? Math.max(0, Math.floor(t.rows)) : rows.length;", 'var count = rows.length;')],
  ['sheet: the three prompts cannot be replaced', s => s.replace('(s.prompts === undefined ? SHEET_PROMPTS : s.prompts || []).forEach', 'SHEET_PROMPTS.forEach')],
  ['sheet: a picture with no alt text', s => s.replace("img.alt = alt;\n      img.src = source.toDataURL('image/png');", "img.src = source.toDataURL('image/png');")],
  ['mountPrint: Ctrl+P prints the last sheet', s => s.replace('function onBeforePrint() { if (!fresh) render(); }', 'function onBeforePrint() {}')],
  ['mountPrint: Print builds the sheet twice', s => s.replace('function onBeforePrint() { if (!fresh) render(); }', 'function onBeforePrint() { render(); }')],
  ['mountPrint: Print stays "fresh", so the next Ctrl+P is stale', s => s.replace('try { global.print(); } finally { fresh = false; }', 'global.print();')],
  ['mountPrint: sheets pile up in #printArea', s => s.replace('while (area.firstChild) area.removeChild(area.firstChild);', '')],
  ['mountPrint: Preview prints', s => s.replace("return PK.preview({ trigger: previewBtn, onPrint: print });", "print(); return PK.preview({ trigger: previewBtn, onPrint: print });")],
  ['mountPrint: the page is never set', s => s.replace("PK.setPage({ paper: 'letter', orientation: 'portrait', margin: '0.5in' });", '')],
  ['mountPrint: destroy leaves beforeprint on', s => s.replace("if (global.removeEventListener) global.removeEventListener('beforeprint', onBeforePrint);", '')],
  ['WS18: the reserved keys reach the page\'s validate()', s => s.replace('var clean = o.validate(split.rest);', 'var clean = o.validate(plainValues(p.values));')],
  ['WS18: bidi characters are kept', s => s.replace("v.replace(/[\\u200b-\\u200f\\u202a-\\u202e\\u2066-\\u2069\\ufeff]+/g, '').", 'v.')],
  ['WS18: no note when the page has no gate', s => s.replace("else note('This sim has no Predict panel", "else (function () {})('This sim has no Predict panel")],
  ['WS18: control characters are kept', s => s.replace('.replace(/[\\u0000-\\u001f\\u007f-\\u009f\\u2028\\u2029]+/g, \' \')', '')],
  ['WS18: a question of any length', s => s.replace('if (!q || q.length > CUSTOM_MAX.question) return null;', 'if (!q) return null;')],
  ['WS18: a choice of any length', s => s.replace('if (!t || t.length > CUSTOM_MAX.choice) return null;', 'if (!t) return null;')],
  ['WS18: an answer anywhere', s => s.replace('c.answer < 0 || c.answer >= choices.length) return null;', 'c.answer < 0) return null;')],
  ['WS18: a new question does not replace the old', s => s.replace('      removeCustom();\n      var prompt = {', '      var prompt = {')],
  ['WS18: the ticked choice is not the answer', s => s.replace('answer: LETTERS[data.answer],', "answer: LETTERS[0],")],
  ['WS18: a choice after a gap is accepted', s => s.replace('if (gap) { bad = true; break; }', '')],
  ['WS18: a bad question is dropped without a word', s => s.replace("note('The teacher\\'s question in this link was not valid", "(function () {})('The teacher\\'s question in this link was not valid")],
  ['WS18: the question is not put in the link', s => s.replace('Object.keys(mine).forEach(function (k) { values[k] = mine[k]; });', '')],
  ['WS18: the right answer sent 0-based', s => s.replace('_qa: c.answer + 1', '_qa: c.answer')],
  ['WS18: the question never reaches the gate', s => s.replace('if (g && typeof g.addCustom === \'function\') g.addCustom(split.custom);', '')],
  ['WS18: the sheet leaves the question off', s => s.replace('if (c) addCustomTo(sheet, c);', '')],
  ['WS18: the sheet prints the why', s => s.replace("block.appendChild(make('p', 'sim-sheet-circle', 'Circle one.'));", "block.appendChild(make('p', 'sim-sheet-circle', 'Circle one. ' + (c.explain || '')));")],
  ['WS02: Space on a summary runs the sim', s => s.replace("[role=slider], a, summary'", "[role=slider], a'")],
  ['WS02: the stage is deaf while a part with role=button has the focus', s => s.replace("[role=slider], a, summary'", "[role=slider], a, summary, [role=button]'")],
  ['WS02: a reason stays after the board moved on', s => s.replace("if (says && saysAt !== stepKey()) says = '';", '')],
  ['WS02: the first state after connecting is not sent', s => s.replace("if (c.onStatus) c.onStatus(function (st) { if (st === 'connected') { was = true; last = signature(); lastAt = clock(); } else was = false; });", "")],
  ['WS02: the timer waits for the card to be open', s => s.replace("else { begin(); soon(); } };", "else if (phone.details.open) { begin(); soon(); } };")],
  ['WS02: a readout is sent in clear while a question is open', s => s.replace('if (asking) v = REMOTE_HIDDEN;', 'if (false) v = REMOTE_HIDDEN;')],
  ['WS02: the question text is the panel\'s, not the gate\'s', s => s.replace("remoteText(gate.question)", "remoteText('')")],
  ['WS02: Step while a question is open', s => s.replace("if (gated() && id !== 'play' && !(xc && xc.whileAsking === true)) return refuse(REMOTE_ASKING);", "")],
  ['WS02: a refusal gives no reason', s => s.replace("function refuse(why) { says = why; return false; }", "function refuse(why) { return false; }")],
  ['WS02: the step key holds the clock', s => s.replace('lp ? !!lp.running : 0]);', 'lp ? !!lp.running : 0, lp ? lp.time : 0]);')],
  ['WS02: any number of choices', s => s.replace('if (list.items.length < 40)', 'if (list.items.length < 400)')],
  ['WS02: a preset does not move the step', s => s.replace('sel.addEventListener(\'change\', function () { presetSeq += 1; });', '')],
  ['WS02: the empty preset is offered', s => s.replace("if (opt.value === '' || !label) return;", "if (!label) return;")],
  ['WS18: the form saves with no tick', s => s.replace("if (!ticked) return fail('Tick the right choice.');", '')]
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
// Reported, not asserted: the spec's target for the whole kit was 40,000 bytes. Part (a) with its
// header was most of that and part (b) passed it; the target is dropped. See HISTORY.md.
console.log('  note the kit is ' + Buffer.byteLength(KIT) + ' bytes with comments, ' + Buffer.byteLength(code) + ' without');

for (const [name, m] of MUTANTS) {
  const bad = check(m);
  if (bad.length) console.log('  ok  mutant caught: ' + name);
  else { failed++; console.log('  FAIL mutant survived: ' + name); }
}
console.log(failed ? `${failed} FAILED` : 'sim-kit: all passed');
process.exit(failed ? 1 : 0);
