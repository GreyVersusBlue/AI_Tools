// wpg-spinner.test.mjs — pure Node. The story spinner's lists and draw
// (wpg-spinner.js, WE18).
//
//   node Tools/writing-prompt-generator/test/wpg-spinner.test.mjs
//
// Holds: four slots of forty phrases each with no duplicates, the band filter,
// locks that hold, no repeat in a slot until its list is exhausted (and none
// straight after the reset), a draw that touches neither its arguments nor
// Math.random, and the content rules (no brands, no stray whitespace).
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(here, '..', '..', '..');
const ctx = vm.createContext({});
ctx.globalThis = ctx;
vm.runInContext(fs.readFileSync(path.join(root, '_shared', 'rng.js'), 'utf8'), ctx);
vm.runInContext(fs.readFileSync(process.env.WPG_SPINNER_FILE || path.join(here, '..', 'wpg-spinner.js'), 'utf8'), ctx);
const S = ctx.WpgSpinner, Rng = ctx.Rng;

let passed = 0, failed = 0;
const fails = [];
const ok = (cond, label) => {
  if (cond) { passed++; return true; }
  failed++; fails.push(label); console.log('  FAIL ' + label); return false;
};
const eq = (a, b, label) => ok(a === b, `${label} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);

console.log('Writing Prompt - story spinner (pure)');

const KEYS = ['character', 'setting', 'problem', 'object'];
eq(JSON.stringify(S.slotKeys()), JSON.stringify(KEYS), 'four slots, in order');
eq(JSON.stringify(S.SLOTS.map((s) => s.label)), JSON.stringify(['Character', 'Setting', 'Problem', 'Object']), 'slot labels');

/* ── the lists ─────────────────────────────────────────────────────────── */
const all = S.lists(['ms', 'hs']);
const msOnly = S.lists(['ms']);
const hsOnly = S.lists(['hs']);
for (const k of KEYS) {
  eq(all[k].length, 40, `${k}: forty phrases for both bands`);
  eq(new Set(all[k]).size, 40, `${k}: no phrase twice`);
  eq(S.DATA[k].both.length + S.DATA[k].ms.length + S.DATA[k].hs.length, 40, `${k}: the three flags add up to forty`);
  ok(S.DATA[k].ms.length >= 5 && S.DATA[k].hs.length >= 5, `${k}: each band has phrases of its own`);
  ok(msOnly[k].length >= 30 && hsOnly[k].length >= 30, `${k}: a single band still has at least thirty`);
  eq(msOnly[k].length, S.DATA[k].both.length + S.DATA[k].ms.length, `${k}: ms is both + ms`);
  eq(hsOnly[k].length, S.DATA[k].both.length + S.DATA[k].hs.length, `${k}: hs is both + hs`);
  ok(S.DATA[k].ms.every((t) => msOnly[k].includes(t) && !hsOnly[k].includes(t)), `${k}: ms-only phrases never reach the hs list`);
  ok(S.DATA[k].hs.every((t) => hsOnly[k].includes(t) && !msOnly[k].includes(t)), `${k}: hs-only phrases never reach the ms list`);
  ok(S.DATA[k].both.every((t) => msOnly[k].includes(t) && hsOnly[k].includes(t)), `${k}: both-band phrases reach both lists`);
  ok(all[k].every((t) => t === t.trim() && t.length >= 8 && t.length <= 60 && !/\s{2}/.test(t)), `${k}: tidy text, 8 to 60 characters`);
  ok(all[k].every((t) => !/^[A-Z]/.test(t)), `${k}: phrases start in lower case so they sit after a label`);
}
eq(JSON.stringify(S.lists([])), JSON.stringify(all), 'no band chosen means every phrase');
eq(JSON.stringify(S.lists(undefined)), JSON.stringify(all), 'no argument means every phrase');
eq(JSON.stringify(S.lists(['hs', 'ms'])), JSON.stringify(all), 'order of the bands does not matter');
{
  const dup = new Set();
  let across = 0;
  for (const k of KEYS) for (const t of all[k]) { if (dup.has(t)) across++; dup.add(t); }
  eq(across, 0, 'no phrase appears in two slots');
  const BAD = /\b(coca|pepsi|nike|disney|marvel|pokemon|pokémon|minecraft|fortnite|roblox|tiktok|youtube|instagram|snapchat|google|apple|amazon|netflix|barbie|lego|mcdonald|starbucks|harry potter|batman|spider-?man|trump|biden|obama|taylor swift|gun|knife|blood|kill|dead|death|drug|alcohol|beer|vape|bomb|weapon)\b/i;
  const flagged = [...dup].filter((t) => BAD.test(t));
  eq(JSON.stringify(flagged), '[]', 'no brand, real person or unsuitable word in any phrase');
}

/* ── spin: locks hold ──────────────────────────────────────────────────── */
{
  const rng = Rng.mulberry32(7);
  const first = S.spin(all, {}, rng, {});
  for (const k of KEYS) ok(all[k].includes(first.slots[k]), `first spin: ${k} comes from its list`);
  const locks = { character: first.slots.character, object: first.slots.object };
  let used = first.used;
  let held = true, moved = false;
  for (let i = 0; i < 60; i++) {
    const r = S.spin(all, locks, rng, used);
    used = r.used;
    if (r.slots.character !== locks.character || r.slots.object !== locks.object) held = false;
    if (r.slots.setting !== first.slots.setting || r.slots.problem !== first.slots.problem) moved = true;
  }
  ok(held, '60 re-spins with two slots locked: the locked phrases never change');
  ok(moved, 'and the unlocked slots do change');
  eq(used.character.length, first.used.character.length, 'a locked slot adds nothing to its used list');
  const allLocked = S.spin(all, Object.assign({}, first.slots), rng, used);
  eq(JSON.stringify(allLocked.slots), JSON.stringify(first.slots), 'all four locked: nothing changes');
  const stray = S.spin(all, { problem: 'a phrase the list does not hold' }, rng, {});
  eq(stray.slots.problem, 'a phrase the list does not hold', 'a lock wins even when a band change drops its phrase');
  eq(stray.used.problem.length, 0, 'and the locked slot records no draw');
}

/* ── spin: no repeats until the list is exhausted ──────────────────────── */
{
  for (const seed of [1, 2, 3, 42, 2026]) {
    const rng = Rng.mulberry32(seed);
    let used = {};
    const seen = { character: [], setting: [], problem: [], object: [] };
    for (let i = 0; i < 40; i++) {
      const r = S.spin(all, {}, rng, used);
      used = r.used;
      for (const k of KEYS) seen[k].push(r.slots[k]);
    }
    for (const k of KEYS) eq(new Set(seen[k]).size, 40, `seed ${seed}: 40 spins show all 40 ${k} phrases once each`);
    // spins 41 to 80: the list starts again, and the first of the new round is never the last of the old
    let wrapOk = true, secondRound = { character: [], setting: [], problem: [], object: [] };
    for (let i = 0; i < 40; i++) {
      const r = S.spin(all, {}, rng, used);
      used = r.used;
      for (const k of KEYS) secondRound[k].push(r.slots[k]);
    }
    for (const k of KEYS) {
      if (secondRound[k][0] === seen[k][39]) wrapOk = false;
      eq(new Set(secondRound[k]).size, 40, `seed ${seed}: the second round of ${k} is a full pass again`);
    }
    ok(wrapOk, `seed ${seed}: the phrase just shown is not handed back at the start of the next round`);
  }
  // a short list: two phrases alternate rather than repeat
  const tiny = { character: ['a', 'b'], setting: ['c'], problem: ['d', 'e', 'f'], object: [] };
  const rng = Rng.mulberry32(5);
  let used = {}, prev = null, alternates = true;
  for (let i = 0; i < 20; i++) {
    const r = S.spin(tiny, {}, rng, used);
    used = r.used;
    if (prev && prev === r.slots.character) alternates = false;
    prev = r.slots.character;
    eq(r.slots.setting, 'c', 'a one-phrase list returns that phrase every time');
    eq(r.slots.object, '', 'an empty list returns an empty slot');
  }
  ok(alternates, 'a two-phrase list never shows the same phrase twice in a row');
}

/* ── spin: purity ──────────────────────────────────────────────────────── */
{
  const lists = S.lists(['ms']);
  const snapshot = JSON.stringify(lists);
  const used = { character: ['a nervous substitute teacher'] };
  const usedSnap = JSON.stringify(used);
  const locks = { setting: 'a lighthouse in a storm' };
  const lockSnap = JSON.stringify(locks);
  const a = S.spin(lists, locks, Rng.mulberry32(99), used);
  const b = S.spin(lists, locks, Rng.mulberry32(99), used);
  eq(JSON.stringify(a), JSON.stringify(b), 'the same seed and state give the same draw');
  eq(JSON.stringify(lists), snapshot, 'spin leaves the lists alone');
  eq(JSON.stringify(used), usedSnap, 'spin leaves the used record alone');
  eq(JSON.stringify(locks), lockSnap, 'spin leaves the locks alone');
  ok(a.used.character.includes('a nervous substitute teacher') && a.used.character.length === 2, 'the used record grows by the draw');
  const realRandom = Math.random;
  let called = 0;
  Math.random = () => { called++; return 0.5; };
  try { S.spin(lists, {}, Rng.mulberry32(3), {}); } finally { Math.random = realRandom; }
  eq(called, 0, 'spin never calls Math.random');
  // the edges of rng(): 0 and just under 1 stay inside the pool
  const lo = S.spin(lists, {}, () => 0, {});
  const hi = S.spin(lists, {}, () => 0.9999999999, {});
  ok(KEYS.every((k) => lists[k].includes(lo.slots[k]) && lists[k].includes(hi.slots[k])), 'rng() of 0 and of almost 1 both land on a phrase');
}

console.log(`\n${passed} passed, ${failed} failed`);
if (failed) { console.log(fails.join('\n')); process.exit(1); }
