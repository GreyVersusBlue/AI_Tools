// smoke.mjs — node Tools/name-picker/test/smoke.mjs
//
// Plain-Node suite for the Name Picker's storage and picking logic, same shape as
// the rest of the site: a tiny assert() counter, no framework, non-zero exit on
// any failure (locked decision #13).
//
// The two things it exists to hold down:
//
//   Storage. Twelve keys and forty-six hand-rolled call sites, four of them a
//   bare JSON.parse with no guard. §"corrupt np_rosters" reintroduces that bug
//   and proves it throws before proving the store survives it — locked decision
//   #34 says you verify a guard-rail by putting the bug back.
//
//   Picking. Fairness is the tool's entire job and nothing checked it. The
//   distribution sections below run real draw counts rather than eyeballing.
//
// Every name in here is fabricated. No real student names go in this repo.

import {
  createStore, KEYS, OPTION_DEFAULTS, liftLegacyBackup, fixBundle
} from "../np-store.js";
import {
  shuffle, freshRotation, fairPick, uniformPick, pickOne, pickMany, leastPicked,
  weightedChoice, fairnessWeights
} from "../np-pick.js";
import { report, overdue, summaryLine, daysBetween, shiftDay, dayKey } from "../np-equity.js";
import { DETAILS_KEY, loadDetails, parseDetails, lookupDetail, displayName, parseIds, lookupId } from "../np-details.js";
import {
  SEATING_KEY, looseKey, parseSeatingState, loadSeatingState, pickSection,
  derivePositions, joinCallRates, byRow, byRegion, seatEquityReport, seatSummaryLine
} from "../np-seat-equity.js";

let pass = 0, fail = 0;
function assert(cond, msg) {
  if (cond) pass++;
  else { fail++; console.error("FAIL: " + msg); }
}
const near = (a, b, tol) => Math.abs(a - b) <= tol;

/** localStorage stub whose contents can be inspected byte for byte. */
function stubStorage(seed = {}) {
  const mem = new Map(Object.entries(seed));
  return {
    getItem: k => (mem.has(k) ? mem.get(k) : null),
    setItem: (k, v) => mem.set(k, String(v)),
    removeItem: k => mem.delete(k),
    _dump: () => Object.fromEntries(mem),
    _has: k => mem.has(k)
  };
}

/** Deterministic rng: a 32-bit LCG. Same sequence every run, so a distribution
    assertion cannot pass or fail on luck (locked decision #40). */
function seeded(seed = 12345) {
  let s = seed >>> 0;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
}

const CLASS_OF_28 = [
  "Aiden Alvarez", "Brooklyn Bell", "Camila Castro", "Declan Doyle",
  "Elena Espinoza", "Finn Fletcher", "Grace Gallagher", "Hassan Haddad",
  "Isabel Ibarra", "Jonah Jennings", "Kaia Kowalski", "Liam Lindqvist",
  "Maya Mensah", "Nolan Nakamura", "Olivia Okonkwo", "Priya Patel",
  "Quinn Quintero", "Rosa Reyes", "Silas Sandoval", "Tessa Thornton",
  "Umar Usman", "Violet Vance", "Wyatt Whitfield", "Ximena Xiong",
  "Yusuf Yilmaz", "Zoe Zaman", "Amara Adebayo", "Bruno Baptiste"
];

/* A realistic set of all twelve keys exactly as the old build wrote them. This
   is the "prove existing data still loads" fixture — every value here is in the
   pre-gvb-save on-disk format, with no version stamp anywhere. */
const LEGACY_DISK = {
  np_rosters: JSON.stringify({
    "Period 3": CLASS_OF_28.slice(0, 24),
    "Period 5 Honors": CLASS_OF_28.slice(4),
    "Period 7 Academic": CLASS_OF_28.slice(0, 19)
  }),
  np_current: JSON.stringify(CLASS_OF_28.slice(0, 24)),
  np_stats: JSON.stringify(Object.fromEntries(CLASS_OF_28.slice(0, 24).map((n, i) => [n, i % 5]))),
  np_history: JSON.stringify([
    { name: "Aiden Alvarez", time: "09:14" },
    { name: "Rosa Reyes", time: "09:16" }
  ]),
  np_prompts: JSON.stringify(["Read the next paragraph aloud", "Name the cause AND the effect"]),
  np_hof: JSON.stringify([
    { name: "Priya Patel", tier: "MYTHIC", tierClass: "rarity-mythic", emoji: "✨", date: "2026-05-04" }
  ]),
  np_lucky: JSON.stringify({ name: "Finn Fletcher", date: "2026-05-04" }),
  np_theme: "medieval",
  np_crazy: "1",
  np_lucky_enabled: "1",
  np_retro_active: "0",
  np_retro_unlocked: "1"
};

console.log("name-picker smoke\n");

/* =====================================================================
   Existing data still loads — all twelve keys, unversioned, untouched
   ===================================================================== */
{
  const base = stubStorage({ ...LEGACY_DISK });
  const store = createStore({ storage: base });

  assert(Object.keys(store.get("rosters")).length === 3, "three legacy rosters load");
  assert(store.get("rosters")["Period 5 Honors"].length === 24, "roster contents survive");
  assert(store.get("current").length === 24, "np_current loads as an array");
  assert(Array.isArray(store.get("history")) && store.get("history").length === 2, "np_history stays an array");
  assert(store.get("history")[0].name === "Aiden Alvarez", "history entries keep their fields");
  assert(store.get("prompts").length === 2, "np_prompts stays an array");
  assert(store.get("hof")[0].tier === "MYTHIC", "Hall of Fame entry loads");
  assert(store.get("stats")["Brooklyn Bell"] === 1, "pick counts load as numbers");
  assert(store.get("lucky").name === "Finn Fletcher", "lucky student loads");
  assert(store.get("theme") === "medieval", "np_theme loads from a bare string");
  assert(store.get("crazy") === true, "np_crazy '1' decodes to true");
  assert(store.get("luckyEnabled") === true, "np_lucky_enabled '1' decodes to true");
  assert(store.get("retroActive") === false, "np_retro_active '0' decodes to false");
  assert(store.get("retroUnlocked") === true, "the retro unlock survives — it is an earned thing");
  assert(KEYS.length === 17, "twelve original keys plus np_options, np_absent, np_daily, np_theme_packs and np_skipped");
  assert(KEYS.filter(d => LEGACY_DISK[d.key] !== undefined).length === 12,
         "all twelve original keys are covered by a descriptor");
}

/* =====================================================================
   The on-disk format does not change. This is the promise that makes
   adoption safe: a rollback to the old build still finds its data.
   ===================================================================== */
{
  const base = stubStorage({ ...LEGACY_DISK });
  const store = createStore({ storage: base });

  store.set("theme", "byzantine");
  assert(base.getItem("np_theme") === "byzantine",
         "np_theme is still a bare string on disk, not JSON, not wrapped");

  store.set("crazy", false);
  assert(base.getItem("np_crazy") === "0", "np_crazy is still '0' / '1' on disk");

  store.set("history", [{ name: "Zoe Zaman", time: "10:02" }]);
  const onDisk = base.getItem("np_history");
  assert(onDisk.startsWith("[") && JSON.parse(onDisk).length === 1,
         "np_history is still a JSON array on disk — gvb-save's __v did not turn it into an object");
  assert(!/"__v"/.test(onDisk), "no version stamp leaks into np_history");

  store.set("rosters", { "Period 1": ["Maya Mensah"] });
  assert(!/"__v"/.test(base.getItem("np_rosters")), "no version stamp leaks into np_rosters");

  store.set("current", CLASS_OF_28.slice(0, 3));
  assert(JSON.parse(base.getItem("np_current")).length === 3, "np_current round-trips as an array");

  assert(!base._has("np_bundle"), "the export bundle never becomes a thirteenth stored key");
}

/* =====================================================================
   Corrupt np_rosters — the bug from task one, reintroduced then fixed
   ===================================================================== */
{
  const GARBAGE = '{"Period 3":["Aiden Alvarez"';   // truncated write, quota mid-save

  // The old code, verbatim, against the same bad value.
  let threw = false;
  try { JSON.parse(GARBAGE || "{}"); } catch (e) { threw = true; }
  assert(threw, "the old unguarded read really does throw on a truncated np_rosters");

  const base = stubStorage({ ...LEGACY_DISK, np_rosters: GARBAGE });
  const store = createStore({ storage: base });
  let survived = true, rosters = null;
  try { rosters = store.get("rosters"); } catch (e) { survived = false; }
  assert(survived, "the store does not throw on a truncated np_rosters");
  assert(rosters && Object.keys(rosters).length === 0, "it hands back an empty roster set instead");
  assert(store.get("current").length === 24, "a corrupt np_rosters does not take the other keys with it");

  // Not JSON at all, and a value of the wrong type.
  for (const bad of ["undefined", "", "[]", "42", '"a string"', "null"]) {
    const s = createStore({ storage: stubStorage({ np_rosters: bad }) });
    let ok = true;
    try { s.get("rosters"); } catch (e) { ok = false; }
    assert(ok, `np_rosters = ${JSON.stringify(bad)} is refused, not thrown on`);
  }

  // A roster whose value is not an array — the one that crashed
  // loadRosterByName() with rosters[name].join(). The other rosters survive.
  const mixed = createStore({
    storage: stubStorage({
      np_rosters: JSON.stringify({ "Period 3": 5, "Period 4": ["Rosa Reyes", "Silas Sandoval"] })
    })
  });
  const kept = mixed.get("rosters");
  assert(!("Period 3" in kept), "a roster that is not a list of names is dropped");
  assert(kept["Period 4"].length === 2, "the healthy roster beside it is kept");
  for (const list of Object.values(kept)) {
    assert(Array.isArray(list) && list.every(n => typeof n === "string"),
           "every roster the store returns is a list of strings, so .join() is safe");
  }
}

/* =====================================================================
   Corrupt everything else
   ===================================================================== */
{
  const store = createStore({
    storage: stubStorage({
      np_stats: JSON.stringify({ "Maya Mensah": "not a number", "Rosa Reyes": 4, "": 9, "__v": 1 }),
      np_history: JSON.stringify([null, 7, { name: "Quinn Quintero" }, { time: "09:00" }]),
      np_hof: JSON.stringify([{ name: "Nolan Nakamura" }, { name: "Priya Patel", tier: "epic" }]),
      np_prompts: JSON.stringify(["  ", "Define the vocab word", 42]),
      np_lucky: JSON.stringify({ name: "Tessa Thornton" }),
      np_current: JSON.stringify(["Maya Mensah", "Maya Mensah", "  ", 7, "Rosa Reyes"]),
      np_options: JSON.stringify({ speed: 9000, multi: 99, fair: 0, mode: "slot", nonsense: true })
    })
  });

  const stats = store.get("stats");
  assert(stats["Maya Mensah"] === 0, "a non-numeric pick count becomes 0, not NaN");
  assert(stats["Rosa Reyes"] === 4, "a good count is left alone");
  assert(!("" in stats), "an empty name is dropped from stats");
  assert(!("__v" in stats), "a stray __v never shows up as a student");
  for (const v of Object.values(stats)) assert(Number.isFinite(v), "every stat count is finite");

  const hist = store.get("history");
  assert(hist.length === 1 && hist[0].name === "Quinn Quintero", "unusable history rows are dropped");
  assert(hist[0].time === "", "a missing time becomes an empty string, never undefined");

  // The repair that matters: updateHofTicker() calls e.tier.toLowerCase() on
  // every entry, so an entry with no tier used to throw and kill the ticker.
  const hof = store.get("hof");
  assert(hof.length === 1 && hof[0].tier === "EPIC", "a Hall of Fame entry with no tier is dropped");
  for (const e of hof) {
    assert(typeof e.tier === "string" && e.tier.length > 0, "every HoF entry has a usable tier");
    assert(typeof e.emoji === "string" && e.emoji.length > 0, "every HoF entry has an emoji");
    assert(typeof e.tierClass === "string", "every HoF entry has a tier class");
  }

  assert(store.get("prompts").length === 1, "blank and non-string prompts are dropped");
  assert(store.get("lucky") === null, "a lucky student with no date is refused");
  assert(store.get("current").length === 2, "duplicate and blank names are cleaned out of the roster");

  const opts = store.get("options");
  assert(opts.speed === 500, "an out-of-range speed is clamped, not rejected");
  assert(opts.multi === 10, "an out-of-range multi-pick count is clamped");
  assert(opts.fair === false, "a falsy option coerces to boolean");
  assert(opts.mode === "slot", "a good option value is kept");
  assert(opts.groups === OPTION_DEFAULTS.groups, "a missing option is filled from the defaults");
  assert(!("nonsense" in opts), "an unknown option is not carried through");
}

/* =====================================================================
   np_options as the "field added after shipping" case
   ===================================================================== */
{
  // Exactly what a machine that used the tool before `fair` existed has on disk.
  const store = createStore({
    storage: stubStorage({ np_options: JSON.stringify({ sound: false, coldCall: true }) })
  });
  const opts = store.get("options");
  assert(opts.sound === false && opts.coldCall === true, "the options that were stored are kept");
  assert(opts.fair === true, "an option added since is filled in by repair, not left undefined");
  assert(Object.keys(opts).length === Object.keys(OPTION_DEFAULTS).length,
         "every option is present after a load, whatever was on disk");
}

/* =====================================================================
   Storage blocked outright
   ===================================================================== */
{
  // Chrome with site data blocked: touching the property throws, not just
  // setItem. None of the old forty-six call sites survived this.
  const hostile = {
    getItem() { throw new DOMExceptionish(); },
    setItem() { throw new DOMExceptionish(); },
    removeItem() { throw new DOMExceptionish(); }
  };
  function DOMExceptionish() { return new Error("The operation is insecure."); }

  let built = true, store = null;
  try { store = createStore({ storage: hostile }); } catch (e) { built = false; }
  assert(built, "the store is constructible when storage throws");

  /* A write that does not stick is REPORTED now, never swallowed. On a page it
     is Store's banner; here, with no window and no store.js, gvb-save falls
     back to console.error — which is captured rather than printed, both so the
     suite's output stays readable and so the report itself can be asserted. */
  const reported = [];
  const realError = console.error;
  console.error = (...a) => reported.push(a.map(String).join(" "));

  let ran = true;
  try {
    store.get("rosters");
    store.get("options");
    store.set("theme", "space");
    store.snapshot();
  } catch (e) { ran = false; }
  console.error = realError;

  assert(ran, "reads and writes against throwing storage do not take the page down");
  assert(reported.length === 1, "the blocked write was reported exactly once, not swallowed: " + JSON.stringify(reported));
  assert(/np_theme/.test(reported[0]), "and the report names the key that did not save: " + reported[0]);
  assert(Object.keys(store.get("rosters")).length === 0, "a blocked read reads as empty");

  // gvb-save's own probe path: no localStorage at all in Node.
  const fallback = createStore();
  assert(fallback.memoryOnly === true, "with no localStorage the store reports memoryOnly");
  fallback.set("current", ["Amara Adebayo"]);
  assert(fallback.get("current")[0] === "Amara Adebayo", "the memory fallback still round-trips");
}

/* =====================================================================
   Export / import round trip
   ===================================================================== */
{
  const base = stubStorage({ ...LEGACY_DISK });
  const store = createStore({ storage: base });

  const text = store.serialize(store.snapshot());
  const env = JSON.parse(text);
  assert(env.format === "gvb-save", "the export carries the shared envelope");
  assert(env.game === "name-picker", "the export names the tool");
  assert(env.version === 3, "the export version follows on from the old backup format's 2");
  assert(typeof env.savedAt === "string", "the export is stamped");
  assert(store.exportName("2026-07-28") === "name-picker-roster-backup-2026-07-28.json",
         "the filename says the file holds a roster");

  // Wipe everything, then bring it back from the file.
  store.clearAll();
  assert(Object.keys(store.get("rosters")).length === 0, "clearAll() really clears");
  assert(store.get("theme") === "default", "clearAll() takes the theme back to default");

  const back = store.deserialize(text);
  assert(back !== null, "the exported file deserializes");
  const wrote = store.restore(back, { merge: false });
  assert(wrote.length === KEYS.length, "every key in the bundle comes back");
  for (const d of KEYS.filter(k => LEGACY_DISK[k.key] !== undefined)) {
    assert(wrote.includes(d.key), `${d.key} is among the keys restored`);
  }
  assert(Object.keys(store.get("rosters")).length === 3, "the three rosters are back");
  assert(store.get("rosters")["Period 3"].length === 24, "with their names intact");
  assert(store.get("stats")["Brooklyn Bell"] === 1, "and the pick counts");
  assert(store.get("theme") === "medieval", "and the theme");
  assert(store.get("retroUnlocked") === true, "and the retro unlock");
  assert(store.get("hof")[0].tier === "MYTHIC", "and the Hall of Fame");

  // Rubbish and wrong-game files are refused, not loaded.
  assert(store.deserialize("not json at all") === null, "a non-JSON file is refused");
  assert(store.deserialize("[1,2,3]") === null, "a JSON array is refused");
  const wrongGame = JSON.stringify({ ...env, game: "fourth-quarter" });
  assert(store.deserialize(wrongGame) === null, "another game's save file is refused");
}

/* =====================================================================
   Merge import, and the old hand-rolled backup format
   ===================================================================== */
{
  const base = stubStorage({
    np_rosters: JSON.stringify({ "Period 3": ["Aiden Alvarez"] }),
    np_stats: JSON.stringify({ "Aiden Alvarez": 5 }),
    np_prompts: JSON.stringify(["My own prompt"]),
    np_theme: "ocean"
  });
  const store = createStore({ storage: base });

  const incoming = {
    np_rosters: { "Period 9": ["Zoe Zaman", "Yusuf Yilmaz"] },
    np_stats: { "Aiden Alvarez": 3, "Zoe Zaman": 2 },
    np_prompts: ["Imported prompt"],
    np_theme: "halloween"
  };
  store.restore(incoming, { merge: true });
  assert(Object.keys(store.get("rosters")).length === 2, "a merge adds rosters rather than replacing");
  assert(store.get("stats")["Aiden Alvarez"] === 8, "a merge sums pick counts");
  assert(store.get("stats")["Zoe Zaman"] === 2, "a merge brings new students' counts across");
  assert(store.get("prompts")[0] === "My own prompt", "a merge does not overwrite the teacher's own prompts");
  assert(store.get("theme") === "ocean", "a merge does not reach in and change settings");

  // An empty prompt list is the one settings case a merge will fill.
  const fresh = createStore({ storage: stubStorage({}) });
  fresh.restore({ np_prompts: ["Imported prompt"] }, { merge: true });
  assert(fresh.get("prompts")[0] === "Imported prompt", "a merge does fill an empty prompt list");
}

{
  // A version-2 backup file written by the build that shipped. These carry
  // `version: 2` but no `format`, so gvb-save reads them as version 0 and hands
  // the whole object to migrate.
  const legacyFile = JSON.stringify({
    version: 2,
    exported: "2026-03-11T14:02:11.000Z",
    rosters: { "Period 3": ["Camila Castro", "Declan Doyle"] },
    currentRoster: ["Camila Castro", "Declan Doyle"],
    stats: { "Camila Castro": 7 },
    history: [{ name: "Declan Doyle", time: "11:40" }],
    prompts: ["Summarize the last section"],
    hallOfFame: [{ name: "Camila Castro", tier: "RARE", emoji: "🔵", date: "2026-03-11" }],
    theme: "forest"
  });

  const store = createStore({ storage: stubStorage({}) });
  const state = store.deserialize(legacyFile);
  assert(state !== null, "a version-2 backup file still imports");
  assert(state.np_rosters["Period 3"].length === 2, "its rosters land on np_rosters");
  assert(state.np_current.length === 2, "currentRoster lands on np_current");
  assert(state.np_stats["Camila Castro"] === 7, "its stats land on np_stats");
  assert(state.np_hof[0].tier === "RARE", "its Hall of Fame lands on np_hof");
  assert(state.np_theme === "forest", "its theme lands on np_theme");

  store.restore(state, { merge: false });
  assert(store.get("rosters")["Period 3"][1] === "Declan Doyle", "and the whole thing writes through");

  // The lift is idempotent and leaves a modern bundle alone.
  const modern = { np_rosters: { "Period 1": ["Rosa Reyes"] } };
  assert(liftLegacyBackup(modern).np_rosters === modern.np_rosters, "a modern bundle passes through untouched");
  assert(Object.keys(fixBundle({ nonsense: 1 })).length === 0, "unknown keys never enter the store");
}

/* =====================================================================
   Groups: clearing student data must not clear the earned retro theme
   ===================================================================== */
{
  const base = stubStorage({ ...LEGACY_DISK });
  const store = createStore({ storage: base });

  const before = store.census();
  assert(before.rosters === 3, "census counts rosters");
  assert(before.names === 28, "census counts distinct student names across every roster");
  assert(before.tracked === 24, "census counts students with pick counts");

  const cleared = store.clearStudentData();
  assert(cleared.length === 9, "nine keys hold student names: rosters, current, lucky, absent, skipped, stats, history, daily, hof");
  assert(cleared.includes("lucky"), "np_lucky counts as student data — it stores a name");

  const after = store.census();
  assert(after.names === 0 && after.tracked === 0 && after.history === 0 && after.hof === 0,
         "no student names are left anywhere after clearStudentData()");
  assert(store.get("lucky") === null, "the lucky student is gone");
  assert(store.get("theme") === "medieval", "the theme survives a student-data wipe");
  assert(store.get("retroUnlocked") === true, "so does the retro unlock — it is not student data");
  assert(store.get("prompts").length === 2, "so do the teacher's own task prompts");

  // And every key that holds a name is actually gone from the browser.
  for (const d of KEYS.filter(k => k.group !== "prefs")) {
    assert(base.getItem(d.key) === null, `${d.key} is removed from storage, not just emptied`);
  }
  const leftover = JSON.stringify(base._dump());
  for (const n of CLASS_OF_28) {
    assert(!leftover.includes(n), `no trace of ${n.split(" ")[0]} is left in storage`);
  }
}

/* =====================================================================
   Fair picking — the tool's actual job
   ===================================================================== */
{
  const rng = seeded(7);
  let state = freshRotation();
  const counts = Object.fromEntries(CLASS_OF_28.map(n => [n, 0]));
  let backToBack = 0, prev = null;

  // Ten full rounds of twenty-eight.
  for (let round = 0; round < 10; round++) {
    const thisRound = [];
    for (let i = 0; i < CLASS_OF_28.length; i++) {
      const step = fairPick(state, CLASS_OF_28, rng);
      state = step.state;
      counts[step.name]++;
      thisRound.push(step.name);
      if (step.name === prev) backToBack++;
      prev = step.name;
    }
    assert(new Set(thisRound).size === 28,
           `round ${round + 1}: every student called exactly once before anyone twice`);
  }
  const values = Object.values(counts);
  assert(Math.min(...values) === 10 && Math.max(...values) === 10,
         "after ten rounds of 28 every student has been called exactly 10 times");
  assert(backToBack === 0, "fair rotation never calls the same student twice in a row");

  // 280 uniform draws for contrast, same rng family.
  const urng = seeded(7);
  const ucounts = Object.fromEntries(CLASS_OF_28.map(n => [n, 0]));
  let ustate = freshRotation();
  for (let i = 0; i < 280; i++) {
    const step = uniformPick(ustate, CLASS_OF_28, urng);
    ustate = step.state;
    ucounts[step.name]++;
  }
  const uvals = Object.values(ucounts);
  assert(Math.max(...uvals) - Math.min(...uvals) >= 6,
         "uniform draws are visibly lumpy over the same number of picks — this is what fair mode fixes");
  console.log(`  fair rotation over 280 picks:  min ${Math.min(...values)}, max ${Math.max(...values)}, spread ${Math.max(...values) - Math.min(...values)}`);
  console.log(`  uniform draws over 280 picks:  min ${Math.min(...uvals)}, max ${Math.max(...uvals)}, spread ${Math.max(...uvals) - Math.min(...uvals)}`);
}

{
  // Uniformity within a round: over many rounds, position 1 should be roughly
  // evenly spread across the roster rather than favouring anybody.
  const rng = seeded(99);
  const first = Object.fromEntries(CLASS_OF_28.map(n => [n, 0]));
  const ROUNDS = 28000;
  for (let r = 0; r < ROUNDS; r++) {
    const step = fairPick(freshRotation(), CLASS_OF_28, rng);
    first[step.name]++;
  }
  const expected = ROUNDS / 28;
  const worst = Math.max(...Object.values(first).map(c => Math.abs(c - expected)));
  assert(worst < expected * 0.15,
         `the first pick of a round is uniform across 28 names (worst deviation ${worst} of ${expected})`);
  console.log(`  first-pick uniformity over ${ROUNDS} rounds: expected ${expected}, worst deviation ${worst}`);
}

{
  // A roster that changes mid-round: absences and a period change.
  const rng = seeded(4242);
  let state = freshRotation();
  const roster = CLASS_OF_28.slice(0, 6);
  const called = [];
  for (let i = 0; i < 3; i++) {
    const step = fairPick(state, roster, rng);
    state = step.state;
    called.push(step.name);
  }
  // Two of the six go absent, one of them already called.
  const present = roster.filter(n => n !== roster[0] && n !== roster[5]);
  const rest = [];
  for (let i = 0; i < present.length; i++) {
    const step = fairPick(state, present, rng);
    state = step.state;
    rest.push(step.name);
  }
  assert(rest.every(n => present.includes(n)), "an absent student is never called");
  const dueStill = present.filter(n => !called.includes(n));
  assert(dueStill.every(n => rest.includes(n)),
         "students who had not had a turn still get one after somebody goes absent");

  // Switching period entirely: nobody from the old roster comes through.
  const other = ["Ximena Xiong", "Yusuf Yilmaz", "Zoe Zaman"];
  const afterSwitch = [];
  for (let i = 0; i < 6; i++) {
    const step = fairPick(state, other, rng);
    state = step.state;
    afterSwitch.push(step.name);
  }
  assert(afterSwitch.every(n => other.includes(n)), "loading a different period does not call the old one");
  assert(new Set(afterSwitch.slice(0, 3)).size === 3, "the new roster gets its own clean round");
}

{
  // Degenerate rosters.
  assert(fairPick(freshRotation(), [], seeded(1)).name === null, "an empty roster picks nobody");
  assert(fairPick(freshRotation(), ["Solo Student"], seeded(1)).name === "Solo Student",
         "a roster of one picks that one");
  let s = freshRotation();
  for (let i = 0; i < 5; i++) { const step = fairPick(s, ["Solo Student"], seeded(1)); s = step.state; }
  assert(s.last === "Solo Student", "a roster of one keeps working, repeats and all");
  assert(fairPick(freshRotation(), [null, 7, "", "Real Name"], seeded(1)).name === "Real Name",
         "junk in the roster is skipped");
}

/* =====================================================================
   Multi-pick spends turns from the same rotation
   ===================================================================== */
{
  const rng = seeded(11);
  let state = freshRotation();
  const seen = new Set();
  for (let i = 0; i < 7; i++) {
    const step = pickMany(state, CLASS_OF_28, 4, { fair: true, rng });
    state = step.state;
    assert(step.names.length === 4, "multi-pick returns the number asked for");
    assert(new Set(step.names).size === 4, "and no duplicates inside one draw");
    step.names.forEach(n => seen.add(n));
  }
  assert(seen.size === 28, "seven picks of four cover the whole class of 28 exactly once");

  const small = pickMany(freshRotation(), ["A Student", "B Student"], 5, { rng: seeded(3) });
  assert(small.names.length === 2, "multi-pick cannot return more names than the roster holds");
  assert(pickMany(freshRotation(), [], 3, { rng: seeded(3) }).names.length === 0,
         "multi-pick on an empty roster returns nothing");
}

/* =====================================================================
   Shuffle and groups
   ===================================================================== */
{
  // The old comparator shuffle is not a shuffle. Both are measured rather than
  // asserted from theory.
  const TRIALS = 20000;
  const list = ["a", "b", "c", "d", "e", "f"];

  const badFirst = Object.fromEntries(list.map(n => [n, 0]));
  const brng = seeded(5);
  for (let i = 0; i < TRIALS; i++) badFirst[list.slice().sort(() => brng() - 0.5)[0]]++;

  const goodFirst = Object.fromEntries(list.map(n => [n, 0]));
  const grng = seeded(5);
  for (let i = 0; i < TRIALS; i++) goodFirst[shuffle(list, grng)[0]]++;

  const expected = TRIALS / list.length;
  const badWorst = Math.max(...Object.values(badFirst).map(c => Math.abs(c - expected)));
  const goodWorst = Math.max(...Object.values(goodFirst).map(c => Math.abs(c - expected)));
  assert(badWorst > expected * 0.2, `sort(()=>Math.random()-0.5) is measurably biased (worst deviation ${badWorst} of ${expected})`);
  assert(goodWorst < expected * 0.08, `Fisher-Yates is not (worst deviation ${goodWorst} of ${expected})`);
  console.log(`  shuffle bias, position 1 of 6 over ${TRIALS} shuffles: comparator worst ${badWorst}, Fisher-Yates worst ${goodWorst} (expected ${expected})`);

  assert(shuffle(list, seeded(2)).length === 6, "shuffle keeps every element");
  assert(shuffle(list, seeded(2)).slice().sort().join() === list.slice().sort().join(),
         "shuffle is a permutation, not a filter");
  const orig = ["x", "y", "z"];
  shuffle(orig, seeded(2));
  assert(orig.join() === "x,y,z", "shuffle does not mutate its input");
}

// makeGroups() moved to _shared/grouping.js in Path 13 P2 (v336); its six
// assertions are in Tools/grouping/test/parity.test.mjs, against the page's call.

/* =====================================================================
   leastPicked — reading the stats back, which nothing used to do
   ===================================================================== */
{
  const due = leastPicked(["Aiden Alvarez", "Rosa Reyes", "Zoe Zaman"],
                          { "Aiden Alvarez": 4, "Rosa Reyes": 1, "Zoe Zaman": 1 });
  assert(due.length === 2 && due.includes("Rosa Reyes") && due.includes("Zoe Zaman"),
         "leastPicked finds everyone tied at the bottom");
  assert(leastPicked(["Never Called"], {})[0] === "Never Called", "a student with no count at all is due");
  assert(leastPicked([], {}).length === 0, "no roster, nobody due");
}

/* =====================================================================
   The two additive fields on np_history, and np_absent.

   `prompt` is the regression that matters: the page has always written it and
   the repair silently dropped it, so a question attached to a pick never
   survived a reload. `date` is new, and every entry written before it existed
   has none — the equity view has to treat that as unknown, not as today.
   ===================================================================== */
{
  const store = createStore({ storage: stubStorage() });
  store.set("history", [
    { name: "Aiden Alvarez", time: "09:15 AM" },                                        // pre-date entry
    { name: "Rosa Reyes", time: "09:17 AM", date: "2026-08-10", prompt: "Read aloud" },
    { name: "Zoe Zaman", time: "09:19 AM", date: "not-a-date", prompt: "  " }
  ]);
  const back = store.get("history");
  assert(back.length === 3, "every history entry survives the round trip");
  assert(back[0].date === undefined, "an entry written before dates existed keeps no date");
  assert(back[1].date === "2026-08-10", "a valid date is kept");
  assert(back[1].prompt === "Read aloud", "the prompt attached to a pick survives a reload");
  assert(back[2].date === undefined, "a malformed date is dropped rather than trusted");
  assert(back[2].prompt === undefined, "a blank prompt is not stored");

  const longPrompt = "x".repeat(500);
  store.set("history", [{ name: "Aiden Alvarez", time: "09:15 AM", prompt: longPrompt }]);
  assert(store.get("history")[0].prompt.length === 500, "a 500-character prompt is kept whole (the cap is 1,000 since AI-477)");
  store.set("history", [{ name: "Aiden Alvarez", time: "09:15 AM", prompt: "x".repeat(5000) }]);
  assert(store.get("history")[0].prompt.length <= 1000, "an outsized prompt is capped, not dropped");
}

{
  const store = createStore({ storage: stubStorage() });
  assert(store.get("absent").names.length === 0 && store.get("absent").date === "",
         "np_absent starts empty");
  store.set("absent", { date: "2026-08-10", names: ["Rosa Reyes", "Rosa Reyes", "  ", "Zoe Zaman"] });
  const a = store.get("absent");
  assert(a.date === "2026-08-10", "the absence date is kept");
  assert(a.names.length === 2, "absent names are de-duplicated and blanks dropped");

  store.set("absent", { date: "yesterday", names: ["Rosa Reyes"] });
  assert(store.get("absent").date === "", "a malformed date reads as no date, so the list is treated as stale");

  const withNames = createStore({ storage: stubStorage() });
  withNames.set("absent", { date: "2026-08-10", names: ["Rosa Reyes"] });
  assert(withNames.clearStudentData().includes("absent"), "erasing student data erases the absent list");
}

/* np_skipped (G24): the same date-stamped shape as np_absent, its own key, and student data. */
{
  const base = stubStorage();
  const store = createStore({ storage: base });
  const s0 = store.get("skipped");
  assert(s0.names.length === 0 && s0.date === "", "np_skipped starts empty");
  store.set("skipped", { date: "2026-12-03", names: ["Rosa Reyes", "Rosa Reyes", " ", "Zoe Zaman"] });
  const s = store.get("skipped");
  assert(s.date === "2026-12-03" && s.names.length === 2, "skipped names keep their date, de-duplicated, blanks dropped");
  assert(JSON.parse(base.getItem("np_skipped")).date === "2026-12-03", "the skip list is stored under np_skipped");
  assert(base.getItem("np_absent") === null, "skipping writes nothing to np_absent");
  store.set("skipped", { date: "today", names: ["Rosa Reyes"] });
  assert(store.get("skipped").date === "", "a malformed skip date reads as no date, so the list is stale");
  const d = KEYS.find(k => k.key === "np_skipped");
  assert(d && d.group === "roster", "np_skipped is in the roster group");
  const withSkips = createStore({ storage: stubStorage() });
  withSkips.set("skipped", { date: "2026-12-03", names: ["Rosa Reyes"] });
  assert(withSkips.clearStudentData().includes("skipped"), "erasing student data erases the skip list");
}

/* =====================================================================
   The equity report — the numbers a teacher would be asked to defend.

   Dates are passed in rather than read off the clock, so the "not called in
   three weeks" boundary is checked here instead of three weeks from now.
   ===================================================================== */
{
  const TODAY = "2026-08-10";
  const roster = ["Aiden Alvarez", "Brooklyn Bell", "Rosa Reyes", "Zoe Zaman"];
  const history = [
    { name: "Aiden Alvarez", time: "09:00 AM", date: "2026-08-10" },
    { name: "Aiden Alvarez", time: "09:05 AM", date: "2026-08-10", prompt: "Read aloud" },
    { name: "Aiden Alvarez", time: "09:10 AM", date: "2026-08-09" },
    { name: "Brooklyn Bell", time: "09:15 AM", date: "2026-08-02" },   // 8 days ago
    { name: "Rosa Reyes",    time: "09:20 AM", date: "2026-07-01" },   // 40 days ago
    { name: "Ghost Student", time: "09:25 AM", date: "2026-08-10" },   // no longer on the roster
    { name: "Zoe Zaman",     time: "09:30 AM" }                        // pre-dates the date field
  ];
  const stats = { "Aiden Alvarez": 12, "Brooklyn Bell": 3, "Rosa Reyes": 1, "Zoe Zaman": 5 };

  const week = report(roster, history, stats, { days: 7, today: TODAY });
  assert(week.roster === 4, "the report covers everyone on the roster, not everyone in the log");
  assert(week.windowTotal === 4, "picks inside the window are counted, including students since removed");
  assert(week.undated === 1, "entries with no date are counted separately, not assumed to be today");

  const byName = Object.fromEntries(week.rows.map(r => [r.name, r]));
  assert(byName["Aiden Alvarez"].count === 3, "three picks this week");
  assert(byName["Aiden Alvarez"].daysSince === 0, "called today reads as 0 days since");
  assert(byName["Aiden Alvarez"].withPrompt === 1, "prompts asked are counted");
  assert(byName["Aiden Alvarez"].lifetime === 12, "lifetime comes from np_stats, not the capped history");
  assert(byName["Brooklyn Bell"].count === 0, "a pick 8 days ago is outside a 7-day window ending today");
  assert(byName["Brooklyn Bell"].daysSince === 8, "…but still sets days-since-last-called");
  assert(byName["Rosa Reyes"].daysSince === 40, "a pick 40 days ago is 40 days since");
  assert(byName["Zoe Zaman"].daysSince === null, "an undated pick leaves the student as never-called-on-record");

  assert(week.rows[0].name === "Zoe Zaman", "never-called sorts to the top");
  assert(week.rows[1].name === "Rosa Reyes", "then the longest-overdue student");
  assert(week.rows[week.rows.length - 1].name === "Aiden Alvarez", "the most-called student sorts last");

  const twoWeeks = report(roster, history, stats, { days: 14, today: TODAY });
  assert(twoWeeks.windowTotal === 5, "widening the window picks up Brooklyn's pick 8 days ago");
  assert(Math.abs(twoWeeks.evenShare - 1.25) < 1e-9, "even share is picks ÷ roster size");
  assert(twoWeeks.rows.find(r => r.name === "Aiden Alvarez").versusEven > 0,
         "an over-called student is above an even share");

  const all = report(roster, history, stats, { days: 0, today: TODAY });
  assert(all.from === null && all.windowTotal === 6, "days:0 means every dated pick on record");

  assert(overdue(week.rows, 21).length === 2, "never-called plus 40-days-ago are both overdue at 21 days");
  assert(overdue(week.rows, 5).map(r => r.name).includes("Brooklyn Bell"), "8 days is overdue at a 5-day threshold");

  assert(report([], history, stats, { today: TODAY }).rows.length === 0, "no roster, no rows");
  assert(summaryLine(report([], [], {}, { today: TODAY })) === "No roster loaded.",
         "the summary line says so plainly when there is nothing to report");
  assert(/never called/.test(summaryLine(week)), "the summary line names the never-called count");

  assert(daysBetween("2026-08-01", "2026-08-10") === 9, "daysBetween counts whole days forward");
  assert(daysBetween("nonsense", "2026-08-10") === null, "an unparsable date gives null, not NaN");
  assert(shiftDay("2026-03-01", -1) === "2026-02-28", "shiftDay crosses a month boundary");
  assert(dayKey(new Date(2026, 0, 5)) === "2026-01-05", "dayKey pads to YYYY-MM-DD");
}

/* =====================================================================
   Reading Class Roster Hub's sidecar — the other side of the decision to
   leave np_rosters alone. Every path here has to survive the sidecar being
   absent, truncated, or shaped like something else entirely, because most
   teachers will never have opened that tool.
   ===================================================================== */
{
  const SIDECAR = JSON.stringify({
    version: 1,
    rosters: {
      "Period 3": {
        meta: { period: "3" },
        students: [
          { id: "s1", name: "Aiden Alvarez", preferred: "AJ", say: "AY-den" },
          { id: "s2", name: "Yusuf Yilmaz", preferred: "", say: "yoo-SOOF" },
          { id: "s3", name: "Rosa Reyes", preferred: "", say: "" },
          { id: "s4", name: "Sam Sandoval", preferred: "Sammy", say: "" }
        ]
      },
      "Period 5": {
        meta: {},
        students: [{ id: "s9", name: "Sam Sandoval", preferred: "Sandy", say: "" }]
      }
    }
  });
  const store = stubStorage({ [DETAILS_KEY]: SIDECAR });
  const parsed = loadDetails(store);

  assert(parsed.order.length === 2, "both rosters with details are indexed");
  assert(lookupDetail(parsed, "Aiden Alvarez", "Period 3").preferred === "AJ", "preferred name found");
  assert(lookupDetail(parsed, "  aiden   alvarez ", "Period 3").say === "AY-den",
         "matching ignores case and stray whitespace");
  assert(lookupDetail(parsed, "Rosa Reyes", "Period 3") === null,
         "a student with neither field is not carried at all");
  assert(lookupDetail(parsed, "Nobody Here", "Period 3") === null, "an unknown name gives null");
  assert(lookupDetail(parsed, "Sam Sandoval", "Period 5").preferred === "Sandy",
         "the current roster wins when two classes disagree");
  assert(lookupDetail(parsed, "Sam Sandoval", "Not A Roster").preferred === "Sammy",
         "with no roster match it falls back to whichever roster knows the name");

  const shown = displayName("Aiden Alvarez", lookupDetail(parsed, "Aiden Alvarez", "Period 3"));
  assert(shown.big === "AJ" && shown.sub === "Aiden Alvarez" && shown.say === "AY-den",
         "the preferred name becomes the big name and the roster name the subtitle");
  const plain = displayName("Rosa Reyes", null);
  assert(plain.big === "Rosa Reyes" && plain.sub === "" && plain.say === "",
         "with no detail on file, nothing changes about how the name is shown");
  const sameName = displayName("Rosa Reyes", { preferred: "rosa reyes", say: "" });
  assert(sameName.sub === "", "a preferred name equal to the roster name does not print twice");

  assert(loadDetails(stubStorage()).order.length === 0, "no sidecar at all reads as no details");
  assert(loadDetails(stubStorage({ [DETAILS_KEY]: '{"version":1,"rosters":' })).order.length === 0,
         "a truncated sidecar reads as no details rather than throwing");
  assert(parseDetails('{"version":1,"rosters":{"P1":{"students":"nope"}}}').order.length === 0,
         "a roster whose students are not an array is skipped");
  assert(loadDetails({ getItem() { throw new Error("blocked"); } }).order.length === 0,
         "storage that throws on read is survivable");
}

/* ── weighted fairness ─────────────────────────────────────────────────────
   Fair rotation is fairness *within a round*. This is fairness across a term:
   a student who joined in October, or was absent for the two rounds everybody
   else was called in, otherwise stays behind for good. The assertions below
   run real draws rather than trusting the formula, because the property that
   matters ("the student furthest behind comes up first, and nobody is ever
   locked out") is a distribution claim.                                       */
{
  const rows = fairnessWeights(["A", "B", "C"], { A: 0, B: 3, C: 6 });
  assert(rows.A === 7 && rows.B === 4 && rows.C === 1,
         `weight is (max - count + 1): got ${JSON.stringify(rows)}`);
  assert(Math.min(...Object.values(rows)) > 0,
         "the most-called student still has a positive weight — a lean, not a lockout");
  assert(fairnessWeights(["A", "B"], {}).A === 1 && fairnessWeights(["A", "B"], {}).B === 1,
         "with no counts on file every student weighs the same");
  assert(Object.keys(fairnessWeights([], { A: 3 })).length === 0, "an empty roster weighs nothing");
  assert(fairnessWeights(["A"], { A: "banana" }).A === 1,
         "a junk count reads as zero rather than poisoning every weight");
  const strong = fairnessWeights(["A", "C"], { A: 0, C: 6 }, { strength: 2 });
  assert(strong.A === 49 && strong.C === 1, "strength squares the gap for a harder lean");

  // weightedChoice: the odds actually follow the weights.
  const rng = seeded(7);
  const hits = { A: 0, B: 0 };
  for (let i = 0; i < 20000; i++) hits[weightedChoice(["A", "B"], { A: 9, B: 1 }, rng)]++;
  assert(near(hits.A / 20000, 0.9, 0.02), `a 9:1 weight draws about 9:1 (got ${hits.A}/20000)`);
  assert(hits.B > 0, "and the light side is still drawn — never excluded");

  assert(weightedChoice([], { A: 1 }, seeded(1)) === null, "nothing to choose from picks nobody");
  const noWeights = { A: 0, B: 0 };
  const rng2 = seeded(11);
  for (let i = 0; i < 10000; i++) noWeights[weightedChoice(["A", "B"], null, rng2)]++;
  assert(near(noWeights.A / 10000, 0.5, 0.03), "with no weights it is a plain uniform draw");
  const junk = { A: 0, B: 0 };
  const rng3 = seeded(13);
  for (let i = 0; i < 10000; i++) junk[weightedChoice(["A", "B"], { A: 0, B: -4 }, rng3)]++;
  assert(near(junk.A / 10000, 0.5, 0.03),
         "zero and negative weights both read as 1 — a weighting bug cannot silence a student");

  /* The behaviour a teacher would actually notice. One student in a class of
     six has never been called; everybody else has been called six times. How
     often does the next draw land on the student who is behind?
       - no lean: 1 in 6, 16.7%
       - lean:    weight 7 against five weights of 1, 7 in 12, 58%
     Measured over 20,000 rounds rather than asserted on one lucky draw. */
  const roster6 = CLASS_OF_28.slice(0, 6);
  const behindStats = {};
  roster6.forEach((n, i) => { behindStats[n] = i === 0 ? 0 : 6; });
  const firstCallRate = (weights) => {
    const rng = seeded(21);
    let hits = 0;
    for (let i = 0; i < 20000; i++) {
      if (pickOne(freshRotation(), roster6, { fair: false, rng, weights }).name === roster6[0]) hits++;
    }
    return hits / 20000;
  };
  const plainRate = firstCallRate(null);
  const leanRate = firstCallRate(fairnessWeights(roster6, behindStats));
  assert(near(plainRate, 1 / 6, 0.02), `without the lean the student behind is 1-in-6 (got ${plainRate.toFixed(3)})`);
  assert(near(leanRate, 7 / 12, 0.02), `with it, better than half the time (got ${leanRate.toFixed(3)})`);
  console.log(`  next call lands on the student six behind: ${(plainRate * 100).toFixed(1)}% plain, ${(leanRate * 100).toFixed(1)}% leaning`);

  /* Rotation and weighting compose. A weighted round must still call everybody
     exactly once — the lean decides the order inside the round, not who is in
     it — and the least-called student must sit earlier in that order on
     average than the most-called one. */
  {
    const rng = seeded(31);
    const roster8 = CLASS_OF_28.slice(0, 8);
    const stats = {};
    roster8.forEach((n, i) => { stats[n] = i * 2; });    // 0, 2, 4 ... 14
    const weights = fairnessWeights(roster8, stats);
    let posLeast = 0, posMost = 0;
    const ROUNDS = 4000;
    for (let r = 0; r < ROUNDS; r++) {
      let state = freshRotation();
      const called = [];
      for (let i = 0; i < 8; i++) {
        const step = pickOne(state, roster8, { fair: true, rng, weights });
        state = step.state;
        called.push(step.name);
      }
      if (r === 0) {
        assert(new Set(called).size === 8,
               "with rotation on, a weighted round still calls all eight exactly once");
      }
      posLeast += called.indexOf(roster8[0]);
      posMost += called.indexOf(roster8[7]);
    }
    const avgLeast = posLeast / ROUNDS, avgMost = posMost / ROUNDS;
    assert(avgLeast < avgMost - 1.5,
           `the least-called student sits earlier in the round than the most-called (${avgLeast.toFixed(2)} vs ${avgMost.toFixed(2)})`);
    console.log(`  average position in a weighted round: least-called ${avgLeast.toFixed(2)}, most-called ${avgMost.toFixed(2)} of 8`);
  }
}

/* ── seat-position equity: joining np_history call counts onto
   seating-chart-v1 by row and region ─────────────────────────────────────
   seating-chart-v1 is owned by 005-Seating Chart Generator and read-only
   here — this file must never assume a shape stricter than "an object with
   a sections array", because a teacher who has never opened that tool, or
   whose chart is mid-edit, still gets a working Equity tab. */
{
  // parseSeatingState / loadSeatingState never throw, whatever they're handed.
  assert(parseSeatingState(null) === null, "no stored value reads as no chart");
  assert(parseSeatingState("{not json") === null, "unparsable JSON reads as no chart, not a throw");
  assert(parseSeatingState("{}") === null, "an object with no sections array reads as no chart");
  assert(parseSeatingState(JSON.stringify({ sections: [] })) === null, "an empty sections array reads as no chart");
  const validRaw = JSON.stringify({ active: "sec1", sections: [{ id: "sec1", name: "Period 3", students: [], desks: [], assign: {} }] });
  assert(parseSeatingState(validRaw).sections.length === 1, "a real chart parses");

  assert(loadSeatingState(stubStorage()) === null, "no key at all reads as no chart");
  assert(loadSeatingState(stubStorage({ [SEATING_KEY]: validRaw })).sections[0].name === "Period 3",
         "the real key name is seating-chart-v1");
  assert(loadSeatingState({ getItem() { throw new Error("blocked"); } }) === null,
         "storage that throws on read is survivable, same as np-store's own guard");

  // looseKey: case, punctuation and whitespace all fall away.
  assert(looseKey("  Aiden   Alvarez ") === "aiden alvarez", "extra whitespace collapses");
  assert(looseKey("O'Brien-Sam") === "o brien sam", "punctuation becomes a space, not nothing");
  assert(looseKey("") === "" && looseKey(null) === "" && looseKey(undefined) === "", "empty/missing reads as empty");

  // pickSection: exact loose match, then substring, then active, then first.
  const twoSections = {
    active: "secB",
    sections: [
      { id: "secA", name: "Period 3", desks: [], assign: {}, students: [] },
      { id: "secB", name: "Period 5 - Honors Bio", desks: [], assign: {}, students: [] }
    ]
  };
  assert(pickSection(twoSections, "period 3").id === "secA", "an exact loose-name match wins");
  assert(pickSection(twoSections, "Period 5").id === "secB", "a substring match finds the fuller section name");
  assert(pickSection(twoSections, "Nothing Like Either").id === "secB", "no name match falls back to the active section");
  assert(pickSection(twoSections, "").id === "secB", "no roster name at all also falls back to active");
  assert(pickSection({ active: "nope", sections: twoSections.sections }, "").id === "secA",
         "an active id that no longer exists falls back to the first section");
  assert(pickSection(null, "anything") === null, "no chart at all gives no section");
  assert(pickSection({ sections: [] }, "x") === null, "a chart with no sections gives no section");

  /* A 3x3 room: three rows of three desks, front to back. Column position
     puts each seat in a distinct left/center/right band, and row puts each
     in a distinct front/middle/back band, so this fixture exercises every
     one of the nine region labels at once. */
  const NAMES9 = CLASS_OF_28.slice(0, 9);
  const desks = [];
  const assign = {};
  const ys = [110, 204, 298];     // front, middle, back (row tolerance is 70*0.6 = 42, gap here is 94)
  const xs = [40, 168, 296];      // left, center, right
  let n = 0;
  const students = NAMES9.map((name, i) => ({ id: `s${i + 1}`, name }));
  for (const y of ys) {
    for (const x of xs) {
      const deskId = `d${desks.length + 1}`;
      desks.push({ id: deskId, x, y, rot: 0, locked: false });
      assign[deskId] = students[n].id;
      n++;
    }
  }
  const section = { id: "sec1", name: "Period 3", students, desks, assign };

  const positions = derivePositions(section);
  assert(positions.length === 9, "every assigned desk contributes one seated student");
  const byName = Object.fromEntries(positions.map(p => [p.name, p]));
  assert(byName["Aiden Alvarez"].row === 1 && byName["Grace Gallagher"].row === 3,
         "row is 1-based, front to back");
  assert(byName["Aiden Alvarez"].region === "front-left", "top-left desk resolves to front-left");
  assert(byName["Brooklyn Bell"].region === "front-center", "middle column, front row");
  assert(byName["Camila Castro"].region === "front-right", "rightmost column, front row");
  assert(byName["Elena Espinoza"].region === "middle-center", "the room's dead center");
  assert(byName["Isabel Ibarra"].region === "back-right", "bottom-right desk resolves to back-right");

  assert(derivePositions({ desks: [], students: [], assign: {} }).length === 0, "no desks, nobody seated");
  assert(derivePositions({ desks: [{ id: "d1", x: 0, y: 0 }], students: [], assign: {} }).length === 0,
         "an empty desk contributes nobody");
  assert(derivePositions({ desks: [{ id: "d1", x: 0, y: 0 }], students: [{ id: "s1", name: "Ghost" }], assign: { d1: "gone" } }).length === 0,
         "a desk assigned to a student id that no longer exists is skipped, not guessed at");

  // joinCallRates: loose-matched by name; one student (Isabel) has no row in
  // the equity report at all, and one (Grace) matches despite different
  // case and spacing — the same looseness the seat-position feature exists
  // to tolerate, because a chart's roster and the picker's roster are typed
  // independently.
  const equityRows = [
    ...["Aiden Alvarez", "Brooklyn Bell", "Camila Castro"].map(name => ({ name, count: 10, lifetime: 40, daysSince: 0 })),
    ...["Declan Doyle", "Elena Espinoza", "Finn Fletcher"].map(name => ({ name, count: 5, lifetime: 20, daysSince: 3 })),
    { name: "  grace   GALLAGHER  ", count: 1, lifetime: 2, daysSince: 12 },   // Grace Gallagher, loosely
    { name: "Hassan Haddad", count: 1, lifetime: 2, daysSince: 12 }
    // Isabel Ibarra: deliberately absent — never called, or simply not on this roster
  ];
  const { matched, unmatched } = joinCallRates(positions, equityRows);
  assert(matched.length === 8, "eight of nine seated students found a loosely-matching pick count");
  assert(unmatched.length === 1 && unmatched[0] === "Isabel Ibarra", "the one that didn't match is reported by name, not silently dropped");
  const graceJoined = matched.find(m => m.name === "Grace Gallagher");
  assert(graceJoined && graceJoined.count === 1 && graceJoined.matchedName === "  grace   GALLAGHER  ",
         "case- and whitespace-different names still join");

  // byRow / byRegion: seats, totals and the per-seat average, in the right order.
  const rows = byRow(matched);
  assert(rows.map(r => r.key).join(",") === "1,2,3", "rows sort front-to-back, not by insertion order");
  assert(rows[0].seats === 3 && rows[0].totalCount === 30 && rows[0].avgCount === 10, "front row: three seats, 30 picks, 10 per seat");
  assert(rows[1].avgCount === 5, "middle row averages 5 picks per seat");
  assert(rows[2].seats === 2 && rows[2].totalCount === 2 && rows[2].avgCount === 1,
         "back row only counts its two MATCHED seats — Isabel's empty slot doesn't drag the average down");

  const regions = byRegion(matched);
  assert(regions.map(r => r.key).join(",") === "front-left,front-center,front-right,middle-left,middle-center,middle-right,back-left,back-center",
         "regions sort front-to-back, left-to-right, and only include occupied+matched bands (back-right is Isabel's, and she didn't match)");
  assert(regions.find(r => r.key === "back-left").avgCount === 1, "Grace's region shows her joined count");

  // seatEquityReport / seatSummaryLine: the whole join in one call, and the
  // plain-text line that goes on a printed page.
  const state = { active: "sec1", sections: [section] };
  const full = seatEquityReport(state, "Period 3", equityRows);
  assert(full.sectionName === "Period 3" && full.seated === 9 && full.matched === 8, "the report names its section and both counts");
  assert(full.byRow.length === 3 && full.byRegion.length === 8, "row and region breakdowns both come back on the same report");
  const line = seatSummaryLine(full);
  assert(/8 of 9 seated students matched/.test(line), "the summary states the match rate plainly");
  assert(/row 3 is called 10% as often as row 1/.test(line), "…and names the widest row-to-row gap");
  assert(/1 seated student could not be matched/.test(line), "…and the one seat it could not account for");

  assert(seatEquityReport(null, "Period 3", equityRows) === null, "no chart at all gives no report");
  const emptySection = { id: "sec2", name: "Period 7", students: [], desks: [], assign: {} };
  const emptyReport = seatEquityReport({ sections: [emptySection] }, "Period 7", []);
  assert(emptyReport.seated === 0 && emptyReport.byRow.length === 0,
         "a matching section with nobody seated yet is a report, not a null — so the UI can say so instead of just hiding");
  assert(/no seats assigned yet/.test(seatSummaryLine(emptyReport)), "and the summary line says exactly that");
  assert(seatSummaryLine(null) === "No seating chart found in this browser.", "with no chart the summary says that plainly too");

  // A single seated row can't have a "widest gap" sentence — the summary
  // degrades to just the match count rather than comparing a row to itself.
  const oneRowDesks = [{ id: "d1", x: 0, y: 0, rot: 0, locked: false }];
  const oneRowSection = { id: "sec3", name: "Solo", students: [{ id: "s1", name: "Aiden Alvarez" }], desks: oneRowDesks, assign: { d1: "s1" } };
  const oneRowReport = seatEquityReport({ sections: [oneRowSection] }, "Solo", [{ name: "Aiden Alvarez", count: 3, lifetime: 3, daysSince: 0 }]);
  assert(oneRowReport.byRow.length === 1, "one desk is one row");
  assert(!/is called/.test(seatSummaryLine(oneRowReport)), "with only one row there is nothing to compare it to");

  // AI-36: the seat join goes by Class Roster Hub id first, then by name.
  // The chart seats a student under his preferred name, the picker's roster
  // has his legal name, and the sidecar gives both the same id (the homeroom
  // roster lists him as Bobby). A respelled name the same way. The real
  // lookupId over a real sidecar is the idOf, as on the page.
  const sidecar = parseIds(JSON.stringify({ rosters: {
    "Period 3": { students: [
      { id: "stu-chen", name: "Robert Chen" }, { id: "stu-nguyen", name: "Thao Nguyen" },
      { id: "stu-alv", name: "Aiden Alvarez" } ] },
    "Homeroom": { students: [
      { id: "stu-chen", name: "Bobby Chen" }, { id: "stu-nguyen", name: "Thao Nguyen-Tran" },
      { id: "stu-other", name: "Sam Ortiz" } ] }
  } }));
  const idOf = (n, r) => lookupId(sidecar, n, r);
  const nickStudents = [
    { id: "a", name: "Bobby Chen" },        // preferred name on the chart
    { id: "b", name: "Thao Nguyen-Tran" },  // respelled on the chart
    { id: "c", name: "Aiden Alvarez" },     // same on both: the name join, as before
    { id: "d", name: "Sam Ortiz" },         // has an id, but no row has it and no row has his name
    { id: "e", name: "Isabel Ibarra" }      // no id anywhere, no row
  ];
  const nickSection = { id: "sec9", name: "Period 3", students: nickStudents,
    desks: nickStudents.map((s, i) => ({ id: "k" + i, x: 40 + 128 * i, y: 110 })),
    assign: Object.fromEntries(nickStudents.map((s, i) => ["k" + i, s.id])) };
  const nickRows = [
    { name: "Robert Chen", count: 4, lifetime: 9, daysSince: 1 },
    { name: "Thao Nguyen", count: 2, lifetime: 5, daysSince: 2 },
    { name: "Aiden Alvarez", count: 3, lifetime: 3, daysSince: 0 }
  ];
  const nickPos = derivePositions(nickSection);
  const byIdJoin = joinCallRates(nickPos, nickRows, idOf, "Period 3");
  const chen = byIdJoin.matched.find(m => m.name === "Bobby Chen");
  assert(chen && chen.count === 4 && chen.matchedName === "Robert Chen",
         "a seat under a preferred name joins the legal-name row through the shared roster id");
  const thao = byIdJoin.matched.find(m => m.name === "Thao Nguyen-Tran");
  assert(thao && thao.count === 2 && thao.matchedName === "Thao Nguyen", "a respelled name joins by id too");
  assert(byIdJoin.matched.some(m => m.name === "Aiden Alvarez" && m.count === 3), "an identical name still joins");
  assert(byIdJoin.unmatched.join(",") === "Sam Ortiz,Isabel Ibarra",
         "unmatched lists only seats that match no id and no name, in seat order");
  const nameOnly = joinCallRates(nickPos, nickRows);
  assert(nameOnly.matched.length === 1 && nameOnly.unmatched.length === 4,
         "without idOf the join is the name join alone, exactly as before ids");
  assert(JSON.stringify(joinCallRates(positions, equityRows, idOf, "Period 3")) === JSON.stringify(joinCallRates(positions, equityRows)),
         "the original nine-seat fixture joins identically with idOf (Aiden by id, the rest by name)");
  // An id on the seat that no row carries falls back to the name, so a row
  // typed loosely but with a different (or no) id still joins as it did.
  const strayIdOf = n => (looseKey(n) === "aiden alvarez" ? "stu-seat-only" : null);
  assert(joinCallRates(nickPos, nickRows, strayIdOf).matched.some(m => m.name === "Aiden Alvarez"),
         "a seat id that no row has falls back to the name join");
  // Two rows that resolve to one id: the first wins, the same rule as the name map.
  const twoRows = [{ name: "Robert Chen", count: 4, lifetime: 9, daysSince: 1 }, { name: "Bobby Chen", count: 7, lifetime: 7, daysSince: 0 }];
  assert(joinCallRates(nickPos, twoRows, idOf, "Period 3").matched.find(m => m.name === "Bobby Chen").count === 4,
         "two rows with one id: the first row is the one the seat joins, as two loose-equal names already were");
  const nickRep = seatEquityReport({ sections: [nickSection] }, "Period 3", nickRows, idOf);
  assert(nickRep.seated === 5 && nickRep.matched === 3 && nickRep.unmatched.length === 2, "seatEquityReport passes idOf through");
  assert(/3 of 5 seated students matched/.test(seatSummaryLine(nickRep)) && /2 seated students could not be matched by roster id or name/.test(seatSummaryLine(nickRep)),
         "the summary counts the id matches and says what the unmatched seats failed to match");
}

console.log(`\nname-picker: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
