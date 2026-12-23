// seating.mjs — the Seating Chart Generator's pure logic and its save slot.
//
// Everything in here runs under plain Node with no DOM, which is the point: the
// seat solver, the constraint checker, the roster parser and the repair pass are
// arithmetic and string work, and `test/smoke-seating.mjs` drives them directly.
// The page keeps the DOM and nothing else that can be tested without a browser.
//
// The import of gvb-save is RELATIVE so Node can resolve it. A leading slash
// works only in the browser.

import { createSaveSlot } from '../../_shared/gvb-save.js';
import { repairRooms, mirrorDesks } from './seating-room.mjs';

/* ---------------------------------------------------------------------------
   Storage identity. Both of these are permanent.

   `STORAGE_KEY` is the localStorage key. The trailing `-v1` is part of the name,
   not a version counter — locked decision #36 says an adopting project keeps its
   key forever, so bumping SCHEMA_VERSION below must NOT change this string.
   Changing it abandons every chart already saved on a classroom machine, and a
   chart is the most expensive thing in this tool to rebuild.
--------------------------------------------------------------------------- */
// Read by Tools/packet-builder/providers.js (090 Packet Builder): through _shared/seating-read.js (names and desks only, never a note). Keep the shape or bump the key.
export const STORAGE_KEY = 'seating-chart-v1';
export const SCHEMA_VERSION = 1;

/** Room geometry. Desk coordinates are stored in this space, not screen pixels. */
export const ROOM = {
  width: 1280,      // floor width in layout px
  height: 900,      // maximum desk y + height
  deskW: 106,
  deskH: 70,
  grid: 22,         // snap step
  neighbor: 142,    // centre-to-centre distance that counts as "next to"
};

/* How far the floor can be zoomed on screen. Below ZOOM_MIN a desk is too
   small to aim at; above ZOOM_MAX the room is mostly off-screen and panning
   stops being navigation. Shared with the page so the wheel, the saved zoom
   level and the state repair below all agree on the same limits. */
export const ZOOM_MIN = 0.25;
export const ZOOM_MAX = 3;

export const uid = (rng = Math.random) => rng().toString(36).slice(2, 9);

/** Today as `YYYY-MM-DD` in the local timezone — a history entry's default
    date, and the input to suggestQuarter() when nothing else is known. Not
    `toISOString().slice(0,10)`, which reads UTC and drifts a date backward or
    forward for anyone west or east of Greenwich near midnight. */
export function todayISO(d = new Date()) {
  const y = d.getFullYear(), m = String(d.getMonth() + 1).padStart(2, '0'), day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

/* ---------------------------------------------------------------------------
   Shape
--------------------------------------------------------------------------- */

export function newSection(name, rng = Math.random) {
  return {
    id: uid(rng),
    name,
    students: [],   // { id, name, note, flag, photo }
    apart: [],      // [ [studentId, studentId] ]
    together: [],
    desks: [],      // { id, x, y, rot, locked }
    assign: {},     // { deskId: studentId }
    layouts: [],    // { id, name, desks, assign } — saved arrangements, see newLayout
    history: [],    // { id, date, label, quarter, desks, assign, students } — dated
                     // snapshots for the seating-history/rotation report, see newHistoryEntry
  };
}

/**
 * A saved seating arrangement: its own desks and assignment, independent of
 * whatever is currently on the floor. The roster and the constraint pairs
 * are NOT part of a layout — they belong to the section as a whole, so
 * "Testing rows" and "Group pods" for the same class share one roster.
 */
export function newLayout(name, desks, assign, rng = Math.random) {
  return {
    id: uid(rng),
    name,
    desks: (desks || []).map(d => ({ ...d })),
    assign: { ...(assign || {}) },
  };
}

/**
 * A brand-new set of charts. Passed to createSaveSlot as `defaults`, and it has
 * to be a factory rather than a literal: every section and desk carries a
 * generated id, so a shared literal would hand two resets the same ids.
 *
 * Three sections because that is the actual job — three class periods are
 * three different rooms of students, and a tool that models one chart gets
 * used for one class and then abandoned.
 */
export function freshState(rng = Math.random) {
  const sections = ['Period 1', 'Period 2', 'Period 3'].map(n => newSection(n, rng));
  return {
    sections, active: sections[0].id, theme: 'light', zoom: 'fit', lastFirst: false,
    numbered: false,        // show a seat number on every desk, on screen and on paper
    mirror: false,          // student's-eye view: the floor flipped left/right
    printNames: true,       // the three print-only toggles Quick Wins ask for
    printPhotos: true,
    printViolations: true,
    // Which quarter "now" is, for the front-row-once-per-quarter check and for
    // tagging newly recorded history entries. A default guess, not a fact —
    // this tool has no school calendar of its own; see suggestQuarter().
    currentQuarter: suggestQuarter(todayISO()),
  };
}

/* ---------------------------------------------------------------------------
   validate / repair

   validate() runs BEFORE repair() inside gvb-save, so it only asks the questions
   that separate "a saved chart" from "somebody else's JSON": is there a sections
   array with something in it. Everything finer is repair's job.
--------------------------------------------------------------------------- */

export function validateState(s) {
  return !!s && typeof s === 'object'
    && Array.isArray(s.sections) && s.sections.length > 0
    && s.sections.every(x => x && typeof x === 'object');
}

const str = (v, fallback = '') => (typeof v === 'string' ? v : fallback);
const bool = v => v === true;

/** Finite number or the fallback. Guards the NaN class described below. */
const num = (v, fallback) => (Number.isFinite(Number(v)) ? Number(v) : fallback);
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

/**
 * Runs on EVERY accepted load — localStorage, an imported file, a pasted blob,
 * including a chart this build just wrote (locked decision #37). Fill-ins go
 * here, never in migrate.
 *
 * The bug class this is written against, in this tool's terms: a desk saved
 * before some numeric field existed comes back with `undefined` in it. Feed that
 * to `Math.hypot` and the distance is NaN, `NaN <= 142` is false, so every desk
 * reads as having no neighbours — at which point auto-assign reports "All
 * seating rules met" while sitting a keep-apart pair elbow to elbow. No error,
 * no crash, just a constraint engine that silently stops constraining. That is
 * The Fourth Quarter's missing `speed` wearing different clothes.
 */
export function repairState(state, rng = Math.random) {
  if (!state || typeof state !== 'object') return freshState(rng);

  // Path 14 P4: rooms are written only once used, so an older chart loads as it was.
  const rooms = repairRooms(state.rooms, rng, repairDesks);
  const sections = (Array.isArray(state.sections) ? state.sections : [])
    .filter(s => s && typeof s === 'object')
    .map((s, i) => repairSection(s, i, rng, rooms));

  if (!sections.length) sections.push(newSection('Period 1', rng));

  const ids = new Set(sections.map(s => s.id));
  const active = ids.has(state.active) ? state.active : sections[0].id;

  const out = {
    sections,
    active,
    theme: state.theme === 'dark' ? 'dark' : 'light',
    zoom: repairZoom(state.zoom),
    lastFirst: bool(state.lastFirst),
    numbered: bool(state.numbered),
    mirror: bool(state.mirror),
    printNames: state.printNames === false ? false : true,
    printPhotos: state.printPhotos === false ? false : true,
    printViolations: state.printViolations === false ? false : true,
    currentQuarter: str(state.currentQuarter).trim() || suggestQuarter(todayISO()),
  };
  if (rooms.length) out.rooms = rooms;
  return out;
}

/** The saved zoom level: 'fit' (the default), 'full' (100%), or a number left
    behind by the wheel/pinch zoom. A number outside the usable range — or any
    other value, including one from a hand-edited file — falls back to 'fit'
    rather than to a floor nobody can see. */
function repairZoom(z) {
  if (z === 'full') return 'full';
  // typeof, not num(): a JSON round trip keeps a number a number, so anything
  // arriving as a string or a boolean is not a zoom level this tool wrote.
  if (typeof z === 'number' && Number.isFinite(z) && z >= ZOOM_MIN && z <= ZOOM_MAX) return z;
  return 'fit';
}


/* ---------------------------------------------------------------------------
   Rules, as they are stored (Path 14 P3). The solver's reading of them is in
   seating-solve.mjs; this is the shape-check every load runs, and the mirror
   into the old `apart`/`together` lists that keeps an older cached page honest.
--------------------------------------------------------------------------- */
export const RULE_KINDS = ['apart', 'together', 'zone', 'seat', 'empty', 'space'];
export const ZONE_NAMES = ['front', 'back', 'edge', 'notEdge'];
export const DEFAULT_PREFS = { noRepeatSeat: 2, frontRowRotation: 2, newNeighbours: 0, spreadEmpty: 0 };

const ids = (v, ok) => {
  const out = [], seen = new Set();
  for (const x of Array.isArray(v) ? v : []) {
    if (typeof x !== 'string' || !x || seen.has(x) || (ok && !ok.has(x))) continue;
    seen.add(x); out.push(x);
  }
  return out;
};
export const pairKey = (a, b) => (a < b ? a + '|' + b : b + '|' + a);

export function cleanPrefs(p) {
  const out = { ...DEFAULT_PREFS };
  if (p && typeof p === 'object') {
    for (const k of Object.keys(DEFAULT_PREFS)) {
      if (p[k] === undefined) continue;
      const n = Math.round(Number(p[k]));
      if (Number.isFinite(n)) out[k] = Math.max(0, Math.min(3, n));
    }
  }
  return out;
}

export function repairRule(raw, index, studentSet, deskSet, dropped) {
  const id = raw && typeof raw === 'object' && str(raw.id) ? raw.id : `rule:${index}`;
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) { dropped.push({ id, code: 'malformed' }); return null; }
  if (!RULE_KINDS.includes(raw.kind)) { dropped.push({ id, code: 'unknown-kind' }); return null; }
  const kind = raw.kind;
  const students = ids(raw.students, studentSet);
  const desks = ids(raw.desks, deskSet);
  const anyOf = ids(raw.anyOf, studentSet).filter(x => !students.includes(x));
  const zone = ZONE_NAMES.includes(raw.zone) ? raw.zone : '';
  const hadAnyOf = Array.isArray(raw.anyOf) && raw.anyOf.length > 0;
  let ok;
  if (kind === 'apart') ok = students.length >= 2;
  else if (kind === 'together') ok = hadAnyOf ? (students.length >= 1 && anyOf.length >= 1) : students.length >= 2;
  else if (kind === 'zone') ok = students.length >= 1 && (zone || desks.length >= 1);
  else if (kind === 'space') ok = students.length >= 1;
  else if (kind === 'seat') ok = students.length === 1 && desks.length === 1;
  else ok = desks.length >= 1;                                   // empty
  if (!ok) { dropped.push({ id, code: 'too-few' }); return null; }
  const w = Math.round(Number(raw.weight));
  // a zone rule over desks may be tied to a room's mark (Path 14 P4): it keeps the mark's id beside its desks
  const mark = kind === 'zone' && !zone && desks.length && str(raw.mark) ? str(raw.mark) : '';
  return {
    id, kind,
    hard: raw.hard === true,
    weight: Number.isFinite(w) ? Math.max(1, Math.min(3, w)) : 2,
    students: kind === 'empty' ? [] : (kind === 'seat' ? students.slice(0, 1) : students),
    desks: kind === 'zone' && zone && !desks.length ? [] : desks,
    zone: kind === 'zone' && !desks.length ? zone : '',
    anyOf: kind === 'together' ? anyOf : [],
    why: str(raw.why).trim().slice(0, 200),
    ...(mark ? { mark } : {}),
  };
}

/** The 2-member apart and together rules, as the pair lists older pages read. */
export function rulesToLegacy(rules) {
  const apart = [], together = [];
  for (const r of rules || []) {
    if (!r || r.anyOf && r.anyOf.length) continue;
    if (!r.students || r.students.length !== 2) continue;
    if (r.kind === 'apart') apart.push([r.students[0], r.students[1]]);
    else if (r.kind === 'together') together.push([r.students[0], r.students[1]]);
  }
  return { apart, together };
}

/** On load: a 2-member rule is represented by the pair lists, so the lists win
    (an older cached page that added or removed a pair is honoured, and a rule's
    hard, weight and why are kept where the pair still matches). Rules of any
    other kind or size live only in `rules`. */
export function absorbLegacy(section) {
  const students = new Set((section.students || []).map(s => s.id));
  const stored = Array.isArray(section.rules) ? section.rules : [];
  const isPair = r => r && (r.kind === 'apart' || r.kind === 'together') && Array.isArray(r.students)
    && r.students.length === 2 && !(Array.isArray(r.anyOf) && r.anyOf.length);
  const inLists = new Map();
  const note = (kind, list) => {
    for (const p of Array.isArray(list) ? list : []) {
      if (!Array.isArray(p) || p.length < 2) continue;
      const a = str(p[0]), b = str(p[1]);
      if (!a || !b || a === b || !students.has(a) || !students.has(b)) continue;
      inLists.set(kind + ':' + pairKey(a, b), [a, b]);
    }
  };
  note('apart', section.apart); note('together', section.together);
  const kept = [], matched = new Set();
  for (const r of stored) {
    if (!isPair(r)) { kept.push(r); continue; }
    const k = r.kind + ':' + pairKey(r.students[0], r.students[1]);
    if (!inLists.has(k)) continue;                                // an older page removed it
    matched.add(k); kept.push(r);
  }
  // a pair in the lists with no rule (an older page added it): a plain Must. Only
  // once `rules` is in use; a section without it is left exactly as it was.
  const rules = kept;
  if (stored.length) {
    for (const [k, p] of inLists) {
      if (matched.has(k)) continue;
      const kind = k.slice(0, k.indexOf(':'));
      rules.push({ id: `legacy:${kind}:${pairKey(p[0], p[1])}`, kind, hard: true, weight: 2, students: [p[0], p[1]], desks: [], zone: '', anyOf: [], why: '' });
    }
  }
  return { ...section, rules };
}

/** Before a save: the 2-member apart and together rules are written out as the
    old lists, so a page from before rules existed still reads them. (absorbLegacy
    has already turned every list pair into a rule, so the lists lose nothing.)
    A section with no `rules` is returned untouched. */
export function syncLegacy(section) {
  if (!section || !Array.isArray(section.rules) || !section.rules.length) return section;
  const { apart, together } = rulesToLegacy(section.rules);
  return { ...section, apart, together };
}


/** Shared by a section's live desks and every saved layout's desks. */
function repairDesks(list, rng) {
  return (Array.isArray(list) ? list : [])
    .filter(d => d && typeof d === 'object')
    .map(d => ({
      id: str(d.id) || uid(rng),
      x: clamp(num(d.x, 40), 0, ROOM.width - ROOM.deskW),
      y: clamp(num(d.y, 110), 0, ROOM.height - ROOM.deskH),
      rot: [0, 90, 180, 270].includes(num(d.rot, 0)) ? num(d.rot, 0) : 0,
      locked: bool(d.locked),
      ...(d.empty === true ? { empty: true } : {}),
    }));
}

/** Drops a seat assignment pointing at a desk or student that no longer
    exists, and a student seated at two desks at once. Shared by a section's
    live assign and every saved layout's assign. */
function cleanAssign(assign, deskIds, studentIds) {
  const out = {};
  const seated = new Set();
  for (const [deskId, sid] of Object.entries(assign && typeof assign === 'object' ? assign : {})) {
    if (!deskIds.has(deskId) || !studentIds.has(sid)) continue;
    if (seated.has(sid)) continue;
    out[deskId] = sid;
    seated.add(sid);
  }
  return out;
}

/** A saved layout's desks and assign are repaired the same way the live floor
    is — they're just a floor that isn't the one currently on screen. */
function repairLayout(l, studentIds, rng) {
  const id = str(l.id) || uid(rng);
  const name = str(l.name).trim() || 'Layout';
  const desks = repairDesks(l.desks, rng);
  const deskIds = new Set(desks.map(d => d.id));
  const assign = cleanAssign(l.assign, deskIds, studentIds);
  return { id, name, desks, assign };
}

/** A recorded history entry is repaired the same way a saved layout is — its
    own desks and assign, cleaned against ITS OWN desk ids and ITS OWN name
    cache (not the live section's, which may have added or removed students
    since) — so an assign entry naming nobody in the entry's own record is
    exactly as invalid as a layout's assign naming nobody on the roster. */
function repairHistoryEntry(h, rng) {
  const id = str(h.id) || uid(rng);
  const date = /^\d{4}-\d{2}-\d{2}$/.test(str(h.date)) ? str(h.date) : todayISO();
  const label = str(h.label).trim() || `Recorded ${date}`;
  const quarter = str(h.quarter).trim() || suggestQuarter(date);
  const desks = (Array.isArray(h.desks) ? h.desks : [])
    .filter(d => d && typeof d === 'object' && str(d.id))
    .map(d => ({ id: str(d.id), x: num(d.x, 0), y: num(d.y, 0) }));
  const deskIds = new Set(desks.map(d => d.id));
  const students = (Array.isArray(h.students) ? h.students : [])
    .filter(x => x && typeof x === 'object' && str(x.id) && str(x.name).trim())
    .map(x => ({ id: str(x.id), name: str(x.name).trim() }));
  const studentIds = new Set(students.map(x => x.id));
  const assign = cleanAssign(h.assign, deskIds, studentIds);
  return { id, date, label, quarter, desks, assign, students };
}

function repairSection(s, index, rng, rooms = []) {
  const id = str(s.id) || uid(rng);
  const name = str(s.name).trim() || `Section ${index + 1}`;

  const students = (Array.isArray(s.students) ? s.students : [])
    .filter(st => st && typeof st === 'object' && str(st.name).trim())
    .map(st => ({
      id: str(st.id) || uid(rng),
      name: str(st.name).trim(),
      note: str(st.note),
      flag: bool(st.flag),
      // Only ever a photo this tool made itself (see scg-photo.js): an
      // `idb:` reference to the shared media store, or — from a file saved
      // before Path 4 P4, or a browser without IndexedDB — the data: URL
      // itself. Anything else (a bare http(s) URL, garbage) is dropped rather
      // than trusted into an <img src>.
      photo: isPhotoValue(st.photo) ? str(st.photo) : '',
    }));
  const studentIds = new Set(students.map(st => st.id));

  // A section in a room keeps `desks` as the room's mirror; a room that is gone is forgotten.
  const room = rooms.find(r => r.id === s.room) || null;
  const own = repairDesks(s.desks, rng);
  const desks = room ? mirrorDesks(room, own) : own;
  const deskIds = new Set(desks.map(d => d.id));

  const pairs = list => {
    const out = [], seen = new Set();
    for (const p of Array.isArray(list) ? list : []) {
      if (!Array.isArray(p) || p.length < 2) continue;
      const [a, b] = [str(p[0]), str(p[1])];
      if (!a || !b || a === b) continue;
      if (!studentIds.has(a) || !studentIds.has(b)) continue;   // student was removed
      const k = [a, b].sort().join('|');
      if (seen.has(k)) continue;
      seen.add(k);
      out.push([a, b]);
    }
    return out;
  };
  const apart = pairs(s.apart);
  const apartKeys = new Set(apart.map(([a, b]) => [a, b].sort().join('|')));
  // A pair cannot be both. The page enforces it on entry; a hand-edited save can
  // still carry both, and then the solver chases a contradiction for 800 rounds.
  const together = pairs(s.together).filter(([a, b]) => !apartKeys.has([a, b].sort().join('|')));

  const assign = cleanAssign(s.assign, deskIds, studentIds);

  const layouts = (Array.isArray(s.layouts) ? s.layouts : [])
    .filter(l => l && typeof l === 'object')
    .map(l => repairLayout(l, studentIds, rng));

  // Oldest first, so every history-reading function (studentHistoryRows,
  // classHistorySummary, the front-row-per-quarter check) can assume
  // chronological order instead of re-sorting.
  const history = (Array.isArray(s.history) ? s.history : [])
    .filter(h => h && typeof h === 'object')
    .map(h => repairHistoryEntry(h, rng))
    .sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));

  const out = { id, name, students, apart, together, desks, assign, layouts, history };
  if (room) out.room = room.id;

  // Path 14 P3: rules and prefs are written only once used, so a chart saved
  // before they existed loads exactly as it did. The pair lists win for the
  // 2-member rules (an older cached page may have changed them), then the
  // lists are rewritten from the rules.
  if (Array.isArray(s.rules) && s.rules.length) {
    const dropped = [];
    const deskSet = new Set(desks.map(d => d.id));
    const rules = [];
    s.rules.forEach((raw, i) => { const r = repairRule(raw, i, studentIds, deskSet, dropped); if (r) rules.push(r); });
    if (rules.length) out.rules = absorbLegacy({ ...out, rules }).rules;
  }
  if (s.prefs && typeof s.prefs === 'object') {
    const p = cleanPrefs(s.prefs);
    if (JSON.stringify(p) !== JSON.stringify(DEFAULT_PREFS)) out.prefs = p;
  }
  return out;
}

/* ---------------------------------------------------------------------------
   The save slot
--------------------------------------------------------------------------- */

export function createSeatingSlot({ storage = null } = {}) {
  const base = createSaveSlot({
    game: 'seating-chart',
    key: STORAGE_KEY,
    version: SCHEMA_VERSION,
    defaults: freshState,        // factory: every section and desk needs a fresh id
    validate: validateState,
    migrate: (s, from) => s,     // nothing to migrate yet; version 1 is the first shape
    repair: repairState,
    storage,
  });

  /* A saved chart that cannot be read (bad JSON, null, not a chart, a sections list with an entry that is not a
     section) used to be replaced by the blank chart the page starts with, at boot or at the first edit (AI-467).
     Its text is kept instead: held here as `rescued` and written back inside the same record by every save, so the
     record stays ONE key and the pictures its text names stay named in it (the boot clean-up reads the raw text).
     A second unreadable text nests the first inside it, so nothing is lost. `rescued` is not part of the chart:
     repairState drops it, so it is never in the page's state, never in a file the page saves, a link or a
     printout, and the year-end rollover deletes it. A chart that reads fine is written exactly as before. */
  const store = storage || (typeof localStorage !== 'undefined' ? localStorage : null);
  let rescued = null;
  let found = false;           // load() has just found one: the page says so once
  const text = () => { try { const t = store ? store.getItem(STORAGE_KEY) : null; return typeof t === 'string' ? t : null; } catch (e) { return null; } };
  const withRescued = state => (rescued !== null && state && typeof state === 'object' ? { ...state, rescued } : state);

  function load() {
    const t = text();
    const state = base.load();
    if (t) {
      if (state === null) { rescued = t; found = true; }
      else {
        let parsed = null;
        try { parsed = JSON.parse(t); } catch (e) { /* read fine above */ }
        if (parsed && typeof parsed.rescued === 'string') rescued = parsed.rescued;
      }
    }
    return state;
  }
  const save = state => base.save(withRescued(state));
  function reset() { rescued = null; found = false; return base.reset(); }
  function autosave(getState, delay) { return base.autosave(() => withRescued(getState()), delay); }

  return {
    ...base, load, save, reset, autosave,
    get memoryOnly() { return base.memoryOnly; },
    /** True once, right after a load that found a saved record it could not read and kept. */
    get keptUnreadable() { const f = found; found = false; return f; },
  };
}

/* ---------------------------------------------------------------------------
   Geometry and neighbours
--------------------------------------------------------------------------- */

export function snap(v) { return Math.round(v / ROOM.grid) * ROOM.grid; }

export function centreOf(desk) {
  return { x: num(desk.x, 0) + ROOM.deskW / 2, y: num(desk.y, 0) + ROOM.deskH / 2 };
}

/** deskId -> [deskId] for every desk within `neighbor` px, centre to centre. */
export function neighborMap(desks, dist = ROOM.neighbor) {
  const m = {};
  const c = {};
  for (const d of desks) { m[d.id] = []; c[d.id] = centreOf(d); }
  for (let i = 0; i < desks.length; i++) {
    for (let j = i + 1; j < desks.length; j++) {
      const a = desks[i].id, b = desks[j].id;
      if (Math.hypot(c[a].x - c[b].x, c[a].y - c[b].y) <= dist) { m[a].push(b); m[b].push(a); }
    }
  }
  return m;
}

/** Union-find over the put-together pairs: every student in one group sits adjacent. */
export function togetherGroups(students, together) {
  const parent = {};
  for (const s of students) parent[s.id] = s.id;
  const find = x => { while (parent[x] !== x) { parent[x] = parent[parent[x]]; x = parent[x]; } return x; };
  for (const [a, b] of together) if (parent[a] && parent[b]) parent[find(a)] = find(b);
  const g = {};
  for (const s of students) { const r = find(s.id); (g[r] = g[r] || []).push(s.id); }
  return Object.values(g);
}

export function apartMap(students, apart) {
  const m = {};
  for (const s of students) m[s.id] = new Set();
  for (const [a, b] of apart) { if (m[a]) m[a].add(b); if (m[b]) m[b].add(a); }
  return m;
}

function shuffled(arr, rng) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/* ---------------------------------------------------------------------------
   The solver
--------------------------------------------------------------------------- */

/**
 * `hist` (optional) carries the two seating-history nudges, both best-effort:
 * `repeatMap` (studentId -> Set of seatKeys already sat in, from
 * seatHistoryMap) steers a student away from a desk that repeats an earlier
 * seat, and `frontRowSet`/`dueSet` (desk ids in the front row / student ids
 * who haven't had one this quarter, from frontRowDeskIds/frontRowStatus)
 * gives a due student first claim on a front-row desk. Neither ever returns
 * null the way an unsatisfiable put-together does — a rotation nudge losing
 * to Keep Apart or a full room is exactly the "warn, don't break the room"
 * behaviour the feature is supposed to have.
 */
function onePass(section, nbrs, apart, freeDesks, toPlace, seedDesk, seedStudent, rng, hist = {}) {
  const { deskById = {}, repeatMap = null, frontRowSet = null, dueSet = null } = hist;
  const wanted = new Set(toPlace);
  const blocks = shuffled(togetherGroups(section.students, section.together).map(g => shuffled(g, rng)), rng);
  const order = [];
  for (const b of blocks) for (const id of b) if (wanted.has(id)) order.push({ id, group: b });

  const free = new Set(freeDesks);
  const studentDesk = { ...seedStudent };
  const deskStudent = { ...seedDesk };
  const unseated = [];

  const ok = (sid, did) => {
    for (const m of apart[sid] || []) {
      const md = studentDesk[m];
      if (md && nbrs[did].includes(md)) return false;
    }
    return true;
  };

  for (const item of order) {
    const sid = item.id;
    if (!free.size) { unseated.push(sid); continue; }   // more students than desks: leave in the pool
    const mates = item.group.filter(g => g !== sid && studentDesk[g]);
    let cands = [...free].filter(did => ok(sid, did));
    if (mates.length) {
      const beside = cands.filter(did => mates.some(m => nbrs[did].includes(studentDesk[m])));
      if (beside.length) cands = beside;
      else return null;                                  // this pass cannot honour a put-together
    }
    if (!cands.length) return null;

    // Nudge 1: don't reseat this student somewhere they've already sat,
    // unless every remaining candidate desk would.
    if (repeatMap && repeatMap[sid] && repeatMap[sid].size) {
      const fresh = cands.filter(did => !repeatMap[sid].has(seatKey(deskById[did])));
      if (fresh.length) cands = fresh;
    }
    // Nudge 2: a student overdue for a front-row seat this quarter gets
    // first claim on one, whenever this pass still has one free.
    if (dueSet && dueSet.has(sid) && frontRowSet) {
      const front = cands.filter(did => frontRowSet.has(did));
      if (front.length) cands = front;
    }

    const pick = cands[Math.floor(rng() * cands.length)];
    studentDesk[sid] = pick;
    deskStudent[pick] = sid;
    free.delete(pick);
  }
  return { assign: deskStudent, unseated };
}

/**
 * Seat everyone the room has space for. Returns a new assignment plus what it
 * managed to honour; never throws and never returns an empty chart when desks
 * exist, because a teacher standing at the board would rather have a chart with
 * one broken rule than no chart.
 *
 * Locked desks keep their occupant exactly where they are.
 *
 * `quarter` (optional) turns on the two seating-history nudges (see onePass):
 * pass the section's `currentQuarter` to steer away from repeat seats and
 * toward a front-row seat for whoever's overdue this quarter. Omit it (the
 * default) and assignSeats behaves exactly as it did before history existed
 * — every existing caller that doesn't know about quarters is unaffected.
 */
export function assignSeats(section, { attempts = 800, rng = Math.random, quarter = '' } = {}) {
  const nbrs = neighborMap(section.desks);
  const apart = apartMap(section.students, section.apart);

  const deskById = {};
  section.desks.forEach(d => { deskById[d.id] = d; });
  const history = Array.isArray(section.history) ? section.history : [];
  const repeatMap = history.length ? seatHistoryMap(history) : null;
  const frontRowSet = quarter ? new Set(frontRowDeskIds(section.desks)) : null;
  // Gated on history.length, not just a quarter being set: `currentQuarter`
  // always has a default value (see freshState), so without this gate every
  // section would get "due" nudges from the moment the page loads, whether
  // or not the teacher has ever recorded an arrangement. Once the rotation
  // has a first recorded data point, this seeds fairly from there.
  const dueSet = (quarter && history.length) ? frontRowStatus({ ...section, history }, quarter).dueIds : null;

  const seedDesk = {}, seedStudent = {}, lockedSids = new Set(), lockedDesks = new Set();
  for (const d of section.desks) {
    if (!d.locked) continue;
    const sid = section.assign[d.id];
    // A locked desk only "keeps its occupant in place" if it has one — a locked
    // but empty desk (occupant removed, or locked before ever being filled) has
    // nothing to pin, so treat it as free rather than losing it from the chart.
    if (!sid) continue;
    lockedDesks.add(d.id);
    seedDesk[d.id] = sid; seedStudent[sid] = d.id; lockedSids.add(sid);
  }
  const freeDesks = section.desks.filter(d => !lockedDesks.has(d.id)).map(d => d.id);
  const toPlace = section.students.filter(st => !lockedSids.has(st.id)).map(st => st.id);

  let best = null, bestScore = -Infinity;
  for (let i = 0; i < attempts; i++) {
    const pass = onePass(section, nbrs, apart, freeDesks, toPlace, seedDesk, seedStudent, rng,
      { deskById, repeatMap, frontRowSet, dueSet });
    if (!pass) continue;
    const report = checkConstraints({ ...section, assign: pass.assign }, nbrs);
    // Seated students first, then rules met. A chart that seats 28 with one broken
    // keep-apart beats a spotless chart that seats 24.
    const score = Object.keys(pass.assign).length * 10
      + (report.apartOK ? 3 : 0) + (report.togetherOK ? 3 : 0);
    if (score > bestScore) { best = pass; bestScore = score; }
    if (report.apartOK && report.togetherOK && !pass.unseated.length) break;
  }

  if (!best) {
    // Nothing satisfied a put-together in `attempts` tries. Fill anyway, ignoring
    // rules, and let reportConstraints say so out loud.
    const assign = { ...seedDesk };
    const ds = shuffled(freeDesks, rng), st = shuffled(toPlace, rng);
    for (let i = 0; i < Math.min(ds.length, st.length); i++) assign[ds[i]] = st[i];
    best = { assign, unseated: st.slice(ds.length), forced: true };
  }

  const report = checkConstraints({ ...section, assign: best.assign }, nbrs);
  return {
    assign: best.assign,
    unseated: best.unseated,
    forced: !!best.forced,
    ...report,
  };
}

/** Which rules the current assignment actually honours. */
export function checkConstraints(section, nbrs = neighborMap(section.desks)) {
  const deskOf = {};
  for (const [d, sid] of Object.entries(section.assign)) deskOf[sid] = d;

  const apartBroken = section.apart.filter(([a, b]) => {
    const da = deskOf[a], db = deskOf[b];
    return da && db && nbrs[da].includes(db);
  });
  const togetherBroken = section.together.filter(([a, b]) => {
    const da = deskOf[a], db = deskOf[b];
    return !(da && db && nbrs[da].includes(db));
  });
  return {
    apartOK: apartBroken.length === 0,
    togetherOK: togetherBroken.length === 0,
    apartBroken,
    togetherBroken,
  };
}

/* ---------------------------------------------------------------------------
   Cold-call picker: every seated student once before anyone repeats.
--------------------------------------------------------------------------- */

export function pickNext(seatedPairs, alreadyPicked = new Set(), rng = Math.random) {
  if (!seatedPairs.length) return null;
  let pool = seatedPairs.filter(([, sid]) => !alreadyPicked.has(sid));
  const wrapped = pool.length === 0;
  if (wrapped) pool = seatedPairs;
  const [deskId, studentId] = pool[Math.floor(rng() * pool.length)];
  return { deskId, studentId, wrapped };
}

/* ---------------------------------------------------------------------------
   Roster paste

   Every roster starts life in a spreadsheet or a student-information-system
   export, so the paste path is the one that has to work. Handles a plain column,
   a two-column paste with a leading number, "Last, First", and the numbered
   list somebody typed by hand.
--------------------------------------------------------------------------- */

const NUMBERING = /^\s*\d+\s*[.)\]-]?\s+/;

export function parseRoster(text, { lastFirst = false, existing = [] } = {}) {
  const have = new Set(existing.map(n => String(n).trim().toLowerCase()));
  const names = [];
  const duplicates = [];

  for (const rawLine of String(text ?? '').split(/\r?\n/)) {
    let line = rawLine.replace(/\s+/g, ' ').trim();
    if (!line) continue;

    if (line.includes('\t') || rawLine.includes('\t')) {
      // Spreadsheet paste: take the first cell that isn't a bare number or blank.
      const cell = rawLine.split('\t').map(c => c.replace(/\s+/g, ' ').trim())
        .find(c => c && !/^\d+$/.test(c));
      line = cell || '';
    }
    line = line.replace(NUMBERING, '').replace(/^["']|["']$/g, '').trim();
    if (!line || /^\d+$/.test(line)) continue;

    if (lastFirst) {
      const m = line.match(/^([^,]+),\s*(.+)$/);
      if (m) line = `${m[2].trim()} ${m[1].trim()}`.replace(/\s+/g, ' ');
    }
    if (!line) continue;

    const k = line.toLowerCase();
    if (have.has(k)) { duplicates.push(line); continue; }
    have.add(k);
    names.push(line);
  }
  return { names, duplicates };
}

/* ---------------------------------------------------------------------------
   Layout helpers used by the toolbar buttons. Pure so the test can check that a
   grid of 6x5 really is 30 desks inside the room and that a row lands under the
   deepest desk rather than on top of it.
--------------------------------------------------------------------------- */

export function gridDesks(cols, rows, rng = Math.random) {
  cols = clamp(Math.round(num(cols, 6)) || 6, 1, 12);
  rows = clamp(Math.round(num(rows, 5)) || 5, 1, 10);
  const totalW = cols * ROOM.deskW + (cols - 1) * 22;
  const startX = snap(Math.max(30, (ROOM.width - totalW) / 2));
  const out = [];
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      out.push({
        id: uid(rng),
        x: snap(startX + c * (ROOM.deskW + 22)),
        y: snap(110 + r * (ROOM.deskH + 24)),
        rot: 0, locked: false,
      });
    }
  }
  return out;
}

export function rowDesks(n, existing = [], rng = Math.random) {
  n = clamp(Math.round(num(n, 6)) || 6, 1, 14);
  const y = existing.length ? snap(Math.max(...existing.map(d => num(d.y, 110))) + ROOM.deskH + 24) : 110;
  const totalW = n * ROOM.deskW + (n - 1) * 22;
  let x = snap(Math.max(30, (ROOM.width - totalW) / 2));
  const out = [];
  for (let i = 0; i < n; i++) { out.push({ id: uid(rng), x: snap(x), y, rot: 0, locked: false }); x += ROOM.deskW + 22; }
  return out;
}

/* ---------------------------------------------------------------------------
   Short names for the projected "Find your seat" view (WG24).

   First names only, nothing else: a student walking in reads their own name off
   the screen, so no last name unless two first names clash, and then only as much
   of the last name as it takes to tell them apart ("Sam L.", "Sam K.").
--------------------------------------------------------------------------- */

/** `{ first, last }` from a roster name. "Last, First Middle" and "First Middle Last"
    both work; a single word is a first name. */
export function splitName(full) {
  const raw = (typeof full === 'string' ? full : '').replace(/\s+/g, ' ').replace(/^[,\s]+|[,\s]+$/g, '').trim();
  if (!raw) return { first: '', last: '' };
  const SUFFIX = /^(jr|sr|ii|iii|iv|v)\.?$/i;
  const cleanLast = words => {
    const w = words.filter(x => x && !SUFFIX.test(x) && !/^\d+$/.test(x));
    return (w.length ? w[w.length - 1] : '').replace(/\.+$/, '');
  };
  const comma = raw.indexOf(',');
  if (comma > 0) {
    const last = cleanLast(raw.slice(0, comma).trim().split(' '));
    const first = raw.slice(comma + 1).replace(/,/g, ' ').trim().split(' ')[0] || '';
    return first ? { first, last } : { first: last, last: '' };
  }
  const parts = raw.split(' ');
  return { first: parts[0], last: parts.length > 1 ? cleanLast(parts.slice(1)) : '' };
}

/** One display name per input name, in the same order. `preferred(name)` may return the
    name a student goes by (Class Roster Hub's preferred name, read through
    _shared/student-details.js); when it does, its first word is the first name.
    A clash is two equal first names (case-insensitive): each gets the shortest
    last-name prefix that tells the group apart ("Sam L.", "Sam Lo."), and two students
    who are still identical get " 2", " 3". */
export function shortNames(names, preferred = null) {
  const list = Array.isArray(names) ? names : [];
  const parts = list.map(n => {
    const sp = splitName(n);
    let first = sp.first;
    if (typeof preferred === 'function') {
      let p = '';
      try { p = String(preferred(n) || '').replace(/\s+/g, ' ').trim(); } catch (e) { p = ''; }   // a preferred-name lookup that fails is no preferred name
      if (p) first = p.split(' ')[0];
    }
    return { first, last: sp.last };
  });
  const out = parts.map(p => p.first);
  const groups = new Map();
  parts.forEach((p, i) => {
    const k = p.first.toLowerCase();
    if (!k) return;
    if (!groups.has(k)) groups.set(k, []);
    groups.get(k).push(i);
  });
  for (const idxs of groups.values()) {
    if (idxs.length < 2) continue;
    const lens = idxs.map(() => 1);
    const label = (j, n) => {
      const l = parts[idxs[j]].last;
      if (!l) return parts[idxs[j]].first;
      const cut = [...l].slice(0, n).join('');
      return `${parts[idxs[j]].first} ${cut[0].toUpperCase()}${cut.slice(1)}.`;
    };
    // Only the students whose label still matches another's get a longer last-name prefix, so
    // "Sam Lee" and "Sam Lopez" become "Sam Le." / "Sam Lo." while "Sam Kim" stays "Sam K.".
    for (let guard = 0; guard < 40; guard++) {
      const labels = idxs.map((_, j) => label(j, lens[j]).toLowerCase());
      let grew = false;
      labels.forEach((t, j) => {
        const same = idxs.filter((_, k) => labels[k] === t);
        const distinct = new Set(same.map(i => parts[i].last.toLowerCase())).size > 1;   // two students with the very same name cannot be told apart by more letters
        if (same.length > 1 && distinct && lens[j] < [...parts[idxs[j]].last].length) { lens[j]++; grew = true; }
      });
      if (!grew) break;
    }
    const used = new Map();
    idxs.forEach((i, j) => {
      const t = label(j, lens[j]);
      const key = t.toLowerCase();
      const c = (used.get(key) || 0) + 1;
      used.set(key, c);
      out[i] = c > 1 ? `${t} ${c}` : t;
    });
  }
  return out;
}

/* ---------------------------------------------------------------------------
   Layout presets (WG24): "Start from a layout". `rot` stays a multiple of 90,
   which is all repairState() keeps, so a preset is exactly what reloads.
--------------------------------------------------------------------------- */

export const PRESET_KINDS = ['horseshoe', 'u', 'stadium', 'testing'];
export const PRESET_LABELS = {
  horseshoe: 'Horseshoe', u: 'U', stadium: 'Stadium', testing: 'Testing rows',
};

/** n desks (1-40) laid out as `kind`, every one inside ROOM and none overlapping.
    The room is 1280 wide, so the layouts below keep to the area under the board
    (y from 110). Desk ids come from `rng`; nothing is seated. Rotation is always
    0/90/180/270, the only values the saved chart keeps. */
export function presetDesks(kind, n, rng = Math.random) {
  n = clamp(Math.round(num(n, 24)) || 24, 1, 40);
  const W = ROOM.deskW, H = ROOM.deskH;
  const maxX = Math.floor((ROOM.width - W) / ROOM.grid) * ROOM.grid, maxY = Math.floor((ROOM.height - H) / ROOM.grid) * ROOM.grid;   // the last grid step that is still in the room
  const pts = [];                       // { x, y, rot } top-left of the unrotated desk
  const put = (x, y, rot = 0) => pts.push({ x: clamp(snap(x), 0, maxX), y: clamp(snap(y), 0, maxY), rot });
  const cx = ROOM.width / 2;

  if (kind === 'testing') {
    // Single desks, 66 px apart across, at most six to a row. The rows close up a little when
    // there are seven of them, so 40 desks still fit above the back wall.
    // Pitches are whole grid steps, so snapping cannot make some gaps narrower than others: 176 across (a 70 px gap, the
    // 66 asked for rounded up to the grid) and 154 down, less if seven rows need it.
    const grid = ROOM.grid, cols = Math.min(6, n), rows = Math.ceil(n / cols);
    const pitchX = Math.ceil((W + 66) / grid) * grid;
    const wantY = Math.ceil((H + 66) / grid) * grid;
    const pitchY = rows > 1 ? Math.min(wantY, Math.floor((maxY - 110) / (rows - 1) / grid) * grid) : wantY;
    const x0 = snap(cx - (cols * pitchX - (pitchX - W)) / 2);
    for (let i = 0; i < n; i++) put(x0 + (i % cols) * pitchX, 110 + Math.floor(i / cols) * pitchY);
  } else if (kind === 'u') {
    // Three straight sides open to the front: an arm down each side and a row across the back.
    // The outer U holds 24; past that an inner U sits inside it.
    const pitchY = H + 22, pitchX = W + 22;
    const ring = (m, maxArm, topY) => {
      const arm = Math.min(maxArm, Math.floor(m / 3)), back = m - 2 * arm;
      const span = Math.max(back, 3) * pitchX - 22;
      const left = cx - span / 2, right = left + span - W;
      const yBack = topY + arm * pitchY;
      for (let i = 0; i < arm; i++) { put(left, topY + i * pitchY); put(right, topY + i * pitchY); }
      const bx0 = cx - (back * pitchX - 22) / 2;
      for (let i = 0; i < back; i++) put(bx0 + i * pitchX, yBack);
    };
    ring(Math.min(n, 24), 7, 110);
    if (n > 24) ring(n - 24, 6, 110);
  } else if (kind === 'stadium') {
    // Two wings of rows either side of a centre aisle. Each wing slopes toward the back as it
    // goes outward, so the whole room looks in toward the front-centre: a V, not a block.
    const perRow = 5, pitchX = W + 10, pitchY = H + 24, aisle = 110;
    let placed = 0;
    for (let r = 0; placed < n; r++) {
      for (let c = 0; c < perRow && placed < n; c++, placed++) {
        const yy = 110 + r * pitchY + c * ROOM.grid;
        put(cx - aisle / 2 - W - c * pitchX, yy);
        if (placed + 1 < n) { put(cx + aisle / 2 + c * pitchX, yy); placed++; }
      }
    }
  } else {
    // Horseshoe: desks on concentric half-ellipses open to the front (the top of the plan), the
    // side desks turned to face the middle, laid out the same on both sides of the centre line.
    // A ring is packed from its back-centre outward and out to each tip, one desk at a time, and
    // a desk is only put where its footprint is at least GAP from the one before it (after
    // snapping), so there is no spacing to guess at and none is ever touching. Rings sit RING_GAP
    // apart, so they never cross. The outer ring is made only as large as n needs (a small class
    // gets a small horseshoe) and the desks are spread over the rings by length. The arcs stop
    // short of the top (A0..A1): nothing is ever put across the front.
    const A0 = 0.04 * Math.PI, GAP = 14, RING_GAP = 130, CY = 130, MIN_R = 180, RX = 600, RY = 725;
    const place = (a, rx, ry, mirror) => {
      const aa = mirror ? Math.PI - a : a;
      const q = { x: cx - rx * Math.cos(aa), y: CY + ry * Math.sin(aa), tx: rx * Math.sin(aa), ty: ry * Math.cos(aa) };
      const tl = Math.hypot(q.tx, q.ty) || 1;
      const arm = Math.abs(q.ty) / tl > 0.7;
      const rot = arm ? (q.x < cx ? 90 : 270) : 0;
      const m = (rot === 90 || rot === 270) ? { w: H, h: W } : { w: W, h: H };   // the footprint after the turn
      return { x: clamp(snap(q.x - W / 2), 0, maxX), y: clamp(snap(q.y - H / 2), 0, maxY), rot, w: m.w };
    };
    const gapOf = (a, b) => { const A = deskBox(a), B = deskBox(b); return Math.max(B.x0 - A.x1, A.x0 - B.x1, B.y0 - A.y1, A.y0 - B.y1); };
    // Pairs (left desk, right desk) from the centre out, or with a lone desk at the back-centre first.
    const pack = (rx, ry, centre, others) => {
      const pairs = [], mid = Math.PI / 2;
      const first = centre && !others.some(o => gapOf(place(mid, rx, ry, false), o) < GAP) ? place(mid, rx, ry, false) : null;
      let prev = first ? [first, first] : null;
      for (let k = 0; k <= 3000; k++) {
        const a = mid - (mid - A0) * k / 3000;
        if (centre && (k === 0 || !first)) continue;
        const L = place(a, rx, ry, false), R = place(a, rx, ry, true);
        if (gapOf(L, R) < GAP) continue;
        if (prev && (gapOf(L, prev[0]) < GAP || gapOf(R, prev[1]) < GAP)) continue;
        if (others.some(o => gapOf(L, o) < GAP || gapOf(R, o) < GAP)) continue;   // a ring never touches the ring outside it
        pairs.push([L, R]); prev = [L, R];
      }
      return { first, pairs };
    };
    const ringAt = (d, i, others = []) => { const rx = RX - d - i * RING_GAP, ry = RY - d - i * RING_GAP; if (rx < MIN_R || ry < MIN_R) return null;
      const A = pack(rx, ry, false, others), B = pack(rx, ry, true, others);
      return { rx, ry, A, B, cap: Math.max(2 * A.pairs.length, B.first ? 2 * B.pairs.length + 1 : 0), i, d, len: rx + ry }; };
    const rings = d => { const out = []; for (let i = 0; ; i++) { const r = ringAt(d, i); if (!r) break; out.push(r); } return out; };
    const build = d => {
      const out = [];
      let rs = rings(d), used = [], left = n;
      for (const r of rs) { used.push(r); left -= r.cap; if (left <= 0) break; }
      rs = used;
      // How many on each ring: by size, never past a ring's capacity, largest remainder first.
      const tot = rs.reduce((t, r) => t + r.len, 0);
      const counts = rs.map(r => Math.min(r.cap, Math.floor(n * r.len / tot)));
      for (let short = n - counts.reduce((t, c) => t + c, 0), guard = 0; short > 0 && guard < 200; guard++) {
        let best = -1;
        rs.forEach((r, i) => { if (counts[i] < r.cap && (best < 0 || r.len / (counts[i] + 1) > rs[best].len / (counts[best] + 1))) best = i; });
        if (best < 0) break;
        counts[best]++; short--;
      }
      // Lay the rings out from the outside in; each one is packed again knowing the desks already
      // down (so it can never touch the ring outside it), and what a ring turns out unable to hold
      // goes to the next ring in.
      let carry = 0;
      const order = [...rs];
      for (let i = rs.length; ; i++) { const e = ringAt(d, i); if (!e) break; order.push(e); counts.push(0); }
      order.forEach((r0, i) => {
        const r = ringAt(r0.d, r0.i, out.map(p => ({ x: p.x, y: p.y, rot: p.rot })));
        let m = counts[i] + carry;
        carry = 0;
        if (m % 2 === 0 && m > 2 * r.A.pairs.length) { carry = m - 2 * r.A.pairs.length; m -= carry; }   // an even count has no desk at the back-centre
        if (m > r.cap) { carry = m - r.cap; m = r.cap; }
        if (m < 1) return;
        const odd = m % 2 === 1, set = odd ? r.B : r.A;
        const want = Math.floor(m / 2), have = set.pairs.length;
        if (odd) out.push(set.first);
        // Spread the pairs the ring will hold evenly from the centre to the tip.
        for (let j = 0; j < want; j++) {
          const idx = Math.min(have - 1, want === 1 ? Math.round((have - 1) / 2) : Math.round(j * (have - 1) / (want - 1)));
          out.push(set.pairs[idx][0], set.pairs[idx][1]);
        }
      });
      return out;
    };
    // The smallest horseshoe that still holds all n: start small and grow it until every desk fits.
    let lo = 0, hi = 48, made = build(0);   // d = 10 * step; step 0 is the full room, larger is smaller
    if (made.length >= n) {
      while (lo < hi) {
        const mid = (lo + hi + 1) >> 1, t = build(mid * 10);
        if (t.length >= n) { lo = mid; made = t; } else hi = mid - 1;
      }
      if (lo > 0 && made.length < n) made = build(0);
    }
    pts.push(...made.slice(0, n));
  }
  return resolveOverlaps(pts, n).map(p => ({ id: uid(rng), x: p.x, y: p.y, rot: p.rot, locked: false }));
}

/** Footprint of a desk on the floor: a quarter turn swaps its width and height about its centre. */
export function deskBox(d) {
  const w = (num(d.rot, 0) % 180 === 0) ? ROOM.deskW : ROOM.deskH;
  const h = (num(d.rot, 0) % 180 === 0) ? ROOM.deskH : ROOM.deskW;
  const cx = num(d.x, 0) + ROOM.deskW / 2, cy = num(d.y, 0) + ROOM.deskH / 2;
  return { x0: cx - w / 2, y0: cy - h / 2, x1: cx + w / 2, y1: cy + h / 2 };
}
/** True when two desks' footprints overlap. */
export function desksOverlap(a, b) {
  const A = deskBox(a), B = deskBox(b);
  return A.x0 < B.x1 && B.x0 < A.x1 && A.y0 < B.y1 && B.y0 < A.y1;
}

/* Nudge any desk that lands on an earlier one: down by one grid step until it clears, and
   if that leaves the room, to the next free spot. Snapping an arc can put two desks on one
   cell; this is what keeps "none overlapping" true for every n. */
function resolveOverlaps(pts, n) {
  const maxY = ROOM.height - ROOM.deskH, G = ROOM.grid;
  const placed = [];
  for (const p of pts) {
    let q = { ...p };
    let guard = 0;
    while (placed.some(o => desksOverlap(o, q)) && guard++ < 200) {
      q = { ...q, y: q.y + G };
      if (q.y > maxY) { const s = nextSpot(placed); q = { x: s.x, y: s.y, rot: 0 }; if (placed.some(o => desksOverlap(o, q))) break; }
    }
    placed.push(q);
  }
  return placed.slice(0, n);
}

/** Free-ish spot for a single new desk, scanning the room left to right. */
export function nextSpot(desks) {
  for (let y = 110; y < 700; y += ROOM.deskH + 24) {
    for (let x = 40; x < ROOM.width - ROOM.deskW - 26; x += ROOM.deskW + 24) {
      if (!desks.some(d => Math.abs(num(d.x, 0) - x) < ROOM.deskW && Math.abs(num(d.y, 0) - y) < ROOM.deskH)) {
        return { x: snap(x), y: snap(y) };
      }
    }
  }
  return { x: snap(40), y: snap(120) };
}

/** The box the desks actually occupy. Used to trim the printed page. */
export function contentBox(desks) {
  if (!desks.length) return { x: 0, y: 0, w: ROOM.width, h: 400 };
  const xs = desks.map(d => num(d.x, 0)), ys = desks.map(d => num(d.y, 0));
  const x = Math.min(...xs), y = Math.min(...ys);
  return {
    x, y,
    w: Math.max(...xs) + ROOM.deskW - x,
    h: Math.max(...ys) + ROOM.deskH - y,
  };
}

/* ---------------------------------------------------------------------------
   Storage usage (P12)

   localStorage stores strings as UTF-16, so a string's own .length (in UTF-16
   code units) times 2 is the byte count the browser actually books against
   quota — that is what the tool measures against, not a UTF-8 estimate that
   would understate a roster full of accented names.
--------------------------------------------------------------------------- */
export const QUOTA_BYTES = 5 * 1024 * 1024; // most browsers cap a localStorage origin near 5MB

export function estimateStorageBytes(str) {
  return String(str ?? '').length * 2;
}

/** How much of the one saved key a chart is using, and where it's going.
    Since Path 4 P4 a photo is normally an `idb:` reference of a few bytes and
    its image lives in IndexedDB, so `photoBytes` is only what photos still
    cost THIS key — the data URLs not yet moved. `storedPhotoCount` is how many
    are kept in the media store instead; `photoCount` is both. */
export function storageReport(state) {
  const whole = estimateStorageBytes(JSON.stringify({ ...state, __v: SCHEMA_VERSION }));
  const bySection = state.sections.map(s => {
    const photoBytes = s.students.reduce((t, st) => t + (isInlinePhoto(st.photo) ? estimateStorageBytes(st.photo) : 0), 0);
    const photoCount = s.students.filter(st => st.photo).length;
    const storedPhotoCount = s.students.filter(st => isPhotoRef(st.photo)).length;
    return {
      id: s.id,
      name: s.name,
      bytes: estimateStorageBytes(JSON.stringify(s)),
      photoBytes,
      photoCount,
      storedPhotoCount,
    };
  });
  const photoBytes = bySection.reduce((t, s) => t + s.photoBytes, 0);
  const photoCount = bySection.reduce((t, s) => t + s.photoCount, 0);
  const storedPhotoCount = bySection.reduce((t, s) => t + s.storedPhotoCount, 0);
  return { totalBytes: whole, quotaBytes: QUOTA_BYTES, pct: whole / QUOTA_BYTES, photoBytes, photoCount, storedPhotoCount, bySection };
}

/* ---------------------------------------------------------------------------
   Photo references (Path 4 P4)

   A student's `photo` is one of three things: '' (none), an `idb:<id>`
   reference to a Blob in the shared media store (_shared/media-db.js,
   namespace `seating`), or a data:image/ URL. The reference is what this tool
   writes now; the data URL is what it wrote before, what a .json file carries,
   and the fallback when IndexedDB will not take a write. The page turns every
   data URL it finds into a reference once the Blob is safely stored, so the
   one localStorage key stops carrying tens of KB per face.

   These helpers are pure — no IndexedDB, no DOM — so the suite can pin them.
--------------------------------------------------------------------------- */
export const PHOTO_REF_PREFIX = 'idb:';
const PHOTO_REF_RE = /^idb:[A-Za-z0-9_-]{1,40}$/;

export function isPhotoRef(v) { return typeof v === 'string' && PHOTO_REF_RE.test(v); }
export function isInlinePhoto(v) { return typeof v === 'string' && v.slice(0, 11) === 'data:image/'; }
export function isPhotoValue(v) { return isPhotoRef(v) || isInlinePhoto(v); }

/** Every `idb:` reference a chart still points at, across every section. */
export function photoRefsIn(state) {
  const out = new Set();
  for (const s of (state && state.sections) || []) {
    for (const st of s.students || []) if (isPhotoRef(st.photo)) out.add(st.photo);
  }
  return out;
}

/** A deep copy of one section with each student's photo put through `fn`. */
export function mapSectionPhotos(section, fn) {
  if (!section) return section;
  const copy = JSON.parse(JSON.stringify(section));
  for (const st of copy.students || []) st.photo = fn(st.photo || '');
  return copy;
}

/** The same over a whole chart. The live state is never touched. */
export function mapStatePhotos(state, fn) {
  if (!state) return state;
  const copy = JSON.parse(JSON.stringify(state));
  for (const s of copy.sections || []) {
    for (const st of s.students || []) st.photo = fn(st.photo || '');
  }
  return copy;
}

/* ---------------------------------------------------------------------------
   Bulk photo import — match a batch of image filenames to roster names, so a
   teacher can drop in a folder of ID-photo exports instead of clicking each
   student's circle one at a time.
--------------------------------------------------------------------------- */

function normalizeForMatch(s) {
  return String(s ?? '')
    .replace(/\.[a-z0-9]{2,4}$/i, '')          // drop a file extension
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '')  // drop accents so they match plain ASCII
    .toLowerCase()
    .replace(/[_.\-]+/g, ' ')                  // filename separators become spaces
    .replace(/\d+/g, ' ')                      // strip stray id numbers ("ada_lovelace_014")
    .replace(/[^a-z ]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function tokenSet(s) {
  return new Set(normalizeForMatch(s).split(' ').filter(Boolean));
}

const sameTokens = (a, b) => a.size > 0 && a.size === b.size && [...a].every(t => b.has(t));

/**
 * `filenames` — plain strings, e.g. from a batch of `File.name`. `students` —
 * `[{ id, name }]`. Matches each filename to at most one student and each
 * student to at most one filename: first an exact normalized match ("Ada
 * Lovelace.jpg"), then a same-word match regardless of order ("Lovelace,
 * Ada (3).png" — same two words as "Ada Lovelace"). Whatever is left over
 * comes back unmatched rather than guessed at, since a wrong photo on a face
 * is worse than a missing one.
 */
export function matchPhotoFilenames(filenames, students) {
  const used = new Set();
  const matches = [];
  const claimed = new Set();

  for (const filename of filenames) {
    const norm = normalizeForMatch(filename);
    const hit = students.find(st => !used.has(st.id) && normalizeForMatch(st.name) === norm);
    if (hit) { matches.push({ filename, studentId: hit.id, name: hit.name }); used.add(hit.id); claimed.add(filename); }
  }
  for (const filename of filenames) {
    if (claimed.has(filename)) continue;
    const toks = tokenSet(filename);
    if (!toks.size) continue;
    const hit = students.find(st => !used.has(st.id) && sameTokens(toks, tokenSet(st.name)));
    if (hit) { matches.push({ filename, studentId: hit.id, name: hit.name }); used.add(hit.id); claimed.add(filename); }
  }
  const unmatched = filenames.filter(f => !claimed.has(f));
  return { matches, unmatched };
}

/* ---------------------------------------------------------------------------
   Seating history and rotation — "nobody sits in the same seat twice" and
   "everybody sits in the front row once per quarter" as real constraints,
   plus the printable evidence for a parent/admin conversation about seating
   fairness. See Status in improvement prompts/005-seating-chart-generator.md
   for how "unit" and "quarter" boundaries were decided: a recorded entry is
   whatever the teacher labels it ("Unit 3") on whatever date they record it,
   and "quarter" is a freeform, editable tag defaulted by suggestQuarter()
   rather than read from a real school calendar (this tool has none).
--------------------------------------------------------------------------- */

/** A desk's stable "spot in the room", for comparing seats across recordings
    that may have added, removed, or nudged other desks in between — grid-
    snapped so a pixel of drag jitter never counts as a different seat. */
export function seatKey(desk) {
  return snap(num(desk.x, 0)) + ':' + snap(num(desk.y, 0));
}

/** Which desks count as "the front row": within `tolerance` of whichever desk
    sits closest to the board. A row built by "+ Row of" or "Make grid" steps
    a full `deskH + 24` (94px) between rows, so a tolerance well under that
    (60% of a desk's height) catches a hand-nudged front desk without also
    catching row two. */
export function frontRowDeskIds(desks, tolerance = ROOM.deskH * 0.6) {
  if (!desks || !desks.length) return [];
  const minY = Math.min(...desks.map(d => num(d.y, 0)));
  return desks.filter(d => num(d.y, 0) <= minY + tolerance).map(d => d.id);
}

/** A default guess at "which quarter is `dateStr`", using the shape of a
    common US school year (Aug-Oct, Nov-Jan, Feb-Mar, Apr-Jul). It is only
    ever a starting point for the prompt in recordHistory() — real school
    calendars vary school to school, and this tool has no calendar of its own
    to read a real one from (School Calendar does; this stays freeform). */
export function suggestQuarter(dateStr) {
  const d = new Date(String(dateStr || '') + 'T00:00:00');
  const m = Number.isFinite(d.getTime()) ? d.getMonth() + 1 : new Date().getMonth() + 1;
  if (m >= 8 && m <= 10) return 'Q1';
  if (m === 11 || m === 12 || m === 1) return 'Q2';
  if (m === 2 || m === 3) return 'Q3';
  return 'Q4';
}

/**
 * A dated snapshot of who sat where: the section's own desks and assignment
 * at the moment it's recorded, plus a name cache so a student later removed
 * from the roster still shows up by name in an old record instead of
 * "(removed)". `label` is freeform ("Unit 3", "Poetry unit"); `quarter`
 * groups entries for the front-row-once-per-quarter check.
 */
export function newHistoryEntry(section, { date, label, quarter } = {}, rng = Math.random) {
  const d = str(date) || todayISO();
  return {
    id: uid(rng),
    date: d,
    label: str(label).trim() || `Recorded ${d}`,
    quarter: str(quarter).trim() || suggestQuarter(d),
    desks: section.desks.map(dk => ({ id: dk.id, x: num(dk.x, 0), y: num(dk.y, 0) })),
    assign: { ...section.assign },
    students: section.students.map(st => ({ id: st.id, name: st.name })),
  };
}

/** studentId -> Set of seatKeys they've occupied, across every recorded
    history entry (not the live floor — see checkHistoryConstraints for
    that). Each entry supplies its own desks, so a desk id that has since
    been reused for an unrelated desk on the live floor can't collide. */
export function seatHistoryMap(history) {
  const m = {};
  for (const h of (history || [])) {
    const deskById = {};
    (h.desks || []).forEach(d => { deskById[d.id] = d; });
    for (const [deskId, sid] of Object.entries(h.assign || {})) {
      const d = deskById[deskId];
      if (!d) continue;
      if (!m[sid]) m[sid] = new Set();
      m[sid].add(seatKey(d));
    }
  }
  return m;
}

/**
 * Per-student front-row status for one quarter: how many recorded entries
 * tagged with that quarter sat them in that entry's own front row.
 * `dueIds` is every current roster student with zero — "hasn't had it yet,
 * and isn't being denied it indefinitely" is exactly the thing a fair-
 * rotation report and the auto-assign nudge both need to know.
 */
export function frontRowStatus(section, quarter) {
  const counts = {};
  for (const h of (section.history || [])) {
    if (h.quarter !== quarter) continue;
    const front = new Set(frontRowDeskIds(h.desks));
    for (const [deskId, sid] of Object.entries(h.assign || {})) {
      if (!front.has(deskId)) continue;
      counts[sid] = (counts[sid] || 0) + 1;
    }
  }
  const rows = section.students.map(st => ({
    studentId: st.id,
    name: st.name,
    timesFrontRow: counts[st.id] || 0,
  }));
  const dueIds = new Set(rows.filter(r => r.timesFrontRow === 0).map(r => r.studentId));
  return { quarter, rows, dueIds };
}

/**
 * What the LIVE assignment on the floor right now would repeat or still
 * leave overdue, checked against recorded history — the toolbar/status-line
 * report. Same shape of question as checkConstraints() (apart/together), for
 * a rule the solver treats as a best-effort nudge rather than a hard block
 * (see onePass): a chart can still violate it, and this is how that shows.
 * Pass `quarter` as '' to skip the front-row half of the report. Both halves
 * are naturally silent on a section with no recorded history yet — an empty
 * `seatHist`/`frontRowStatus` has nothing to flag — which is what keeps this
 * mute for the many sections that never touch Seating History at all.
 */
export function checkHistoryConstraints(section, quarter) {
  const seatHist = seatHistoryMap(section.history);
  const deskById = {};
  (section.desks || []).forEach(d => { deskById[d.id] = d; });

  const repeats = [];
  for (const [deskId, sid] of Object.entries(section.assign || {})) {
    const d = deskById[deskId];
    if (!d) continue;
    const had = seatHist[sid];
    if (had && had.has(seatKey(d))) repeats.push({ studentId: sid, deskId });
  }

  let dueUnseated = [];
  if (quarter && section.history && section.history.length) {
    const { dueIds } = frontRowStatus(section, quarter);
    const front = new Set(frontRowDeskIds(section.desks));
    const seatedFront = new Set();
    for (const [deskId, sid] of Object.entries(section.assign || {})) if (front.has(deskId)) seatedFront.add(sid);
    for (const id of dueIds) {
      if (seatedFront.has(id)) continue;   // the arrangement on the floor right now already covers them
      const st = section.students.find(s => s.id === id);
      if (st) dueUnseated.push({ studentId: id, name: st.name });
    }
  }

  return { repeatOK: repeats.length === 0, repeats, dueUnseated };
}

/** One student's seating history, oldest first — the row-by-row printable
    evidence for a fairness conversation about one student. `repeat` marks
    every entry from the second time this student's seat key recurs onward. */
export function studentHistoryRows(section, studentId) {
  const seen = new Set();
  const rows = [];
  for (const h of (section.history || [])) {
    // h.assign is deskId -> studentId, so finding this student's seat means
    // searching the values, not indexing by their id.
    const deskId = Object.keys(h.assign || {}).find(d => h.assign[d] === studentId);
    if (!deskId) continue;
    const deskById = {};
    (h.desks || []).forEach(d => { deskById[d.id] = d; });
    const desk = deskById[deskId];
    if (!desk) continue;
    const key = seatKey(desk);
    const repeat = seen.has(key);
    seen.add(key);
    rows.push({ date: h.date, label: h.label, quarter: h.quarter, frontRow: frontRowDeskIds(h.desks).includes(deskId), repeat });
  }
  return rows;
}

/** Whole-section rotation summary for one quarter: every current student's
    total recorded appearances, front-row appearances in `quarter`, and how
    many of their recorded seats repeated an earlier one of their own — the
    printable "is this section's rotation actually fair" evidence. */
export function classHistorySummary(section, quarter) {
  const byStudent = {};
  section.students.forEach(st => { byStudent[st.id] = { studentId: st.id, name: st.name, total: 0, repeats: 0, frontRowThisQuarter: 0 }; });
  const seen = {};
  for (const h of (section.history || [])) {
    const front = new Set(frontRowDeskIds(h.desks));
    const deskById = {};
    (h.desks || []).forEach(d => { deskById[d.id] = d; });
    for (const [deskId, sid] of Object.entries(h.assign || {})) {
      const row = byStudent[sid];
      if (!row) continue;   // recorded, but no longer on the roster
      row.total++;
      const desk = deskById[deskId];
      if (desk) {
        const key = seatKey(desk);
        if (!seen[sid]) seen[sid] = new Set();
        if (seen[sid].has(key)) row.repeats++;
        seen[sid].add(key);
      }
      if (h.quarter === quarter && front.has(deskId)) row.frontRowThisQuarter++;
    }
  }
  return Object.values(byStudent);
}
