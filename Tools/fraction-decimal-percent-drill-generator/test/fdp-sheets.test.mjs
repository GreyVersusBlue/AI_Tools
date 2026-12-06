// fdp-sheets.test.mjs — 061's Compare and order sheet, Percent sheet and pictures (M14, AI-185).
//
//   node Tools/fraction-decimal-percent-drill-generator/test/fdp-sheets.test.mjs
//
// Pure: runs _shared/rng.js and fdp-sheets.js in a vm and checks, over 5,000 seeds,
//   - every order set has five distinct values, each exact in the form it is shown in
//     (re-read from its text with BigInt, never a float), a sorted key that BigInt
//     cross-multiplication agrees with, and no two values within 0.04 of the line;
//   - every percent-of answer is a whole number equal to p * N / 100, every find-the-whole
//     answer satisfies A * 100 = p * whole, and every change row recomputes
//     (NEW - OLD) / OLD to the percent and direction it states;
//   - a picture shades what it says: bar segments n of d, grid squares floor(percent);
//     and a bar past 25 parts is divided only at tenths, or not at all;
//   - the key's labels on one side of the line never overlap (seed 2763 did);
// and pins the spec's spot checks to literals, so a wrong oracle cannot agree with a wrong
// module. Some mutants of the module are run too: each must be caught.
//
// Exits 1 on any failure.

import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const SITE = path.resolve(HERE, '../../..');
const RNG_SRC = fs.readFileSync(path.join(SITE, '_shared/rng.js'), 'utf8');
const MOD_SRC = fs.readFileSync(path.join(HERE, '../fdp-sheets.js'), 'utf8');

function load(src) {
  const ctx = { Math, JSON };
  ctx.globalThis = ctx;
  vm.createContext(ctx);
  vm.runInContext(RNG_SRC, ctx);
  vm.runInContext(src, ctx);
  return { F: ctx.FdpSheets, Rng: ctx.Rng };
}

/* ── the oracle: whole numbers only ──────────────────────────────────────── */
const bgcd = (a, b) => { a = a < 0n ? -a : a; b = b < 0n ? -b : b; while (b) [a, b] = [b, a % b]; return a; };
// a shown number -> { num, den } BigInt in lowest terms, or null
function readShown(text) {
  let m = /^(-?)(\d+) (\d+)\/(\d+)$/.exec(text);
  let num, den;
  if (m) { den = BigInt(m[4]); num = BigInt(m[2]) * den + BigInt(m[3]); if (BigInt(m[3]) >= den) return null; if (m[1]) num = -num; }
  else if ((m = /^(-?)(\d+)\/(\d+)$/.exec(text))) { num = BigInt(m[2]); den = BigInt(m[3]); if (m[1]) num = -num; }
  else if ((m = /^(-?)(\d+)(?:\.(\d+))?(%?)$/.exec(text))) {
    const frac = m[3] || '';
    num = BigInt(m[2] + frac); den = 10n ** BigInt(frac.length);
    if (m[4]) den *= 100n;
    if (m[1]) num = -num;
  } else return null;
  const g = bgcd(num, den);
  return { num: num / g, den: den / g };
}
const lt = (a, b) => a.num * b.den < b.num * a.den;

/* ── checks over seeds ───────────────────────────────────────────────────── */
const OPTS = [];
for (const difficulty of ['easy', 'medium', 'hard'])
  for (const range of ['proper', 'improper', 'mixed', 'both'])
    for (const negatives of [false, true]) OPTS.push({ difficulty, range, negatives });

function check(F, Rng, seeds) {
  const bad = [];
  const note = (s) => { if (bad.length < 12) bad.push(s); };
  let sets = 0, ofN = 0, wholeN = 0, changeN = 0, pics = 0;
  for (let seed = 1; seed <= seeds; seed++) {
    const opts = OPTS[seed % OPTS.length];
    const rng = Rng.make(seed * 7919);
    const set = F.makeOrderSet(rng, opts);
    sets++;
    const tag = `seed ${seed} ${JSON.stringify(opts)}`;
    if (set.items.length !== 5) { note(`${tag}: ${set.items.length} values, want 5`); continue; }
    const hi = opts.range === 'proper' ? 1n : 3n, lo = opts.negatives ? -hi : 0n, span = hi - lo;
    if (BigInt(set.line.lo) !== lo || BigInt(set.line.hi) !== hi) note(`${tag}: line ${set.line.lo}..${set.line.hi}`);
    const vals = set.items.map((it) => readShown(it.text));
    vals.forEach((v, i) => {
      const it = set.items[i];
      if (!v) { note(`${tag}: ${it.text} does not read as a number`); return; }
      if (v.num !== BigInt(it.num) || v.den !== BigInt(it.den)) note(`${tag}: ${it.text} is not ${it.num}/${it.den}`);
      if (!(v.num > lo * v.den && v.num < hi * v.den)) note(`${tag}: ${it.text} off the line`);
      if (opts.range !== 'proper' && (v.num < 0n ? -v.num : v.num) <= v.den) note(`${tag}: ${it.text} not above 1 in size`);
      if (!opts.negatives && v.num < 0n) note(`${tag}: ${it.text} negative with negatives off`);
      const allowed = [2, 4, 5, 8, 10, 20, 25].concat(opts.difficulty === 'easy' ? [] : [3, 6, 12]).map(BigInt);
      if (!allowed.some((d) => d % v.den === 0n)) note(`${tag}: ${it.text} denominator ${v.den} not allowed`);
      if (it.form !== 'fraction' && !/^-?\d+(\.\d+)?%?$/.test(it.text)) note(`${tag}: ${it.text} shown as ${it.form}`);
      if (it.form === 'fraction' && !/\//.test(it.text)) note(`${tag}: ${it.text} shown as fraction without a bar`);
      if (opts.range === 'mixed' && it.form === 'fraction' && !/ /.test(it.text)) note(`${tag}: ${it.text} not mixed on a mixed sheet`);
      if (opts.range === 'improper' && / /.test(it.text)) note(`${tag}: ${it.text} mixed on an improper sheet`);
    });
    if (opts.negatives && !vals.some((v) => v && v.num < 0n)) note(`${tag}: no negative value`);
    for (let i = 0; i < 5; i++) for (let j = i + 1; j < 5; j++) {
      const a = vals[i], b = vals[j];
      if (!a || !b) continue;
      const diff = a.num * b.den - b.num * a.den;
      if (diff === 0n) note(`${tag}: ${set.items[i].text} and ${set.items[j].text} are equal`);
      // |a - b| >= 0.04 * span  <=>  |diff| * 100 >= 4 * span * a.den * b.den
      if ((diff < 0n ? -diff : diff) * 100n < 4n * span * a.den * b.den) note(`${tag}: ${set.items[i].text} and ${set.items[j].text} closer than 0.04 of the line`);
    }
    const want = vals.slice().sort((a, b) => (lt(a, b) ? -1 : lt(b, a) ? 1 : 0)).map((v) => `${v.num}/${v.den}`);
    const got = set.sorted.map((it) => { const v = readShown(it.text); return v ? `${v.num}/${v.den}` : '?'; });
    if (JSON.stringify(got) !== JSON.stringify(want)) note(`${tag}: key ${set.sorted.map((x) => x.text)} is not least to greatest`);
    // the key line marks each value once, labelled as shown
    const svg = F.lineSvg(set, true);
    for (const it of set.items) if (!svg.includes('>' + it.text + '</text>')) note(`${tag}: key line lacks ${it.text}`);
    if ((svg.match(/<circle /g) || []).length !== 5) note(`${tag}: key line marks ${(svg.match(/<circle /g) || []).length} points`);
    if (/<circle /.test(F.lineSvg(set, false))) note(`${tag}: the blank line has marks`);
    // key labels on the same side (every other one) never touch, keep their order, stay on the sheet
    const lx = F.keyLabelX(set.sorted, set.line);
    for (let k = 0; k < 5; k++) {
      const half = F.labelWidth(set.sorted[k].text) / 2;
      if (lx[k] - half < -0.01 || lx[k] + half > 720.01) note(`${tag}: key label ${set.sorted[k].text} off the line's box`);
      if (k >= 2 && lx[k] - lx[k - 2] < half + F.labelWidth(set.sorted[k - 2].text) / 2 - 0.01) note(`${tag}: key labels ${set.sorted[k - 2].text} and ${set.sorted[k].text} overlap`);
    }

    // percent rows
    for (const r of F.makePercentRows(rng, 12)) {
      if (r.kind === 'of') {
        ofN++;
        if (!F.OF_PERCENTS.includes(r.p) || r.n % 20 !== 0 || r.n < 20 || r.n > 200) note(`of: ${r.problem} outside the spec's p and N`);
        if (BigInt(r.p) * BigInt(r.n) % 100n !== 0n || BigInt(r.answer) * 100n !== BigInt(r.p) * BigInt(r.n)) note(`of: ${r.problem} ${r.key}`);
        if (r.key !== String(r.p * r.n / 100)) note(`of: key ${r.key}`);
      } else if (r.kind === 'whole') {
        wholeN++;
        if (!F.WHOLE_PERCENTS.includes(r.p) || r.answer % 20 !== 0 || r.answer < 20 || r.answer > 200) note(`whole: ${r.problem} -> ${r.answer}`);
        if (!Number.isInteger(r.a) || BigInt(r.a) * 100n !== BigInt(r.p) * BigInt(r.answer)) note(`whole: ${r.problem} -> ${r.answer}`);
      } else {
        changeN++;
        const from = BigInt(r.from), to = BigInt(r.to);
        if (!Number.isInteger(r.from) || !Number.isInteger(r.to) || r.from % 20 !== 0 || r.to <= 0) note(`change: ${r.problem}`);
        const m = /^(\d+)% (increase|decrease)$/.exec(r.key);
        if (!m) { note(`change: key ${r.key}`); continue; }
        const p = BigInt(m[1]);
        const d = to - from;
        if ((d < 0n ? -d : d) * 100n !== p * from) note(`change: ${r.problem} is not ${r.key}`);
        if ((d > 0n) !== (m[2] === 'increase')) note(`change: ${r.problem} direction ${m[2]}`);
        const list = m[2] === 'increase' ? F.UP_PERCENTS : F.DOWN_PERCENTS;
        if (!list.includes(Number(p))) note(`change: ${r.key} not from the spec's list`);
      }
    }

    // pictures: shade what they say
    for (const it of set.items) {
      if (it.num < 0) continue;
      pics++;
      const n = it.num, d = it.den;
      const bars = F.barCount(n, d);
      if (bars.reduce((s, x) => s + x, 0) !== n || bars.some((x) => x < 1 || x > d) || bars.slice(0, -1).some((x) => x !== d)) note(`bar ${n}/${d}: ${bars}`);
      const barSvg = F.barSvg(n, d);
      const shaded = [...barSvg.matchAll(/<rect x="1" y="[\d.]+" width="([\d.]+)" height="16" fill/g)].map((x) => Math.round(Number(x[1]) / (150 / d)));
      if (JSON.stringify(shaded) !== JSON.stringify(bars)) note(`bar svg ${n}/${d} shades ${shaded}, want ${bars}`);
      const g = F.gridCount(n, d);
      const total = g.grids.reduce((s, x) => s + x, 0);
      if (BigInt(total) !== (100n * BigInt(n)) / BigInt(d)) note(`grid ${n}/${d}: ${total} squares, want floor of ${100 * n / d}`);
      if (g.exact !== ((100n * BigInt(n)) % BigInt(d) === 0n)) note(`grid ${n}/${d}: exact ${g.exact}`);
      const sq = (F.gridSvg(n, d).match(/fill-opacity/g) || []).length;
      if (sq !== total) note(`grid svg ${n}/${d}: ${sq} squares drawn, want ${total}`);
    }
  }
  // the key labels of seed 2763's set on the page: -2 1/10 and -1 7/12, 57px apart on one side
  {
    const it = (num, den, text) => ({ num, den, text });
    const sorted = [it(-21, 10, '-2 1/10'), it(-2, 1, '-2'), it(-19, 12, '-1 7/12'), it(1, 2, '0.5'), it(2, 1, '2')];
    const lx = F.keyLabelX(sorted, { lo: -3, hi: 3 });
    const need = (F.labelWidth('-2 1/10') + F.labelWidth('-1 7/12')) / 2;
    if (!(lx[2] - lx[0] >= need - 0.01)) note(`-2 1/10 and -1 7/12 labels ${Math.round(lx[2] - lx[0])}px apart, need ${need}`);
  }
  // bar dividers: one per part up to 25 parts; past that only tenths (den a multiple of 10)
  // or none, so a den-100 bar is not 99 lines that print solid black (AI-185b)
  for (let d = 2; d <= 100; d++) {
    for (const n of [d - 1, d + 1, 5 * d - 1]) {
      const svg = F.barSvg(n, d), nBars = F.barCount(n, d).length;
      const lines = (svg.match(/<line /g) || []).length;
      const want = nBars * (d <= 25 ? d - 1 : d % 10 === 0 ? 9 : 0);
      if (lines !== want) note(`bar svg ${n}/${d}: ${lines} dividers, want ${want}`);
    }
  }
  return { bad, counts: { sets, ofN, wholeN, changeN, pics } };
}

let failed = 0, passed = 0;
const ok = (c, label) => { if (c) passed++; else { failed++; console.log('  FAIL ' + label); } };
const eq = (a, b, label) => ok(JSON.stringify(a) === JSON.stringify(b), `${label} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);

const { F, Rng } = load(MOD_SRC);

/* ── 1. 5,000 seeds ─────────────────────────────────────────────────────── */
{
  const { bad, counts } = check(F, Rng, 5000);
  bad.forEach((b) => console.log('   ' + b));
  eq(bad.length, 0, 'over 5,000 seeds every order set, percent row and picture checks out');
  ok(counts.ofN > 15000 && counts.wholeN > 15000 && counts.changeN > 15000, `each percent kind drawn many times (${JSON.stringify(counts)})`);
}

/* ── 2. the spec's spot checks, as literals ─────────────────────────────── */
eq(F.ofRow(30, 80).key, '24', '30% of 80 is 24');
eq(F.ofRow(75, 60).key, '45', '75% of 60 is 45');
eq(F.wholeRow(18, 45).key, '40', '18 is 45% of 40');
eq(F.wholeRow(18, 45).problem, '18 is 45% of what number?', 'find-the-whole wording');
eq(F.changeRow(40, 50).key, '25% increase', 'from 40 to 50 is a 25% increase');
eq(F.changeRow(80, 60).key, '25% decrease', 'from 80 to 60 is a 25% decrease');
eq(F.ofRow(35, 80).problem, '35% of 80 =', 'percent-of wording');
{
  const set = [F.item(3, 8, 'fraction'), F.item(3, 10, 'decimal'), F.item(45, 100, 'percent'), F.item(1, 2, 'fraction'), F.item(7, 10, 'decimal')];
  eq(set.map((x) => x.text), ['3/8', '0.3', '45%', '1/2', '0.7'], 'the spot-check set reads as written');
  eq(F.sortItems(set).map((x) => x.text), ['0.3', '3/8', '45%', '1/2', '0.7'], '{3/8, 0.3, 45%, 1/2, 0.7} sorts to 0.3, 3/8, 45%, 1/2, 0.7');
}
eq(F.item(1, 8, 'decimal').text, '0.125', '1/8 as a decimal is 0.125');
eq(F.item(1, 8, 'percent').text, '12.5%', '1/8 as a percent is 12.5%');
eq(F.item(1, 3, 'decimal').text, '1/3', 'a third is shown only as a fraction');
eq(F.item(-11, 4, 'fraction', true).text, '-2 3/4', 'a negative mixed number');
eq(F.item(-11, 4, 'percent').text, '-275%', 'a negative percent above 1');
eq(F.barCount(7, 4), [4, 3], '7/4 as bars: one full bar of 4, then 3 of 4');
eq(F.gridCount(1, 3), { grids: [33], exact: false }, '1/3 shades 33 squares, not exactly');
eq(F.gridCount(7, 4), { grids: [100, 75], exact: true }, '7/4 shades a full grid and 75');
eq(F.pictureHtml('-3/4', 'bar', true).html, 'n/a', 'a negative row has no picture');
eq(F.pictureHtml('1/3', 'grid', true).html.split('pic-note">')[1], 'about 33 1/3 of 100 (33 squares shaded)</div>', 'the key says "about" and the exact value under 1/3\'s grid');
eq(F.pictureHtml('3/8', 'grid', true).html.split('pic-note">')[1], 'about 37.5 of 100 (37 squares shaded)</div>', '3/8: about 37.5, 37 shaded');
eq(F.pictureHtml('7/4', 'grid', true).html.split('pic-note">')[1], '1 full grid + 75 of 100</div>', '7/4: a full grid and 75');
eq(F.pictureHtml('2 1/6', 'grid', true).html.split('pic-note">')[1], '2 full grids + about 16 2/3 of 100 (16 squares shaded)</div>', '2 1/6: two full grids and about 16 2/3');
ok(!/about/.test(F.pictureHtml('1/3', 'grid', false).html), 'the worksheet does not');
ok(/>1 full bar \+ 3 of 4</.test(F.pictureHtml('1 3/4', 'bar', true).html), 'the key counts 1 3/4 as "1 full bar + 3 of 4"');
ok(/>3 of 4</.test(F.pictureHtml('3/4', 'bar', true).html), 'and 3/4 as "3 of 4"');
{
  const lines = (n, d) => (F.barSvg(n, d).match(/<line /g) || []).length;
  ok(lines(41, 100) <= 10, `a den-100 bar (41/100) has at most 10 dividers (has ${lines(41, 100)})`);
  eq(lines(41, 100), 9, '41/100 is divided into tenths: 9 dividers');
  eq(lines(271, 100), 27, '2 71/100: three bars of 9 dividers each');
  eq(lines(3, 8), 7, 'a den-8 bar still has 7 dividers');
  eq(lines(13, 8), 14, '1 5/8: two bars of 7');
  eq(lines(5, 37), 0, 'a den-37 bar has no dividers');
  ok(/<rect x="1" y="1" width="61.5" height="16" fill/.test(F.barSvg(41, 100)), '41/100 still shades exactly 41/100 of the bar');
}
eq(F.setsFor(12), 4, '12 rows make 4 sets');
{
  // the same seed, the same sheet
  const a = F.makeOrderSets(Rng.make(42), 4, { difficulty: 'medium', range: 'proper' }).map((s) => s.items.map((x) => x.text));
  const b = F.makeOrderSets(Rng.make(42), 4, { difficulty: 'medium', range: 'proper' }).map((s) => s.items.map((x) => x.text));
  eq(a, b, 'a seed reprints the order sheet');
  ok(!/Math\.random/.test(MOD_SRC), 'the module never calls Math.random');
}

/* ── 3. mutants: each must be caught by section 1 ───────────────────────── */
const MUTANTS = [
  ['sort by float text', 'return items.slice().sort(function (a, b) { return less(a, b) ? -1 : less(b, a) ? 1 : 0; });', 'return items.slice().sort(function (a, b) { return a.text < b.text ? -1 : 1; });'],
  ['no gap rule', 'return diff * 100 >= MIN_GAP * 100 * span * a.den * b.den;', 'return true;'],
  ['change percent off the new value', 'var p = Math.abs(to - from) * 100 / from;', 'var p = Math.abs(to - from) * 100 / to;'],
  ['percent-of off by one', "answer: p * n / 100, problem: p + '% of ' + n + ' =', key: String(p * n / 100)", "answer: p * n / 100, problem: p + '% of ' + n + ' =', key: String(p * n / 100 + 1)"],
  ['grid rounds', 'if (rem) out.push(Math.floor(100 * rem / den));', 'if (rem) out.push(Math.round(100 * rem / den));'],
  ['bar drops the remainder', 'if (num % den) out.push(num % den);', ''],
  ['every part divided past 25', 'return den % 10 === 0 ? den / 10 : den;', 'return 1;'],
  ['tenths not divided', 'return den % 10 === 0 ? den / 10 : den;', 'return den;'],
  ['key labels not nudged', 'if (over > 0) { xs[a] -= over / 2; xs[b] += over / 2; }', ''],
  ['thirds as decimals', "if (form !== 'fraction' && !terminates(v)) form = 'fraction';", ''],
];
for (const [name, from, to] of MUTANTS) {
  if (!MOD_SRC.includes(from)) { ok(false, `mutant "${name}": its text is not in the module`); continue; }
  const m = load(MOD_SRC.replace(from, to));
  let caught;
  try { caught = check(m.F, m.Rng, 1500).bad.length > 0; } catch { caught = true; }
  ok(caught, `mutant "${name}" is caught`);
}

console.log(`\nfdp-sheets: ${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
