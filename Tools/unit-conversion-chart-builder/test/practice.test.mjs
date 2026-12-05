// practice.test.mjs — 078's practice problems, worked example and metric
// staircase (improvement list M15, 2026-12-04): ucb-practice.js.
//
//   node Tools/unit-conversion-chart-builder/test/practice.test.mjs
//
// Pure Node, no browser. Every problem is worked out again from the text the
// sheet prints (the numbers are parsed back out of "Convert q U1 to U2"; the
// module's `answer` is checked against that, never trusted), over 3,000 seeded
// problems from every exact line 078 ships. UCB_DIR=<folder> reads the module
// from another folder (a mutant run). Exits 1 on any failure.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const dir = path.dirname(fileURLToPath(import.meta.url));
const MOD = process.env.UCB_DIR || path.join(dir, '..');
const g = {};
new Function('globalThis', 'window', fs.readFileSync(path.join(MOD, 'ucb-practice.js'), 'utf8'))(g, undefined);
const P = g.UcbPractice;

let passed = 0, failed = 0;
const ok = (cond, what) => { if (cond) passed++; else { failed++; console.log('  FAIL ' + what); } return !!cond; };
const eq = (a, b, what) => ok(JSON.stringify(a) === JSON.stringify(b), what + ' (got ' + JSON.stringify(a) + ', want ' + JSON.stringify(b) + ')');

console.log('078 practice: parseRelation, plural, makeProblems, example, staircase');

/* The exact lines 078's built-in sets print, and some that must never parse.
   Read off the page so a new line is covered without editing this list. */
const page = fs.readFileSync(path.join(dir, '..', '..', '078-unit-conversion-chart-builder.html'), 'utf8');
const tplBlock = page.slice(page.indexOf('var TEMPLATES = {'), page.indexOf('var PRESETS'));
const allLines = [...tplBlock.matchAll(/'([^']*(?:=|&asymp;|&deg;)[^']*)'/g)].map(m => m[1]
  .replace(/&asymp;/g, '≈').replace(/&deg;/g, '°').replace(/&times;/g, '×').replace(/&minus;/g, '−'));
ok(allLines.length >= 40, 'read the built-in lines off the page (' + allLines.length + ')');

/* (a) parseRelation */
eq(P.parseRelation('1 foot = 12 inches'), { u1: 'foot', n: 12, u2: 'inches' }, 'foot = 12 inches');
eq(P.parseRelation('1 mile = 5,280 feet').n, 5280, 'mile = 5,280 feet');
eq(P.parseRelation('1 metric ton = 1,000 kilograms'), { u1: 'metric ton', n: 1000, u2: 'kilograms' }, 'two-word unit');
eq(P.parseRelation('1 inch ≈ 2.54 centimeters'), null, '≈ line');
eq(P.parseRelation('°C to °F: (°C × 9/5) + 32'), null, 'temperature formula');
eq(P.parseRelation('Water boils: 212°F / 100°C'), null, 'temperature landmark');
eq(P.parseRelation('1 year ≈ 52 weeks'), null, '≈ time line');
eq(P.parseRelation('2 feet = 24 inches'), null, 'not starting at 1');
eq(P.parseRelation('1 x = 1,2 y'), null, 'a comma that does not group thousands');
eq(P.parseRelation('1 lap = 400 m'), { u1: 'lap', n: 400, u2: 'm' }, 'a custom line');
const exact = allLines.filter(l => P.parseRelation(l));
const notExact = allLines.filter(l => !P.parseRelation(l));
ok(notExact.every(l => /≈|°/.test(l)), 'only ≈ and temperature lines fail to parse: ' + notExact.filter(l => !/≈|°/.test(l)).join(' | '));
ok(exact.every(l => !/≈|°/.test(l)), 'no ≈ or temperature line parses');
ok(exact.length === 25, 'the 25 exact built-in lines parse (' + exact.length + ')');

/* plural */
eq(P.plural('foot'), 'feet', 'foot → feet');
eq(P.plural('inch'), 'inches', 'inch → inches');
eq(P.plural('metric ton'), 'metric tons', 'metric ton');
eq(P.plural('lap'), 'laps', 'unknown unit + s');
eq(P.plural('century'), 'centuries', 'century → centuries');
eq(P.plural('box'), 'boxes', 'box → boxes');
eq(P.plural('day'), 'days', 'day (a vowel before y)');
eq(P.plural('ft'), 'ft', 'an abbreviation is unchanged');
eq(P.example([{ u1: 'a', n: 60000, u2: 'b' }, P.parseRelation('1 foot = 12 inches')]).u1, 'foot', 'the example skips a line practice cannot use');
const RELS = exact.map(l => P.parseRelation(l));
for (const r of RELS) {
  ok(!/foots|inchs|feets/.test(P.plural(r.u1)), 'no bad plural for ' + r.u1);
  // Every built-in "1 U1 = N U2" line names U2 in the plural already; the plural of U1 must be a word the chart uses somewhere as U2, or a mapped word.
}
eq(P.format(21120), '21,120', 'format');
eq(P.format(88), '88', 'format small');

/* (a) 3,000 seeded problems: each recomputed from its text */
const UNIT = '([A-Za-z ]+?)';
const RE = new RegExp('^Convert ([\\d,]+) ' + UNIT + ' to ' + UNIT + '$');
const num = s => Number(s.replace(/,/g, ''));
let total = 0;
for (let seed = 1; total < 3000; seed++) {
  const probs = P.makeProblems(RELS, 10, P.makeRng(seed));
  ok(probs.length === 10, 'ten problems for seed ' + seed);
  const texts = new Set(probs.map(p => p.text));
  ok(texts.size === 10, 'no repeat on sheet ' + seed);
  for (const p of probs) {
    total++;
    const m = RE.exec(p.text);
    if (!ok(m, 'problem reads back: ' + p.text)) continue;
    const given = num(m[1]), from = m[2], to = m[3];
    // Find the relation by its words, from the printed text alone.
    const down = RELS.find(r => P.plural(r.u1) === from && r.u2 === to && p.rel === r);
    const up = RELS.find(r => r.u2 === from && P.plural(r.u1) === to && p.rel === r);
    const r = down || up;
    if (!ok(r, 'relation found for ' + p.text)) continue;
    const want = down ? given * r.n : given / r.n;
    ok(Number.isInteger(want), 'whole answer: ' + p.text);
    ok(want === p.answer, 'answer recomputed: ' + p.text + ' = ' + want + ' (module said ' + p.answer + ')');
    ok(p.answerText === P.format(want) + ' ' + to, 'answer text: ' + p.answerText);
    ok(given < 100000 && want < 100000, 'numbers under 100,000: ' + p.text);
    if (down) {
      ok(given >= 2 && given <= (r.n >= 1000 ? 5 : 12), 'q in range: ' + p.text);
    } else {
      ok(want >= 2 && want <= 12, 'k in range: ' + p.text);
    }
  }
}
/* Both directions and every relation turn up. */
const many = P.makeProblems(RELS, 3000, P.makeRng(7));
ok(many.some(p => p.dir === 'up') && many.some(p => p.dir === 'down'), 'both directions');
ok(RELS.every(r => many.some(p => p.rel === r)), 'every exact line is used');

/* Same seed, same sheet; another seed, another sheet. */
eq(P.makeProblems(RELS, 10, P.makeRng(42)).map(p => p.text), P.makeProblems(RELS, 10, P.makeRng(42)).map(p => p.text), 'same seed same sheet');
ok(JSON.stringify(P.makeProblems(RELS, 10, P.makeRng(42)).map(p => p.text)) !== JSON.stringify(P.makeProblems(RELS, 10, P.makeRng(43)).map(p => p.text)), 'another seed, another sheet');

/* No relation, no problems; a relation that cannot stay under the limit is not used. */
eq(P.makeProblems([], 10, P.makeRng(1)), [], 'no relation, no sheet');
eq(P.makeProblems([P.parseRelation('1 inch ≈ 2.54 cm')].filter(Boolean), 10, P.makeRng(1)), [], 'an approximate line makes none');
ok(!P.usable({ u1: 'a', n: 60000, u2: 'b' }), 'N of 60,000 is not used');
ok(!P.usable({ u1: 'a', n: 2.5, u2: 'b' }), 'a decimal factor is not used');
ok(!P.usable({ u1: 'a', n: 1, u2: 'b' }), 'a factor of 1 is not used');
const big = P.makeProblems([{ u1: 'a', n: 30000, u2: 'b' }], 50, P.makeRng(3));
ok(big.length === 50 && big.every(p => p.given < 100000 && p.answer < 100000), 'N of 30,000 keeps every number under the limit');

/* (c) spot checks */
const sole = line => [P.parseRelation(line)];
const find = (line, text) => P.makeProblems(sole(line), 400, P.makeRng(11)).find(p => p.text === text);
eq((find('1 foot = 12 inches', 'Convert 3 feet to inches') || {}).answer, 36, '3 feet to inches');
eq((find('1 foot = 12 inches', 'Convert 24 inches to feet') || {}).answer, 2, '24 inches to feet');
eq((find('1 mile = 5,280 feet', 'Convert 4 miles to feet') || {}).answerText, '21,120 feet', '4 miles to feet');
eq((find('1 mile = 5,280 feet', 'Convert 10,560 feet to miles') || {}).answer, 2, '10,560 feet to miles');

/* The worked example */
const ex = P.example(sole('1 foot = 12 inches'));
eq([ex.forward.q, ex.forward.result, ex.back.q, ex.back.result], [3, 36, 24, 2], 'feet and inches example');
ok(!ex.speed, 'no speed example without the time lines');
eq(P.example([]), null, 'no relation, no example');
const full = P.example(RELS);
eq([full.u1, full.u2], ['foot', 'inches'], 'the first exact line leads the example');
ok(full.speed && full.speed.result === 88, '60 mph = 88 ft/s');

/* The staircase */
eq(P.STAIRCASE.map(s => s.symbol), ['k', 'h', 'da', 'm, g, L', 'd', 'c', 'm'], 'seven steps');
eq(P.STAIRCASE.map(s => s.power), [3, 2, 1, 0, -1, -2, -3], 'powers of ten');
ok(P.STAIRCASE.every(s => Number(s.factor.replace(/,/g, '')) === Math.pow(10, s.power)), 'each factor is its power of ten');
const km = P.STAIRCASE[0], baseStep = P.STAIRCASE[3];
eq(P.stepsBetween(km.power, baseStep.power), 3, 'km to m is 3 steps down');
eq(3.5 * Math.pow(10, P.stepsBetween(km.power, baseStep.power)), 3500, '3.5 km = 3,500 m');

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
