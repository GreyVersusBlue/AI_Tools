// math-bank-senders.test.mjs — the five math generators' "Add to question bank" (wishlist WM21, AI-474). Plain Node, no browser.
//
//   node Tools/share/test/math-bank-senders.test.mjs      (npm run test:math-bank-senders)
//
// 026, 061, 066, 081 and 098 each turn the sheet on screen into bank questions (plain text; a prompt that STANDS ALONE, with
// its directions in it and no blank to fill in; the answer in the form the key prints) and hand them to 030 through
// _shared/handoffs.js. Pure here, every module loaded in a vm as the page loads it:
//
//   1. The five entries: declared once each, to 030, no share-sheet row, a bound and a file.
//   2. The transform refuses what is not a sheet (wrong types, nothing to send, more than a link can bring) in a sentence,
//      keeps HTML as text, clips what is long, and makes 030's link shape (QuestionBank.fromLink() reads it back whole).
//   3. 026, EVERY template, 40 seeded sheets each: every prompt carries its directions and has no blank, "= ?" or markup; the
//      answer is the key's text; and it is WORKED OUT AGAIN from the prompt alone (an equation is solved by putting the answer
//      back, an expression is compared with its answer at several values of x, a fraction sum is added exactly) so a prompt
//      that lost its directions or an answer in the wrong form fails here.
//   4. 061's three sheets (convert, compare and order, percent), 066's whole bank and 500 generated problems, 081's every
//      band, mode and topic, 098's every kind: the same checks, each against the sheet's own answer.
//   5. Link or file: a 30-problem and a 100-problem sheet of the longest template of each tool is either under maxLink or
//      comes back as a bank file in the envelope QuestionBank.toJSON() writes, which QuestionBank.parse() reads whole.
//   6. No pattern: per sheet, the problems come out in the sheet's order and the verbs follow the operations (never a fixed
//      alternation), and nothing in a prompt or an answer depends on the position.
//
// Exits 1 on any failure.

import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const SITE = path.join(here, '..', '..', '..');
const src = f => fs.readFileSync(path.join(SITE, f), 'utf8');

let passed = 0, failed = 0;
const fails = [];
const ok = (cond, label) => { if (cond) { passed++; return true; } failed++; fails.push(label); if (fails.length <= 40) console.log('  FAIL ' + label); return false; };
const eq = (a, b, label) => ok(JSON.stringify(a) === JSON.stringify(b), `${label} (got ${JSON.stringify(a).slice(0, 300)}, want ${JSON.stringify(b).slice(0, 300)})`);
const group = n => console.log('\n' + n);

/* One browser, as the pages load it. */
function fakeStorage() {
  const map = new Map();
  return { get length() { return map.size; }, key: i => [...map.keys()][i] ?? null, getItem: k => (map.has(k) ? map.get(k) : null), setItem(k, v) { map.set(k, String(v)); }, removeItem(k) { map.delete(k); } };
}
const opened = [];
const win = {
  location: { href: 'https://aspermylessonplan.com/Tools/026-math-drill-generator.html' }, history: { replaceState() {} },
  open(url) { opened.push(url); return {}; }, localStorage: fakeStorage(), navigator: {}, console: { error() {}, warn() {}, log() {} },
  addEventListener() {}, dispatchEvent() { return true; }, CustomEvent: class {},
  document: { body: { appendChild() {} }, createElement: () => ({ style: { cssText: '' }, setAttribute() {}, textContent: '' }) },
  URL, encodeURIComponent, decodeURIComponent, btoa, atob, TextEncoder, TextDecoder, Blob, setTimeout, clearTimeout, Math, JSON, Object, Array, String, Number,
};
win.window = win; win.globalThis = win; win.global = win;
const ctx = vm.createContext(win);
const load = f => vm.runInContext(src(f), ctx, { filename: f });
['_shared/rng.js', '_shared/state-link.js', '_shared/tool-registry.js', '_shared/handoffs.js', '_shared/store.js', '_shared/question-bank.js',
  'Tools/math-drill-generator/mdg-templates.js', 'Tools/math-drill-generator/mdg-generate.js', 'Tools/math-drill-generator/mdg-bank.js',
  'Tools/fraction-decimal-percent-drill-generator/fdp-sheets.js', 'Tools/math-find-the-mistake-generator/mftm-bank.js', 'Tools/math-find-the-mistake-generator/mftm-generate.js',
  'Tools/word-problem-warmup-generator/wp-twostep.js', 'Tools/word-problem-warmup-generator/wp-topics.js', 'Tools/word-problem-warmup-generator/wp-hs.js',
  'Tools/pythagorean-explorer/pt-contexts.js', 'Tools/pythagorean-explorer/pt-core.js'].forEach(load);
const H = win.Handoffs, QB = win.QuestionBank, G = win.MathDrillGenerate, T = win.MathDrillTemplates, B = win.MathDrillBank, F = win.FdpSheets,
  MB = win.MftmBank, MG = win.MftmGen, WT = win.WpTwoStep, WP = win.WpTopics, WH = win.WpHigh, P = win.PythTri, Rng = win.Rng;

const SLUGS = { '026': 'math-drill-generator', '061': 'fraction-decimal-percent-drill-generator', '066': 'math-find-the-mistake-generator', '081': 'word-problem-warmup-generator', '098': 'pythagorean-explorer' };
const entryOf = id => H.from(SLUGS[id])[0];
const plain = v => JSON.parse(JSON.stringify(v));

/* ---------- a small evaluator, for working an answer out again from the prompt alone ---------- */
const SUPS = { '⁰': 0, '¹': 1, '²': 2, '³': 3, '⁴': 4, '⁵': 5, '⁶': 6, '⁷': 7, '⁸': 8, '⁹': 9 };
function jsExpr(s) {
  let t = String(s).replace(/,(?=\d{3})/g, '');
  t = t.replace(/([⁻]?[⁰¹²³⁴-⁹]+)/g, m => '**(' + (m[0] === '⁻' ? '-' : '') + [...m.replace('⁻', '')].map(c => SUPS[c]).join('') + ')');
  t = t.replace(/−/g, '-').replace(/×|·/g, '*').replace(/÷/g, '/');
  t = t.replace(/(^|\()-/g, '$10-');                                    // JS has no unary minus before **
  t = t.replace(/(\d+) (\d+)\/(\d+)/g, '($1+$2/$3)');                 // a mixed number
  t = t.replace(/(\d)\s*(?=[xy(])/g, '$1*').replace(/\)\s*(?=[xy(\d])/g, ')*').replace(/([xy])\s*(?=[xy(\d])/g, '$1*');
  t = t.replace(/(\d)%/g, '($1/100)');
  return t;
}
function ev(expr, vars = {}) {
  const t = jsExpr(expr);
  if (/[^0-9xy+\-*/().\s*e]/.test(t.replace(/\*\*/g, '*'))) throw new Error('cannot read ' + JSON.stringify(expr) + ' as ' + JSON.stringify(t));
  return new Function('x', 'y', 'return (' + t + ');')(vars.x, vars.y);
}
const close = (a, b, tol = 1e-9) => Math.abs(a - b) <= tol * Math.max(1, Math.abs(a), Math.abs(b));
const num = s => ev(String(s).replace(/^x = |^m = |^f\(.*?\) = |^\$/, ''));

/* ---------- 1. the entries ---------- */
group('1. five entries to 030');
for (const id of Object.keys(SLUGS)) {
  const hs = H.from(SLUGS[id]);
  eq(hs.length, 1, `${id} declares one entry`);
  const e = hs[0] || {};
  eq([e.to, e.sheet, e.label, typeof e.transform, e.maxLink, typeof e.tooLong, typeof e.file], ['review-game-board', false, 'Add to question bank', 'function', 7500, 'function', 'function'], `${id}: to 030, no share-sheet row, labelled, bounded, with a file`);
}
ok(win.ToolRegistry.bySlug('review-game-board').share.param === 'questions', '030 receives at ?questions=');
eq(H.bankName('Two-Step Equations', new Date(2026, 11, 23)), 'Two-Step Equations — Dec 23', 'the prefilled name is the title and the day');

/* ---------- 2. the transform ---------- */
group('2. what the transform takes and refuses');
const e26 = entryOf('026');
const one = (items, name) => H.url(e26, { name: name ?? 'N', items }, { base: 'https://aspermylessonplan.com/Tools/026-math-drill-generator.html' });
const throws = (fn, re, label) => { try { fn(); ok(false, label + ' (did not throw)'); } catch (e) { ok(re.test(e.message), label + ': ' + e.message); } };
throws(() => one(null), /no sheet to send/, 'items missing');
throws(() => one('x'), /no sheet to send/, 'items the wrong type');
throws(() => one([]), /no problem on this sheet/, 'an empty sheet');
throws(() => one([{ prompt: '', answer: '1' }, { prompt: 'x', answer: '' }, null, 7, 'str', { prompt: {}, answer: [] }]), /no problem on this sheet/, 'junk rows only');
throws(() => one(Array.from({ length: 501 }, (_, i) => ({ prompt: 'p' + i, answer: 'a' }))), /more than the 500 questions a link can bring/, '501 problems');
const hostile = '<img src=x onerror=alert(1)>"\'</script>&amp;';
const built = one([{ prompt: hostile, answer: hostile, unit: hostile, tags: ['t', hostile, 'math', 'x'] }, { prompt: 'p'.repeat(5000), answer: 7, unit: 'u'.repeat(500), tags: 'nope' }, { prompt: 'ok', answer: 'ok' }, { prompt: 'bad', answer: null }], hostile.repeat(5));
const q0 = built.payload.questions;
eq(built.payload.questions.length, 3, 'rows with no prompt or answer are dropped, the rest kept');
eq([q0[0].prompt, q0[0].answer, q0[0].unit], [hostile, hostile, hostile.slice(0, 120)], 'markup stays text, character for character');
eq(q0[0].tags, ['math', 't', hostile.slice(0, 60), 'x'], 'tags: math first, no repeats, each clipped');
eq([q0[1].prompt.length, q0[1].answer, q0[1].unit.length, q0[1].tags], [2000, '7', 120, ['math']], 'a long prompt is cut at 2000, a number is its text, a unit at 120, a bad tag list is only math');
eq(built.payload.name.length, 120, 'the name is cut at 120');
eq([built.payload.v, built.payload.from], [1, 'math-drill-generator'], 'v 1, from the sender');
const back = QB.fromLink(JSON.parse(JSON.stringify(built.payload)));
eq([back.ok, back.questions.length, back.dropped, back.over], [true, 3, 0, 0], '030\'s reader takes it whole');
eq(back.questions.map(q => [q.prompt, q.answer, q.unit, q.tags, q.sharedFrom]), plain(q0).map(q => [q.prompt, q.answer, q.unit, q.tags, 'math-drill-generator']), 'with every field the sender wrote');
const refused = H.open(e26, { name: 'x', items: 'junk' });
eq([refused.ok, refused.url, /no sheet to send/.test(refused.message)], [false, null, true], 'open() on junk says so and opens nothing');
const before = opened.length;
const sent = H.open(e26, { name: 'Two-step', items: [{ prompt: 'Solve for x: 2x = 4', answer: 'x = 2', unit: 'U' }] });
eq([sent.ok, opened.length - before], [true, 1], 'open() opens one tab for a sheet that fits');

/* ---------- 3. 026, every template ---------- */
group('3. 026: every template, 40 seeded sheets of 30');
const typeOpts = { eqNegatives: true, eqFractions: true, fracMixed: true, fracWhole: true, fracOp: 'both' };
const VERBS = { add: 'Add', subtract: 'Subtract', multiply: 'Multiply', divide: 'Divide' };
let n26 = 0;
for (const t of T.TEMPLATES) {
  const sample = /^(mult|div)\d+$/.test(t.key) && !/^(mult7|div9|mult12)$/.test(t.key);
  if (sample) continue;
  let bad = 0, seen = 0;
  for (let seed = 1; seed <= 40; seed++) {
    const ps = G.generateProblems(t, 30, { seed, typeOptions: typeOpts });
    const items = B.items(ps, t);
    if (items.length !== ps.length) { ok(false, `${t.key} seed ${seed}: ${items.length} of ${ps.length} problems made a question`); bad++; continue; }
    items.forEach((it, i) => {
      n26++; seen++;
      const p = ps[i], key = String(p.keyText != null ? p.keyText : (p.answerText != null ? p.answerText : p.answer));
      const problems = [];
      if (!it.prompt || /_____|= \?|\?\s*$/.test(it.prompt.replace(/\?$/, '')) && /_____|= \?/.test(it.prompt)) problems.push('blank');
      if (/<[a-z/]|&[a-z]+;/i.test(it.prompt + it.answer)) problems.push('markup');
      if (/=\s*$/.test(it.prompt)) problems.push('trailing =');
      if (it.answer !== key) problems.push('answer is not the key: ' + it.answer + ' / ' + key);
      if (it.unit !== t.label || it.tags.join() !== 'math,' + t.key) problems.push('unit/tags');
      if (problems.length && bad++ < 3) ok(false, `${t.key} seed ${seed} #${i + 1}: ${problems.join(', ')} :: ${JSON.stringify(it.prompt)} => ${JSON.stringify(it.answer)}`);
    });
  }
  if (!bad) ok(true, `${t.key}: ${seen} questions stand alone, none with a blank, markup or a key that differs`);
}
console.log(`  (${n26} questions)`);

/* the two fraction templates: the directions that ask for simplest form reach the prompt (the problems themselves are add / subtract / multiply / divide) */
for (const key of ['fractions', 'fracmuldiv']) {
  const t = T.byKey(key);
  for (let seed = 1; seed <= 20; seed++) for (const it of B.items(G.generateProblems(t, 30, { seed, typeOptions: typeOpts }), t)) {
    if (!/^(Add|Subtract|Multiply|Divide) the fractions and write the answer in simplest form: /.test(it.prompt)) { ok(false, `${key}: no directions in ${it.prompt}`); break; }
  }
  ok(true, `${key}: every prompt says what to do and to write the answer in simplest form`);
}
for (const key of ['integers', 'decimals', 'intdiv']) {
  const t = T.byKey(key), its = B.items(G.generateProblems(t, 30, { seed: 3 }), t);
  ok(its.every(i => /^(Add|Subtract|Multiply|Divide): /.test(i.prompt)), `${key}: a verb in front of every problem`);
}

/* the same questions, worked again from the prompt */
function work(t, prompt, answer) {
  let m;
  if ((m = /^(Add|Subtract|Multiply|Divide)(?: the fractions and write the answer in simplest form)?: (.+) ([+−×÷-]) (.+)$/.exec(prompt))) {
    const a = ev(m[2].replace(/\((-?[\d.]+)\)/, '$1')), b = ev(m[4].replace(/\((-?[\d.]+)\)/, '$1'));
    const want = m[3] === '+' ? a + b : /[−-]/.test(m[3]) ? a - b : m[3] === '×' ? a * b : a / b;
    return close(want, num(answer), 1e-9) ? '' : `${m[2]} ${m[3]} ${m[4]} is ${want}, the answer says ${answer}`;
  }
  if ((m = /^Find (\d+)% of (\d+)$/.exec(prompt))) return close(+m[1] * +m[2] / 100, num(answer)) ? '' : 'percent';
  if ((m = /^Evaluate, following the order of operations: (.+)$/.exec(prompt))) return close(ev(m[1]), num(answer)) ? '' : 'order of operations';
  if ((m = /^Evaluate: (.+)$/.exec(prompt))) return close(ev(m[1]), num(answer)) ? '' : 'exponent';
  if ((m = /^Solve for x: (.+) = (.+)$/.exec(prompt))) { const x = num(answer); return close(ev(m[1], { x }), ev(m[2], { x })) ? '' : `x = ${x} does not solve ${prompt}`; }
  if ((m = /^Solve: (.+?) (<|>|≤|≥) (.+)$/.exec(prompt))) {
    const b = num(answer.replace(/^x [<>≤≥] /, '')), op = /^x ([<>≤≥])/.exec(answer)[1];
    const holds = x => { const l = ev(m[1], { x }), r = ev(m[3], { x }); return m[2] === '<' ? l < r : m[2] === '>' ? l > r : m[2] === '≤' ? l <= r : l >= r; };
    const claims = x => op === '<' ? x < b : op === '>' ? x > b : op === '≤' ? x <= b : x >= b;
    return [b - 3, b - 1, b, b + 1, b + 3].every(x => holds(x) === claims(x)) ? '' : `inequality ${prompt} vs ${answer}`;
  }
  if ((m = /^Solve: (.+) = (.+)$/.exec(prompt))) { const x = num(answer); return close(ev(m[1], { x }), ev(m[2], { x })) ? '' : `x = ${x} does not solve ${prompt}`; }
  if ((m = /^(?:Simplify \(x term first\)|Expand|Multiply \(standard form\)|Factor into two binomials \(either order; write a repeated factor twice\)|Simplify \(positive exponents only\)): (.+?)(?:\. Assume x is not 0\.)?$/.exec(prompt))) {
    let ok2 = true; for (const x of [2, 3, 5, -4]) { if (!close(ev(m[1], { x }), ev(answer, { x }))) ok2 = false; }
    return ok2 ? '' : `${m[1]} is not ${answer}`;
  }
  if ((m = /^Evaluate (.+) for x = (-?\d+)(?:, y = (-?\d+))?$/.exec(prompt))) return close(ev(m[1], { x: +m[2], y: +m[3] }), num(answer)) ? '' : 'evaluate';
  if ((m = /^If f\(x\) = (.+), find f\((.+)\)$/.exec(prompt))) { const at = ev(m[2]); return close(ev(m[1], { x: at }), num(answer)) ? '' : 'f(x)'; }
  if ((m = /^For f\(x\) = (.+), find x when f\(x\) = (.+)$/.exec(prompt))) { const x = num(answer); return close(ev(m[1], { x }), ev(m[2])) ? '' : 'f(x) = value'; }
  if ((m = /^Slope of the line through \((.+?), (.+?)\) and \((.+?), (.+?)\)/.exec(prompt))) return close((ev(m[4]) - ev(m[2])) / (ev(m[3]) - ev(m[1])), ev(answer.replace(/^m = /, ''))) ? '' : 'slope';
  if ((m = /^Find the square root: √(\d+)$/.exec(prompt))) return +answer * +answer === +m[1] ? '' : 'sqrt';
  if ((m = /^Between which two whole numbers is √(\d+)\?$/.exec(prompt))) { const [lo, hi] = answer.split(' and ').map(Number); return lo * lo < +m[1] && hi * hi > +m[1] && hi === lo + 1 ? '' : 'between'; }
  if ((m = /^Write in standard form: (.+)$/.exec(prompt))) return close(ev(m[1]), ev(answer)) ? '' : 'standard form';
  if ((m = /^Write in scientific notation: (.+)$/.exec(prompt))) return close(ev(m[1]), ev(answer)) && /^[1-9](\.\d+)? × 10/.test(answer) ? '' : 'scientific notation';
  if ((m = /^Find the unit rate \((?:in dollars )?(.+)\): (\$?)(\d+)(?: [a-z ]*?)? (?:for|in|at) (\d+)/.exec(prompt))) return close(+m[3] / +m[4], num(answer)) ? '' : 'unit rate';
  if ((m = /^Solve the proportion for x: (\d+)\/(\d+) = (.+)$/.exec(prompt))) { const x = num(answer); return close(+m[1] / +m[2], ev(m[3], { x })) ? '' : 'proportion'; }
  return 'no rule read this prompt';
}
let worked = 0, notWorked = 0;
for (const t of T.TEMPLATES) {
  if (/^(mult|div)\d+$/.test(t.key) && !/^(mult7|div9)$/.test(t.key)) continue;
  for (let seed = 1; seed <= 25; seed++) for (const it of B.items(G.generateProblems(t, 30, { seed, typeOptions: typeOpts }), t)) {
    let r; try { r = work(t, it.prompt, it.answer); } catch (e) { r = e.message; }
    if (r === '') worked++; else { notWorked++; if (notWorked <= 8) ok(false, `${t.key}: ${r} :: ${it.prompt} => ${it.answer}`); }
  }
}
ok(notWorked === 0, `${worked} questions worked again from their prompts, every one agrees with its answer`);

/* per sheet: a mixed sheet's verbs follow the operations, in the sheet's order, never a fixed alternation */
const mixed = T.byKey('mixed');
for (let seed = 1; seed <= 20; seed++) {
  const ps = G.generateProblems(mixed, 30, { seed }), its = B.items(ps, mixed);
  eq(its.map(i => i.prompt.split(':')[0]), ps.map(p => VERBS[p.op]), `mixed sheet ${seed}: the verbs are the operations, in the sheet's order`);
  const ver = its.map(i => i.prompt.split(':')[0]);
  ok(!ver.every((v, i) => i < 2 || v === ver[i - 2]), `mixed sheet ${seed}: not a two-verb alternation`);
}

/* ---------- 4. 061 ---------- */
group('4. 061: convert, compare and order, percent');
{
  for (const range of ['proper', 'improper', 'mixed', 'both']) for (const given of ['random', 'fraction', 'decimal', 'percent']) for (const negatives of [false, true]) {
    const rows = [];
    // the page's own makeRow is inline in the page; its output shape is rebuilt by the page smoke. Here: hand rows in the page's shape.
    for (const [num_, den] of [[3, 4], [1, 6], [5, 8], [7, 4], [1, 3], [2, 5], [9, 20], [1, 17], [11, 6]]) {
      const neg = negatives && num_ % 2 === 1 ? '-' : '';
      const whole = Math.floor(num_ / den), rem = num_ % den;
      const mixedForm = range === 'mixed' || (range === 'both' && num_ % 2 === 0);
      if (range === 'proper' && num_ >= den) continue;
      if (range !== 'proper' && num_ < den) continue;
      const dec = decPlain(num_, den, 1, neg), pct = decPlain(num_, den, 100, neg);
      const g = given === 'random' ? ['fraction', 'decimal', 'percent'][(num_ + den) % 3] : given;
      const gg = g !== 'fraction' && !dec.exact ? 'fraction' : g;
      rows.push({ fraction: neg + (mixedForm && whole ? whole + ' ' + rem + '/' + den : num_ + '/' + den), decimal: dec.html, percent: pct.html, given: gg, mixed: mixedForm && !!whole, negative: !!neg, approx: dec.approx });
    }
    const its = F.bankItems({ sheet: 'convert', rows, range });
    eq(its.length, rows.length, `convert ${range}/${given}/${negatives ? 'neg' : 'pos'}: a question per row`);
    its.forEach((it, i) => {
      const r = rows[i];
      const bad = /_____|<|&[a-z]+;|\bblank\b/.test(it.prompt + it.answer) || !/^Write /.test(it.prompt);
      if (bad) ok(false, `convert row ${i}: ${it.prompt} => ${it.answer}`);
      // the value in the prompt, and the two forms in the answer, are one number
      const value = ev(r.fraction.replace(/^-/, '')) * (r.negative ? -1 : 1);
      const forms = (it.prompt + ' | ' + it.answer).match(/-?\d[\d.]*(?:\s\d+\/\d+|\/\d+)?%?|-?\d+\.\d+/g) || [];
      const nums = forms.filter(f => !/^\d+\s?(?:decimal|place)/.test(f)).map(f => /%$/.test(f) ? ev(f.slice(0, -1)) / 100 : ev(f));
      const used = [...new Set(nums.map(v => Math.round(v * 1000) / 1000))].filter(v => Math.abs(v) < 1000 && v !== 3 && v !== 1);
      if (used.some(v => Math.abs(Math.abs(v) - Math.abs(value)) > 0.0011 && !/repeats/.test(it.answer))) ok(false, `convert row ${i} disagrees: ${it.prompt} => ${it.answer}`);
      if (/repeating/.test(it.prompt)) ok(false, 'repeating block text in a prompt');
    });
    ok(true, `convert ${range}/${given}/${negatives ? 'neg' : 'pos'} checked`);
  }
  const imp = F.bankItems({ sheet: 'convert', range: 'improper', rows: [{ fraction: '7/5', decimal: '1.4', percent: '140%', given: 'decimal' }, { fraction: '-3/8', decimal: '-0.375', percent: '-37.5%', given: 'decimal' }, { fraction: '9/4', decimal: '2.25', percent: '225%', given: 'percent' }, { fraction: '2 1/4', decimal: '2.25', percent: '225%', given: 'decimal', mixed: true }] });
  eq(imp.map(i => i.prompt), ['Write 1.4 as an improper fraction and a percent', 'Write -0.375 as a fraction and a percent', 'Write 225% as an improper fraction and a decimal', 'Write 2.25 as a mixed number and a percent'], 'a value above 1 asks for an improper fraction or a mixed number; a proper one for a fraction');
  const rep = F.bankItems({ sheet: 'convert', rows: [{ fraction: '1/6', decimal: '0.1<span class="rep">6</span><span class="sr-only"> repeating</span>', percent: '16.<span class="rep">6</span><span class="sr-only"> repeating</span>%', given: 'fraction' }] })[0];
  eq([rep.prompt, rep.answer], ['Write 1/6 as a decimal and a percent', '0.166… (the 6 repeats) and 16.66…% (the 6 repeats)'], 'a repeating block is written out and named');
  const ap = F.bankItems({ sheet: 'convert', rows: [{ fraction: '1/17', decimal: '≈0.059', percent: '≈5.9%', given: 'fraction' }] })[0];
  eq([ap.prompt, ap.answer], ['Write 1/17 as a decimal and a percent (round the decimal to three decimal places and the percent to one)', '≈0.059 and ≈5.9%'], 'a rounded row says how to round');
  for (let seed = 1; seed <= 60; seed++) {
    const sets = F.makeOrderSets(Rng.make(seed), 4, { difficulty: ['easy', 'medium', 'hard'][seed % 3], range: ['proper', 'improper', 'mixed', 'both'][seed % 4], negatives: seed % 2 === 0 });
    const its = F.bankItems({ sheet: 'order', orderSets: sets });
    eq(its.length, 4, 'order sheet ' + seed + ': a question per set');
    its.forEach((it, i) => {
      const listed = it.prompt.replace('Write these numbers from least to greatest: ', '').split(', ');
      const vals = listed.map(s => ev(s.replace(/-/, '−').replace(/%$/, '')) / (/%$/.test(s) ? 100 : 1));
      const ans = it.answer.split(' < ').map(s => ev(s.replace(/-/, '−').replace(/%$/, '')) / (/%$/.test(s) ? 100 : 1));
      if (!(ans.every((v, k) => k === 0 || ans[k - 1] < v) && [...vals].sort((a, b) => a - b).every((v, k) => close(v, ans[k])) && listed.length === ans.length)) ok(false, `order ${seed}/${i}: ${it.prompt} => ${it.answer}`);
    });
    const pr = F.bankItems({ sheet: 'percent', percentRows: F.makePercentRows(Rng.make(seed), 12) });
    eq(pr.length, 12, 'percent sheet ' + seed + ': a question per row');
    pr.forEach(it => {
      let m, good = false;
      if ((m = /^Find (\d+)% of (\d+)$/.exec(it.prompt))) good = close(+m[1] * +m[2] / 100, +it.answer);
      else if ((m = /^(\d+) is (\d+)% of what number\?$/.exec(it.prompt))) good = close(+m[1] / (+m[2] / 100), +it.answer);
      else if ((m = /^Find the percent change from (\d+) to (\d+), and say whether it is an increase or a decrease$/.exec(it.prompt))) {
        const pct = Math.abs(+m[2] - +m[1]) / +m[1] * 100;
        good = it.answer === pct + '% ' + (+m[2] > +m[1] ? 'increase' : 'decrease');
      }
      if (!good) ok(false, `percent ${seed}: ${it.prompt} => ${it.answer}`);
    });
  }
  ok(true, '60 order sheets and 60 percent sheets checked');
}
/* an exact decimal / percent text of num/den in the page's own markup, for the hand-made rows above */
function decPlain(num_, den, scale, sign) {
  let n = num_ * scale, whole = Math.floor(n / den), r = n % den, seenAt = {}, digits = [];
  while (r !== 0 && !(r in seenAt)) { seenAt[r] = digits.length; r *= 10; digits.push(Math.floor(r / den)); r %= den; }
  const start = r === 0 ? digits.length : seenAt[r], p = digits.slice(0, start).join(''), rp = digits.slice(start).join('');
  const suffix = scale === 100 ? '%' : '';
  if (rp.length > 6) { const t = Math.floor((2000 * num_ + den) / (2 * den)); return { html: '≈' + sign + (scale === 100 ? (Math.floor(t / 10) + '.' + (t % 10)).replace(/\.0$/, '') + '%' : (Math.floor(t / 1000) + '.' + ('00' + (t % 1000)).slice(-3)).replace(/0+$/, '').replace(/\.$/, '')), approx: true, exact: false }; }
  let html = sign + whole + (p || rp ? '.' + p : '');
  if (rp) html += '<span class="rep">' + rp + '</span><span class="sr-only"> repeating</span>';
  return { html: html + suffix, approx: false, exact: !rp };
}

/* ---------- 066 ---------- */
group('5. 066: the whole bank and 500 generated problems');
{
  const all = MB.BUILTIN.slice();
  for (let seed = 1; seed <= 25; seed++) for (const type of MG.TYPES.map(t => t.id).concat('mix')) all.push(...MG.make(type, 4, seed));
  const its = MB.bankItems(all);
  eq(its.length, all.length, `a question per problem (${all.length})`);
  let bad = 0;
  its.forEach((it, i) => {
    const p = all[i], why = [];
    if (!/^Find the mistake\. Problem: .+ A student’s work: .+\. What is the mistake, and what is the correct answer\?$/.test(it.prompt)) why.push('shape');
    if (/&[a-z]+;|&#|<br|\n/.test(it.prompt + it.answer)) why.push('entity or markup left');
    if (!/Correct work: .+/.test(it.answer)) why.push('no correct work');
    if (it.tags.join() !== 'math,find-the-mistake,' + p.category) why.push('tags');
    if (!it.unit) why.push('unit');
    // every line of the student's work and of the fix is in the text
    const decode = s => MB.plain(s).split(/\n/).map(l => l.trim()).filter(Boolean);
    if (!decode(p.work).every(l => it.prompt.includes(l.replace(/\s+/g, ' ')))) why.push('work line missing');
    if (!decode(p.fix).every(l => it.answer.includes(l.replace(/\s+/g, ' ')))) why.push('fix line missing');
    if (why.length && bad++ < 5) ok(false, `066 #${i} (${p.id || p.kind}): ${why.join(', ')} :: ${it.prompt}`);
  });
  ok(bad === 0, 'every question reads as one: the problem, the work, the ask; the answer holds the explanation and the correct work');
  const c = MB.bankItems([{ id: 'm1', category: 'other', problem: 'Simplify: x < 5 & y', work: 'line one<br>line two', fix: 'fix', explain: '' }])[0];
  eq([c.prompt, c.answer], ['Find the mistake. Problem: Simplify: x < 5 & y. A student’s work: line one → line two. What is the mistake, and what is the correct answer?', 'Correct work: fix'], 'a custom problem: <br> is a line break, other text stays as typed');
  eq(MB.bankItems([{ problem: '', work: 'a', fix: 'b', category: 'other' }, null]).length, 0, 'a problem with no text is left out');
  const h = MB.bankItems([{ id: 'x', category: 'other', problem: '<img src=x onerror=alert(1)>', work: '&lt;b&gt;w', fix: 'f', explain: '' }])[0];
  ok(h.prompt.includes('<img src=x onerror=alert(1)>') && h.prompt.includes('<b>w'), 'HTML a teacher typed stays text in the prompt');
}

/* ---------- 081 ---------- */
group('6. 081: every band, mode and topic');
{
  const NAMES = ['Maya', 'Ethan', 'Priya'], ITEMS = ['stickers', 'marbles'];
  const labels = {}; WP.TOPICS.concat(WH.TOPICS).forEach(t => { labels[t.id] = t.label; });
  let n = 0, bad = 0;
  const check = (ps, what) => {
    const its = WT.bankItems(ps, labels);
    eq(its.length, ps.length, what + ': a question per problem');
    its.forEach((it, i) => {
      n++;
      const p = ps[i], key = p.work ? p.answer + ' (' + p.work + ')' : String(p.answer);
      if (it.prompt !== p.text.trim() || it.answer !== key || /<|&[a-z]+;|_____/.test(it.prompt + it.answer) || !it.unit || it.tags[0] !== 'math') { if (bad++ < 4) ok(false, `${what} #${i}: ${it.prompt} => ${it.answer}`); }
    });
  };
  for (let seed = 1; seed <= 30; seed++) {
    const rng = Rng.make(seed);
    check(WP.TOPICS.map(t => WP.make(t.id, Rng.make(seed), { names: NAMES, items: ITEMS })), 'topics ' + seed);
    check(WH.TOPICS.map(t => WH.make(t.id, Rng.make(seed), { names: NAMES, items: ITEMS })), 'grades 9-12 ' + seed);
    check(Array.from({ length: 12 }, () => WT.makeProblem(rng)), 'two-step ' + seed);
  }
  ok(bad === 0, `${n} word problems: the prompt is the text and the answer the key line, with the unit and the math tag`);
  eq(WT.bankItems([{ text: 'a', answer: 5, op: 'addition' }, { text: ' ', answer: 1 }, null, { text: 'b' }], {}).map(i => [i.unit, i.answer]), [['Addition', '5']], 'a problem with no text or answer is left out');
}

/* ---------- 098 ---------- */
group('7. 098: every kind');
{
  const pageSrc = src('Tools/098-pythagorean-explorer.html');
  const m = /function answerText\(p\) \{[\s\S]*?\n {2}\}/.exec(pageSrc);
  ok(!!m, '098\'s own answerText() is found in the page');
  const pageAnswer = new Function('P', m[0] + '; return answerText;')(P);
  let n = 0, bad = 0;
  for (let seed = 1; seed <= 60; seed++) {
    const sheet = P.makeSheet({ seed, count: 16, kinds: P.KINDS }), its = P.bankItems(sheet);
    eq(its.length, 16, 'sheet ' + seed + ': a question per problem');
    its.forEach((it, i) => {
      n++;
      const p = sheet.problems[i], why = [];
      if (it.answer !== pageAnswer(p)) why.push('answer differs from the key');
      if (/_____|<|&[a-z]+;|\bpicture\b|\bthis triangle\b|In this /.test(it.prompt)) why.push('leans on the picture: ' + it.prompt.slice(0, 60));
      if (p.sides && !Array.isArray(p.sides)) {
        const known = ['a', 'b', 'c'].filter(k => p.sides[k] !== null);
        if (!known.every(k => it.prompt.includes(k + ' = ' + P.num(p.sides[k]) + ' ' + p.unit))) why.push('a given side is missing');
        const a = p.sides.a, b = p.sides.b, c = p.sides.c;
        const want = p.unknown === 'c' ? Math.sqrt(a * a + b * b) : Math.sqrt(c * c - (a === null ? b * b : a * a));
        if (Math.abs(want - p.answer) > (p.exact ? 1e-9 : 0.05)) why.push('answer is not the missing side');
        if (!it.prompt.includes('Find the ' + (p.unknown === 'c' ? 'hypotenuse c' : 'leg ' + p.unknown))) why.push('does not name the unknown');
      }
      if (p.kind === 'special' && !new RegExp(p.answers.map(a => a.label + ' is ').join('|')).test(it.prompt) && !/are the two legs/.test(it.prompt)) why.push('x and y not placed');
      if (p.kind === 'converse' && !(/Answer Yes or No\.$/.test(it.prompt) && /^(Yes|No)$/.test(it.answer))) why.push('converse');
      if (why.length && bad++ < 5) ok(false, `098 sheet ${seed} #${i} ${p.kind}: ${why.join(', ')} :: ${it.prompt} => ${it.answer}`);
    });
  }
  ok(bad === 0, `${n} questions: they name their givens and unknowns in words, and the answer is the key's`);
  /* the special triangle's x and y are placed in words: check against the drawn sides' angles */
  const sp = P.makeSheet({ seed: 11, count: 16, kinds: ['special'] });
  sp.problems.forEach(p => {
    const t = P.bankItems({ problems: [p] })[0].prompt;
    p.answers.forEach(a => {
      const ang = p.angle[a.pos];
      const want = ang === 90 ? 'is the hypotenuse' : p.family === 45 ? 'is a leg' : ang === 30 ? 'is the short leg' : 'is the long leg';
      ok(t.includes(a.label + ' ' + want) || (p.answers.length === 2 && /are the two legs/.test(t) && want === 'is a leg'), '098 special: ' + a.label + ' placed ' + want + ' :: ' + t.slice(-90));
    });
  });
}

/* ---------- link or file ---------- */
group('8. a sheet of 30 and of 100: a link, or a bank file QuestionBank reads whole');
{
  const maker = {
    '026': n => { const t = T.byKey('slope2pt'); return { name: 'Slope sheet', items: B.items(G.generateProblems(t, n, { seed: 3 }), t) }; },
    '061': n => ({ name: 'Order sheet', items: F.bankItems({ sheet: 'order', orderSets: F.makeOrderSets(Rng.make(3), n, { difficulty: 'hard', range: 'both', negatives: true }) }) }),
    '066': n => ({ name: 'Mistakes', items: MB.bankItems(MG.make('mix', n, 3)) }),
    '081': n => ({ name: 'Word problems', items: WT.bankItems(Array.from({ length: n }, (_, i) => WH.make(WH.TOPICS[i % WH.TOPICS.length].id, Rng.make(5 + i), { names: ['Maya'], items: ['x'] })), {}) }),
    '098': n => ({ name: 'Triangles', items: P.bankItems(P.makeSheet({ seed: 3, count: n, kinds: P.KINDS })) }),
  };
  for (const id of Object.keys(SLUGS)) for (const n of [30, 100]) {
    const e = entryOf(id), state = maker[id](id === '098' ? Math.min(n, 100) : n);
    const sheetN = state.items.length;
    opened.length = 0;
    const r = H.open(e, state);
    const url = H.url(e, state, { base: 'https://aspermylessonplan.com/Tools/030-review-game-board.html' });
    if (url.url.length <= 7500) {
      eq([r.ok, opened.length], [true, 1], `${id} x ${sheetN}: a link of ${url.url.length} characters opens a tab`);
      const link = QB.fromLink(JSON.parse(JSON.stringify(url.payload)));
      eq([link.questions.length, link.dropped, link.over], [sheetN, 0, 0], `${id} x ${sheetN}: 030 reads every one`);
    } else {
      eq([r.ok, r.tooLong, opened.length], [false, true, 0], `${id} x ${sheetN}: ${url.url.length} characters is refused and no tab opens`);
      ok(new RegExp('^These ' + sheetN + ' problems make a link of [\\d,]+ characters.*Nothing was sent\\..*bank file').test(r.message), `${id} x ${sheetN}: the sentence says what to do: ${r.message.slice(0, 80)}`);
      const f = r.file;
      const fitN = (() => { let k = 0; for (let m = 1; m <= sheetN; m++) { const u = H.url(e, { name: state.name, items: state.items.slice(0, m) }, { base: 'https://aspermylessonplan.com/Tools/030-review-game-board.html' }); if (u.url.length <= 7500) k = m; else break; } return k; })();
      ok(r.message.includes(fitN ? 'The first ' + fitN + ' of them fit in one link' : 'Not even one of them fits'), `${id} x ${sheetN}: the sentence says how many of THIS sheet's problems fit (${fitN}): ${r.message.slice(100, 260)}`);
      ok(!/about 25 problems/.test(r.message) && /questions only, not a set/.test(r.message) && /questions only/.test(f.label) && /questions only, not the set/.test(f.saved), `${id} x ${sheetN}: it says plainly the file brings the questions only`);
      ok(!!f && f.mime === 'application/json' && /^[a-z0-9-]+-question-bank\.json$/.test(f.name) && /Share the bank/.test(f.saved), `${id} x ${sheetN}: a bank file is offered, named ${f && f.name}`);
      const data = JSON.parse(f.text), ref = JSON.parse(QB.toJSON([], { title: 'x' }));
      eq(Object.keys(data), Object.keys(ref), `${id} x ${sheetN}: the file has toJSON()'s keys in its order`);
      eq([data.format, data.version, data.title], [ref.format, ref.version, state.name], `${id} x ${sheetN}: its format, version and the sheet's name`);
      const parsed = QB.parse(f.text);
      eq([parsed.error, parsed.questions.length], ['', sheetN], `${id} x ${sheetN}: QuestionBank.parse() reads all of them`);
      eq(parsed.questions.map(q => [q.prompt, q.answer, q.unit, q.tags]), state.items.map(i => [i.prompt, i.answer, i.unit, i.tags]), `${id} x ${sheetN}: word for word, with tags`);
      const once = QB.importQuestions(parsed.questions), twice = QB.importQuestions(QB.parse(f.text).questions);
      eq([once.ok, twice.added], [true, 0], `${id} x ${sheetN}: imported, then the same file adds nothing`);
    }
  }
}

console.log(`\n${passed} passed, ${failed} failed`);
if (failed) { fails.slice(0, 40).forEach(f => console.log('  - ' + f)); process.exit(1); }
