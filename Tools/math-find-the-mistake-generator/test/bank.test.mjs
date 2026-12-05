// bank.test.mjs — Math "Find the Mistake" (066): the built-in problem bank in
// mftm-bank.js. Pure Node: the file runs in a vm, nothing else is loaded.
//
//   node Tools/math-find-the-mistake-generator/test/bank.test.mjs
//
// What it holds (M07):
//   - ids are b0, b1, b2 ... with no gap and no repeat, and b0-b17 hold exactly
//     the text frozen in _builtin-b0-b17.json (a teacher's switched-off
//     built-ins are stored by id in mftm_disabled_builtins_v1, so an old id
//     never moves and its problem, work, fix and explanation never change);
//   - every category and band is one MftmBank declares, every field is a
//     non-empty string, `fix` differs from `work`, and every built-in names its
//     `misconception`;
//   - no explanation trails off ("...") or says "wrong direction" (the two
//     garbled explanations AI-104 rewrote), no field holds a glyph fraction or
//     an entity outside the short list the bank uses (b2 once shipped
//     `&frac36;`, which HTML does not have), no two problems share a stem, and
//     every problem added after b17 is middle band;
//   - the counts. M07 is built in two parts. COMPLETE below is false while
//     only part 1 (b18-b42) is in: the suite then pins exactly 43 built-ins,
//     36 of them middle. Part 2 (b43-b66) sets COMPLETE = true, which switches
//     on the spec's "Done when": 67 built-ins, 60 middle, and at least 3
//     built-ins in every category.
//   - the audit itself is checked against mutants (a renamed id, an old field
//     changed, a missing misconception, a bad entity, a duplicate stem), each
//     of which must fail it.
//
// Exits 1 on any failure.

import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

// Part 2 of M07 (AI-178) set this to true: b43-b66 are in.
const COMPLETE = true;
const PART1 = { total: 43, middle: 36 };
const FULL = { total: 67, middle: 60, perCategory: 3 };

const HERE = path.dirname(fileURLToPath(import.meta.url));
const BANK_FILE = path.resolve(HERE, '..', 'mftm-bank.js');
const FROZEN = JSON.parse(readFileSync(path.join(HERE, '_builtin-b0-b17.json'), 'utf8'));

let passed = 0, failed = 0;
const fails = [];
const ok = (cond, label) => {
  if (cond) { passed++; return true; }
  failed++; fails.push(label); console.log('  FAIL ' + label); return false;
};

function loadBank() {
  const ctx = {};
  ctx.globalThis = ctx;
  vm.createContext(ctx);
  vm.runInContext(readFileSync(BANK_FILE, 'utf8'), ctx, { filename: 'mftm-bank.js' });
  return ctx.MftmBank;
}

const FIELDS = ['id', 'band', 'category', 'problem', 'work', 'fix', 'explain', 'misconception'];
const OLD_FIELDS = ['id', 'band', 'category', 'problem', 'work', 'fix', 'explain'];
// The entities the bank writes. A new one is added here on purpose, after
// checking HTML has it (the &frac36; lesson).
const ENTITIES = new Set(['minus', 'times', 'divide', 'sup1', 'sup2', 'sup3', '#8308', '#8309', '#8311',
  'middot', 'mdash', 'rsquo', 'pi']);

/** Every problem the bank has, as a list of failure strings (empty = clean). */
function audit(bank) {
  const out = [];
  const cats = new Set(bank.CATEGORIES.map((c) => c.id));
  const bands = new Set(bank.BANDS.map((b) => b.id));
  const B = bank.BUILTIN;
  const seen = new Set();
  const stems = new Map();
  B.forEach((p, i) => {
    const where = p && p.id ? p.id : '#' + i;
    if (!p || p.id !== 'b' + i) out.push(`${where}: id should be b${i} (no gap, no repeat)`);
    if (seen.has(p.id)) out.push(`${where}: id repeated`);
    seen.add(p.id);
    for (const f of FIELDS) {
      if (typeof p[f] !== 'string' || !p[f].trim()) out.push(`${where}: ${f} is empty or not a string`);
    }
    if (!cats.has(p.category)) out.push(`${where}: unknown category ${p.category}`);
    if (!bands.has(p.band)) out.push(`${where}: unknown band ${p.band}`);
    if (p.fix === p.work) out.push(`${where}: fix is the same as work`);
    if (/\.\.\.|…/.test(p.explain || '')) out.push(`${where}: explain trails off with an ellipsis`);
    if (/wrong direction/i.test(p.explain || '')) out.push(`${where}: explain says "wrong direction"`);
    for (const f of FIELDS) {
      const v = String(p[f] || '');
      if (/[½⅓⅔⅚¼¾⅙⅛]/.test(v)) out.push(`${where}.${f}: glyph fraction (write 1/2)`);
      for (const m of v.matchAll(/&([a-zA-Z0-9#]+);/g)) {
        if (!ENTITIES.has(m[1])) out.push(`${where}.${f}: entity &${m[1]}; is not in the bank's list`);
      }
      if (/&(?![a-zA-Z0-9#]+;)/.test(v)) out.push(`${where}.${f}: a bare & (not an entity)`);
      if (/[<>]/.test(v)) out.push(`${where}.${f}: markup in a field`);
    }
    const stem = String(p.problem || '').replace(/\s+/g, ' ').trim().toLowerCase();
    if (stems.has(stem)) out.push(`${where}: same problem as ${stems.get(stem)}`);
    stems.set(stem, p.id);
    if (i > 17 && p.band !== 'middle') out.push(`${where}: a problem added after b17 should be middle band`);
  });
  FROZEN.forEach((old) => {
    const now = B.find((p) => p && p.id === old.id);
    if (!now) { out.push(`${old.id}: missing`); return; }
    for (const f of OLD_FIELDS) {
      if (now[f] !== old[f]) out.push(`${old.id}.${f} changed from the frozen copy`);
    }
  });
  const middle = B.filter((p) => p.band === 'middle').length;
  if (COMPLETE) {
    if (B.length !== FULL.total) out.push(`expected ${FULL.total} built-ins, found ${B.length}`);
    if (middle !== FULL.middle) out.push(`expected ${FULL.middle} middle, found ${middle}`);
    bank.CATEGORIES.forEach((c) => {
      const n = B.filter((p) => p.category === c.id).length;
      if (n < FULL.perCategory) out.push(`category ${c.id} has ${n} built-ins, fewer than ${FULL.perCategory}`);
    });
  } else {
    if (B.length !== PART1.total) out.push(`expected ${PART1.total} built-ins (part 1), found ${B.length}`);
    if (middle !== PART1.middle) out.push(`expected ${PART1.middle} middle (part 1), found ${middle}`);
  }
  return out;
}

const bank = loadBank();
ok(bank && Array.isArray(bank.BUILTIN) && Array.isArray(bank.CATEGORIES) && Array.isArray(bank.BANDS),
  'mftm-bank.js sets MftmBank = { CATEGORIES, BANDS, BUILTIN }');

const found = audit(bank);
found.forEach((f) => ok(false, f));
ok(found.length === 0, `the bank passes the audit (${bank.BUILTIN.length} built-ins)`);

// The categories M07 added, with their labels, before Other (which stays last).
const catIds = bank.CATEGORIES.map((c) => c.id);
ok(['ratios-rates', 'expressions', 'geometry'].every((id) => catIds.includes(id)), 'the three new categories are declared');
ok(catIds[catIds.length - 1] === 'other', 'Other stays the last category');
const label = (id) => (bank.CATEGORIES.find((c) => c.id === id) || {}).label;
ok(label('ratios-rates') === 'Ratios & Rates' && label('expressions') === 'Expressions' &&
  label('geometry') === 'Geometry & Measurement', 'the new categories read as the spec names them');

// The audit fails on what it is meant to catch.
const clone = () => JSON.parse(JSON.stringify(bank));
const MUTANTS = {
  'an id renamed': (b) => { b.BUILTIN[3].id = 'b3x'; },
  'an old explanation changed': (b) => { b.BUILTIN[11].explain += ' Changed.'; },
  'an old work line changed': (b) => { b.BUILTIN[4].work = b.BUILTIN[4].work.replace('6', '7'); },
  'a problem removed': (b) => { b.BUILTIN.splice(20, 1); },
  'a misconception missing': (b) => { delete b.BUILTIN[25].misconception; },
  'an entity HTML lacks': (b) => { b.BUILTIN[30].fix += ' &frac36;'; },
  'a glyph fraction': (b) => { b.BUILTIN[33].fix = b.BUILTIN[33].fix.replace('5/12', '5⁄12 ½'); },
  'fix equal to work': (b) => { b.BUILTIN[19].fix = b.BUILTIN[19].work; },
  'a duplicated stem': (b) => { b.BUILTIN[40].problem = b.BUILTIN[18].problem; },
  'an unknown category': (b) => { b.BUILTIN[22].category = 'algebra'; },
  'an ellipsis in an explanation': (b) => { b.BUILTIN[26].explain = 'After 3 &minus; 2 &times; ... you multiply.'; },
  'a new problem outside middle': (b) => { b.BUILTIN[41].band = 'high'; },
};
for (const [name, mutate] of Object.entries(MUTANTS)) {
  const m = clone();
  mutate(m);
  ok(audit(m).length > 0, `mutant caught: ${name}`);
}

console.log(`\nbank.test: ${passed} passed, ${failed} failed`);
if (failed) { console.log('Failures:\n  ' + fails.join('\n  ')); process.exit(1); }
