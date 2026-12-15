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
// name upright, so nobody reads a name sideways across a room.
import { ROOM, deskBox, shortNames } from './seating.mjs';

const MIN_FONT = 24, MAX_FONT = 56, HEAD_H = 56, FRONT_H = 44, PAD = 24;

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

/** The scale that fits the box in the room the stage has, never below 1 (a desk smaller than its
    floor size cannot hold a name this big) and never above 3. */
export function fitScale(box, width, height) {
  const availW = Math.max(200, width - PAD * 2);
  const availH = Math.max(200, height - HEAD_H - FRONT_H - PAD * 2);
  return Math.max(1, Math.min(3, availW / box.w, availH / box.h));
}

/** The one font size every desk uses: the largest in [24, 56] at which every WORD fits the narrowest
    desk (a name of two words, "Sam L.", may wrap between them). 24 is the floor. A word is never
    split inside: at the floor a word that still does not fit its desk is clipped with an ellipsis
    (renderFindSeat() puts `fs-clip` on that desk), because "Camero/n" is worse than "Camer...".
    `measure(text, px)` -> width in px. */
export function fitFont(model, scale, measure) {
  const names = model.desks.map(d => d.name).filter(Boolean);
  if (!names.length) return MIN_FONT;
  const inner = (Math.min(...model.desks.filter(d => d.name).map(d => d.w * scale)) - 12) * 0.88;   // a margin: the canvas and the page may not have the same face loaded yet
  const words = [...new Set(names.flatMap(nm => nm.split(' ').filter(Boolean)))];   // every word whole; only the space between two words may break
  let best = MIN_FONT;
  for (let px = MIN_FONT; px <= MAX_FONT; px += 2) {
    if (words.every(w => measure(w, px) <= inner)) best = px; else break;
  }
  return best;
}

function canvasMeasure(doc, family) {
  const ctx = doc.createElement('canvas').getContext('2d');
  return (text, px) => { ctx.font = `700 ${px}px ${family}`; return ctx.measureText(text).width; };
}

/** Draws the model into `host` (emptied first). Returns { scale, font, box } for the caller's tests. */
export function renderFindSeat(host, model, { width, height, measure = null, doc = host.ownerDocument } = {}) {
  while (host.firstChild) host.removeChild(host.firstChild);
  const make = (tag, cls, text) => { const n = doc.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; };
  const box = modelBox(model);
  const scale = fitScale(box, width, height);
  const family = host.ownerDocument.defaultView.getComputedStyle(host).fontFamily || 'sans-serif';
  const font = fitFont(model, scale, measure || canvasMeasure(doc, family));

  const head = make('div', 'fs-head');
  head.appendChild(make('h2', 'fs-title', 'Find your seat'));
  if (model.title) head.appendChild(make('span', 'fs-sub', model.title));
  host.appendChild(head);

  const room = make('div', 'fs-room');
  const W = Math.ceil(box.w * scale), H = Math.ceil(box.h * scale);
  room.style.width = W + 'px';
  room.style.height = H + 'px';
  room.style.setProperty('--fs-font', font + 'px');
  const at = (n, r) => {
    n.style.left = Math.round((r.x - box.x) * scale) + 'px';
    n.style.top = Math.round((r.y - box.y) * scale) + 'px';
    n.style.width = Math.round(r.w * scale) + 'px';
    n.style.height = Math.round(r.h * scale) + 'px';
  };
  model.marks.forEach(m => { const n = make('div', 'fs-mark', m.label || m.kind); at(n, m); room.appendChild(n); });
  const deskNodes = [];
  model.desks.forEach(d => {
    const n = make('div', d.name ? 'fs-desk fs-named' : 'fs-desk', d.name);
    at(n, d);
    room.appendChild(n);
    if (d.name) deskNodes.push(n);
  });
  const front = make('div', 'fs-front', 'FRONT OF ROOM');
  host.appendChild(front);
  host.appendChild(room);
  // A word the desk cannot hold at this size (the floor, on a crowded room) is clipped with an
  // ellipsis on one line, never broken: measure the real layout, a range over each name's text.
  // A line wider than the desk's inside is a word that did not fit.
  let clipped = 0;
  deskNodes.forEach(n => {
    const range = doc.createRange();
    range.selectNodeContents(n);
    const cs = n.ownerDocument.defaultView.getComputedStyle(n);
    const inside = n.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
    if ([...range.getClientRects()].some(r => r.width > inside + 0.5) || n.scrollWidth > n.clientWidth + 1) {
      n.classList.add('fs-clip');
      n.style.lineHeight = n.clientHeight + 'px';
      clipped++;
    }
  });
  return { scale, font, box, clipped };
}
