// smoke-hs-core.mjs — 081's "Mixed topics" order and grades 9-12 problems (WM18), in pure Node.
//
//   node Tools/word-problem-warmup-generator/test/smoke-hs-core.mjs
//
// wp-hs.js makes a problem from a seeded rng. This draws 5,000 problems per kind
// (all 20 kinds) and checks every one WITHOUT trusting the generator's answer:
//   - the numbers read back out of the text are exactly `nums`, in order, and are
//     the only digits in the text;
//   - the answer, re-derived here from those numbers by a formula written here
//     for each kind (with BigInt for compound interest), is the problem's value,
//     the answer string is that value with its unit, and the key's working ends
//     in the answer;
//   - two plans meet at a whole number of units, two travellers meet or catch up
//     at a whole number of hours, consecutive integers come out whole, growth
//     and depreciation are whole at every step, and compound interest is rounded
//     to the cent with the rounding said in the question and the key;
//   - no plural noun follows a 1, no money has a stray decimal, nothing says
//     undefined or NaN, two names in a story differ;
//   - the same seed makes the same problems, every kind turns up, and the
//     spot checks come out as written.
// Exits 1 on any failure. HS_FILE / TOPICS_FILE point at other copies of the
// modules (for deliberate-break runs).
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
await import(pathToFileURL(process.env.TOPICS_FILE || path.join(here, '..', 'wp-topics.js')).href);
await import(pathToFileURL(process.env.HS_FILE || path.join(here, '..', 'wp-hs.js')).href);
const T = globalThis.WpTopics;
const H = globalThis.WpHigh;

let passed = 0, failed = 0;
const fails = new Map();
const ok = (c, l) => {
  if (c) { passed++; return true; }
  failed++;
  const key = l.replace(/ seed \d+#\d+/, '').replace(/ \(.*$/, '').slice(0, 120);
  if (!fails.has(key)) { fails.set(key, 1); if (fails.size <= 40) console.log('  FAIL ' + l); }
  return false;
};
const eq = (a, b, l) => ok(a === b, `${l} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);
const same = (a, b, l) => eq(JSON.stringify(a), JSON.stringify(b), l);

/* 081's rng (_shared/rng.js's mulberry32), copied here on purpose. */
function makeRng(seed) {
  let state = seed >>> 0;
  return function () {
    state |= 0; state = (state + 0x6D2B79F5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

console.log('081 — Mixed topics order and grades 9-12 (pure)');

console.log('\nA. mixedOrder');
{
  const ids = T.TOPICS.map(t => t.id);
  ok(typeof T.mixedOrder === 'function', 'WpTopics.mixedOrder exists');
  const starts = new Set();
  for (let seed = 1; seed <= 3000; seed++) {
    const rng = makeRng(seed);
    const first = rng();
    const out = T.mixedOrder(ids, makeRng(seed), 20);
    const start = Math.floor(first * ids.length);
    same(out, Array.from({ length: 20 }, (_, i) => ids[(start + i) % ids.length]), `seed ${seed}#0: goes round the list from the seed's start`);
    starts.add(out[0]);
    /* one draw only: the rng is where a first draw would leave it */
    const r1 = makeRng(seed), r2 = makeRng(seed);
    T.mixedOrder(ids, r1, 20); r2();
    eq(r1(), r2(), `seed ${seed}#1: exactly one draw is taken`);
    same(T.mixedOrder(ids, makeRng(seed), 6).slice().sort(), [...ids].sort(), `seed ${seed}#2: six problems cover each of the six topics once`);
  }
  eq(starts.size, ids.length, 'every topic turns up as the start');
  same(T.mixedOrder(['a', 'b'], makeRng(5), 0), [], 'a count of 0 is empty');
}

const NAMES = ['Maya', 'Ethan', 'Priya', 'Jaden', 'Sofia', 'Marcus', 'Aaliyah', 'Owen', 'Lucia', 'Deshawn', 'Ivy', 'Noah', 'Fatima', 'Caleb', 'Zoe', 'Kenji'];
const ITEMS = ['stickers', 'trading cards', 'marbles', 'baseball cards', 'pencils', 'stamps', 'bracelets', 'comic books', 'seashells', 'granola bars'];
const CTX = { names: NAMES, items: ITEMS };

console.log('\nB. the module');
same(H.TOPICS.map(t => t.id), ['linear', 'plans', 'drt', 'consecutive', 'growth'], 'five topics, in order');
same(H.TOPICS.map(t => t.label), ['Linear models', 'Comparing two plans', 'Distance, rate and time', 'Consecutive integers', 'Growth and decay'], 'with their labels');
for (const t of H.TOPICS) ok(H.KINDS[t.id].length >= 3 && H.KINDS[t.id].length <= 4, `${t.id}: 3 or 4 kinds (${H.KINDS[t.id].length})`);
ok(H.TOPICS.every(t => !T.isTopic(t.id)), 'no id is one of the 6-8 topics');
ok(H.isTopic('growth') && !H.isTopic('ratio') && !H.isTopic('mixed') && !H.isTopic('arithmetic'), 'isTopic knows only its five');

/* ── independent checks ──────────────────────────────────────────────── */
const numsOf = text => (text.match(/\d[\d,]*(?:\.\d+)?/g) || []).map(t => Number(t.replace(/,/g, '')));
const dollars = v => '$' + (Math.round(v * 100) / 100).toLocaleString('en-US', { minimumFractionDigits: Number.isInteger(Math.round(v * 100) / 100) ? 0 : 2, maximumFractionDigits: 2 });
const isInt = v => Number.isInteger(v);

/* BigInt compound balance in cents: P dollars at r% for t years, rounded half up; null on a tie. */
function compoundBig(P, r, t) {
  const num = BigInt(P) * 100n * BigInt(100 + r) ** BigInt(t), den = 100n ** BigInt(t);
  const q = num / den, rem = num - q * den;
  if (rem * 2n === den) return null;
  return Number(rem * 2n > den ? q + 1n : q);
}
/* Whole at every step: value * (100 + pct) / 100, or null. */
function chain(start, pct, t) {
  let v = BigInt(start); const out = [start];
  for (let i = 0; i < t; i++) { const w = v * BigInt(100 + pct); if (w % 100n !== 0n) return null; v = w / 100n; out.push(Number(v)); }
  return out;
}

/* Re-derive each kind: returns { value, answer } from p.nums (and p.text where a kind has variants). */
const DERIVE = {
  'linear-value'(p) { const [A, r, g] = p.nums; return { value: A + r * g, answer: dollars(A + r * g) }; },
  'linear-solve'(p) { const [S, d, T] = p.nums, w = (T - S) / d; ok(isInt(w) && w >= 4, `${p.kind}: whole weeks, 4 or more (${w})`); return { value: w, answer: w + ' weeks' }; },
  'linear-falling'(p) { const [H0, r, t] = p.nums, v = H0 - r * t; ok(v >= 4, `${p.kind}: something is left (${v})`);
    const unit = /candle/.test(p.text) ? ' centimeters' : /fish tank/.test(p.text) ? ' gallons' : '';
    return { value: v, answer: (unit ? String(v) : dollars(v)) + unit }; },
  'linear-rate'(p) { const taxi = /taxi/.test(p.text);
    const [u1, v1, u2, v2] = taxi ? p.nums : [p.nums[1], p.nums[0], p.nums[3], p.nums[2]];
    const r = (v2 - v1) / (u2 - u1); ok(isInt(r) && r >= 2, `${p.kind}: whole rate (${r})`); ok(u2 > u1 && u2 - u1 >= 2, `${p.kind}: readings at least 2 apart`);
    const per = taxi ? dollars(r) + ' per mile' : /pool/.test(p.text) ? r + ' gallons per minute' : r + ' centimeters per week';
    return { value: r, answer: per }; },
  'plans-equal'(p) { const [a, pp, b, q] = p.nums, x = (a - b) / (q - pp); ok(isInt(x) && x >= 2, `${p.kind}: the plans meet at a whole number >= 2 (${x})`); ok(a > b && q > pp, `${p.kind}: the larger fee has the smaller rate`);
    const many = /gym/i.test(p.text) ? 'months' : /kayak/.test(p.text) ? 'hours' : 'posters'; return { value: x, answer: x + ' ' + many }; },
  'plans-cost'(p) { const [a, pp, b, q] = p.nums, x = (a - b) / (q - pp); ok(isInt(x) && x >= 2, `${p.kind}: whole meeting point`); ok(a + pp * x === b + q * x, `${p.kind}: both plans cost the same at it`);
    return { value: b + q * x, answer: dollars(b + q * x) }; },
  'plans-pick'(p) { const [a, pp, b, q, m] = p.nums, x = (a - b) / (q - pp); ok(isInt(x) && m !== x && m >= 2, `${p.kind}: whole meeting point, m differs (${x}, ${m})`);
    const cA = a + pp * m, cB = b + q * m, d = Math.abs(cA - cB), A = cA < cB;
    const nm = /gym/i.test(p.text) ? ['Gym A', 'Gym B'] : /kayak/.test(p.text) ? ['Rental shop A', 'Rental shop B'] : ['Print shop A', 'Print shop B'];
    return { value: d, answer: (A ? nm[0] : nm[1]) + ' is cheaper by ' + dollars(d) }; },
  'plans-savings'(p) { const [a, pp, b, q] = p.nums, x = (a - b) / (q - pp); ok(isInt(x) && x >= 3, `${p.kind}: whole weeks (${x})`); return { value: x, answer: x + ' weeks' }; },
  'drt-meet'(p) { const [D, r1, r2] = p.nums, t = D / (r1 + r2); ok(isInt(t) && t >= 2, `${p.kind}: whole hours (${t})`); return { value: t, answer: t + ' hours' }; },
  'drt-chase'(p) { const one = /an hour later/.test(p.text); const [r1, h, r2] = one ? [p.nums[0], 1, p.nums[1]] : p.nums, t = r1 * h / (r2 - r1);
    ok(isInt(t) && t >= 2 && t <= 6 && r2 <= 75 && r2 - r1 >= 5 && r2 - r1 <= 30 && r1 >= 30 && r1 <= 60 && r1 % 5 === 0 && h >= 1 && h <= 3, `${p.kind}: whole hours to catch up, in range (${r1}, ${h}, ${r2}, ${t})`);
    ok(r1 * (h + t) === r2 * t, `${p.kind}: same distance when the second driver catches up`); ok(!/\b1 hours/.test(p.text), `${p.kind}: no "1 hours"`); return { value: t, answer: t + ' hours' }; },
  'drt-round'(p) { const [r1, r2, T] = p.nums, D = T * r1 * r2 / (r1 + r2); ok(D / r1 + D / r2 <= 8 && r1 >= 30 && r2 >= 30 && r1 <= 70 && r2 <= 70 && r1 % 5 === 0 && r2 % 5 === 0 && D >= 60 && D <= 300 && D % 10 === 0 && isInt(D) && D % r1 === 0 && D % r2 === 0, `${p.kind}: a distance both speeds divide (${D})`); ok(D / r1 + D / r2 === T, `${p.kind}: the two legs add to the time`); return { value: D, answer: D + ' miles' }; },
  'drt-apart'(p) { const [r1, t, D] = p.nums, r2 = D / t - r1; ok(isInt(r2) && r2 >= 30, `${p.kind}: whole second speed (${r2})`); return { value: r2, answer: r2.toLocaleString('en-US') + ' miles per hour' }; },
  'consec-pages'(p) { const [S] = p.nums, n = (S - 1) / 2; ok(isInt(n) && n % 2 === 0, `${p.kind}: the left page is even (${n})`); return { value: n, answer: 'page ' + n }; },
  'consec-three'(p) { const [S] = p.nums, n = (S - 3) / 3; ok(isInt(n), `${p.kind}: whole (${n})`); return { value: n + 2, answer: 'locker ' + (n + 2) }; },
  'consec-houses'(p) { const [S] = p.nums, n = (S - 2) / 2; ok(isInt(n), `${p.kind}: whole (${n})`); ok((n % 2 === 1) === /odd/.test(p.text), `${p.kind}: the parity named is the parity used`); return { value: n + 2, answer: 'house ' + (n + 2) }; },
  'consec-product'(p) { const [P] = p.nums; let n = 0; for (let k = 1; k < 100; k++) if (k * (k + 1) === P) n = k; ok(n >= 5, `${p.kind}: P is a product of consecutive integers`); return { value: n, answer: n + ' and ' + (n + 1) }; },
  'growth-percent'(p) { const [P, r, t] = p.nums, c = chain(P, r, t); ok(c !== null, `${p.kind}: whole at every step`); const v = c ? c[t] : NaN; return { value: v, answer: v.toLocaleString('en-US') + (/town/.test(p.text) ? ' people' : ' followers') }; },
  'growth-depreciation'(p) { const [V, r, t] = p.nums, c = chain(V * 100, -r, t); ok(c !== null, `${p.kind}: whole cents at every step`); const v = c ? c[t] / 100 : NaN; return { value: v, answer: dollars(v) }; },
  'growth-compare'(p) { const [P, r, t] = p.nums, comp = compoundBig(P, r, t); ok(comp !== null, `${p.kind}: no half-cent tie`); ok(/Round only the final balance of account B to the nearest cent/.test(p.text), `${p.kind}: the question says to round`); ok(/rounded to the nearest cent/.test(p.work), `${p.kind}: and so does the key`);
    { let v = P * 100; for (let i = 0; i < t; i++) { const n = v * (100 + r); v = Math.floor(n / 100) + (n % 100 >= 50 ? 1 : 0); } eq(v, comp, `${p.kind}: rounding each year gives the same cents (${P}, ${r}, ${t})`); }
    ok((P * r * t) % 100 === 0, `${p.kind}: simple interest is whole dollars`); const v = (comp - (P + P * r * t / 100) * 100) / 100; return { value: v, answer: dollars(v) }; },
  'growth-halflife'(p) { const [M, h, T] = p.nums, n = T / h; ok(isInt(n) && n >= 2 && n <= 4, `${p.kind}: whole half-lives (${n})`); const v = M / 2 ** n; ok(isInt(v), `${p.kind}: whole amount left (${v})`);
    const unit = /grams of a radioactive/.test(p.text) ? ' grams' : ' milligrams'; return { value: v, answer: v + unit }; }
};

console.log('\nC. 5,000 problems per kind');
const TARGET = 5000;
const counts = {};
for (const t of H.TOPICS) {
  const ids = H.KINDS[t.id].map(k => k.id);
  ids.forEach(i => { counts[i] = 0; });
  for (let seed = 1; Math.min(...ids.map(i => counts[i])) < TARGET && seed < 400000; seed++) {
    const rng = makeRng(seed * 7919 + t.id.length);
    const p = H.make(t.id, rng, CTX);
    counts[p.kind]++;
    if (counts[p.kind] > TARGET) continue;
    const L = `${p.kind} seed ${seed}#c`;
    eq(p.topic, t.id, `${L}: topic`); eq(p.op, 'topic', `${L}: op`);
    ok(ids.includes(p.kind), `${L}: kind belongs to the topic`);
    same(numsOf(p.text), p.nums, `${L}: the numbers in the text are nums, in order (${p.text})`);
    ok(p.nums.every(n => Number.isFinite(n) && n > 0), `${L}: nums are positive numbers`);
    const d = DERIVE[p.kind](p);
    eq(p.value, d.value, `${L}: value re-derived (${p.text})`);
    eq(p.answer, d.answer, `${L}: answer string (${p.text})`);
    const ansNum = p.answer.replace(/,/g, '').match(/\d+(?:\.\d+)?/)[0];
    ok(p.work.replace(/,/g, '').slice(-45).includes(ansNum), `${L}: the working ends in the answer (${p.work})`);
    ok(!/\ba \$(8|11|18)\b/.test(p.text) && !/\b1[nd]\b/.test(p.work), `${L}: article and coefficient read right (${p.text} / ${p.work})`);
    ok(!/undefined|NaN|\[object|null/.test(p.text + p.answer + p.work), `${L}: nothing unfilled`);
    ok(!/(^|[^\d.,$])1 [a-z-]+s\b/.test(p.text), `${L}: no plural after a 1 (${p.text})`);
    ok(!/\$\d[\d,]*\.\d(?!\d)/.test(p.text + p.answer + p.work), `${L}: no money with one decimal`);
    ok(!/\.\d{3}/.test(p.answer), `${L}: no long decimal in the answer`);
    ok(p.text.length < 420, `${L}: the text is not too long (${p.text.length})`);
    ok(/[.?]$/.test(p.text), `${L}: the text ends in a sentence`);
    const names = NAMES.filter(n => p.text.includes(n));
    ok(names.length <= 2, `${L}: at most two names`);
  }
}
for (const [k, n] of Object.entries(counts)) ok(n >= TARGET, `${k}: ${n} draws, at least ${TARGET}`);
eq(Object.keys(counts).length, 20, 'twenty kinds in all');

{
  /* $1,000 at 5% for 3 years is exactly 1157.625, a half cent: the draw never makes it */
  eq(compoundBig(1000, 5, 3), null, 'a half-cent tie is detected here (1000 at 5% for 3 years)');
  let tie = 0;
  for (let seed = 1; seed <= 3000; seed++) { const p = H.make('growth', makeRng(seed), CTX); if (p.kind === 'growth-compare' && compoundBig(p.nums[0], p.nums[1], p.nums[2]) === null) tie++; }
  eq(tie, 0, 'and no growth-compare draw sits on one');
}

console.log('\nD0. variety on a drt sheet');
{
  /* a sheet of six distance-rate-time problems should rarely repeat itself word for word */
  let dup = 0; const N = 2000;
  for (let seed = 1; seed <= N; seed++) {
    const rng = makeRng(seed * 104729);
    const texts = Array.from({ length: 6 }, () => H.make('drt', rng, CTX).text);
    if (new Set(texts).size < 6) dup++;
  }
  ok(dup / N < 0.05, `over ${N} six-problem drt sheets, ${(100 * dup / N).toFixed(2)}% hold two identical problems (limit 5%)`);
  /* and each of the two kinds that were thin has real variety */
  for (const kind of ['drt-chase', 'drt-round']) {
    const seen = new Set();
    for (let seed = 1; seed <= 6000; seed++) { const p = H.make('drt', makeRng(seed), CTX); if (p.kind === kind) seen.add(p.text); }
    ok(seen.size >= 300, `${kind}: ${seen.size} different problems in 6,000 draws (at least 300)`);
  }
}

console.log('\nD. determinism and the rng');
for (const t of H.TOPICS) {
  const a = makeRng(20261220), b = makeRng(20261220);
  same(Array.from({ length: 30 }, () => H.make(t.id, a, CTX)), Array.from({ length: 30 }, () => H.make(t.id, b, CTX)), `${t.id}: the same seed makes the same problems`);
  const c = makeRng(1), d = makeRng(2);
  ok(JSON.stringify(Array.from({ length: 10 }, () => H.make(t.id, c, CTX).text)) !== JSON.stringify(Array.from({ length: 10 }, () => H.make(t.id, d, CTX).text)), `${t.id}: another seed makes other problems`);
}
/* draws: kind, name, item first, so make() with a stub rng takes them in that order */
{
  const seen = [];
  const rng = () => { seen.push(1); return 0.3; };
  H.make('consecutive', rng, CTX);
  ok(seen.length >= 4, 'make() draws the kind, a name, an item, then its own');
}
/* the old topics are untouched: the module did not change WpTopics' draws */
{
  const rng = makeRng(77), a = T.make('ratio', rng, CTX);
  eq(a.kind.length > 0, true, 'WpTopics still makes ratio problems');
}

console.log('\nE. spot checks');
{
  const g = H.build('growth', 'growth-compare', { name: 'Maya', P: 2000, r: 5, t: 3 });
  eq(g.answer, '$15.25', '$2,000 at 5% for 3 years: 2315.25 compound against 2300 simple is $15.25 more');
}
{
  const g = H.build('growth', 'growth-compare', { name: 'Maya', P: 1500, r: 6, t: 3 });
  eq(g.answer, '$16.52', '$1,500 at 6% for 3 years: 1786.524 rounds to 1786.52, against 1770, is $16.52 more');
  ok(/\$1,786\.52 \(rounded to the nearest cent\)/.test(g.work), 'and the key shows the rounded balance');
}
{
  const g = H.build('consecutive', 'consec-product', { name: 'Ivy', n: 12 });
  eq(g.answer, '12 and 13', 'product 156: 12 and 13'); eq(g.nums[0], 156, 'the story gives 156');
  ok(/\(n − 12\)\(n \+ 13\) = 0/.test(g.work), 'factored as (n − 12)(n + 13)');
}
{
  const g = H.build('consecutive', 'consec-pages', { name: 'Ivy', n: 142 });
  eq(g.nums[0], 285, 'pages 142 and 143 sum to 285'); eq(g.answer, 'page 142', 'the smaller page');
}
{
  const g = H.build('consecutive', 'consec-three', { n: 214 });
  eq(g.nums[0], 645, '214 + 215 + 216 = 645'); eq(g.answer, 'locker 216', 'the greatest');
}
{
  const g = H.build('drt', 'drt-round', { name: 'Zoe', D: 120, r1: 40, r2: 60 });
  eq(g.nums[2], 5, '120 miles at 40 and back at 60 takes 5 hours'); eq(g.answer, '120 miles', 'so the lake is 120 miles away');
}
{
  const g = H.build('drt', 'drt-chase', { r1: 40, h: 2, d: 20, t: 4 });
  same(g.nums, [40, 2, 60], 'a truck at 40, a car at 60 two hours later'); eq(g.answer, '4 hours', 'catches it 4 hours after leaving (80 miles ahead, gaining 20 an hour)');
}
{
  const g = H.build('drt', 'drt-meet', { name: 'Ivy', name2: 'Noah', r1: 10, r2: 12, t: 3, D: 66 });
  eq(g.answer, '3 hours', '66 miles at 10 + 12 miles per hour is 3 hours');
}
{
  const g = H.build('plans', 'plans-savings', { name: 'Ivy', name2: 'Noah', p: 10, q: 15, b: 20, a: 70, dq: 5, x: 10 });
  eq(g.answer, '10 weeks', '70 + 10n = 20 + 15n gives n = 10');
}
{
  const c = H.build('linear', 'linear-solve', { name: 'Ivy', fn: x => `${x.S}`, S: 40, d: 15, w: 8, T: 160 });
  eq(c.answer, '8 weeks', '(160 − 40) ÷ 15 = 8');
}

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
