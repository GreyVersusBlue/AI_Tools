// walk.test.mjs — dkb-walk.js, the rules 057's walk card and its projected
// walk share (improvement list S21, part 3). Pure Node, no browser.
//
//   node Tools/dichotomous-key-builder/test/walk.test.mjs
//
// What it holds down:
//   Every path of every starter key: walking every A/B answer sequence from
//   couplet 1 reaches every result of the key exactly once, with the trail of
//   couplet labels the key's own numbering gives, and never a dead end or a
//   loop. "Broad / one piece / lobes / opposite" ends at Maple.
//   Keys of any depth: a 40-couplet chain walks to its last result.
//   The three ways a route stops (result, dead end, loop), and normalize()
//   cutting a route an edit stranded.
//   A choice with a field missing (a key saved by an older page) reads as ''
//   instead of throwing.
//   specimens(): every example of every result reached, once, at the first
//   result a walk meets; a step nothing leads to contributes none.
//   Mutants: each rule above is broken in a copy of the module and the suite
//   must notice.
//
// Exits 1 on any failure.

import fs from 'node:fs';
import vm from 'node:vm';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const walkSrc = fs.readFileSync(path.join(here, '..', 'dkb-walk.js'), 'utf8');
const startSrc = fs.readFileSync(path.join(here, '..', 'dkb-starters.js'), 'utf8');

function load(src) {
  const ctx = {};
  vm.createContext(ctx);
  vm.runInContext(startSrc, ctx);
  vm.runInContext(src, ctx);
  return ctx;
}


/* Every answer sequence from couplet 1, depth first, as { trail, end }. */
function allPaths(W, steps) {
  const out = [];
  (function go(trace) {
    const t = W.normalize(steps, trace);
    const st = W.state(steps, t);
    if (st.kind !== 'ask') {
      out.push({ trail: t.map(x => W.stepNumber(steps, x.stepId) + x.letter), end: st });
      return;
    }
    if (trace.length > steps.length + 2) { out.push({ trail: [], end: { kind: 'runaway' } }); return; }
    for (const L of ['a', 'b']) go(t.concat([{ stepId: st.step.id, letter: L }]));
  })([]);
  return out;
}

/* The trail to each result read straight off the key, for comparison. */
function expectedTrails(steps) {
  const idx = {}; steps.forEach((s, i) => { idx[s.id] = i; });
  const out = {};
  (function go(i, trail) {
    for (const L of ['a', 'b']) {
      const c = steps[i][L];
      const t = trail.concat((i + 1) + L);
      if (c.leadsTo) go(idx[c.leadsTo], t); else out[c.result] = t;
    }
  })(0, []);
  return out;
}

function run(ctx, report) {
  const W = ctx.DkbWalk, S = ctx.DkbStarters;
  let passed = 0, failed = 0;
  const ok = (c, label) => { if (c) passed++; else { failed++; if (report) console.log('  FAIL ' + label); } };
  const eq = (a, b, label) => ok(JSON.stringify(a) === JSON.stringify(b), `${label} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);

  /* 1. every path of every starter */
  // the counts starters.test.mjs pins (part 1's fact check grew three keys past the spec's 14 / 11 / 11)
  const expectCount = { leaves: 8, stream: 16, rocks: 13, minerals: 12, glassware: 9 };
  for (const k of S.list) {
    const paths = allPaths(W, k.steps);
    const want = expectedTrails(k.steps);
    eq(paths.filter(p => p.end.kind !== 'result').map(p => p.end.kind), [], `${k.id}: no path ends anywhere but a result`);
    const got = {};
    paths.forEach(p => { if (p.end.kind === 'result') got[W.text(p.end.choice, 'result')] = p.trail; });
    eq(paths.length, Object.keys(want).length, `${k.id}: one path per result`);
    eq(Object.keys(got).length, expectCount[k.id], `${k.id}: ${expectCount[k.id]} results reached`);
    for (const r of Object.keys(want)) eq(got[r], want[r], `${k.id}: "${r}" reached by its own trail`);
    paths.forEach(p => {
      if (p.end.kind === 'result') eq(p.end.label, p.trail[p.trail.length - 1], `${k.id}: result label is the last crumb (${p.trail.join(' ')})`);
    });
    /* the starter loaded the way the page loads it (fresh ids) walks the same */
    let n = 0;
    const inst = S.instantiate(k, () => 'u' + (++n));
    eq(allPaths(W, inst.steps).map(p => p.trail), paths.map(p => p.trail), `${k.id}: fresh ids walk the same trails`);
  }

  /* 2. the spec's walk */
  const leaves = S.byId('leaves').steps;
  const broad = leaves[0].b, one = leaves[1].b;
  eq([broad.text, one.text], ['Leaves are flat and broad', 'Each leaf is one piece'], 'leaves: the couplets read as part 1 wrote them');
  let tr = [];
  for (const L of ['b', 'b', 'a', 'a']) {
    const st = W.state(leaves, tr);
    tr = tr.concat([{ stepId: st.step.id, letter: L }]);
  }
  const end = W.state(leaves, tr);
  eq([end.kind, W.text(end.choice, 'result')], ['result', 'Maple'], 'leaves: broad / one piece / lobes / opposite ends at Maple');
  eq(tr.map(t => W.stepNumber(leaves, t.stepId) + t.letter), ['1b', '2b', '4a', '5a'], 'leaves: the Maple trail is 1b 2b 4a 5a');

  /* 3. any depth: a 40-couplet chain, every a leading on */
  const deep = [];
  for (let i = 0; i < 40; i++) {
    deep.push({ id: 'd' + i,
      a: i < 39 ? { text: 'On ' + i, leadsTo: 'd' + (i + 1), result: '', examples: '' } : { text: 'Last', leadsTo: '', result: 'Deepest', examples: 'Z' },
      b: { text: 'Stop ' + i, leadsTo: '', result: 'R' + i, examples: 'S' + i } });
  }
  const dp = allPaths(W, deep);
  eq(dp.length, 41, 'deep: 41 paths through a 40-couplet chain');
  const last = dp.find(p => p.end.kind === 'result' && W.text(p.end.choice, 'result') === 'Deepest');
  eq(last && last.trail.length, 40, 'deep: the deepest result is 40 couplets down');
  eq(last && last.trail[39], '40a', 'deep: and its last crumb is 40a');

  /* 4. how a route stops, and normalize */
  const odd = [
    { id: 'p', a: { text: 'x', leadsTo: 'q', result: '', examples: '' }, b: { text: 'y', leadsTo: '', result: '', examples: '' } },
    { id: 'q', a: { text: 'z', leadsTo: 'p', result: '', examples: '' }, b: { text: 'w', leadsTo: 'gone', result: '', examples: '' } }
  ];
  eq(W.state(odd, [{ stepId: 'p', letter: 'b' }]).kind, 'dead-end', 'no leads-to and no result: dead end');
  eq(W.state(odd, [{ stepId: 'p', letter: 'a' }, { stepId: 'q', letter: 'b' }]).kind, 'dead-end', 'leads to a missing step: dead end');
  const lp = W.state(odd, [{ stepId: 'p', letter: 'a' }, { stepId: 'q', letter: 'a' }]);
  eq([lp.kind, lp.label, lp.step && lp.step.id], ['loop', '2a', 'p'], 'back to a step on the route: loop, labelled at 2a');
  eq(W.state([], []).kind, 'empty', 'no steps: empty');
  eq(W.normalize(odd, [{ stepId: 'q', letter: 'a' }]), [], 'a route not starting at step 1 is dropped');
  eq(W.normalize(odd, [{ stepId: 'p', letter: 'a' }, { stepId: 'p', letter: 'a' }]).length, 1, 'a route that stops following is cut there');
  eq(W.normalize(odd, [{ stepId: 'p', letter: 'c' }]), [], 'a letter that is not a or b is dropped');

  /* 5. missing fields */
  const bare = [{ id: 'm', a: { leadsTo: '' }, b: { result: 'Only result' } }];
  eq(W.state(bare, [{ stepId: 'm', letter: 'a' }]).kind, 'dead-end', 'a choice with no text or result reads as a dead end, no throw');
  eq(W.state(bare, [{ stepId: 'm', letter: 'b' }]).kind, 'result', 'a choice with only a result reads as that result');
  eq([W.text(undefined, 'text'), W.text({ text: null }, 'text'), W.text({ text: 3 }, 'text')], ['', '', '3'], 'text() of missing, null, number');

  /* 6. specimens */
  const sp = W.specimens(S.byId('leaves').steps);
  eq(sp.length, new Set(sp.map(x => x.name.toLowerCase())).size, 'leaves: each specimen once');
  ok(sp.some(x => x.result === 'Maple'), 'leaves: Maple has specimens');
  sp.forEach(x => {
    const want = expectedTrails(S.byId('leaves').steps)[x.result];
    eq(x.label, want[want.length - 1], `leaves: ${x.name} is filed at its result's couplet`);
  });
  const dup = [{ id: 'a1', a: { text: 'x', leadsTo: '', result: 'One', examples: 'Cat, dog' }, b: { text: 'y', leadsTo: '', result: 'Two', examples: 'DOG, Eel' } },
               { id: 'z9', a: { text: 'never', leadsTo: '', result: 'Unreached', examples: 'Ghost' }, b: { text: 'n', leadsTo: '', result: 'U2', examples: '' } }];
  eq(W.specimens(dup).map(x => x.name + '@' + x.result), ['Cat@One', 'dog@One', 'Eel@Two'], 'a repeated name is kept at the first result; an unreachable step gives none');
  eq(W.specimens(odd), [], 'a key with no results gives no specimens (and the loop ends)');

  return { passed, failed };
}

console.log('057 walk rules (dkb-walk.js)');
const real = run(load(walkSrc), true);

/* Mutants: each must make at least one assertion fail. */
const mutants = [
  ['loop not detected', s => s.replace("if (trace.some(function (t) { return t.stepId === next.id; })) return { kind: 'loop'", "if (false) return { kind: 'loop'")],
  ['normalize keeps a stranded route', s => s.replace("if (!entry || !expected || entry.stepId !== expected) break;", "if (!entry) break;")],
  ['stepNumber off by one', s => s.replace("if (steps[i] && steps[i].id === id) return i + 1;", "if (steps[i] && steps[i].id === id) return i;")],
  ['result without trim check', s => s.replace("if (text(choice, 'result').trim()) return", "if (true) return")],
  ['missing step is not a dead end', s => s.replace("if (!next) return { kind: 'dead-end', label: label };", "if (!next) return { kind: 'ask', step: steps[0] };")],
  ['text() throws on missing', s => s.replace("var v = choice && typeof choice === 'object' ? choice[field] : '';", "var v = choice[field];")],
  ['specimens repeat names', s => s.replace("if (seenName[k]) return;", "")],
  ['specimens visit unreached steps', s => s.replace("})(steps[0]);", "})(steps[0]); steps.forEach(function (st) { if (!seenStep[st.id]) { seenStep[st.id] = true; ['a','b'].forEach(function (L) { splitExamples(text(st[L], 'examples')).forEach(function (n) { out.push({ name: n, result: text(st[L], 'result'), label: '' }); }); }); } });")]
];
let missed = 0;
for (const [name, edit] of mutants) {
  const src = edit(walkSrc);
  if (src === walkSrc) { console.log('  FAIL mutant did not apply: ' + name); missed++; continue; }
  let r;
  try { r = run(load(src), false); } catch (e) { r = { failed: 1 }; }
  if (!r.failed) { console.log('  FAIL mutant survived: ' + name); missed++; }
}
console.log(`  ${mutants.length - missed} of ${mutants.length} mutants caught`);

const failed = real.failed + missed;
console.log(`\n${real.passed + mutants.length - missed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
