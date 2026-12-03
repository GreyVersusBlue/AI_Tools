/* sim-kit.js — the simulation kit. Improvement list S01. `window.SimKit`.

   Every science interactive (S02 on) is meant to share one toolbar, one
   play/pause/step behaviour, one drag, one set of sliders and one answer to
   "the teacher has asked for less motion". This file is where that lives, so
   that a teacher who has used one simulation has used all of them.

   IT IS BUILT IN THREE PARTS. This is part (a). What is here today:

       SimKit.clamp(v, lo, hi)
       SimKit.roundTo(v, step)          0.1 + 0.2 to step 0.1 is 0.3, not 0.30000000000000004
       SimKit.snapTo(v, step, origin)   the nearest origin + k * step
       SimKit.nudge(value, key, shift, { step, big, min, max })
                                        the value a key press gives, or null
                                        when the key is not one that moves
       SimKit.fixedStepper({ dt, maxFrame })   the pure core of the loop
       SimKit.motion                    reduced(), onChange(fn), _force(v)
       SimKit.drag(el, opts)            pointer and keyboard drag of one handle
       SimKit.controls(container, specs, opts)   sliders, steppers, toggles,
                                        choices, buttons, groups

   Still to come, and deliberately NOT stubbed here (a stub that does nothing
   is worse than a missing name: a page would load and silently not work):

       part (b)  loop, predict, readouts, announcer, mountStage
       part (c)  snapshot, state, observationSheet, mountPrint, fitCanvas,
                 recorder, plot, and the pendulum fixture with its browser suite

   Each part adds functions above the `global.SimKit = {` at the bottom and
   names them there; nothing in part (a) should need reshaping for them.
   `BACKLOG.md` ("The simulation kit") says exactly what (b) and (c) owe.

   ── fixedStepper ────────────────────────────────────────────────────────
       var s = SimKit.fixedStepper({ dt: 1/120, maxFrame: 0.1 });
       var r = s.advance(wallSeconds, speed);   // { steps, alpha }
       s.reset();
   A simulation advances in fixed steps of `dt` seconds of its own time, so
   the same sliders give the same motion on a fast laptop and a slow
   Chromebook. `advance` is told how much wall time passed since the last
   frame and at what speed the sim runs; it answers how many whole steps to
   take now and how far (0 to 1) the picture is into the next one. A gap
   longer than `maxFrame` is treated as `maxFrame`: a tab that was hidden for
   a minute does not come back and run a minute of physics in one frame. The
   division is floored with a 1e-9 epsilon, because 0.3 / 0.1 is
   2.9999999999999996 in floating point and must be 3 steps.

   ── motion ──────────────────────────────────────────────────────────────
   `SimKit.motion.reduced()` reads `(prefers-reduced-motion: reduce)` live;
   `onChange(fn)` calls fn(reduced) when it changes and returns an off
   function; `_force(true | false | null)` is for suites only. THE POLICY
   EVERY SIM FOLLOWS when it is true: the sim opens paused, never autoplays,
   never tweens (a change jumps to its end state), speed is capped at 1x, and
   every state stays reachable through Step and the sliders. Pressing Play is
   still allowed: the teacher asked for it. Five pages each read the media
   query themselves; a sim page does not, it asks here.

   ── drag ────────────────────────────────────────────────────────────────
       var d = SimKit.drag(el, {
         coords:   'svg' (default when el is inside an <svg>) | 'element' | 'client'
         frame:    for 'element': the element the point is measured from
                   (default el itself, right for a canvas; a handle that moves
                   passes its container)
         logical:  { w, h } for 'element': scale to that size (a 900x600 canvas
                   drawn smaller on screen still reports 0..900, 0..600)
         position: () => ({ x, y })  where the handle is now, in that space.
                   Give it: without it the kit only knows where it last put
                   the handle, which is wrong as soon as a slider moves it.
         bounds:   { minX, maxX, minY, maxY } or a function returning that;
                   any side left out is open
         axis:     'x' | 'y' | none (both)
         snap:     a number, or { x, y, originX, originY }
         keyboardStep: 10, keyboardBig: 50
         label:    aria-label, if el has no name of its own
         onStart(p, ev), onMove(p, ev), onEnd(p, ev)
         onNudge(dx, dy, ev, p)   a key moved it; without this, onMove(p, ev)
         onCancel(p)              Escape or a cancelled pointer; p is the start
         valueText(p)             what a screen reader says for p
       });
       d.destroy(); d.cancel(); d.setValueText(s); d.setPosition({x, y}); d.dragging
   `p` is `{ x, y, dx, dy }`: where the HANDLE now belongs (not the pointer:
   the offset between the two when the drag began is kept, so a handle
   grabbed by its edge does not jump), after the axis lock, the snap and the
   bounds; dx and dy are measured from where it started. The kit moves
   nothing itself: the sim draws the handle at p in onMove.
   Pointer capture, `touch-action: none` and `tabindex="0"` are set here. A
   one-axis drag is `role="slider"` (aria-valuemin/max/now, aria-orientation,
   aria-valuetext); a two-axis one is `role="button"` with
   `aria-roledescription="draggable"` and a description naming the keys.
   Keys are spatial, the way the arrow points: Right +x, Left -x, Down +y,
   Up -y; on an x-only drag Up and Down act as Right and Left (the slider
   convention). Shift makes a step `keyboardBig`, and so do PageUp and
   PageDown (along y when y is free, else along x, PageUp being +x). Home and
   End go to the lower and upper bound of x (of y on a y-only drag). Escape
   during a pointer drag puts the handle back (onMove with the start, then
   onCancel).

   ── controls ────────────────────────────────────────────────────────────
       var panel = SimKit.controls(container, [
         { type: 'slider',  id, label, min, max, step, value, unit, format(v), hint, ticks: [..], onInput(v) },
         { type: 'stepper', id, label, min, max, step, value, unit, format(v), hint, onInput(v) },
         { type: 'toggle',  id, label, value, hint, onInput(v) },
         { type: 'choice',  id, label, options: [{ value, label }], value, hint, onInput(v) },
         { type: 'button',  id, label, hint, onClick(ev) },
         { type: 'group',   legend, controls: [ ...more specs ] }
       ], { legend });
       panel.el; panel.get(id); panel.set(id, v, { silent }); panel.values();
       panel.setValues(obj, { silent }); panel.disable(id | [ids], bool, why);
       panel.control(id); panel.onChange(fn(id, value, values)); panel.destroy();
   Native controls throughout: a slider is an `<input type="range">` with an
   `<output>`, its `aria-valuetext` the formatted value and unit. Every
   control's wrapper carries `data-sim-control="<id>"`, and the working parts
   inside it `data-sim-part` (`input`, `output`, `minus`, `plus`, `option`,
   `button`), which is what a suite selects on. `set` clamps to min and max
   and rounds to the step, so a value from a share link cannot put a slider
   somewhere its track does not reach. A button has no value: `values()`
   leaves it out. Ids are one flat namespace across groups; a repeat throws.
   Everything is built with createElement and textContent: no markup string
   reaches the page, so a sim page's inline-sinks count stays 0.

   The kit holds NO model (no orbit, wave, circuit or particle), no storage
   key, no network call and no library. Styles are `_shared/sim-kit.css`.

   Plain global script; see state-link.js for why not an ES module. */
(function (global) {
  'use strict';

  var doc = global.document;
  var EPS = 1e-9;

  /* ── pure numbers ────────────────────────────────────────────────── */

  function clamp(v, lo, hi) {
    if (typeof lo === 'number' && !isNaN(lo) && v < lo) return lo;
    if (typeof hi === 'number' && !isNaN(hi) && v > hi) return hi;
    return v;
  }

  /* Digits after the decimal point in the way JavaScript prints n. */
  function decimals(n) {
    var s = String(n);
    var e = s.indexOf('e-');
    if (e >= 0) {
      var mant = s.slice(0, e);
      var md = mant.indexOf('.');
      return Number(s.slice(e + 2)) + (md >= 0 ? mant.length - md - 1 : 0);
    }
    var d = s.indexOf('.');
    return d < 0 ? 0 : s.length - d - 1;
  }

  /* v printed to d places and read back: the float noise goes, the value stays. */
  function tidy(v, d) {
    if (!isFinite(v)) return v;
    return Number(v.toFixed(Math.max(0, Math.min(12, d))));
  }

  function roundTo(v, step) {
    if (!(step > 0) || !isFinite(step) || !isFinite(v)) return v;
    return tidy(Math.round(v / step) * step, decimals(step));
  }

  function snapTo(v, step, origin) {
    var o = Number(origin) || 0;
    if (!(step > 0) || !isFinite(step) || !isFinite(v)) return v;
    return tidy(o + Math.round((v - o) / step) * step, Math.max(decimals(step), decimals(o)));
  }

  /* The value a key gives. null means "not a key that moves a value", so the
     caller knows to leave the event alone. */
  function nudge(value, key, shift, o) {
    o = o || {};
    var step = o.step > 0 ? o.step : 1;
    var big = o.big > 0 ? o.big : step * 10;
    var hasMin = typeof o.min === 'number' && isFinite(o.min);
    var hasMax = typeof o.max === 'number' && isFinite(o.max);
    var by = shift ? big : step;
    var next;
    if (key === 'ArrowRight' || key === 'ArrowUp') next = value + by;
    else if (key === 'ArrowLeft' || key === 'ArrowDown') next = value - by;
    else if (key === 'PageUp') next = value + big;
    else if (key === 'PageDown') next = value - big;
    else if (key === 'Home') next = hasMin ? o.min : value;
    else if (key === 'End') next = hasMax ? o.max : value;
    else return null;
    next = tidy(next, Math.max(decimals(value), decimals(step), decimals(big)));
    return clamp(next, hasMin ? o.min : undefined, hasMax ? o.max : undefined);
  }

  /* ── fixedStepper: the pure core of the loop ─────────────────────── */

  function fixedStepper(o) {
    o = o || {};
    var dt = o.dt > 0 ? o.dt : 1 / 120;
    var maxFrame = o.maxFrame > 0 ? o.maxFrame : 0.1;
    var acc = 0;
    return {
      dt: dt,
      maxFrame: maxFrame,
      advance: function (wallSec, speed) {
        var wall = Number(wallSec);
        if (!(wall > 0)) wall = 0;
        if (wall > maxFrame) wall = maxFrame;
        var sp = speed === undefined || speed === null ? 1 : Number(speed);
        if (!(sp > 0)) sp = 0;
        acc += wall * sp;
        var steps = Math.floor(acc / dt + EPS);
        acc -= steps * dt;
        if (acc < dt * EPS) acc = 0;
        return { steps: steps, alpha: acc / dt };
      },
      pending: function () { return acc; },
      reset: function () { acc = 0; }
    };
  }

  /* ── motion ──────────────────────────────────────────────────────── */

  var motion = (function () {
    var QUERY = '(prefers-reduced-motion: reduce)';
    var forced = null;
    var listeners = [];
    var mq = null;
    var wired = false;

    function query() {
      if (mq === null) {
        try { mq = global.matchMedia ? global.matchMedia(QUERY) : false; }
        catch (e) { mq = false; }
      }
      return mq;
    }
    function reduced() {
      if (forced !== null) return forced;
      var m = query();
      return !!(m && m.matches);
    }
    function emit() {
      var now = reduced();
      listeners.slice().forEach(function (fn) { fn(now); });
    }
    function wire() {
      if (wired) return;
      wired = true;
      var m = query();
      if (!m) return;
      if (m.addEventListener) m.addEventListener('change', emit);
      else if (m.addListener) m.addListener(emit);
    }
    function onChange(fn) {
      if (typeof fn !== 'function') return function () {};
      wire();
      listeners.push(fn);
      return function () {
        var i = listeners.indexOf(fn);
        if (i >= 0) listeners.splice(i, 1);
      };
    }
    /* Suites only. true or false pins the answer; null goes back to the media query. */
    function force(v) {
      var before = reduced();
      forced = v === null || v === undefined ? null : !!v;
      if (reduced() !== before) emit();
    }
    return { reduced: reduced, onChange: onChange, _force: force };
  })();

  /* ── small DOM helpers ───────────────────────────────────────────── */

  var uidCount = 0;
  function uid(stem) {
    uidCount += 1;
    return 'sim-' + uidCount + '-' + String(stem).replace(/[^\w-]+/g, '-');
  }
  function make(tag, cls, text) {
    var n = doc.createElement(tag);
    if (cls) n.className = cls;
    if (text !== undefined && text !== null) n.textContent = String(text);
    return n;
  }
  function addClass(el, cls) {
    if (el.classList) el.classList.add(cls);
  }
  function removeClass(el, cls) {
    if (el.classList) el.classList.remove(cls);
  }

  /* ── drag ────────────────────────────────────────────────────────── */

  var DRAG_KEYS_ID = 'sim-drag-keys';
  var DRAG_KEYS_TEXT = 'Use the arrow keys to move it. Hold Shift for bigger steps. Home and End go to the left and right edges.';

  /* One hidden sentence for every two-axis handle on the page to point at. */
  function dragKeysNote() {
    var n = doc.getElementById(DRAG_KEYS_ID);
    if (!n) {
      n = make('span', 'sim-sr', DRAG_KEYS_TEXT);
      n.id = DRAG_KEYS_ID;
      n.hidden = true;
      (doc.body || doc.documentElement).appendChild(n);
    }
    return n;
  }

  function readBounds(b) {
    var v = typeof b === 'function' ? b() : b;
    return v || {};
  }

  /* A raw point, held to the axis, the snap and the bounds, in that order:
     the bounds win, so a snap can never push a handle out of its box. */
  function constrain(x, y, start, o) {
    if (o.axis === 'x') y = start.y;
    if (o.axis === 'y') x = start.x;
    var s = o.snap;
    if (typeof s === 'number') s = { x: s, y: s };
    if (s) {
      if (s.x > 0 && o.axis !== 'y') x = snapTo(x, s.x, s.originX);
      if (s.y > 0 && o.axis !== 'x') y = snapTo(y, s.y, s.originY);
    }
    var b = readBounds(o.bounds);
    if (o.axis !== 'y') x = clamp(x, b.minX, b.maxX);
    if (o.axis !== 'x') y = clamp(y, b.minY, b.maxY);
    return { x: x, y: y, dx: x - start.x, dy: y - start.y };
  }

  function drag(el, opts) {
    var o = opts || {};
    var svg = el.ownerSVGElement || (String(el.tagName).toLowerCase() === 'svg' ? el : null);
    var coords = o.coords || (svg ? 'svg' : 'element');
    var stepSmall = o.keyboardStep > 0 ? o.keyboardStep : 10;
    var stepBig = o.keyboardBig > 0 ? o.keyboardBig : stepSmall * 5;
    var last = null;          // where the kit last put the handle
    var active = null;        // { id, start, grabX, grabY } while a pointer holds it
    var dead = false;

    /* A pointer event's place in the chosen space. */
    function toSpace(ev) {
      var x = ev.clientX, y = ev.clientY;
      if (coords === 'svg' && svg && svg.getScreenCTM) {
        var m = svg.getScreenCTM();
        var inv = m && m.inverse ? m.inverse() : null;
        if (inv) return { x: inv.a * x + inv.c * y + inv.e, y: inv.b * x + inv.d * y + inv.f };
      }
      if (coords === 'element') {
        var frame = o.frame || el;
        var r = frame.getBoundingClientRect();
        var px = x - r.left, py = y - r.top;
        if (o.logical && r.width > 0 && r.height > 0) {
          px *= o.logical.w / r.width;
          py *= o.logical.h / r.height;
        }
        return { x: px, y: py };
      }
      return { x: x, y: y };
    }

    function where(fallback) {
      var p = typeof o.position === 'function' ? o.position() : null;
      if (p && isFinite(p.x) && isFinite(p.y)) return { x: Number(p.x), y: Number(p.y) };
      if (last) return { x: last.x, y: last.y };
      if (fallback) return fallback;
      var b = readBounds(o.bounds);
      return { x: isFinite(b.minX) ? b.minX : 0, y: isFinite(b.minY) ? b.minY : 0 };
    }

    function aria(p) {
      if (o.axis === 'x' || o.axis === 'y') {
        var b = readBounds(o.bounds);
        var lo = o.axis === 'x' ? b.minX : b.minY;
        var hi = o.axis === 'x' ? b.maxX : b.maxY;
        if (isFinite(lo)) el.setAttribute('aria-valuemin', String(lo));
        if (isFinite(hi)) el.setAttribute('aria-valuemax', String(hi));
        el.setAttribute('aria-valuenow', String(tidy(o.axis === 'x' ? p.x : p.y, 3)));
      }
      if (typeof o.valueText === 'function') {
        var t = o.valueText(p);
        if (t !== undefined && t !== null) setValueText(t);
      }
    }
    function setValueText(s) {
      if (o.axis === 'x' || o.axis === 'y') el.setAttribute('aria-valuetext', String(s));
      else el.setAttribute('aria-label', (o.label ? o.label + ': ' : '') + String(s));
    }

    function place(p) { last = { x: p.x, y: p.y }; aria(p); }

    function onDown(ev) {
      if (dead || active) return;
      if (ev.button !== undefined && ev.button !== 0) return;
      var pt = toSpace(ev);
      var start = where(pt);
      active = { id: ev.pointerId, start: start, grabX: pt.x - start.x, grabY: pt.y - start.y };
      try { if (el.setPointerCapture) el.setPointerCapture(ev.pointerId); } catch (e) { /* a synthetic pointer has nothing to capture */ }
      addClass(el, 'sim-dragging');
      doc.addEventListener('keydown', onDocKey, true);
      if (ev.preventDefault) ev.preventDefault();
      if (el.focus) { try { el.focus({ preventScroll: true }); } catch (e2) { el.focus(); } }
      var p = { x: start.x, y: start.y, dx: 0, dy: 0 };
      if (o.onStart) o.onStart(p, ev);
    }
    function onMove(ev) {
      if (!active || ev.pointerId !== active.id) return;
      var pt = toSpace(ev);
      var p = constrain(pt.x - active.grabX, pt.y - active.grabY, active.start, o);
      place(p);
      if (o.onMove) o.onMove(p, ev);
    }
    function release() {
      var a = active;
      active = null;
      removeClass(el, 'sim-dragging');
      doc.removeEventListener('keydown', onDocKey, true);
      try { if (a && el.releasePointerCapture) el.releasePointerCapture(a.id); } catch (e) { /* already released */ }
      return a;
    }
    function onUp(ev) {
      if (!active || ev.pointerId !== active.id) return;
      var pt = toSpace(ev);
      var a = active;
      var p = constrain(pt.x - a.grabX, pt.y - a.grabY, a.start, o);
      release();
      place(p);
      if (o.onEnd) o.onEnd(p, ev);
    }
    function cancel(ev) {
      if (!active) return;
      var a = release();
      var p = { x: a.start.x, y: a.start.y, dx: 0, dy: 0 };
      place(p);
      if (o.onMove) o.onMove(p, ev || null);
      if (o.onCancel) o.onCancel(p);
    }
    function onPointerCancel(ev) {
      if (active && ev.pointerId === active.id) cancel(ev);
    }
    function onDocKey(ev) {
      if (ev.key === 'Escape' && active) {
        ev.preventDefault();
        ev.stopPropagation();
        cancel(ev);
      }
    }

    function onKey(ev) {
      if (dead || active) return;
      if (ev.ctrlKey || ev.metaKey || ev.altKey) return;
      var k = ev.key;
      var b = readBounds(o.bounds);
      var start = where();
      var x = start.x, y = start.y;
      var nx = { step: stepSmall, big: stepBig, min: b.minX, max: b.maxX };
      var ny = { step: stepSmall, big: stepBig, min: b.minY, max: b.maxY };
      var freeX = o.axis !== 'y', freeY = o.axis !== 'x';
      var moved = null;
      if (k === 'ArrowRight' || k === 'ArrowLeft') {
        if (freeX) moved = x = nudge(x, k, ev.shiftKey, nx);
      } else if (k === 'ArrowUp' || k === 'ArrowDown') {
        /* Down the screen is +y, so the arrow is turned round for nudge(); on
           an x-only handle Up and Down are the slider's Right and Left. */
        if (freeY) moved = y = nudge(y, k === 'ArrowDown' ? 'ArrowUp' : 'ArrowDown', ev.shiftKey, ny);
        else moved = x = nudge(x, k, ev.shiftKey, nx);
      } else if (k === 'PageUp' || k === 'PageDown') {
        if (freeY) moved = y = nudge(y, k === 'PageDown' ? 'PageUp' : 'PageDown', false, ny);
        else moved = x = nudge(x, k, false, nx);
      } else if (k === 'Home' || k === 'End') {
        if (freeX) moved = x = nudge(x, k, false, nx);
        else moved = y = nudge(y, k, false, ny);
      }
      if (moved === null) return;
      ev.preventDefault();
      var p = constrain(x, y, start, o);
      place(p);
      if (o.onNudge) o.onNudge(p.dx, p.dy, ev, p);
      else if (o.onMove) o.onMove(p, ev);
    }

    /* what the handle is, to a keyboard and to a screen reader */
    el.style.touchAction = 'none';
    if (!el.hasAttribute('tabindex')) el.setAttribute('tabindex', '0');
    addClass(el, 'sim-drag');
    if (o.axis === 'x' || o.axis === 'y') {
      el.setAttribute('role', 'slider');
      el.setAttribute('aria-orientation', o.axis === 'x' ? 'horizontal' : 'vertical');
      if (o.label && !el.hasAttribute('aria-label') && !el.hasAttribute('aria-labelledby')) el.setAttribute('aria-label', o.label);
    } else {
      el.setAttribute('role', 'button');
      el.setAttribute('aria-roledescription', 'draggable');
      if (o.label && !el.hasAttribute('aria-label') && !el.hasAttribute('aria-labelledby')) el.setAttribute('aria-label', o.label);
      el.setAttribute('aria-describedby', dragKeysNote().id);
    }
    var first = where();
    aria({ x: first.x, y: first.y, dx: 0, dy: 0 });

    el.addEventListener('pointerdown', onDown);
    el.addEventListener('pointermove', onMove);
    el.addEventListener('pointerup', onUp);
    el.addEventListener('pointercancel', onPointerCancel);
    el.addEventListener('keydown', onKey);

    var api = {
      cancel: function () { cancel(null); },
      setValueText: setValueText,
      /* The sim moved the handle itself (a slider, a preset): say where. */
      setPosition: function (p) {
        if (!p || !isFinite(p.x) || !isFinite(p.y)) return;
        place({ x: Number(p.x), y: Number(p.y), dx: 0, dy: 0 });
      },
      destroy: function () {
        if (dead) return;
        if (active) release();
        dead = true;
        el.removeEventListener('pointerdown', onDown);
        el.removeEventListener('pointermove', onMove);
        el.removeEventListener('pointerup', onUp);
        el.removeEventListener('pointercancel', onPointerCancel);
        el.removeEventListener('keydown', onKey);
        removeClass(el, 'sim-drag');
      }
    };
    Object.defineProperty(api, 'dragging', { enumerable: true, get: function () { return !!active; } });
    return api;
  }

  /* ── controls ────────────────────────────────────────────────────── */

  function defaultFormat(spec) {
    var d = Math.min(6, decimals(spec.step > 0 ? spec.step : 1));
    return function (v) { return Number(v).toFixed(d); };
  }

  function controls(container, specs, opts) {
    var options = opts || {};
    var root = options.legend ? make('fieldset', 'sim-controls') : make('div', 'sim-controls');
    if (options.legend) root.appendChild(make('legend', 'sim-legend', options.legend));
    var items = {};           // id -> { spec, wrap, get, set, enable, why }
    var order = [];
    var listeners = [];
    var cleanup = [];
    var dead = false;

    function listen(node, type, fn) {
      node.addEventListener(type, fn);
      cleanup.push(function () { node.removeEventListener(type, fn); });
    }
    function values() {
      var out = {};
      order.forEach(function (id) { if (items[id].hasValue) out[id] = items[id].get(); });
      return out;
    }
    function changed(id, silent) {
      if (silent) return;
      var it = items[id];
      var v = it.get();
      if (typeof it.spec.onInput === 'function') it.spec.onInput(v);
      var all = values();
      listeners.slice().forEach(function (fn) { fn(id, v, all); });
    }
    function register(spec, it) {
      if (spec.id === undefined || spec.id === null || spec.id === '') throw new Error('SimKit.controls: a ' + spec.type + ' needs an id');
      var id = String(spec.id);
      if (items[id]) throw new Error('SimKit.controls: two controls share the id "' + id + '"');
      it.spec = spec;
      it.wrap.setAttribute('data-sim-control', id);
      items[id] = it;
      order.push(id);
    }
    /* The hint under a control, and the line that says why it is disabled:
       both are what aria-describedby points at. */
    function describe(it, target, spec) {
      var ids = [];
      if (spec.hint) {
        var hint = make('p', 'sim-hint', spec.hint);
        hint.id = uid(spec.id + '-hint');
        it.wrap.appendChild(hint);
        ids.push(hint.id);
      }
      var why = make('p', 'sim-why');
      why.id = uid(spec.id + '-why');
      why.hidden = true;
      it.wrap.appendChild(why);
      it.why = function (text) {
        why.textContent = text || '';
        why.hidden = !text;
        var list = ids.concat(text ? [why.id] : []);
        if (list.length) target.setAttribute('aria-describedby', list.join(' '));
        else target.removeAttribute('aria-describedby');
      };
      it.why('');
    }
    function numberSpec(spec) {
      var min = Number(spec.min), max = Number(spec.max);
      if (!isFinite(min)) min = 0;
      if (!isFinite(max)) max = 100;
      var step = spec.step > 0 ? Number(spec.step) : 1;
      return {
        min: min, max: max, step: step,
        fit: function (v) {
          var n = Number(v);
          if (!isFinite(n)) n = min;
          return clamp(snapTo(n, step, min), min, max);
        },
        text: function (v) {
          var f = typeof spec.format === 'function' ? spec.format : defaultFormat(spec);
          return String(f(v)) + (spec.unit ? ' ' + spec.unit : '');
        }
      };
    }

    function buildSlider(spec) {
      var n = numberSpec(spec);
      var wrap = make('div', 'sim-control sim-slider');
      var head = make('div', 'sim-control-head');
      var input = make('input', 'sim-range');
      input.type = 'range';
      input.id = uid(spec.id);
      input.setAttribute('data-sim-part', 'input');
      input.min = String(n.min); input.max = String(n.max); input.step = String(n.step);
      var label = make('label', 'sim-label', spec.label);
      label.htmlFor = input.id;
      /* aria-valuetext already speaks the value; a live <output> would say it twice. */
      var out = make('output', 'sim-value');
      out.htmlFor = input.id;
      out.setAttribute('aria-live', 'off');
      out.setAttribute('data-sim-part', 'output');
      head.appendChild(label); head.appendChild(out);
      wrap.appendChild(head); wrap.appendChild(input);
      if (spec.ticks && spec.ticks.length) {
        var list = make('datalist');
        list.id = uid(spec.id + '-ticks');
        spec.ticks.forEach(function (t) {
          var opt = make('option');
          opt.value = String(t);
          list.appendChild(opt);
        });
        input.setAttribute('list', list.id);
        wrap.appendChild(list);
      }
      var value = n.fit(spec.value === undefined ? n.min : spec.value);
      function show() {
        input.value = String(value);
        var t = n.text(value);
        out.textContent = t;
        input.setAttribute('aria-valuetext', t);
      }
      var it = {
        wrap: wrap, hasValue: true,
        get: function () { return value; },
        set: function (v) { value = n.fit(v); show(); },
        enable: function (on) { input.disabled = !on; }
      };
      register(spec, it);
      describe(it, input, spec);
      show();
      listen(input, 'input', function () { value = n.fit(input.value); show(); changed(String(spec.id)); });
      return wrap;
    }

    function buildStepper(spec) {
      var n = numberSpec(spec);
      var wrap = make('div', 'sim-control sim-stepper');
      wrap.setAttribute('role', 'group');
      var label = make('span', 'sim-label', spec.label);
      label.id = uid(spec.id + '-label');
      wrap.setAttribute('aria-labelledby', label.id);
      var row = make('div', 'sim-stepper-row');
      var minus = make('button', 'sim-btn sim-step-btn', '−');
      minus.type = 'button';
      minus.setAttribute('aria-label', 'Decrease ' + spec.label);
      minus.setAttribute('data-sim-part', 'minus');
      var plus = make('button', 'sim-btn sim-step-btn', '+');
      plus.type = 'button';
      plus.setAttribute('aria-label', 'Increase ' + spec.label);
      plus.setAttribute('data-sim-part', 'plus');
      var out = make('output', 'sim-value');
      out.setAttribute('data-sim-part', 'output');
      row.appendChild(minus); row.appendChild(out); row.appendChild(plus);
      wrap.appendChild(label); wrap.appendChild(row);
      var value = n.fit(spec.value === undefined ? n.min : spec.value);
      var enabled = true;
      function show() {
        out.textContent = n.text(value);
        minus.disabled = !enabled || value <= n.min;
        plus.disabled = !enabled || value >= n.max;
      }
      var it = {
        wrap: wrap, hasValue: true,
        get: function () { return value; },
        set: function (v) { value = n.fit(v); show(); },
        enable: function (on) { enabled = !!on; show(); }
      };
      register(spec, it);
      describe(it, wrap, spec);
      show();
      function by(sign) {
        var next = n.fit(value + sign * n.step);
        if (next === value) return;
        value = next; show(); changed(String(spec.id));
      }
      listen(minus, 'click', function () { by(-1); });
      listen(plus, 'click', function () { by(1); });
      return wrap;
    }

    function buildToggle(spec) {
      var wrap = make('div', 'sim-control sim-toggle');
      var label = make('label', 'sim-toggle-label');
      var input = make('input', 'sim-check');
      input.type = 'checkbox';
      input.setAttribute('data-sim-part', 'input');
      label.appendChild(input);
      label.appendChild(make('span', 'sim-label', spec.label));
      wrap.appendChild(label);
      input.checked = !!spec.value;
      var it = {
        wrap: wrap, hasValue: true,
        get: function () { return !!input.checked; },
        set: function (v) { input.checked = !!v; },
        enable: function (on) { input.disabled = !on; }
      };
      register(spec, it);
      describe(it, input, spec);
      listen(input, 'change', function () { changed(String(spec.id)); });
      return wrap;
    }

    function buildChoice(spec) {
      var wrap = make('fieldset', 'sim-control sim-choice');
      wrap.appendChild(make('legend', 'sim-label', spec.label));
      var name = uid(spec.id);
      var radios = [];
      var list = spec.options || [];
      list.forEach(function (opt) {
        var label = make('label', 'sim-choice-option');
        var input = make('input', 'sim-radio');
        input.type = 'radio';
        input.name = name;
        input.value = String(opt.value);
        input.setAttribute('data-sim-part', 'option');
        label.appendChild(input);
        label.appendChild(make('span', '', opt.label === undefined ? opt.value : opt.label));
        wrap.appendChild(label);
        radios.push({ input: input, value: opt.value });
        listen(input, 'change', function () { if (input.checked) changed(String(spec.id)); });
      });
      function pick(v) {
        var hit = false;
        radios.forEach(function (r) {
          r.input.checked = !hit && String(r.value) === String(v);
          if (r.input.checked) hit = true;
        });
        return hit;
      }
      if (!pick(spec.value) && radios.length) radios[0].input.checked = true;
      var it = {
        wrap: wrap, hasValue: true,
        get: function () {
          for (var i = 0; i < radios.length; i++) if (radios[i].input.checked) return radios[i].value;
          return undefined;
        },
        /* A value that is not one of the options changes nothing. */
        set: function (v) {
          var keep = it.get();
          if (!pick(v)) pick(keep);
        },
        enable: function (on) { radios.forEach(function (r) { r.input.disabled = !on; }); }
      };
      register(spec, it);
      describe(it, wrap, spec);
      return wrap;
    }

    function buildButton(spec) {
      var wrap = make('div', 'sim-control sim-button');
      var btn = make('button', 'sim-btn', spec.label);
      btn.type = 'button';
      btn.setAttribute('data-sim-part', 'button');
      wrap.appendChild(btn);
      var it = {
        wrap: wrap, hasValue: false,
        get: function () { return undefined; },
        set: function () {},
        enable: function (on) { btn.disabled = !on; }
      };
      register(spec, it);
      describe(it, btn, spec);
      listen(btn, 'click', function (ev) { if (typeof spec.onClick === 'function') spec.onClick(ev); });
      return wrap;
    }

    function build(list, into) {
      (list || []).forEach(function (spec) {
        if (!spec) return;
        if (spec.type === 'group') {
          var set = make('fieldset', 'sim-group');
          set.appendChild(make('legend', 'sim-legend', spec.legend || spec.label || ''));
          build(spec.controls, set);
          into.appendChild(set);
        } else if (spec.type === 'slider') into.appendChild(buildSlider(spec));
        else if (spec.type === 'stepper') into.appendChild(buildStepper(spec));
        else if (spec.type === 'toggle') into.appendChild(buildToggle(spec));
        else if (spec.type === 'choice') into.appendChild(buildChoice(spec));
        else if (spec.type === 'button') into.appendChild(buildButton(spec));
        else throw new Error('SimKit.controls: unknown control type "' + spec.type + '"');
      });
    }

    build(specs, root);
    if (container) container.appendChild(root);

    function need(id) {
      var it = items[String(id)];
      if (!it) throw new Error('SimKit.controls: no control "' + id + '"');
      return it;
    }

    return {
      el: root,
      get: function (id) { return need(id).get(); },
      set: function (id, v, o) {
        var it = need(id);
        if (!it.hasValue) return;
        var before = it.get();
        it.set(v);
        if (it.get() !== before) changed(String(id), o && o.silent);
      },
      values: values,
      setValues: function (obj, o) {
        var self = this;
        Object.keys(obj || {}).forEach(function (id) { if (items[id]) self.set(id, obj[id], o); });
      },
      /* disable(id | [ids], true, 'why') greys a control and says why under it;
         disable(id, false) gives it back. */
      disable: function (ids, off, why) {
        var on = off === false;
        (Array.isArray(ids) ? ids : [ids]).forEach(function (id) {
          var it = need(id);
          it.enable(on);
          it.why(on ? '' : (why || ''));
          if (on) removeClass(it.wrap, 'sim-disabled'); else addClass(it.wrap, 'sim-disabled');
        });
      },
      control: function (id) { return need(id).wrap; },
      onChange: function (fn) {
        if (typeof fn !== 'function') return function () {};
        listeners.push(fn);
        return function () {
          var i = listeners.indexOf(fn);
          if (i >= 0) listeners.splice(i, 1);
        };
      },
      destroy: function () {
        if (dead) return;
        dead = true;
        cleanup.forEach(function (off) { off(); });
        cleanup = []; listeners = [];
        if (root.parentNode) root.parentNode.removeChild(root);
      }
    };
  }

  /* Parts (b) and (c) add their functions above this line and their names below. */
  global.SimKit = {
    clamp: clamp,
    roundTo: roundTo,
    snapTo: snapTo,
    nudge: nudge,
    fixedStepper: fixedStepper,
    motion: motion,
    drag: drag,
    controls: controls
  };
})(typeof window !== 'undefined' ? window : globalThis);
