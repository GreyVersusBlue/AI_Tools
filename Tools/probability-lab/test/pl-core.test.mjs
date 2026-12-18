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

// WM06 added two devices after the five (a deliberate edit of the old "five devices" pin)
eq(P.devices().map(d => d.kind), ['spinner', 'die', 'coin', 'twodice', 'cards', 'wspinner', 'bag'], 'five devices, then the custom spinner and the bag, in order');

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


// 9. WM06 -------------------------------------------------------------------------------------
// 9a. the old devices' seeded runs are what they were before WM06 (counts taken from main at 0099014c)
{
  const GOLD = [
    [{ kind: 'coin' }, [489, 511]],
    [{ kind: 'spinner', sectors: 5 }, [202, 190, 196, 216, 196]],
    [{ kind: 'die', sides: 12 }, [76, 86, 89, 73, 88, 77, 82, 85, 92, 88, 86, 78]],
    [{ kind: 'twodice' }, [23, 52, 77, 109, 150, 156, 135, 133, 82, 55, 28]],
    [{ kind: 'cards', by: 'suit' }, [251, 238, 259, 252]],
    [{ kind: 'cards', by: 'colour' }, [489, 511]],
    [{ kind: 'cards', by: 'face' }, [237, 763]],
  ];
  for (const [d, want] of GOLD) eq(P.run(d, 1000, Rng.make(121)), want, `${name(d)}: seeded run of 1,000 (seed 121) is unchanged`);
  eq(P.normalize({ kind: 'cards', by: 'rank', replace: true }), { kind: 'cards', by: 'suit' }, 'cards with replace: true normalise to the old shape');
  eq(P.deck({ kind: 'cards', by: 'suit' }), null, 'cards put back need no deck');
  eq(P.deck({ kind: 'coin' }), null, 'a coin needs no deck');
}

// exact rational arithmetic (BigInt) for the probability checks
const gcd = (a, b) => (b === 0n ? (a < 0n ? -a : a) : gcd(b, a % b));
const frac = (n, d) => { n = BigInt(n); d = BigInt(d); const g = gcd(n, d) || 1n; return { n: n / g, d: d / g }; };
const fadd = (x, y) => frac(x.n * y.d + y.n * x.d, x.d * y.d);
const fmul = (x, y) => frac(x.n * y.n, x.d * y.d);
const fstr = x => `${x.n}/${x.d}`;

// 9b. outcomes of the new devices are exact ratios
{
  const o = P.outcomes({ kind: 'wspinner', sections: [{ label: 'Red', parts: 3 }, { label: 'Blue', parts: 1 }] });
  eq(o.map(x => [x.label, x.num, x.den]), [['Red', 3, 4], ['Blue', 1, 4]], 'custom spinner Red 3, Blue 1: 3/4 and 1/4');
  eq(P.summary([0, 0], o).rows.map(r => r.expected), [75, 25], 'and 75% and 25%');
  const b = P.outcomes({ kind: 'bag', colours: [{ label: 'Red', count: 6 }, { label: 'Green', count: 3 }, { label: 'Gold', count: 1 }] });
  eq(b.map(x => [x.label, x.num, x.den]), [['Red', 6, 10], ['Green', 3, 10], ['Gold', 1, 10]], 'bag 6/3/1: over 10');
  const z = P.outcomes({ kind: 'bag', colours: [{ label: 'A', count: 5 }, { label: 'B', count: 0 }, { label: 'C', count: 5 }] });
  eq(z.map(x => x.num), [5, 0, 5], 'a colour with no marbles has chance 0/10');
  ok(P.devices().length === 7, 'seven devices');
}

// 9c. the weighted spinner: 3:1 over 100,000 seeded trials is within 1 point of 75%
{
  const d = { kind: 'wspinner', sections: [{ label: 'Red', parts: 3 }, { label: 'Blue', parts: 1 }] };
  const c = P.run(d, 100000, Rng.make(20261218));
  eq(c[0] + c[1], 100000, '100,000 counted');
  const red = 100 * c[0] / 100000;
  ok(Math.abs(red - 75) <= 1, `weighted spinner 3:1: Red ${red}% within 1 point of 75%`);
  // every weighted outcome reachable at its edges: parts 3 and 1 with rng at the cell borders
  eq([0, 0.2499, 0.25, 0.4999, 0.5, 0.7499, 0.75, 0.9999].map(r => P.trial(d, () => r)), [0, 0, 0, 0, 0, 0, 1, 1], 'the 3:1 spinner: rng 0-0.7499 is Red, 0.75 and up is Blue');
  const d2 = { kind: 'wspinner', sections: [{ label: 'A', parts: 2 }, { label: 'B', parts: 5 }, { label: 'C', parts: 12 }] };
  const c2 = P.run(d2, 100000, Rng.make(5)), o2 = P.outcomes(d2);
  c2.forEach((n, i) => ok(Math.abs(100 * n / 100000 - 100 * o2[i].num / o2[i].den) <= 1, `2:5:12 spinner section ${i} within 1 point`));
  const t = P.draw(d, () => 0.9);
  eq([t.index, t.detail.label, t.detail.sector], [1, 'Blue', 2], 'the detail names the section');
  // weighted bag with replacement
  const bg = { kind: 'bag', colours: [{ label: 'Red', count: 6 }, { label: 'Blue', count: 4 }], replace: true };
  const cb = P.run(bg, 100000, Rng.make(3));
  ok(Math.abs(100 * cb[0] / 100000 - 60) <= 1, 'bag put back: 6 of 10 red is 60% within 1 point');
}

// 9d. without replacement: every full cycle uses each marble exactly once, refilling is reported
{
  const bag = { kind: 'bag', replace: false, colours: [{ label: 'R', count: 4 }, { label: 'G', count: 3 }, { label: 'B', count: 2 }, { label: 'Y', count: 1 }] };
  const dk = P.deck(bag);
  eq([dk.length, dk.filter(x => x === 0).length, dk.filter(x => x === 3).length], [10, 4, 1], 'a bag of 10 starts as 10 marbles');
  const r = Rng.make(2026);
  let allExact = true, refills = [], leftOk = true;
  for (let cycle = 0; cycle < 200; cycle++) {
    const got = [0, 0, 0, 0];
    for (let k = 0; k < 10; k++) {
      const t = P.draw(bag, r, dk);
      got[t.index]++;
      if (t.refilled) refills.push(cycle * 10 + k);
      if (t.left !== 9 - k) leftOk = false;
    }
    if (JSON.stringify(got) !== '[4,3,2,1]') allExact = false;
  }
  ok(allExact, 'bag of 10 without replacement: every 10 draws take exactly 4 R, 3 G, 2 B, 1 Y (200 cycles)');
  ok(leftOk, 'left counts down 9, 8, ... 0 each cycle');
  eq(refills.length, 199, 'refilled is reported once per cycle after the first');
  ok(refills.every((x, i) => x === (i + 1) * 10), 'and on the first draw of each new cycle only');
  eq(dk.length, 0, 'the deck is empty after a whole number of cycles (refill happens at the next draw)');
  // run() threads one deck, so pieces equal the whole
  const rr = Rng.make(11);
  const d1 = P.deck(bag);
  const pieces = P.add(P.add(P.run(bag, 3, rr, d1), P.run(bag, 7, rr, d1)), P.run(bag, 10, rr, d1));
  eq(pieces, [8, 6, 4, 2], '3 + 7 + 10 draws from one deck = two full bags');
  // a run without a deck given makes its own
  eq(P.run(bag, 10, Rng.make(1)), [4, 3, 2, 1], 'run() with no deck still draws without replacement');
  // a 52-card deck: every 52 draws are each card once (suit counts 13 each, colour 26, face 12/40)
  for (const [by, want] of [['suit', [13, 13, 13, 13]], ['colour', [26, 26]], ['face', [12, 40]]]) {
    const cards = { kind: 'cards', by, replace: false };
    const ck = P.deck(cards), seen = new Set(), rc = Rng.make(77);
    for (let k = 0; k < 52; k++) { const t = P.draw(cards, rc, ck); seen.add(t.detail.rank + t.detail.suit); }
    eq(seen.size, 52, `cards by ${by}: 52 draws are 52 different cards`);
    eq(P.run(cards, 104, Rng.make(8)), want.map(x => x * 2), `cards by ${by}: 104 draws are exactly two decks' worth`);
  }
  // with replacement the same device can draw a repeat; a deck is ignored
  const back = { ...bag, replace: true };
  eq(P.deck(back), null, 'put back: no deck');
  eq(P.run(back, 10, Rng.make(1)).reduce((a, b) => a + b, 0), 10, 'put back still counts 10');
  let threw = false; try { P.draw(bag, Math.random); } catch (e) { threw = true; }
  ok(threw, 'a draw without replacement that is given no deck says so');
}

// 9e. exact probabilities by walking EVERY possible choice (BigInt rationals)
{
  // bag R3 G2 B1 (6 marbles), draw 3 without replacement. A scripted rng takes position path[k] each draw.
  const bag = { kind: 'bag', replace: false, colours: [{ label: 'R', count: 3 }, { label: 'G', count: 2 }, { label: 'B', count: 1 }] };
  const total = 6, k = 3;
  const seqProb = new Map();          // colour sequence -> exact probability, summed over equally likely choices
  let E = frac(0, 1);                 // expected number of reds in the k draws
  const choices = (len) => Array.from({ length: len }, (_, i) => i);
  const walk = (path) => {
    if (path.length === k) {
      const dk = P.deck(bag); let i = 0; const seq = [];
      const rng = () => (path[i++] + 0.5) / dk.length;
      for (let j = 0; j < k; j++) seq.push(P.draw(bag, rng, dk).index);
      let p = frac(1, 1);
      for (let j = 0; j < k; j++) p = fmul(p, frac(1, total - j));    // each position choice is 1/(len)
      const key = seq.join('');
      seqProb.set(key, fadd(seqProb.get(key) || frac(0, 1), p));
      E = fadd(E, fmul(p, frac(seq.filter(x => x === 0).length, 1)));
      return;
    }
    for (const c of choices(total - path.length)) walk(path.concat(c));
  };
  walk([]);
  // closed form: P(sequence) = product of (what is left of that colour) / (what is left in the bag)
  const counts0 = [3, 2, 1];
  let sumP = frac(0, 1), allMatch = true;
  for (const [key, p] of seqProb) {
    const left = counts0.slice(); let q = frac(1, 1);
    key.split('').forEach((ch, j) => { q = fmul(q, frac(left[+ch], total - j)); left[+ch]--; });
    if (fstr(q) !== fstr(p)) { allMatch = false; console.log('  sequence ' + key + ' model ' + fstr(p) + ' exact ' + fstr(q)); }
    sumP = fadd(sumP, p);
  }
  ok(allMatch, 'every colour sequence of 3 draws has exactly the hypergeometric probability');
  eq(fstr(sumP), '1/1', 'the sequence probabilities add to exactly 1');
  eq(fstr(E), '3/2', 'expected reds in 3 draws from R3 G2 B1 is exactly 3 x 3/6 = 3/2');
  // a draw's chance does not depend on its place in the line: P(red) is 1/2 on the 1st, 2nd and 3rd draw
  for (let pos = 0; pos < k; pos++) {
    let m = frac(0, 1);
    for (const [key, p] of seqProb) if (key[pos] === '0') m = fadd(m, p);
    eq(fstr(m), '1/2', `P(red on draw ${pos + 1}) is exactly 1/2`);
  }
  eq(fstr(seqProb.get('002')), '1/20', 'P(red, red, blue) = 3/6 x 2/5 x 1/4 = 1/20');
}

// 9f. normalize clamps the new devices
{
  const w = (sections) => P.normalize({ kind: 'wspinner', sections }).sections;
  eq(P.normalize({ kind: 'wspinner' }).sections, P.WSPINNER_DEFAULT, 'no sections: the default Red 3, Blue 1');
  eq(w([{ label: 'A', parts: 1 }]), P.WSPINNER_DEFAULT, 'one section is not a spinner: the default');
  eq(w('junk'), P.WSPINNER_DEFAULT, 'junk sections: the default');
  eq(w(Array.from({ length: 12 }, (_, i) => ({ label: 'S' + i, parts: 1 }))).length, 8, 'at most 8 sections');
  eq(w([{ label: 'A', parts: 0 }, { label: 'B', parts: 99 }]).map(x => x.parts), [1, 12], 'parts clamp to 1-12');
  eq(w([{ label: 'A', parts: 2.6 }, { label: 'B', parts: 'x' }]).map(x => x.parts), [3, 1], 'parts round; junk is 1');
  eq(w([{ label: '  Red  ', parts: 1 }, { label: 'red', parts: 1 }, { label: 'RED', parts: 1 }]).map(x => x.label), ['Red', 'red 2', 'RED 3'], 'labels trimmed; repeats (any case) made different');
  eq(w([{ label: '', parts: 1 }, { label: '   ', parts: 1 }]).map(x => x.label), ['Section 1', 'Section 2'], 'blank labels named for their place');
  const long = 'abcdefghijklmnopqrstuvwxyz';
  eq(w([{ label: long, parts: 1 }, { label: long, parts: 1 }]).map(x => x.label), [long.slice(0, 20), long.slice(0, 18) + ' 2'], 'labels at most 20 characters, repeats still fit');
  ok(w([{ label: long + long + long, parts: 1 }, { label: long, parts: 1 }]).every(x => x.label.length <= 20), 'no label over 20');
  eq(w([null, 5]).map(x => x.parts), [1, 1], 'non-object rows become 1 part');
  eq(w([{ label: '<b>x</b>', parts: 1 }, { label: 'y', parts: 1 }])[0].label, '<b>x</b>', 'a label is kept as plain text');

  const c = (colours, replace) => P.normalize({ kind: 'bag', colours, replace });
  eq(c(undefined).colours, P.BAG_DEFAULT, 'no colours: the default Red 6, Blue 4');
  eq(c([{ label: 'A', count: 3 }]).colours, P.BAG_DEFAULT, 'one colour is not a bag: the default');
  eq(c(Array.from({ length: 9 }, (_, i) => ({ label: 'C' + i, count: 1 }))).colours.length, 6, 'at most 6 colours');
  eq(c([{ label: 'A', count: -4 }, { label: 'B', count: 3 }, { label: 'C', count: 2 }]).colours.map(x => x.count), [0, 3, 2], 'a negative count is 0 (two others are present)');
  eq(c([{ label: 'A', count: 0 }, { label: 'B', count: 0 }, { label: 'C', count: 5 }]).colours.map(x => x.count), [1, 0, 5], 'two present: zero counts are raised from the first');
  eq(c([{ label: 'A', count: 0 }, { label: 'B', count: 0 }]).colours.map(x => x.count), [1, 1], 'all zero: two marbles');
  eq(c([{ label: 'A', count: 400 }, { label: 'B', count: 2 }]).colours.map(x => x.count), [98, 2], 'a count over 100 is capped, then the bag total at 100');
  const big = c([{ label: 'A', count: 60 }, { label: 'B', count: 60 }, { label: 'C', count: 60 }]).colours.map(x => x.count);
  eq(big.reduce((a, b) => a + b, 0), 100, 'a bag of more than 100 is cut to 100 total');
  ok(big.every(x => x >= 1), 'without emptying a colour');
  eq(c([{ label: 'A', count: 1 }, { label: 'B', count: 1 }], undefined).replace, true, 'put back by default');
  eq(c([{ label: 'A', count: 1 }, { label: 'B', count: 1 }], false).replace, false, 'put back off is kept');
  eq(c([{ label: 'A', count: 1 }, { label: 'B', count: 1 }], 'no').replace, true, 'junk is put back (the old behaviour)');
  eq(P.normalize({ kind: 'cards', by: 'face', replace: false }), { kind: 'cards', by: 'face', replace: false }, 'cards not put back keep the flag');
  const once = P.normalize({ kind: 'bag', colours: [{ label: 'A', count: 400 }, { label: 'A', count: 0 }], replace: false });
  eq(P.normalize(once), once, 'normalizing twice changes nothing');
}

console.log(`pl-core: ${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
