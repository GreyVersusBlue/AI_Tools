// starters.test.mjs — Timeline Builder (015) starter timelines (improvement list H05).
// Pure Node, no browser: tlb-example.js and tlb-starters.js are plain global scripts, run here in a vm
// with `window` pointed at the context, the way the page loads them.
//
//   node Tools/timeline-builder/test/starters.test.mjs        (npm run test:timeline-starters)
//
// What is held:
//   - the starter count is STARTER_COUNT: five ancient and medieval (AI-225), five modern (AI-255) and, from
//     tlb-starters-2.js (AI-450), the six US timelines of pack 2 and (AI-451) its six world timelines, 22 in all;
//   - the ten original starters keep their order and keys, register() appends and never replaces, and
//     tlb-starters-2.js without tlb-starters.js does nothing;
//   - the American Revolution example is unchanged: build() hashes to what it was before the menu, the
//     menu lists it first and buildKey() of its key is the same timeline;
//   - each starter: 10 to 12 events, one track, linear scale, named eras, at most five categories; every
//     year an integer; ids and titles unique; every era inside the events' span or within a century of
//     it; every place has a name and a finite latitude and longitude on the globe; every event has a
//     non-empty description of at most 240 characters and at most two sentences; a BCE event never has a
//     positive year, and an event before 1000 BCE says "about" or "traditional" rather than claiming a
//     precise year;
//   - buildKey() hands out a fresh object every call, and an unknown key gives null.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const dir = path.join(here, '..');

let passed = 0, failed = 0;
const ok = (c, label) => { if (c) passed++; else { failed++; console.log('  FAIL ' + label); } };
const eq = (a, b, label) => ok(JSON.stringify(a) === JSON.stringify(b), `${label} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);

const STARTER_COUNT = 22;
const ORIGINAL_KEYS = ['ancientEgypt', 'ancientGreece', 'ancientRome', 'middleAges', 'ageOfExploration',
  'ageOfRevolutions', 'usCivilWar', 'industrialRevolution', 'civilRights', 'worldWars'];
const PACK2_KEYS = ['colonialAmerica', 'earlyRepublic', 'westwardExpansion', 'progressiveWWI',
  'depressionNewDeal', 'coldWar',
  'islamicGoldenAge', 'westAfricanKingdoms', 'mesoamericaAndes', 'imperialChina', 'renaissanceReformation',
  'decolonization'];
// sha256 of JSON.stringify(TimelineExample.build()) from main before H05 (8eb694c0).
const EXAMPLE_SHA = '3ab0834ac73c8e21ddda11fb8442198c60c6a056d73d9d49928522ba931617cd';

function load(files) {
  const ctx = {};
  ctx.window = ctx;
  vm.createContext(ctx);
  for (const f of files) vm.runInContext(fs.readFileSync(path.join(dir, f), 'utf8'), ctx, { filename: f });
  return ctx;
}

console.log('Timeline Builder: starter timelines');

/* ── the example, and the menu without the starters file ─────────────────── */
const bare = load(['tlb-example.js']);
const sha = crypto.createHash('sha256').update(JSON.stringify(bare.TimelineExample.build())).digest('hex');
eq(sha, EXAMPLE_SHA, 'the American Revolution example is byte-for-byte what it was');
eq(bare.TimelineExample.list().map(s => s.key), ['americanRevolution'], 'without tlb-starters.js the menu is the example alone');

const lone = load(['tlb-example.js', 'tlb-starters-2.js']);
eq(lone.TimelineExample.list().map(s => s.key), ['americanRevolution'], 'tlb-starters-2.js without tlb-starters.js adds nothing');

const ctx = load(['tlb-example.js', 'tlb-starters.js', 'tlb-starters-2.js']);
const TE = ctx.TimelineExample;
const menu = TE.list();
eq(menu[0].key, TE.EXAMPLE_KEY, 'the example is first in the menu, so the menu opens on it');
eq(JSON.stringify(TE.buildKey(TE.EXAMPLE_KEY)), JSON.stringify(TE.build()), 'buildKey of the example key is the example');
eq(TE.buildKey('noSuchStarter'), null, 'an unknown key gives null');

const starters = menu.slice(1);
eq(starters.length, STARTER_COUNT, 'starter count');
eq(starters.slice(0, 10).map(s => s.key), ORIGINAL_KEYS, 'the ten original starters keep their order and keys');
eq(starters.slice(10, 10 + PACK2_KEYS.length).map(s => s.key), PACK2_KEYS, 'pack 2 follows them in order');
// register() appends new keys and skips a key already listed, so a second load cannot replace a starter.
const reg = ctx.TimelineStarters;
eq(reg.register([{ key: 'ancientEgypt', title: 'X', blurb: 'x', build: () => ({}) }]), 0, 'register skips a key already in the list');
eq(reg.register(null), 0, 'register(null) adds nothing');
eq(reg.list().length, STARTER_COUNT, 'the list is the same length after those calls');
eq(reg.build('ancientEgypt').name, 'Ancient Egypt', 'a skipped key still builds the original');
eq(new Set(menu.map(s => s.key)).size, menu.length, 'menu keys are unique');
eq(new Set(menu.map(s => s.title)).size, menu.length, 'menu titles are unique');
menu.forEach(s => ok(typeof s.blurb === 'string' && s.blurb.length > 0 && s.blurb.length <= 120, `${s.key}: has a short blurb`));

/* ── each starter ───────────────────────────────────────────────────────── */
// An abbreviation's full stop is not a sentence's: "St. Lawrence", "Dr. King", "Martin Luther King
// Jr.", "U.S. Navy" and a middle initial ("Ulysses S. Grant") are exempted by pattern.
const sentences = t => t.replace(/\b(?:St|Dr|Jr|U\.S|[A-Z])\. /g, 'X ').split(/[.!?](?:\s|$)/).filter(x => x.trim()).length;

let totalEvents = 0;
for (const s of starters) {
  const tl = TE.buildKey(s.key);
  const L = `${s.key}:`;
  ok(tl && typeof tl === 'object', `${L} builds`);
  if (!tl) continue;
  eq(tl.name, s.title, `${L} saved under its menu title`);
  ok(typeof tl.title === 'string' && tl.title.length > 0, `${L} has a print title`);
  eq(tl.scaleMode, 'linear', `${L} linear scale`);
  eq(tl.tracks.length, 1, `${L} one track`);
  eq(tl.compareWith, null, `${L} compares with nothing`);
  const evs = tl.events;
  totalEvents += evs.length;
  ok(evs.length >= 10 && evs.length <= 12, `${L} 10 to 12 events (got ${evs.length})`);
  eq(new Set(evs.map(e => e.id)).size, evs.length, `${L} event ids unique`);
  eq(new Set(evs.map(e => e.title)).size, evs.length, `${L} titles unique`);
  const cats = new Set(evs.map(e => e.category));
  ok(cats.size >= 1 && cats.size <= 5, `${L} at most five categories (got ${[...cats].join(', ')})`);
  const sorted = evs.every((e, i) => i === 0 || e.yearStart >= evs[i - 1].yearStart);
  ok(sorted, `${L} events listed in date order`);

  let lo = Infinity, hi = -Infinity;
  for (const e of evs) {
    const E = `${L} ${e.title}:`;
    ok(Number.isInteger(e.yearStart), `${E} year is an integer`);
    ok(e.yearEnd === null || (Number.isInteger(e.yearEnd) && e.yearEnd > e.yearStart), `${E} yearEnd is null or a later integer`);
    eq(e.track, 0, `${E} on the one track`);
    eq(e.photo, null, `${E} no photo`);
    ok(typeof e.category === 'string' && e.category.trim().length > 0, `${E} has a category`);
    ok(typeof e.description === 'string' && e.description.trim().length > 0, `${E} has a description`);
    ok(e.description.length <= 240, `${E} description at most 240 characters (got ${e.description.length})`);
    ok(sentences(e.description) <= 2, `${E} description at most two sentences`);
    const dd = e.displayDate;
    ok(dd === null || (typeof dd === 'string' && dd.trim().length > 0), `${E} displayDate is null or text`);
    // A CE displayDate names the event's own year (or its decade, "1730s"), and a range names its end year too.
    if (dd && e.yearStart > 0) {
      const y = String(e.yearStart), decade = String(Math.floor(e.yearStart / 10) * 10) + 's';
      ok(dd.includes(y) || dd.includes(decade), `${E} displayDate "${dd}" names the year ${y}`);
      if (e.yearEnd !== null) ok(dd.includes(String(e.yearEnd)), `${E} displayDate "${dd}" names the end year ${e.yearEnd}`);
    }
    if (dd && /BCE/.test(dd)) {
      ok(e.yearStart < 0 && (e.yearEnd === null || e.yearEnd < 0), `${E} a BCE date never has a positive year`);
    }
    if (e.yearStart < 0 && dd) ok(/BCE/.test(dd), `${E} a negative year's displayDate says BCE`);
    if (e.yearStart >= 0 && dd) ok(!/BCE/.test(dd), `${E} a CE year's displayDate does not say BCE`);
    if (e.yearStart < -1000) ok(/about|traditional/.test(dd || ''), `${E} before 1000 BCE says about or traditional`);
    if (e.place !== null) {
      ok(typeof e.place.name === 'string' && e.place.name.trim().length > 0, `${E} place has a name`);
      ok(Number.isFinite(e.place.lat) && Math.abs(e.place.lat) <= 90, `${E} place latitude finite and on the globe`);
      ok(Number.isFinite(e.place.lon) && Math.abs(e.place.lon) <= 180, `${E} place longitude finite and on the globe`);
      ok(Math.round(e.place.lat * 100) === e.place.lat * 100 || Math.abs(Math.round(e.place.lat * 100) - e.place.lat * 100) < 1e-6,
        `${E} latitude to at most two decimals`);
      ok(Math.abs(Math.round(e.place.lon * 100) - e.place.lon * 100) < 1e-6, `${E} longitude to at most two decimals`);
    }
    lo = Math.min(lo, e.yearStart);
    hi = Math.max(hi, e.yearEnd === null ? e.yearStart : e.yearEnd);
  }
  ok(evs.filter(e => e.place).length >= 5, `${L} at least five events have a place, so the map print has a map`);

  ok(tl.eras.length >= 1, `${L} has at least one era`);
  eq(new Set(tl.eras.map(e => e.id)).size, tl.eras.length, `${L} era ids unique`);
  for (const era of tl.eras) {
    const E = `${L} era ${era.label}:`;
    ok(typeof era.label === 'string' && era.label.trim().length > 0, `${E} named`);
    ok(Number.isInteger(era.yearStart) && Number.isInteger(era.yearEnd) && era.yearEnd > era.yearStart, `${E} integer years, end after start`);
    ok(era.yearStart >= lo - 100 && era.yearEnd <= hi + 100, `${E} inside the events' span ${lo}..${hi} or within a century of it`);
    ok(/^#[0-9a-f]{6}$/i.test(era.color), `${E} has a colour`);
  }

  // A fresh object every call: changing one loaded starter must not change the next.
  const a = TE.buildKey(s.key);
  a.events[0].title = 'changed'; a.eras[0].label = 'changed';
  if (a.events[0].place) a.events[0].place.lat = 0;
  const b = TE.buildKey(s.key);
  ok(b.events[0].title !== 'changed' && b.eras[0].label !== 'changed', `${L} buildKey hands out a fresh object`);
  if (b.events[0].place) ok(b.events[0].place.lat !== 0, `${L} places are fresh too`);
}
console.log(`  ${starters.length} starters, ${totalEvents} events`);

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
