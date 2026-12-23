// _algebra-oracle.mjs — works each of the eight algebra templates (WM17) out again from the
// text the sheet PRINTS. `checkLine(key, printedLine, keyLine)` returns null when the printed
// key is right for the printed problem and the form promised, else a reason. Nothing here
// reads the generator's own `answer`: the problem is parsed and solved by evaluating it.

const SUP = { '⁰': 0, '¹': 1, '²': 2, '³': 3, '⁴': 4, '⁵': 5, '⁶': 6, '⁷': 7, '⁸': 8, '⁹': 9 };
const supInt = s => { // "⁻³" → -3, "¹²" → 12
  let neg = false, n = 0;
  for (const ch of s) { if (ch === '⁻') neg = true; else n = n * 10 + SUP[ch]; }
  return neg ? -n : n;
};

/** "2x − 5", "3(x + 4)", "(2x + 3)(x − 5)" → a function of x. Printed text only. */
export function poly(text) {
  const js = text.replace(/−/g, '-').replace(/x²/g, '(x*x)')
    .replace(/(\d)\s*x/g, '$1*x').replace(/(\d)\s*\(/g, '$1*(').replace(/\)\s*\(/g, ')*(').replace(/\)\s*x/g, ')*x');
  if (/[^0-9x+\-*() .]/.test(js)) throw new Error('cannot read ' + JSON.stringify(text));
  return new Function('x', 'return ' + js);
}
/** a·x + b for a linear expression (checked at three points). */
export function linear(text) {
  const f = poly(text), b = f(0), a = f(1) - f(0);
  if (f(2) !== a * 2 + b || f(-3) !== -3 * a + b) throw new Error('not linear: ' + text);
  return { a, b };
}
const FORBIDDEN = [
  [/-/, 'an ASCII hyphen where a minus sign belongs'],
  [/(^|[^0-9])1x/, '"1x"'], [/(^|[^0-9])0x/, '"0x"'], [/\+ 0(?!\d)/, '"+ 0"'], [/− 0(?!\d)/, '"− 0"'],
  [/\+ −|\+ -|− −|−−|\+\+|− \+/, 'a doubled sign'], [/undefined|NaN|Infinity/, 'undefined or NaN']
];
function forbidden(s) { for (const [re, what] of FORBIDDEN) if (re.test(s)) return what + ' in ' + JSON.stringify(s); return null; }
const num = s => Number(s.replace('−', '-'));
function gcd(a, b) { a = Math.abs(a); b = Math.abs(b); while (b) [a, b] = [b, a % b]; return a || 1; }
export function slopeKey(dy, dx) {
  const g = gcd(dy, dx); let n = dy / g, d = dx / g;
  if (d < 0) { n = -n; d = -d; }
  const t = x => (x < 0 ? '−' + -x : String(x));
  return d === 1 ? t(n) : t(n) + '/' + d;
}
const terms = e => e.replace(/^−/, '').split(/ [+−] /);

const OPS = {
  '<': (a, b) => a < b, '>': (a, b) => a > b, '≤': (a, b) => a <= b, '≥': (a, b) => a >= b
};

export const CHECKS = {
  liketerms(line, key) {
    const m = /^Simplify \(x term first\): (.+) = _____$/.exec(line);
    if (!m) return 'unreadable line';
    const e = m[1], t = terms(e);
    if (t.length < 3 || t.length > 4) return t.length + ' terms';
    for (const x of t) { const c = /^(\d*)x?$/.exec(x); if (!c) return 'bad term ' + x; const mag = x.endsWith('x') ? (c[1] === '' ? 1 : +c[1]) : +c[1]; if (mag < 1 || mag > 9) return 'coefficient out of range ' + x; }
    const km = /^(−?\d*)x ([+−]) (\d+)$/.exec(key);
    if (!km) return 'key is not "Ax + B": ' + key;
    const f = linear(e), A = km[1] === '' ? 1 : km[1] === '−' ? -1 : num(km[1]), B = (km[2] === '−' ? -1 : 1) * +km[3];
    if (A === 0 || B === 0) return 'a zero term in the key';
    if (f.a !== A || f.b !== B) return `expression is ${f.a}x + ${f.b}, key says ${key}`;
    return null;
  },
  multistep(line, key) {
    const m = /^Solve: (.+) = (.+) {3}x = _____$/.exec(line);
    if (!m) return 'unreadable line';
    const L = linear(m[1]), R = linear(m[2]);
    const a = L.a - R.a, b = L.b - R.b;
    if (a === 0) return 'the x is lost (a = c)';
    if (-b % a !== 0) return 'x is not a whole number';
    const x = -b / a;
    if (x === 0 || Math.abs(x) > 12) return 'x out of range ' + x;
    if (key !== 'x = ' + (x < 0 ? '−' + -x : x)) return `solving gives x = ${x}, key says ${key}`;
    if (/^−?\d+\(x [+−] \d+\) [+−] \d+$/.test(m[1])) { const k = /^(−?\d+)\(x ([+−]) (\d+)\)/.exec(m[1]); if (Math.abs(num(k[1])) < 2) return 'outer factor too small'; }
    return null;
  },
  ineq(line, key) {
    const m = /^Solve: (.+) ([<>≤≥]) (.+) {3}x _____$/.exec(line);
    if (!m) return 'unreadable line';
    const L = linear(m[1]), c = num(m[3]), op = m[2];
    if (L.a === 0) return 'no x';
    const km = /^x ([<>≤≥]) (−?\d+)$/.exec(key);
    if (!km) return 'bad key ' + key;
    const dir = km[1], r = num(km[2]);
    if (L.a * r + L.b !== c) return `boundary is not ${r}`;
    // the printed inequality and the key hold for exactly the same x (below, at and above r)
    for (const x of [r - 1, r - 0.5, r, r + 0.5, r + 1]) {
      const printed = OPS[op](L.a * x + L.b, c), keyed = OPS[dir](x, r);
      if (printed !== keyed) return `at x = ${x} the printed inequality is ${printed} and the key says ${keyed}`;
    }
    const flipped = { '<': '>', '>': '<', '≤': '≥', '≥': '≤' };
    if ((L.a < 0) !== (dir === flipped[op])) return 'the direction flips exactly when dividing by a negative';
    return null;
  },
  fnotation(line, key) {
    let m = /^If f\(x\) = (.+), then f\((−?\d+)\) = _____$/.exec(line);
    if (m) {
      const f = poly(m[1]), k = num(m[2]), v = f(k);
      const want = `f(${m[2]}) = ${v < 0 ? '−' + -v : v}`;
      if (!/^(−?\d*x|−?\d*x²) ?/.test(m[1]) && !/^[−\d]/.test(m[1])) return 'odd function ' + m[1];
      return key === want ? null : `f(${k}) is ${v}, key says ${key}`;
    }
    m = /^For f\(x\) = (.+), find x when f\(x\) = (−?\d+): {2}x = _____$/.exec(line);
    if (m) {
      if (/x²/.test(m[1])) return 'a quadratic in a solve-for-x problem';
      const L = linear(m[1]), v = num(m[2]);
      if ((v - L.b) % L.a !== 0) return 'x is not a whole number';
      const x = (v - L.b) / L.a;
      return key === 'x = ' + (x < 0 ? '−' + -x : x) ? null : `x is ${x}, key says ${key}`;
    }
    return 'unreadable line';
  },
  binomials(line, key) {
    const m = /^Multiply \(standard form\): (\(.+\)\(.+\)) = _____$/.exec(line);
    if (!m) return 'unreadable line';
    const fs = /^\(([^()]+)\)\(([^()]+)\)$/.exec(m[1]);
    const lin = fs.slice(1).map(linear);
    for (const l of lin) { if (l.b === 0) return 'a zero constant'; if (l.a < 1 || l.a > 3) return 'x coefficient out of 1-3'; if (Math.abs(l.b) > 9) return 'constant out of range'; }
    if (!/^\d*x²( [+−] \d*x)?( [+−] \d+)?$/.test(key)) return 'key not in standard form: ' + key;
    const f = poly(m[1]), g = poly(key);
    for (let x = -4; x <= 4; x++) if (f(x) !== g(x)) return `product differs at x = ${x}`;
    return null;
  },
  factor(line, key) {
    const m = /^Factor into two binomials \(either order; write a repeated factor twice\): (.+) = _____$/.exec(line);
    if (!m) return 'unreadable line';
    if (!/^x² ([+−] \d*x )?[+−] \d+$/.test(m[1])) return 'not x² + bx + c: ' + m[1];
    const km = /^\(x ([+−]) (\d+)\)\(x ([+−]) (\d+)\)$/.exec(key);
    if (!km) return 'key not two binomials: ' + key;
    const p = (km[1] === '+' ? 1 : -1) * +km[2], q = (km[3] === '+' ? 1 : -1) * +km[4];
    if (p === 0 || q === 0 || Math.abs(p) > 9 || Math.abs(q) > 9) return 'root out of range';
    if (p > q) return 'factors are not in order (smaller number first)';
    const f = poly(m[1]), g = poly(key);
    for (let x = -4; x <= 4; x++) if (f(x) !== g(x)) return `factors do not multiply back at x = ${x}`;
    return null;
  },
  exprules(line, key) {
    const m = /^Simplify \(positive exponents only\): (.+) = _____$/.exec(line);
    if (!m) return 'unreadable line';
    const e = m[1], P = /x([⁰¹²³⁴⁵⁶⁷⁸⁹⁻]*)/;
    const ex = s => { const t = P.exec(s); return t[1] === '' ? 1 : supInt(t[1]); };
    let n;
    let t;
    if ((t = /^\(x([⁰¹²³⁴⁵⁶⁷⁸⁹]*)\)([⁰¹²³⁴⁵⁶⁷⁸⁹]+)$/.exec(e))) n = (t[1] === '' ? 1 : supInt(t[1])) * supInt(t[2]);
    else if ((t = /^(x[⁰¹²³⁴⁵⁶⁷⁸⁹⁻]*) · (x[⁰¹²³⁴⁵⁶⁷⁸⁹⁻]*)$/.exec(e))) n = ex(t[1]) + ex(t[2]);
    else if ((t = /^(x[⁰¹²³⁴⁵⁶⁷⁸⁹⁻]*) ÷ (x[⁰¹²³⁴⁵⁶⁷⁸⁹⁻]*)$/.exec(e))) n = ex(t[1]) - ex(t[2]);
    else if (/^x[⁰¹²³⁴⁵⁶⁷⁸⁹⁻]+$/.test(e)) n = ex(e);
    else return 'unreadable expression ' + e;
    if (/x¹(?![⁰¹²³⁴⁵⁶⁷⁸⁹])/.test(e + key)) return 'x¹ printed';
    const sup = k => String(k).split('').map(d => '⁰¹²³⁴⁵⁶⁷⁸⁹'[+d]).join('');
    const pw = k => (k === 1 ? 'x' : 'x' + sup(k));
    const want = n === 0 ? '1' : n > 0 ? pw(n) : '1/' + pw(-n);
    if (/⁻/.test(key)) return 'a negative exponent in the key';
    return key === want ? null : `exponent ${n}: want ${want}, key says ${key}`;
  },
  slope2pt(line, key) {
    const m = /^Slope of the line through \((−?\d+), (−?\d+)\) and \((−?\d+), (−?\d+)\), as an integer or a fraction in lowest terms \(no mixed numbers\): m = _____$/.exec(line);
    if (!m) return 'unreadable line';
    const [x1, y1, x2, y2] = m.slice(1).map(num);
    if ([x1, y1, x2, y2].some(v => Math.abs(v) > 9)) return 'a point outside −9..9';
    if (x1 === x2) return 'x₁ = x₂ (undefined slope)';
    const want = y2 === y1 ? '0' : slopeKey(y2 - y1, x2 - x1);
    return key === 'm = ' + want ? null : `slope is ${want}, key says ${key}`;
  }
};

/** Everything a printed line and key must satisfy for one template. */
export function checkLine(key, line, keyLine) {
  const bad = forbidden(line) || forbidden(keyLine);
  if (bad) return bad;
  try { return CHECKS[key](line, keyLine); } catch (e) { return 'oracle error: ' + e.message; }
}

const PREFIX = {
  liketerms: 'Simplify (x term first): ', multistep: 'Solve: ', ineq: 'Solve: ', binomials: 'Multiply (standard form): ',
  factor: 'Factor into two binomials (either order; write a repeated factor twice): ', exprules: 'Simplify (positive exponents only): '
};
/** The full prompt rebuilt from what the page prints under the sheet's directions (`short`). */
export function fullFromShort(key, shown) {
  if (key === 'slope2pt') {
    const m = /^(\(.+\)) and (\(.+\)): {2}m = _____$/.exec(shown);
    return m ? `Slope of the line through ${m[1]} and ${m[2]}, as an integer or a fraction in lowest terms (no mixed numbers): m = _____` : shown;
  }
  return (PREFIX[key] || '') + shown;
}
/** checkLine for a problem as the sheet shows it. */
export const checkShown = (key, shown, keyLine) => checkLine(key, fullFromShort(key, shown), keyLine);
