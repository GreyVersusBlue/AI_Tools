// scg-tents.js — desk name tents for 005 (WG24).
//
// A tent is a landscape sheet folded along its middle: the name is on both halves, the top half
// upside down, so it reads right from the teacher's side and the student's. One tent to a page
// uses the full sheet; two to a page sets two narrower tents side by side. Every student gets a
// tent, seated or not; the name is shortNames()' first name (a last initial only where two first
// names clash), never a last name, a flag or a note.
//
//   tentItems(sections, { scope, activeId, preferredFor }) -> [{ name, section }]   pure
//   tentFontPx(name, widthPx, maxPx, measure)               -> px that fit            pure
//   renderTents(container, items, { perPage, showSection, measure, doc })  through PrintKit.renderCards
//
// PrintKit (_shared/print-kit.js) is a classic-script global; this file only calls it.
import { shortNames } from './seating.mjs';

export const TENT_PER_PAGE = [1, 2];
const MIN_PX = 28;
// Printable width of one tent's half, less its padding, in px (96 per inch): the page is letter
// landscape with 0.4 in margins (10.2 in), a pair of tents share it less the gap.
const WIDTH = { 1: 10.2 * 96 - 48, 2: (10.2 * 96 - 12) / 2 - 36 };
const MAX = { 1: 180, 2: 112 };

/** One item per student. scope 'current' is the section with id `activeId`; 'all' is every section,
    in order. `preferredFor(section)` returns a name -> preferred-name function (or null). */
export function tentItems(sections, { scope = 'current', activeId = '', preferredFor = null } = {}) {
  const list = (Array.isArray(sections) ? sections : []).filter(s => scope === 'all' || s.id === activeId);
  const out = [];
  for (const sec of list) {
    const students = Array.isArray(sec.students) ? sec.students : [];
    const pref = typeof preferredFor === 'function' ? preferredFor(sec) : null;
    const names = shortNames(students.map(st => st.name), pref);
    students.forEach((st, i) => { if (names[i]) out.push({ name: names[i], section: String(sec.name || '') }); });
  }
  return out;
}

/** The biggest font, from MIN_PX up to maxPx, at which `name` fits on one line in `widthPx`. A name
    too long even at the floor keeps the floor and wraps (the card allows it). */
export function tentFontPx(name, widthPx, maxPx, measure) {
  let px = Math.floor(maxPx);
  while (px > MIN_PX && measure(name, px) > widthPx) px -= 2;
  return Math.max(MIN_PX, px);
}

function canvasMeasure(doc, family) {
  const ctx = doc.createElement('canvas').getContext('2d');
  return (text, px) => { ctx.font = `700 ${px}px ${family}`; return ctx.measureText(text).width; };
}

/** Builds the tents into `container` (a div, #tentPrint on the page) and returns the pages as PrintKit does. */
export function renderTents(container, items, { perPage = 1, showSection = true, measure = null, doc = container.ownerDocument } = {}) {
  const per = perPage === 2 ? 2 : 1;
  const PK = globalThis.PrintKit;
  if (!PK) throw new Error('PrintKit is not loaded');
  PK.setPage({ paper: 'letter', orientation: 'landscape', margin: '0.4in' });   // the page's own @page says the same; this lets the preview draw it
  const family = doc.defaultView.getComputedStyle(container).fontFamily || 'sans-serif';
  const meas = measure || canvasMeasure(doc, family);
  const half = (item, top) => {
    const h = doc.createElement('div');
    h.className = top ? 'tent-half tent-top' : 'tent-half';
    const nm = doc.createElement('span');
    nm.className = 'tent-name';
    nm.textContent = item.name;
    nm.style.fontSize = tentFontPx(item.name, WIDTH[per], MAX[per], meas) + 'px';
    h.appendChild(nm);
    if (showSection && item.section) {
      const s = doc.createElement('span');
      s.className = 'tent-sec';
      s.textContent = item.section;
      h.appendChild(s);
    }
    return h;
  };
  return PK.renderCards(container, items, { cols: per, perPage: per }, item => {
    const card = doc.createElement('div');
    card.className = 'tent-card';
    card.appendChild(half(item, true));
    const fold = doc.createElement('div');
    fold.className = 'tent-fold';
    fold.setAttribute('aria-hidden', 'true');
    card.appendChild(fold);
    card.appendChild(half(item, false));
    return card;
  });
}
