// td-generate.test.mjs — 122 Tape Diagram Builder's seeded practice problems (TapeGen). Pure Node.
//
//   node Tools/tape-diagram-builder/test/td-generate.test.mjs   (npm run test:tape-generate)
//
// Pins, over 2,000 seeds per kind: every problem is a td-core model solve() accepts, with whole answers at
// the asked place equal to the generator's own arithmetic; the text's numbers include the model's known
// value; the answer is 2 or more and is not one of the numbers in the text; the last sentence is a
// question that names its unit; no gendered pronoun, no "1 stickers", no "a" before a vowel sound, "as
// much" for money and "as many" for things, two people never share a name; every line of the key's
// working is arithmetic that comes out right and the last one names the answer; the same seed is the
// same problem. Over 1,000 seeds x (6 and 8 problems): a sheet never repeats a problem, deals the five
// kinds evenly, and never shows a pattern in the kinds, the part asked, bigger-or-smaller first or the
// answers (checked here by its own code, not the sheet builder's); a one-kind sheet is allowed to repeat
// the kind. The model never carries the answer. Exits 1 on any failure.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ctx = {}; ctx.globalThis = ctx; vm.createContext(ctx);
for (const f of ['../../../_shared/rng.js', '../td-core.js', '../td-generate.js']) vm.runInContext(fs.readFileSync(path.join(HERE, f), 'utf8'), ctx);
const G = ctx.TapeGen, T = ctx.TapeModel;

let passed = 0, failed = 0;
const fails = {};
const ok = (c, m) => { if (c) passed++; else { failed++; fails[m] = (fails[m] || 0) + 1; if (fails[m] <= 3) console.log('  FAIL ' + m); } };
const plain = x => JSON.parse(JSON.stringify(x));
const KINDS = G.KINDS.map(k => k.id);
const SEEDS = 2000;

/* ---------- one problem ---------- */
function evalLine(line) {
  // every "a op b = c" in a line must hold (money signs and commas ignored)
  const re = /\$?(\d+)\s*([+−×÷])\s*\$?(\d+)\s*=\s*\$?(\d+)/g;
  let m, n = 0, good = true;
  while ((m = re.exec(line))) {
    n++;
    const a = +m[1], b = +m[3], c = +m[4];
    const v = m[2] === '+' ? a + b : m[2] === '−' ? a - b : m[2] === '×' ? a * b : a / b;
    if (v !== c) good = false;
  }
  return { n, good };
}
const variants = {}, themes = {};
for (const kind of KINDS) {
  variants[kind] = {}; themes[kind] = {};
  for (let seed = 1; seed <= SEEDS; seed++) {
    const p = G.fromSeed(kind, seed);
    const again = G.fromSeed(kind, seed);
    ok(JSON.stringify(p) === JSON.stringify(again), `same seed, same problem (${kind})`);
    variants[kind][p.variant] = (variants[kind][p.variant] || 0) + 1;
    themes[kind][p.theme] = (themes[kind][p.theme] || 0) + 1;
    const m = p.model, r = T.solve(m);
    ok(r.ok, `solve() accepts (${kind})`);
    if (!r.ok) continue;
    const at = p.ask.total ? r.total : p.ask.seg == null ? r.tapes[p.ask.tape] : r.values[p.ask.tape][p.ask.seg];
    ok(at.d === 1 && at.n === p.answer.n, `the answer at the asked place is the whole number (${kind})`);
    ok(r.values.every(vs => vs.every(v => v.d === 1)), `every part is whole (${kind})`);
    ok(p.answer.n >= 2, `answer is 2 or more (${kind})`);
    ok(!p.nums.includes(p.answer.n), `the answer is not one of the numbers in the text (${kind}: ${p.text})`);
    ok(p.nums.includes(+m.known.value), `the known value ${m.known.value} is in the text (${kind})`);
    ok(m.problem === p.text && m.known.value === String(+m.known.value), `the model carries the text and a plain known value (${kind})`);
    ok(!JSON.stringify(Object.assign({}, m, { problem: '' })).includes('?') || m.total.label === '?', `the question mark only in the bracket label (${kind})`);
    ok(!/answer/i.test(JSON.stringify(m)), `no answer field in the model (${kind})`);
    const last = p.text.split(/(?<=[.?])\s+/).pop();
    ok(/^(How (many|much)|What is)\b.*\?$/.test(last), `the last sentence is a question: ${last}`);
    if (p.model.money) ok(/money|\$|price|cost/i.test(last), `a money question says so: ${last}`);
    else ok(new RegExp(p.answer.text.replace(/^\d+ /, '').split(' ')[0]).test(last) || /How many/.test(last), `the question names the unit (${kind}): ${last}`);
    ok(!/\b(he|she|his|her|hers|him|himself|herself)\b/i.test(p.text), `no gendered pronoun (${kind}): ${p.text}`);
    ok(!/(^|[^\d:/])\b1 (?![:\d])[a-z]/i.test(p.text.replace(/\$1\b/g, '')), `no "1 things": ${p.text}`);
    ok(!/\b(a|an) [^ ]/.test(p.text.replace(/\ba (?=[^aeiou])/gi, '')) || !/\ba [aeiou]/i.test(p.text), `a / an: ${p.text}`);
    ok(!/\ban [^aeiouAEIOU]/.test(p.text), `an before a consonant: ${p.text}`);
    if (p.model.money) ok(!/as many/.test(p.text), `as much for money: ${p.text}`);
    else ok(!/as much/.test(p.text), `as many for things: ${p.text}`);
    ok(p.names.length === new Set(p.names).size, `two people never share a name`);
    ok(/^[A-Z]/.test(p.text) && /[.?]$/.test(p.text) && !/ {2}/.test(p.text), `well-formed text: ${p.text}`);
    ok(p.text.length <= 330, `the text fits on a projector: ${p.text.length}`);
    // the key
    let arith = 0, allGood = true;
    p.steps.forEach(l => { const e = evalLine(l); arith += e.n; if (!e.good) allGood = false; });
    ok(allGood, `every step's arithmetic holds (${kind} #${seed}: ${p.steps.join(' / ')})`);
    ok(arith >= 1, `the key has arithmetic (${kind})`);
    ok(new RegExp('(^|[^\\d])' + p.answer.n + '(\\D|$)').test(p.steps[p.steps.length - 1]) || p.steps.slice(-1)[0].includes(String(p.answer.n)), `the last step names the answer ${p.answer.n}: ${p.steps.slice(-1)[0]}`);
    ok(p.answer.line === 'Answer: ' + p.answer.text + '.' && (p.model.money ? /^\$\d+$/.test(p.answer.text) : /^\d+ [a-z]/.test(p.answer.text)), `the answer carries its unit: ${p.answer.line}`);
    // sizes
    ok(m.tapes.length <= T.MAX_TAPES && m.tapes.every(t => T.unitsOf(t) <= T.MAX_UNITS), 'within td-core limits');
    ok(JSON.stringify(T.clean(m)) === JSON.stringify(plain(m)), 'the model is already clean');
  }
}
for (const kind of KINDS) {
  const vs = Object.keys(variants[kind]);
  ok(vs.length >= 2, `${kind}: more than one variant (${vs.join(', ')})`);
  const total = Object.values(variants[kind]).reduce((a, b) => a + b, 0);
  ok(Object.values(themes[kind]).every(n => n / total < 0.3), `${kind}: no context takes over (${JSON.stringify(themes[kind])})`);
  ok(Object.keys(themes[kind]).length >= (kind === 'comparison' ? 12 : 8), `${kind}: many contexts (${Object.keys(themes[kind]).length})`);
}

/* ---------- 'any' draws the kind from the seed ---------- */
{
  const seen = {};
  for (let s = 1; s <= 300; s++) { const p = G.fromSeed('any', s); seen[p.kind] = 1; ok(JSON.stringify(p) === JSON.stringify(G.fromSeed('any', s)), 'any: same seed, same problem'); }
  ok(Object.keys(seen).length === 5, 'any reaches all five kinds');
}

/* ---------- sheets ---------- */
const independent = {
  patterned(seq) {   // written again here, not borrowed from td-generate.js
    const n = seq.length; if (n < 4) return false;
    if (seq.every(x => x === seq[0])) return true;
    let p2 = true, p3 = n >= 6, run = 1, runMax = 1;
    for (let i = 2; i < n; i++) if (seq[i] !== seq[i - 2]) p2 = false;
    for (let i = 3; i < n; i++) if (seq[i] !== seq[i - 3]) p3 = false;
    for (let i = 1; i < n; i++) { run = seq[i] === seq[i - 1] ? run + 1 : 1; runMax = Math.max(runMax, run); }
    return p2 || p3 || runMax >= 4;
  },
  numbers(a) {
    const n = a.length; if (n < 4) return false;
    const d = a.slice(1).map((x, i) => x - a[i]);
    const mono = d.every(x => x > 0) || d.every(x => x < 0);
    const zig = d.slice(1).every((x, i) => x * d[i] < 0);
    const ap = d.every(x => x === d[0]);
    return mono || zig || ap;
  }
};
const dist = { ask: {}, big: { true: 0, false: 0 }, parity: { even: 0, odd: 0 }, themeMax: 0, names: 0 };
for (const count of [6, 8]) {
  for (let seed = 1; seed <= 1000; seed++) {
    const sh = G.sheet({ seed, count }), pr = sh.problems, tag = `sheet ${count}/${seed}`;
    ok(pr.length === count, `${tag}: ${count} problems`);
    ok(sh.flaw === null, `${tag}: the sheet builder found no flaw (${sh.flaw})`);
    ok(JSON.stringify(G.sheet({ seed, count })) === JSON.stringify(sh), `${tag}: same seed, same sheet`);
    ok(new Set(pr.map(p => p.text)).size === count, `${tag}: no problem twice`);
    const kc = {}; pr.forEach(p => kc[p.kind] = (kc[p.kind] || 0) + 1);
    ok(Object.keys(kc).length === 5 && Math.max(...Object.values(kc)) - Math.min(...Object.values(kc)) <= 1, `${tag}: the five kinds dealt evenly (${JSON.stringify(kc)})`);
    ok(!independent.patterned(pr.map(p => p.kind)), `${tag}: no pattern in the kinds`);
    ok(!independent.patterned(pr.map(p => p.props.askMode)), `${tag}: no pattern in the part asked`);
    ok(!independent.patterned(pr.map(p => p.props.bigFirst)), `${tag}: no pattern in bigger-first`);
    ok(!independent.numbers(pr.map(p => p.answer.n)), `${tag}: no pattern in the answers`);
    ok(new Set(pr.map(p => p.answer.n)).size === count, `${tag}: no two answers alike`);
    const ask = {}; pr.forEach(p => ask[p.props.askMode] = (ask[p.props.askMode] || 0) + 1);
    ok(Object.keys(ask).length === 3 && Math.max(...Object.values(ask)) - Math.min(...Object.values(ask)) <= 3, `${tag}: the asked part dealt evenly (${JSON.stringify(ask)})`);
    const bt = pr.filter(p => p.props.bigFirst).length;
    ok(Math.abs(bt - (count - bt)) <= 2, `${tag}: bigger-first dealt evenly (${bt} of ${count})`);
    const ev = pr.filter(p => p.answer.n % 2 === 0).length;
    ok(Math.abs(ev - (count - ev)) <= 2, `${tag}: answers odd and even evenly (${ev} even of ${count})`);
    const th = {}; pr.forEach(p => th[p.theme] = (th[p.theme] || 0) + 1);
    dist.themeMax = Math.max(dist.themeMax, ...Object.values(th));
    const nm = {}; pr.forEach(p => p.names.forEach(n => nm[n] = (nm[n] || 0) + 1));
    dist.names = Math.max(dist.names, ...Object.values(nm), 0);
    pr.forEach(p => { dist.ask[p.props.askMode] = (dist.ask[p.props.askMode] || 0) + 1; dist.big[p.props.bigFirst]++; dist.parity[p.answer.n % 2 ? 'odd' : 'even']++; });
    ok(pr.every(p => T.solve(p.model).ok), `${tag}: every problem solves`);
  }
}
ok(dist.themeMax <= 2, `a context is used at most twice on a sheet (max ${dist.themeMax})`);
ok(dist.names <= 2, `a name is used at most twice on a sheet (max ${dist.names})`);
const tot = Object.values(dist.ask).reduce((a, b) => a + b, 0);
ok(Object.values(dist.ask).every(n => n / tot > 0.28 && n / tot < 0.4), `the asked part is dealt about evenly across sheets ${JSON.stringify(dist.ask)}`);
ok(Math.abs(dist.big.true / (dist.big.true + dist.big.false) - 0.5) < 0.05, `bigger-first about half ${JSON.stringify(dist.big)}`);
ok(Math.abs(dist.parity.even / (dist.parity.even + dist.parity.odd) - 0.5) < 0.1, `answers about half even ${JSON.stringify(dist.parity)}`);

/* ---------- one-kind sheets and the options ---------- */
for (const kind of KINDS) {
  for (let seed = 1; seed <= 100; seed++) {
    const sh = G.sheet({ seed, count: 6, kinds: [kind] });
    ok(sh.problems.every(p => p.kind === kind) && sh.problems.length === 6, `${kind}: a one-kind sheet`);
    ok(sh.flaw === null, `${kind} sheet ${seed}: no flaw (${sh.flaw})`);
  }
}
ok(G.sheet({ seed: 5, count: 99 }).problems.length === 12, 'a sheet is at most 12 problems');
ok(G.sheet({ seed: 5, count: 0 }).problems.length === 6, 'a count of 0 falls back to 6');
ok(G.sheet({ seed: 5, kinds: ['nonsense'] }).problems.length === 6, 'unknown kinds fall back to all');
// the six examples and solve() are untouched: td-core.test.mjs pins them; here only that the generator does not mutate them
const ex = JSON.stringify(ctx.TapeModel.solve({ problem: '', tapes: [{ label: '', segments: [{ units: 3 }, { units: 5 }] }], total: { tape: 0 }, known: { where: 'total', value: '40' } }));
ok(JSON.parse(ex).unit.n === 5, 'solve() still gives 5 for 3 : 5 of 40');


/* ---------- solving from the WORDS alone (never reads the model, the steps or the answer) ---------- */
const FR = /(\d+\/\d+|\d+%)/;
const frac = f => f.endsWith('%') ? parseInt(f) / 100 : +f.split('/')[0] / +f.split('/')[1];
function words(kind, text) {
  if (kind === 'ratio') {
    const m = /The ratio of (.+?) to (.+?) is (\d+)\s:\s(\d+)\./.exec(text); if (!m) return null;
    const [g1, g2, u1, u2] = [m[1], m[2], +m[3], +m[4]];
    const rest = text.slice(m.index + m[0].length);
    const k = /There are (\d+) ([^.]+)\./.exec(rest); if (!k) return null;
    const K = +k[1], what = k[2];
    const unit = what === g1 ? K / u1 : what === g2 ? K / u2 : K / (u1 + u2);
    const q = /How many (.+?) are there/.exec(rest); if (!q) return null;
    return q[1] === g1 ? u1 * unit : q[1] === g2 ? u2 * unit : (u1 + u2) * unit;
  }
  if (kind === 'comparison') {
    let X, k, d, m;
    if ((m = /^(\w+) \w+ (twice|\d+ times) as (?:many|much) .*? as (\w+)\./.exec(text))) { X = m[1]; k = m[2] === 'twice' ? 2 : parseInt(m[2]); }
    else if ((m = /^(\w+) \w+ \$?(\d+) (more|fewer|less)\b[^.]* than (\w+)\./.exec(text))) { d = +m[2]; X = m[3] === 'more' ? m[1] : m[4]; }
    else return null;
    const sents = text.split(/(?<=[.?])\s+/);
    const known = sents[1];
    let tot = null, who = null, V = null;
    let t;
    if ((t = /^Together they [^.]*?\$?(\d+)/.exec(known))) tot = +t[1];
    else if ((t = /^(\w+) \w+ \$?(\d+)/.exec(known))) { who = t[1]; V = +t[2]; }
    else return null;
    let y;
    if (tot !== null) y = k ? tot / (k + 1) : (tot - d) / 2;
    else if (who === X) y = k ? V / k : V - d;
    else y = V;
    const x = k ? k * y : y + d;
    const q = sents[sents.length - 1];
    if (/together\?$/.test(q)) return x + y;
    const n = /(?:does|did) (\w+) /.exec(q)[1];
    return n === X ? x : y;
  }
  if (kind === 'fraction' || kind === 'percent') {
    const F = FR.exec(text)[1], f = frac(F);
    const q = text.split(/(?<=[.?])\s+/).pop();
    const whole = /That is \d+|that cost \$\d+|The savings are|takes \$\d+ off/.test(text);
    if (whole) {
      const K = +(/(?:That is |cost \$|savings are \$|takes \$)(\d+)/.exec(text)[1]);
      return Math.round(K / f);
    }
    const W = +(/\$?(\d+)/.exec(text.replace(F, ''))[1]);
    return Math.round(/\b(not|empty|left|sale price)\b/i.test(q) ? W * (1 - f) : W * f);
  }
  if (kind === 'partwhole') {
    const n = (text.match(/\d+/g) || []).map(Number);
    if (/in all\?$/.test(text)) return n[0] + n[1];
    if (n.length === 2) return n[0] - n[1];
    return n[0] - n[1] - n[2];
  }
  return null;
}
for (const kind of KINDS) {
  let bad = 0;
  for (let seed = 1; seed <= SEEDS; seed++) {
    const p = G.fromSeed(kind, seed), w = words(kind, p.text);
    if (w !== p.answer.n) { bad++; if (bad <= 3) console.log(`  words ${kind} #${seed}: ${p.text} -> ${w}, the generator says ${p.answer.n}`); }
  }
  ok(bad === 0, `${kind}: solving the words alone gives the generator's answer in all ${SEEDS} (${bad} differ)`);
}
/* the same solver must go red on a swapped noun and on a changed factor, or it proves nothing */
{
  let diff = 0, n = 0;
  for (let seed = 1; seed <= 500; seed++) {   // swap the two groups named in the ratio sentence
    const p = G.fromSeed('ratio', seed), m = /The ratio of (.+?) to (.+?) is/.exec(p.text);
    const t = p.text.replace(m[0], `The ratio of ${m[2]} to ${m[1]} is`);
    n++; if (words('ratio', t) !== p.answer.n) diff++;
  }
  ok(diff / n > 0.95, `swapped nouns turn the words-only check red (${diff} of ${n})`);
  diff = 0; n = 0;
  for (let seed = 1; seed <= 3000 && n < 300; seed++) {
    const p = G.fromSeed('comparison', seed), m = /(\d+) times|twice/.exec(p.text); if (!m) continue;
    const k = m[0] === 'twice' ? 2 : +m[1];
    n++; if (words('comparison', p.text.replace(m[0], `${k + 1} times`)) !== p.answer.n) diff++;
  }
  ok(n >= 100 && diff / n > 0.95, `"${'4'} times" printed for a 3-times problem turns it red (${diff} of ${n})`);
  diff = 0; n = 0;
  for (let seed = 1; seed <= 500; seed++) {   // a changed fraction or percent
    for (const kind of ['fraction', 'percent']) {
      const p = G.fromSeed(kind, seed), F = FR.exec(p.text)[1];
      const F2 = F.endsWith('%') ? (parseInt(F) + 5) + '%' : F.replace(/^\d+/, x => +x + 1);
      n++; if (words(kind, p.text.replace(F, F2)) !== p.answer.n) diff++;
    }
  }
  ok(diff / n > 0.95, `a changed fraction turns it red (${diff} of ${n})`);
}
/* wording the verifier asked for */
for (const kind of KINDS) for (let seed = 1; seed <= 500; seed++) {
  const p = G.fromSeed(kind, seed);
  ok(p.steps.every(l => /^[A-Z0-9$]/.test(l)), `every step starts with a capital: ${p.steps.join(' / ')}`);
  ok(p.steps.every(l => !/(\d+) units? = (\d+), so 1 unit = \2\./.test(l)), `no empty step: ${p.steps.join(' / ')}`);
  ok(!/how (much|many) of\b|what part/i.test(p.text), `no fraction-fair question: ${p.text}`);
  if (kind === 'ratio' && /total-given|part-to-whole/.test(p.variant)) ok(/There are only .+ and .+\./.test(p.text), `a ratio total names the only two kinds: ${p.text}`);
  if (kind === 'partwhole' && p.variant === 'two-parts') ok(/How many (?!.*\b(in all)\b).* and .* (are|is) .* in all\?|How (much|many)/.test(p.text) && !/How many (cars|books|marbles|fish|flowers|pencils|trees|cookies|buttons|students) are/.test(p.text), `a part-whole total names both kinds: ${p.text}`);
  ok(p.model.tapes.every(t => t.segments.every(sg => sg.label || t.segments.length === 1)), `every part of a multi-part tape is named (${kind} #${seed})`);
  ok(p.model.tapes.every(t => t.segments.every(sg => !sg.shade || sg.shade === 6)), `fills are neutral (${kind} #${seed})`);
}
{ // prices: a priced thing stays in a sensible range
  const lim = { snack: 12, bookmark: 6, card: 8, tablet: 250, guitar: 250 };
  for (let seed = 1; seed <= 3000; seed++) {
    const p = G.fromSeed('partwhole', seed);
    for (const [w, hi] of Object.entries(lim)) { const m = new RegExp('\\$(\\d+) (?:on|for) (?:a|an) ' + w).exec(p.text) || new RegExp('(?:a|an) ' + w + ' (?:for|that costs) \\$(\\d+)').exec(p.text); if (m) ok(+m[1] <= hi, `a ${w} costs ${m[1]}`); }
    const t = /a (tablet|guitar|bike|skateboard|camera|telescope) that costs \$(\d+)/.exec(p.text);
    if (t) ok(+t[2] >= 45, `a ${t[1]} is not under $45: ${p.text}`);
  }
}

console.log(`td-generate: ${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
