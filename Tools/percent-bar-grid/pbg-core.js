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
     The Money tab (AI-473): interest(cents, tenths, years) (BigInt balances, years 0 to 30, simple from the
     principal each year, compound rounded half up to the cent each year), simpleBalances, compoundBalances,
     markup(cost, pct), commission(sales, pct), percentError(measured, accepted) on hundredths, parseRate,
     parseCommission, parseYears, parseValue, formatBig, and equation.{interest, markup, commission, error}.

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


  /* =====================================================================
     The Money tab (AI-473, WM20): interest, markup and commission, percent error.
     Interest is BigInt all the way: $999,999,999.99 at 100% for 30 years is about 10^20 cents,
     far past 2^53, so a Number would be wrong in the last digits. Every balance is a BigInt
     count of cents; every year is rounded half up to the cent on integers.
     ===================================================================== */
  var MAX_RATE_TENTHS = 500;        // an interest rate on the page is 0 to 50%
  var MIN_PRINCIPAL = 100;          // a principal on the page is $1 to $1,000,000 (interest() itself takes any size)
  var MAX_PRINCIPAL = 100000000;
  var MAX_YEARS = 30;
  var MAX_COMMISSION_TENTHS = 1000; // a commission is 0 to 100% of the sales

  function roundDivBig(n, d) { return (2n * n + d) / (2n * d); }

  /* Interest rate (0 to 100%, one decimal), years (1 to 30, a whole number). */
  function parseRate(text) {
    var r = parsePercent(text);
    if (r.error) return r;
    if (r.tenths > MAX_RATE_TENTHS) return { error: 'Choose an interest rate from 0% to 50%.' };
    return r;
  }
  function parsePrincipal(text) {
    var r = parseAmount(text);
    if (r.error) return r;
    if (r.cents < MIN_PRINCIPAL || r.cents > MAX_PRINCIPAL) return { error: 'Choose a principal from $1 to $1,000,000.' };
    return r;
  }
  function parseCommission(text) {
    var r = parsePercent(text);
    if (r.error) return r;
    if (r.tenths > MAX_COMMISSION_TENTHS) return { error: 'Choose a commission from 0% to 100% of the sales.' };
    return r;
  }
  function parseYears(text) {
    var s = String(text == null ? '' : text).trim();
    if (s === '') return { error: 'Type a number of years.' };
    if (!/^\d{1,3}$/.test(s)) return { error: '"' + text + '" is not a number of years: type a whole number from 1 to 30.' };
    var y = Number(s);
    if (y < 1 || y > MAX_YEARS) return { error: 'Choose from 1 to 30 years.' };
    return { years: y };
  }
  /* A measured or accepted value: two decimal places, a minus sign allowed (a temperature). */
  function parseValue(text) {
    var raw = String(text == null ? '' : text).trim().replace(/,/g, '');
    var neg = /^[-−]/.test(raw);
    var r = parseAmount(raw.replace(/^[-−]\s*/, '').replace(/^\$\s*/, ''));
    if (r.error) return { error: r.error.replace('An amount here is zero or more.', 'Type a number such as 9.8 or -4.5.').replace('Type an amount.', 'Type a number.').replace('an amount such as 80 or 24.50', 'a number such as 9.8 or -4.5').replace('That amount is too large for this page.', 'That number is too large for this page.').replace('An amount here has at most two decimal places (cents).', 'A value here has at most two decimal places.') };
    return { hund: neg && r.cents ? -r.cents : r.cents };
  }

  /* Balances for years 0..years as BigInt cents. Simple interest is worked out from the principal
     each year (principal + principal x rate x year, rounded once); compound grows on the balance,
     each year rounded half up to the cent. `roundedSimple` / `roundedCompound` say whether any
     rounding happened, so the page can say so once. */
  function interest(cents, tenths, years) {
    var P = BigInt(cents), R = BigInt(tenths), rows = [], simple = [P], compound = [P];
    var roundedSimple = false, roundedCompound = false;
    for (var y = 1; y <= years; y++) {
      var sn = P * R * BigInt(y);
      roundedSimple = sn % 1000n !== 0n;     // THIS year's simple balance (the last one is the answer)
      simple.push(P + roundDivBig(sn, 1000n));
      var cn = compound[y - 1] * (1000n + R);
      if (cn % 1000n !== 0n) roundedCompound = true;
      compound.push(roundDivBig(cn, 1000n));
    }
    for (var k = 0; k <= years; k++) rows.push({ year: k, simple: simple[k], compound: compound[k], gap: compound[k] - simple[k] });
    var anyGap = rows.some(function (r) { return r.gap > 0n; }), anyRounding = rows.some(function (r) { return r.gap < 0n; });
    return { principal: P, rows: rows, years: years, roundedSimple: roundedSimple, roundedCompound: roundedCompound,
      simple: simple[years], compound: compound[years], gap: compound[years] - simple[years], anyGap: anyGap, anyRounding: anyRounding };
  }
  /* What the table's Gap cell says: compound can sit a cent under simple only because each year is rounded, never a negative "more". */
  function gapCell(gap) { return gap < 0n ? 'rounding' : formatBig(gap, true); }
  function simpleBalances(cents, tenths, years) { return interest(cents, tenths, years).rows.map(function (r) { return r.simple; }); }
  function compoundBalances(cents, tenths, years) { return interest(cents, tenths, years).rows.map(function (r) { return r.compound; }); }

  /* Markup is a percent of the COST, added to it. Commission is a percent of the SALES. */
  function markup(cost, pct) {
    var e = withExtra(cost, pct);
    return { markup: e.extra, price: e.total, exact: e.exact };
  }
  function commission(sales, pct) {
    var p = part(sales, pct);
    return { pay: p.cents, exact: p.exact };
  }

  /* Percent error = |measured - accepted| / |accepted| x 100%, values in hundredths. An accepted
     value of 0 has no percent error (null). A negative accepted value is divided by its size. */
  function percentError(measured, accepted) {
    if (accepted === 0) return null;
    var diff = Math.abs(measured - accepted), den = Math.abs(accepted), n = diff * 1000;
    return {
      pct: roundDiv(n, den), exact: n % den === 0, diff: diff, den: den,
      direction: measured > accepted ? 'high' : measured < accepted ? 'low' : 'none',
    };
  }

  /* ---- writing the money tab ---- */
  function formatBig(cents, money) {
    var neg = cents < 0n, c = neg ? -cents : cents;
    var whole = groupThousands(String(c / 100n)), frac = String(c % 100n);
    if (frac.length < 2) frac = '0' + frac;
    var s = money ? '$' + whole + '.' + frac : (frac === '00' ? whole : whole + '.' + frac.replace(/0$/, ''));
    return (neg ? MINUS : '') + s;
  }
  function yearsText(n) { return n + (n === 1 ? ' year' : ' years'); }
  function pctGrouped(tenths) {
    var w = Math.floor(tenths / 10), t = tenths % 10;
    return groupThousands(String(w)) + (t ? '.' + t : '') + '%';
  }
  /* A plain number in a sentence: a negative one in brackets after a minus or inside bars. */
  function numIn(hund) { return hund < 0 ? '(' + formatAmount(hund, false) + ')' : formatAmount(hund, false); }

  function eqInterest(cents, tenths, years) {
    var d = interest(cents, tenths, years), F = formatBig;
    var Pt = F(d.principal, true), pc = formatPercent(tenths), yt = yearsText(years);
    var S = F(d.simple, true), C = F(d.compound, true), G = F(d.gap, true);
    var gapWords;
    if (d.gap < 0n) gapWords = 'Compound is not above simple here: the two differ only by rounding to the cent.';
    else if (d.gap === 0n) {
      if (years === 1) gapWords = 'Year 1 is the same for both: compound interest only starts to earn on interest in year 2.';
      else if (tenths === 0 || cents === 0) gapWords = 'Nothing grows here, so simple and compound stay the same.';
      else gapWords = 'The two are the same to the cent here: the interest is too small for compounding to show.';
    } else gapWords = 'Compound is ' + G + ' more than simple.';
    var rate = decimalOf(tenths);
    var work = 'Simple: ' + Pt + ' × ' + rate + ' × ' + years + (d.roundedSimple ? ' ≈ ' : ' = ') + F(d.simple - d.principal, true) + ' interest' +
      (d.roundedSimple ? ' (rounded to the cent)' : '') + ', so ' + S +
      '; compound: the balance × ' + decimalOf(1000 + tenths) + ' each year, rounded to the cent each year' + (d.roundedCompound ? ' ≈ ' : ' = ') + C;
    return {
      result: d,
      line: Pt + ' at ' + pc + ' for ' + yt + ': simple ' + S + ', compound ' + C,
      work: work, gapWords: gapWords, about: d.roundedSimple || d.roundedCompound,
      spoken: Pt + ' at ' + pc + ' for ' + yt + ': simple interest gives ' + S + ' and compound interest gives ' + C + '. ' + gapWords,
    };
  }

  function eqMarkup(cost, pct) {
    var m = markup(cost, pct), C = formatAmount(cost, true), S = formatAmount(m.price, true), pc = formatPercent(pct);
    var tiny = !m.exact && m.markup === 0, K = tiny ? 'less than 1 cent' : formatAmount(m.markup, true), K0 = tiny ? '$0.00' : K;
    var eqs = m.exact ? ' = ' : ' ≈ ';
    return {
      result: m,
      line: C + ' cost plus ' + pc + ' markup: ' + (m.exact || tiny ? '' : 'about ') + K + (tiny ? ' of markup' : ' markup') + ', selling price ' + S,
      work: decimalOf(pct) + ' × ' + C + ' (the cost)' + eqs + K0 + (m.exact ? '' : roundedTo(true)) + '; ' + C + ' + ' + K0 + ' = ' + S,
      about: !m.exact && !tiny,
      spoken: C + ' cost plus ' + pc + ' markup is ' + (m.exact || tiny ? '' : 'about ') + K + (tiny ? '' : ' of markup') + ', for a selling price of ' + S + '.',
    };
  }

  function eqCommission(sales, pct) {
    var c = commission(sales, pct), W = formatAmount(sales, true), pc = formatPercent(pct);
    var tiny = !c.exact && c.pay === 0, K = tiny ? 'less than 1 cent' : formatAmount(c.pay, true), K0 = tiny ? '$0.00' : K;
    var eqs = c.exact ? ' = ' : ' ≈ ';
    return {
      result: c,
      line: pc + ' commission on ' + W + ' of sales: ' + (c.exact || tiny ? '' : 'about ') + K,
      work: decimalOf(pct) + ' × ' + W + ' (the sales)' + eqs + K0 + (c.exact ? '' : roundedTo(true)),
      about: !c.exact && !tiny,
      spoken: pc + ' commission on ' + W + ' of sales is ' + (c.exact || tiny ? '' : 'about ') + K + '.',
    };
  }

  function eqError(measured, accepted) {
    var e = percentError(measured, accepted);
    if (!e) return null;
    var Ms = formatAmount(measured, false), As = formatAmount(accepted, false), Ds = formatAmount(e.diff, false);
    var tiny = e.pct === 0 && !e.exact;
    var pcs = tiny ? 'less than 0.1%' : pctGrouped(e.pct);
    var about = !e.exact && !tiny;
    var dir = e.direction === 'none' ? 'the measured value equals the accepted value' :
      'the measured value is ' + (e.direction === 'high' ? 'above' : 'below') + ' the accepted value';
    var den = formatAmount(e.den, false);
    return {
      result: e,
      line: 'Measured ' + Ms + ', accepted ' + As + ': percent error ' + (about ? 'about ' : '') + pcs,
      work: '|' + numIn(measured) + ' ' + MINUS + ' ' + numIn(accepted) + '| = ' + Ds + ';  ' + Ds + ' ÷ ' + den +
        (accepted < 0 ? ' (the size of the accepted value, ' + As + ')' : '') + ' × 100% ' + (e.exact ? '= ' : tiny ? '< ' : '≈ ') + (tiny ? '0.1%' : pcs) +
        (e.exact || tiny ? '' : ' (rounded to the nearest tenth of a percent)'),
      about: about, dirWords: dir,
      spoken: 'Measured ' + Ms + ' against accepted ' + As + ': the percent error is ' + (about ? 'about ' : '') + pcs + '; ' + dir + '.',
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
    equation: { of: eqOf, change: eqChange, discount: eqDiscount, extra: eqExtra,
      interest: eqInterest, markup: eqMarkup, commission: eqCommission, error: eqError },
    MAX_RATE_TENTHS: MAX_RATE_TENTHS,
    MIN_PRINCIPAL: MIN_PRINCIPAL,
    MAX_PRINCIPAL: MAX_PRINCIPAL,
    parsePrincipal: parsePrincipal,
    gapCell: gapCell,
    MAX_YEARS: MAX_YEARS,
    MAX_COMMISSION_TENTHS: MAX_COMMISSION_TENTHS,
    parseRate: parseRate,
    parseCommission: parseCommission,
    parseYears: parseYears,
    parseValue: parseValue,
    interest: interest,
    simpleBalances: simpleBalances,
    compoundBalances: compoundBalances,
    markup: markup,
    commission: commission,
    percentError: percentError,
    formatBig: formatBig,
    yearsText: yearsText,
  };
})(typeof window !== 'undefined' ? window : globalThis);
