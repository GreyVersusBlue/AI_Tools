// smoke-grade68-bank.mjs — 024's grade 6–8 strings (improvement list M09).
//
//   node Tools/number-talks-board/test/smoke-grade68-bank.mjs
//
// Two halves. The pure half loads Tools/number-talks-board/nt-grade68.js on
// its own and checks its shape: six categories, five strings each, every
// `exprs` 1–4 non-empty strings, a note on every string, `answers` (when
// present) the same length as `exprs`. The page half opens 024, picks each new
// category, presses "New number talk" five times (the page avoids the last 15
// strings it drew, so five draws in one category are its five strings), opens
// "Show answer (teacher only)" and holds the answer row to the table below.
//
// The table is this suite's own copy of the spec's answers, not read from the
// data file, so a wrong answer typed into the file fails here. An entry
// written `c(n)` is one the page's evaluator works out; the suite recomputes
// it with its own little evaluator and checks it equals n, so the table and
// the arithmetic agree before the page is asked. `null` is an expression with
// no answer (a ratio's given line): its row must not appear.
//
// Exits 1 on any failure.

import fs from 'node:fs';
import vm from 'node:vm';
import { serve, launch, prepPage, settle, a11yScan } from '../../board-check/harness.mjs';

const PORT = 8822;
const BASE = `http://127.0.0.1:${PORT}`;
const URL_PAGE = BASE + '/Tools/024-number-talks-board.html';

let passed = 0, failed = 0;
const ok = (cond, label) => {
  if (cond) { passed++; return true; }
  failed++; console.log('  FAIL ' + label); return false;
};
const eq = (a, b, label) => ok(a === b, `${label} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);

/* The suite's own evaluator, for `c(n)` entries: + - x ÷ ( ) on numbers, and
   "N% of M". Deliberately not the page's code. */
function evalArith(src) {
  const pct = src.match(/^\s*(\d+(?:\.\d+)?)\s*%\s*of\s*(\d+(?:\.\d+)?)\s*$/);
  if (pct) return Number(pct[1]) * Number(pct[2]) / 100;
  const toks = src.replace(/\s+/g, '').match(/\d+(?:\.\d+)?|[+\-x÷()]/g);
  if (!toks || toks.join('') !== src.replace(/\s+/g, '')) throw new Error('cannot read ' + src);
  let i = 0;
  const expr = () => { let v = term(); while (toks[i] === '+' || toks[i] === '-') { const o = toks[i++]; const r = term(); v = o === '+' ? v + r : v - r; } return v; };
  const term = () => { let v = atom(); while (toks[i] === 'x' || toks[i] === '÷') { const o = toks[i++]; const r = atom(); v = o === 'x' ? v * r : v / r; } return v; };
  const atom = () => { const t = toks[i++]; if (t === '(') { const v = expr(); i++; return v; } return Number(t); };
  const v = expr();
  if (i !== toks.length) throw new Error('trailing tokens in ' + src);
  return v;
}
const c = n => ({ computed: n });

/* key → first expression → answers, one per expression. */
const TABLE = {
  'unit-rate': {
    '6 apples cost $3': [null, '$6', '$1.50'],
    '60 miles in 2 hours: miles per hour?': ['30 mph', '15 mph', '10 mph'],
    '$2.40 for 6 pencils: how much is one?': ['$0.40'],
    '3 cups flour : 2 cups sugar': [null, '4 cups', '6 cups'],
    '5 pounds for $10, or 4 pounds for $9: which is the better buy?': ['The first: $2.00 a pound against $2.25 a pound'],
  },
  'percent-change': {
    '50 to 60: percent increase?': ['20%', '50%', '100%'],
    '80 to 60: percent decrease?': ['25%'],
    '10% of 40': [c(4), c(10), '30'],
    '10% of 20': [c(2), c(1), c(3), c(23)],
    'A price rises 10%, then falls 10%. Is it back where it started?': ['No: 100 → 110 → 99, a 1% drop overall'],
  },
  'compare-fractions': {
    '3/4 or 2/3?': ['3/4', '5/6', '7/8'],
    '2/5 or 3/8?': ['2/5 (16/40 against 15/40)'],
    '7/12 or 3/5?': ['3/5 (36/60 against 35/60)'],
    'Order from least to greatest: 1/2, 3/5, 4/9, 5/8': ['4/9, 1/2, 3/5, 5/8'],
    '0.6 or 5/8?': ['5/8 (0.625)'],
  },
  'exponents-roots': {
    '2 x 2': [c(4), c(8), c(16)],
    '10 squared': ['100', '1,000', '10,000'],
    '3 squared': ['9', '25', '25'],
    'square root of 9': ['3', '6', '12'],
    'Between which two whole numbers is the square root of 20?': ['Between 4 and 5'],
  },
  'mental-equations': {
    'x + 5 = 12': ['x = 7', 'x = 20', 'x = 100'],
    '3x = 12': ['x = 4', 'x = 5', 'x = 4/3'],
    'x ÷ 4 = 5': ['x = 20', 'x = 48'],
    '2x + 1 = 11': ['x = 5', 'x = 10', 'x = 50'],
    'x − 8 = 2': ['x = 10', 'x = 5'],
  },
  'distributive': {
    '7 x 8': [c(56), c(560), c(616)],
    '4 x 25': [c(100), c(104), c(96)],
    '6 x 49': [c(294)],
    '2(x + 5)': ['2x + 10', '3x + 15', '4x + 20'],
    '12 x 15': [c(180)],
  },
};

/* The answer row's text for a string, as the page writes it. */
function expectedRow(exprs, answers) {
  return exprs.map((e, i) => {
    const a = answers[i];
    if (a === null) return null;
    if (typeof a === 'object') return e + ' = ' + a.computed;
    return e + ' → ' + a;
  }).filter(Boolean).join('   ·   ');
}

console.log('Number Talks — grade 6–8 strings (M09)');

/* ── 1. the data file on its own ── */
// A plain classic script, as the page loads it (the repo's package.json makes
// .js files ES modules to Node, so it is run in a context, not required).
const ctx = vm.createContext({});
vm.runInContext(fs.readFileSync(new URL('../nt-grade68.js', import.meta.url), 'utf8'), ctx);
const bank = ctx.NtGrade68;
eq(bank.CATEGORIES.length, 6, '1: six categories');
eq(bank.CATEGORIES.map(x => x.key).join(','), Object.keys(TABLE).join(','), '1: the six keys, in the spec\'s order');
let strings = 0;
for (const cat of bank.CATEGORIES) {
  ok(typeof cat.label === 'string' && /\(\d–\d\)$/.test(cat.label), `1: ${cat.key} has a label ending in its grade band`);
  const list = bank.PROMPTS[cat.key];
  eq(Array.isArray(list) && list.length, 5, `1: ${cat.key} has five strings`);
  const firsts = new Set();
  for (const p of list) {
    strings++;
    const tag = `${cat.key} "${p.exprs && p.exprs[0]}"`;
    ok(Array.isArray(p.exprs) && p.exprs.length >= 1 && p.exprs.length <= 4, `1: ${tag} has 1–4 expressions`);
    ok(p.exprs.every(e => typeof e === 'string' && e.trim() === e && e.length > 0), `1: ${tag} expressions are non-empty, trimmed strings`);
    ok(p.exprs.every(e => !/&[#a-z0-9]+;|[<>]/i.test(e)) && !/&[#a-z0-9]+;|[<>]/i.test(p.note), `1: ${tag} carries no markup or entity`);
    ok(typeof p.note === 'string' && p.note.trim().length > 10, `1: ${tag} has a teaching note`);
    if ('answers' in p) {
      ok(Array.isArray(p.answers) && p.answers.length === p.exprs.length, `1: ${tag} answers parallel the expressions`);
      ok(p.answers.every(a => typeof a === 'string'), `1: ${tag} answers are strings`);
    }
    firsts.add(p.exprs[0]);
    const want = TABLE[cat.key][p.exprs[0]];
    if (ok(!!want, `1: ${tag} is in the answer table`)) {
      eq(want.length, p.exprs.length, `1: ${tag} table row has one answer per expression`);
      want.forEach((a, i) => {
        if (a && typeof a === 'object') {
          eq(evalArith(p.exprs[i]), a.computed, `1: ${tag} line ${i + 1}: the suite's evaluator agrees with the table`);
          ok(!p.answers || p.answers[i] === '', `1: ${tag} line ${i + 1} is left to the page's evaluator`);
        } else if (a === null) {
          ok(!!p.answers && p.answers[i] === '', `1: ${tag} line ${i + 1} has no typed answer`);
        } else {
          eq(p.answers && p.answers[i], a, `1: ${tag} line ${i + 1}'s typed answer`);
        }
      });
    }
  }
  eq(firsts.size, 5, `1: ${cat.key}'s five strings are distinct`);
}
eq(strings, 30, '1: 30 strings in all');

/* ── 2. the page ── */
const server = await serve(PORT);
const browser = await launch();
try {
  const page = await prepPage(browser, BASE, { width: 1280, height: 900 });
  const errors = [];
  page.on('pageerror', e => errors.push(String(e)));
  await page.goto(URL_PAGE, { waitUntil: 'networkidle' });
  await settle(page, 300);

  const opts = await page.$$eval('#categorySelect option', os => os.map(o => ({ v: o.value, t: o.textContent })));
  const cats = opts.filter(o => o.v !== 'all' && o.v !== 'mine' && !/My Number Talks/.test(o.t));
  eq(cats.length, 15, '2: the list shows 15 categories (9 + 6)');
  eq(cats.slice(0, 9).map(o => o.v).join(','),
    'counting-on,making-ten,compensation,doubling-halving,partial-products,division,fractions-decimals,proportional,integers-order',
    '2: the nine old categories are first, in their old order');
  eq(cats.slice(9).map(o => o.v).join(','), Object.keys(TABLE).join(','), '2: the six new ones follow');
  bank.CATEGORIES.forEach(cat => ok(opts.some(o => o.v === cat.key && o.t === cat.label), `2: ${cat.key} is labelled "${cat.label}"`));

  const readDraw = async () => {
    if (await page.isVisible('#revealAllBtn')) await page.click('#revealAllBtn');
    await settle(page, 80);
    const exprs = await page.$$eval('#stage .expr-line', ls => ls.map(l => l.textContent.trim()));
    const rowShown = await page.isVisible('#answerKeyRow');
    let answer = null;
    if (rowShown) {
      await page.click('#toggleAnswerBtn');
      await settle(page, 80);
      answer = await page.evaluate(() => {
        const t = document.getElementById('answerKeyText');
        return t.hidden ? null : t.textContent;
      });
    }
    const tag = await page.$eval('#metaRow .tag', t => t.textContent);
    return { exprs, answer, tag };
  };

  for (const cat of bank.CATEGORIES) {
    await page.selectOption('#categorySelect', cat.key);
    const seen = new Set();
    for (let n = 0; n < 5; n++) {
      await page.click('#nextPromptBtn');
      await settle(page, 120);
      const d = await readDraw();
      const first = d.exprs[0];
      seen.add(first);
      eq(d.tag, cat.label, `2: ${cat.key} draw ${n + 1} is tagged with its category`);
      const want = TABLE[cat.key][first];
      if (!ok(!!want, `2: ${cat.key} drew a string from the table ("${first}")`)) continue;
      eq(d.answer, expectedRow(d.exprs, want), `2: ${cat.key} "${first}": the answer row, once shown`);
    }
    eq(seen.size, 5, `2: five draws in ${cat.key} give its five distinct strings`);
  }

  /* The spec's spot checks, said again as their own lines.
     Deterministic: 024 skips whatever is in the last AVOID_REPEAT_WINDOW (15)
     entries of its string history, so a target drawn by an earlier hunt would
     be held out and a fixed number of tries could miss it (it did, twice).
     Each spot check therefore empties that history and reloads first; with an
     empty window every draw in a five-string category excludes the ones
     before it, so five draws are exactly the category's five strings and the
     target is always among them. */
  const spot = async (key, first, needle) => {
    await page.evaluate(() => localStorage.removeItem('gvb-number-talks:stringHistory'));
    await page.reload({ waitUntil: 'networkidle' });
    await settle(page, 200);
    eq(await page.evaluate(() => localStorage.getItem('gvb-number-talks:stringHistory')), null,
      `2: spot check "${first}" starts from an empty string history`);
    await page.selectOption('#categorySelect', key);
    for (let n = 0; n < 5; n++) {
      await page.click('#nextPromptBtn');
      await settle(page, 100);
      const d = await readDraw();
      if (d.exprs[0] === first) return ok(d.answer && d.answer.includes(needle), `2: spot check "${first}" shows ${needle} (got ${JSON.stringify(d.answer)})`);
    }
    return ok(false, `2: spot check never drew "${first}" in its category's five draws`);
  };
  await spot('distributive', '7 x 8', '7 x 88 = 616');
  await spot('percent-change', '10% of 20', '10% of 20 = 2   ·   5% of 20 = 1   ·   15% of 20 = 3   ·   20 + 3 = 23');
  await spot('mental-equations', '3x = 12', '3x = 4 → x = 4/3');
  await spot('mental-equations', 'x − 8 = 2', 'x − 8 = −3 → x = 5');

  /* "All categories" draws from old and new alike. */
  await page.selectOption('#categorySelect', 'all');
  const tags = new Set();
  for (let n = 0; n < 80; n++) {
    await page.click('#nextPromptBtn');
    tags.add(await page.$eval('#metaRow .tag', t => t.textContent));
  }
  const newLabels = bank.CATEGORIES.map(x => x.label);
  ok([...tags].some(t => newLabels.includes(t)), '2: "All categories" draws new grade 6–8 strings');
  ok([...tags].some(t => !newLabels.includes(t)), '2: "All categories" still draws the old ones');
  ok(tags.size >= 8, `2: 80 draws from "All categories" span many categories (${tags.size})`);

  /* A custom prompt carries no typed answers: the evaluator alone, as before. */
  await page.fill('#customInput', '6 x 49\nsquare root of 9');
  await page.click('#useCustomBtn');
  await settle(page, 120);
  await page.click('#toggleAnswerBtn');
  eq(await page.textContent('#answerKeyText'), '6 x 49 = 294', '2: a custom prompt shows only what the evaluator reads');

  const violations = await a11yScan(page);
  ok(violations.length === 0, '2: axe finds nothing serious: ' + JSON.stringify(violations.map(v => v.id)));
  eq(errors.join(' | '), '', '2: no page errors');
  await page.close();
} finally {
  await browser.close();
  server.close();
}

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
