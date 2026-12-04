// fm-core.test.mjs — FuncMachine, the pure core of 099 Function Machine (M22), in Node.
//
//   node Tools/function-machine/test/fm-core.test.mjs   (npm run test:function-machine-core)
//
// Pins: the spec's worked values (3x + 2 on 0, 1, 2, 5 is 2, 5, 8, 17; x² − 1 on 3 and −3 is 8 and 8;
// 2x − 5 on 4 and 0 is 3 and −5; x ÷ 4 + 2 on 8 is 4); halves exact and other decimals to four places;
// the rule text with a real minus sign, ² and ÷; 3,000 seeded rules per level with every coefficient in
// its stated range and every kind of the level drawn; the same rule number gives the same rule;
// suggestInputs gives pairwise distinct outputs for every linear rule and every non-even one, avoids
// inputs already used, and gives level 4 multiples of a only; the typed-input reader; the graph's
// scale holds every point and zero; and no Math.random in the file. Then mutants: each change below
// to a copy of the source must make at least one check fail.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const FILE = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'fm-core.js');
const SRC = fs.readFileSync(FILE, 'utf8');
const M = '−';

function load(src) { const ctx = {}; ctx.window = ctx; vm.createContext(ctx); vm.runInContext(src, ctx); return ctx.FuncMachine; }

function checks(F, report) {
  let passed = 0, failed = 0;
  const ok = (c, m) => { if (c) { passed++; return true; } failed++; if (report) console.log('  FAIL ' + m); return false; };
  const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), `${m} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);
  const run = (rule, xs) => xs.map(x => F.evaluate(rule, x));
  try {
    // ---- the spec's values ----
    eq(run({ kind: 'lin', a: 3, b: 2 }, [0, 1, 2, 5]), [2, 5, 8, 17], '3x + 2 on 0, 1, 2, 5');
    eq(run({ kind: 'sqm', a: 0, b: 1 }, [3, -3]), [8, 8], 'x² − 1 on 3 and −3');
    eq(run({ kind: 'linm', a: 2, b: 5 }, [4, 0]), [3, -5], '2x − 5 on 4 and 0');
    eq(run({ kind: 'divp', a: 4, b: 2 }, [8]), [4], 'x ÷ 4 + 2 on 8');
    eq(run({ kind: 'add', a: 7 }, [-3, 0.5]), [4, 7.5], 'x + 7');
    eq(run({ kind: 'sub', a: 4 }, [1, 2.25]), [-3, -1.75], 'x − 4');
    eq(run({ kind: 'mul', a: 6 }, [-2, 1.5]), [-12, 9], '6x, a half input exact');
    eq(run({ kind: 'sq' }, [-4, 2.5]), [16, 6.25], 'x²');
    eq(run({ kind: 'sqp', a: 0, b: 3 }, [2]), [7], 'x² + 3');
    eq(run({ kind: 'asq', a: 3, b: 0 }, [-2, 0.5]), [12, 0.75], '3x²');
    eq(run({ kind: 'divp', a: 3, b: 1 }, [1, 2]), [1.3333, 1.6667], 'x ÷ 3 + 1 on 1 and 2: four places');
    eq(run({ kind: 'lin', a: 3, b: 1 }, [0.1]), [1.3], '3(0.1) + 1 is 1.3, no floating-point tail');
    ok(Object.is(F.evaluate({ kind: 'mul', a: 3 }, -0), 0), 'no −0');

    // ---- the rule text ----
    eq([
      { kind: 'add', a: 4 }, { kind: 'sub', a: 4 }, { kind: 'mul', a: 4 }, { kind: 'lin', a: 3, b: 2 },
      { kind: 'linm', a: 2, b: 5 }, { kind: 'sq' }, { kind: 'sqp', b: 6 }, { kind: 'sqm', b: 1 },
      { kind: 'asq', a: 2 }, { kind: 'divp', a: 4, b: 2 },
    ].map(F.text), ['y = x + 4', `y = x ${M} 4`, 'y = 4x', 'y = 3x + 2', `y = 2x ${M} 5`, 'y = x²', 'y = x² + 6',
      `y = x² ${M} 1`, 'y = 2x²', 'y = x ÷ 4 + 2'], 'the rule text for every kind');
    eq([F.spoken({ kind: 'lin', a: 3, b: 2 }), F.spoken({ kind: 'sqm', b: 1 }), F.spoken({ kind: 'divp', a: 4, b: 2 }),
      F.spoken({ kind: 'add', a: 4 }), F.spoken({ kind: 'sub', a: 7 }), F.spoken({ kind: 'mul', a: 6 }), F.spoken({ kind: 'asq', a: 3 })],
      ['y equals 3 times x, then plus 2', 'y equals x squared, then minus 1', 'y equals x divided by 4, then plus 2',
        'y equals x plus 4', `y equals x minus 7`, 'y equals 6 times x', 'y equals 3 times x squared'], 'the spoken rule, with "times" and "then"');

    // ---- 3,000 seeded rules per level ----
    const RANGE = {
      add: [[2, 9], [0, 0]], sub: [[2, 9], [0, 0]], mul: [[2, 9], [0, 0]],
      lin: [[2, 5], [1, 9]], linm: [[2, 5], [1, 9]],
      sq: [[0, 0], [0, 0]], sqp: [[0, 0], [1, 9]], sqm: [[0, 0], [1, 9]], asq: [[2, 3], [0, 0]],
      divp: [[2, 5], [1, 9]],
    };
    const inR = (v, [lo, hi]) => Number.isInteger(v) && v >= lo && v <= hi;
    for (const level of [1, 2, 3, 4]) {
      const r = F.rng(level * 7919);
      const seen = new Set(), as = new Set(), bs = new Set();
      let bad = 0, wrongLevel = 0;
      for (let i = 0; i < 3000; i++) {
        const rule = F.makeRule(level, r);
        seen.add(rule.kind);
        if (F.KINDS[level].indexOf(rule.kind) === -1) wrongLevel++;
        const rg = RANGE[rule.kind];
        if (!rg || !inR(rule.a, rg[0]) || !inR(rule.b, rg[1])) bad++;
        if (rg && rg[0][1]) as.add(rule.a);
        if (rg && rg[1][1]) bs.add(rule.b);
      }
      eq([bad, wrongLevel], [0, 0], `level ${level}: 3,000 rules, every one of the level and in range`);
      eq([...seen].sort(), [...F.KINDS[level]].sort(), `level ${level}: every kind of the level is drawn`);
      const wantA = { 1: 8, 2: 4, 3: 2, 4: 4 }[level], wantB = { 1: 0, 2: 9, 3: 9, 4: 9 }[level];
      eq([as.size, bs.size], [wantA, wantB], `level ${level}: every allowed a and b is drawn`);
    }
    eq(F.KINDS, { 1: ['add', 'sub', 'mul'], 2: ['lin', 'linm'], 3: ['sq', 'sqp', 'sqm', 'asq'], 4: ['divp'] }, 'the kinds of each level');
    eq([F.ruleFor(2, 12345), F.ruleFor(3, 777)], [F.ruleFor(2, 12345), F.ruleFor(3, 777)], 'the same rule number gives the same rule');
    let differ = 0;
    for (let s = 1; s <= 40; s++) if (JSON.stringify(F.ruleFor(2, s)) !== JSON.stringify(F.ruleFor(2, s + 1))) differ++;
    ok(differ > 25, 'neighbouring rule numbers mostly give different rules');
    let threw = false; try { F.makeRule(5, F.rng(1)); } catch (e) { threw = true; }
    ok(threw, 'level 5 is refused');

    // ---- suggestInputs ----
    const distinct = (rule, xs) => new Set(xs.map(x => F.evaluate(rule, x))).size === xs.length;
    let linBad = 0, oddBad = 0, smallBad = 0, divBad = 0, divCount = 0;
    for (const level of [1, 2, 3, 4]) {
      const r = F.rng(level * 31);
      for (let i = 0; i < 500; i++) {
        const rule = F.makeRule(level, r);
        const xs = F.suggestInputs(rule, 10);
        if (xs.length !== 10 || new Set(xs).size !== 10) smallBad++;
        if (level === 4) {
          divCount++;
          if (!xs.every(x => Number.isInteger(x) && x % rule.a === 0) || !distinct(rule, xs)) divBad++;
          if (!xs.every(x => Number.isInteger(F.evaluate(rule, x)))) divBad++;
        } else {
          if (!xs.every(x => Number.isInteger(x) && x >= -5 && x <= 10)) smallBad++;
          if (level !== 3 && !distinct(rule, xs)) linBad++;
          if (level === 3 && !distinct(rule, F.suggestInputs(rule, 6))) oddBad++;
        }
      }
    }
    eq([smallBad, linBad], [0, 0], 'ten distinct small inputs (−5 to 10) with distinct outputs for every linear rule');
    eq(oddBad, 0, 'a square rule still gets six inputs with distinct outputs (no 2 and −2 together)');
    eq([divBad, divCount], [0, 500], 'level 4: multiples of a only, whole and distinct outputs');
    eq(F.suggestInputs({ kind: 'lin', a: 3, b: 2 }, 4), [1, 2, 3, 5], 'the first four for 3x + 2');
    eq(F.suggestInputs({ kind: 'divp', a: 4, b: 2 }, 3), [4, 8, 12], 'the first three for x ÷ 4 + 2');
    eq(F.suggestInputs({ kind: 'lin', a: 3, b: 2 }, 2, [1, 2, 3]), [5, 0], 'inputs already in the table are skipped');
    const rest = F.suggestInputs({ kind: 'lin', a: 3, b: 2 }, 16, [1, 2, 3]);
    eq([rest.length, rest.filter(x => [1, 2, 3].includes(x))], [13, []], 'asked for more than are left, it still never offers a used input');
    eq(F.suggestInputs({ kind: 'sq' }, 1, [1, 2, 3, 5, 0, 4, 10, 6]), [7], 'a square rule skips −1 while 1 is in the table');
    const sq16 = F.suggestInputs({ kind: 'sq' }, 16);
    eq(sq16.length, 16, 'a square rule asked for all sixteen gets all sixteen, repeats of output last');
    ok(sq16.slice(0, 11).every(x => x >= 0), 'and the first eleven are not negative');

    // ---- the typed input ----
    eq(['3', ' -4 ', `${M}2.5`, '0.25', '.5', '99', '-99', '-0'].map(s => F.parseInput(s).value), [3, -4, -2.5, 0.25, 0.5, 99, -99, 0], 'numbers it reads');
    ok(['', 'abc', '1.234', '100', '-100', '1e2', '3x', '--2', '1.2.3'].every(s => F.parseInput(s).error), 'numbers it refuses, each with a reason');
    eq(F.parseInput('1.234').error, 'Use at most two decimal places.', 'the three-places message');
    eq(F.parseInput('100').error, `Use a number from ${M}99 to 99.`, 'the range message');

    // ---- format ----
    eq([-5, 0, 17, 6.5, 1.3333, -0.75, 1.30].map(F.format), [`${M}5`, '0', '17', '6.5', '1.3333', `${M}0.75`, '1.3'], 'numbers as written');

    // ---- the graph's scale ----
    const pts = [[0, 2], [1, 5], [2, 8], [5, 17]].map(([x, y]) => ({ x, y }));
    const b = F.bounds(pts);
    ok(pts.every(p => p.x >= b.x.min && p.x < b.x.max && p.y >= b.y.min && p.y < b.y.max), 'every point on the plane, off the far edges');
    ok(b.x.min <= 0 && b.x.max >= 0 && b.y.min <= 0 && b.y.max >= 0, 'zero on both axes');
    eq([b.y.step, b.y.min, b.y.max, b.x.min], [2, 0, 18, 0], '3x + 2 on 0..5: y from 0 to 18 by 2s');
    const neg = F.bounds([{ x: -3, y: 8 }, { x: 3, y: 8 }, { x: -5, y: -6 }]);
    ok(neg.x.min < -5 && neg.y.min < -6, 'a negative point is off the near edge too');
    ok(neg.x.ticks.every(t => Number.isInteger(t / neg.x.step)), 'ticks fall on the step');
    const one = F.bounds([{ x: 2, y: 3 }]);
    ok(one.x.max > 2 && one.y.max > 3 && one.x.min === 0, 'one point still gets a plane');
    eq(F.bounds([]).x.min, 0, 'no points: a plane round zero');
    const big = F.bounds([{ x: 99, y: 9801 }, { x: -99, y: 9801 }]);
    ok(big.y.ticks.length <= 12 && big.y.max > 9801, 'a large output keeps about ten ticks');
    const c = F.curve({ kind: 'sq' }, -2, 2, 4);
    eq(c, [[-2, 4], [-1, 1], [0, 0], [1, 1], [2, 4]], 'the curve samples the rule across the axis');

    ok(!/Math\.random/.test(SRC.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '')), 'no Math.random in the core');
  } catch (e) {
    failed++; if (report) console.log('  FAIL threw: ' + (e && e.stack || e));
  }
  return { passed, failed };
}

console.log('099 FuncMachine: values, rule text, seeded levels, suggestions, input, scale');
const real = checks(load(SRC), true);

// ---- mutants: each must be caught ----
const MUTANTS = [
  ['lin adds b twice', "case 'lin': v = a * x + b;", "case 'lin': v = a * x + b + b;"],
  ['linm adds b', "case 'linm': v = a * x - b;", "case 'linm': v = a * x + b;"],
  ['divp multiplies', "case 'divp': v = x / a + b;", "case 'divp': v = x * a + b;"],
  ['no rounding', 'var r = Math.round(v * 10000) / 10000;', 'var r = v;'],
  ['level 1 a up to 10', "case 'add': case 'sub': case 'mul': rule.a = int(r, 2, 9);", "case 'add': case 'sub': case 'mul': rule.a = int(r, 2, 10);"],
  ['level 2 b from 0', "case 'lin': case 'linm': rule.a = int(r, 2, 5); rule.b = int(r, 1, 9);", "case 'lin': case 'linm': rule.a = int(r, 2, 5); rule.b = int(r, 0, 9);"],
  ['asq a up to 4', "rule.a = int(r, 2, 3)", "rule.a = int(r, 2, 4)"],
  ['level 4 not multiples', "out.push(k * a)", "out.push(k * a + 1)"],
  ['no distinctness', 'if (outs.indexOf(y) === -1) { picks.push(x); outs.push(y); } else spare.push(x);', 'picks.push(x); outs.push(y);'],
  ['used inputs kept', 'if (picks.length >= n || used.indexOf(x) !== -1) return;', 'if (picks.length >= n) return;'],
  ['hyphen minus in text', "var MINUS = '\u2212';", "var MINUS = '-';"],
  ['three decimals allowed', 'if (dec.length > 2)', 'if (dec.length > 3)'],
  ['range to 100', 'var INPUT_MIN = -99, INPUT_MAX = 99', 'var INPUT_MIN = -100, INPUT_MAX = 100'],
  ['dot on the top edge', 'if (dmax >= hi) hi += step;', ''],
  ['level 3 loses asq', "3: ['sq', 'sqp', 'sqm', 'asq'],", "3: ['sq', 'sqp', 'sqm'],"],
  ['seed ignored', 'var s = (Number(seed) >>> 0) || 1;', 'var s = 1;'],
];
let caught = 0;
for (const [name, from, to] of MUTANTS) {
  if (!SRC.includes(from)) { real.failed++; console.log(`  FAIL mutant "${name}": its text is not in the source`); continue; }
  let r;
  try { r = checks(load(SRC.replace(from, to)), false); } catch (e) { r = { failed: 1 }; }
  if (r.failed) caught++; else { real.failed++; console.log(`  FAIL mutant "${name}" survived`); }
}
console.log(`  ${caught} of ${MUTANTS.length} mutants caught`);
console.log(`${real.passed} passed, ${real.failed} failed`);
process.exit(real.failed ? 1 : 0);
