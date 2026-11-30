// scv-plan.js — pacing that recomputes around lost days (Path 9 P2), as pure functions.
//
// The design is BACKLOG.md's Path 9 P2 bullet; this file is the module half of its
// increment 1. DOM-free, localStorage-free and clock-free (a "today" is always an
// argument), so plain `node` drives all of it in test/plan.test.mjs. Dates are walked in
// UTC, as in scv-pacing.js and scv-weeks.js. scv-pacing.js is not changed: placeLessons()
// stays as the reference this placer is held to.
//
// THE RECORD is one optional field of 032's blob, `cal.plan`, with a version of its own;
// `__v` stays 2, for the reason the design measured (an older page that meets `__v: 3`
// shows the seed and saves it over the calendar; one that meets an unknown field saves
// it back):
//   cal.plan = { v: 1, active: courseId|null, algo: 1, courses: [Course] }
//   Course   = { id, name, color, meets: 'all'|'A'|'B', meetsLetter?: <another cycle letter, with meets 'all'; read through meetsOf()>, start: ISO|null,
//                pace: { [dayTypeId]: 'count'|'skip' }, lost: [{ id, date, reason }],
//                units: [Unit], lessons: [Lesson], adjustments: [Adjustment], baseline }
//   Lesson and Adjustment are scv-pacing.js's shapes plus `on`, the date last stamped.
//   Unit     = { id, name, color, code, days, pin, flex, start, end, placed, short, buffered }
// A course may carry `absorb: true` (increment 4): its units' buffer days then take a lost
// day so the unit's end holds. Absent is false (P9-5), and the migration never sets it.
// A day type may carry `pace: 'skip'`; absent is 'count'. A course's own `pace` map
// overrides the type's. `start: null` is the year's first day.
//
// Settled with Devon (2026-10-21, P9-1 to P9-10, every default kept): a half day is a
// whole class day, marked ½ (P9-1); testing days count (P9-2); the A/B cycle slides
// over a closure (2026-10-07); "behind" is against the plan as it stood (P9-4, increment
// 3); a buffer never absorbs a loss on its own (P9-5, increment 4); entering an old
// closure recomputes and offers Undo, the past is not frozen (P9-6); an A/B course stays
// one list (P9-7); dated units already saved stay (P9-8); unit lengths and lessons carry
// into a new year (P9-9); the words are "Course" and "class day" (P9-10).
//
// WHAT IS HERE: the record's reader, the migration from `cal.pacing`, what counts as a
// class day for a course (a day type's `pace` and the course's override), the placer for
// lessons and for typed unit lengths, with pins and open days, stamping the placed dates
// into the blob, the diff that says what a change moved (increment 1), turning dated
// units into a course and letting its pins go (increment 2), and the baseline with
// "behind" and its ledger, slip() (increment 3), and buffers, the A/B split and the
// new-year carry (increment 4).

import { emptyPacing, unitInstructionalStats } from "./scv-pacing.js";
import { abLetters, cycleLabels } from "./scv-weeks.js";

export const PLAN_VERSION = 1;
export const PLACER_ALGO = 1;

const DAY_MS = 24 * 60 * 60 * 1000;
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

function isoToMs(iso) { const [y, m, d] = String(iso).split("-").map(Number); return Date.UTC(y, m - 1, d); }
function msToIso(ms) {
  const d = new Date(ms);
  return d.getUTCFullYear() + "-" + String(d.getUTCMonth() + 1).padStart(2, "0") + "-" + String(d.getUTCDate()).padStart(2, "0");
}
function isWeekday(iso) { const dow = new Date(isoToMs(iso)).getUTCDay(); return dow !== 0 && dow !== 6; }
function isObj(v) { return !!v && typeof v === "object" && !Array.isArray(v); }
const clone = (v) => JSON.parse(JSON.stringify(v));

/** The first `<prefix><n>` not among `taken` (ids are made here, never by chance). */
function nextId(prefix, taken) {
  const used = new Set(taken);
  for (let n = 1; ; n++) if (!used.has(prefix + n)) return prefix + n;
}

/** "Jan 12" from an ISO date. */
export function shortDate(iso) {
  return MONTHS[+iso.slice(5, 7) - 1] + " " + (+iso.slice(8, 10));
}

/* --- the record --------------------------------------------------------- */

export function emptyPlan() {
  return { v: PLAN_VERSION, active: null, algo: PLACER_ALGO, courses: [] };
}

/** A `meets` value: 'all' or one cycle letter (1 to 3 characters, trimmed). Anything else is
    'all', as before; text of 1 to 3 characters is read as a letter, since the calendar's own
    letters are free text. A letter the calendar does not have (any more) is kept as it is: the
    course then meets on no day, and the page says so (letterGone). */
export function cleanMeets(v) {
  if (typeof v !== "string") return "all";
  const t = v.trim();
  return t && t.length <= 3 && t !== "all" ? t : "all";
}

/** The ONE reader of a course's meeting day: 'all' or a cycle letter. A page from before
    letters wrote `meets` as 'all', 'A' or 'B' only and turns any other value into 'all' on
    save, so a letter other than A or B is stored as `meets: 'all'` plus `meetsLetter`, which
    an older page carries through untouched (it spreads what it does not know). `meetsLetter`
    counts only while `meets` is 'all', so an older page that picks A or B afterwards wins.
    A record a v611 page wrote with the letter in `meets` itself reads the same. */
export function meetsOf(course) {
  const m = cleanMeets(course && course.meets);
  if (m !== "all") return m;
  const x = course && course.meetsLetter;
  return typeof x === "string" ? cleanMeets(x) : "all";
}

/** The ONE writer: sets `course.meets` (and `meetsLetter`) to `v`. 'all', 'A' and 'B' are
    written exactly as before, and the extra field is removed; any other letter is
    `meets: 'all'` and `meetsLetter: <letter>`. Returns the course. */
export function setMeets(course, v) {
  const m = cleanMeets(v);
  if (m === "all" || m === "A" || m === "B") { course.meets = m; delete course.meetsLetter; }
  else { course.meets = "all"; course.meetsLetter = m; }
  return course;
}

/** True when `course` meets on one letter and the calendar's cycle has no such letter. */
export function letterGone(cal, course) {
  const m = meetsOf(course);
  return m !== "all" && !cycleLabels(cal && cal.abCycle).includes(m);
}

/** A new course. `opts.id` names it; otherwise the next free `course_<n>` among
    `opts.taken`. Every field the design names is present. */
export function newCourse(name, opts = {}) {
  return setMeets({
    id: opts.id || nextId("course_", opts.taken || []),
    name: String(name || "Course").slice(0, 80),
    color: opts.color || null,
    meets: "all",
    start: opts.start || null,
    pace: {},
    lost: [],
    units: [],
    lessons: [],
    adjustments: [],
    baseline: null,
    absorb: false,
  }, opts.meets);
}

/** A typed unit (a course with no lessons). */
export function newUnit(name, days, opts = {}) {
  return {
    id: opts.id || nextId("unit_", opts.taken || []),
    name: String(name || "Unit").slice(0, 80), color: opts.color || null, code: null,
    days: Math.max(0, Math.floor(Number(days) || 0)), pin: null, flex: 0,
    start: null, end: null, placed: 0, short: 0,
  };
}

/** A course with every array and map present, whatever an older or hand-edited blob held. */
function normalCourse(c) {
  const out = { ...newCourse(c.name, { id: c.id }), ...c };
  ["lost", "units", "lessons", "adjustments"].forEach((k) => { if (!Array.isArray(out[k])) out[k] = []; });
  if (!isObj(out.pace)) out.pace = {};
  setMeets(out, meetsOf(out));
  return out;
}

/** { plan, state: 'none'|'ok'|'broken'|'newer' }. `none` and `broken` give an empty plan
    (the page moves a broken value to `cal.planBroken`, so nothing is thrown away);
    `newer` gives the plan as stored, for a read-only view written back untouched. */
export function readPlan(cal) {
  const p = cal && cal.plan;
  if (p === undefined || p === null) return { plan: emptyPlan(), state: "none" };
  if (!isObj(p) || !Array.isArray(p.courses)) return { plan: emptyPlan(), state: "broken" };
  if (typeof p.v === "number" && p.v > PLAN_VERSION) return { plan: p, state: "newer" };
  if (p.courses.some((c) => !isObj(c) || typeof c.id !== "string" || !c.id)) return { plan: emptyPlan(), state: "broken" };
  const ids = p.courses.map((c) => c.id);
  if (new Set(ids).size !== ids.length) return { plan: emptyPlan(), state: "broken" };
  const plan = { ...emptyPlan(), ...p, v: PLAN_VERSION, courses: p.courses.map(normalCourse) };
  if (plan.active !== null && !ids.includes(plan.active)) plan.active = ids[0] || null;
  return { plan, state: "ok" };
}

/* --- the migration -------------------------------------------------------- */

/** Run by the page after every load and every JSON import; keyed on what it finds, not
    on a version, and idempotent. (1) No plan: an empty one. A broken one is moved to
    `cal.planBroken`. A newer one: nothing is touched. (2) Lessons or bumps in
    `cal.pacing` become a course (meets all, no skips or lost dates, `start` the old
    startDate), and `cal.pacing` is emptied; every lesson lands on the date it had (the
    suite holds the placer to placeLessons()). If an older page later writes lessons
    there again, this makes a second course. (3) `cal.units`, the dated units, is never
    touched (P9-8). Returns { cal, report: { state, made: courseId|null, lessons, bumps,
    second, broken } }; `cal` is a copy. */
export function absorbLegacy(cal) {
  const out = clone(cal);
  const read = readPlan(out);
  const report = { state: read.state, made: null, lessons: 0, bumps: 0, second: false, broken: false };
  if (read.state === "newer") return { cal: out, report };
  if (read.state === "broken") { out.planBroken = out.plan; report.broken = true; }
  const plan = read.plan;
  const pacing = isObj(out.pacing) ? out.pacing : null;
  const lessons = pacing && Array.isArray(pacing.lessons) ? pacing.lessons : [];
  const bumps = pacing && Array.isArray(pacing.adjustments) ? pacing.adjustments : [];
  if (lessons.length || bumps.length) {
    const course = newCourse("Course " + (plan.courses.length + 1), {
      taken: plan.courses.map((c) => c.id), start: pacing.startDate || null,
    });
    course.lessons = clone(lessons);
    course.adjustments = clone(bumps);
    report.second = plan.courses.length > 0;
    plan.courses.push(syncUnits(course));
    if (!plan.active) plan.active = course.id;
    out.pacing = emptyPacing();
    report.made = course.id;
    report.lessons = lessons.length;
    report.bumps = bumps.length;
  }
  out.plan = plan;
  return { cal: out, report };
}

/* --- class days ----------------------------------------------------------- */

function cycleOn(cal) { return !!(cal.abCycle && cal.abCycle.enabled); }

function typeList(cal, iso) {
  const entry = cal.days && cal.days[iso];
  if (!entry || !Array.isArray(entry.types)) return [];
  return entry.types.map((id) => (cal.dayTypes || []).find((t) => t && t.id === id)).filter(Boolean);
}

function isHalfType(t) {
  return !t.noSchool && (t.id === "halfday" || /early dismissal|half day/i.test(String(t.label || "")));
}

/** The first and last date a course can meet. */
export function courseRange(cal, course) {
  return { from: course.start || cal.meta.start, to: cal.meta.end };
}

/** Whether `course` meets on `date`: { meets, why, half, letter }. `why` names the first
    test that fails, in this order: 'outside' (before the course starts or after the
    year ends), 'weekend', 'closed:<typeId>' (a "No school" type), 'skip:<typeId>' (a type
    paced as skip for this course), 'rotation' (a course on one letter, on another letter's
    day; with the cycle off the course meets every day and placeCourse reports
    'no-rotation'), 'lost:<id>' (a date this course did not meet). A closing type wins
    over a skipping one, and both over a counting one. A half day is a whole class day,
    marked (P9-1). `letters` is abLetters(cal), passed in by a loop. */
export function dayValue(cal, course, date, letters) {
  const r = courseRange(cal, course);
  const L = letters || abLetters(cal);
  const out = { meets: false, why: null, half: false, letter: L[date] || null };
  if (date < r.from || date > r.to) { out.why = "outside"; return out; }
  if (!isWeekday(date)) { out.why = "weekend"; return out; }
  const types = typeList(cal, date);
  const closing = types.find((t) => t.noSchool);
  if (closing) { out.why = "closed:" + closing.id; return out; }
  const pace = isObj(course.pace) ? course.pace : {};
  const skipping = types.find((t) => (pace[t.id] || t.pace || "count") === "skip");
  if (skipping) { out.why = "skip:" + skipping.id; return out; }
  if (meetsOf(course) !== "all" && cycleOn(cal) && out.letter !== meetsOf(course)) {
    out.why = "rotation"; return out;
  }
  const lost = (course.lost || []).find((x) => x && x.date === date);
  if (lost) { out.why = "lost:" + lost.id; return out; }
  out.meets = true;
  out.half = types.some(isHalfType);
  return out;
}

/** Every weekday in the course's range: { days: [{ date, half, letter }], excluded:
    [{ date, why }] }. */
export function classDays(cal, course, letters) {
  const L = letters || abLetters(cal);
  const r = courseRange(cal, course);
  const days = [], excluded = [];
  if (!r.from || !r.to || r.from > r.to) return { days, excluded };
  for (let ms = isoToMs(r.from), end = isoToMs(r.to); ms <= end; ms += DAY_MS) {
    const date = msToIso(ms);
    if (!isWeekday(date)) continue;
    const v = dayValue(cal, course, date, L);
    if (v.meets) days.push({ date, half: v.half, letter: v.letter });
    else excluded.push({ date, why: v.why });
  }
  return { days, excluded };
}

/* --- units from lessons --------------------------------------------------- */

/** In a course with lessons, its units are the runs of equal `U<n>` in list order (a code
    that comes back after another unit is a second run, a second unit). Each run keeps the
    record of the same code and run number, so a name, colour, pin and flex survive a
    re-import; `days` is the run's lessons plus the bumps anchored to them. A course with
    no lessons keeps the units it has. Returns a new course. */
export function syncUnits(course) {
  const c = clone(course);
  if (!c.lessons.length) return c;
  const runs = [];
  c.lessons.forEach((l) => {
    const last = runs[runs.length - 1];
    if (last && last.code === l.unit) last.lessonIds.push(l.id);
    else runs.push({ code: l.unit, lessonIds: [l.id] });
  });
  const old = {};
  c.units.forEach((u) => { (old[u.code] = old[u.code] || []).push(u); });
  const seen = {};
  const taken = c.units.map((u) => u.id);
  c.units = runs.map((run) => {
    const k = seen[run.code] = (seen[run.code] || 0) + 1;
    const ids = new Set(run.lessonIds);
    const days = run.lessonIds.length + c.adjustments.filter((a) => ids.has(a.beforeLessonId)).length;
    const prev = old[run.code] && old[run.code][k - 1];
    if (prev) return { ...prev, days };
    const u = newUnit("Unit " + run.code, days, { taken });
    taken.push(u.id);
    u.code = run.code;
    return u;
  });
  return c;
}

/* --- the placer ------------------------------------------------------------ */

/** The course's slots in order: in lesson mode, each lesson preceded by the bumps anchored
    to it (scv-pacing.js's adjustments, in their own order); in typed mode, `days` anonymous
    days a unit. Bumps whose lesson is gone are orphans, as in placeLessons(). */
function slotsOf(course) {
  const slots = [], orphans = [];
  if (course.lessons.length) {
    const unitOf = {};
    let ui = -1, prevCode = null;
    course.lessons.forEach((l) => {
      if (l.unit !== prevCode) { ui++; prevCode = l.unit; }
      unitOf[l.id] = course.units[ui] ? course.units[ui].id : null;
    });
    const before = new Map();
    course.adjustments.forEach((a) => {
      if (!Object.prototype.hasOwnProperty.call(unitOf, a.beforeLessonId)) { orphans.push(a.id); return; }
      if (!before.has(a.beforeLessonId)) before.set(a.beforeLessonId, []);
      before.get(a.beforeLessonId).push(a);
    });
    course.lessons.forEach((l) => {
      (before.get(l.id) || []).forEach((a) => slots.push({ kind: "gap", unitId: unitOf[l.id], adj: a, lessonId: l.id }));
      slots.push({ kind: "lesson", unitId: unitOf[l.id], lesson: l });
    });
  } else {
    course.adjustments.forEach((a) => orphans.push(a.id));
    course.units.forEach((u) => {
      const flex = Math.max(0, Math.min(u.days, Math.floor(Number(u.flex) || 0)));
      for (let n = 1; n <= u.days; n++) slots.push({ kind: "day", unitId: u.id, n, of: u.days, flex });
    });
  }
  return { slots, orphans };
}

/** The placer's first pass, shared by placeCourse() and the baseline's rebuild: which
    index into `dates` (the class days, in order) each slot gets, or -1. `stats` (by unit
    id) takes `open`, `pinShift` and `pinIgnored`; `problems` takes the pin problems. */
function assignDays(slots, unitById, stats, dates, problems) {
  const dayOf = new Array(slots.length).fill(-1);
  const N = dates.length;
  let i = 0, prevStart = -1, s = 0;
  const firstOnOrAfter = (iso) => { const k = dates.findIndex((d) => d >= iso); return k < 0 ? N : k; };
  while (s < slots.length) {
    const unitId = slots[s].unitId;
    let e = s;
    while (e < slots.length && slots[e].unitId === unitId) e++;
    const u = unitId ? unitById[unitId] : null;
    const st = (unitId && stats[unitId]) || { open: 0 };
    if (u && typeof u.pin === "string" && /^\d{4}-\d{2}-\d{2}$/.test(u.pin)) {
      const j = firstOnOrAfter(u.pin);
      if (i >= N && prevStart >= N) {
        // A pin after the year's end came before: this unit is short whatever its pin says.
      } else if (j <= prevStart) {
        st.pinIgnored = true;
        problems.push({ code: "pin-before-previous", unitId, detail: u.pin });
      } else if (j >= N) {
        problems.push({ code: "pin-after-year", unitId, detail: u.pin });
        i = N;
      } else {
        if (dates[j] !== u.pin) st.pinShift = true;
        if (j > i) st.open += j - i;
        else for (let k = 0; k < s; k++) if (dayOf[k] >= j) dayOf[k] = -1;
        i = j;
      }
    }
    prevStart = i;
    for (let k = s; k < e; k++) { if (i < N) dayOf[k] = i++; }
    s = e;
  }
  return dayOf;
}

/** A slot's name, the same in a placement and in the baseline rebuilt from it: a lesson by
    its code (`U3-06-A`, then `U3-06-A#2` the second time that code comes up), a bump by
    its id (`G:adj_1`), a typed unit's day by the unit and the day's number (`D:unit_2#5`).
    Only a lesson's starts with `U`. */
function slotKeys(slots) {
  const seen = {};
  return slots.map((sl) => {
    if (sl.kind === "gap") return "G:" + sl.adj.id;
    if (sl.kind === "day") return "D:" + sl.unitId + "#" + sl.n;
    const code = lessonCode(sl.lesson);
    seen[code] = (seen[code] || 0) + 1;
    return seen[code] === 1 ? code : code + "#" + seen[code];
  });
}
function lessonCode(l) { return "U" + l.unit + "-" + l.num + "-" + l.letter; }

/** Whether a slot is a buffer day: in lesson mode a lesson whose number starts `BUF`
    (the convention the page documents), in typed mode one of the unit's last `flex` days. */
function isFlex(sl) {
  if (sl.kind === "lesson") return /^BUF/i.test(String(sl.lesson.num || ""));
  if (sl.kind === "day") return sl.n > sl.of - (sl.flex || 0);
  return false;
}

/** Increment 4, buffers: in a course with `absorb` on and a usable baseline, a unit's
    buffer days take its losses so its end holds. For each unit,
      taken = min(buffer days, class days lost inside the unit's baseline span
                  + bumps added in the unit since the baseline)
    and never the unit's every slot; that many buffer days, last first, are left out of the
    placement. Returns [{ k (slot index, dropped before return), unitId, key, lessonId,
    for: { date } | { gap: adjId } }]: what each buffer day was used for, losses in date
    order, then bumps. Off (the default, P9-5), or with no baseline: []. */
function bufferSlots(course, slots, keys, classDates) {
  if (!course.absorb) return [];
  const base = baselinePlacement(course.baseline);
  if (!base) return [];
  const nowSet = new Set(classDates);
  const inBase = new Set(base.order.map((o) => o.key));
  const out = [];
  course.units.forEach((u) => {
    const idx = [];
    slots.forEach((sl, k) => { if (sl.unitId === u.id) idx.push(k); });
    const flex = idx.filter((k) => isFlex(slots[k]));
    if (!flex.length) return;
    const span = base.order.filter((o) => o.unitId === u.id && o.date).map((o) => o.date);
    const reasons = [];
    if (span.length) {
      const lo = span[0], hi = span[span.length - 1];
      base.classDates.forEach((d) => { if (d >= lo && d <= hi && !nowSet.has(d)) reasons.push({ date: d }); });
    }
    idx.forEach((k) => { if (slots[k].kind === "gap" && !inBase.has(keys[k])) reasons.push({ gap: slots[k].adj.id }); });
    const taken = Math.min(flex.length, reasons.length, idx.length - 1);
    for (let m = 0; m < taken; m++) {
      const k = flex[flex.length - 1 - m];
      out.push({ k, unitId: u.id, key: keys[k], lessonId: slots[k].kind === "lesson" ? slots[k].lesson.id : null, for: reasons[m] });
    }
  });
  return out;
}

/** Place one course. Returns
      { courseId, classDates: [ISO], excluded: [{ date, why }],
        slots:  { ISO: { kind: 'lesson'|'day'|'gap', unitId, lessonId, n, of, half, reason } },
        byDate: { ISO: lesson }, dateByLessonId: { lessonId: ISO },
        vacated: { ISO: [{ id, reason }] }, adjDates: { adjId: ISO },
        units: [{ id, start, end, days, placed, short, open, half, pin, pinShift, pinIgnored,
                  flex, buffered }],
        overflow: [lesson], orphanedAdjustmentIds: [id], problems: [{ code, unitId, detail }],
        buffers: [{ unitId, key, lessonId, for }], order: [{ key, kind, unitId, date, label, buffer? }] }
    `byDate`, `dateByLessonId`, `vacated`, `overflow` and `orphanedAdjustmentIds` have
    placeLessons()'s shapes, so 032's month grid, week strip, drawer and .ics can read the
    active course with no change of their own; `slots` is the fuller view.
    THE PLACER (increment 2 adds the pins). Take the class days in order and the units in
    order. A unit with a `pin` starts on the first class day on or after it (`pinShift`
    when that is not the pin itself): if that day is later than where the unit before
    ended, the class days between are `open` (counted on the pinned unit); if earlier work
    has run past it, the pinned unit wins and the slots placed on that day or later are
    taken back and counted `short` on their own unit (in lesson mode, `overflow`: "does not
    fit before the next pin or the year's end"). A pin on or before the start of the unit
    before it is not honoured (`pin-before-previous`, `pinIgnored`), so a pin can shorten
    the unit before it but never remove it or reorder the list. A pin with no class day
    after it leaves the unit, and every unit after it, short (`pin-after-year`). The placer
    never changes a count, a pin or the order: it reports what does not fit. */
export function placeCourse(cal, course0, letters) {
  const course = normalCourse(course0);
  const L = letters || abLetters(cal);
  const cd = classDays(cal, course, L);
  const out = {
    courseId: course.id, classDates: cd.days.map((d) => d.date), excluded: cd.excluded,
    slots: {}, byDate: {}, dateByLessonId: {}, vacated: {}, adjDates: {},
    units: [], overflow: [], orphanedAdjustmentIds: [], problems: [], order: [],
  };
  const meets = meetsOf(course);
  if (meets !== "all" && !cycleOn(cal)) out.problems.push({ code: "no-rotation", unitId: null, detail: meets });
  else if (meets !== "all" && letterGone(cal, course)) out.problems.push({ code: "letter-gone", unitId: null, detail: meets });
  const { slots, orphans } = slotsOf(course);
  out.orphanedAdjustmentIds = orphans;
  const stats = {}, unitById = {};
  course.units.forEach((u) => {
    unitById[u.id] = u;
    stats[u.id] = { id: u.id, start: null, end: null, days: 0, placed: 0, short: 0, open: 0, half: 0, pin: u.pin || null, pinShift: false, pinIgnored: false, flex: 0, buffered: 0 };
  });
  const keys = slotKeys(slots);
  // Increment 4: buffer days that take a loss, and are left out of the placement.
  out.buffers = bufferSlots(course, slots, keys, out.classDates);
  const isBuf = new Set(out.buffers.map((b) => b.k));
  // Pass 1: which class day (index into cd.days) each slot gets, or -1.
  const live = [], liveAt = [];
  slots.forEach((sl, k) => { if (!isBuf.has(k)) { live.push(sl); liveAt.push(k); } });
  const liveDay = assignDays(live, unitById, stats, out.classDates, out.problems);
  const dayOf = new Array(slots.length).fill(-1);
  liveAt.forEach((k, m) => { dayOf[k] = liveDay[m]; });
  // Pass 2: the placement from those days.
  const seq = {};
  slots.forEach((sl, k) => {
    const st = sl.unitId && stats[sl.unitId];
    if (st) st.days++;
    const day = dayOf[k] >= 0 ? cd.days[dayOf[k]] : null;
    const entry = { key: keys[k], kind: sl.kind, unitId: sl.unitId || null, date: day ? day.date : null, label: sl.kind === "lesson" ? (sl.lesson.raw || lessonCode(sl.lesson)) : null };
    if (isBuf.has(k)) entry.buffer = true;
    out.order.push(entry);
    if (isBuf.has(k)) { if (st) st.buffered++; return; }
    if (!day) {
      if (st) st.short++;
      if (sl.kind === "lesson") out.overflow.push(sl.lesson);
      return;
    }
    const n = sl.unitId ? (seq[sl.unitId] = (seq[sl.unitId] || 0) + 1) : null;
    if (st) { st.placed++; if (!st.start) st.start = day.date; st.end = day.date; if (day.half) st.half++; }
    if (sl.kind === "lesson") {
      out.byDate[day.date] = sl.lesson;
      out.dateByLessonId[sl.lesson.id] = day.date;
      out.slots[day.date] = { kind: "lesson", unitId: sl.unitId, lessonId: sl.lesson.id, n, of: null, half: day.half, reason: null };
    } else if (sl.kind === "gap") {
      (out.vacated[day.date] = out.vacated[day.date] || []).push({ id: sl.adj.id, reason: sl.adj.reason || "" });
      out.adjDates[sl.adj.id] = day.date;
      out.slots[day.date] = { kind: "gap", unitId: sl.unitId, lessonId: sl.lessonId, n, of: null, half: day.half, reason: sl.adj.reason || "" };
    } else {
      out.slots[day.date] = { kind: "day", unitId: sl.unitId, lessonId: null, n: sl.n, of: sl.of, half: day.half, reason: null };
    }
  });
  out.units = course.units.map((u) => stats[u.id]);
  slots.forEach((sl) => { if (sl.unitId && stats[sl.unitId] && isFlex(sl)) stats[sl.unitId].flex++; });
  out.buffers.forEach((b) => { delete b.k; });
  out.units.forEach((u) => {
    if (u.days === 0) out.problems.push({ code: "empty-unit", unitId: u.id, detail: null });
    else if (u.short) out.problems.push({ code: "short", unitId: u.id, detail: u.short });
  });
  Object.values(out.slots).forEach((x) => { if (x.unitId && stats[x.unitId]) x.of = x.of || stats[x.unitId].days; });
  if (!cd.days.length) out.problems.push({ code: "no-class-days", unitId: null, detail: null });
  return out;
}

/** One placement a course, keyed by id. A newer or broken plan places nothing. */
export function placePlan(cal) {
  const { plan, state } = readPlan(cal);
  const out = {};
  if (state !== "ok") return out;
  const L = abLetters(cal);
  plan.courses.forEach((c) => { out[c.id] = placeCourse(cal, c, L); });
  return out;
}

/* --- dated units into a course, and letting pins go (increment 2) ------------ */

/** Turn some of `cal.units` (the dated units of the Units card, P9-8: kept until the
    teacher asks) into one new course with no lessons. The chosen units are sorted by
    start; the conversion is refused, with the pairs named, if two of them overlap
    (`overlap`), if one has no valid range (`no-dates`), or if one holds no school day
    inside the year (`no-school-day`). Otherwise each becomes a typed unit pinned at its
    start (or the year's first day, if it starts before it) with the school days its
    range counts inside the year, so the course places every unit on the same school days
    it covered (the suite holds that for every start/end pair in the seed year), unless a
    day type is paced as skip. Nothing is written: returns { course, refused: [{ a, b,
    why }], removeIds }, and the page previews the course before it adds it and drops
    `removeIds` from `cal.units`. `opts.name` names the course, `opts.taken` its ids. */
export function convertDatedUnits(cal, unitIds, opts = {}) {
  const want = new Set(unitIds || []);
  const chosen = (Array.isArray(cal.units) ? cal.units : []).filter((u) => u && want.has(u.id));
  const refused = [];
  const ok = /^\d{4}-\d{2}-\d{2}$/;
  const lo = cal.meta.start, hi = cal.meta.end;
  const ranged = [];
  chosen.forEach((u) => {
    if (!ok.test(String(u.start)) || !ok.test(String(u.end)) || u.start > u.end) { refused.push({ a: u.id, b: null, why: "no-dates" }); return; }
    const from = u.start < lo ? lo : u.start, to = u.end > hi ? hi : u.end;
    const days = from <= to ? unitInstructionalStats(from, to, cal.days, cal.dayTypes).instructionalDays : 0;
    if (!days) { refused.push({ a: u.id, b: null, why: "no-school-day" }); return; }
    ranged.push({ u, from, days });
  });
  ranged.sort((x, y) => (x.u.start < y.u.start ? -1 : x.u.start > y.u.start ? 1 : 0));
  for (let k = 1; k < ranged.length; k++) {
    for (let m = 0; m < k; m++) {
      if (ranged[m].u.end >= ranged[k].u.start) refused.push({ a: ranged[m].u.id, b: ranged[k].u.id, why: "overlap" });
    }
  }
  const course = newCourse(opts.name || "Units", { taken: opts.taken || [] });
  const taken = [];
  ranged.forEach(({ u, from, days }) => {
    const unit = newUnit(u.name || "Unit", days, { taken, color: u.color || null });
    taken.push(unit.id);
    unit.pin = from;
    course.units.push(unit);
  });
  return { course, refused, removeIds: refused.length ? [] : ranged.map((r) => r.u.id) };
}

/** "Let these flow": a copy of `course` with every pin after the first unit's cleared,
    so a lost day moves the units after it instead of shortening the one before a pin.
    The first unit keeps its pin, which holds the start. */
export function unpinAfterFirst(course) {
  const c = clone(course);
  (c.units || []).forEach((u, k) => { if (k > 0) u.pin = null; });
  return c;
}

/* --- the A/B split and the new year (increment 4) ----------------------------- */

/** "Split into A and B" (P9-7: an A/B course stays one list until the teacher asks): new
    courses from one in lesson mode, one for each letter its lessons use, in the calendar's
    order (`opts.labels`, the cycle's letters; A and B when not given): `meets: 'A'` with the
    A lessons and `'B'` with the B ones, each keeping its lessons' ids, the bumps anchored to them, the course's start,
    pace, lost dates and absorb setting, and its units' names, colours, pins and flex by
    code (syncUnits). Neither has a baseline or a unit's stamped dates: the page sets each
    from its placement at the commit, so behind restarts at 0 for each. Returns { courses, refused } where
    `refused` is 'no-lessons', 'one-letter' (every lesson has the same letter),
    'unknown-letter' (a lesson has a letter the calendar does not have, named in `unknown`: nothing
    is split, so no lesson is lost) or 'already-split' (the course meets on one letter already), and `orphans`, the ids of
    bumps whose lesson is gone, which neither half keeps. `opts.taken` names the ids in use;
    the A half takes the course's own id, so the active course stays active. */
export function splitByLetter(course0, opts = {}) {
  const course = normalCourse(course0);
  const out = { courses: [], refused: null, orphans: [], unknown: [] };
  const labels = Array.isArray(opts.labels) && opts.labels.length ? opts.labels : ["A", "B"];
  if (meetsOf(course) !== "all") { out.refused = "already-split"; return out; }
  if (!course.lessons.length) { out.refused = "no-lessons"; return out; }
  const letters = new Set(course.lessons.map((l) => l.letter));
  out.unknown = [...letters].filter((x) => !labels.includes(x));
  if (out.unknown.length) { out.refused = "unknown-letter"; return out; }
  const used = labels.filter((x) => letters.has(x));
  if (used.length < 2) { out.refused = "one-letter"; return out; }
  const ids = new Set(course.lessons.map((l) => l.id));
  out.orphans = course.adjustments.filter((a) => !ids.has(a.beforeLessonId)).map((a) => a.id);
  const taken = [...(opts.taken || []), course.id];
  used.forEach((L, k) => {
    const id = k === 0 ? course.id : nextId("course_", taken);
    taken.push(id);
    const c = clone(course);
    c.id = id;
    c.name = (course.name + " (" + L + ")").slice(0, 80);
    setMeets(c, L);
    c.baseline = null;
    c.lessons = c.lessons.filter((l) => l.letter === L);
    const mine = new Set(c.lessons.map((l) => l.id));
    c.adjustments = c.adjustments.filter((a) => mine.has(a.beforeLessonId));
    // syncUnits keeps a record by code and run number; the split runs are the joint runs
    // with the other letter taken out, so they match in order.
    // A unit's stamped dates were the joint course's; each half's are stamped at the commit.
    const half = syncUnits(c);
    half.units.forEach((u) => { u.start = null; u.end = null; u.placed = 0; u.short = 0; delete u.buffered; });
    out.courses.push(half);
  });
  return out;
}

/** The A/B split, placed and compared with the joint course: { courses, refused, orphans,
    diff, text }. `diff` is diffPlacement() of the joint course's placement against the two
    halves' merged, by lesson id; with no bumps on an alternating list the halves place
    every lesson where it was (the suite holds that on the seed). */
export function splitPreview(cal, course, opts = {}) {
  const r = splitByLetter(course, { ...opts, labels: cycleLabels(cal && cal.abCycle) });
  if (r.refused) return { ...r, diff: null, text: "" };
  const L = abLetters(cal);
  const before = placeCourse(cal, course, L);
  const halves = r.courses.map((c) => placeCourse(cal, c, L));
  const merged = { classDates: [...new Set(halves.flatMap((h) => h.classDates))].sort(), dateByLessonId: {}, overflow: [], units: [] };
  halves.forEach((h) => { Object.assign(merged.dateByLessonId, h.dateByLessonId); merged.overflow.push(...h.overflow); });
  const diff = diffPlacement(before, merged, opts.todayISO || null, normalCourse(course).lessons);
  return { ...r, diff, text: describeDiff(diff) };
}

/** The plan for a new year (P9-9: unit lengths and lessons carry). Keeps every course, its
    name, colour, `meets`, pace, absorb, its lessons and its units' names, colours, codes,
    days and flex; drops pins, lost dates, bumps, baselines, start dates and every stamped
    date, and makes `active` the same course. Returns { plan, dropped: { pins, lost, bumps,
    baselines, starts } } with counts for the confirm. A newer or broken plan carries
    nothing. */
export function carryForward(plan0) {
  const dropped = { pins: 0, lost: 0, bumps: 0, baselines: 0, starts: 0 };
  const read = readPlan({ plan: plan0 });
  if (read.state !== "ok") return { plan: emptyPlan(), dropped };
  const plan = emptyPlan();
  read.plan.courses.forEach((c0) => {
    const c = normalCourse(clone(c0));
    dropped.lost += c.lost.length;
    dropped.bumps += c.adjustments.length;
    if (c.baseline) dropped.baselines++;
    if (c.start) dropped.starts++;
    c.units.forEach((u) => { if (u.pin) dropped.pins++; });
    const n = newCourse(c.name, { id: c.id, color: c.color, meets: meetsOf(c) });
    n.pace = clone(c.pace);
    n.absorb = !!c.absorb;
    n.lessons = c.lessons.map((l) => { const x = { ...l }; delete x.on; return x; });
    n.units = c.units.map((u) => ({
      ...u, pin: null, start: null, end: null, placed: 0, short: 0,
    }));
    n.units.forEach((u) => { delete u.buffered; });
    plan.courses.push(syncUnits(n));
  });
  plan.active = plan.courses.some((c) => c.id === read.plan.active) ? read.plan.active : (plan.courses[0] ? plan.courses[0].id : null);
  return { plan, dropped };
}

/** The sentence for a problem the placer reports about a unit, or "" for none. */
export function unitProblemText(p, unitName) {
  const n = unitName || "This unit";
  if (p.code === "pin-before-previous") return n + " is pinned to " + shortDate(p.detail) + ", on or before the start of the unit before it, so the pin is not used.";
  if (p.code === "pin-after-year") return n + " is pinned to " + shortDate(p.detail) + ", after the course's last class day, so none of it fits.";
  if (p.code === "empty-unit") return n + " has no days.";
  return "";
}

/* --- the baseline and "behind" (increment 3) --------------------------------- */

/** A copy of `course` with its baseline set from `placement` (placeCourse's, for this
    course): the plan as it stands, which "behind" is measured against (P9-4). Stored as
      baseline = { setOn, start, mask, seq, adjIds, units: [{ id, days, pin }] }
    `mask` is one character a calendar day from `start` (the course's first possible day)
    to the year's end, `1` for a class day; `seq` is the slot order (lesson codes with the
    time each has come up, bump ids, typed days), so lesson ids, which are positions and
    change on re-import, are never kept. About 2 KB a course; baselinePlacement() rebuilds
    the baseline's own placement from it exactly. */
export function setBaseline(cal, course, placement, todayISO) {
  const c = clone(course);
  const r = courseRange(cal, course);
  const on = new Set(placement.classDates || []);
  let mask = "";
  if (r.from && r.to && r.from <= r.to) {
    for (let ms = isoToMs(r.from), end = isoToMs(r.to); ms <= end; ms += DAY_MS) mask += on.has(msToIso(ms)) ? "1" : "0";
  }
  const order = placement.order || [];
  c.baseline = {
    setOn: todayISO || null,
    start: r.from || null,
    mask,
    seq: order.map((o) => o.key),
    adjIds: order.filter((o) => o.kind === "gap").map((o) => o.key.slice(2)),
    units: (normalCourse(course).units).map((u) => ({
      id: u.id, days: order.filter((o) => o.unitId === u.id).length, pin: u.pin || null,
    })),
  };
  return c;
}

/** Whether a save should (re)set a course's baseline: it has none, or one with nothing
    planned in it (a course made empty and then given its lessons), or today is before its
    first class day, while the teacher is still planning. */
export function wantsBaseline(course, placement, todayISO) {
  if (!course.baseline || typeof course.baseline !== "object") return true;
  if (!Array.isArray(course.baseline.seq) || !course.baseline.seq.length) return true;
  const first = (placement.classDates || [])[0];
  return !!(first && todayISO && todayISO < first);
}

/** The baseline's own placement, rebuilt: { classDates, order: [{ key, unitId, date }] },
    or null when there is no usable baseline. */
export function baselinePlacement(baseline) {
  const b = baseline;
  if (!b || typeof b !== "object" || typeof b.mask !== "string" || !Array.isArray(b.seq) || !Array.isArray(b.units)) return null;
  const dates = [];
  if (b.start) for (let k = 0, ms = isoToMs(b.start); k < b.mask.length; k++, ms += DAY_MS) if (b.mask[k] === "1") dates.push(msToIso(ms));
  const slots = [];
  let si = 0;
  b.units.forEach((u) => { for (let n = 0; n < u.days && si < b.seq.length; n++) slots.push({ unitId: u.id, key: b.seq[si++] }); });
  const unitById = {}, stats = {};
  b.units.forEach((u) => { unitById[u.id] = u; stats[u.id] = { open: 0 }; });
  const dayOf = assignDays(slots, unitById, stats, dates, []);
  return { classDates: dates, order: slots.map((sl, k) => ({ key: sl.key, unitId: sl.unitId, kind: sl.key[0] === "G" || sl.key[0] === "D" ? sl.key[0] : "L", date: dayOf[k] >= 0 ? dates[dayOf[k]] : null })) };
}

/** How far a course has slipped from its baseline, as of `todayISO` (P9-4):
      { behind, about, asOf, setOn, item, key, plannedOn, nowOn, causes, unit, short }
    or null when the course has no baseline. X is what the baseline put on its last class
    day on or before today (a lesson or a typed unit's day; a bump is passed over). Then
      behind = (class days up to X now - class days up to today now)
             - (the same two counted in the baseline)
    so an unchanged plan is 0 whatever the baseline put on the days just before today, a
    positive number is how many class days later X now falls, and a negative one is ahead.
    It counts the course's class days, so an A course is behind in A days. Before the
    course's first planned day it is 0. If X is gone from the plan, or no longer fits, the
    last earlier slot that still is placed stands in and `about` is set.
    `causes` is the ledger, worked out by comparing the two placements, never kept by hand:
      lost      class days up to today in the baseline and not now (+1 each, with why)
      gained    the reverse (-1 each)
      gap-added / gap-removed     bumps before X now and not then, and the reverse
      added / removed             lessons or unit days before X now and not then, and the reverse
      unplaced / placed           ones still in the plan that no longer fit before X, or now do
      buffer    buffer days before X in the baseline, now taking a loss (-1 each)
      open      open days before a pin, now less then (open days used up absorb a loss)
    and `behind` equals the sum of every cause's `n`, always: the suite holds that identity
    over random edit sequences. Each cause is { kind, n, items: [{ date?, why?, key, label? }] }. */
export function slip(cal, course, placement, todayISO) {
  const c = normalCourse(course);
  const base = baselinePlacement(c.baseline);
  if (!base) return null;
  const out = { behind: 0, about: false, asOf: todayISO, setOn: c.baseline.setOn || null, item: null, key: null, plannedOn: null, nowOn: null, causes: [], unit: null, short: 0 };
  const nowOrder = placement.order || [];
  (placement.units || []).forEach((u) => { out.short += u.short || 0; });
  const nowAt = {};
  nowOrder.forEach((o) => { if (o.date) nowAt[o.key] = o; });
  // X: the baseline's last non-bump slot on or before today, that is still placed now.
  let xi = -1;
  for (let k = base.order.length - 1; k >= 0; k--) {
    const o = base.order[k];
    if (o.date && o.date <= todayISO && o.kind !== "G") { xi = k; break; }
  }
  if (xi < 0) return out;
  let k = xi;
  while (k >= 0 && !(base.order[k].date && base.order[k].kind !== "G" && nowAt[base.order[k].key])) k--;
  if (k < 0) { out.about = true; return out; }
  if (k !== xi) out.about = true;
  const X = base.order[k], now = nowAt[X.key];
  out.key = X.key; out.plannedOn = X.date; out.nowOn = now.date;
  out.item = labelOf(X.key, now.label, c);
  const upTo = (dates, d) => dates.filter((x) => x <= d).length;
  const nowDates = placement.classDates || [], baseDates = base.classDates;
  out.behind = (upTo(nowDates, now.date) - upTo(nowDates, todayISO)) - (upTo(baseDates, X.date) - upTo(baseDates, todayISO));
  // The ledger.
  const causes = {};
  const add = (kind, n, item) => { (causes[kind] = causes[kind] || { kind, n: 0, items: [] }); causes[kind].n += n; causes[kind].items.push(item); };
  const nowSet = new Set(nowDates), baseSet = new Set(baseDates);
  const why = {};
  (placement.excluded || []).forEach((e) => { why[e.date] = e.why; });
  baseDates.forEach((d) => { if (d <= todayISO && !nowSet.has(d)) add("lost", 1, { date: d, why: why[d] || "outside" }); });
  nowDates.forEach((d) => { if (d <= todayISO && !baseSet.has(d)) add("gained", -1, { date: d }); });
  const beforeNow = new Set(nowOrder.filter((o) => o.date && o.date < now.date).map((o) => o.key));
  const beforeBase = new Set(base.order.filter((o) => o.date && o.date < X.date).map((o) => o.key));
  const inNow = new Set(nowOrder.map((o) => o.key)), inBase = new Set(base.order.map((o) => o.key));
  const buffered = new Set(nowOrder.filter((o) => o.buffer).map((o) => o.key));
  const nowLabel = {};
  nowOrder.forEach((o) => { nowLabel[o.key] = o.label; });
  beforeNow.forEach((key) => {
    if (beforeBase.has(key)) return;
    const item = { key, label: labelOf(key, nowLabel[key], c) };
    if (key[0] === "G") item.lesson = gapLesson(key, c);
    add(inBase.has(key) ? "placed" : key[0] === "G" ? "gap-added" : "added", 1, item);
  });
  beforeBase.forEach((key) => {
    if (beforeNow.has(key)) return;
    const item = { key, label: labelOf(key, nowLabel[key], c) };
    add(buffered.has(key) ? "buffer" : inNow.has(key) ? "unplaced" : key[0] === "G" ? "gap-removed" : "removed", -1, item);
  });
  const empty = (dates, order, d) => upTo(dates, d) - 1 - order.filter((o) => o.date && o.date < d).length;
  const dOpen = empty(nowDates, nowOrder, now.date) - empty(baseDates, base.order, X.date);
  if (dOpen) causes.open = { kind: "open", n: dOpen, items: [] };
  const ORDER = ["lost", "gained", "gap-added", "gap-removed", "added", "removed", "unplaced", "placed", "buffer", "open"];
  out.causes = ORDER.filter((kd) => causes[kd]).map((kd) => causes[kd]);
  const unitId = X.unitId;
  const bu = base.order.filter((o) => o.unitId === unitId && o.date).map((o) => o.date);
  const nu = (placement.units || []).find((u) => u.id === unitId);
  out.unit = { id: unitId, endWas: bu.length ? bu[bu.length - 1] : null, endNow: nu ? nu.end : null };
  return out;
}

function labelOf(key, label, course) {
  if (label) return label;
  if (key[0] === "D") {
    const m = /^D:(.*)#(\d+)$/.exec(key);
    const u = m && course.units.find((x) => x.id === m[1]);
    return (u ? u.name : "A unit") + ", day " + (m ? m[2] : "?");
  }
  if (key[0] === "G") return "a bumped day";
  return key.replace(/#\d+$/, "");
}
function gapLesson(key, course) {
  const a = course.adjustments.find((x) => "G:" + x.id === key);
  if (!a) return null;
  const l = course.lessons.find((x) => x.id === a.beforeLessonId);
  return { code: l ? lessonCode(l) : null, reason: a.reason || "" };
}

function datesWords(list) {
  // "Jan 12 and 13", "Jan 12, 13 and Feb 2"
  const words = [];
  let lastMonth = null;
  list.forEach((d) => {
    const m = d.slice(0, 7);
    words.push(m === lastMonth ? String(+d.slice(8, 10)) : shortDate(d));
    lastMonth = m;
  });
  if (words.length < 2) return words.join("");
  return words.slice(0, -1).join(", ") + " and " + words[words.length - 1];
}

/** What a `why` from dayValue() says, for the ledger: a day type's label, a lost date's
    reason, and so on. */
export function whyWords(cal, course, why) {
  const w = String(why || "");
  const [kind, id] = [w.split(":")[0], w.slice(w.indexOf(":") + 1)];
  const type = (cal.dayTypes || []).find((t) => t && t.id === id);
  if (kind === "closed") return type ? type.label : "No school";
  if (kind === "skip") return (type ? type.label : "A day type") + ", not counted";
  if (kind === "lost") { const x = (course.lost || []).find((l) => l.id === id); return (x && x.reason) || "class didn't meet"; }
  if (kind === "rotation") return "another letter's day";
  if (kind === "outside") return "outside the course's dates";
  return w;
}

/** The behind line for a course: "World History: 3 class days behind the plan of Sep 8.
    U3-06 was planned for today and is now Jan 22. Lost: Jan 12 and 13 (Snow Day). Added:
    one day for U3-02 (ran long)." `name` is left off when null. */
export function describeSlip(cal, course, s, name) {
  if (!s) return "";
  const head = name ? name + ": " : "";
  const of = s.setOn ? " the plan of " + shortDate(s.setOn) : " the plan";
  const a = Math.abs(s.behind);
  const about = s.about ? "about " : "";
  let text;
  if (!s.key) return head + "on" + of + (s.about ? " (nothing planned so far is still in the course)." : "; nothing was planned before today.");
  if (!s.behind) text = head + (s.about ? "about " : "") + "on" + of + ".";
  else text = head + about + (a === 1 ? "1 class day " : a + " class days ") + (s.behind > 0 ? "behind" : "ahead of") + of + ".";
  if (s.plannedOn !== s.nowOn) {
    text += " " + s.item + " was planned for " + (s.plannedOn === s.asOf ? "today" : shortDate(s.plannedOn)) +
      " and is now " + (s.nowOn === s.asOf ? "today" : shortDate(s.nowOn)) + ".";
  }
  const parts = [];
  s.causes.forEach((cz) => {
    if (cz.kind === "lost") {
      const by = {};
      cz.items.forEach((it) => { const w = whyWords(cal, course, it.why); (by[w] = by[w] || []).push(it.date); });
      parts.push("Lost: " + Object.keys(by).map((w) => datesWords(by[w]) + " (" + w + ")").join("; ") + ".");
    } else if (cz.kind === "gained") parts.push("Gained: " + datesWords(cz.items.map((it) => it.date)) + ".");
    else if (cz.kind === "gap-added") {
      parts.push("Added: " + cz.items.map((it) => "one day" + (it.lesson && it.lesson.code ? " for " + it.lesson.code : "") + (it.lesson && it.lesson.reason ? " (" + it.lesson.reason + ")" : "")).join(", ") + ".");
    } else if (cz.kind === "gap-removed") parts.push("Given back: " + plural(cz.items.length, "bumped day", "bumped days") + ".");
    else if (cz.kind === "added") parts.push("Added before it: " + itemList(cz.items) + ".");
    else if (cz.kind === "removed") parts.push("Taken out before it: " + itemList(cz.items) + ".");
    else if (cz.kind === "unplaced") parts.push("No longer fitting before it: " + itemList(cz.items) + ".");
    else if (cz.kind === "placed") parts.push("Now fitting before it: " + itemList(cz.items) + ".");
    else if (cz.kind === "buffer") parts.push("Buffer days used: " + plural(cz.items.length, "day", "days") + ".");
    else if (cz.kind === "open") parts.push(cz.n < 0 ? "Open days used: " + (-cz.n) + "." : "Open days added: " + cz.n + ".");
  });
  if (parts.length) text += " " + parts.join(" ");
  return text;
}
function itemList(items) {
  const names = items.slice(0, 3).map((it) => it.label);
  return names.join(", ") + (items.length > 3 ? " and " + (items.length - 3) + " more" : "");
}

/* --- stamping and the diff --------------------------------------------------- */

/** A copy of `cal` with each placement's dates written into its course: `on` on every
    lesson and bump (null when it does not fit), and each unit's start, end, placed and
    short. What a reader outside 032 gets without running a placer. */
export function stamp(cal, placements) {
  const out = clone(cal);
  if (!isObj(out.plan) || !Array.isArray(out.plan.courses)) return out;
  out.plan.algo = PLACER_ALGO;
  out.plan.courses.forEach((c) => {
    const p = placements[c.id];
    if (!p || !isObj(c)) return;
    (c.lessons || []).forEach((l) => { l.on = p.dateByLessonId[l.id] || null; });
    (c.adjustments || []).forEach((a) => { a.on = p.adjDates[a.id] || null; });
    (c.units || []).forEach((u) => {
      const s = p.units.find((x) => x.id === u.id);
      if (!s) return;
      u.start = s.start; u.end = s.end; u.placed = s.placed; u.short = s.short;
      if (s.buffered) u.buffered = s.buffered; else delete u.buffered;
    });
  });
  return out;
}

/** The dates stamped into a course, as a placement-shaped view: { courseId,
    dateByLessonId, adjDates, units: [{ id, start, end, placed, short, buffered }],
    overflowIds, bufferIds }. */
export function stored(course) {
  const c = normalCourse(course);
  const out = { courseId: c.id, dateByLessonId: {}, adjDates: {}, units: [], overflowIds: [], bufferIds: [] };
  // A unit's stamped `buffered` count names its last that many unplaced BUF lessons, the
  // ones the placer leaves out; the rest of the unplaced lessons are overflow.
  const buf = new Set();
  const unitOfLesson = {};
  let ui = -1, prev = null;
  c.lessons.forEach((l) => { if (l.unit !== prev) { ui++; prev = l.unit; } unitOfLesson[l.id] = c.units[ui] || null; });
  c.units.forEach((u) => {
    let n = Math.max(0, Number(u.buffered) || 0);
    for (let k = c.lessons.length - 1; k >= 0 && n > 0; k--) {
      const l = c.lessons[k];
      if (unitOfLesson[l.id] === u && l.on === null && /^BUF/i.test(String(l.num || ""))) { buf.add(l.id); n--; }
    }
  });
  c.lessons.forEach((l) => {
    if (l.on) out.dateByLessonId[l.id] = l.on;
    else if (buf.has(l.id)) out.bufferIds.push(l.id);
    else if (l.on === null) out.overflowIds.push(l.id);
  });
  c.adjustments.forEach((a) => { if (a.on) out.adjDates[a.id] = a.on; });
  out.units = c.units.map((u) => ({ id: u.id, name: u.name, start: u.start || null, end: u.end || null, placed: u.placed || 0, short: u.short || 0, buffered: u.buffered || 0 }));
  return out;
}

/** What changed between two placements of one course (`before` from stored() or
    placeCourse(), `after` from placeCourse()): { moved: [{ kind: 'lesson'|'unit', id,
    label, from, to, by }], newlyShort: [lessonId], nowFits: [lessonId], past, summary }.
    `by` is the number of the course's class days (in `after`) between the two dates, the
    later one counted, negative when earlier; null when `after` has no classDates. A unit
    is listed when its end moved; in a course with no lessons, also in `shortUnits` when
    its short count changed. `pinned` says a unit holds a pin, for the sentence. `past` counts moved lessons whose old date is before
    `todayISO`, the surprising ones (P9-6: recomputed, not frozen). `lessons` (the
    course's) gives a lesson its label. */
export function diffPlacement(before, after, todayISO, lessons) {
  const label = {};
  (lessons || []).forEach((l) => { label[l.id] = l.raw || l.id; });
  const dates = after.classDates || null;
  const countIn = (lo, hi) => dates.filter((d) => d > lo && d <= hi).length;
  const by = (from, to) => (!dates ? null : to >= from ? countIn(from, to) : -countIn(to, from));
  const moved = [], shortUnits = [];
  const typed = !(lessons && lessons.length);
  const bOver = new Set(before.overflowIds || (before.overflow || []).map((l) => l.id));
  const aOver = new Set((after.overflow || []).map((l) => l.id));
  const bBuf = new Set(before.bufferIds || (before.buffers || []).map((b) => b.lessonId).filter(Boolean));
  Object.keys(before.dateByLessonId || {}).forEach((id) => {
    const from = before.dateByLessonId[id], to = after.dateByLessonId[id];
    if (to && to !== from) moved.push({ kind: "lesson", id, label: label[id] || id, from, to, by: by(from, to) });
  });
  const newlyShort = [...aOver].filter((id) => !bOver.has(id));
  const nowFits = [...bOver].filter((id) => !aOver.has(id) && !bBuf.has(id) && after.dateByLessonId[id]);
  const bufferUnits = [];
  const names = {};
  (before.units || []).forEach((u) => { if (u.name) names[u.id] = u.name; });
  (after.units || []).forEach((u) => {
    const b = (before.units || []).find((x) => x.id === u.id);
    if (b && b.end && u.end && b.end !== u.end) moved.push({ kind: "unit", id: u.id, label: names[u.id] || u.id, from: b.end, to: u.end, by: by(b.end, u.end) });
    if (typed && b && (b.short || 0) !== (u.short || 0)) shortUnits.push({ id: u.id, label: names[u.id] || u.id, from: b.short || 0, to: u.short || 0 });
    if (b && (b.buffered || 0) !== (u.buffered || 0)) bufferUnits.push({ id: u.id, label: names[u.id] || u.id, from: b.buffered || 0, to: u.buffered || 0 });
  });
  const lessonsMoved = moved.filter((m) => m.kind === "lesson");
  const past = todayISO ? lessonsMoved.filter((m) => m.from < todayISO).length : 0;
  const pinned = (after.units || []).some((u) => u.pin && !u.pinIgnored);
  return {
    moved, newlyShort, nowFits, past, shortUnits, bufferUnits, pinned,
    summary: { lessons: lessonsMoved.length, units: moved.length - lessonsMoved.length, newlyShort: newlyShort.length, nowFits: nowFits.length, past },
  };
}

const plural = (n, one, many) => n + " " + (n === 1 ? one : many);
function byWords(by) {
  if (by === null) return "";
  const a = Math.abs(by);
  if (!a) return " to another date";
  return " " + (a === 1 ? "one class day" : a + " class days") + (by > 0 ? " later" : " earlier");
}

/** The notice bar's sentence for a diff, or "" when nothing moved. */
export function describeDiff(diff) {
  const parts = [];
  const lessons = diff.moved.filter((m) => m.kind === "lesson");
  if (lessons.length) {
    const bys = new Set(lessons.map((m) => m.by));
    parts.push("moved " + plural(lessons.length, "lesson", "lessons") + (bys.size === 1 ? byWords(lessons[0].by) : ""));
  }
  diff.moved.filter((m) => m.kind === "unit").forEach((m) => {
    parts.push(m.label + " now ends " + shortDate(m.to) + ", was " + shortDate(m.from));
  });
  if (diff.newlyShort.length) parts.push(plural(diff.newlyShort.length, "lesson no longer fits", "lessons no longer fit") + (diff.pinned ? " before a pinned unit or the year's end" : " before the year ends"));
  (diff.shortUnits || []).forEach((u) => {
    parts.push(u.label + (u.to ? " is now " + plural(u.to, "day", "days") + " short" : " fits again") + (u.from && u.to ? ", was " + u.from : ""));
  });
  (diff.bufferUnits || []).forEach((u) => {
    parts.push(u.to > u.from ? u.label + " used " + plural(u.to - u.from, "buffer day", "buffer days") + (u.from ? " (" + u.to + " in all)" : "")
      : u.label + " has " + plural(u.from - u.to, "buffer day", "buffer days") + " back");
  });
  if (diff.nowFits.length) parts.push(plural(diff.nowFits.length, "lesson fits", "lessons fit") + " again");
  if (!parts.length) return "";
  let s = parts.join("; ");
  s = s.charAt(0).toUpperCase() + s.slice(1) + ".";
  if (diff.past) s += " " + plural(diff.past, "of them was", "of them were") + " already past.";
  return s;
}
