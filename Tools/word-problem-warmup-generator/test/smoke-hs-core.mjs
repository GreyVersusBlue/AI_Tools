// smoke-hs-core.mjs — 081's "Mixed topics" order and grades 9-12 problems (WM18), in pure Node.
//
//   node Tools/word-problem-warmup-generator/test/smoke-hs-core.mjs
//
// Exits 1 on any failure. HS_FILE / TOPICS_FILE point at other copies of the
// modules (for deliberate-break runs).
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
await import(pathToFileURL(process.env.TOPICS_FILE || path.join(here, '..', 'wp-topics.js')).href);
const T = globalThis.WpTopics;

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

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
