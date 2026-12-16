// meanwhile.test.mjs — Timeline Builder (015) "Meanwhile, elsewhere" picker (wishlist WH05).
//
//   node Tools/timeline-builder/test/meanwhile.test.mjs        (npm run test:timeline-meanwhile)
//
// Pure Node, no browser: tlb-meanwhile.js and tlb-starters.js are plain global scripts, run here in a vm with
// `window` pointed at the context. Holds the span filter, the dedupe against the timeline's own events (and its
// source starter), the cap of 8, the even spread, a deterministic order, and that pick() never writes to what
// it is given. Exits 1 on any failure.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const dir = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
let passed = 0, failed = 0;
const ok = (c, label) => { if (c) passed++; else { failed++; console.log('  FAIL ' + label); } };
const eq = (a, b, label) => ok(JSON.stringify(a) === JSON.stringify(b), `${label} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);

const ctx = {};
ctx.window = ctx;
vm.createContext(ctx);
for (const f of ['tlb-starters.js', 'tlb-meanwhile.js']) vm.runInContext(fs.readFileSync(path.join(dir, f), 'utf8'), ctx, { filename: f });
const { TimelineStarters, TimelineMeanwhile: M } = ctx;

console.log('Timeline Builder: Meanwhile, elsewhere');

const all = () => TimelineStarters.list().map(s => ({ key: s.key, title: s.title, events: TimelineStarters.build(s.key).events }));
const E = (title, yearStart, extra) => Object.assign({ title, yearStart, yearEnd: null, displayDate: null }, extra || {});
const S = (key, events) => ({ key, title: key.toUpperCase(), events });

/* ── span filter ─────────────────────────────────────────────────────────── */
{
  const st = { events: [E('a', 100), E('b', 200, { yearEnd: 250 })] };
  const out = M.pick(st, [S('x', [E('before', 99), E('lo', 100), E('mid', 150), E('endpoint', 250), E('after', 251)])]);
  eq(out.map(e => e.title), ['lo', 'mid', 'endpoint'], 'only events whose year is inside the span, ends included (a yearEnd stretches the span)');
  eq(M.pick({ events: [] }, [S('x', [E('e', 5)])]), [], 'a timeline with no events has no span, so no strip');
  eq(M.pick(null, [S('x', [E('e', 5)])]), [], 'no timeline at all gives nothing');
  eq(M.pick(st, null), [], 'no starters gives nothing');
  eq(M.spanOf([E('a', -500), E('b', 10, { yearEnd: 30 })]), { min: -500, max: 30 }, 'spanOf reads BCE years and yearEnd');
}

/* ── dedupe ──────────────────────────────────────────────────────────────── */
{
  const st = { events: [E('Fall of Rome', 476), E('Own thing', 600)] };
  const out = M.pick(st, [S('x', [E('fall of  Rome', 476), E('Fall of Rome', 480), E('Other', 500)])]);
  eq(out.map(e => e.title + '@' + e.yearStart), ['Fall of Rome@480', 'Other@500'], 'same title and year as an own event is left out (case and spacing ignored); same title, other year stays');
  const twice = M.pick({ events: [E('a', 0), E('z', 100)] }, [S('p', [E('Same', 50)]), S('q', [E('Same', 50)])]);
  eq(twice.map(e => e.from), ['P'], 'the same title and year from two starters is listed once, from the first');
  const source = S('src', [E('One', 10), E('Two', 20), E('Three', 30), E('Four', 40)]);
  const st2 = { events: [E('One', 10), E('Two', 20), E('Three', 30), E('Own', 15)] };
  eq(M.pick(st2, [source, S('o', [E('Elsewhere', 25)])]).map(e => e.title), ['Elsewhere'], 'a starter most of whose events are on the timeline is its source and is left out whole');
  eq(M.pick(st2, [S('o', [E('Elsewhere', 25)])], 8, { skipKey: 'o' }), [], 'skipKey leaves out the compared starter');
}

/* ── max 8 and the even spread ───────────────────────────────────────────── */
{
  const st = { events: [E('first', 0), E('last', 1000)] };
  const crowded = []; for (let i = 0; i < 40; i++) crowded.push(E('c' + String(i).padStart(2, '0'), 1 + i));
  const spread = []; for (let i = 0; i < 20; i++) spread.push(E('s' + String(i).padStart(2, '0'), 50 + i * 50));
  const out = M.pick(st, [S('x', crowded), S('y', spread)]);
  eq(out.length, 8, 'at most 8 events');
  const slices = new Set(out.map(e => Math.min(7, Math.floor(e.yearStart / 125))));
  ok(slices.size >= 7, `one event for (about) each eighth of the span, got slices ${[...slices].join(',')}`);
  ok(out.filter(e => e.title.startsWith('c')).length <= 2, 'a crowded year range cannot use all eight');
  eq(M.pick(st, [S('x', crowded)], 3).length, 3, 'max can be lowered');
  eq(M.pick(st, [S('x', crowded.slice(0, 5))]).length, 5, 'fewer than max: all of them');
  ok(out.every((e, i) => i === 0 || out[i - 1].yearStart <= e.yearStart), 'oldest first');
}

/* ── shape, determinism, no writes ───────────────────────────────────────── */
{
  const st = { events: [E('a', -800), E('b', 1700)] };
  const input = all();
  const frozen = JSON.stringify([st, input]);
  const one = M.pick(st, input), two = M.pick(st, all().reverse().reverse());
  eq(JSON.stringify(one), JSON.stringify(two), 'the same input gives the same strip');
  eq(JSON.stringify([st, input]), frozen, 'pick() does not change the timeline or the starters');
  ok(one.length === 8, 'eight from the real starters across 2,500 years');
  ok(one.every(e => Object.keys(e).sort().join() === 'displayDate,from,title,yearStart'), 'each carries { title, yearStart, displayDate, from }');
  ok(one.every(e => e.from && input.some(s => s.title === e.from)), 'each is tagged with a starter title');
  eq(M.pick({ events: [E('a', -300), E('b', -200)] }, [S('x', [E('bare', -250), E('dated', -240, { displayDate: 'about 240 BCE' })])]).map(e => e.displayDate), ['250 BCE', 'about 240 BCE'], 'a bare year is written as years BCE; the event\'s own displayDate wins');
}

/* ── the real thing: Age of Exploration sees the other starters only ─────── */
{
  const input = all();
  const age = input.find(s => s.key === 'ageOfExploration');
  const st = { events: age.events };
  const out = M.pick(st, input);
  ok(out.length > 0, 'the Age of Exploration timeline has things going on elsewhere');
  ok(out.every(e => e.from !== age.title), 'none from Age of Exploration itself (its source)');
  const ownTitles = new Set(age.events.map(e => e.title));
  ok(out.every(e => !ownTitles.has(e.title)), 'none of its own events');
  const lo = Math.min(...age.events.map(e => e.yearStart)), hi = Math.max(...age.events.map(e => e.yearEnd || e.yearStart));
  ok(out.every(e => e.yearStart >= lo && e.yearStart <= hi), 'all inside its years');
}

console.log(`${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
