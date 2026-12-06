// pl-core.test.mjs — the pure model of 121 Probability Lab (M17), in Node.
//
//   node Tools/probability-lab/test/pl-core.test.mjs   (npm run test:probability-lab-core)
//
// Pins: every device's theoretical numerators sum to its denominator (two dice 36, cards 52) and each
// ratio is the exact one (P(sum 7) = 6/36, P(heads) = 1/2, P(a heart) = 13/52, P(face card) = 12/52);
// the spot checks of the spec (d6 16.7% each, an 8-section spinner 12.5%, face card 23.1%, two dice
// 2.8 ... 16.7 ... 2.8); with a fixed seed run(..., 60000) of each device lands within 1.5 percentage
// points of theory on every outcome, and a 1,000-trial run within 5; the same seed gives the same
// counts and a different seed different ones; run() in pieces equals one run from the same generator;
// normalize() clamps; summary() and sentence() ("After 1,000 trials: 49.6% heads against 50% expected.",
// difference 0.4). Exits 1 on any failure.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
const ctx = {}; ctx.globalThis = ctx; vm.createContext(ctx);
for (const f of ['_shared/rng.js', 'Tools/probability-lab/pl-core.js']) vm.runInContext(fs.readFileSync(path.join(ROOT, f), 'utf8'), ctx);
const P = ctx.ProbLab, Rng = ctx.Rng;

let passed = 0, failed = 0;
const ok = (c, m) => { if (c) passed++; else { failed++; console.log('  FAIL ' + m); } };
const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), `${m} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);

/* every device and option the page offers */
const ALL = [];
for (let s = 2; s <= 12; s++) ALL.push({ kind: 'spinner', sectors: s });
for (const s of [4, 6, 8, 12]) ALL.push({ kind: 'die', sides: s });
ALL.push({ kind: 'coin' }, { kind: 'twodice' });
for (const by of ['suit', 'colour', 'face']) ALL.push({ kind: 'cards', by });
const name = d => JSON.stringify(d);

eq(P.devices().map(d => d.kind), ['spinner', 'die', 'coin', 'twodice', 'cards'], 'five devices, in order');

// 1. numerators sum to the denominator; every outcome has the same denominator
for (const d of ALL) {
  const o = P.outcomes(d);
  const den = o[0].den;
  ok(o.every(x => x.den === den && Number.isInteger(x.num) && x.num > 0), `${name(d)}: one denominator, whole positive numerators`);
  eq(o.reduce((a, x) => a + x.num, 0), den, `${name(d)}: numerators sum to the denominator`);
}
eq(P.outcomes({ kind: 'twodice' }).map(x => x.num), [1, 2, 3, 4, 5, 6, 5, 4, 3, 2, 1], 'two dice: counts 1..6..1');
eq(P.outcomes({ kind: 'twodice' })[0].den, 36, 'two dice: over 36');
eq(P.outcomes({ kind: 'twodice' }).map(x => x.label), ['2', '3', '4', '5', '6', '7', '8', '9', '10', '11', '12'], 'two dice: sums 2 to 12');
eq(P.outcomes({ kind: 'cards', by: 'suit' })[0].den, 52, 'cards: over 52');

// 2. the hand checks the Operator named
const sevens = P.outcomes({ kind: 'twodice' })[5];
eq([sevens.label, sevens.num, sevens.den], ['7', 6, 36], 'P(sum 7) = 6/36');
const heads = P.outcomes({ kind: 'coin' })[0];
eq([heads.label, heads.num, heads.den], ['Heads', 1, 2], 'P(heads) = 1/2');
const hearts = P.outcomes({ kind: 'cards', by: 'suit' })[0];
eq([hearts.label, hearts.num, hearts.den], ['Hearts', 13, 52], 'P(heart) = 13/52');
const faces = P.outcomes({ kind: 'cards', by: 'face' });
eq(faces.map(x => [x.label, x.num]), [['Face card', 12], ['Other card', 40]], 'face card 12/52, other 40/52');
eq(P.outcomes({ kind: 'cards', by: 'colour' }).map(x => [x.label, x.num]), [['Red', 26], ['Black', 26]], 'red 26/52, black 26/52');

// 3. the spec's spot checks, to one decimal
const exp = d => P.summary(P.outcomes(d).map(() => 0), P.outcomes(d)).rows.map(r => r.expected);
eq(exp({ kind: 'twodice' }), [2.8, 5.6, 8.3, 11.1, 13.9, 16.7, 13.9, 11.1, 8.3, 5.6, 2.8], 'two dice expected %');
eq(exp({ kind: 'die', sides: 6 }), [16.7, 16.7, 16.7, 16.7, 16.7, 16.7], 'd6 16.7% each');
eq(exp({ kind: 'spinner', sectors: 8 }), Array(8).fill(12.5), 'spinner with 8 sections 12.5% each');
eq(exp({ kind: 'cards', by: 'face' })[0], 23.1, 'face card 23.1%');
eq(exp({ kind: 'cards', by: 'colour' }), [50, 50], 'card colour 50 and 50');
eq(exp({ kind: 'coin' }), [50, 50], 'coin 50 and 50');

// 4. a seeded 60,000-trial run lands within 1.5 points of theory on every outcome (the spec), and a
//    seeded 1,000-trial run within 5 (the Operator's "lands near theory")
for (const d of ALL) {
  const outs = P.outcomes(d);
  const s = P.summary(P.run(d, 60000, Rng.make(20261205)), outs);
  eq(s.n, 60000, `${name(d)}: 60,000 counted`);
  const worst = Math.max(...s.rows.map(r => Math.abs(r.observed - 100 * outs[s.rows.indexOf(r)].num / outs[0].den)));
  ok(worst <= 1.5, `${name(d)}: 60,000 seeded trials within 1.5 points of theory (worst ${worst.toFixed(2)})`);
  const s1k = P.summary(P.run(d, 1000, Rng.make(121)), outs);
  const worst1k = Math.max(...s1k.rows.map(r => Math.abs(r.diff)));
  ok(worst1k <= 5, `${name(d)}: 1,000 seeded trials within 5 points (worst ${worst1k})`);
}

// 5. the same seed gives the same counts; another seed other counts; pieces equal one run
for (const d of ALL) {
  eq(P.run(d, 500, Rng.make(42)), P.run(d, 500, Rng.make(42)), `${name(d)}: same seed, same counts`);
  const r = Rng.make(7);
  const pieces = P.add(P.add(P.run(d, 1, r), P.run(d, 99, r)), P.run(d, 400, r));
  eq(pieces, P.run(d, 500, Rng.make(7)), `${name(d)}: 1 + 99 + 400 from one generator = 500 at once`);
}
ok(JSON.stringify(P.run({ kind: 'twodice' }, 500, Rng.make(1))) !== JSON.stringify(P.run({ kind: 'twodice' }, 500, Rng.make(2))), 'another seed, other counts');

// 6. draw(): the detail agrees with the outcome
{
  const r = Rng.make(99);
  for (let i = 0; i < 2000; i++) {
    const t = P.draw({ kind: 'twodice' }, r);
    if (t.index !== t.detail.dice[0] + t.detail.dice[1] - 2 || t.detail.sum !== t.index + 2) { ok(false, 'two dice detail ' + JSON.stringify(t)); break; }
  }
  for (const by of ['suit', 'colour', 'face']) {
    let bad = 0;
    for (let i = 0; i < 2000; i++) {
      const t = P.draw({ kind: 'cards', by }, r), d = t.detail;
      const suitIx = P.CARD_SUITS.findIndex(s => s.name === d.suit);
      const want = by === 'suit' ? suitIx : by === 'colour' ? (d.red ? 0 : 1) : (['J', 'Q', 'K'].includes(d.rank) ? 0 : 1);
      if (t.index !== want || !P.CARD_RANKS.includes(d.rank)) bad++;
    }
    eq(bad, 0, `cards by ${by}: the outcome matches the card drawn`);
  }
  const seen = new Set();
  const rr = Rng.make(5);
  for (let i = 0; i < 20000; i++) { const d = P.draw({ kind: 'cards', by: 'suit' }, rr).detail; seen.add(d.rank + d.suit); }
  eq(seen.size, 52, 'all 52 cards can be drawn');
  eq(P.trial({ kind: 'coin' }, () => 0), 0, 'trial: rng 0 is heads');
  eq(P.trial({ kind: 'coin' }, () => 0.999), 1, 'trial: rng near 1 is tails');
  eq(P.trial({ kind: 'spinner', sectors: 12 }, () => 0.999), 11, 'trial: the last sector is reachable');
}

// 7. normalize clamps
eq(P.normalize({ kind: 'spinner', sectors: 40 }), { kind: 'spinner', sectors: 12 }, 'sectors capped at 12');
eq(P.normalize({ kind: 'spinner', sectors: 1 }), { kind: 'spinner', sectors: 2 }, 'sectors at least 2');
eq(P.normalize({ kind: 'spinner', sectors: 'x' }), { kind: 'spinner', sectors: 4 }, 'sectors junk to 4');
eq(P.normalize({ kind: 'die', sides: 10 }), { kind: 'die', sides: 6 }, 'a d10 is not offered: d6');
eq(P.normalize({ kind: 'cards', by: 'rank' }), { kind: 'cards', by: 'suit' }, 'cards by junk: suit');
eq(P.normalize({ kind: 'dragon' }), { kind: 'coin' }, 'an unknown device is the coin');
eq(P.normalize(null), { kind: 'coin' }, 'null is the coin');
eq(P.run({ kind: 'coin' }, -5, Math.random), [0, 0], 'a negative n runs nothing');

// 8. summary and sentence
{
  const outs = P.outcomes({ kind: 'coin' });
  const s = P.summary([496, 504], outs);
  eq(s.n, 1000, 'n');
  eq(s.rows[0], { label: 'Heads', noun: 'heads', count: 496, observed: 49.6, expected: 50, diff: -0.4 }, 'heads row');
  eq(Math.abs(s.rows[0].diff), 0.4, '"49.6% heads against 50% expected" is 0.4 points');
  eq(P.sentence(s, { kind: 'coin' }), 'After 1,000 trials: 49.6% heads against 50% expected.', 'the coin sentence');
  eq(P.sentence(P.summary([0, 0], outs), { kind: 'coin' }), 'No trials yet. Press a Run button.', 'no trials');
  eq(P.summary([0, 0], outs).rows[0].observed, null, 'observed is empty before any trial');
  eq(P.sentence(P.summary([1, 0], outs), { kind: 'coin' }), 'After 1 trial: 100% heads against 50% expected.', 'one trial, singular');
  const td = P.outcomes({ kind: 'twodice' });
  const c = td.map(o => o.num * 10); c[5] = 55;
  eq(P.sentence(P.summary(c, td), { kind: 'twodice' }), 'After 355 trials: 15.5% of rolls with a sum of 7 against 16.7% expected.', 'two dice: the sum of 7');
  const sp = P.outcomes({ kind: 'spinner', sectors: 4 });
  eq(P.sentence(P.summary([25, 25, 31, 19], sp), { kind: 'spinner', sectors: 4 }),
    'After 100 trials: 31% of spins landing on 3 against 25% expected (the furthest from expected, 6 percentage points away).', 'spinner: the furthest from expected, first on a tie');
  eq(P.sentence(P.summary([26, 24, 25, 25], sp), { kind: 'spinner', sectors: 4 }),
    'After 100 trials: 26% of spins landing on 1 against 25% expected (the furthest from expected, 1 percentage point away).', 'one point, singular');
  eq(P.sentence(P.summary([20, 31], P.outcomes({ kind: 'cards', by: 'face' })), { kind: 'cards', by: 'face' }),
    'After 51 trials: 39.2% face cards (J, Q, K) against 23.1% expected.', 'face cards');
  eq([P.fmtPct(50), P.fmtPct(12.5), P.fmtPct(-0.4), P.fmtPct(16.666)], ['50', '12.5', '-0.4', '16.7'], 'fmtPct');
  eq([P.fmtInt(1), P.fmtInt(1000), P.fmtInt(60000), P.fmtInt(1234567)], ['1', '1,000', '60,000', '1,234,567'], 'fmtInt');
  eq(P.add([1, 2], [3, 4]), [4, 6], 'add');
  // the difference always agrees with the two rounded numbers beside it
  const six = P.outcomes({ kind: 'die', sides: 6 });
  const r6 = P.summary([1664, 1668, 1668, 1667, 1667, 1666].map(x => x), six).rows[0];
  eq([r6.observed, r6.expected, r6.diff], [16.6, 16.7, -0.1], '16.6 against 16.7 shows a difference of -0.1, not 0.0');
}

console.log(`pl-core: ${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
