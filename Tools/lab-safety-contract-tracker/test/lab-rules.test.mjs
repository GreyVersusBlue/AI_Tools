// lab-rules.test.mjs — 013's ready lab rules (lsct-rules.js) and its "Spot the
// hazard" scene data (lsct-scene.js), improvement list S26. Plain Node, no browser.
//
//   node Tools/lab-safety-contract-tracker/test/lab-rules.test.mjs     (npm run test:lab-rules)
//
// What it holds down:
//   - twelve rules, each a short sentence (under 140 characters), each with a
//     picture key SafetySymbols knows (`none` included), frozen, and copy()
//     hands out an unfrozen copy that shares nothing with the list;
//   - twelve hazards, ids unique, each citing a rule number 1-12 whose rule
//     exists, with a label, a hint and an explanation, its circle wholly
//     inside the 900 x 600 picture;
//   - no two hazard circles overlap, so a click can only ever mean one, and
//     hit() finds each one at its centre and at its edge, and nothing on the
//     bare wall or past the edge;
//   - art() is constant SVG markup: no <script>, no event attribute, no
//     external reference, the same string every call;
//   - every hazard's picture is what the spec lists (the twelve ids).
//
// Exits 1 on any failure.

import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { SITE } from '../../board-check/harness.mjs';

let passed = 0, failed = 0;
const fails = [];
const ok = (cond, label) => {
  if (cond) { passed++; return true; }
  failed++; fails.push(label); console.log('  FAIL ' + label); return false;
};
const eq = (a, b, label) =>
  ok(JSON.stringify(a) === JSON.stringify(b), `${label} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);

const ctx = { console };
ctx.window = ctx;
ctx.globalThis = ctx;
vm.createContext(ctx);
for (const f of ['_shared/safety-symbols.js', 'Tools/lab-safety-contract-tracker/lsct-rules.js', 'Tools/lab-safety-contract-tracker/lsct-scene.js']) {
  vm.runInContext(fs.readFileSync(path.join(SITE, f), 'utf8'), ctx, { filename: f });
}
const { SafetySymbols: SS, LabRules: R, LabScene: S } = ctx;

console.log('013 lab rules and Spot the hazard data');

// ---- rules ----
eq(R.RULES.length, 12, 'twelve rules');
R.RULES.forEach((r, i) => {
  const n = i + 1;
  ok(typeof r.text === 'string' && r.text.trim() === r.text && r.text.length > 20, `rule ${n} has its sentence`);
  ok(r.text.length < 140, `rule ${n} is under 140 characters (${r.text.length})`);
  ok(/[.]$/.test(r.text), `rule ${n} ends with a full stop`);
  ok(SS.byKey(r.symbol) !== null, `rule ${n}'s picture key "${r.symbol}" is one SafetySymbols knows`);
  eq(Object.keys(r).sort(), ['symbol', 'text'], `rule ${n} is { symbol, text } and nothing else`);
});
eq(new Set(R.RULES.map(r => r.text)).size, 12, 'no rule is repeated');
ok(Object.isFrozen(R.RULES) && R.RULES.every(Object.isFrozen), 'the list and each rule are frozen');
const c = R.copy();
eq(c, R.RULES.map(r => ({ symbol: r.symbol, text: r.text })), 'copy() is the twelve');
ok(!Object.isFrozen(c) && !Object.isFrozen(c[0]), 'copy() is not frozen');
c[0].text = 'changed'; c.pop();
eq(R.RULES.length, 12, 'changing a copy leaves the list alone');
ok(R.RULES[0].text !== 'changed', 'changing a copy leaves the rule alone');
ok(R.copy()[0] !== R.copy()[0], 'each copy is new');
eq(R.DOC_LABEL, 'Lab Safety Rules', 'the document is called Lab Safety Rules');
ok(/read and understand these rules/.test(R.DOC_BODY), 'the form text is the read-and-understand sentence');
ok(/chemical hygiene plan/.test(R.ADAPT_NOTE), 'the teacher is told to adapt them to the chemical hygiene plan');
// The pictures the spec pairs with rules, less the eyewash one SafetySymbols does not have.
eq(R.RULES.map(r => r.symbol), ['eyeprotect', 'none', 'none', 'none', 'eyewash', 'none', 'none', 'hot', 'none', 'sharp', 'none', 'electrical'], 'each rule\'s picture');

// ---- hazards ----
eq(S.WIDTH, 900, 'the picture is 900 wide');
eq(S.HEIGHT, 600, 'and 600 tall');
eq(S.HAZARDS.length, 12, 'twelve hazards');
eq(S.HAZARDS.map(h => h.id), ['goggles', 'hair', 'food', 'bag', 'spill', 'burner', 'glass', 'sniff', 'cord', 'eyewash', 'sandals', 'running'], 'the twelve the spec lists, in its order');
eq(new Set(S.HAZARDS.map(h => h.id)).size, 12, 'ids are unique');
const SPEC_RULE = { goggles: 1, hair: 2, food: 3, bag: 7, spill: 6, burner: 8, glass: 10, sniff: 9, cord: 12, eyewash: 5, sandals: 2, running: 7 };   // the spec said 12 for running; the content check moved running into rule 7
S.HAZARDS.forEach(h => {
  ok(Number.isInteger(h.rule) && h.rule >= 1 && h.rule <= 12, `${h.id} cites a rule number 1-12 (${h.rule})`);
  eq(h.rule, SPEC_RULE[h.id], `${h.id} cites the rule the spec gives it`);
  ok(R.RULES[h.rule - 1] !== undefined, `${h.id}'s rule exists`);
  for (const k of ['label', 'hint', 'why']) ok(typeof h[k] === 'string' && h[k].length > 8, `${h.id} has a ${k}`);
  ok(h.label.length <= 40, `${h.id}'s label is short enough for the list (${h.label.length})`);
  ok(h.why.length < 160, `${h.id}'s explanation is one sentence a teacher can read out (${h.why.length})`);
  ok([h.x, h.y, h.r].every(Number.isFinite) && h.r >= 30, `${h.id} has a circle big enough to click`);
  ok(h.x - h.r >= 0 && h.x + h.r <= 900 && h.y - h.r >= 0 && h.y + h.r <= 600, `${h.id}'s circle is inside 900 x 600`);
  ok(Object.isFrozen(h), `${h.id} is frozen`);
});
for (let i = 0; i < S.HAZARDS.length; i++) {
  for (let j = i + 1; j < S.HAZARDS.length; j++) {
    const a = S.HAZARDS[i], b = S.HAZARDS[j];
    ok(Math.hypot(a.x - b.x, a.y - b.y) > a.r + b.r, `${a.id} and ${b.id} do not overlap`);
  }
}
S.HAZARDS.forEach(h => {
  eq(S.hit(h.x, h.y)?.id, h.id, `hit() finds ${h.id} at its centre`);
  eq(S.hit(h.x + h.r - 0.5, h.y)?.id, h.id, `hit() finds ${h.id} just inside its edge`);
  eq(S.hit(h.x + h.r + 1, h.y)?.id === h.id, false, `hit() does not find ${h.id} just outside`);
});
eq(S.hit(10, 10), null, 'the bare wall is no hazard');
eq(S.hit(450, 20), null, 'nor the top of the window');
eq(S.hit(-50, -50), null, 'nor a point off the picture');
ok(Object.isFrozen(S.HAZARDS), 'the hazard list is frozen');

// ---- the drawing ----
const art = S.art();
ok(art.length > 2000, 'art() draws something');
eq(S.art(), art, 'art() is the same every call');
ok(!/<script|\son[a-z]+=|href|xlink|url\(|<foreignObject|<image/i.test(art), 'art() has no script, event attribute or outside reference');
ok(!/<svg/i.test(art), 'art() has no <svg> wrapper (013 puts it in its own)');
ok(/EYEWASH/.test(art), 'the eyewash station is labelled');

console.log(`\n${passed} passed, ${failed} failed`);
if (failed) { console.log('\nFailures:\n  ' + fails.join('\n  ')); process.exit(1); }
