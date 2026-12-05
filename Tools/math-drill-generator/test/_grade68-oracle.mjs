// _grade68-oracle.mjs — works out the answer to a problem of the seven grades
// 6-8 templates (M03, 2026-12-04) from the text the sheet prints, and the
// bounds each type promises. Read by drill-grade68.test.mjs (5,000 seeded
// sheets per type) and smoke-grade68.mjs (the sheet on the page). It never
// reads a problem object: only the printed line and the printed key.

const MINUS = '−';
const sgn = s => (s === MINUS ? -1 : 1);
export const SUP = { '⁰': '0', '¹': '1', '²': '2', '³': '3', '⁴': '4', '⁵': '5', '⁶': '6', '⁷': '7', '⁸': '8', '⁹': '9', '⁻': '-' };
const TO_SUP = Object.fromEntries(Object.entries(SUP).map(([k, v]) => [v, k]));
const sup = n => String(n).split('').map(c => TO_SUP[c]).join('');
const commas = d => d.replace(/\B(?=(\d{3})+(?!\d))/g, ',');

/** "3x + 5 = 20  x = _____" → { x, a, b, c, div } or null. */
export function solveTwoStep(line) {
  let m = /^(\d+)x ([+−]) (\d+) = (\d+) {2}x = _____$/.exec(line);
  if (m) {
    const a = +m[1], b = +m[3], c = +m[4];
    return { x: (c - sgn(m[2]) * b) / a, a, b, c, div: false };
  }
  m = /^x ÷ (\d+) ([+−]) (\d+) = (\d+) {2}x = _____$/.exec(line);
  if (m) {
    const a = +m[1], b = +m[3], c = +m[4];
    return { x: a * (c - sgn(m[2]) * b), a, b, c, div: true, q: c - sgn(m[2]) * b };
  }
  return null;
}
/** "Expand: 4(3x − 5) = _____" → "12x − 20". */
export function expand(line) {
  const m = /^Expand: (\d+)\((\d*)x ([+−]) (\d+)\) = _____$/.exec(line);
  if (!m) return null;
  const a = +m[1], b = m[2] === '' ? 1 : +m[2], c = +m[4];
  if (m[2] === '1') return null; // a coefficient of 1 is never written
  const ab = a * b;
  return { text: (ab === 1 ? '' : ab) + 'x ' + m[3] + ' ' + a * c, a, b, c };
}
/** "Evaluate 2x² + 3 for x = 4:  _____" → 35. */
export function evaluate(line) {
  const m = /^Evaluate (\d+)x(²?) ([+−]) (\d*)(y?) for x = (\d+)(?:, y = (\d+))?: {2}_____$/.exec(line);
  if (!m) return null;
  const a = +m[1], sq = m[2] === '²', s = sgn(m[3]), hasY = m[5] === 'y';
  const x = +m[6], y = m[7] != null ? +m[7] : null;
  if (hasY !== (y != null)) return null;
  if (hasY && m[4] === '1') return null;
  const b = m[4] === '' ? (hasY ? 1 : NaN) : +m[4];
  const term = hasY ? b * y : b;
  return { value: a * (sq ? x * x : x) + s * term, x, sq, hasY, s };
}
/** "56 ÷ (-7) = _____" → { n, d, q } . */
export function intdiv(line) {
  const m = /^(-?\d+) ÷ (\((-\d+)\)|(\d+)) = _____$/.exec(line);
  if (!m) return null;
  const n = +m[1], d = m[3] != null ? +m[3] : +m[4];
  return { n, d, q: n / d };
}
/** Scientific → standard, by moving the point in a digit string. */
export function sciToStd(sci) {
  const m = /^(\d)(?:\.(\d))? × 10([⁻⁰¹²³⁴⁵⁶⁷⁸⁹]+)$/.exec(sci);
  if (!m) return null;
  const n = +m[3].split('').map(c => SUP[c]).join('');
  const digits = m[1] + (m[2] || '');
  const point = 1 + n; // digits before the point
  if (point >= digits.length) return commas(digits + '0'.repeat(point - digits.length));
  if (point <= 0) return ('0.' + '0'.repeat(-point) + digits).replace(/0+$/, '');
  return (digits.slice(0, point) + '.' + digits.slice(point)).replace(/\.?0+$/, '');
}
/** Standard → scientific. */
export function stdToSci(std) {
  if (!/^(\d{1,3}(,\d{3})*|0\.\d+)$/.test(std)) return null;
  const [ip, fp = ''] = std.replace(/,/g, '').split('.');
  const all = ip + fp;
  const lead = all.match(/^0*/)[0].length;
  const sig = all.slice(lead).replace(/0+$/, '');
  if (!sig) return null;
  const exp = ip.length - lead - 1;
  return sig[0] + (sig.length > 1 ? '.' + sig.slice(1) : '') + ' × 10' + sup(exp);
}
export function scinot(line) {
  let m = /^Write in scientific notation: (\S+) {2}_____$/.exec(line);
  if (m) return { dir: 'toSci', shown: m[1], answer: stdToSci(m[1]) };
  m = /^Write in standard form: (.+) {2}_____$/.exec(line);
  if (m) return { dir: 'toStd', shown: m[1], answer: sciToStd(m[1]) };
  return null;
}
/** Unit rate or proportion → { key, kind, ... }. */
export function unitrate(line) {
  let m = /^\$(\d+) for (\d+) (\w+) = \$_____ per (\w+)$/.exec(line);
  if (m) return { kind: 'rate', total: +m[1], k: +m[2], rate: +m[1] / +m[2], key: '$' + (+m[1] / +m[2]), units: m[3], unit: m[4] };
  m = /^(\d+) ([a-z ]+) (in|at|for) (\d+) (\w+) = _____ ([a-z ]+) per (\w+)$/.exec(line);
  if (m) {
    if (m[2] !== m[6]) return null;
    return { kind: 'rate', total: +m[1], k: +m[4], rate: +m[1] / +m[4], key: String(+m[1] / +m[4]), units: m[5], unit: m[7] };
  }
  m = /^(\d+)\/(\d+) = x\/(\d+) {2}x = _____$/.exec(line);
  if (m) { const x = +m[1] * +m[3] / +m[2]; return { kind: 'top', n: +m[1], d: +m[2], x, key: 'x = ' + x }; }
  m = /^(\d+)\/(\d+) = (\d+)\/x {2}x = _____$/.exec(line);
  if (m) { const x = +m[3] * +m[2] / +m[1]; return { kind: 'bottom', n: +m[1], d: +m[2], x, key: 'x = ' + x }; }
  return null;
}
/** "√144 = _____" → "12"; "Between which two whole numbers is √50?  _____ and _____" → "7 and 8". */
export function sqrtOf(line) {
  let m = /^√(\d+) = _____$/.exec(line);
  if (m) { const n = +m[1], r = Math.round(Math.sqrt(n)); return { kind: 'exact', n, r, perfect: r * r === n, key: String(r) }; }
  m = /^Between which two whole numbers is √(\d+)\? {2}_____ and _____$/.exec(line);
  if (m) { const n = +m[1], r = Math.floor(Math.sqrt(n)); return { kind: 'between', n, r, key: r + ' and ' + (r + 1) }; }
  return null;
}

const CHECK = {
  twostep(line, key, bad) {
    const s = solveTwoStep(line);
    if (!s) return bad('unreadable');
    if (key !== 'x = ' + s.x) return bad('key ' + key + ' ≠ x = ' + s.x);
    if (!Number.isInteger(s.x) || s.x < 1) return bad('x not a positive whole number');
    if (!(s.c > 0)) return bad('c not positive');
    if (s.b < 1 || s.b > 20) return bad('b outside 1-20');
    if (s.a < 2 || s.a > 9) return bad('a outside 2-9');
    if (s.div ? (s.q < 2 || s.q > 12) : s.x > 12) return bad('x outside its range');
  },
  distribute(line, key, bad) {
    const e = expand(line);
    if (!e) return bad('unreadable');
    if (key !== e.text) return bad('key ' + key + ' ≠ ' + e.text);
    if (e.a < 2 || e.a > 9 || e.b < 1 || e.b > 5 || e.c < 1 || e.c > 12) return bad('a number outside its range');
  },
  evaluate(line, key, bad) {
    const e = evaluate(line);
    if (!e) return bad('unreadable');
    if (key !== String(e.value)) return bad('key ' + key + ' ≠ ' + e.value);
    if (!(e.value > 0)) return bad('result not positive');
    if (e.sq && (e.x > 6 || e.x < 2)) return bad('x² with x outside 2-6');
    if (e.x < 1 || e.x > 9) return bad('x outside 1-9');
    if (e.hasY && e.s < 0) return bad('ax − by is not a form');
  },
  intdiv(line, key, bad) {
    const d = intdiv(line);
    if (!d) return bad('unreadable');
    if (!Number.isInteger(d.q)) return bad('not exact');
    if (key !== String(d.q)) return bad('key ' + key + ' ≠ ' + d.q);
    if (Math.abs(d.q) < 2 || Math.abs(d.q) > 12) return bad('|quotient| outside 2-12');
    if (Math.abs(d.d) < 2 || Math.abs(d.d) > 12) return bad('|divisor| outside 2-12');
  },
  scinot(line, key, bad) {
    const s = scinot(line);
    if (!s || !s.answer) return bad('unreadable');
    if (key !== s.answer) return bad('key ' + key + ' ≠ ' + s.answer);
    // round trip: the answer turned back is what was shown
    const back = s.dir === 'toSci' ? sciToStd(key) : stdToSci(key);
    if (back !== s.shown) return bad('round trip ' + key + ' → ' + back);
    const sci = s.dir === 'toSci' ? key : s.shown;
    const m = /^(\d)(?:\.(\d))? × 10([⁻⁰¹²³⁴⁵⁶⁷⁸⁹]+)$/.exec(sci);
    const n = +m[3].split('').map(c => SUP[c]).join('');
    if (m[1] === '0') return bad('mantissa under 1');
    if (m[2] === '0') return bad('mantissa printed with .0');
    if (n === 0 || n > 8 || n < -6) return bad('exponent outside 1-8 / -1 to -6');
  },
  unitrate(line, key, bad) {
    const u = unitrate(line);
    if (!u) return bad('unreadable');
    if (key !== u.key) return bad('key ' + key + ' ≠ ' + u.key);
    if (u.kind === 'rate') {
      if (!Number.isInteger(u.rate) || u.rate < 2 || u.rate > 12) return bad('rate outside 2-12 or not whole');
      if (u.k < 2 || u.k > 12) return bad('quantity outside 2-12');
      if (u.units === u.unit) return bad('plural and singular the same');
    } else {
      if (!Number.isInteger(u.x)) return bad('x not whole');
      if (u.d < 2 || u.d > 12 || u.n < 1 || u.n > 11 || u.n === u.d) return bad('fraction outside its range');
      const D = u.kind === 'top' ? +/x\/(\d+)/.exec(line)[1] : u.x;
      const mult = D / u.d;
      if (!Number.isInteger(mult) || mult < 2 || mult > 9) return bad('multiplier outside 2-9');
    }
  },
  sqrt(line, key, bad) {
    const s = sqrtOf(line);
    if (!s) return bad('unreadable');
    if (key !== s.key) return bad('key ' + key + ' ≠ ' + s.key);
    if (s.kind === 'exact' && !s.perfect) return bad('not a perfect square');
    if (s.kind === 'exact' && (s.r < 1 || s.r > 15)) return bad('root outside 1-15');
    if (s.kind === 'between' && !(s.r * s.r < s.n && s.n < (s.r + 1) * (s.r + 1))) return bad('not strictly between');
    if (s.kind === 'between' && (s.r < 1 || s.r > 15)) return bad('root outside 1-15');
  }
};

/** null when the printed problem and its printed key agree and keep the
    type's bounds; otherwise why not. */
export function checkLine(type, line, key) {
  let why = null;
  CHECK[type](line, key, w => { why = w; });
  if (!why && /undefined|NaN/.test(line + key)) why = 'undefined or NaN';
  return why;
}
