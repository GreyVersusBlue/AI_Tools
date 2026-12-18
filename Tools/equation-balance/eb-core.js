/* eb-core.js — the pure rules of 137 Equation Balance (improvement list M18, AI-231).
 *
 * No DOM, no storage, no parser library. Global `EqBalance` (window in a page,
 * globalThis in Node).
 *
 * An equation is { l: { a, b }, r: { a, b } }: "a x + b" on each side. Every
 * coefficient is an exact rational { n, d }, reduced by the gcd, d > 0, never a
 * float, so 3x = 4 solves to 4/3 and never to 1.33.
 *
 * All arithmetic and reducing is done in BigInt, so no cross product is ever
 * rounded. n and d are ordinary numbers while they are safe integers (every
 * coefficient of an equation is: past 1e9 it is refused) and stay BigInts past
 * 2^53, which only a derived value (a solution, a side's value) can reach.
 *
 *   rat(n, d), add sub mul div neg eq isZero isInt   exact rationals
 *   fmt(r)                    "4/3", "−3", "0" (a real minus sign)
 *   parse(text)               { eq, error }: one of eq (the equation) or error (a sentence
 *                             saying why it could not be read). Reads "2x + 3 = 11",
 *                             "5x − 4 = 3x + 8", "x ÷ 4 + 1 = 5", "x/4 + 1 = 5", "-2x+5=11",
 *                             "1.5x = 6", "(1/2)x = 3", ASCII or Unicode minus, any spaces,
 *                             an implicit 1, like terms on one side combined. One x only.
 *   apply(eq, op, n, side)    { eq, error }: op 'add' | 'sub' | 'mul' | 'div' | 'addx' | 'subx'
 *                             with the amount n (a rational, a number or a string), to
 *                             side 'both' (the default), 'l' or 'r'. mul and div act on every
 *                             term. Refused: dividing or multiplying by 0, a number too large.
 *   opText(op, n, side)       "Subtract 3 from both sides", "Divide both sides by −2",
 *                             "Add 3x to both sides", "Subtract 3 from the left side only",
 *                             "Multiply only the right side by 4". The amount is said as typed:
 *                             Subtract with −3 reads "Subtract −3 from both sides", the button pressed
 *   describe(eq)              "2x + 3 = 11", "−x = 5", "x ÷ 4 = 4", "x = 4/3"
 *   solved(eq)                true when the equation reads x = c (or c = x)
 *   valueOf(eq)               c when solved, else null
 *   solution(eq)              the exact value, or 'all numbers' (0 = 0), or 'no solution' (0 = k)
 *   hasXBothSides(eq)         x on the left and on the right
 *   evalSide(side, v)         a v + b, exact
 *   imbalance(eq, v)          left minus right at x = v: zero while the scale balances
 *   tilt(eq, v)               the beam's angle in degrees, clamp(left − right, ±12); 0 when level
 *   check(eq, v)              { equal, left, right, text: "2(4) + 3 = 11 ✓" }
 *   makeRng(seed), normalizeSeed(v)
 *   makeEquation(kind, rng)   { kind, eq, x }: 'one-step' (x + a = c, x − a = c or ax = c;
 *                             x 1-12, a 2-9), 'two-step' (ax ± b = c; x −9..9 not 0, a 2-6,
 *                             b 1-12), 'both-sides' (ax + b = cx + d; a > c, both 1-8, b and
 *                             d −12..12, x −9..9 not 0). Always a whole-number solution, x.
 *                             (Not 0 since AI-259: at x = 0 an x weighs nothing, so adding
 *                             3x to one side would leave the beam level.)
 *   oneSided(eq, op, n, side, v)  { eq, error, heavier, why }: apply() to side 'l' or 'r' only,
 *                             and which pan is now heavier at x = v ('left', 'right'), or null
 *                             with why the beam stays level: 'identity' (adding 0, multiplying
 *                             by 1), 'x-zero' (an x term when v is 0), 'side-zero' (multiplying
 *                             or dividing a side that weighs 0 at v). Those are the only three.
 *   normalizeSettings(s)      { kind } with the kind one of KINDS
 *
 * Inequalities and the distributive kind (wishlist WM13, AI-393). Both are optional fields, absent on
 * every equation of the first three kinds, so those read, generate and solve exactly as before:
 *   rel on the equation       '<', '≤', '>' or '≥' (absent means '='). parse reads <, >, <=, >=, ≤
 *                             and ≥, one sign only (no compound inequalities). apply() of mul or div by
 *                             a negative to both sides flips it and returns flipped: true; nothing else
 *                             flips it. describe() reads "x < 4"; solution() gives the text "x < 4",
 *                             'all numbers' or 'no solution'; solutionSet() gives { rel, at } (x rel at)
 *                             and testValue(set) the whole number nearest the boundary strictly inside the
                             set (never the boundary, where the two sides weigh the same and the beam would
                             be level).
 *                             check(eq, v) says whether v makes it true: { holds, text: "2(3) + 3 < 11:
 *                             9 < 11 ✓" }.
 *   group on a side           { k, a, b }: the side is k(ax + b) plus its own a x + b. parse reads one
 *                             k(ax ± b) per side, k a number, a fraction in brackets ("(1/2)(4x − 6)"),
 *                             a sign or nothing; inside, an x term and a number. apply(eq, 'distribute',
 *                             null, side) multiplies it out; any other operation on a side with a group
 *                             is refused with "Distribute first". distributeText(eq, side) is the step's
 *                             words: "Distribute: 2(x + 3) becomes 2x + 6".
 *   makeEquation('inequality') ax + b rel c or ax rel c, a ±2-6 (negative about half the time, so the
 *                             last step divides by a negative and flips the sign), b ±1-12 or none, the
 *                             boundary x −9..9 not 0; returns { kind, eq, x, rel } with x rel the answer.
 *   makeEquation('distribute') k(ax + b) = c or k(ax + b) + d = c, k 2-6 (a quarter negative), a 1-3,
 *                             b ±1-9, d ±1-9, x −9..9 not 0.
 *
 * The page keeps the steps in memory only; nothing here stores anything.
 */
(function (root) {
  'use strict';

  var MINUS = '−';
  var DIVIDE = '÷';
  var KINDS = ['one-step', 'two-step', 'both-sides', 'inequality', 'distribute'];   // new kinds appended (AI-393)
  var KIND_LABEL = { 'one-step': 'One-step', 'two-step': 'Two-step', 'both-sides': 'x on both sides', 'inequality': 'Inequality', 'distribute': 'Distributive' };
  var OPS = ['add', 'sub', 'mul', 'div', 'addx', 'subx', 'distribute'];
  var RELS = ['<', '≤', '>', '≥'];
  var FLIP = { '<': '>', '>': '<', '≤': '≥', '≥': '≤', '=': '=' };
  var MAX_TILT = 12;
  var LIMIT = 1e9;                    // a coefficient or amount with a top or bottom past this is refused
  var SEED = { min: 1, max: 999999 };

  /* ---------- rationals ---------- */
  var B0 = BigInt(0), B1 = BigInt(1), SAFE = BigInt(Number.MAX_SAFE_INTEGER);
  function gcd(a, b) { if (a < B0) a = -a; if (b < B0) b = -b; while (b) { var t = a % b; a = b; b = t; } return a; }
  /* A whole BigInt as a number when a number holds it exactly. */
  function plain(v) { return v <= SAFE && v >= -SAFE ? Number(v) : v; }
  /* n / d reduced, the sign on top; n and d are BigInts */
  function reduced(n, d) {
    if (d === B0) throw new Error('zero denominator');
    if (d < B0) { n = -n; d = -d; }
    var g = gcd(n, d) || B1;
    return { n: plain(n / g), d: plain(d / g) };
  }
  function rat(n, d) { return reduced(BigInt(n), BigInt(d === undefined ? 1 : d)); }
  function add(a, b) { return reduced(BigInt(a.n) * BigInt(b.d) + BigInt(b.n) * BigInt(a.d), BigInt(a.d) * BigInt(b.d)); }
  function sub(a, b) { return reduced(BigInt(a.n) * BigInt(b.d) - BigInt(b.n) * BigInt(a.d), BigInt(a.d) * BigInt(b.d)); }
  function mul(a, b) { return reduced(BigInt(a.n) * BigInt(b.n), BigInt(a.d) * BigInt(b.d)); }
  function div(a, b) { return reduced(BigInt(a.n) * BigInt(b.d), BigInt(a.d) * BigInt(b.n)); }
  function neg(a) { return rat(-a.n, a.d); }
  function eq(a, b) { return a.n === b.n && a.d === b.d; }
  function isZero(a) { return a.n === 0; }
  function isInt(a) { return a.d === 1; }
  var ZERO = rat(0), ONE = rat(1);
  function big(r) { return r.n > LIMIT || r.n < -LIMIT || r.d > LIMIT; }

  function abs(v) { return v < 0 ? -v : v; }
  function fmt(r) {
    var s = abs(r.n) + (r.d === 1 ? '' : '/' + r.d);
    return (r.n < 0 ? MINUS : '') + s;
  }

  /* A number typed by the teacher: "3", "−2", "1.5", "4/3", "-3/4". Exact; null when not a number. */
  function toRat(v) {
    if (v && typeof v === 'object' && v.n !== undefined && v.d !== undefined) {
      var whole = function (k) { return typeof k === 'bigint' || Number.isSafeInteger(k); };
      if (!whole(v.n) || !whole(v.d) || !v.d) return null;
      return rat(v.n, v.d);
    }
    var s = String(v === undefined || v === null ? '' : v).replace(/[−–—]/g, '-').replace(/\s+/g, '');
    var m = /^([+-]?)(\d+)(?:\.(\d+))?(?:\/(\d+))?$/.exec(s);
    if (!m) return null;
    if (m[3] !== undefined && m[4] !== undefined) return null;      // "1.5/2" is not a form a class writes
    if ((m[2] + (m[3] || '')).length > 9 || (m[4] || '').length > 9) return null;
    var r;
    if (m[3] !== undefined) r = rat(Number(m[2] + m[3]), Math.pow(10, m[3].length));
    else r = rat(Number(m[2]), 1);
    if (m[4] !== undefined) { if (Number(m[4]) === 0) return null; r = div(r, rat(Number(m[4]))); }
    return m[1] === '-' ? neg(r) : r;
  }

  /* ---------- the equation ---------- */
  function side(a, b) { return { a: a, b: b }; }
  function make(la, lb, ra, rb) { return { l: side(la, lb), r: side(ra, rb) }; }
  function copy(e) {
    var o = make(e.l.a, e.l.b, e.r.a, e.r.b);
    if (e.l.group) o.l.group = e.l.group;
    if (e.r.group) o.r.group = e.r.group;
    if (isIneq(e)) o.rel = e.rel;
    return o;
  }
  function relOf(e) { return e && RELS.indexOf(e.rel) >= 0 ? e.rel : '='; }
  function isIneq(e) { return relOf(e) !== '='; }
  /* A side with its group multiplied out: { a, b }. */
  function flat(sd) {
    if (!sd.group) return side(sd.a, sd.b);
    var g = sd.group;
    return side(add(sd.a, mul(g.k, g.a)), add(sd.b, mul(g.k, g.b)));
  }
  function hasX(sd) { return !isZero(sd.a) || !!sd.group; }

  /* ---------- parse ---------- */
  function fail(why) { return { eq: null, error: why }; }

  function tokenize(s) {
    var out = [], i = 0;
    while (i < s.length) {
      var c = s[i];
      if (/\s/.test(c)) { i++; continue; }
      var m = /^\d+(?:\.\d+)?/.exec(s.slice(i));
      if (m) { out.push({ t: 'num', v: m[0] }); i += m[0].length; continue; }
      if (c === 'x' || c === 'X') { out.push({ t: 'x' }); i++; continue; }
      if (c === '+') { out.push({ t: '+' }); i++; continue; }
      if (c === '-' || c === '−' || c === '–' || c === '—') { out.push({ t: '-' }); i++; continue; }
      if (c === '/' || c === DIVIDE) { out.push({ t: '/' }); i++; continue; }
      if (c === '*' || c === '×' || c === '·' || c === '⋅') { out.push({ t: '*' }); i++; continue; }
      if (c === '(' || c === ')') { out.push({ t: c }); i++; continue; }
      if (c === '=') { out.push({ t: '=' }); i++; continue; }
      if (c === '<' || c === '>') {
        if (s[i + 1] === '=') { out.push({ t: 'rel', v: c === '<' ? '≤' : '≥' }); i += 2; continue; }
        out.push({ t: 'rel', v: c }); i++; continue;
      }
      if (c === '≤' || c === '≥') { out.push({ t: 'rel', v: c }); i++; continue; }
      if (/[a-wyzA-WYZ]/.test(c)) return { error: 'Use x for the unknown (this reads "' + c + '").' };
      return { error: 'This has a character it cannot read: "' + c + '".' };
    }
    return { tokens: out };
  }

  /* One side: [sign] term ((+|−) term)*, where a term is
       number                 3, 1.5
       number / number        3/4 (a fraction)
       (number / number)      (3/4), and it may be followed by x
       [coef] [*] x [/ number]   x, 2x, 2*x, (1/2)x, x/4, x ÷ 4, 3x ÷ 4
       [coef] (ax ± b)        2(x + 3), (1/2)(4x − 6), −(x − 2): one group per side (AI-393)
     Returns { a, b, group } or { error }. inner: the inside of a group, where no group may open. */
  var GROUP_FORM = 'Inside brackets write an x term and a number, such as 2(x + 3); write 2(x) as 2x.';
  var NESTED = 'Brackets inside brackets cannot be read: write one pair, as in 2(x + 3).';
  function parseSide(toks, label, inner) {
    if (!toks.length) return { error: inner ? 'The brackets are empty.' : 'The ' + label + ' side of the = is empty.' };
    var i = 0, a = ZERO, b = ZERO, group = null;
    function numAt(k) { return toks[k] && toks[k].t === 'num' ? toRat(toks[k].v) : null; }
    function fracAt(k) {
      var p = numAt(k + 1), q = numAt(k + 3);
      return p && toks[k + 2] && toks[k + 2].t === '/' && q && toks[k + 4] && toks[k + 4].t === ')' ? [p, q] : null;
    }
    while (i < toks.length) {
      var sign = 1;
      if (toks[i].t === '+' || toks[i].t === '-') {
        sign = toks[i].t === '-' ? -1 : 1;
        i++;
        if (i < toks.length && (toks[i].t === '+' || toks[i].t === '-')) return { error: 'Two signs in a row: write "+ −3" as "− 3".' };
      } else if (i > 0) {
        return { error: 'A term on the ' + label + ' side needs a + or − in front of it.' };
      }
      if (i >= toks.length) return { error: 'The ' + label + ' side ends with a sign and no number.' };
      var coef = null, hasXt = false, slashed = false;
      if (toks[i].t === '(') {
        var pq = fracAt(i);
        if (pq) {
          if (isZero(pq[1])) return { error: 'A fraction cannot have 0 on the bottom.' };
          coef = div(pq[0], pq[1]); i += 5;
        } else if (inner) {
          return { error: NESTED };
        }
        // otherwise a group with no number in front of it, read below
      } else if (toks[i].t === 'num') {
        coef = numAt(i); i++;
        if (coef === null) return { error: 'A number is too long to read.' };
        if (toks[i] && toks[i].t === '/' && toks[i + 1] && toks[i + 1].t === 'num' && !(toks[i + 2] && (toks[i + 2].t === 'x' || toks[i + 2].t === '*'))) {
          var dd = numAt(i + 1);
          if (dd === null || isZero(dd)) return { error: 'You cannot divide by 0.' };
          coef = div(coef, dd); i += 2; slashed = true;
        }
      }
      if (toks[i] && toks[i].t === '*') {
        if (coef === null) return { error: 'A × needs a number in front of it.' };
        i++;
        if (!(toks[i] && (toks[i].t === 'x' || toks[i].t === '('))) return { error: 'A × here must be followed by x.' };
      }
      if (toks[i] && toks[i].t === '(') {
        // a group: k(ax ± b), one per side
        if (inner) return { error: NESTED };
        if (slashed) return { error: 'Write (3/4)(x + 2), so it reads only one way.' };
        if (group) return { error: 'One pair of brackets per side: write the rest of the ' + label + ' side without them.' };
        var depth = 0, j = i + 1;
        for (; j < toks.length; j++) {
          if (toks[j].t === '(') depth++;
          else if (toks[j].t === ')') { if (depth === 0) break; depth--; }
        }
        if (j >= toks.length) return { error: 'A bracket opens and never closes.' };
        var inside = parseSide(toks.slice(i + 1, j), label, true);
        if (inside.error) return inside;
        if (isZero(inside.a) || isZero(inside.b)) return { error: GROUP_FORM };
        var k = coef === null ? ONE : coef;
        if (isZero(k)) return { error: 'A 0 in front of brackets turns them into 0: leave them out.' };
        group = { k: sign < 0 ? neg(k) : k, a: inside.a, b: inside.b };
        if ([group.k, group.a, group.b, mul(group.k, group.a), mul(group.k, group.b)].some(big)) return { error: 'A number is too large.' };
        i = j + 1;
        if (toks[i] && toks[i].t === '/') return { error: 'Put the fraction in front of the brackets, as in (1/2)(4x − 6).' };
        if (toks[i] && (toks[i].t === 'x' || toks[i].t === 'num' || toks[i].t === '(')) return { error: 'Two terms run together on the ' + label + ' side: put a + or − between them.' };
        if (toks[i] && toks[i].t === ')') return { error: 'A bracket closes with nothing open.' };
        if (toks[i] && toks[i].t === '*') return { error: 'Only a number times x can be read.' };
        continue;
      }
      if (toks[i] && toks[i].t === 'x') { hasXt = true; i++; }
      if (coef === null && !hasXt) return { error: 'The ' + label + ' side has a sign with nothing after it.' };
      if (coef === null) coef = ONE;
      if (toks[i] && toks[i].t === '/') {
        var dv = numAt(i + 1);
        if (dv === null) return { error: 'A ÷ must be followed by a number.' };
        if (isZero(dv)) return { error: 'You cannot divide by 0.' };
        coef = div(coef, dv); i += 2;
        if (!hasXt && toks[i] && toks[i].t === 'x') return { error: 'Write (3/4)x or 3x ÷ 4, so it reads only one way.' };
      }
      if (toks[i] && toks[i].t === '(') return { error: 'Put the number in front of the brackets, as in 2(x + 3): write 2(x) as 2x.' };
      if (toks[i] && (toks[i].t === 'x' || toks[i].t === 'num')) return { error: 'Two terms run together on the ' + label + ' side: put a + or − between them.' };
      if (toks[i] && toks[i].t === ')') return { error: 'A bracket closes with nothing open.' };
      if (toks[i] && toks[i].t === '*') return { error: 'Only a number times x can be read.' };
      var term = sign < 0 ? neg(coef) : coef;
      if (hasXt) a = add(a, term); else b = add(b, term);
      if (big(a) || big(b)) return { error: 'A number is too large.' };
    }
    return { a: a, b: b, group: group };
  }

  function parse(text) {
    var s = String(text === undefined || text === null ? '' : text).trim();
    if (!s) return fail('Type an equation, such as 2x + 3 = 11.');
    if (s.length > 80) return fail('That is too long for one equation.');
    var tk = tokenize(s);
    if (tk.error) return fail(tk.error);
    var toks = tk.tokens;
    var signs = toks.filter(function (t) { return t.t === '=' || t.t === 'rel'; });
    var rels = signs.filter(function (t) { return t.t === 'rel'; }).length;
    if (signs.length === 0) return fail('An equation needs an = sign.');
    if (signs.length > 1 && rels) return fail('Use one sign only: a compound inequality such as 2 < x < 5 is not handled here.');
    if (signs.length > 1) return fail('An equation has one = sign.');
    var at = toks.findIndex(function (t) { return t.t === '=' || t.t === 'rel'; });
    var L = parseSide(toks.slice(0, at), 'left');
    if (L.error) return fail(L.error);
    var R = parseSide(toks.slice(at + 1), 'right');
    if (R.error) return fail(R.error);
    if (isZero(L.a) && isZero(R.a) && !L.group && !R.group) return fail('There is no x to solve for.');
    var out = make(L.a, L.b, R.a, R.b);
    if (L.group) out.l.group = L.group;
    if (R.group) out.r.group = R.group;
    if (toks[at].t === 'rel') out.rel = toks[at].v;
    return { eq: out, error: null };
  }

  /* ---------- operations ---------- */
  function sideApply(sd, op, n) {
    switch (op) {
      case 'add': return side(sd.a, add(sd.b, n));
      case 'sub': return side(sd.a, sub(sd.b, n));
      case 'mul': return side(mul(sd.a, n), mul(sd.b, n));
      case 'div': return side(div(sd.a, n), div(sd.b, n));
      case 'addx': return side(add(sd.a, n), sd.b);
      case 'subx': return side(sub(sd.a, n), sd.b);
    }
    return null;
  }
  /* Multiply out the group on the chosen side(s): the scale does not move, the words change. */
  function distribute(e, where) {
    var sides = (where === 'both' ? ['l', 'r'] : [where]).filter(function (k) { return e[k].group; });
    if (!sides.length) return fail('There are no brackets to distribute.');
    var out = copy(e);
    sides.forEach(function (k) { out[k] = flat(e[k]); });
    if ([out.l.a, out.l.b, out.r.a, out.r.b].some(big)) return fail('That makes a number too large to show.');
    return { eq: out, error: null, flipped: false };
  }
  function distributeText(e, where) {
    var sides = (where === 'l' || where === 'r' ? [where] : ['l', 'r']).filter(function (k) { return e[k].group; });
    return 'Distribute: ' + sides.map(function (k) {
      var g = e[k].group;
      var own = !isZero(e[k].a) || !isZero(e[k].b);   // the side's own terms are combined with it in the same step
      return groupText(g) + ' becomes ' + sideText(side(mul(g.k, g.a), mul(g.k, g.b))) + (own ? ', and like terms are combined' : '');
    }).join(' and ');
  }
  function apply(e, op, n, where) {
    where = where || 'both';
    if (OPS.indexOf(op) < 0) return fail('That is not an operation.');
    if (where !== 'both' && where !== 'l' && where !== 'r') return fail('Pick a side.');
    if (op === 'distribute') return distribute(e, where);
    if ((where !== 'r' && e.l.group) || (where !== 'l' && e.r.group)) return fail('Distribute first: multiply out the brackets, then do this step.');
    var v = toRat(n);
    if (v === null) return fail('Type a number for the amount, such as 3, −2, 1.5 or 3/4.');
    if (big(v)) return fail('That number is too large.');
    if (op === 'div' && isZero(v)) return fail('You cannot divide by 0.');
    if (op === 'mul' && isZero(v)) return fail('Multiplying by 0 turns both sides into 0 and loses the x, so it is not allowed.');
    var out = copy(e);
    if (where !== 'r') out.l = sideApply(e.l, op, v);
    if (where !== 'l') out.r = sideApply(e.r, op, v);
    if ([out.l.a, out.l.b, out.r.a, out.r.b].some(big)) return fail('That makes a number too large to show.');
    // both sides multiplied or divided by a negative: the inequality turns round (AI-393)
    var flipped = isIneq(e) && where === 'both' && (op === 'mul' || op === 'div') && v.n < 0;
    if (flipped) out.rel = FLIP[e.rel];
    return { eq: out, error: null, flipped: flipped };
  }

  function opText(op, n, where) {
    var v = toRat(n);
    var amt = v ? fmt(v) : String(n);
    var xs = v ? (eq(v, ONE) ? 'x' : eq(v, neg(ONE)) ? MINUS + 'x' : (v.d === 1 ? amt + 'x' : '(' + amt + ')x')) : amt + 'x';
    where = where || 'both';
    var both = where === 'both';
    var one = where === 'l' ? 'the left side only' : 'the right side only';
    var side1 = where === 'l' ? 'the left side' : 'the right side';
    switch (op) {
      case 'add': return both ? 'Add ' + amt + ' to both sides' : 'Add ' + amt + ' to ' + one;
      case 'sub': return both ? 'Subtract ' + amt + ' from both sides' : 'Subtract ' + amt + ' from ' + one;
      case 'mul': return both ? 'Multiply both sides by ' + amt : 'Multiply only ' + side1 + ' by ' + amt;
      case 'div': return both ? 'Divide both sides by ' + amt : 'Divide only ' + side1 + ' by ' + amt;
      case 'addx': return both ? 'Add ' + xs + ' to both sides' : 'Add ' + xs + ' to ' + one;
      case 'subx': return both ? 'Subtract ' + xs + ' from both sides' : 'Subtract ' + xs + ' from ' + one;
      case 'distribute': return both ? 'Distribute' : 'Distribute on ' + side1;
    }
    return '';
  }

  /* ---------- reading it ---------- */
  /* "3x", "x", "−x", "x ÷ 4", "3x ÷ 4", "−x ÷ 4" */
  function xTerm(a) {
    var top = abs(a.n) === 1 ? 'x' : abs(a.n) + 'x';
    return (a.n < 0 ? MINUS : '') + top + (a.d === 1 ? '' : ' ' + DIVIDE + ' ' + a.d);
  }
  function sideText(sd) {
    if (sd.group) return groupSideText(sd, groupText(sd.group), xTerm);
    if (isZero(sd.a)) return fmt(sd.b);
    var s = xTerm(sd.a);
    if (!isZero(sd.b)) s += (sd.b.n < 0 ? ' ' + MINUS + ' ' : ' + ') + fmt(sd.b.n < 0 ? neg(sd.b) : sd.b);
    return s;
  }
  /* The number in front of a group: "2", "−3", "(1/2)", "−(3/4)", nothing for 1, "−" for −1. */
  function kLead(k) {
    if (eq(k, ONE)) return '';
    if (eq(k, neg(ONE))) return MINUS;
    if (k.d === 1) return fmt(k);
    return (k.n < 0 ? MINUS : '') + '(' + fmt(k.n < 0 ? neg(k) : k) + ')';
  }
  function groupText(g) { return kLead(g.k) + '(' + sideText(side(g.a, g.b)) + ')'; }
  /* A side with a group: the group first, then the side's own x term and number. */
  function groupSideText(sd, head, xPart) {
    var s = head;
    if (!isZero(sd.a)) s += (sd.a.n < 0 ? ' ' + MINUS + ' ' : ' + ') + xPart(sd.a.n < 0 ? neg(sd.a) : sd.a);
    if (!isZero(sd.b)) s += (sd.b.n < 0 ? ' ' + MINUS + ' ' : ' + ') + fmt(sd.b.n < 0 ? neg(sd.b) : sd.b);
    return s;
  }
  function describe(e) { return sideText(e.l) + ' ' + relOf(e) + ' ' + sideText(e.r); }

  function isX(sd) { return eq(sd.a, ONE) && isZero(sd.b) && !sd.group; }
  function isConst(sd) { return isZero(sd.a) && !sd.group; }
  function solved(e) { return (isX(e.l) && isConst(e.r)) || (isConst(e.l) && isX(e.r)); }
  function valueOf(e) { return !solved(e) ? null : isX(e.l) ? e.r.b : e.l.b; }
  function hasXBothSides(e) { return hasX(e.l) && hasX(e.r); }

  function solution(e) {
    if (isIneq(e)) {
      var set = solutionSet(e);
      return typeof set === 'string' ? set : 'x ' + set.rel + ' ' + fmt(set.at);
    }
    var fl = flat(e.l), fr = flat(e.r);
    var a = sub(fl.a, fr.a), c = sub(fr.b, fl.b);
    if (isZero(a)) return isZero(c) ? 'all numbers' : 'no solution';
    return div(c, a);
  }
  /* Is "p rel q" true? */
  function holds(p, rel, q) {
    var d = sub(p, q);
    if (rel === '<') return d.n < 0;
    if (rel === '≤') return d.n <= 0;
    if (rel === '>') return d.n > 0;
    if (rel === '≥') return d.n >= 0;
    return isZero(d);
  }
  /* Every x that makes it true: { rel, at } meaning "x rel at", or 'all numbers', or 'no solution'. */
  function solutionSet(e) {
    var fl = flat(e.l), fr = flat(e.r), rel = relOf(e);
    var A = sub(fl.a, fr.a), C = sub(fr.b, fl.b);   // A x rel C
    if (isZero(A)) return holds(ZERO, rel, C) ? 'all numbers' : 'no solution';
    return { rel: A.n < 0 ? FLIP[rel] : rel, at: div(C, A) };
  }
  /* The whole number nearest the boundary strictly inside the set (x < 4 and x ≤ 4 give 3, x ≥ 4/3 gives 2):
     never the boundary itself, where the sides are equal and the beam would hang level. For '=' the value. */
  function testValue(set) {
    if (!set || typeof set !== 'object') return null;
    var n = BigInt(set.at.n), d = BigInt(set.at.d), q = n / d;
    var whole = q * d === n;
    if (!whole && n < B0) q -= B1;                 // the floor
    var fl = reduced(q, B1);
    if (set.rel === '<' || set.rel === '≤') return whole ? sub(fl, ONE) : fl;
    if (set.rel === '>' || set.rel === '≥') return add(fl, ONE);
    return set.at;
  }

  function evalSide(sd, v) {
    var s = add(mul(sd.a, v), sd.b);
    if (sd.group) s = add(s, mul(sd.group.k, add(mul(sd.group.a, v), sd.group.b)));
    return s;
  }
  function imbalance(e, v) { return sub(evalSide(e.l, v), evalSide(e.r, v)); }
  function tilt(e, v) {
    var d = imbalance(e, v);
    if (isZero(d)) return 0;
    var deg = Number(d.n) / Number(d.d);   // a float only for drawing: the beam's angle
    return Math.max(-MAX_TILT, Math.min(MAX_TILT, deg));
  }

  /* The substituted side, as a class writes it: "2(4) + 3", "4 + 3", "(−3) + 5", "16 ÷ 4 + 1", "3(4/3)" */
  function substText(sd, v) {
    if (sd.group) {
      var g = sd.group;
      return groupSideText(sd, kLead(g.k) + '(' + substText(side(g.a, g.b), v) + ')', function (t) { return substText(side(t, ZERO), v); });
    }
    if (isZero(sd.a)) return fmt(sd.b);
    var val = fmt(v), wrapped = '(' + val + ')';
    var bare = v.n >= 0 && v.d === 1 ? val : wrapped;
    var t;
    if (eq(sd.a, ONE)) t = bare;
    else if (eq(sd.a, neg(ONE))) t = MINUS + wrapped;
    else if (sd.a.d === 1) t = fmt(sd.a) + wrapped;
    else {
      var top = abs(sd.a.n) === 1 ? bare : abs(sd.a.n) + wrapped;
      t = (sd.a.n < 0 ? MINUS : '') + top + ' ' + DIVIDE + ' ' + sd.a.d;
    }
    if (!isZero(sd.b)) t += (sd.b.n < 0 ? ' ' + MINUS + ' ' : ' + ') + fmt(sd.b.n < 0 ? neg(sd.b) : sd.b);
    return t;
  }
  function check(e, value) {
    var v = toRat(value);
    if (v === null) return null;
    var L = evalSide(e.l, v), R = evalSide(e.r, v), same = eq(L, R);
    var rel = relOf(e);
    if (rel !== '=') {
      // an inequality: the comparison is the point, so its two values are always shown
      var good = holds(L, rel, R);
      var t = substText(e.l, v) + ' ' + rel + ' ' + substText(e.r, v) + ': ' + fmt(L) + ' ' + rel + ' ' + fmt(R) + (good ? ' ✓' : ' is false ✗');
      return { equal: same, holds: good, left: L, right: R, text: t };
    }
    var text = substText(e.l, v) + ' = ' + substText(e.r, v);
    var bothX = hasX(e.l) && hasX(e.r);
    var lx = hasX(e.l), rx = hasX(e.r);
    if (same) {
      if (bothX) text += ': ' + fmt(L) + ' = ' + fmt(R);
      text += ' ✓';
    } else {
      // show the work that fails: the substituted side's value against the other
      if (lx || rx) text += ': ' + fmt(L) + ' ≠ ' + fmt(R);
      text += ' ✗';
    }
    return { equal: same, holds: same, left: L, right: R, text: text };
  }

  /* ---------- generating ---------- */
  function makeRng(seed) {
    var a = (seed >>> 0) || 1;
    return function () {
      a = (a + 0x6D2B79F5) >>> 0;
      var t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function normalizeSeed(v) {
    var n = Math.floor(Number(String(v).replace(/[−]/g, '-')));
    if (!isFinite(n) || n < SEED.min) return SEED.min;
    return Math.min(SEED.max, n);
  }
  function int(rng, lo, hi) { return lo + Math.floor(rng() * (hi - lo + 1)); }
  function R(n) { return rat(n); }

  function makeEquation(kind, rng) {
    if (KINDS.indexOf(kind) < 0) kind = 'two-step';
    var x, a, b, c, d, e;
    if (kind === 'one-step') {
      x = int(rng, 1, 12); a = int(rng, 2, 9);
      var form = int(rng, 0, 2);
      if (form === 0) e = make(ONE, R(a), ZERO, R(x + a));          // x + a = c
      else if (form === 1) e = make(ONE, R(-a), ZERO, R(x - a));    // x − a = c
      else e = make(R(a), ZERO, ZERO, R(a * x));                    // ax = c
    } else if (kind === 'two-step') {
      do { x = int(rng, -9, 9); } while (x === 0);
      a = int(rng, 2, 6); b = int(rng, 1, 12);
      if (rng() < 0.5) b = -b;                                      // ax + b or ax − b
      e = make(R(a), R(b), ZERO, R(a * x + b));
    } else if (kind === 'inequality') {
      do { x = int(rng, -9, 9); } while (x === 0);
      var rel = RELS[int(rng, 0, 3)];                               // the answer's sign: x rel boundary
      a = int(rng, 2, 6);
      if (rng() < 0.5) a = -a;                                      // a negative divisor about half the time
      b = rng() < 0.6 ? int(rng, 1, 12) * (rng() < 0.5 ? -1 : 1) : 0;
      e = make(R(a), R(b), ZERO, R(a * x + b));
      e.rel = a < 0 ? FLIP[rel] : rel;                              // dividing by a < 0 turns it round
      return { kind: kind, eq: e, x: x, rel: rel };
    } else if (kind === 'distribute') {
      do { x = int(rng, -9, 9); } while (x === 0);
      var k = int(rng, 2, 6);
      if (rng() < 0.25) k = -k;
      a = int(rng, 1, 3); b = int(rng, 1, 9) * (rng() < 0.5 ? -1 : 1);
      d = rng() < 0.35 ? int(rng, 1, 9) * (rng() < 0.5 ? -1 : 1) : 0;
      e = make(ZERO, R(d), ZERO, R(k * (a * x + b) + d));
      e.l.group = { k: R(k), a: R(a), b: R(b) };
    } else {
      for (var tries = 0; ; tries++) {
        c = int(rng, 1, 7); a = int(rng, c + 1, 8);
        do { x = int(rng, -9, 9); } while (x === 0);
        b = int(rng, -12, 12);
        d = (a - c) * x + b;
        if ((d >= -12 && d <= 12) || tries > 200) break;
      }
      if (d < -12 || d > 12) { a = 2; c = 1; x = 3; b = -4; d = -1; }   // never reached in practice; the suite counts
      e = make(R(a), R(b), R(c), R(d));
    }
    return { kind: kind, eq: e, x: x };
  }

  /* An operation on one side only, for the teacher's demonstration. The difference it makes is
     (new side − old side) at v: n for add, n·v for an x term, V(k − 1) or V(1/k − 1) for
     multiplying or dividing a side worth V; so it is 0 only in the three cases named. */
  function oneSided(e, op, n, where, v) {
    if (where !== 'l' && where !== 'r') return fail('Pick the left or the right side.');
    if (op === 'distribute') return fail('Distributing is not done to one side: it rewrites a side without changing what it weighs.');
    var r = apply(e, op, n, where);
    if (!r.eq) return { eq: null, error: r.error, heavier: null, why: null };
    var d = imbalance(r.eq, v);
    var heavier = isZero(d) ? null : (d.n > 0 ? 'left' : 'right');
    var why = null;
    if (!heavier) {
      var amt = toRat(n);
      var xTerm = op === 'addx' || op === 'subx';
      var identity = (op === 'mul' || op === 'div') ? eq(amt, ONE) : isZero(amt);
      why = identity ? 'identity' : xTerm ? 'x-zero' : 'side-zero';
    }
    return { eq: r.eq, error: null, heavier: heavier, why: why };
  }

  function normalizeSettings(s) {
    s = s && typeof s === 'object' ? s : {};
    return { kind: KINDS.indexOf(s.kind) >= 0 ? s.kind : 'two-step' };
  }

  root.EqBalance = {
    MINUS: MINUS, DIVIDE: DIVIDE, KINDS: KINDS, KIND_LABEL: KIND_LABEL, OPS: OPS, MAX_TILT: MAX_TILT, SEED: SEED,
    RELS: RELS, FLIP: FLIP, relOf: relOf, isIneq: isIneq, flat: flat, holds: holds, solutionSet: solutionSet, testValue: testValue,
    distributeText: distributeText, groupText: groupText,
    rat: rat, toRat: toRat, add: add, sub: sub, mul: mul, div: div, neg: neg, eq: eq, isZero: isZero, isInt: isInt, fmt: fmt,
    make: make, parse: parse, apply: apply, opText: opText, oneSided: oneSided,
    describe: describe, sideText: sideText, xTerm: xTerm, solved: solved, valueOf: valueOf, hasXBothSides: hasXBothSides,
    solution: solution, evalSide: evalSide, imbalance: imbalance, tilt: tilt, check: check, substText: substText,
    makeRng: makeRng, normalizeSeed: normalizeSeed, makeEquation: makeEquation, normalizeSettings: normalizeSettings
  };
})(typeof window !== 'undefined' ? window : globalThis);
