// fll-sort.test.mjs — fll-sort.js of 133 Figurative Language Lab (E15 part 2), pure Node.
//
//   node Tools/figurative-language-lab/test/fll-sort.test.mjs   (npm run test:figurative-sort)
//
// Pins: mix() puts the 120 rows in round-robin device order (the first ten are the ten devices in
// teaching order, no two neighbours share a device while two devices are left, bank order kept
// within a device, every row once), and handles a filtered or uneven list and an unknown device;
// deal() gives at most n cards, only of the chosen devices, no repeats, at least one per chosen
// device, all of a short pool, and over many seeded rounds every row of the pool turns up and the
// order differs; check() counts right, wrong and unplaced; examples() gives grade-6 built-ins first,
// tops up by grade and then with own rows, and never a row outside the list it was given.
// Seeded rng here (a pure suite may). Each property is also run against a broken copy (mutants).
// Exits 1 on any failure.
import fs from 'node:fs';
import vm from 'node:vm';

function load() {
  const ctx = {}; ctx.globalThis = ctx; vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(new URL('../fll-bank.js', import.meta.url), 'utf8'), ctx);
  vm.runInContext(fs.readFileSync(new URL('../fll-sort.js', import.meta.url), 'utf8'), ctx);
  return ctx;
}
const { FllBank: B, FllSort: S } = load();

let passed = 0, failed = 0;
const ok = (c, m) => { if (c) { passed++; return true; } failed++; console.log('  FAIL ' + m); return false; };
const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), `${m} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);
const rng = seed => () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };

// The pins below are the original bank (rows b0 to b119, the first ten devices); WE06's rows are checked at the end.
const ALL = B.rows();
const ROWS = ALL.slice(0, 120);
const KEYS = B.DEVICES.slice(0, 10).map(d => d.key);

// ---- mix ----
function mixProps(mix, label) {
  const m = mix(ROWS, KEYS);
  const bad = [];
  if (m.length !== 120 || new Set(m.map(r => r.id)).size !== 120) bad.push('every row once');
  if (JSON.stringify(m.slice(0, 10).map(r => r.device)) !== JSON.stringify(KEYS)) bad.push('the first ten are the ten devices in order');
  if (m.slice(0, 8).some(r => r.device === 'simile' && r !== m[0])) bad.push('one simile in the first eight');
  for (let i = 1; i < m.length; i++) if (m[i].device === m[i - 1].device) { bad.push('neighbours share a device at ' + i); break; }
  for (const k of KEYS) {
    const mine = m.filter(r => r.device === k).map(r => r.id);
    if (JSON.stringify(mine) !== JSON.stringify(ROWS.filter(r => r.device === k).map(r => r.id))) bad.push(k + ' keeps bank order');
  }
  if (label) return bad;
  eq(bad, [], 'mix: every row once, the first ten the ten devices in order, no two neighbours alike, bank order within a device');
  return bad;
}
mixProps(S.mix);
eq(S.mix(ROWS, KEYS).slice(0, 8).map(r => r.id), ['b0', 'b12', 'b24', 'b36', 'b48', 'b60', 'b72', 'b84'], 'mix: the default eight are the first row of eight devices');
{
  const g8 = ROWS.filter(r => r.grade === 8);
  eq(S.mix(g8, KEYS).slice(0, 10).map(r => r.device), KEYS, 'mix: a grade filter keeps the round robin');
  const uneven = ROWS.filter(r => r.device === 'simile' || (r.device === 'idiom' && r.grade === 6));
  eq(S.mix(uneven, KEYS).map(r => r.device).join(' '), 'simile idiom simile idiom simile idiom simile idiom ' + Array(8).fill('simile').join(' '), 'mix: an uneven list runs the short device out, then the rest in order');
  const own = { id: 'm1', device: 'nope', sentence: 'x' };
  eq(S.mix([own, ROWS[0]], KEYS).map(r => r.id), ['b0', 'm1'], 'mix: a device not in the keys comes after');
  eq(S.mix([], KEYS), [], 'mix: an empty list');
  const copy = ROWS.slice(); S.mix(copy, KEYS); eq(copy.map(r => r.id), ROWS.map(r => r.id), 'mix does not change its argument');
}
// mutant: bank order instead of round robin
ok(mixProps(list => list.slice(), true).length > 0, 'mutant: bank order is caught by the mix properties');
ok(mixProps((list, keys) => S.mix(list, keys.slice().reverse()), true).length > 0, 'mutant: the wrong device order is caught');

// ---- deal ----
function dealProps(deal, label) {
  const bad = [];
  const sets = [['simile', 'metaphor', 'personification', 'hyperbole'], ['idiom', 'oxymoron', 'imagery'], ['alliteration', 'onomatopoeia', 'understatement', 'simile']];
  let r = rng(7);
  for (const devs of sets) for (const n of [6, 7, 8]) for (let round = 0; round < 40; round++) {
    const cards = deal(ROWS, devs, n, r);
    if (cards.length !== n) { bad.push(`${devs}: ${n} cards (${cards.length})`); break; }
    if (cards.some(c => !devs.includes(c.device))) { bad.push(`${devs}: a card outside the chosen devices`); break; }
    if (new Set(cards.map(c => c.id)).size !== cards.length) { bad.push(`${devs}: a repeated card`); break; }
    if (devs.some(k => !cards.some(c => c.device === k))) { bad.push(`${devs}: a column with no card`); break; }
  }
  // every row of a pool turns up over many rounds, and the order is not fixed
  r = rng(11);
  const devs = ['simile', 'metaphor', 'personification', 'hyperbole'];
  const seen = new Set(), firsts = new Set();
  for (let i = 0; i < 200; i++) { const c = deal(ROWS, devs, 8, r); c.forEach(x => seen.add(x.id)); firsts.add(c[0].id); }
  if (seen.size !== 48) bad.push(`every row of the pool turns up (${seen.size} of 48)`);
  if (firsts.size < 10) bad.push(`the first card varies (${firsts.size})`);
  // a short pool
  const short = ROWS.filter(x => ['simile', 'metaphor', 'oxymoron'].includes(x.device) && x.grade === 6).slice(0, 5);
  const c = deal(short, ['simile', 'metaphor', 'oxymoron'], 8, rng(3));
  if (c.length !== 5) bad.push('a short pool deals all it has (' + c.length + ')');
  if (deal(ROWS, ['simile'], 0, rng(1)).length !== 0) bad.push('n = 0 deals nothing');
  if (label) return bad;
  eq(bad, [], 'deal: n cards of the chosen devices, no repeats, one or more per column, the whole pool reachable, a short pool dealt whole');
  return bad;
}
dealProps(S.deal);
ok(dealProps((list, devs, n, r) => S.shuffle(list.filter(x => devs.includes(x.device)), r).slice(0, n), true).length > 0, 'mutant: a deal that may leave a column empty is caught');
ok(dealProps((list, devs, n, r) => S.deal(list, devs, n, r).concat(S.deal(list, devs, 1, r)).slice(-n), true).length > 0, 'mutant: a deal that may repeat a card is caught');
ok(dealProps((list, devs, n) => list.filter(x => devs.includes(x.device)).slice(0, n), true).length > 0, 'mutant: a fixed deal is caught');

// ---- check ----
{
  const cards = [{ id: 'a', device: 'simile' }, { id: 'b', device: 'metaphor' }, { id: 'c', device: 'idiom' }, { id: 'd', device: 'idiom' }];
  const res = S.check(cards, { a: 'simile', b: 'simile', d: 'idiom' });
  eq(res.marks, { a: 'right', b: 'wrong', c: 'unplaced', d: 'right' }, 'check: each card right, wrong or unplaced');
  eq([res.right, res.wrong, res.unplaced, res.total], [2, 1, 1, 4], 'check: the counts');
  eq(S.check(cards, {}).unplaced, 4, 'check: nothing placed');
  eq(S.check([], {}).total, 0, 'check: no cards');
}

// ---- examples ----
{
  for (const k of KEYS) {
    const ex = S.examples(ROWS, k, 2);
    eq(ex.map(r => [r.device, r.grade]), [[k, 6], [k, 6]], `examples: ${k} gets two grade-6 rows`);
    eq(ex.map(r => r.id), ROWS.filter(r => r.device === k && r.grade === 6).slice(0, 2).map(r => r.id), `examples: ${k}, the first two in bank order`);
  }
  const g6sim = ROWS.filter(r => r.device === 'simile' && r.grade === 6).map(r => r.id);
  const lessHidden = ROWS.filter(r => r.id !== g6sim[0] && r.id !== g6sim[1] && r.id !== g6sim[2]);
  eq(S.examples(lessHidden, 'simile', 2).map(r => r.id), [g6sim[3], ROWS.find(r => r.device === 'simile' && r.grade === 7).id], 'examples: a hidden row is not used, and a grade-7 row tops up');
  const noBuilt = [{ id: 'm1', device: 'simile', mine: true, sentence: 'x' }];
  eq(S.examples(noBuilt, 'simile', 2).map(r => r.id), ['m1'], 'examples: the teacher\'s own row tops up last');
  eq(S.examples([], 'simile', 2), [], 'examples: nothing to show');
}

// ---- WE06: the 25 devices and the grade 9 and 11 rows ----
{
  const ALLKEYS = B.DEVICES.map(d => d.key);
  const rhet = B.devices('rhetoric').map(d => d.key);
  const m = S.mix(ALL.filter(r => rhet.includes(r.device)), rhet);
  eq(m.slice(0, 4).map(r => r.device), rhet, 'mix: the first four of the rhetoric set are its four devices');
  eq(m.length, 48, 'mix: forty-eight rhetoric rows');
  eq(S.mix(ALL, ALLKEYS).slice(0, 25).map(r => r.device), ALLKEYS, 'mix: the first 25 are the 25 devices in order');
  for (const k of ALLKEYS) {
    const ex = S.examples(ALL, k, 2);
    const lowest = Math.min(...ALL.filter(r => r.device === k).map(r => r.grade));
    eq(ex.map(r => r.grade), [lowest, lowest], `examples: ${k} gets its two lowest-grade rows`);
    eq(ex.map(r => r.id), ALL.filter(r => r.device === k && r.grade === lowest).slice(0, 2).map(r => r.id), `examples: ${k}, the first two in bank order`);
  }
  const hid = ALL.filter(r => r.device === 'pun' && r.grade === 8).slice(0, 3).map(r => r.id);
  eq(S.examples(ALL.filter(r => !hid.includes(r.id)), 'pun', 2).map(r => r.grade), [8, 9], 'examples: with three grade-8 puns hidden, a band 9 row tops up');
  const deck = S.deal(ALL.filter(r => rhet.includes(r.device)), rhet.slice(0, 3), 6, rng(7));
  ok(deck.length === 6 && deck.every(r => rhet.slice(0, 3).includes(r.device)), 'deal: a rhetoric round draws only the chosen rhetoric devices');
  eq(new Set(deck.map(r => r.device)).size, 3, 'deal: every chosen rhetoric device has a card');
}

console.log(`\nfll-sort: ${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
