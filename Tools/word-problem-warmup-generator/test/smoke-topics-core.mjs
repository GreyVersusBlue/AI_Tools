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
//     not read from the module), no count is 1 (a ratio's or a scale's "1" and
//     a numerator aside), money is whole dollars or dollars and two-digit cents,
//     the text has no fraction but the fraction kinds' and no decimal but money
//     and the circles' 3.14, and the only decimals in the working are a
//     percent's, money, and a circle's hundredths;
//   - a chained step ("12 + 15 + 9 + 14 + 15 = 65") is redone left to right,
//     and a fraction sum's working is the one written out here;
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

/* Every number in a text, in order, as written: "$1,250.50" -> { v: 1250.5, money: true, raw }.
   `over` is true for a numerator (the number is followed by "/"). A list comma
   ("12, 15") is not part of the number. */
const NUM = /(\$?)(\d{1,3}(?:,\d{3})+|\d+)(\.\d+)?/g;
function numbersIn(text) {
  const out = [];
  for (const m of text.matchAll(NUM)) out.push({ v: Number((m[2] + (m[3] || '')).replace(/,/g, '')), money: m[1] === '$', raw: m[0], over: text[m.index + m[0].length] === '/' });
  return out;
}
/* A reduced fraction as a student writes it, written again here: 6/5 -> "1 1/5". */
const fracStr = (n, d) => { const g = gcd(n, d); n /= g; d /= g; if (n % d === 0) return String(n / d); const w = Math.floor(n / d); return (w ? w + ' ' : '') + (n % d) + '/' + d; };
/* Hundredths, shortest form: 78.5, 12.56, 314. */
const hund = x => String(Math.round(x * 100) / 100);
const notWhole = c => Math.round(c * 100) % 100 !== 0;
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
    'tip': ([B, pct]) => ({ value: B * pct / 100, answer: moneyStr(B * pct / 100), range: B % 20 === 0 && inR(B, 60, 120) && oneOf(pct, [10, 15, 20, 25]), money: [true, false] }),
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
      const [, unit, dim] = text.match(/[\d,]+ (inches|centimeters) (long|tall)\./);
      const m = real / s;
      return { value: m, answer: m + ' ' + unit, range: one === 1 && oneOf(s, [12, 24, 50, 100]) && inR(m, { 12: 8, 24: 8, 50: 10, 100: 6 }[s], { 12: 12, 24: 10, 50: 12, 100: 12 }[s]) && (s >= 50) === (unit === 'centimeters') && (dim === 'tall') === (unit === 'centimeters') && new RegExp('How ' + dim + ' is').test(text) && (real < 1000 || /\d,\d{3}/.test(text)), money: [false, false, false] };
    },
    'machine-rate': ([a, b, n], text) => {
      const askTime = /how many minutes/.test(text);
      if (askTime) { const k = n / a; return { value: k * b, answer: (k * b) + ' minutes', range: inR(a, 4, 15) && inR(b, 2, 6) && inR(k, 2, 9), money: [false, false, false] }; }
      const k = n / b, made = text.match(/how many ([a-z ]+) does it \w+ in/)[1];
      return { value: k * a, answer: (k * a) + ' ' + made, range: inR(a, 4, 15) && inR(b, 2, 6) && inR(k, 2, 9), money: [false, false, false] };
    },
  },
  geometry: {
    'rect-area': ([l, w], text) => {
      const u = text.match(/\d+ (\w+) long/)[1];
      return { value: l * w, answer: (l * w) + ' square ' + u, range: inR(l, 6, 20) && inR(w, 3, 12) && w < l && UNITS.includes(u) && /What is the area/.test(text), money: [false, false] };
    },
    'rect-perimeter': ([l, w], text) => {
      const u = text.match(/\d+ (\w+) long/)[1];
      return { value: 2 * (l + w), answer: (2 * (l + w)) + ' ' + u, range: inR(l, 6, 20) && inR(w, 3, 12) && w < l && UNITS.includes(u) && /What is the perimeter/.test(text), money: [false, false] };
    },
    'triangle-area': ([b, h], text) => {
      const u = text.match(/base of \d+ (\w+)/)[1];
      return { value: b * h / 2, answer: (b * h / 2) + ' square ' + u, range: b % 2 === 0 && inR(b, 6, 20) && inR(h, 3, 15) && UNITS.includes(u) && /triangular/.test(text), money: [false, false] };
    },
    'box-volume': ([l, w, h], text) => {
      const u = text.match(/\d+ (\w+) long/)[1];
      return { value: l * w * h, answer: (l * w * h) + ' cubic ' + u, range: inR(l, 3, 12) && inR(w, 2, 9) && inR(h, 2, 9) && UNITS.includes(u) && /What is the volume/.test(text), money: [false, false, false] };
    },
    'missing-side': ([A, l], text) => {
      const u = text.match(/area of \d+ square (\w+)/)[1];
      return { value: A / l, answer: (A / l) + ' ' + u, range: inR(l, 4, 15) && inR(A / l, 3, 12) && A / l < l && UNITS.includes(u) && /How wide/.test(text), money: [false, false] };
    },
    'circle-area': ([r, pi], text) => {
      const u = text.match(/radius of \d+ (\w+)/)[1];
      return { value: Math.round(314 * r * r) / 100, answer: hund(pi * r * r) + ' square ' + u, range: oneOf(r, [2, 3, 4, 5, 10]) && pi === 3.14 && /Use 3\.14 for π/.test(text) && UNITS.includes(u) && /What is the area/.test(text), money: [false, false], decimals: true };
    },
    'circle-circumference': ([r, pi], text) => {
      const u = text.match(/radius of \d+ (\w+)/)[1];
      return { value: Math.round(628 * r) / 100, answer: hund(2 * pi * r) + ' ' + u, range: oneOf(r, [2, 3, 4, 5, 10]) && pi === 3.14 && /Use 3\.14 for π/.test(text) && UNITS.includes(u) && /circumference/.test(text), money: [false, false], decimals: true };
    },
  },
  mean: {
    'mean-five': (v, text) => {
      const sum = v.reduce((a, b) => a + b, 0), m = sum / 5, u = text.match(/ (points|pages|minutes) /)[1];
      const dev = v.map(x => Math.abs(x - m));
      return { value: m, answer: m + ' ' + u, range: v.length === 5 && isInt(m) && inR(m, 8, u === 'points' ? 20 : 40) && dev.every(d => d <= 8) && dev.filter(d => d > 6).length <= 1 && v.every(x => x >= 2) && new Set(v).size > 1 && /mean/.test(text), money: v.map(() => false) };
    },
    'missing-score': ([a, b, c, m]) => {
      const need = 4 * m - a - b - c, hi = Math.min(100, m + 8);
      return { value: need, answer: String(need), range: inR(m, 70, 92) && [a, b, c].every(x => inR(x, m - 12, hi)) && inR(need, 50, 100), money: [false, false, false, false] };
    },
    'sum-from-mean': ([m, n], text) => {
      const u = text.match(/ (points|pages|minutes) /)[1];
      return { value: m * n, answer: (m * n) + ' ' + u, range: inR(n, 4, 9) && inR(m, 5, 30) && /in all\?$/.test(text), money: [false, false] };
    },
  },
  fractions: {
    'fraction-of': ([total, n, d], text) => {
      const item = text.match(/^\w+ has \d+ (.+?) and gives/)[1], k = total / d;
      return { value: k * n, answer: (k * n) + ' ' + item, range: oneOf(d, [2, 3, 4, 5, 6, 8, 10]) && inR(n, 1, d - 1) && gcd(n, d) === 1 && inR(k, 2, 12) && new RegExp(n + '/' + d + ' of them').test(text), money: [false, false, false], fraction: true };
    },
    'fraction-add': ([a, d, b, d2], text) => {
      const s = a + b, shown = fracStr(s, d);
      const [one, many] = { mile: ['mile', 'miles'], cup: ['cup', 'cups'], hour: ['hour', 'hours'] }[text.match(/\d+\/\d+ (mile|cup|hour)/)[1]];
      /* The working: the sum over d, then the reduced fraction if it differs, then the mixed number if that differs too. */
      const steps = [a + '/' + d + ' + ' + b + '/' + d, s + '/' + d];
      const g = gcd(s, d);
      if (g > 1 && d / g > 1) steps.push((s / g) + '/' + (d / g));
      if (shown !== steps[steps.length - 1]) steps.push(shown);
      const dens = { mile: [4, 5, 8, 10], cup: [4, 8], hour: [6, 12] }[one];
      return { value: s / d, answer: shown + ' ' + (s > d ? many : one), work: steps.join(' = '),
        range: d === d2 && dens.includes(d) && inR(a, 1, d - 1) && inR(b, 1, d - 1) && gcd(a, d) === 1 && gcd(b, d) === 1, money: [false, false, false, false], fraction: true };
    },
    'money-sum': ([p, q]) => {
      const t = Math.round(p * 100 + q * 100) / 100;
      return { value: t, answer: moneyStr(t), range: [p, q].every(x => x >= 3.5 && x <= 19.5 && notWhole(x)), money: [true, true] };
    },
    'money-change': ([p, twenty]) => {
      const t = Math.round(2000 - p * 100) / 100;
      return { value: t, answer: moneyStr(t), range: twenty === 20 && p >= 3.5 && p <= 19.5 && notWhole(p), money: [true, true] };
    },
    'price-times': ([each, q], text) => {
      const t = Math.round(each * 100) * q / 100;
      return { value: t, answer: moneyStr(t), range: oneOf(Math.round(each * 100), [25, 35, 45, 60, 75, 85, 95, 125, 150, 175]) && inR(q, 3, 12) && /school store, (pencils|erasers|folders|highlighters|notebooks|pens) cost/.test(text), money: [true, false] };
    },
  },
};
const UNITS = ['feet', 'inches', 'meters', 'centimeters'];

console.log('081 topic word problems — arithmetic, ranges, wording, determinism');

/* 1. The module's tables. */
same(T.TOPICS.map(t => t.id), ['ratio', 'percent', 'proportion', 'geometry', 'mean', 'fractions'], 'there are exactly six topics, in this order');
same(T.TOPICS.slice(3).map(t => t.label), ['Area and volume', 'Mean', 'Fractions and decimals'], 'part 2\'s three labels');
for (const t of T.TOPICS) {
  same(T.KINDS[t.id].map(k => k.id).sort(), Object.keys(ORACLE[t.id]).sort(), `${t.id}: the module has exactly the kinds this suite has an oracle for`);
  ok(typeof t.label === 'string' && t.label.length > 3, `${t.id}: has a label`);
}
eq(T.isTopic('arithmetic'), false, '"arithmetic" is not a module topic (it is the page\'s own)');
eq(T.isTopic('__proto__'), false, '__proto__ is not a topic');
eq(T.effectiveTopic('middle', 'percent'), 'percent', 'grades 6-8 keep a topic');
eq(T.effectiveTopic('elementary', 'percent'), 'arithmetic', 'grades 3-5 make whole-number problems');
eq(T.effectiveTopic('middle', 'geometry'), 'geometry', 'grades 6-8 keep a part 2 topic');
eq(T.effectiveTopic('middle', 'algebra'), 'arithmetic', 'a topic this build does not know is whole-number operations');
eq(T.effectiveTopic('middle', undefined), 'arithmetic', 'no topic is whole-number operations');
eq(T.money(900), '$9', 'money: whole dollars have no cents');
eq(T.money(4320), '$43.20', 'money: two-digit cents');
eq(T.money(105), '$1.05', 'money: a leading zero in the cents');
eq(T.money(125000), '$1,250', 'money: a thousands comma');

/* 2. 20,000 problems per topic. */
const PER_TOPIC = 20000;
/* A step is "a op b = c" or a chain of one operation, "a + b + c = d", redone left to right. */
const N = '\\$?\\d+(?:,\\d{3})*(?:\\.\\d+)?';
const STEP = new RegExp(`(${N})((?: [×÷+−] ${N})+) = (${N})`, 'g');
const LINK = new RegExp(` ([×÷+−]) (${N})`, 'g');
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
      if (p.kind !== 'fraction-add') ok(Math.abs(p.value * 100 - Math.round(p.value * 100)) < 1e-9, `${tag}: the answer is whole hundredths at worst`);
      if (o.work) eq(p.work, o.work, `${tag}: the fraction working is the one written out here`);
      if (!/^\$/.test(p.answer) && !o.decimals && p.kind !== 'fraction-add') ok(isInt(p.value), `${tag}: an answer that is not money, a circle or a fraction sum is whole (${p.answer})`);
      if (o.decimals) ok(/^\d+(\.\d\d?)? /.test(p.answer) && !/\.\d?0 /.test(p.answer), `${tag}: a circle's answer is hundredths with no trailing zero (${p.answer})`);
      same(nums.map(x => x.money), o.money, `${tag}: money is written as money, and only money (${p.text})`);
      for (const x of nums) {
        ok(!/\./.test(x.raw) || /^\$[\d,]+\.\d\d$/.test(x.raw) || (o.decimals && x.raw === '3.14'), `${tag}: no decimal in the text but dollars and cents and a circle's 3.14 (${x.raw})`);
        ok(x.v !== 1 || x.over || /(\b1 (inch|:)|: 1\b)/.test(p.text), `${tag}: no count of 1 outside a scale, a ratio or a numerator (${p.text})`);
        ok(x.v > 0, `${tag}: no zero (${p.text})`);
      }
      ok(!/\d\/\d/.test(p.text) || o.fraction, `${tag}: no fraction in the text outside the fraction kinds`);
      if (o.fraction) ok([...p.text.matchAll(/(\d+)\/(\d+)/g)].every(m => +m[1] < +m[2] && gcd(+m[1], +m[2]) === 1), `${tag}: a fraction in the text is proper and in lowest terms (${p.text})`);
      ok(!/\d\/\d/.test(p.answer) || /^(\d+ )?\d+\/\d+ \w+$/.test(p.answer), `${tag}: a fractional answer is a fraction or a mixed number, "1 1/5" (${p.answer})`);
      ok(!/[<>&]/.test(p.text + p.answer + p.work), `${tag}: no markup characters (the page puts the text into innerHTML)`);
      /* The working: every step's arithmetic redone, and it ends in the answer. */
      const steps = [...p.work.matchAll(STEP)];
      if (p.kind === 'fraction-add') { ok(steps.length === 0, `${tag}: a fraction sum's working has no whole-number step (${p.work})`); continue; }
      ok(steps.length >= 1, `${tag}: the working has at least one step (${p.work})`);
      for (const s of steps) {
        const links = [...s[2].matchAll(LINK)];
        ok(links.length === 1 || links.every(l => l[1] === links[0][1]), `${tag}: a chained step uses one operation (${s[0]})`);
        let acc = val(s[1]);
        for (const l of links) acc = OPS[l[1]](acc, val(l[2]));
        ok(Math.abs(acc - val(s[3])) < 1e-9, `${tag}: the step "${s[0]}" is right`);
        for (const side of [s[1], ...links.map(l => l[2]), s[3]]) ok(!/\./.test(side) || /^0\.\d+$/.test(side) || /^\$[\d,]+\.\d\d$/.test(side) || (o.decimals && /^\d+\.\d\d?$/.test(side)), `${tag}: a decimal in the working is a percent's, dollars and cents, or a circle's (${side})`);
      }
      const last = steps[steps.length - 1];
      const ansNum = val(p.answer.match(/^\$?[\d,]+(?:\.\d+)?/)[0]);
      ok(last && (val(last[3]) === ansNum || (p.kind === 'pct-change' && /= \d+%$/.test(p.work) && Number(p.work.match(/= (\d+)%$/)[1]) === ansNum)), `${tag}: the working ends in the answer (${p.work} / ${p.answer})`);
      if (p.kind === 'ratio-parts') {
        const two = p.text.match(/^(\w+) and (\w+) split/);
        ok(two && two[1] !== two[2] && NAMES.includes(two[1]) && NAMES.includes(two[2]), `${tag}: two different names from the page's list`);
      }
      if (p.kind === 'fraction-of') {
        const two = p.text.match(/^(\w+) has .* to (\w+)\. How many/);
        ok(two && two[1] !== two[2] && NAMES.includes(two[1]) && NAMES.includes(two[2]), `${tag}: two different names from the page's list`);
      }
      if (p.kind === 'missing-score') {
        const [m] = p.text.match(/mean score of (\d+)\?$/).slice(1);
        ok(Number(m) === p.nums[3], `${tag}: the mean asked for is the fourth number`);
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
p = sp('proportion', 'scale-model', { name: 'Maya', s: 100, m: 12 });
ok(/mast is 1,200 centimeters tall\. How tall is the mast/.test(p.text), 'a 1,200-centimeter mast is tall, with a thousands comma: ' + p.text);
eq(p.work, '1,200 ÷ 100 = 12', 'and its working');
/* Part 2's spot checks. */
p = sp('mean', 'mean-five', { name: 'Maya', c: { unit: 'points', five: (n, l) => n + ' scored ' + l + ' points in five basketball games. What is the mean number of points per game?' }, values: [12, 15, 9, 14, 15] });
eq(p.answer, '13 points', 'scores 12, 15, 9, 14, 15 have a mean of 13');
eq(p.work, '12 + 15 + 9 + 14 + 15 = 65, then 65 ÷ 5 = 13', 'with the sum 65 ÷ 5 in the working');
ok(/12, 15, 9, 14 and 15 points/.test(p.text), 'and the text lists them: ' + p.text);
const RUG = { thing: 'garden', does: 'plants', unit: 'feet' };
p = sp('geometry', 'circle-area', { name: 'Maya', c: RUG, r: 5 });
eq(p.answer, '78.5 square feet', 'a circle of radius 5 has area 78.5 with π ≈ 3.14');
eq(p.work, '5 × 5 = 25, then 3.14 × 25 = 78.5', 'and its working');
p = sp('geometry', 'circle-circumference', { name: 'Maya', c: RUG, r: 5 });
eq(p.answer, '31.4 feet', 'and circumference 31.4');
eq(sp('geometry', 'circle-area', { name: 'Maya', c: RUG, r: 10 }).answer, '314 square feet', 'radius 10: area 314, no ".00"');
eq(sp('geometry', 'circle-area', { name: 'Maya', c: RUG, r: 3 }).answer, '28.26 square feet', 'radius 3: area 28.26');
eq(sp('geometry', 'circle-circumference', { name: 'Maya', c: RUG, r: 2 }).answer, '12.56 feet', 'radius 2: circumference 12.56');
p = sp('fractions', 'fraction-of', { name: 'Maya', name2: 'Owen', item: 'stickers', d: 4, n: 3, k: 6 });
eq(p.answer, '18 stickers', '3/4 of 24 is 18');
ok(/has 24 stickers and gives 3\/4 of them/.test(p.text), 'and the text says 3/4 of 24: ' + p.text);
const WALK = { one: 'mile', many: 'miles', text: (n, a, b) => n + ' walks ' + a + ' mile to the library, then ' + b + ' mile to the park. How far does ' + n + ' walk in all?' };
p = sp('fractions', 'fraction-add', { name: 'Maya', c: WALK, d: 5, a: 2, b: 4 });
eq(p.answer, '1 1/5 miles', '2/5 + 4/5 is "1 1/5"');
eq(p.work, '2/5 + 4/5 = 6/5 = 1 1/5', 'and its working');
eq(sp('fractions', 'fraction-add', { name: 'Maya', c: WALK, d: 4, a: 1, b: 3 }).answer, '1 mile', '1/4 + 3/4 is 1 mile, singular');
eq(sp('fractions', 'fraction-add', { name: 'Maya', c: WALK, d: 10, a: 1, b: 3 }).work, '1/10 + 3/10 = 4/10 = 2/5', '1/10 + 3/10 reduces to 2/5');
eq(sp('fractions', 'fraction-add', { name: 'Maya', c: WALK, d: 4, a: 3, b: 3 }).work, '3/4 + 3/4 = 6/4 = 3/2 = 1 1/2', '3/4 + 3/4 is 3/2, then 1 1/2');
eq(sp('fractions', 'money-change', { name: 'Maya', thing: 'lunch', priceC: 735 }).answer, '$12.65', '$20 for a $7.35 lunch gives $12.65 change');
eq(sp('fractions', 'price-times', { name: 'Maya', item: 'pencils', eachC: 35, q: 8 }).answer, '$2.80', '8 pencils at $0.35 are $2.80');
eq(sp('mean', 'missing-score', { name: 'Maya', mean: 85, scores: [84, 79, 90] }).answer, '87', '84, 79, 90 need 87 for a mean of 85');
/* The missing score's retry is bounded: an rng that always draws the top of every range falls back. */
{
  const top = () => 0.999999;
  const q = T.make('mean', top, CTX);
  ok(q.kind === 'sum-from-mean' || (q.nums.length > 0 && Number.isFinite(q.value)), 'an rng stuck at the top still makes a problem (no endless retry)');
  const fb = T.build('mean', 'missing-score', { name: 'Maya', mean: 92, scores: [90, 93, 93] });
  eq(fb.answer, '92', 'the fallback scores (mean − 2, mean + 1, mean + 1) need the mean itself');
}
/* Retry fallbacks reached by stuck rngs, for every kind with a retry. */
for (const stuck of [0, 0.999999]) {
  for (const t of ['mean', 'fractions', 'geometry']) {
    let calls = 0;
    const r = () => { calls++; if (calls > 100000) throw new Error('endless retry'); return stuck; };
    let threw = null;
    try { for (let i = 0; i < 30; i++) T.make(t, r, CTX); } catch (e) { threw = e.message; }
    ok(threw === null, `${t}: an rng stuck at ${stuck} never loops for ever (${threw})`);
  }
}

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
