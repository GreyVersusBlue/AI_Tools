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
// scale holds every point and zero; and no Math.random in the file. WM15 (AI-471) adds: levels 1 to 4
// give the same rules, texts, suggestions and outputs as main for 1,000 rule numbers each
// (golden-old-rules.json, written from main before the change); level 5 values exact, its inputs the
// whole numbers 0 to 6; inverse(rule)(evaluate(rule, x)) = x for 1,000 seeds of levels 1, 2 and 4, and
// null (never offered) for squares and exponentials; the work-backwards problems (one input, in range,
// the undo steps in the right order with the right operations, no answer pattern by seed); compose()
// for ten fixed pairs and 1,000 seeds of levels 1 and 2 (both forms right, no "+ -", "1x", "+ 0" or
// "0x", no pair that cancels to y = x, swapping the order matters in most pairs); and the two points
// "Graph it" sends to 110. Then mutants: each change below to a copy of the source must make at least
// one check fail.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const FILE = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'fm-core.js');
const SRC = fs.readFileSync(FILE, 'utf8');
const M = '−';
const KINDS12 = ['add', 'sub', 'mul', 'lin', 'linm'];
const GOLDEN = JSON.parse(fs.readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), 'golden-old-rules.json'), 'utf8'));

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
      pow2: [[0, 0], [0, 0]], pow3: [[0, 0], [0, 0]], apow2: [[3, 5], [0, 0]], pow2p: [[0, 0], [1, 9]],
    };
    const inR = (v, [lo, hi]) => Number.isInteger(v) && v >= lo && v <= hi;
    for (const level of [1, 2, 3, 4, 5]) {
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
      const wantA = { 1: 8, 2: 4, 3: 2, 4: 4, 5: 2 }[level], wantB = { 1: 0, 2: 9, 3: 9, 4: 9, 5: 9 }[level];
      eq([as.size, bs.size], [wantA, wantB], `level ${level}: every allowed a and b is drawn`);
    }
    eq(F.KINDS, { 1: ['add', 'sub', 'mul'], 2: ['lin', 'linm'], 3: ['sq', 'sqp', 'sqm', 'asq'], 4: ['divp'], 5: ['pow2', 'pow3', 'apow2', 'pow2p'] }, 'the kinds of each level');
    eq([F.ruleFor(2, 12345), F.ruleFor(3, 777)], [F.ruleFor(2, 12345), F.ruleFor(3, 777)], 'the same rule number gives the same rule');
    let differ = 0;
    for (let s = 1; s <= 40; s++) if (JSON.stringify(F.ruleFor(2, s)) !== JSON.stringify(F.ruleFor(2, s + 1))) differ++;
    ok(differ > 25, 'neighbouring rule numbers mostly give different rules');
    let threw = false; try { F.makeRule(6, F.rng(1)); } catch (e) { threw = true; }
    ok(threw, 'level 6 is refused');


    // ---- levels 1 to 4 are what main had: 1,000 rule numbers each ----
    for (const level of [1, 2, 3, 4]) {
      const rules = [], lines = [];
      for (let sd = 1; sd <= 1000; sd++) {
        const r = F.ruleFor(level, sd);
        rules.push(`${r.kind}:${r.a}:${r.b}`);
        lines.push([r.kind, r.a, r.b, F.text(r), F.spoken(r), F.suggestInputs(r, 10).join(','), [-3, -2, -1, 0, 1, 2, 3, 4, 5].map(x => F.format(F.evaluate(r, x))).join(',')].join('|'));
      }
      eq(rules.join(';') === GOLDEN.levels[level].rules, true, `level ${level}: rule numbers 1-1000 give main's rules`);
      eq(crypto.createHash('sha1').update(lines.join('\n')).digest('hex'), GOLDEN.levels[level].digest, `level ${level}: the same texts, speech, suggestions and outputs as main`);
    }

    // ---- level 5: exponentials, exact, inputs 0 to 6 ----
    const zeroToSix = [0, 1, 2, 3, 4, 5, 6];
    eq(run({ kind: 'pow2', a: 0, b: 0 }, zeroToSix), [1, 2, 4, 8, 16, 32, 64], '2^x on 0 to 6');
    eq(run({ kind: 'pow3', a: 0, b: 0 }, zeroToSix), [1, 3, 9, 27, 81, 243, 729], '3^x on 0 to 6');
    eq(run({ kind: 'apow2', a: 3, b: 0 }, zeroToSix), [3, 6, 12, 24, 48, 96, 192], '3 · 2^x on 0 to 6');
    eq(run({ kind: 'apow2', a: 5, b: 0 }, zeroToSix), [5, 10, 20, 40, 80, 160, 320], '5 · 2^x on 0 to 6');
    eq(run({ kind: 'pow2p', a: 0, b: 4 }, zeroToSix), [5, 6, 8, 12, 20, 36, 68], '2^x + 4 on 0 to 6');
    eq([{ kind: 'pow2' }, { kind: 'pow3' }, { kind: 'apow2', a: 3 }, { kind: 'pow2p', b: 4 }].map(F.text),
      ['y = 2^x', 'y = 3^x', 'y = 3 · 2^x', 'y = 2^x + 4'], 'the level 5 rule texts (the page draws the ^x as a superscript)');
    eq([{ kind: 'pow2' }, { kind: 'pow3' }, { kind: 'apow2', a: 3 }, { kind: 'pow2p', b: 4 }].map(F.spoken),
      ['y equals 2 to the power x', 'y equals 3 to the power x', 'y equals 3 times 2 to the power x', 'y equals 2 to the power x, then plus 4'], 'the level 5 speech');
    {
      const r = F.rng(5 * 17);
      let bad = 0, nonWhole = 0, count = 0;
      for (let i = 0; i < 2000; i++) {
        const rule = F.makeRule(5, r);
        const ys = run(rule, zeroToSix);
        if (!ys.every(Number.isInteger) || !ys.every((y, j) => j === 0 || y > ys[j - 1])) nonWhole++;
        const xs = F.suggestInputs(rule, 10);
        if (xs.length !== 7 || [...xs].sort().join() !== '0,1,2,3,4,5,6') bad++;
        count++;
      }
      eq([bad, nonWhole, count], [0, 0, 2000], 'level 5: whole, rising outputs, and exactly the seven inputs 0 to 6 offered');
    }
    eq(F.suggestInputs({ kind: 'pow2' }, 3), [1, 2, 3], 'level 5 offers 1, 2, 3 first');
    eq([F.maxRows({ kind: 'pow2' }), F.maxRows({ kind: 'lin', a: 2, b: 1 }), F.maxRows(null)], [7, 10, 10], 'seven rows at level 5, ten elsewhere');
    eq(['0', '3', '6'].map(t => F.parseInput(t, { kind: 'pow3' }).value), [0, 3, 6], 'level 5 reads 0 to 6');
    ok(['-1', '7', '2.5', '0.5', '99', 'x'].every(t => F.parseInput(t, { kind: 'pow3' }).error), 'level 5 refuses negative, fractional and large inputs');
    eq(F.parseInput('-2.5').value, -2.5, 'the other levels still read −2.5');
    eq(F.parseInput('7', { kind: 'lin', a: 2, b: 1 }).value, 7, 'and 7');

    // ---- work backwards: inverse and the problems ----
    const BACK_LEVELS = [1, 2, 4];
    const UNDO = { add: 'subtract', subtract: 'add', multiply: 'divide', divide: 'multiply' };
    const wordOf = w => w.split(' ')[0];
    let invBad = 0, invCount = 0, notOne = 0;
    for (const level of BACK_LEVELS) {
      for (let sd = 1; sd <= 1000; sd++) {
        const rule = F.ruleFor(level, sd);
        const inv = F.inverse(rule);
        const xs = level === 4 ? [-99, -20, -5, 0, 4, 15, 90].map(k => k * rule.a).filter(x => Math.abs(x) <= 99).concat([rule.a])
          : [-99, -41.5, -7, -0.25, 0, 0.01, 1, 2.5, 13, 99];
        for (const x of xs) { invCount++; if (inv(F.evaluate(rule, x)) !== x) invBad++; }
        if (!F.invertible(rule)) notOne++;
      }
    }
    eq([invBad, notOne, invCount > 20000], [0, 0, true], 'inverse(rule)(evaluate(rule, x)) = x for 1,000 seeds of levels 1, 2 and 4');
    for (const level of [3, 5]) {
      let offered = 0;
      for (let sd = 1; sd <= 1000; sd++) { const rule = F.ruleFor(level, sd); if (F.inverse(rule) !== null || F.invertible(rule)) offered++; }
      let threw5 = false; try { F.backProblem(level, 1); } catch (e) { threw5 = true; }
      eq([offered, threw5], [0, true], `level ${level}: not one-to-one, so no inverse and no work-backwards problem`);
    }
    eq(F.inverseSteps({ kind: 'lin', a: 3, b: 2 }, 17).map(s => s.text), [`17 ${M} 2 = 15`, '15 ÷ 3 = 5'], '3x + 2 = 17: undo the add, then the multiply');
    eq(F.inverseSteps({ kind: 'linm', a: 2, b: 5 }, 9).map(s => s.text), ['9 + 5 = 14', '14 ÷ 2 = 7'], '2x − 5 = 9');
    eq(F.inverseSteps({ kind: 'divp', a: 4, b: 2 }, 6).map(s => s.text), [`6 ${M} 2 = 4`, '4 × 4 = 16'], 'x ÷ 4 + 2 = 6');
    eq(F.inverseSteps({ kind: 'mul', a: 4 }, 10).map(s => s.text), ['10 ÷ 4 = 2.5'], '4x = 10: a half is written as the page writes halves');
    eq(F.inverseSteps({ kind: 'sub', a: 3 }, -2).map(s => s.text), ['−2 + 3 = 1'], 'x − 3 = −2');
    {
      let n = 0, wrongRule = 0, notOneInput = 0, outOfRange = 0, orderBad = 0, arith = 0, chain = 0, zero = 0, wholeBad = 0, halves = 0;
      const parity = { 0: [0, 0], 1: [0, 0] };
      for (const level of BACK_LEVELS) {
        for (let sd = 1; sd <= 1000; sd++) {
          const p = F.backProblem(level, sd);
          n++;
          if (JSON.stringify(p.rule) !== JSON.stringify(F.ruleFor(level, sd))) wrongRule++;
          if (p.y !== F.evaluate(p.rule, p.x) || F.inverse(p.rule)(p.y) !== p.x) chain++;
          if (!(p.x >= -99 && p.x <= 99)) outOfRange++;
          if (p.x === 0) zero++;
          if (!Number.isInteger(p.x)) halves++;
          if (p.rule.kind === 'mul' || p.rule.kind === 'lin' || p.rule.kind === 'linm' || p.rule.kind === 'divp') { if (!Number.isInteger(p.y)) wholeBad++; }
          if (Number.isInteger(p.x * 2) && !Number.isInteger(p.x)) { if (!['add', 'sub', 'mul', 'lin', 'linm'].includes(p.rule.kind)) notOneInput++; }
          // no other input (to a half) gives this output
          for (let t = -99; t <= 99; t += 0.5) if (t !== p.x && F.evaluate(p.rule, t) === p.y) notOneInput++;
          const fw = F.forwardWords(p.rule), steps = F.inverseSteps(p.rule, p.y);
          if (steps.length !== fw.length) orderBad++;
          steps.forEach((st, i) => {
            const f = fw[fw.length - 1 - i];                       // the last forward step is undone first
            if (st.word !== UNDO[wordOf(f)] + f.slice(wordOf(f).length)) orderBad++;
            const m = /^(−?[\d.]+) ([+−×÷]) ([\d.]+) = (−?[\d.]+)$/.exec(st.text);
            if (!m) { arith++; return; }
            const num = t => Number(t.replace('−', '-'));
            const [a, op, b, c] = [num(m[1]), m[2], num(m[3]), num(m[4])];
            const want = op === '+' ? a + b : op === '−' ? a - b : op === '×' ? a * b : a / b;
            if (Math.abs(want - c) > 1e-9) arith++;
            if (num(m[1]) !== (i === 0 ? p.y : steps[i - 1].value)) arith++;
          });
          if (steps[steps.length - 1].value !== p.x) chain++;
          if (Number.isInteger(p.x)) parity[sd % 2][p.x % 2 === 0 ? 0 : 1]++;
        }
      }
      eq([wrongRule, notOneInput, outOfRange, orderBad, arith, chain, zero, wholeBad], [0, 0, 0, 0, 0, 0, 0, 0],
        `work backwards, ${n} problems: the rule of its number, one input in range, undo steps last-first with the right operations, sums right, outputs whole`);
      ok(halves > 30 && halves < 700, `some answers are halves (${halves} of ${n}), most are not`);
      const share = k => parity[k][0] / (parity[k][0] + parity[k][1]);
      ok(Math.abs(share(0) - share(1)) < 0.08 && share(0) > 0.3 && share(0) < 0.7, 'an even answer is as likely on an even rule number as on an odd one');
    }
    {
      // no answer by position: the answer is not the same sign / size / half every time, and not the first of the table
      const xs = []; for (let sd = 1; sd <= 400; sd++) xs.push(F.backProblem(2, sd).x);
      ok(new Set(xs).size > 15, 'level 2 answers take many different values');
      ok(xs.filter(x => x < 0).length > 40 && xs.filter(x => x > 5).length > 100, 'and are negative now and then and often above 5');
    }
    eq(F.backSet(1, 40, 5).map(p => p.seed), [40, 41, 42, 43, 44], 'a worksheet set runs on consecutive rule numbers');

    // ---- two machines: compose ----
    const kd = (kind, a, b) => ({ kind, a: a || 0, b: b || 0 });
    const PAIRS = [
      [kd('add', 3), kd('mul', 2), 'y = 2(x + 3)', 'y = 2x + 6'],
      [kd('mul', 2), kd('add', 3), 'y = 2x + 3', 'y = 2x + 3'],
      [kd('sub', 4), kd('mul', 3), `y = 3(x ${M} 4)`, `y = 3x ${M} 12`],
      [kd('mul', 3), kd('sub', 4), `y = 3x ${M} 4`, `y = 3x ${M} 4`],
      [kd('lin', 3, 2), kd('add', 5), 'y = 3x + 2 + 5', 'y = 3x + 7'],
      [kd('lin', 3, 2), kd('sub', 2), `y = 3x + 2 ${M} 2`, 'y = 3x'],
      [kd('mul', 4), kd('lin', 2, 5), 'y = 2(4x) + 5', 'y = 8x + 5'],
      [kd('sub', 3), kd('linm', 2, 5), `y = 2(x ${M} 3) ${M} 5`, `y = 2x ${M} 11`],
      [kd('linm', 4, 3), kd('mul', 2), `y = 2(4x ${M} 3)`, `y = 8x ${M} 6`],
      [kd('add', 2), kd('add', 7), 'y = x + 2 + 7', 'y = x + 9'],
    ];
    PAIRS.forEach(([r1, r2, want, wantSimple], i) => {
      const c = F.compose(r1, r2);
      eq([c.text, c.simple], [want, wantSimple], `pair ${i + 1}: ${F.text(r1)} then ${F.text(r2)}`);
    });
    ok(F.compose(kd('add', 5), kd('sub', 5)).identity && !F.compose(kd('add', 5), kd('sub', 4)).identity, 'a pair that cancels to y = x is flagged');
    eq(F.compose(kd('add', 3), kd('mul', 2)).same, false, 'a combined text that is not yet simple is not "same"');
    eq(F.compose(kd('mul', 2), kd('add', 3)).same, true, 'a combined text already simple is "same"');
    eq(F.speakExpr('y = 2(x + 3)'), 'y equals 2 times the quantity x plus 3 end quantity', 'the combined rule spoken');
    {
      const evalText = (t, x) => Function('x', 'return ' + t.replace(/^y = /, '').split(M).join('-').replace(/(\d)x/g, '$1*x').replace(/(\d|\))\(/g, '$1*('))(x);
      let bad = 0, shape = 0, ident = 0, matters = 0, matters1 = 0, total = 0, oneTwoStep = 0, kinds = 0, secondTwo = 0, order = new Set();
      for (const level of [1, 2]) {
        for (let sd = 1; sd <= 1000; sd++) {
          const pair = F.makePair(level, sd);
          const c = F.compose(pair.r1, pair.r2);
          total++;
          for (let x = -6; x <= 9; x++) {
            const want = F.evaluate(pair.r2, F.evaluate(pair.r1, x));
            if (evalText(c.text, x) !== want || evalText(c.simple, x) !== want || F.evaluate(c.rule, x) !== want) bad++;
          }
          for (const t of [c.text, c.simple]) if (/\+ -|(^|[^\d])1x|(^|[^\d])0x|[+−] 0( |$)|\(\)| {2}| $/.test(t)) shape++;
          if (c.identity || c.text === 'y = x' || c.simple === 'y = x') ident++;
          if (F.swapMatters(pair)) { matters++; if (level === 1) matters1++; }
          const lv = k => ['add', 'sub', 'mul'].includes(k) ? 1 : 2;
          if (![pair.r1, pair.r2].every(r => KINDS12.includes(r.kind))) kinds++;
          if (level === 1 && !(lv(pair.r1.kind) === 1 && lv(pair.r2.kind) === 1)) oneTwoStep++;
          if (level === 2 && !(lv(pair.r1.kind) + lv(pair.r2.kind) === 3)) oneTwoStep++;
          if (level === 2 && lv(pair.r2.kind) === 2) secondTwo++;
          order.add(pair.r1.kind + '>' + pair.r2.kind);
        }
      }
      eq([bad, shape, ident, kinds, oneTwoStep], [0, 0, 0, 0, 0], 'two machines, 2,000 pairs: both forms equal r2(r1(x)), no "+ -", "1x", "+ 0" or "0x", never y = x, every kind from levels 1 and 2, level 1 two one-steps, level 2 one of each');
      ok(matters1 >= 700 && matters / total >= 0.8, `swapping the machines changes the rule for most pairs (level 1: ${matters1} of 1,000; both levels ${matters} of ${total}; at least half wanted)`);
      ok(secondTwo > 350 && secondTwo < 650, `at level 2 the two-step machine is first about half the time (second in ${secondTwo} of 1,000)`);
      ok(order.size >= 12, `the machines come in many orders (${order.size} kinds of pair)`);
    }
    let threwC = false; try { F.compose(kd('sq'), kd('add', 2)); } catch (e) { threwC = true; }
    let threwP = false; try { F.makePair(3, 1); } catch (e) { threwP = true; }
    eq([threwC, threwP], [true, true], 'two machines take levels 1 and 2 only');
    eq(JSON.stringify(F.makePair(2, 77)), JSON.stringify(F.makePair(2, 77)), 'the same rule number gives the same pair');

    // ---- "Graph it": two points on 110's plane ----
    {
      let bad = 0, none = 0, count = 0;
      for (const level of BACK_LEVELS) {
        for (let sd = 1; sd <= 1000; sd++) {
          const rule = F.ruleFor(level, sd);
          const pts = F.linePoints(x => F.evaluate(rule, x), [4, 7.5, 40]);
          count++;
          if (!pts) { none++; continue; }
          const [p, q] = pts;
          if (pts.length !== 2 || p[0] >= q[0] || !pts.every(([x, y]) => Number.isInteger(x) && Number.isInteger(y) && Math.abs(x) <= 10 && Math.abs(y) <= 10 && F.evaluate(rule, x) === y)) bad++;
        }
      }
      eq([bad, none, count], [0, 0, 3000], 'a straight rule of levels 1, 2 and 4 always gives two whole points on the plane, on its line');
      eq(F.linePoints(x => 2 * x + 3, [1, 2]), [[1, 5], [2, 7]], 'the class\'s own inputs come first');
      eq(F.linePoints(x => 2 * x + 3, [9]), [[0, 3], [1, 5]], 'an input whose output is off the plane is skipped');
      eq(F.linePoints(x => 100 * x + 50, []), null, 'no two points: null (the button is not shown)');
      eq(F.linePoints(x => 12 * x + 11, []), [[-1, -1], [-0.5, 5]], 'a steep line with one whole point gets half-unit points that 110 can hold');
      ok(F.linePoints(x => 2 * x + 3, [9, 1]).every(p => Number.isInteger(p[0]) && Number.isInteger(p[1])), 'and are whole');
      ok([1, 2, 4].every(l => F.isLinear(F.ruleFor(l, 5))) && [3, 5].every(l => !F.isLinear(F.ruleFor(l, 5))), 'levels 1, 2 and 4 are straight, 3 and 5 are not');
    }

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
  ['lin undo in the wrong order', "case 'lin': plan = [['−', b], ['÷', a]]; break;", "case 'lin': plan = [['÷', a], ['−', b]]; break;"],
  ['linm undo subtracts', "case 'linm': plan = [['+', b], ['÷', a]]; break;", "case 'linm': plan = [['−', b], ['÷', a]]; break;"],
  ['divp undo divides', "case 'divp': plan = [['−', b], ['×', a]]; break;", "case 'divp': plan = [['−', b], ['÷', a]]; break;"],
  ['a pair may cancel', 'if (!compose(first, second).identity) return pair;', 'return pair;'],
  ['mostly commuting pairs', 'if (r() < 0.75) {', 'if (r() < 0.05) {'],
  ['compose forgets the bracket', "case 'mul': t = a + '(' + inner + ')'; break;", "case 'mul': t = a + inner; break;"],
  ['compose constant', 'c = l2.m * l1.c + l2.c;', 'c = l1.c + l2.c;'],
  ['simplified 1x', "var s = 'y = ' + (m === 1 ? '' : m) + 'x';", "var s = 'y = ' + m + 'x';"],
  ['simplified + 0', "if (c > 0) s += ' + ' + c;", "if (c >= 0) s += ' + ' + c;"],
  ['level 5 takes negatives', '(!Number.isInteger(x) || x < 0 || x > 6)', '(!Number.isInteger(x) || x > 6)'],
  ['apow2 a from 2 to 5', 'rule.a = 3 + 2 * int(r, 0, 1);', 'rule.a = int(r, 2, 5);'],
  ['3^x is 2^x', "case 'pow3': v = Math.pow(3, x); break;", "case 'pow3': v = Math.pow(2, x); break;"],
  ['back answer may be 0', 'while (x === 0 || x === 1);', 'while (false);'],
  ['back offered for squares', "if (level !== 1 && level !== 2 && level !== 4) throw", "if (false) throw"],
  ['a half answer for any odd a', 'rule.a % 2 === 0', 'true'],
  ['line points off the plane', 'Math.abs(y) <= 10', 'Math.abs(y) <= 20'],
  ['level 5 order', 'return [1, 2, 3, 0, 4, 5, 6];', 'return [6, 5, 4, 3, 2, 1, 0];'],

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
