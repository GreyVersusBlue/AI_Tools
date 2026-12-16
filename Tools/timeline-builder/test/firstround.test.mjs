// firstround.test.mjs — Timeline Builder (015) "Which came first?" round maker (wishlist WH06).
//
//   node Tools/timeline-builder/test/firstround.test.mjs        (npm run test:timeline-firstround)
//
// Pure Node, no browser: tlb-firstround.js, _shared/rng.js and tlb-starters.js run in a vm. Holds distinct years
// in a round, the gap rule, seed repeatability, the BCE/CE gap with no year 0 (-44 to 14 is 57), no event
// repeated until all are used, and that rounds() never writes to what it is given. Exits 1 on any failure.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const dir = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const shared = path.join(dir, '..', '..', '_shared');
let passed = 0, failed = 0;
const ok = (c, label) => { if (c) passed++; else { failed++; console.log('  FAIL ' + label); } };
const eq = (a, b, label) => ok(JSON.stringify(a) === JSON.stringify(b), `${label} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);

const ctx = {};
ctx.window = ctx;
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(shared, 'rng.js'), 'utf8'), ctx, { filename: 'rng.js' });
for (const f of ['tlb-starters.js', 'tlb-firstround.js']) vm.runInContext(fs.readFileSync(path.join(dir, f), 'utf8'), ctx, { filename: f });
const { TimelineStarters, TimelineFirstRound: F } = ctx;

console.log('Timeline Builder: Which came first?');

const E = (title, yearStart, extra) => Object.assign({ title, yearStart, yearEnd: null, displayDate: null }, extra || {});
const starter = k => TimelineStarters.build(k).events;

// gap across BCE/CE, and the label words
eq(F.gapYears(-44, 14), 57, 'gap -44 to 14 is 57 (no year 0)');
eq(F.gapYears(14, -44), 57, 'gap is the same the other way round');
eq(F.gapYears(-1, 1), 1, 'gap 1 BCE to 1 CE is 1');
eq(F.gapYears(-753, 476), 1228, 'gap 753 BCE to 476 CE is 1228');
eq(F.gapYears(-500, -400), 100, 'gap inside BCE is plain');
eq(F.gapYears(1066, 1215), 149, 'gap inside CE is plain');
eq(F.gapYears(5, 5), 0, 'gap of one year with itself is 0');
eq(F.yearLabel(-44), '44 BCE', 'BCE label');
eq(F.yearLabel(14), '14 CE', 'small CE year says CE');
eq(F.yearLabel(1066), '1066', 'a plain CE year');
eq(F.dateLabel(E('x', -1200, { displayDate: 'c. 1200 BCE' })), 'c. 1200 BCE', 'displayDate wins');
eq(F.dateLabel(E('x', -1200)), '1200 BCE', 'year when there is no displayDate');
eq(F.gapText(1), '1 year apart', 'gap text singular');
eq(F.gapText(123), '123 years apart', 'gap text plural');

// every starter, both sizes, several gaps and seeds
let groups = 0;
for (const s of TimelineStarters.list()) {
  const evs = starter(s.key);
  for (const size of [2, 3]) for (const minGap of [0, 1, 10, 25]) for (const seed of [1, 2, 3, 99]) {
    const rs = F.rounds(evs, { size, count: 10, seed, minGap });
    const tag = `${s.key} size ${size} gap ${minGap} seed ${seed}`;
    // Some short timelines cannot make a round of three 25 years apart; then no group may exist at all.
    const exists = (() => { const n = evs.length; for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) { if (!(evs[i].yearStart !== evs[j].yearStart && F.gapYears(evs[i].yearStart, evs[j].yearStart) >= minGap)) continue; if (size === 2) return true; for (let k = j + 1; k < n; k++) if ([[i, k], [j, k]].every(([x, y]) => evs[x].yearStart !== evs[y].yearStart && F.gapYears(evs[x].yearStart, evs[y].yearStart) >= minGap)) return true; } return false; })();
    ok(exists ? rs.length >= 1 && rs.length <= 10 : rs.length === 0, `${tag}: 1 to 10 rounds when a group exists, none when not (${rs.length}, exists ${exists})`);
    for (const r of rs) {
      groups++;
      eq(r.length, size, `${tag}: round has ${size} cards`);
      const ys = r.map(e => e.yearStart);
      ok(new Set(ys).size === size, `${tag}: distinct years ${ys}`);
      ok(new Set(r).size === size, `${tag}: no event twice in a round`);
      ok(F.gaps(r).every(g => g >= minGap), `${tag}: gaps ${F.gaps(r)} are at least ${minGap}`);
      for (let i = 0; i < r.length; i++) for (let j = i + 1; j < r.length; j++) ok(F.gapYears(ys[i], ys[j]) >= minGap, `${tag}: every pair ${ys[i]},${ys[j]} is at least ${minGap} apart`);
      ok(r.every(e => evs.includes(e)), `${tag}: the cards are the timeline's own events`);
    }
  }
}
ok(groups > 2000, 'swept more than 2000 rounds (' + groups + ')');

// the event that has a duplicate year is never paired with its twin
{
  const evs = [E('A', 1000), E('B', 1000), E('C', 1500), E('D', 2000)];
  for (let seed = 0; seed < 50; seed++) for (const r of F.rounds(evs, { size: 2, count: 20, seed, minGap: 0 })) ok(new Set(r.map(e => e.yearStart)).size === 2, 'A and B (same year) never meet, seed ' + seed);
  // three of four events have distinct years apart from the pair: size 3 uses one of A/B only
  for (let seed = 0; seed < 20; seed++) for (const r of F.rounds(evs, { size: 3, count: 6, seed, minGap: 0 })) ok(new Set(r.map(e => e.yearStart)).size === 3, 'size 3 has three distinct years, seed ' + seed);
}

// the minimum gap cannot be met: fewer rounds, never a breach
{
  const evs = [E('A', 1900), E('B', 1905), E('C', 1910), E('D', 1915)];
  eq(F.rounds(evs, { size: 2, count: 10, seed: 1, minGap: 100 }).length, 0, 'no round when every pair is under the gap');
  const some = F.rounds(evs, { size: 2, count: 10, seed: 1, minGap: 10 });
  ok(some.length >= 1 && some.every(r => F.gaps(r)[0] >= 10), 'rounds that exist respect a gap of 10');
  eq(F.rounds([E('A', 1900)], { size: 2, count: 5, seed: 1 }).length, 0, 'one event makes no round');
  eq(F.rounds([], { size: 2, count: 5, seed: 1 }).length, 0, 'no events makes no round');
  eq(F.rounds([E('A', 1900), E('B', 1950)], { size: 3, count: 5, seed: 1 }).length, 0, 'two events cannot make a round of three');
  eq(F.rounds([E('A', NaN), E('B', 5), E('C', 9)].concat([{ title: 'no year' }]), { size: 2, count: 4, seed: 1 }).every(r => r.every(e => isFinite(e.yearStart))), true, 'an event with no year is left out');
}

// seed repeatability, and different seeds differ
{
  const evs = starter('ancientRome');
  const key = rs => JSON.stringify(rs.map(r => r.map(e => e.title)));
  const a = F.rounds(evs, { size: 2, count: 10, seed: 42, minGap: 1 }), b = F.rounds(evs, { size: 2, count: 10, seed: 42, minGap: 1 });
  eq(key(a), key(b), 'the same seed gives the same rounds');
  ok(key(a) !== key(F.rounds(evs, { size: 2, count: 10, seed: 43, minGap: 1 })), 'a different seed gives different rounds');
  const diff = new Set(); for (let s = 0; s < 20; s++) diff.add(key(F.rounds(evs, { size: 3, count: 4, seed: s })));
  ok(diff.size >= 15, 'twenty seeds give at least fifteen different runs (' + diff.size + ')');
  // unseeded: Math.random, still valid
  const u = F.rounds(evs, { size: 2, count: 5 });
  ok(u.length === 5 && u.every(r => r[0].yearStart !== r[1].yearStart), 'no seed still gives five valid rounds');
}

// no event twice until all are used
{
  const evs = []; for (let i = 0; i < 12; i++) evs.push(E('E' + i, 1000 + i * 40));
  for (let seed = 0; seed < 40; seed++) {
    const rs = F.rounds(evs, { size: 2, count: 12, seed, minGap: 1 });  // 12 rounds x 2 = 24 cards = two full cycles
    eq(rs.length, 12, 'twelve rounds of a dozen events, seed ' + seed);
    const first = rs.slice(0, 6).flat().map(e => e.title);
    eq(new Set(first).size, 12, 'the first six rounds use all twelve events once, seed ' + seed);
    const second = rs.slice(6).flat().map(e => e.title);
    eq(new Set(second).size, 12, 'the next six use all twelve again, seed ' + seed);
  }
  // an odd number of events: leftover first in the next cycle, never twice in one round
  const odd = evs.slice(0, 5);
  for (let seed = 0; seed < 40; seed++) {
    const rs = F.rounds(odd, { size: 2, count: 10, seed, minGap: 1 });
    eq(rs.length, 10, 'ten rounds from five events, seed ' + seed);
    ok(rs.every(r => r[0] !== r[1]), 'no event meets itself, seed ' + seed);
    const flat = rs.flat();
    const tally = {}; for (const e of flat) tally[e.title] = (tally[e.title] || 0) + 1;
    ok(Math.max(...Object.values(tally)) - Math.min(...Object.values(tally)) <= 3, 'even use of five events ' + JSON.stringify(tally));
    // within the first two rounds (4 cards) all different
    ok(new Set(rs.slice(0, 2).flat()).size === 4, 'the first two rounds use four different events, seed ' + seed);
  }
}

// the order shown is shuffled: over many seeds both orders appear
{
  const evs = starter('ancientRome'); let sorted = 0, reversed = 0;
  for (let s = 0; s < 200; s++) { const r = F.rounds(evs, { size: 2, count: 1, seed: s })[0]; if (r[0].yearStart < r[1].yearStart) sorted++; else reversed++; }
  ok(sorted > 60 && reversed > 60, `both orders appear (${sorted} oldest-first, ${reversed} newest-first)`);
  const r3 = F.rounds(evs, { size: 3, count: 1, seed: 5 })[0];
  eq(F.inOrder(r3).map(e => e.yearStart), r3.map(e => e.yearStart).sort((a, b) => a - b), 'inOrder sorts oldest first');
  eq(F.gaps(r3).length, 2, 'three cards have two gaps');
}

// Ancient Rome: the exact pair from the spec exists in the starter
{
  const rome = starter('ancientRome');
  const c = rome.find(e => e.yearStart === -44), a = rome.find(e => e.yearStart === 79);
  ok(c && a, 'Ancient Rome has the events at -44 and 79');
  if (c && a) eq(F.gaps([a, c]), [122], 'Caesar killed to Vesuvius is 122 years apart (79 + 44 - 1)');
}

// decimal years: two events that read the same whole year never meet, and no round says "0 years apart"
{
  const evs = [E('A', 100.2), E('B', 100.4), E('C', 100.45), E('D', 150), E('E', -0.3), E('F', 0.4)];
  for (const minGap of [0, 1, 10]) for (const size of [2, 3]) for (let seed = 0; seed < 60; seed++) for (const r of F.rounds(evs, { size, count: 20, seed, minGap })) {
    ok(new Set(r.map(e => Math.round(e.yearStart))).size === r.length, `whole years differ (size ${size}, gap ${minGap}, seed ${seed})`);
    ok(F.gaps(r).every(n => n >= 1), `no round says 0 years apart (size ${size}, gap ${minGap}, seed ${seed})`);
  }
}

// rounds() writes nothing
{
  const evs = starter('worldWars'), before = JSON.stringify(evs);
  F.rounds(evs, { size: 3, count: 10, seed: 7, minGap: 1 });
  eq(JSON.stringify(evs), before, 'rounds() leaves the events as they were');
}

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
