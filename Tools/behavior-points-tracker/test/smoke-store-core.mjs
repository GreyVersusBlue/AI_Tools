// smoke-store-core.mjs — the class store's arithmetic, in pure Node.
//
//   node Tools/behavior-points-tracker/test/smoke-store-core.mjs
//
// store.js (BPStore) is what tells a student what they can afford, so it must:
// add earned points over archived days and today (negatives included), take
// spends off, never show a balance below 0, refuse a spend past the balance
// with a sentence, undo exactly one spend, carry what falls off the end of the
// archive or the spend log so a balance never jumps, list who has reached the
// note-home number, follow a rename, and leave a section that never used the
// store byte for byte as it was. STORE_FILE points the suite at another copy
// of the module (the deliberate-break runs use it). Every name is invented.
// Exits 1 on any failure.
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const file = process.env.STORE_FILE || path.join(here, '..', 'store.js');
await import(pathToFileURL(file).href);
const S = globalThis.BPStore;

let passed = 0, failed = 0;
const ok = (c, l) => { if (c) passed++; else { failed++; console.log('  FAIL ' + l); } };
const eq = (a, b, l) => ok(a === b, `${l} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);
const same = (a, b, l) => eq(JSON.stringify(a), JSON.stringify(b), l);
const J = v => JSON.parse(JSON.stringify(v));

console.log('Class store — earned, spent, balance, notes home');

const row = (name, points) => ({ name, points, pos: 0, neg: 0, goal: null, notes: [] });
const base = () => ({
  name: 'P3',
  points: { Ann: 3, Bo: -2 },
  history: [
    { iso: '2026-03-03', rows: [row('Ann', 6), row('Bo', 1), row('Cy', 4)] },
    { iso: '2026-03-02', rows: [row('Ann', 4), row('Bo', -3)] },
  ],
  rewards: [{ id: 'r1', label: 'Pencil', cost: 5 }, { id: 'r2', label: 'Homework pass', cost: 12 }],
});

// ── earned / balance across archived days and today ─────────────────────────
{
  const s = base();
  eq(S.earned(s, 'Ann'), 13, 'earned: two archived days plus today');
  eq(S.earned(s, 'Bo'), -4, 'earned: negatives take away');
  eq(S.earned(s, 'Cy'), 4, 'earned: archived only, nothing today');
  eq(S.earned(s, 'Dee'), 0, 'earned: nobody on record');
  eq(S.balance(s, 'Bo'), 0, 'balance never below 0');
  eq(S.balance(s, 'Ann'), 13, 'balance with nothing spent');
  ok(S.active(s), 'active with a reward');
  ok(!S.active({}), 'not active with no rewards field');
  ok(!S.active({ rewards: [] }), 'not active with an empty list');
}

// ── spend, refuse, undo ─────────────────────────────────────────────────────
{
  const s = base();
  const a = S.spend(s, 'Ann', 'r1', '2026-03-04', 'sp1');
  ok(a.ok, 'a spend within the balance goes through');
  same(a.entry, { id: 'sp1', name: 'Ann', cost: 5, label: 'Pencil', iso: '2026-03-04' }, 'the entry');
  eq(a.balance, 8, 'balance after the spend');
  eq(S.spent(s, 'Ann'), 5, 'spent');
  const b = S.spend(s, 'Ann', 'r2', '2026-03-04', 'sp2');
  ok(!b.ok, 'a spend past the balance is refused');
  eq(b.reason, 'Ann has 8 points to spend; Homework pass costs 12 points.', 'the refusal says why');
  eq(s.spend.length, 1, 'a refusal records nothing');
  ok(!S.spend(s, 'Ann', 'nope', '2026-03-04', 'sp3').ok, 'an unknown reward is refused');
  ok(!S.spend(s, 'Bo', 'r1', '2026-03-04', 'sp4').ok, 'a student in the red cannot spend');
  S.spend(s, 'Ann', 'r1', '2026-03-04', 'sp5');
  eq(S.balance(s, 'Ann'), 3, 'two spends');
  same(s.spend.map(e => e.id), ['sp5', 'sp1'], 'newest first');
  const u = S.undoSpend(s, 'sp1');
  eq(u && u.id, 'sp1', 'undo returns the entry, even an older one');
  eq(S.balance(s, 'Ann'), 8, 'undo restores the balance');
  eq(S.undoSpend(s, 'sp1'), null, 'undoing twice does nothing');
  // exactly at the balance
  const t = base(); t.points.Ann = 0; t.history = [{ iso: '2026-03-01', rows: [row('Ann', 5)] }];
  ok(S.spend(t, 'Ann', 'r1', '2026-03-04', 'x').ok, 'a spend of exactly the balance goes through');
  eq(S.balance(t, 'Ann'), 0, 'leaving 0');
  // a removed reward does not hand points back
  t.rewards = [];
  eq(S.spent(t, 'Ann'), 5, 'removing a reward keeps what was spent on it');
}

// ── the spend log's limit carries, the archive's limit carries ──────────────
{
  const s = { points: { Ann: 1000 }, history: [], rewards: [{ id: 'r', label: 'Sticker', cost: 1 }] };
  for (let i = 0; i < S.SPEND_LIMIT + 5; i++) S.spend(s, 'Ann', 'r', '2026-03-04', 'e' + i);
  eq(s.spend.length, S.SPEND_LIMIT, 'the log is capped');
  eq(S.spent(s, 'Ann'), S.SPEND_LIMIT + 5, 'what fell off is still spent');
  eq(S.balance(s, 'Ann'), 1000 - S.SPEND_LIMIT - 5, 'so the balance does not jump');
  const f = base();
  const before = S.balance(f, 'Ann');
  const dropped = f.history.splice(1);
  S.foldDays(f, dropped);
  eq(S.balance(f, 'Ann'), before, 'a dropped day is carried');
  eq(S.earned(f, 'Bo'), -4, 'a dropped negative day is carried too');
  const off = { points: {}, history: [] };
  S.foldDays(off, [{ rows: [row('Ann', 4)] }]);
  ok(!('storeCarry' in off), 'a section without a store carries nothing and gains no field');
}

// ── notes home ──────────────────────────────────────────────────────────────
{
  const s = base();
  same(S.notesDue(s, ['Ann', 'Bo', 'Cy']), [], 'off when noteHomeAt is absent');
  s.noteHomeAt = 10;
  same(S.notesDue(s, ['Ann', 'Bo', 'Cy']), [{ name: 'Ann', earned: 13 }], 'who has reached it');
  S.spend(s, 'Ann', 'r1', '2026-03-04', 'z');
  same(S.notesDue(s, ['Ann']), [{ name: 'Ann', earned: 13 }], 'spending does not take a note home away');
  S.markNote(s, 'Ann', '2026-03-04');
  same(S.notesDue(s, ['Ann']), [], 'marked sent');
  same(s.noteHome, { Ann: '2026-03-04' }, 'the mark');
  S.unmarkNote(s, 'Ann');
  eq(S.notesDue(s, ['Ann']).length, 1, 'unmarked');
  s.noteHomeAt = 0;
  same(S.notesDue(s, ['Ann']), [], '0 is off');
}

// ── rename ──────────────────────────────────────────────────────────────────
{
  const s = base();
  S.spend(s, 'Ann', 'r1', '2026-03-04', 'q');
  S.markNote(s, 'Ann', '2026-03-04');
  S.rename(s, 'Ann', 'Anna');
  eq(s.spend[0].name, 'Anna', 'a spend follows a rename');
  ok(s.noteHome.Anna === '2026-03-04' && !('Ann' in s.noteHome), 'so does the mark');
  const t = base();
  S.spend(t, 'Ann', 'r1', '2026-03-04', 'q1');
  t.points.Cy = 20; S.spend(t, 'Cy', 'r1', '2026-03-04', 'q2');
  S.rename(t, 'Ann', 'Cy');
  eq(t.spend.filter(e => e.name === 'Ann').length, 1, 'a rename onto a name with spends of its own moves nothing');
}

// ── normalize: absent stays absent; junk is cleaned ─────────────────────────
{
  const plain = { name: 'P3', points: { Ann: 1 }, history: [], log: [] };
  const before = JSON.stringify(plain);
  S.normalize(plain);
  eq(JSON.stringify(plain), before, 'a section that never used the store is byte for byte the same');
  const junk = {
    rewards: [{ id: 'a', label: '  Pencil  ', cost: '5' }, { id: 'a', label: 'dup', cost: 1 }, { id: '', cost: 3 }, null,
      { id: 'b', label: 'x'.repeat(80), cost: 0 }, { id: 'c', label: '', cost: 99999 }],
    spend: [{ id: 's', name: 'Ann', cost: 2, label: 'Pencil', iso: '2026-03-04' }, { id: 't', name: 'Bo', cost: -1 }, 'junk'],
    noteHomeAt: '-4', noteHome: { Ann: '2026-03-04', Bo: 7 }, storeCarry: { earned: { Ann: 'x', Bo: 3 } }
  };
  S.normalize(junk);
  same(junk.rewards, [{ id: 'a', label: 'Pencil', cost: 5 }, { id: 'b', label: 'x'.repeat(S.LABEL_MAX), cost: 1 }, { id: 'c', label: 'Reward', cost: S.COST_MAX }], 'rewards cleaned');
  same(junk.spend.map(e => e.id), ['s'], 'spends cleaned');
  eq(junk.noteHomeAt, 0, 'a negative note-home number is off');
  same(junk.noteHome, { Ann: '2026-03-04' }, 'marks cleaned');
  same(junk.storeCarry, { earned: { Bo: 3 }, spent: {} }, 'carry cleaned');
  const many = { rewards: Array.from({ length: 20 }, (_, i) => ({ id: 'r' + i, label: 'R' + i, cost: 1 })) };
  S.normalize(many);
  eq(many.rewards.length, S.MAX_REWARDS, 'at most twelve rewards');
  const again = J(junk); S.normalize(again);
  same(again, junk, 'normalize is idempotent');
}

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
