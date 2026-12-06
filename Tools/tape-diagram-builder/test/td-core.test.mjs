// td-core.test.mjs — 122 Tape Diagram Builder's pure model (TapeModel) and its examples. Pure Node.
//
//   node Tools/tape-diagram-builder/test/td-core.test.mjs   (npm run test:tape-diagram-core)
//
// Pins: the six built-in examples solve to their unit and every segment value, as exact rationals;
// models with no known amount, a known with no units in it, or a bad number say they cannot be solved;
// 2,000 random models (seeded) solve back to the unit value and fixed amounts planted in them; text()
// writes 4/3 as "4/3" and never "1.33", 5/2 as "2.5", money with cents; parse() reads the forms a
// teacher types; dividers move by whole units and never leave a part under one unit; clean() keeps a
// tape to 24 units and four tapes; the steps name the numbers the spec's examples give. Exits 1 on failure.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ctx = {}; ctx.globalThis = ctx; vm.createContext(ctx);
for (const f of ['../td-core.js', '../td-examples.js']) vm.runInContext(fs.readFileSync(path.join(HERE, f), 'utf8'), ctx);
const T = ctx.TapeModel, EX = ctx.TapeExamples;

let passed = 0, failed = 0;
const ok = (c, m) => { if (c) passed++; else { failed++; console.log('  FAIL ' + m); } };
const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), `${m} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);
const Q = (n, d = 1) => ({ n, d });
const plain = x => JSON.parse(JSON.stringify(x));
const ex = id => EX.find(e => e.id === id).model;

/* ---------- the six examples ---------- */
const WANT = {
  ratio: { unit: Q(5), values: [[Q(15), Q(25)]], total: Q(40) },
  fraction: { unit: Q(6), values: [[Q(18), Q(6)]], total: Q(24) },
  percent: { unit: Q(4), values: [[Q(28), Q(52)]], total: Q(80) },
  comparison: { unit: Q(20), values: [[Q(20)], [Q(20), Q(12)]], total: Q(52) },
  discount: { unit: Q(15), values: [[Q(15), Q(45)]], total: Q(60) },
  whole: { unit: Q(6), values: [[Q(12), Q(18)]], total: Q(30) }
};
eq(EX.map(e => e.id), Object.keys(WANT), 'the examples, in order');
for (const [id, w] of Object.entries(WANT)) {
  const r = plain(T.solve(ex(id)));
  ok(r.ok, `${id} solves`);
  eq(r.unit, w.unit, `${id}: unit`);
  eq(r.values, w.values, `${id}: every segment`);
  eq(r.total, w.total, `${id}: total`);
}
eq(plain(T.solve(ex('comparison'))).tapes, [Q(20), Q(32)], 'comparison: Ben 20, Ana 32');
eq(T.solve(ex('percent')).values[0].length, 2, 'percent: 7 shaded units and 13 more make 20');
eq(T.unitsOf(T.clean(ex('percent')).tapes[0]), 20, 'percent: a tape of 20 units');

/* the steps say what the spec's worked examples say */
const stepText = id => T.steps(ex(id)).lines.join(' | ');
const ratio = stepText('ratio');
ok(/3 \+ 5 = 8 units\. 8 units = 40/.test(ratio), 'ratio steps: 3 + 5 = 8 units, 8 units = 40 — ' + ratio);
ok(/40 ÷ 8 = 5\./.test(ratio), 'ratio steps: 40 ÷ 8 = 5 each');
ok(/Red: 3 × 5 = 15/.test(ratio) && /Blue: 5 × 5 = 25/.test(ratio), 'ratio steps: red 15, blue 25');
const comp = stepText('comparison');
ok(/1 \+ 1 = 2 units\. 2 units \+ 12 = 52\./.test(comp) && /52 − 12 = 40, so 2 units = 40/.test(comp), 'comparison steps take away 12 — ' + comp);
ok(/1 unit = 40 ÷ 2 = 20\./.test(comp), 'comparison steps: 1 unit = 20');
ok(/Ana: 20 \+ 12 = 32/.test(comp), 'comparison steps: Ana 32');
ok(/Total: 20 \+ 32 = 52/.test(comp), 'comparison steps: total 52');
const disc = stepText('discount');
ok(/\$60 ÷ 4 = \$15\./.test(disc) && /Sale price: 3 × \$15 = \$45/.test(disc), 'discount steps are in dollars — ' + disc);
const whole = stepText('whole');
ok(/Boys: 2 units = 12/.test(whole) && /12 ÷ 2 = 6\./.test(whole), 'find the whole steps start from the 12 boys — ' + whole);
ok(/Class: 12 \+ 18 = 30/.test(whole), 'find the whole: the class is 30');

/* ---------- cannot solve ---------- */
const base = () => plain(ex('ratio'));
let m = base(); m.known.value = '';
ok(!T.solve(m).ok && /known amount/.test(T.solve(m).reason), 'no known amount: cannot solve');
m = base(); m.known.value = 'forty';
ok(!T.solve(m).ok && /not a number/.test(T.solve(m).reason), 'a known that is not a number');
m = plain(ex('comparison')); m.known = { where: 'segment', tape: 1, seg: 1, value: '12' };
ok(!T.solve(m).ok && /no units/.test(T.solve(m).reason), 'a known that is only a fixed amount is under-determined');
m = plain(ex('comparison')); m.tapes[1].segments[1].fixed = 'lots';
ok(!T.solve(m).ok && /fixed amount/.test(T.solve(m).reason), 'a fixed amount that is not a number');
ok(!T.steps(base()).ok === false && T.steps(Object.assign(base(), { known: { where: 'total', value: '' } })).ok === false, 'steps say so too');

/* ---------- 2,000 random models solve to the planted values ---------- */
let seed = 20261205;
const rnd = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
const ri = (lo, hi) => lo + Math.floor(rnd() * (hi - lo + 1));
const qText = r => r.d === 1 ? String(r.n) : r.n + '/' + r.d;
let randomOk = 0;
for (let i = 0; i < 2000; i++) {
  const unit = T.q(ri(1, 60), ri(1, 4) === 1 ? ri(1, 9) : 1);
  const tapes = [];
  for (let t = ri(1, 4); t > 0; t--) {
    const segs = []; let used = 0;
    for (let s = ri(1, 5); s > 0; s--) {
      if (ri(1, 4) === 1) segs.push({ fixed: qText(T.q(ri(1, 50), ri(1, 3))), label: '', shade: 0 });
      else if (used < 24) { const u = ri(1, Math.min(8, 24 - used)); used += u; segs.push({ units: u, label: '', shade: ri(0, 6) }); }
    }
    if (!segs.some(s => s.units)) segs.push({ units: ri(1, 6), label: '', shade: 0 });
    tapes.push({ label: '', segments: segs });
  }
  const model = T.clean({ tapes, total: { tape: ri(-1, tapes.length - 1) } });
  // the planted value of each segment, and the known amount from it
  const val = s => s.units !== undefined ? T.mul(unit, T.q(s.units)) : T.parse(s.fixed);
  const planted = model.tapes.map(t => t.segments.map(val));
  const useSeg = ri(0, 1) === 1;
  if (useSeg) {
    const ti = ri(0, model.tapes.length - 1);
    const si = model.tapes[ti].segments.findIndex(s => s.units !== undefined);
    model.known = { where: 'segment', tape: ti, seg: si, value: qText(planted[ti][si]) };
  } else {
    const sum = model.tapes.reduce((a, t, ti) => (model.total.tape === -1 || model.total.tape === ti) ? planted[ti].reduce(T.add, a) : a, T.q(0));
    model.known = { where: 'total', value: qText(sum) };
  }
  const r = T.solve(model);
  if (r.ok && T.eq(r.unit, unit) && JSON.stringify(plain(r.values)) === JSON.stringify(plain(planted))) randomOk++;
  else if (failed < 20) ok(false, `random model ${i} (unit ${qText(unit)}): ${JSON.stringify(plain(r)).slice(0, 200)}`);
}
eq(randomOk, 2000, '2,000 random models solve to the planted values');

/* ---------- text() and parse() ---------- */
eq(T.text(T.q(4, 3)), '4/3', '4/3 stays a fraction');
ok(T.text(T.q(4, 3)) !== '1.33', 'never 1.33');
eq(T.text(T.q(5, 2)), '2.5', '5/2 is 2.5');
eq(T.text(T.q(1, 8)), '0.125', '1/8 is 0.125');
eq(T.text(T.q(-3)), '−3', 'a negative');
eq(T.text(T.q(15, 2), true), '$7.50', 'money keeps cents');
eq(T.text(T.q(45), true), '$45', 'whole dollars');
eq(T.text(T.q(1, 3), true), '$1/3', 'money that does not terminate is a fraction');
eq(plain(T.parse('40')), Q(40), 'parse 40');
eq(plain(T.parse(' $1,200 ')), Q(1200), 'parse $1,200');
eq(plain(T.parse('2.5')), Q(5, 2), 'parse 2.5');
eq(plain(T.parse('.75')), Q(3, 4), 'parse .75');
eq(plain(T.parse('3/4')), Q(3, 4), 'parse 3/4');
eq(plain(T.parse('1 1/2')), Q(3, 2), 'parse 1 1/2');
eq(plain(T.parse('35%')), Q(35), 'parse 35% as 35');
eq(plain(T.parse('-6')), Q(-6), 'parse -6');
eq(T.parse('3/0'), null, '3/0 is not a number');
eq(T.parse('1.2.3'), null, '1.2.3 is not a number');
eq(T.parse(''), null, 'empty is not a number');

/* ---------- edits ---------- */
let r = T.moveDivider(ex('ratio'), 0, 0, 1);
eq(r.tapes[0].segments.map(s => s.units), [4, 4], 'moving the divider right re-splits 3 : 5 as 4 : 4');
r = T.moveDivider(r, 0, 0, -1);
eq(r.tapes[0].segments.map(s => s.units), [3, 5], 'and back to 3 : 5');
eq(T.moveDivider(ex('ratio'), 0, 0, -9).tapes[0].segments.map(s => s.units), [1, 7], 'a divider stops at one unit on the left');
eq(T.moveDivider(ex('ratio'), 0, 0, 99).tapes[0].segments.map(s => s.units), [7, 1], 'and on the right');
eq(T.moveDivider(ex('ratio'), 0, 0, 0.6).tapes[0].segments.map(s => s.units), [4, 4], 'a fractional move snaps to a whole unit');
ok(!T.canMove(T.clean(ex('comparison')), 1, 0), 'no divider between a unit part and a fixed amount');
eq(T.dividerAt(T.clean(ex('ratio')), 0, 0), 3, 'the divider sits 3 units in');
eq(T.unitsOf(T.setTapeUnits(ex('ratio'), 0, 10).tapes[0]), 10, 'units on this tape: 10');
eq(T.setTapeUnits(ex('ratio'), 0, 4).tapes[0].segments.map(s => s.units), [3, 1], 'shrinking takes from the last part first');
eq(T.setTapeUnits(ex('ratio'), 0, 1).tapes[0].segments.map(s => s.units), [1, 1], 'each part keeps one unit');
eq(T.unitsOf(T.setTapeUnits(ex('ratio'), 0, 99).tapes[0]), 24, 'a tape holds 24 units at most');
eq(T.clean({ tapes: [{ segments: [{ units: 20 }, { units: 20 }] }] }).tapes[0].segments.map(s => s.units), [20, 4], 'clean() trims a tape to 24 units');
let four = T.blank(); for (let i = 0; i < 6; i++) four = T.addTape(four);
eq(four.tapes.length, 4, 'four tapes at most');
eq(T.removeTape(ex('comparison'), 0).tapes.length, 1, 'remove a tape');
eq(T.removeTape(T.blank(), 0).tapes.length, 1, 'the last tape stays');
eq(T.addSegment(ex('ratio'), 0, 'fixed').tapes[0].segments.length, 3, 'add a fixed amount');
eq(T.addSegment(ex('ratio'), 0).tapes[0].segments.map(s => s.units), [3, 5, 1], 'add a part of one unit');
const known = T.removeSegment(ex('whole'), 0, 0);
eq(known.known.where, 'total', 'removing the known part moves the known to the total');
eq(T.removeSegment(ex('comparison'), 0, 0).tapes[0].segments.length, 1, 'a tape keeps its one unit part');
ok(T.isBlank(T.blank()) && !T.isBlank(ex('ratio')), 'isBlank');
eq(T.clean(null).tapes.length, 1, 'clean(null) is the blank diagram');
eq(T.clean({ tapes: [{ segments: [{ units: 2, shade: 99, label: 5 }] }] }).tapes[0].segments[0], { label: '', shade: 6, units: 2 }, 'clean() limits a shade and drops a label that is not text');

console.log(`td-core: ${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
