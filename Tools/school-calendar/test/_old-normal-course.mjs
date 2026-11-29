// _old-normal-course.mjs — a frozen copy of what a page from before AI-89 (commit f15dedbd, v610 and
// earlier) does to a course on every read and save: scv-plan.js's newCourse() and normalCourse() as they were.
// It is here so smoke-cycle-letters-core.mjs can run an old page's read-and-write over a record the current
// page saved. Do not edit it to follow the source: its whole point is that it does not.
const isObj = (v) => !!v && typeof v === "object" && !Array.isArray(v);

export function newCourse(name, opts = {}) {
  return {
    id: opts.id,
    name: String(name || "Course").slice(0, 80),
    color: opts.color || null,
    meets: opts.meets === "A" || opts.meets === "B" ? opts.meets : "all",
    start: opts.start || null,
    pace: {},
    lost: [],
    units: [],
    lessons: [],
    adjustments: [],
    baseline: null,
    absorb: false,
  };
}

export function normalCourse(c) {
  const out = { ...newCourse(c.name, { id: c.id }), ...c };
  ["lost", "units", "lessons", "adjustments"].forEach((k) => { if (!Array.isArray(out[k])) out[k] = []; });
  if (!isObj(out.pace)) out.pace = {};
  if (out.meets !== "A" && out.meets !== "B") out.meets = "all";
  return out;
}
