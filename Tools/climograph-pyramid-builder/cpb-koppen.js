/* cpb-koppen.js - the Koppen-Geiger classifier on 129 Climograph & Population Pyramid Builder (WH20, AI-437).
   Pure: no DOM, no storage. A plain global script publishing CpbKoppen (the page loads it with a <script>
   tag; test/koppen.test.mjs loads it with vm).

     CpbKoppen.classify({ temp, precip, tempUnit, precipUnit, hemisphere })
        temp, precip   12 numbers each, January first, in tempUnit ('C' or 'F') and precipUnit ('mm' or 'in')
        hemisphere     'north' (default) or 'south': summer is April to September in the north and October to
                       March in the south, winter the other half
        -> { ok: true, code, name, group, steps: [{ test, value, result }], notes: [string], stats }
           { ok: false, why } when the input is not 12 temperatures and 12 precipitation numbers
     CpbKoppen.CODES    the 30 codes this module can give, in the usual order
     CpbKoppen.NAMES    { code: plain-English name }

   The rules are the standard Koppen-Geiger ones as set out in Peel, Finlayson and McMahon (2007), "Updated world
   map of the Koppen-Geiger climate classification", Hydrology and Earth System Sciences 11, Table 1, with thresholds
   in degrees C and mm. T = a month's mean temperature, P = its precipitation, MAT/MAP = yearly mean / yearly total.

     B  dry       MAP < 10 x Pth, where Pth = 2 x MAT if 70% or more of MAP falls in the winter half,
                  2 x MAT + 28 if 70% or more falls in the summer half, else 2 x MAT + 14 (all mm).
                  BW if MAP < 5 x Pth, else BS; h if MAT >= 18, else k.     B is tested first, so a dry place
                  that is also hot all year (Dubai) is a desert, and a very cold dry one is arid, not polar.
     A  tropical  coldest month >= 18.  Af: driest month >= 60.  Am: driest < 60 and >= 100 - MAP/25.  Aw: below both.
     E  polar     warmest month < 10.   ET if warmest > 0, EF if warmest 0 or below.
     C  temperate coldest month above 0 (and below 18).     D  continental: coldest month 0 or below.
        (the C / D line is 0 C, as in Peel et al.; the older 3 C line is not used)
        second letter  s: driest SUMMER month < 40 mm and under a third of the wettest WINTER month;
                       w: driest WINTER month under a tenth of the wettest SUMMER month; f: neither.  if both are met, w when the summer half is wetter than the winter half, else s (Peel et al. p. 1637).
        third letter   a: warmest month >= 22;  b: not a, and at least 4 months >= 10;
                       c: 1 to 3 months >= 10 and the coldest month -38 or above;  d: as c, with the coldest month below -38 (D only).
   Fahrenheit and inches are converted first (C = (F - 32) x 5/9, mm = in x 25.4) and rounded to 6 decimals so
   64.4 F is exactly 18 C and the same climate gives the same code in either unit. */
(function (root) {
  'use strict';

  var MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

  var NAMES = {
    Af: 'tropical rainforest', Am: 'tropical monsoon', Aw: 'tropical savanna',
    BWh: 'hot desert', BWk: 'cold desert', BSh: 'hot semi-arid (steppe)', BSk: 'cold semi-arid (steppe)',
    Csa: 'hot-summer Mediterranean', Csb: 'warm-summer Mediterranean', Csc: 'cold-summer Mediterranean',
    Cwa: 'humid subtropical with a dry winter', Cwb: 'subtropical highland with a dry winter', Cwc: 'cold subtropical highland with a dry winter',
    Cfa: 'humid subtropical', Cfb: 'oceanic', Cfc: 'subpolar oceanic',
    Dsa: 'hot-summer continental with a dry summer', Dsb: 'warm-summer continental with a dry summer', Dsc: 'subarctic with a dry summer', Dsd: 'extremely cold subarctic with a dry summer',
    Dwa: 'hot-summer continental with a dry winter', Dwb: 'warm-summer continental with a dry winter', Dwc: 'subarctic with a dry winter', Dwd: 'extremely cold subarctic with a dry winter',
    Dfa: 'hot-summer humid continental', Dfb: 'warm-summer humid continental', Dfc: 'subarctic', Dfd: 'extremely cold subarctic',
    ET: 'tundra', EF: 'ice cap'
  };
  var CODES = ['Af', 'Am', 'Aw', 'BWh', 'BWk', 'BSh', 'BSk', 'Csa', 'Csb', 'Csc', 'Cwa', 'Cwb', 'Cwc', 'Cfa', 'Cfb', 'Cfc',
    'Dsa', 'Dsb', 'Dsc', 'Dsd', 'Dwa', 'Dwb', 'Dwc', 'Dwd', 'Dfa', 'Dfb', 'Dfc', 'Dfd', 'ET', 'EF'];
  var GROUPS = { A: 'tropical', B: 'dry', C: 'temperate', D: 'continental', E: 'polar' };

  function r6(v) { return Math.round(v * 1e6) / 1e6; }
  function isNum(v) { return typeof v === 'number' && isFinite(v); }
  function t1(v) { var s = (Math.round(v * 10) / 10).toFixed(1); return (s === '-0.0' ? '0.0' : s).replace('-', '−') + ' °C'; }
  function mm(v) { var r = Math.abs(v) >= 10 ? Math.round(v) : Math.round(v * 10) / 10; return String(r).replace('-', '\u2212') + ' mm'; }
  function pc(v) { return Math.round(v * 100) + '%'; }
  function sum(a) { var s = 0; for (var i = 0; i < a.length; i++) s += a[i]; return s; }

  function classify(input) {
    input = input || {};
    var temp = input.temp, precip = input.precip;
    if (!Array.isArray(temp) || !Array.isArray(precip) || temp.length !== 12 || precip.length !== 12 ||
        !temp.every(isNum) || !precip.every(isNum) || precip.some(function (p) { return p < 0; })) {
      return { ok: false, why: 'Needs 12 temperatures and 12 precipitation numbers (none negative).' };
    }
    var south = input.hemisphere === 'south';
    var notes = [];
    var T = temp.map(function (v) { return r6(input.tempUnit === 'F' ? (v - 32) * 5 / 9 : v); });
    var P = precip.map(function (v) { return r6(input.precipUnit === 'in' ? v * 25.4 : v); });
    if (input.tempUnit === 'F' || input.precipUnit === 'in') notes.push('Your numbers were converted to °C and mm first, because the rules are written in those.');
    notes.push('The line between temperate (C) and continental (D) is 0 °C, the coldest month. Summer here is ' + (south ? 'October to March (Southern Hemisphere)' : 'April to September') + ', winter the other six months.');

    var summerIdx = south ? [9, 10, 11, 0, 1, 2] : [3, 4, 5, 6, 7, 8];
    var winterIdx = south ? [3, 4, 5, 6, 7, 8] : [9, 10, 11, 0, 1, 2];
    function pick(idx, arr) { return idx.map(function (i) { return arr[i]; }); }
    function extreme(arr, idx, wantMax) {   // { v, m } the first month holding the max or min over idx
      var best = idx[0];
      idx.forEach(function (i) { if (wantMax ? arr[i] > arr[best] : arr[i] < arr[best]) best = i; });
      return { v: arr[best], m: MONTHS[best] };
    }
    var all = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11];
    var cold = extreme(T, all, false), warm = extreme(T, all, true);
    var MAT = r6(sum(T) / 12), MAP = r6(sum(P));
    var driest = extreme(P, all, false);
    var sDry = extreme(P, summerIdx, false), wDry = extreme(P, winterIdx, false);
    var sWet = extreme(P, summerIdx, true), wWet = extreme(P, winterIdx, true);
    var winterShare = MAP > 0 ? sum(pick(winterIdx, P)) / MAP : 0, summerShare = MAP > 0 ? sum(pick(summerIdx, P)) / MAP : 0;
    var nWarm = T.filter(function (v) { return v >= 10; }).length;
    var winterName = south ? 'April to September' : 'October to March', summerName = south ? 'October to March' : 'April to September';

    var steps = [];
    function step(test, value, result) { steps.push({ test: test, value: value, result: result }); }
    var stats = { MAT: MAT, MAP: MAP, coldest: cold, warmest: warm, driest: driest, nWarm: nWarm };

    // ---- B first: a dry place stays dry whatever its temperature
    var pth, pthWhy, pthTerm;
    if (winterShare >= 0.7) { pth = 2 * MAT; pthTerm = 20 * MAT; pthWhy = pc(winterShare) + ' of the rain falls in winter (' + winterName + ')'; }
    else if (summerShare >= 0.7) { pth = 2 * MAT + 28; pthTerm = 20 * MAT + 280; pthWhy = pc(summerShare) + ' of the rain falls in summer (' + summerName + ')'; }
    else { pth = 2 * MAT + 14; pthTerm = 20 * MAT + 140; pthWhy = 'neither half of the year gets 70% of the rain'; }
    var limit = r6(10 * pth);   // = 20 x MAT (+280 or +140), the dry limit in mm
    var code, group;
    var isB = MAP < limit;
    stats.limit = limit;
    var addTerm = pthTerm - 20 * MAT;
    var limitText = limit > 0 ? 'the dry limit is 20 \u00D7 (year average)' + (addTerm ? ' + ' + Math.round(addTerm) : '') + ' = ' + mm(limit) : 'the dry limit works out at ' + mm(limit) + ', zero or below, so no amount of rain counts as too little';
    step('Is it a dry climate (group B)? Compare the year\u2019s rain with the dry limit.',
      'Year average ' + t1(MAT) + '; ' + pthWhy + ', so ' + limitText + '. The year\u2019s rain is ' + mm(MAP) + '.',
      isB ? mm(MAP) + ' is under ' + mm(limit) + ', so it is dry: group B.' : 'Not under the limit, so it is not dry. Go on to the temperatures.');
    if (isB) {
      group = 'B';
      var desert = MAP < limit / 2;
      step('Desert (BW) or steppe (BS)? Desert is under half the limit.',
        'Half the limit is ' + mm(limit / 2) + '; the rain is ' + mm(MAP) + '.',
        desert ? 'Under half, so desert: BW.' : 'Half the limit or more, so semi-arid steppe: BS.');
      var hot = MAT >= 18;
      step('Hot (h) or cold (k)? The year’s average temperature is compared with 18 °C.',
        'Year average ' + t1(MAT) + '.', hot ? '18 °C or more, so hot: h.' : 'Under 18 °C, so cold: k.');
      code = (desert ? 'BW' : 'BS') + (hot ? 'h' : 'k');
    } else if (cold.v >= 18) {
      group = 'A';
      step('Is the coldest month 18 °C or warmer? Then it is tropical (group A).',
        'Coldest month: ' + cold.m + ' ' + t1(cold.v) + '.', '18 °C or more all year, so tropical: group A.');
      if (driest.v >= 60) {
        step('Af, Am or Aw? Look at the driest month: 60 mm or more means no dry season (Af).',
          'Driest month: ' + driest.m + ' ' + mm(driest.v) + '.', mm(driest.v) + ' is 60 mm or more, so Af, tropical rainforest.');
        code = 'Af';
      } else {
        var lim = 100 - MAP / 25;
        step('Under 60 mm in the driest month, so not Af. Monsoon (Am) or savanna (Aw)? Compare it with 100 − (year’s rain ÷ 25).',
          'Driest month: ' + driest.m + ' ' + mm(driest.v) + '. Year’s rain ' + mm(MAP) + ', so 100 − ' + (Math.round(MAP / 25 * 10) / 10) + ' = ' + String(Math.round(lim * 10) / 10).replace('-', '\u2212') + ' mm.',
          driest.v >= lim ? mm(driest.v) + ' is at least that, so Am, tropical monsoon: lots of yearly rain makes up for the dry month.' : mm(driest.v) + ' is less than that, so Aw, tropical savanna: a real dry season.');
        code = driest.v >= lim ? 'Am' : 'Aw';
      }
    } else if (warm.v < 10) {
      group = 'E';
      step('Not tropical (the coldest month is under 18 °C). Is even the warmest month under 10 °C? Then it is polar (group E).',
        'Warmest month: ' + warm.m + ' ' + t1(warm.v) + '.', 'Under 10 °C all year, so polar: group E.');
      var tundra = warm.v > 0;
      step('Tundra (ET) or ice cap (EF)? Ice cap means no month above 0 °C.',
        'Warmest month: ' + warm.m + ' ' + t1(warm.v) + '.', tundra ? 'Above 0 °C in summer, so ET, tundra.' : 'Never above 0 °C, so EF, ice cap.');
      code = tundra ? 'ET' : 'EF';
    } else {
      var c = cold.v > 0;
      group = c ? 'C' : 'D';
      step('Not tropical, not polar. Is the coldest month above 0 °C? Then it is temperate (C); 0 °C or below, continental (D).',
        'Coldest month: ' + cold.m + ' ' + t1(cold.v) + '. Warmest month: ' + warm.m + ' ' + t1(warm.v) + '.',
        c ? 'Above 0 °C, so temperate: group C.' : '0 °C or below, so continental: group D.');
      var s2, why2;
      var sOk = sDry.v < 40 && sDry.v < wWet.v / 3, wOk = wDry.v < sWet.v / 10;
      var isS = sOk && (!wOk || sum(pick(summerIdx, P)) <= sum(pick(winterIdx, P)));
      var isW = wOk && !isS;
      s2 = isS ? 's' : isW ? 'w' : 'f';
      if (isS) why2 = 'The driest summer month (' + sDry.m + ') has ' + mm(sDry.v) + ': under 40 mm and under a third of the wettest winter month (' + wWet.m + ' ' + mm(wWet.v) + ', a third is ' + mm(wWet.v / 3) + '). So a dry summer: s.';
      else if (isW) why2 = 'The driest winter month (' + wDry.m + ') has ' + mm(wDry.v) + ': under a tenth of the wettest summer month (' + sWet.m + ' ' + mm(sWet.v) + ', a tenth is ' + mm(sWet.v / 10) + '). So a dry winter: w.';
      else why2 = 'Driest summer month ' + sDry.m + ' ' + mm(sDry.v) + ' (wettest winter month ' + wWet.m + ' ' + mm(wWet.v) + '); driest winter month ' + wDry.m + ' ' + mm(wDry.v) + ' (wettest summer month ' + sWet.m + ' ' + mm(sWet.v) + '). Neither dry-season rule is met, so no dry season: f.';
      step('Second letter: is there a dry summer (s), a dry winter (w), or neither (f)?',
        'Summer ' + summerName + ', winter ' + winterName + '.', why2);
      var third;
      if (warm.v >= 22) third = 'a'; else if (nWarm >= 4) third = 'b'; else if (group === 'D' && cold.v < -38) third = 'd'; else third = 'c';
      var why3;
      if (third === 'a') why3 = 'Warmest month ' + warm.m + ' ' + t1(warm.v) + ' is 22 °C or more: hot summer, a.';
      else if (third === 'b') why3 = 'Warmest month is under 22 °C, but ' + nWarm + ' months are 10 °C or warmer (4 or more): warm summer, b.';
      else if (third === 'c') why3 = 'Warmest month is under 22 °C and only ' + nWarm + ' month' + (nWarm === 1 ? ' is' : 's are') + ' 10 °C or warmer: cool short summer, c.';
      else why3 = 'Only ' + nWarm + ' month' + (nWarm === 1 ? ' is' : 's are') + ' 10 °C or warmer and the coldest month is ' + t1(cold.v) + ' (below −38 °C): extremely cold winter, d.';
      step('Third letter: how warm is the summer? a: warmest month 22 °C or more; b: otherwise 4 or more months at 10 °C or more; c: 1 to 3 such months; d: like c with a coldest month below −38 °C.',
        'Warmest month ' + warm.m + ' ' + t1(warm.v) + '; months at 10 °C or more: ' + nWarm + '; coldest month ' + t1(cold.v) + '.', why3);
      code = group + s2 + third;
    }
    var name = NAMES[code];
    return { ok: true, code: code, name: name, group: group, groupName: GROUPS[group], steps: steps, notes: notes, stats: stats };
  }

  root.CpbKoppen = { classify: classify, CODES: CODES, NAMES: NAMES, MONTHS: MONTHS };
})(typeof window !== 'undefined' ? window : globalThis);
