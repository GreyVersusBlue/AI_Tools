// scg-find-seat.js — the projected "Find your seat" view of 005 (WG24).
//
// First names and where they sit, nothing else: no flag, photo, note, absent mark, rule, pinned
// or left-empty badge, and no last name unless two first names clash (shortNames()). A student
// walks in, finds their name on the screen and sits down; that is the whole job. So this file
// builds from a MODEL that holds only those things — the page hands it a section and it keeps
// the names, the desk footprints and the room's marks, and the renderer cannot reach for what
// the model never had. test/smoke-find-seat.mjs holds the DOM to that.
//
//   findSeatModel(section, { room, mirror, preferred }) -> pure, no DOM
//   renderFindSeat(host, model, { width, height, measure, doc }) -> draws into `host`
//
// Desks are drawn as their footprint (a quarter-turned desk is 70 wide and 106 tall) with the
// name upright, so nobody reads a name sideways across a room. A name is NOT bounded by its desk:
// it is a box of its own, as wide as the word needs, placed by placeLabels() so no two overlap.
import { ROOM, deskBox, shortNames } from './seating.mjs';

const MIN_FONT = 24, MAX_FONT = 56, HEAD_H = 56, FRONT_H = 44, PAD = 24, MIN_SCALE = 0.25;

/** What may be projected. `preferred(name)` is the Class Roster Hub preferred name, or ''. */
export function findSeatModel(section, { room = null, mirror = false, preferred = null } = {}) {
  const s = section || { students: [], desks: [], assign: {} };
  const students = Array.isArray(s.students) ? s.students : [];
  const short = shortNames(students.map(st => st.name), preferred);
  const nameById = new Map(students.map((st, i) => [st.id, short[i]]));
  const flip = box => (mirror ? { x0: ROOM.width - box.x1, x1: ROOM.width - box.x0, y0: box.y0, y1: box.y1 } : box);
  const desks = (s.desks || []).map(d => {
    const b = flip(deskBox(d));
    const name = nameById.get((s.assign || {})[d.id]) || '';
    return { x: b.x0, y: b.y0, w: b.x1 - b.x0, h: b.y1 - b.y0, name };
  });
  const marks = ((room && room.marks) || []).map(m => {
    const turned = m.rot === 90 || m.rot === 270;
    const w = turned ? m.h : m.w, h = turned ? m.w : m.h;
    const cx = m.x + m.w / 2, cy = m.y + m.h / 2;
    const b = flip({ x0: cx - w / 2, x1: cx + w / 2, y0: cy - h / 2, y1: cy + h / 2 });
    return { kind: String(m.kind || ''), label: String(m.label || ''), x: b.x0, y: b.y0, w: b.x1 - b.x0, h: b.y1 - b.y0 };
  });
  return { title: String(s.name || ''), desks, marks };
}

/** The box that holds every desk and mark. An empty room is the whole floor's width, so a section
    with no desks yet still draws something. */
export function modelBox(model) {
  const all = [...model.desks, ...model.marks];
  if (!all.length) return { x: 0, y: 0, w: ROOM.width, h: 400 };
  const x0 = Math.min(...all.map(r => r.x)), y0 = Math.min(...all.map(r => r.y));
  const x1 = Math.max(...all.map(r => r.x + r.w)), y1 = Math.max(...all.map(r => r.y + r.h));
  return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
}

/** The scale that fits the box in the room the stage has (never above 3). There is no floor: a room
    that is big on the floor is drawn small enough to be wholly on the stage, and the names, which are
    not bounded by their desks, keep their size. */
export function fitScale(box, width, height) {
  const availW = Math.max(200, width - PAD * 2);
  const availH = Math.max(200, height - HEAD_H - FRONT_H - PAD * 2);
  return Math.max(MIN_SCALE, Math.min(3, availW / box.w, availH / box.h));
}

const GAP = 6, PAD_X = 12;   // the clear space between two names; a name's own side padding

/** Places a name for every named desk at one font size, or returns null when they cannot all be
    placed. A name is its own box (the width of its text plus padding, `px * 1.3` tall) centred on its
    desk, NOT bounded by the desk's size, so a desk turned a quarter (70 px wide) still holds a whole
    word. Where a neighbour is in the way, the box slides within its own desk's footprint (and a
    little past it), nearest to the centre first; two boxes never overlap. Never splits a word.
    Desks are the rects in `model.desks` already multiplied by `scale`. */
export function placeLabels(desks, px, measure, { partial = false } = {}) {
  const h1 = Math.round(px * 1.3), h2 = Math.round(px * 2.3 + 4);
  const items = desks.map((d, i) => {
    const words = d.name ? d.name.split(' ').filter(Boolean) : [];
    const one = { w: Math.ceil(measure(d.name || '', px) * 1.06) + PAD_X * 2, h: h1, two: false };
    const longest = words.length > 1 ? Math.max(...words.map(wd => measure(wd, px))) : 0;
    const two = words.length > 1 ? { w: Math.ceil(longest * 1.06) + PAD_X * 2, h: h2, two: true } : null;
    return { i, d, vars: two && two.w < one.w - 10 ? [one, two] : [one], w: one.w, h: h1 };
  }).filter(it => it.d.name);
  // the most boxed-in desks first: those with the most neighbours close by have the fewest places to go
  const reach = it => items.filter(o => o !== it && Math.abs(o.d.cx - it.d.cx) < (o.w + it.w) / 2 + 40 && Math.abs(o.d.cy - it.d.cy) < h1 * 3).length;
  const order = [...items].sort((a, b) => reach(b) - reach(a) || a.d.cy - b.d.cy || a.d.cx - b.d.cx);
  const placed = [];
  for (const it of order) {
    const { d } = it;
    let found = null;
    for (const v of it.vars) {
      const rx = d.w / 2 + 8, ry = d.h / 2 + v.h * 0.25;
      const cands = [];
      for (let dy = -ry; dy <= ry + 0.1; dy += 6) for (let dx = -rx; dx <= rx + 0.1; dx += 8) cands.push([dx, dy]);
      cands.sort((a, b) => (Math.abs(a[0]) * 0.5 + Math.abs(a[1])) - (Math.abs(b[0]) * 0.5 + Math.abs(b[1])));
      const hit = ([dx, dy]) => placed.some(o => Math.abs(o.cx - (d.cx + dx)) < (o.w + v.w) / 2 + GAP && Math.abs(o.cy - (d.cy + dy)) < (o.h + v.h) / 2 + GAP);
      const c = cands.find(x => !hit(x));
      if (c) { found = { ...it, w: v.w, h: v.h, two: v.two, cx: d.cx + c[0], cy: d.cy + c[1] }; break; }
    }
    if (!found) {
      if (!partial) return null;
      // Last resort for this one desk: its own footprint, as wide as the desk, one line, clipped.
      found = { ...it, w: Math.max(40, d.w - 4), h: h1, two: false, cx: d.cx, cy: d.cy, clip: true };
    }
    placed.push(found);
  }
  return placed;
}

/** The layout of the whole stage: the largest scale (the room whole on the stage) at which every name
    fits at the floor, then the largest font at that scale. `measure(text, px)` -> width in px.
    Returns { scale, font, labels, bounds } where labels are in stage px relative to the room's
    top-left, or, when even the smallest room cannot hold them at 24 px, the clip fallback
    (`clip: true`: each name is as wide as the gap to its neighbours allows, with an ellipsis). */
export function layoutFindSeat(model, width, height, measure) {
  const box = modelBox(model);
  const named = model.desks.filter(d => d.name);
  const scaled = scale => model.desks.map(d => ({ name: d.name, w: d.w * scale, h: d.h * scale, cx: (d.x + d.w / 2 - box.x) * scale, cy: (d.y + d.h / 2 - box.y) * scale }));
  const bounds = (desks, labels) => {
    const rs = [...desks.map(d => ({ l: d.cx - d.w / 2, r: d.cx + d.w / 2, t: d.cy - d.h / 2, b: d.cy + d.h / 2 })),
      ...labels.map(o => ({ l: o.cx - o.w / 2, r: o.cx + o.w / 2, t: o.cy - o.h / 2, b: o.cy + o.h / 2 }))];
    return { l: Math.min(...rs.map(r => r.l)), r: Math.max(...rs.map(r => r.r)), t: Math.min(...rs.map(r => r.t)), b: Math.max(...rs.map(r => r.b)) };
  };
  const availW = Math.max(200, width - PAD * 2), availH = Math.max(200, height - HEAD_H - FRONT_H - PAD * 2);
  for (let scale = Math.min(3, fitScale(box, width, height)); scale >= MIN_SCALE - 1e-9; scale -= 0.02) {
    const desks = scaled(scale);
    if (!named.length) return { scale, font: MIN_FONT, labels: [], bounds: bounds(desks, []), desks };
    let labels = placeLabels(desks, MIN_FONT, measure);
    if (!labels) continue;
    const bd = bounds(desks, labels);
    if (bd.r - bd.l > availW || bd.b - bd.t > availH) continue;
    let font = MIN_FONT, best = labels;
    for (let px = MIN_FONT + 2; px <= MAX_FONT; px += 2) {
      const l2 = placeLabels(desks, px, measure);
      if (!l2) break;
      const b2 = bounds(desks, l2);
      if (b2.r - b2.l > availW || b2.b - b2.t > availH) break;
      font = px; best = l2;
    }
    return { scale, font, labels: best, bounds: bounds(desks, best), desks };
  }
  return null;
}

function canvasMeasure(doc, family) {
  const ctx = doc.createElement('canvas').getContext('2d');
  return (text, px) => { ctx.font = `700 ${px}px ${family}`; return ctx.measureText(text).width; };
}

/** Draws the model into `host` (emptied first). Returns { scale, font, box, clipped } for the caller's tests. */
export function renderFindSeat(host, model, { width, height, measure = null, doc = host.ownerDocument, onFontsLoaded = null } = {}) {
  while (host.firstChild) host.removeChild(host.firstChild);
  const make = (tag, cls, text) => { const n = doc.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; };
  const box = modelBox(model);
  const family = host.ownerDocument.defaultView.getComputedStyle(host).fontFamily || 'sans-serif';
  const m = measure || canvasMeasure(doc, family);
  // A canvas measures with the face that is loaded NOW. If the page's own face is still arriving, the
  // sizes below are those of the fallback face and would be wrong a moment later: ask for it, and the
  // caller draws again when it is here (`onFontsLoaded`). Once it is loaded this does not fire.
  if (!measure && onFontsLoaded && doc.fonts && doc.fonts.check && !doc.fonts.check('700 24px ' + family)) {
    doc.fonts.load('700 24px ' + family).then(onFontsLoaded, () => {});
  }
  let lay = layoutFindSeat(model, width, height, m);
  let clipped = 0;
  if (!lay) {
    // Last resort (a room too crowded for every name at 24 px at any size): the desks at the largest
    // scale that fits, each name as wide as its desk and clipped with an ellipsis, never split.
    const scale = fitScale(box, width, height);
    const desks = model.desks.map(d => ({ name: d.name, w: d.w * scale, h: d.h * scale, cx: (d.x + d.w / 2 - box.x) * scale, cy: (d.y + d.h / 2 - box.y) * scale }));
    const labels = placeLabels(desks, MIN_FONT, m, { partial: true });
    lay = { scale, font: MIN_FONT, labels, desks, bounds: { l: Math.min(...desks.map(d => d.cx - d.w / 2)), t: Math.min(...desks.map(d => d.cy - d.h / 2)), r: Math.max(...desks.map(d => d.cx + d.w / 2)), b: Math.max(...desks.map(d => d.cy + d.h / 2)) } };
  }
  const { scale, font, labels, bounds } = lay;

  const head = make('div', 'fs-head');
  head.appendChild(make('h2', 'fs-title', 'Find your seat'));
  if (model.title) head.appendChild(make('span', 'fs-sub', model.title));
  host.appendChild(head);

  // The room is the box that holds the desks and every name (a name may reach past its desk).
  const room = make('div', 'fs-room');
  const ox = -bounds.l, oy = -bounds.t;
  room.style.width = Math.ceil(bounds.r - bounds.l) + 'px';
  room.style.height = Math.ceil(bounds.b - bounds.t) + 'px';
  room.style.setProperty('--fs-font', font + 'px');
  const place = (n, l, t, w, h) => {
    n.style.left = Math.round(l) + 'px'; n.style.top = Math.round(t) + 'px';
    n.style.width = Math.round(w) + 'px'; n.style.height = Math.round(h) + 'px';
  };
  model.marks.forEach(mk => { const n = make('div', 'fs-mark', mk.label || mk.kind); place(n, (mk.x - box.x) * scale + ox, (mk.y - box.y) * scale + oy, mk.w * scale, mk.h * scale); room.appendChild(n); });
  const byDesk = new Map(labels.map(o => [o.i, o]));
  const deskRects = lay.desks;
  model.desks.forEach((d, i) => {
    const r = deskRects[i];
    const n = make('div', d.name ? 'fs-desk fs-named' : 'fs-desk');
    place(n, r.cx - r.w / 2 + ox, r.cy - r.h / 2 + oy, r.w, r.h);
    room.appendChild(n);
    if (!d.name) return;
    const o = byDesk.get(i);
    const lab = make('span', 'fs-label' + (o.clip ? ' fs-clip' : '') + (o.two ? ' fs-two' : ''), d.name);
    // the name's box, in the desk's own coordinates (it may reach past the desk on every side)
    lab.style.left = Math.round(o.cx - o.w / 2 - (r.cx - r.w / 2)) + 'px';
    lab.style.top = Math.round(o.cy - o.h / 2 - (r.cy - r.h / 2)) + 'px';
    lab.style.width = Math.round(o.w) + 'px';
    lab.style.height = Math.round(o.h) + 'px';
    if (o.clip) lab.style.lineHeight = Math.round(o.h) + 'px';
    n.appendChild(lab);
    if (o.clip) clipped++;
  });
  host.appendChild(make('div', 'fs-front', 'FRONT OF ROOM'));
  host.appendChild(room);
  return { scale, font, box, clipped };
}
