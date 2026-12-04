/* pbg-core.js — PercentModel, the pure core of 100 Percent Bar & Grid (M24, AI-123, 2026-12-03).

   Integer arithmetic only. An amount is a whole number of hundredths (cents when
   it is money, hundredths when it is a plain number); a percent is a whole number
   of tenths of a percent (35% is 350, 12.5% is 125). Nothing here is a float until
   a string is written, so 15% of $24.00 is 2400 × 150 / 1000 = 360 cents exactly,
   with no 0.1 + 0.2 drift. Every rounding is half up, to the hundredth, done on
   integers (roundDiv), and every result says whether it was rounded (`exact`).

     PercentModel.parsePercent(text)   → { tenths } or { error }   (0 to 300%, one decimal place)
     PercentModel.parseAmount(text)    → { cents } or { error }    ("$1,200.50", "80", two places)
     PercentModel.part(whole, pct)     → { cents, exact }          pct% of whole
     PercentModel.change(old, now)     → { pct, exact, direction, diff }   pct in tenths, |diff| in cents
     PercentModel.discount(price, pct) → { off, sale, exact }
     PercentModel.withExtra(price, pct)→ { extra, total, exact }   tax or tip
     PercentModel.gridCells(pct)       → { full, partial, grids: [{ full, partial }] } or null past 300%
     PercentModel.barSegments(pct, scale) → 10% sections from 0 to scale (ten up to 100%), each with its fill 0..1
     PercentModel.formatAmount(cents, money), formatPercent(tenths), decimalOf(tenths)
     PercentModel.equation.{of, change, discount, extra}(...) → { line, about, spoken }

   No storage, no DOM, no Math.random. */
(function (root) {
  'use strict';

  var MINUS = '−';
  var MAX_TENTHS = 3000;            // 300%
  var MAX_CENTS = 99999999999;      // $999,999,999.99: times 3000 is still far under 2^53

  /* n / d rounded half up, for n >= 0 and d > 0, on integers. */
  function roundDiv(n, d) {
    return Math.floor((2 * n + d) / (2 * d));
  }

  /* ---------- reading what the teacher typed ---------- */
  function parsePercent(text) {
    var s = String(text == null ? '' : text).trim().replace(/%$/, '').trim();
    if (s === '') return { error: 'Type a percent.' };
    var m = /^(\d{1,3})(?:\.(\d*))?$/.exec(s) || /^()\.(\d+)$/.exec(s);
    if (!m) return { error: '"' + text + '" is not a percent: type a number such as 35 or 12.5.' };
    var frac = m[2] || '';
    if (frac.length > 1 && /[1-9]/.test(frac.slice(1))) return { error: 'A percent here has at most one decimal place (12.5, not 12.25).' };
    var tenths = Number(m[1] || '0') * 10 + Number(frac.charAt(0) || '0');
    if (tenths > MAX_TENTHS) return { error: 'A percent here is from 0 to 300.' };
    return { tenths: tenths };
  }

  function parseAmount(text) {
    var s = String(text == null ? '' : text).trim().replace(/^\$\s*/, '').replace(/,/g, '').trim();
    if (s === '') return { error: 'Type an amount.' };
    if (/^[-−]/.test(s)) return { error: 'An amount here is zero or more.' };
    var m = /^(\d*)(?:\.(\d*))?$/.exec(s);
    if (!m || (m[1] === '' && !m[2])) return { error: '"' + text + '" is not a number: type an amount such as 80 or 24.50.' };
    var frac = m[2] || '';
    if (frac.length > 2 && /[1-9]/.test(frac.slice(2))) return { error: 'An amount here has at most two decimal places (cents).' };
    var cents = Number(m[1] || '0') * 100 + Number((frac + '00').slice(0, 2));
    if (cents > MAX_CENTS) return { error: 'That amount is too large for this page.' };
    return { cents: cents };
  }

  /* ---------- the four calculations ---------- */
  function part(whole, pct) {
    var n = whole * pct;
    return { cents: roundDiv(n, 1000), exact: n % 1000 === 0 };
  }

  function change(old, now) {
    if (!(old > 0)) return null;
    var diff = now - old, abs = Math.abs(diff), n = abs * 1000;
    return {
      pct: roundDiv(n, old),
      exact: n % old === 0,
      direction: diff > 0 ? 'increase' : diff < 0 ? 'decrease' : 'none',
      diff: abs,
    };
  }

  function discount(price, pct) {
    var p = part(price, pct);
    return { off: p.cents, sale: price - p.cents, exact: p.exact };
  }

  function withExtra(price, pct) {
    var p = part(price, pct);
    return { extra: p.cents, total: price + p.cents, exact: p.exact };
  }

  /* ---------- the pictures ---------- */
  /* Cells shaded whole, and the fraction of the next one; over 100% a second and a third
     grid. `grids` is per grid of 100 cells, in order. */
  function gridCells(pct) {
    if (!(pct >= 0) || pct > MAX_TENTHS || pct !== Math.floor(pct)) return null;
    var grids = [], left = pct, count = Math.max(1, Math.ceil(pct / 1000));
    for (var g = 0; g < count; g++) {
      var here = Math.min(left, 1000);
      grids.push({ full: Math.floor(here / 10), partial: (here % 10) / 10 });
      left -= here;
    }
    return { full: Math.floor(pct / 10), partial: (pct % 10) / 10, grids: grids };
  }

  /* The bar runs from 0 to `scale` (tenths: 100%, or past it to the next whole 10%), in
     sections of 10%; each section's fill is the share of it below pct. */
  function barScale(pct) {
    return Math.max(1000, Math.ceil(pct / 100) * 100);
  }
  function barSegments(pct, scale) {
    scale = scale || barScale(pct);
    var out = [];
    for (var from = 0; from < scale; from += 100) {
      var f = Math.max(0, Math.min(100, pct - from));
      out.push({ from: from, to: from + 100, fill: f / 100 });
    }
    return out;
  }

  /* ---------- writing numbers ---------- */
  function groupThousands(s) {
    return s.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  }
  /* Money always shows cents; a plain number drops a zero tail (28, 3.6, 0.88). */
  function formatAmount(cents, money) {
    var neg = cents < 0, c = Math.abs(cents);
    var whole = groupThousands(String(Math.floor(c / 100)));
    var frac = String(c % 100);
    if (frac.length < 2) frac = '0' + frac;
    var s;
    if (money) s = '$' + whole + '.' + frac;
    else s = frac === '00' ? whole : whole + '.' + frac.replace(/0$/, '');
    return (neg ? MINUS : '') + s;
  }
  function formatPercent(tenths) {
    var w = Math.floor(tenths / 10), t = tenths % 10;
    return String(w) + (t ? '.' + t : '') + '%';
  }
  /* The percent as a decimal: 350 → "0.35", 125 → "0.125", 1200 → "1.2", 0 → "0". */
  function decimalOf(tenths) {
    var w = Math.floor(tenths / 1000), r = String(tenths % 1000);
    while (r.length < 3) r = '0' + r;
    r = r.replace(/0+$/, '');
    return String(w) + (r ? '.' + r : '');
  }

  /* ---------- the equation line ---------- */
  var ABOUT = ' (rounded to the nearest ';
  function roundedTo(money) { return ABOUT + (money ? 'cent)' : 'hundredth)'); }

  function eqOf(whole, pct, money) {
    var p = part(whole, pct);
    var W = formatAmount(whole, money), P = formatAmount(p.cents, money), pc = formatPercent(pct);
    var eqs = p.exact ? ' = ' : ' ≈ ';
    return {
      result: p,
      line: pc + ' of ' + W + eqs + P,
      work: decimalOf(pct) + ' × ' + W + eqs + P + (p.exact ? '' : roundedTo(money)),
      about: !p.exact,
      spoken: pc + ' of ' + W + (p.exact ? ' is ' : ' is about ') + P + '.',
    };
  }

  function eqChange(old, now, money) {
    var c = change(old, now);
    if (!c) return null;
    var O = formatAmount(old, money), N = formatAmount(now, money), D = formatAmount(c.diff, money);
    var pc = formatPercent(c.pct), word = c.direction;
    var eqs = c.exact ? ' = ' : ' ≈ ';
    var line, work, spoken;
    if (word === 'none') {
      line = 'From ' + O + ' to ' + N + ': no change (0%)';
      work = N + ' ' + MINUS + ' ' + O + ' = 0';
      spoken = 'From ' + O + ' to ' + N + ' is no change.';
    } else {
      var sign = word === 'increase' ? '+' : MINUS;
      var big = word === 'increase' ? N : O, small = word === 'increase' ? O : N;
      work = big + ' ' + MINUS + ' ' + small + ' = ' + D + ';  ' + D + ' \u00f7 ' + O;
      if (c.pct === 0) {
        // rounds to 0.0%: say "less than 0.1%", never "a 0% increase"
        line = 'From ' + O + ' to ' + N + ': less than 0.1% (a very small ' + word + ')';
        work += ' < 0.001, less than 0.1%';
        spoken = 'From ' + O + ' to ' + N + ' is ' + (word === 'increase' ? 'an ' : 'a ') + word + ' of less than 0.1%.';
      } else {
        line = 'From ' + O + ' to ' + N + ': ' + (c.exact ? '' : 'about ') + sign + pc + ' (a ' + pc + ' ' + word + ')';
        work += eqs + decimalOf(c.pct) + ' = ' + pc + (c.exact ? '' : ' (rounded to the nearest tenth of a percent)');
        spoken = 'From ' + O + ' to ' + N + ' is ' + (c.exact ? 'a ' : 'about a ') + pc + ' ' + word + '.';
      }
    }
    return { result: c, line: line, work: work, about: !c.exact, spoken: spoken };
  }

  function eqDiscount(price, pct) {
    var d = discount(price, pct);
    var P = formatAmount(price, true), O = formatAmount(d.off, true), S = formatAmount(d.sale, true), pc = formatPercent(pct);
    var eqs = d.exact ? ' = ' : ' ≈ ';
    return {
      result: d,
      line: pc + ' off ' + P + ': ' + (d.exact ? '' : 'about ') + O + ' off, sale price ' + S,
      work: decimalOf(pct) + ' × ' + P + eqs + O + (d.exact ? '' : roundedTo(true)) + ';  ' + P + ' ' + MINUS + ' ' + O + ' = ' + S,
      about: !d.exact,
      spoken: pc + ' off ' + P + ' is ' + (d.exact ? '' : 'about ') + O + ' off, so the sale price is ' + S + '.',
    };
  }

  function eqExtra(price, pct) {
    var e = withExtra(price, pct);
    var P = formatAmount(price, true), X = formatAmount(e.extra, true), T = formatAmount(e.total, true), pc = formatPercent(pct);
    var eqs = e.exact ? ' = ' : ' ≈ ';
    return {
      result: e,
      line: P + ' plus ' + pc + ': ' + (e.exact ? '' : 'about ') + X + ' extra, total ' + T,
      work: decimalOf(pct) + ' × ' + P + eqs + X + (e.exact ? '' : roundedTo(true)) + ';  ' + P + ' + ' + X + ' = ' + T,
      about: !e.exact,
      spoken: P + ' plus ' + pc + ' is ' + (e.exact ? '' : 'about ') + X + ' extra, for a total of ' + T + '.',
    };
  }

  root.PercentModel = {
    MAX_TENTHS: MAX_TENTHS,
    MAX_CENTS: MAX_CENTS,
    roundDiv: roundDiv,
    parsePercent: parsePercent,
    parseAmount: parseAmount,
    part: part,
    change: change,
    discount: discount,
    withExtra: withExtra,
    gridCells: gridCells,
    barScale: barScale,
    barSegments: barSegments,
    formatAmount: formatAmount,
    formatPercent: formatPercent,
    decimalOf: decimalOf,
    equation: { of: eqOf, change: eqChange, discount: eqDiscount, extra: eqExtra },
  };
})(typeof window !== 'undefined' ? window : globalThis);
