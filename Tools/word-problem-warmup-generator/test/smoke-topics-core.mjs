// smoke-topics-core.mjs — 081's topic word problems (M05), in pure Node.
//
//   node Tools/word-problem-warmup-generator/test/smoke-topics-core.mjs
//
// wp-topics.js makes a problem from a seeded rng. This draws 20,000 problems per
// topic and checks every one WITHOUT trusting the generator's own answer:
//   - the numbers read back out of the text, in order, give the answer by a
//     formula written here for each kind (the text and the key agree), and the
//     answer string is that number with the unit this suite expects;
//   - the key's working ends in the answer, and each "a op b = c" in it is
//     redone here;
//   - every number the story gives is inside its stated range (written here,
//     not read from the module), no count is 1 (a ratio's or a scale's "1" aside), money
//     is whole dollars or dollars and two-digit cents, the text has no fraction
//     and no decimal, and the only decimals in the working are a percent's;
//   - the same seed makes the same problems, every kind turns up, two names in
//     a story differ, grades 3-5 and unknown topics fall back to whole-number
//     operations, and the spec's spot checks come out as written.
// TOPICS_FILE points it at another copy of the module (for deliberate-break
// runs). Exits 1 on any failure. Names are invented.
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const file = process.env.TOPICS_FILE || path.join(here, '..', 'wp-topics.js');
await import(pathToFileURL(file).href);
const T = globalThis.WpTopics;

let passed = 0, failed = 0;
const fails = new Map();
const ok = (c, l) => {
  if (c) { passed++; return true; }
  failed++;
  /* Report each distinct label once, so a broken rule does not print 20,000 lines. */
  const key = l.replace(/ seed \d+#\d+/, '').replace(/ \(.*$/, '').slice(0, 120);
  if (!fails.has(key)) { fails.set(key, 1); if (fails.size <= 40) console.log('  FAIL ' + l); }
  return false;
};
const eq = (a, b, l) => ok(a === b, `${l} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);
const same = (a, b, l) => eq(JSON.stringify(a), JSON.stringify(b), l);

/* 081's rng (_shared/rng.js's mulberry32), copied here on purpose. */
function makeRng(seed) {
  let state = seed >>> 0;
  return function () {
    state |= 0; state = (state + 0x6D2B79F5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/* The page's own lists (081 NAMES and ITEMS), copied here on purpose. */
const NAMES = ['Maya', 'Ethan', 'Priya', 'Jaden', 'Sofia', 'Marcus', 'Aaliyah', 'Owen', 'Lucia', 'Deshawn', 'Ivy', 'Noah', 'Fatima', 'Caleb', 'Zoe', 'Kenji'];
const ITEMS = ['stickers', 'trading cards', 'marbles', 'baseball cards', 'pencils', 'stamps', 'bracelets', 'comic books', 'seashells', 'granola bars'];
const CTX = { names: NAMES, items: ITEMS };

const gcd = (a, b) => { while (b) [a, b] = [b, a % b]; return a; };
const isInt = n => Number.isInteger(n);
const inR = (n, lo, hi) => isInt(n) && n >= lo && n <= hi;
const oneOf = (n, list) => list.indexOf(n) >= 0;

/* Every number in a text, in order, as written: "$1,250.50" -> { v: 1250.5, money: true, raw }. */
const NUM = /(\$?)(\d[\d,]*)(\.\d+)?/g;
function numbersIn(text) {
  const out = [];
  for (const m of text.matchAll(NUM)) out.push({ v: Number((m[2] + (m[3] || '')).replace(/,/g, '')), money: m[1] === '$', raw: m[0] });
  return out;
}
/* The answer string's leading number, as the oracle should see it. */
const moneyStr = d => { const c = Math.round(d * 100); return '$' + String(Math.floor(c / 100)).replace(/\B(?=(\d{3})+(?!\d))/g, ',') + (c % 100 ? '.' + String(c % 100).padStart(2, '0') : ''); };

/* Per kind: from the numbers in text order -> { value, answer, ranges ok }. */
const ORACLE = {
  ratio: {
    'unit-price': ([P, k], text) => {
      const u = P / k, unit = text.match(/price per (\w+)\?$/)[1];
      return { value: u, answer: moneyStr(u) + ' per ' + unit, range: inR(k, 3, 12) && inR(u, 2, 12), money: [true, false] };
    },
    'rate-price': ([P, k, m]) => {
      const u = P / k;
      return { value: u * m, answer: moneyStr(u * m), range: inR(k, 3, 12) && inR(u, 2, 12) && inR(m, k + 1, k + 12), money: [true, false, false] };
    },
    'speed': ([d, t]) => ({ value: d / t, answer: (d / t) + ' miles per hour', range: inR(t, 2, 6) && inR(d / t, 6, 18), money: [false, false] }),
    'speed-distance': ([d, t, T]) => {
      const s = d / t;
      return { value: s * T, answer: (s * T) + ' miles', range: inR(t, 2, 6) && inR(s, 6, 18) && inR(T, t + 1, 9), money: [false, false, false] };
    },
    'recipe': ([a, b, used], text) => {
      const k = used / b, first = text.match(/cups of ([a-z ]+?) for every/)[1];
      return { value: k * a, answer: (k * a) + ' cups of ' + first, range: inR(a, 2, 7) && inR(b, 2, 5) && gcd(a, b) === 1 && inR(k, 2, 4) && (!/pancake/.test(text) || ['3:2', '4:3', '2:3', '3:4', '5:4'].includes(a + ':' + b)), money: [false, false, false] };
    },
    'ratio-parts': ([total, a, b], text) => {
      const k = total / (a + b), item = text.match(/^\w+ and \w+ split \d+ (.+?) in the ratio/)[1];
      return { value: k * b, answer: (k * b) + ' ' + item, range: inR(a, 1, 6) && inR(b, 1, 6) && a !== b && gcd(a, b) === 1 && Math.abs(a - b) <= 4 && inR(k, 2, 5), money: [false, false, false] };
    },
  },
  percent: {
    'discount': ([P, pct]) => {
      const sale = P - P * pct / 100;
      return { value: sale, answer: moneyStr(sale), range: P % 20 === 0 && inR(P, 40, 200) && oneOf(pct, [10, 15, 20, 25, 30, 40, 50]), money: [true, false] };
    },
    'tax': ([P, r]) => {
      const step = { 5: 20, 8: 25, 10: 10 }[r];
      const tot = P + P * r / 100;
      return { value: tot, answer: moneyStr(tot), range: !!step && P % step === 0 && inR(P, 10, 200), money: [true, false] };
    },
    'tip': ([B, pct]) => ({ value: B * pct / 100, answer: moneyStr(B * pct / 100), range: B % 20 === 0 && inR(B, 40, 120) && oneOf(pct, [10, 15, 20, 25]), money: [true, false] }),
    'pct-change': ([old, now], text) => {
      const up = /increase\?$/.test(text), pct = Math.abs(now - old) / old * 100;
      return { value: pct, answer: pct + '% ' + (up ? 'increase' : 'decrease'), range: old % 20 === 0 && inR(old, 20, 200) && oneOf(pct, [10, 20, 25, 50]) && (up ? now > old : now < old) && !/increase\?$/.test(text) === /decrease\?$/.test(text), money: [false, false] };
    },
    'find-whole': ([part, pct], text) => {
      const whole = part / (pct / 100), book = /pages/.test(text);
      return { value: whole, answer: book ? whole + ' pages' : moneyStr(whole), range: oneOf(pct, [10, 20, 25, 50, 75]) && whole % 20 === 0 && inR(whole, book ? 120 : 40, 200), money: [!book, false] };
    },
  },
  proportion: {
    'map': ([one, s, d]) => ({ value: d * s, answer: (d * s) + ' miles', range: one === 1 && oneOf(s, [5, 10, 20, 25, 50]) && inR(d, 2, 9), money: [false, false, false] }),
    'unit-cost': ([a, C, b]) => {
      const u = C / a;
      return { value: u * b, answer: moneyStr(u * b), range: inR(a, 3, 6) && inR(u, 2, 9) && inR(b, 2, 12) && b !== a, money: [false, true, false] };
    },
    'scale-model': ([one, s, real], text) => {
      const m = real / s, unit = text.match(/\d+ (inches|centimeters) long/)[1];
      return { value: m, answer: m + ' ' + unit, range: one === 1 && oneOf(s, [12, 24, 50, 100]) && inR(m, { 12: 8, 24: 8, 50: 10, 100: 6 }[s], { 12: 12, 24: 10, 50: 12, 100: 12 }[s]) && (s >= 50) === (unit === 'centimeters'), money: [false, false, false] };
    },
    'machine-rate': ([a, b, n], text) => {
      const askTime = /how many minutes/.test(text);
      if (askTime) { const k = n / a; return { value: k * b, answer: (k * b) + ' minutes', range: inR(a, 4, 15) && inR(b, 2, 6) && inR(k, 2, 9), money: [false, false, false] }; }
      const k = n / b, made = text.match(/how many ([a-z ]+) does it \w+ in/)[1];
      return { value: k * a, answer: (k * a) + ' ' + made, range: inR(a, 4, 15) && inR(b, 2, 6) && inR(k, 2, 9), money: [false, false, false] };
    },
  },
};

console.log('081 topic word problems — arithmetic, ranges, wording, determinism');

/* 1. The module's tables. */
same(T.TOPICS.map(t => t.id), ['ratio', 'percent', 'proportion'], 'part 1 has exactly three topics, in this order');
for (const t of T.TOPICS) {
  same(T.KINDS[t.id].map(k => k.id).sort(), Object.keys(ORACLE[t.id]).sort(), `${t.id}: the module has exactly the kinds this suite has an oracle for`);
  ok(typeof t.label === 'string' && t.label.length > 3, `${t.id}: has a label`);
}
eq(T.isTopic('arithmetic'), false, '"arithmetic" is not a module topic (it is the page\'s own)');
eq(T.isTopic('__proto__'), false, '__proto__ is not a topic');
eq(T.effectiveTopic('middle', 'percent'), 'percent', 'grades 6-8 keep a topic');
eq(T.effectiveTopic('elementary', 'percent'), 'arithmetic', 'grades 3-5 make whole-number problems');
eq(T.effectiveTopic('middle', 'geometry'), 'arithmetic', 'a topic this build does not know is whole-number operations');
eq(T.effectiveTopic('middle', undefined), 'arithmetic', 'no topic is whole-number operations');
eq(T.money(900), '$9', 'money: whole dollars have no cents');
eq(T.money(4320), '$43.20', 'money: two-digit cents');
eq(T.money(105), '$1.05', 'money: a leading zero in the cents');
eq(T.money(125000), '$1,250', 'money: a thousands comma');

/* 2. 20,000 problems per topic. */
const PER_TOPIC = 20000;
const STEP = /(\$?[\d,]+(?:\.\d+)?) ([×÷+−]) (\$?[\d,]+(?:\.\d+)?) = (\$?[\d,]+(?:\.\d+)?)/g;
const val = s => Number(s.replace(/[$,]/g, ''));
const OPS = { '×': (a, b) => a * b, '÷': (a, b) => a / b, '+': (a, b) => a + b, '−': (a, b) => a - b };
for (const t of T.TOPICS) {
  const seen = new Set();
  let n = 0;
  for (let seed = 1; n < PER_TOPIC; seed++) {
    const rng = makeRng(seed * 7919);
    for (let j = 0; j < 20 && n < PER_TOPIC; j++, n++) {
      const p = T.make(t.id, rng, CTX);
      const tag = `${t.id}/${p.kind} seed ${seed}#${j}`;
      seen.add(p.kind);
      eq(p.op, 'topic', `${tag}: op is "topic"`);
      eq(p.topic, t.id, `${tag}: topic is recorded`);
      const nums = numbersIn(p.text);
      same(nums.map(x => x.v), p.nums, `${tag}: the numbers in the text are the ones the problem records, in order`);
      const o = ORACLE[t.id][p.kind] && ORACLE[t.id][p.kind](nums.map(x => x.v), p.text);
      if (!ok(!!o, `${tag}: a kind this suite knows`)) continue;
      ok(o.range, `${tag}: every number inside its range (${p.text})`);
      ok(Math.abs(o.value - p.value) < 1e-9, `${tag}: the answer recomputed from the text is the problem's value (${o.value} vs ${p.value}: ${p.text})`);
      eq(p.answer, o.answer, `${tag}: the answer string is the recomputed answer with its unit`);
      ok(isInt(Math.round(p.value * 100)) && Math.abs(p.value * 100 - Math.round(p.value * 100)) < 1e-9, `${tag}: the answer is whole cents at worst`);
      if (!/^\$/.test(p.answer)) ok(isInt(p.value), `${tag}: an answer that is not money is whole (${p.answer})`);
      same(nums.map(x => x.money), o.money, `${tag}: money is written as money, and only money (${p.text})`);
      for (const x of nums) {
        ok(!/\./.test(x.raw) || /^\$[\d,]+\.\d\d$/.test(x.raw), `${tag}: no decimal in the text but dollars and cents (${x.raw})`);
        ok(x.v !== 1 || /(\b1 (inch|:)|: 1\b)/.test(p.text), `${tag}: no count of 1 outside a scale or a ratio (${p.text})`);
        ok(x.v >= 1, `${tag}: no zero (${p.text})`);
      }
      ok(!/\d\/\d/.test(p.text), `${tag}: no fraction in the text`);
      ok(!/[<>&]/.test(p.text + p.answer + p.work), `${tag}: no markup characters (the page puts the text into innerHTML)`);
      /* The working: every step's arithmetic redone, and it ends in the answer. */
      const steps = [...p.work.matchAll(STEP)];
      ok(steps.length >= 1, `${tag}: the working has at least one step (${p.work})`);
      for (const s of steps) {
        const l = val(s[1]), r = val(s[3]), res = val(s[4]);
        ok(Math.abs(OPS[s[2]](l, r) - res) < 1e-9, `${tag}: the step "${s[0]}" is right`);
        for (const side of [s[1], s[3], s[4]]) ok(!/\./.test(side) || /^0\.\d+$/.test(side) || /^\$[\d,]+\.\d\d$/.test(side), `${tag}: a decimal in the working is a percent's or dollars and cents (${side})`);
      }
      const last = steps[steps.length - 1];
      const ansNum = val(p.answer.match(/^\$?[\d,]+(?:\.\d+)?/)[0]);
      ok(last && (val(last[4]) === ansNum || (p.kind === 'pct-change' && /= \d+%$/.test(p.work) && Number(p.work.match(/= (\d+)%$/)[1]) === ansNum)), `${tag}: the working ends in the answer (${p.work} / ${p.answer})`);
      if (p.kind === 'ratio-parts') {
        const two = p.text.match(/^(\w+) and (\w+) split/);
        ok(two && two[1] !== two[2] && NAMES.includes(two[1]) && NAMES.includes(two[2]), `${tag}: two different names from the page's list`);
      }
    }
  }
  same([...seen].sort(), T.KINDS[t.id].map(k => k.id).sort(), `${t.id}: every kind turns up in ${PER_TOPIC} problems`);
  /* Determinism: the same seed, the same sheet. */
  const a = makeRng(42), b = makeRng(42);
  same(Array.from({ length: 20 }, () => T.make(t.id, a, CTX)), Array.from({ length: 20 }, () => T.make(t.id, b, CTX)), `${t.id}: the same seed makes the same twenty problems`);
  const c = makeRng(43);
  ok(JSON.stringify(Array.from({ length: 20 }, () => T.make(t.id, c, CTX))) !== JSON.stringify(Array.from({ length: 20 }, () => T.make(t.id, makeRng(42), CTX))), `${t.id}: another seed makes another sheet`);
}

/* 3. The spec's spot checks, built from exact inputs. */
const G = { one: 'pound', many: 'pounds', of: ' of grapes' };
const sp = (topic, kind, x) => T.build(topic, kind, x);
let p = sp('ratio', 'unit-price', { name: 'Maya', g: G, k: 4, totalCents: 3600 });
eq(p.answer, '$9 per pound', '"$36 for 4 pounds" is $9 per pound');
ok(/\$36 for 4 pounds/.test(p.text), 'and the text says "$36 for 4 pounds"');
p = sp('ratio', 'speed', { name: 'Maya', boat: 'ferry', d: 150, t: 3 });
eq(p.answer, '50 miles per hour', '150 miles in 3 hours is 50 miles per hour');
p = sp('percent', 'discount', { name: 'Maya', thing: 'jacket', priceC: 8000, pct: 25 });
eq(p.answer, '$60', 'an $80 jacket at 25% off is $60');
eq(p.work, '0.25 × $80 = $20 off, then $80 − $20 = $60', 'and its working');
p = sp('percent', 'tip', { name: 'Maya', billC: 6000, pct: 15 });
eq(p.answer, '$9', 'a $60 bill with a 15% tip is $9');
p = sp('percent', 'pct-change', { name: 'Maya', item: 'stamps', old: 40, pct: 25, up: true });
eq(p.answer, '25% increase', '40 to 50 is a 25% increase');
ok(/had 40 stamps.*has 50 stamps/.test(p.text), 'and the text says 40, then 50');
p = sp('percent', 'tax', { name: 'Maya', thing: 'lamp', rate: 8, priceC: 7500 });
eq(p.answer, '$81', 'a $75 lamp with 8% tax is $81');
p = sp('percent', 'find-whole', { name: 'Maya', pct: 25, whole: 120, book: true });
eq(p.answer, '120 pages', '30 pages that are 25% of a book: 120 pages');
p = sp('proportion', 'map', { name: 'Maya', s: 25, d: 4 });
eq(p.answer, '100 miles', '4 inches at 1 inch = 25 miles is 100 miles');
p = sp('proportion', 'scale-model', { name: 'Maya', s: 24, m: 8 });
eq(p.answer, '8 inches', 'a 192-inch truck at 1 : 24 is an 8-inch model');
p = sp('proportion', 'machine-rate', { name: 'Maya', mc: { who: 'A button machine', does: 'makes', do: 'make', what: 'buttons' }, a: 12, b: 5, k: 5, askTime: true });
eq(p.answer, '25 minutes', '60 buttons at 12 every 5 minutes take 25 minutes');

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
