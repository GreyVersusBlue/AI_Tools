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
//   layoutFindSeat(model, availW, availH, measure)     -> pure: where everything goes
//   renderFindSeat(host, model, { width, height, measure, doc }) -> draws into `host`
//
// Desks are drawn as their footprint (a quarter-turned desk is 70 wide and 106 tall) with the
// name upright, so nobody reads a name sideways across a room. A name is NOT bounded by its desk:
// it is a box of its own, as wide as the word needs, placed by placeLabels() on its own desk.
//
// The guarantee (AI-370, held by test/smoke-find-seat-guarantee.mjs for every layout, 12 to 40
// students, at 1280x720, 1024x768 and 1920x1080, under both font sets): no text box overlaps
// another, none is clipped, ellipsized or broken inside a word, all of it is 24 px or more, nothing
// is off the stage and the stage does not scroll, and every name sits on its own desk and covers
// no other desk's centre. It is kept by construction: the whole room is shrunk, never the type
// below 24 px, until every name can be placed under those rules (mode 'names'). A room so crowded
// that no scale works (40 desks in a horseshoe on a 1024x768 projector) is drawn the other way
// (mode 'numbers'): a large number on each desk, and every first name with its desk's number in
// columns beside or under the plan. There is no third, overlapping way.
import { ROOM, deskBox, shortNames } from './seating.mjs';

const MIN_FONT = 24, MAX_FONT = 56;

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

const GAP = 6;          // the clear space between two text boxes
const PAD_X = 12;       // a name's own side padding
const NUM_PAD_X = 6;    // a desk number's
const MIN_SCALE = 0.15;

/** Boxes for every desk that has text, at one font size, or null when they cannot all be placed
    under the rules. `desks` are { text, w, h, cx, cy } in stage px (already scaled); `obstacles` are
    rects ({ l, t, r, b }) no box may touch (the room's marks).
    The rules, which are what make a name read as its own desk's:
      - a box is the width of its text plus padding, `px * hFactor` tall (a two-word name may take two
        lines, broken at its space, never inside a word), and is NOT bounded by its desk's size, so a
        desk turned a quarter (70 px wide) still holds a whole word;
      - its centre is on its own desk;
      - it covers no other desk's centre, so every desk stays visibly someone's (or empty);
      - no two boxes come within GAP of each other, and none touches an obstacle.
    Among the places that obey them it takes the one nearest the desk's centre that covers the least
    of the neighbouring desks. The most boxed-in desks are placed first; a desk with nowhere left to go
    may move one or two names already placed to another of their own places (a row of long names on
    narrow desks ends up staggered, one high, one low). */
export function placeLabels(desks, px, measure, { padX = PAD_X, hFactor = 1.3, obstacles = [] } = {}) {
  const h1 = Math.round(px * hFactor), h2 = Math.round(px * (hFactor + 1) + 4);
  const items = [];
  desks.forEach((d, i) => {
    if (!d.text) return;
    const words = d.text.split(' ').filter(Boolean);
    const one = { w: Math.ceil(measure(d.text, px) * 1.06) + padX * 2, h: h1, two: false };
    const vars = [one];
    if (words.length > 1) {
      const two = { w: Math.ceil(Math.max(...words.map(wd => measure(wd, px))) * 1.06) + padX * 2, h: h2, two: true };
      if (two.w < one.w - 10) vars.push(two);
    }
    items.push({ i, d, vars });
  });
  const centres = desks.map(d => ({ x: d.cx, y: d.cy }));
  const maxW = it => Math.max(...it.vars.map(v => v.w));
  // neighbours worth checking: desks whose footprint or centre a box of this item could reach
  items.forEach(it => {
    const reachX = maxW(it) / 2 + it.d.w / 2 + 2, reachY = h2 / 2 + it.d.h / 2 + 2;
    it.near = [];
    desks.forEach((o, k) => { if (k !== it.i && Math.abs(o.cx - it.d.cx) < reachX + o.w / 2 && Math.abs(o.cy - it.d.cy) < reachY + o.h / 2) it.near.push(k); });
  });
  // Every place a box may go that no other box decides: on its desk, clear of other desks' centres and
  // of the marks, cheapest first. Centres on a grid of at most 17 x 17, kept a little in from the edges.
  const placesOf = it => {
    if (it.places) return it.places;
    const { d } = it, out = [];
    it.vars.forEach(v => {
      const ix = Math.min(4, d.w / 4), iy = Math.min(4, d.h / 4);
      const rx = d.w / 2 - ix, ry = d.h / 2 - iy;
      const sx = Math.max(2, (2 * rx) / 16), sy = Math.max(2, (2 * ry) / 16);
      for (let dy = -ry; dy <= ry + 0.01; dy += sy) {
        for (let dx = -rx; dx <= rx + 0.01; dx += sx) {
          const cx = d.cx + dx, cy = d.cy + dy;
          const l = cx - v.w / 2, r = cx + v.w / 2, t = cy - v.h / 2, b = cy + v.h / 2;
          if (it.near.some(k => centres[k].x > l - 4 && centres[k].x < r + 4 && centres[k].y > t - 4 && centres[k].y < b + 4)) continue;   // 4 px to spare for rounding to whole px
          if (obstacles.some(o => l < o.r && o.l < r && t < o.b && o.t < b)) continue;
          let cover = 0;   // how much of the neighbouring desks it would cover, as a share of its own area
          for (const k of it.near) {
            const o = desks[k];
            const ow = Math.min(r, o.cx + o.w / 2) - Math.max(l, o.cx - o.w / 2), oh = Math.min(b, o.cy + o.h / 2) - Math.max(t, o.cy - o.h / 2);
            if (ow > 0 && oh > 0) cover += ow * oh;
          }
          // a two-line box is a last choice; then nearest the centre, covering the least
          const cost = (v.two ? 100 : 0) + (Math.abs(dx) * 0.5 + Math.abs(dy)) / Math.max(1, px) + 4 * cover / (v.w * v.h);
          out.push({ it, w: v.w, h: v.h, two: v.two, cx, cy, cost });
        }
      }
    });
    out.sort((a, b) => a.cost - b.cost);
    it.places = out;
    return out;
  };
  const clash = (a, b) => Math.abs(a.cx - b.cx) < (a.w + b.w) / 2 + GAP && Math.abs(a.cy - b.cy) < (a.h + b.h) / 2 + GAP;
  const order = [...items].sort((a, b) => b.near.length - a.near.length || a.d.cy - b.d.cy || a.d.cx - b.d.cx);
  let placed = [];
  for (const it of order) {
    const places = placesOf(it);
    if (!places.length) return null;
    const free = places.find(p => !placed.some(o => clash(o, p)));
    if (free) { placed.push(free); continue; }
    // Nowhere free: try each place in turn (the cheapest 80), moving the one or two boxes in its way
    // to places of their own that clash with nothing.
    let done = false;
    for (const p of places.slice(0, 80)) {
      const blockers = placed.filter(o => clash(o, p));
      if (blockers.length > 2) continue;
      const rest = placed.filter(o => !blockers.includes(o));
      const moved = [];
      for (const bl of blockers) {
        const alt = placesOf(bl.it).find(q => q !== bl && !clash(q, p) && !rest.some(o => clash(o, q)) && !moved.some(o => clash(o, q)));
        if (!alt) break;
        moved.push(alt);
      }
      if (moved.length === blockers.length) { placed = [...rest, ...moved, p]; done = true; break; }
    }
    if (!done) return null;
  }
  return placed.map(p => ({ i: p.it.i, text: p.it.d.text, w: p.w, h: p.h, two: p.two, cx: p.cx, cy: p.cy }));
}

const rectOf = o => ({ l: o.cx - o.w / 2, r: o.cx + o.w / 2, t: o.cy - o.h / 2, b: o.cy + o.h / 2 });
const unionOf = rs => rs.length
  ? { l: Math.min(...rs.map(r => r.l)), r: Math.max(...rs.map(r => r.r)), t: Math.min(...rs.map(r => r.t)), b: Math.max(...rs.map(r => r.b)) }
  : { l: 0, r: 0, t: 0, b: 0 };

/** The plan of the room with a text box on each desk (`texts[i]` for desk i, '' for none), as large as
    `availW` x `availH` allows: the largest scale at which every box can be placed by placeLabels() and
    the desks, marks and boxes together fit, then the largest font at that scale. Returns
    { scale, font, labels, desks, marks, bounds } in stage px (bounds is the box around all of it), or
    null when no scale works. Pure: `measure(text, px)` -> width in px. */
export function layoutPlan(model, texts, availW, availH, measure, { minFont = MIN_FONT, maxFont = MAX_FONT, padX = PAD_X, hFactor = 1.3 } = {}) {
  const box = modelBox(model);
  const scaled = scale => model.desks.map((d, i) => ({ text: texts[i] || '', w: d.w * scale, h: d.h * scale, cx: (d.x + d.w / 2 - box.x) * scale, cy: (d.y + d.h / 2 - box.y) * scale }));
  const marksAt = scale => model.marks.map(mk => ({ l: (mk.x - box.x) * scale, t: (mk.y - box.y) * scale, r: (mk.x + mk.w - box.x) * scale, b: (mk.y + mk.h - box.y) * scale }));
  const boundsOf = (desks, labels, marks) => unionOf([...desks.map(rectOf), ...labels.map(rectOf), ...marks]);
  const fits = bd => bd.r - bd.l <= availW && bd.b - bd.t <= availH;
  const any = texts.some(t => t);
  for (let scale = Math.min(3, availW / box.w, availH / box.h); scale >= MIN_SCALE; scale *= 0.97) {
    const desks = scaled(scale), marks = marksAt(scale);
    if (!any) return { scale, font: minFont, labels: [], desks, marks, bounds: boundsOf(desks, [], marks) };
    const labels = placeLabels(desks, minFont, measure, { padX, hFactor, obstacles: marks });
    if (!labels || !fits(boundsOf(desks, labels, marks))) continue;
    let font = minFont, best = labels;
    for (let px = minFont + 2; px <= maxFont; px += 2) {
      const l2 = placeLabels(desks, px, measure, { padX, hFactor, obstacles: marks });
      if (!l2 || !fits(boundsOf(desks, l2, marks))) break;
      font = px; best = l2;
    }
    return { scale, font, labels: best, desks, marks, bounds: boundsOf(desks, best, marks) };
  }
  return null;
}

/** The desk numbers: the named desks counted front to back, left to right (rows are the desks whose
    centres are within half a desk of each other), so a number is easy to find on the plan. */
export function deskNumbers(model) {
  const named = model.desks.map((d, i) => ({ i, cx: d.x + d.w / 2, cy: d.y + d.h / 2 })).filter(o => model.desks[o.i].name);
  named.sort((a, b) => a.cy - b.cy);
  const rows = [];
  named.forEach(o => { const row = rows.find(r => Math.abs(r.cy - o.cy) <= 35); if (row) row.items.push(o); else rows.push({ cy: o.cy, items: [o] }); });
  const texts = model.desks.map(() => '');
  let k = 0;
  rows.forEach(r => r.items.sort((a, b) => a.cx - b.cx).forEach(o => { texts[o.i] = String(++k); }));
  return texts;
}

const LIST_GAP = 20, COL_GAP = 24, ROW_GAP = 0, ENTRY_GAP = 14;

/** The fallback for a room too crowded for every name on its desk at 24 px: a number on each desk and,
    beside the plan or under it, every name with its desk's number in columns, alphabetical, read down.
    Tries list fonts from 32 down to 24, the list on the right and the list below, and keeps the one
    whose plan is drawn largest. Returns null only when even 24 px cannot be fitted on the stage. */
export function layoutNumbered(model, availW, availH, measure) {
  const nums = deskNumbers(model);
  const entries = model.desks.map((d, i) => ({ name: d.name, num: nums[i] })).filter(e => e.name)
    .sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: 'base' }) || Number(a.num) - Number(b.num));
  const n = entries.length;
  if (!n) return null;
  let best = null;
  for (let f = 32; f >= MIN_FONT && !best; f -= 2) {
    const rowH = Math.ceil(f * 1.2) + 2;   // rows touch; the number's box is a px in from each edge
    const numW = Math.ceil(Math.max(...entries.map(e => measure(e.num, f))) * 1.06) + NUM_PAD_X * 2;
    const nameW = Math.ceil(Math.max(...entries.map(e => measure(e.name, f))) * 1.06);
    const colW = nameW + ENTRY_GAP + numW;
    const opts = [];
    const listOf = (cols) => { const rows = Math.ceil(n / cols); cols = Math.ceil(n / rows); return { cols, rows, w: cols * colW + (cols - 1) * COL_GAP, h: rows * rowH + (rows - 1) * ROW_GAP }; };
    // on the right: as few columns as the height allows
    const rowsFit = Math.floor((availH + ROW_GAP) / (rowH + ROW_GAP));
    if (rowsFit >= 1) {
      const list = listOf(Math.ceil(n / rowsFit));
      const planW = availW - list.w - LIST_GAP;
      if (planW >= 120 && list.h <= availH) opts.push({ side: 'right', list, planW, planH: availH });
    }
    // underneath: as many columns as the width allows
    const colsFit = Math.floor((availW + COL_GAP) / (colW + COL_GAP));
    if (colsFit >= 1) {
      const list = listOf(Math.min(colsFit, n));
      const planH = availH - list.h - LIST_GAP;
      if (planH >= 80 && list.w <= availW) opts.push({ side: 'below', list, planW: availW, planH });
    }
    for (const o of opts) {
      const plan = layoutPlan(model, nums, o.planW, o.planH, measure, { maxFont: 48, padX: NUM_PAD_X, hFactor: 1.2 });
      if (plan && (!best || plan.scale > best.plan.scale + 1e-6)) best = { ...o, plan, font: f, rowH, colW, numW, entries };
    }
  }
  return best ? { mode: 'numbers', ...best, nums } : null;
}

/** The whole stage, given the room the stage has for the plan (below its heading and the front bar):
    every first name on its own desk if that can be done at 24 px or more (mode 'names'), otherwise the
    numbered plan with its list (mode 'numbers'). Never an overlap, a clipped name or a scroll at the
    projector sizes it is tested at; a phone-sized stage that cannot hold even the list may scroll down
    (mode 'numbers' with `scroll: true`), never sideways. Pure. */
export function layoutFindSeat(model, availW, availH, measure) {
  const names = layoutPlan(model, model.desks.map(d => d.name), availW, availH, measure);
  if (names) return { mode: 'names', plan: names, font: names.font };
  const numbered = layoutNumbered(model, availW, availH, measure);
  if (numbered) return numbered;
  // A stage too small for the list beside or under any plan: the list under a plan as wide as the
  // stage, at 24 px, and the stage scrolls down to it.
  const tall = layoutNumbered(model, availW, 100000, measure);
  if (tall) return { ...tall, scroll: true };
  return null;
}

function canvasMeasure(doc, family) {
  const ctx = doc.createElement('canvas').getContext('2d');
  return (text, px) => { ctx.font = `700 ${px}px ${family}`; return ctx.measureText(text).width; };
}

/** The room the stage leaves for the plan once the heading and the front bar are drawn, measured from
    the DOM so a heading that wraps, or a face that is wider than expected, is counted as it is. */
function freeSpace(host, after, width, height) {
  const stage = host.parentElement;
  const view = host.ownerDocument.defaultView;
  const hr = host.getBoundingClientRect(), ar = after.getBoundingClientRect();
  if (!stage || !hr.width || !ar.height) return { w: Math.max(200, width - 48), h: Math.max(200, height - 160) };
  const sr = stage.getBoundingClientRect(), cs = view.getComputedStyle(stage);
  const used = ar.bottom + parseFloat(view.getComputedStyle(after).marginBottom || 0) - sr.top - stage.clientTop;
  return { w: Math.floor(host.clientWidth) - 2, h: Math.floor(height - used - parseFloat(cs.paddingBottom || 0)) - 2 };
}

/** Draws the model into `host` (emptied first). Returns { mode, scale, font, box } for the caller's tests. */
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

  const head = make('div', 'fs-head');
  const title = make('h2', 'fs-title', 'Find your seat');
  head.appendChild(title);
  if (model.title) head.appendChild(make('span', 'fs-sub', model.title));
  host.appendChild(head);
  const front = make('div', 'fs-front', 'FRONT OF ROOM');
  host.appendChild(front);

  let free = freeSpace(host, front, width, height);
  let lay = layoutFindSeat(model, free.w, free.h, m);
  if (lay && lay.mode === 'numbers') {
    // the heading says how to read it; if the longer heading wraps, measure again
    title.textContent = 'Find your name, then your desk number';
    const again = freeSpace(host, front, width, height);
    if (again.h < free.h) { const l2 = layoutFindSeat(model, again.w, again.h, m); if (l2 && l2.mode === 'numbers') lay = l2; else title.textContent = 'Find your seat'; }
  }
  if (!lay) return { mode: 'none', scale: 0, font: 0, box };

  const place = (n, l, t, w, h) => {
    n.style.left = Math.round(l) + 'px'; n.style.top = Math.round(t) + 'px';
    n.style.width = Math.round(w) + 'px'; n.style.height = Math.round(h) + 'px';
  };
  const plan = lay.plan;
  const pb = plan.bounds, planW = Math.ceil(pb.r - pb.l), planH = Math.ceil(pb.b - pb.t);
  // The area holds the plan, and in numbers mode the list, at exact positions worked out above.
  let areaW = planW, areaH = planH, planX = 0, planY = 0, listX = 0, listY = 0;
  if (lay.mode === 'numbers') {
    if (lay.side === 'right') {
      areaW = planW + LIST_GAP + lay.list.w; areaH = Math.max(planH, lay.list.h);
      planY = Math.round((areaH - planH) / 2); listX = planW + LIST_GAP; listY = Math.round((areaH - lay.list.h) / 2);
    } else {
      areaW = Math.max(planW, lay.list.w); areaH = planH + LIST_GAP + lay.list.h;
      planX = Math.round((areaW - planW) / 2); listX = Math.round((areaW - lay.list.w) / 2); listY = planH + LIST_GAP;
    }
  }
  const area = make('div', 'fs-area fs-' + lay.mode);
  area.style.width = Math.ceil(areaW) + 'px';
  area.style.height = Math.ceil(areaH) + 'px';

  // The room is the box that holds the desks, the marks and every name (a name may reach past its desk).
  const room = make('div', 'fs-room');
  place(room, planX, planY, planW, planH);
  room.style.setProperty('--fs-font', plan.font + 'px');
  const ox = -pb.l, oy = -pb.t;
  model.marks.forEach((mk, k) => { const r = plan.marks[k]; const n = make('div', 'fs-mark', mk.label || mk.kind); place(n, r.l + ox, r.t + oy, r.r - r.l, r.b - r.t); room.appendChild(n); });
  const byDesk = new Map(plan.labels.map(o => [o.i, o]));
  model.desks.forEach((d, i) => {
    const r = plan.desks[i];
    const n = make('div', d.name ? 'fs-desk fs-named' : 'fs-desk');
    place(n, r.cx - r.w / 2 + ox, r.cy - r.h / 2 + oy, r.w, r.h);
    room.appendChild(n);
    const o = byDesk.get(i);
    if (!o) return;
    const lab = make('span', 'fs-label' + (o.two ? ' fs-two' : '') + (lay.mode === 'numbers' ? ' fs-num' : ''), o.text);
    // the box, in the desk's own coordinates (it may reach past the desk on every side)
    place(lab, o.cx - o.w / 2 - (r.cx - r.w / 2), o.cy - o.h / 2 - (r.cy - r.h / 2), o.w, o.h);
    n.appendChild(lab);
  });
  area.appendChild(room);

  if (lay.mode === 'numbers') {
    const list = make('ul', 'fs-list');
    list.setAttribute('aria-label', 'Names and desk numbers');
    place(list, listX, listY, lay.list.w, lay.list.h);
    list.style.setProperty('--fs-list-font', lay.font + 'px');
    lay.entries.forEach((e, k) => {
      const col = Math.floor(k / lay.list.rows), row = k % lay.list.rows;
      const li = make('li', 'fs-entry');
      place(li, col * (lay.colW + COL_GAP), row * (lay.rowH + ROW_GAP), lay.colW, lay.rowH);
      li.appendChild(make('span', 'fs-entry-name', e.name));
      const num = make('span', 'fs-entry-num', e.num);
      num.style.width = lay.numW + 'px';
      li.appendChild(num);
      list.appendChild(li);
    });
    area.appendChild(list);
  }
  host.appendChild(area);
  return { mode: lay.mode, scale: plan.scale, font: plan.font, box, scroll: !!lay.scroll };
}
