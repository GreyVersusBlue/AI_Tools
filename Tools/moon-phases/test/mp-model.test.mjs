// mp-model.test.mjs — MoonModel (Tools/moon-phases/mp-model.js), 102 Moon Phases & Eclipses (S02, AI-125).
// The spec's "Done when" for the model: k(0)=0, k(90)=0.5, k(180)=1, k(270)=0.5; the phase names at
// 0, 44, 46, 90, 135, 180, 225, 270, 315; day of cycle at 90 = 7.38; moonrise at 90 = 12:00, 180 =
// 18:00, 270 = 24:00; the eclipse flags for (e 0, nu 10) solar, (e 0, nu 90) none, (e 180, nu 170)
// lunar, (e 180, nu 15) none; node distance is (e - nu) to the nearest multiple of 180; 173.31 days
// moves nu by 180 +/- 0.1. Then the sky view's path, the snap, the clock words and the lit side.
// Then each rule is run against a deliberately broken copy of the file, which must fail it.
//   node Tools/moon-phases/test/mp-model.test.mjs   (npm run test:moon-phases)
// Pure Node, no browser, no port. Exits 1 on any failure.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const site = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const SRC = fs.readFileSync(path.join(site, 'Tools/moon-phases/mp-model.js'), 'utf8');

function load(mutate) {
  let src = SRC;
  if (mutate) { const o = mutate(src); if (o === src) throw new Error('mutant changed nothing'); src = o; }
  const ctx = {}; ctx.window = ctx; vm.createContext(ctx);
  vm.runInContext(src, ctx);
  return ctx.MoonModel;
}

const near = (a, b, tol) => Math.abs(a - b) <= tol;

function check(M, full) {
  const bad = [];
  const STEP = full ? 1 : 9;   // the real file is held over every degree; a mutant over every ninth, to be quick
  const ok = (c, m) => { if (!c) bad.push(m); };
  const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), `${m} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);

  // the lit fraction
  eq([0, 90, 180, 270].map(M.litFraction), [0, 0.5, 1, 0.5], 'k at 0, 90, 180, 270');
  ok(near(M.litFraction(45), 0.1464, 1e-4), 'k(45) is (1 - cos 45) / 2');
  ok(near(M.litFraction(360 + 90), 0.5, 1e-9) && near(M.litFraction(-90), 0.5, 1e-9), 'angles wrap');

  // the names, 45-degree bins centred on the eight
  eq([0, 44, 46, 90, 135, 180, 225, 270, 315].map(M.phaseName),
    ['New moon', 'Waxing crescent', 'Waxing crescent', 'First quarter', 'Waxing gibbous', 'Full moon', 'Waning gibbous', 'Third quarter', 'Waning crescent'],
    'names at 0, 44, 46, 90, 135, 180, 225, 270, 315');
  eq([22.4, 22.5, 337.4, 337.5, 359].map(M.phaseName), ['New moon', 'Waxing crescent', 'Waning crescent', 'New moon', 'New moon'], 'new moon is 337.5 to 22.5');
  eq([67.4, 67.5, 112.4, 112.5].map(M.phaseName), ['Waxing crescent', 'First quarter', 'First quarter', 'Waxing gibbous'], 'first quarter is 67.5 to 112.5');

  // day of the cycle
  eq(M.dayOfCycle(90).toFixed(2), '7.38', 'day of cycle at 90 is 7.38');
  eq(M.dayOfCycle(0), 0, 'day 0 at new moon');
  ok(near(M.dayOfCycle(180), 14.765, 1e-3), 'full moon is half the month: 14.77');

  // rise and set
  eq([0, 90, 180, 270].map(M.moonrise), [6, 12, 18, 24], 'moonrise at 0, 90, 180, 270: 6, 12, 18, 24');
  eq([0, 90, 180, 270].map(M.moonset), [18, 24, 30, 36], 'moonset 12 hours after rise');
  eq([6, 12, 18, 24, 30, 36, 6 + 1 / 15].map(M.clockOf), ['6:00 a.m.', '12:00 noon', '6:00 p.m.', '12:00 midnight', '6:00 a.m.', '12:00 noon', '6:04 a.m.'], 'clock words');
  eq(M.clockOf(13.5), '1:30 p.m.', '13.5 hours is 1:30 p.m.');

  // the node, the height, the eclipses
  eq([M.nodeDistance(0, 10), M.nodeDistance(180, 170), M.nodeDistance(180, 15), M.nodeDistance(0, 90), M.nodeDistance(200, 10), M.nodeDistance(0, 175)],
    [10, 10, 15, 90, 10, 5], 'node distance is (e - nu) to the nearest multiple of 180');
  eq(M.eclipse(0, 10, true).kind, 'solar', '(e 0, nu 10): a solar eclipse');
  eq(M.eclipse(0, 90, true).kind, 'none', '(e 0, nu 90): no eclipse');
  eq(M.eclipse(180, 170, true).kind, 'lunar', '(e 180, nu 170): a lunar eclipse');
  eq(M.eclipse(180, 15, true).kind, 'none', '(e 180, nu 15): no eclipse, 15 degrees from a node is over the 12-degree limit');
  eq(M.eclipse(0, 5, true).kind, 'solar', 'the solar eclipse preset (e 0, nu 5)');
  eq(M.eclipse(0, 17, true).kind, 'solar', 'a solar eclipse at the 17-degree limit');
  eq(M.eclipse(0, 18, true).kind, 'none', 'none past it');
  eq(M.eclipse(180, 12, true).kind, 'lunar', 'a lunar eclipse at the 12-degree limit');
  eq(M.eclipse(90, 90, true).kind, 'none', 'no eclipse away from new and full, even on the node');
  eq(M.eclipse(0, 90, false).kind, 'solar', 'with a flat orbit every new moon eclipses the Sun');
  eq(M.eclipse(180, 90, false).kind, 'lunar', 'and every full moon is eclipsed');
  eq(M.eclipse(1.5, 0, true).kind, 'solar', 'within 1.5 degrees of new counts');
  eq(M.eclipse(2, 0, true).kind, 'none', 'two degrees away does not');
  eq(M.eclipse(358.5, 0, true).at, 'new', 'the window wraps round 0');
  ok(near(M.height(0, 90, true), -5.145, 1e-9), 'the Moon is 5.1 degrees below the plane at (e 0, nu 90)');
  ok(near(M.height(180, 90, true), 5.145, 1e-9), 'and 5.1 above at full');
  eq(M.height(0, 90, false), 0, 'a flat orbit has no height');
  eq(M.height(90, 90, true), 0, 'on the node the height is 0');

  // time passing
  const a = M.advance({ e: 0, nu: 90, tilted: true }, 173.31);
  ok(near(a.nu, 90 - 180 + 180, 0.1) || near(a.nu, 90, 0.1), `173.31 days moves nu by 180 (nu ${a.nu})`);
  const nuMove = M.NU_PER_DAY * 173.31;
  ok(near(Math.abs(nuMove), 180, 0.1), `the node turns 180 +/- 0.1 degrees in 173.31 days (${nuMove})`);
  ok(near(M.advance({ e: 10, nu: 0, tilted: true }, M.SYNODIC_DAYS).e, 10, 1e-6), 'one synodic month brings the Moon back to the same phase');
  ok(M.NU_PER_DAY < 0, 'the node line turns backwards with the Sun held still');
  ok(near(M.advance({ e: 0, nu: 0, tilted: true }, 1).nu, 180 - 360 / 346.62, 1e-6), 'nu stays in 0 to 180');

  // snap and next
  eq([2, 3, 4, 44, 47, 88.6, 359, 357.2].map(M.snap), [0, 0, 4, 45, 45, 90, 0, 0], 'a drag snaps within 3 degrees of a multiple of 45');
  eq([0, 90, 179, 180, 270].map(M.nextSyzygy), [180, 180, 180, 0, 0], 'the next new or full moon');

  // the sky view
  eq(M.litPath(90, 100).rx, 0, 'first quarter: a straight terminator, rx 0');
  eq(M.litPath(90, 100).d, 'M0,-100 A100 100 0 0 1 0,100 A0 100 0 0 0 0,-100', 'the first-quarter path');
  eq(M.litPath(180, 100).d, 'M0,-100 A100 100 0 0 1 0,100 A100 100 0 0 1 0,-100', 'full: the right half and the left half');
  eq(M.litPath(45, 100).d.endsWith('0 0 0 0,-100'), true, 'a crescent comes back on the lit side (sweep 0)');
  eq(M.litPath(135, 100).d.endsWith('0 0 1 0,-100'), true, 'a gibbous comes back on the dark side (sweep 1)');
  eq([45, 90, 135, 225, 270, 315].map(e => M.litOnRight(e, false)), [true, true, true, false, false, false], 'Northern Hemisphere: waxing lit on the right, waning on the left');
  eq([45, 270].map(e => M.litOnRight(e, true)), [false, true], 'Southern Hemisphere: the other way round');

  // the tides (WS16): the two waves add at new and full moon and work against each other at the quarters
  ok(near(M.TIDE_MOON_PERIOD, 12.42, 1e-9) && near(M.TIDE_SUN_PERIOD, 12, 1e-9), 'periods 12.42 h (Moon) and 12.00 h (Sun)');
  ok(near(M.TIDE_MOON_AMP, 1, 1e-9) && near(M.TIDE_SUN_AMP, 0.46, 1e-9), 'amplitudes 1 m and 0.46 m');
  ok(near(M.tideHeight(12, 0), 1.46, 1e-9) && near(M.tideHeight(12, 180), 1.46, 1e-9), 'at noon at new moon and full moon the waves add: 1.46 m');
  ok(near(M.tideHeight(12, 90), -0.54, 1e-9) && near(M.tideHeight(12, 270), -0.54, 1e-9), 'at noon at the quarters they work against each other: -0.54 m');
  ok(near(Math.abs(M.tideHeight(12, 0)) / Math.abs(M.tideHeight(12, 90)), 1.46 / 0.54, 1e-9), 'spring size / neap size is 1.46 / 0.54');
  ok(near(M.tideMoon(12, 0) + M.tideSun(12), M.tideHeight(12, 0), 1e-12), 'the height is the Moon part plus the Sun part');
  ok(near(M.tideHeight(5, 33), M.tideHeight(5, 33 + 360), 1e-9), 'e wraps');
  // two maxima of the Moon's wave in every 24.84 hours, from any start and any e
  [0, 50, 135, 271].forEach(e => [0, 3.3, 11.1].forEach(t0 => {
    let n = 0;
    for (let t = t0; t < t0 + 24.84; t += 0.01) { const y0 = M.tideMoon(t - 0.01, e), y1 = M.tideMoon(t, e), y2 = M.tideMoon(t + 0.01, e); if (y1 > y0 && y1 >= y2) n++; }
    eq(n, 2, `the Moon's wave has two maxima in 24.84 h (e ${e}, from ${t0})`);
  }));
  // and the whole curve has about one maximum every 12.42 h over ten days
  [0, 90, 200].forEach(e => {
    let n = 0;
    for (let t = -120; t < 120; t += 0.01) { const y0 = M.tideHeight(t - 0.01, e), y1 = M.tideHeight(t, e), y2 = M.tideHeight(t + 0.01, e); if (y1 > y0 && y1 >= y2) n++; }
    ok(Math.abs(n - 240 / 12.42) <= 1.01, `about 240 / 12.42 = 19 highs in 10 days (${n}) at e ${e}`);
  });
  // the kinds: within 30 degrees of 0/180 is spring, of 90/270 neap, the rest between
  eq([0, 29, 30, 31, 59, 60, 89, 120, 121, 149, 150, 180, 210, 211, 240, 270, 330, 331, 359, 360].map(M.tideKind),
    ['spring', 'spring', 'spring', 'between', 'between', 'neap', 'neap', 'neap', 'between', 'between', 'spring', 'spring', 'spring', 'between', 'neap', 'neap', 'spring', 'spring', 'spring', 'spring'],
    'spring, neap and between by the angle');
  eq([0, 45, 90, 135, 180, 225, 270, 315].map(M.tideLabel), ['Spring tides', 'In between', 'Neap tides', 'In between', 'Spring tides', 'In between', 'Neap tides', 'In between'], 'the labels every 45 degrees');
  let spring = 0, neap = 0, between = 0;
  for (let e = 0; e < 360; e++) { const k = M.tideKind(e); if (k === 'spring') spring++; else if (k === 'neap') neap++; else between++; }
  eq([spring, neap, between], [122, 122, 116], 'degrees of each kind over a whole month, one degree at a time');
  // the range: spring is big, neap is small, in between is between
  const dSpring = M.tideDay(0), dNeap = M.tideDay(90), dMid = M.tideDay(45);
  ok(near(dSpring.range, 2.918, 0.1) && near(dNeap.range, 1.085, 0.1), `day range: spring ${dSpring.range}, neap ${dNeap.range}`);
  // the range is the difference of the two heights AS SHOWN (one decimal), at every angle, so the page never contradicts itself
  let rangeBad = 0;
  for (let e = 0; e < 360; e += STEP) {
    const d = M.tideDay(e), shown = x => Math.round(x * 10) / 10;
    if (Math.abs(d.range - (shown(d.highest.h) - shown(d.lowest.h))) > 1e-9) rangeBad++;
    const a = M.meters(d.highest.h), b = M.meters(d.lowest.h);
    const num = t => parseFloat(t.replace('\u2212', '-'));
    if (Math.abs(num(M.meters(d.range)) - (num(a) - num(b))) > 1e-9) rangeBad++;
  }
  eq(rangeBad, 0, 'the range shown is the shown highest high minus the shown lowest low');
  // THE DAY RUNS FROM 3 A.M. TO 3 A.M.: two highs and two lows at new, full and both quarter moons, and the curve is on its way at both edges
  eq(M.DAY_START, 3, 'the day starts at 3 a.m.');
  [0, 90, 180, 270].forEach(e => {
    const d = M.tideDay(e);
    eq([d.highs.length, d.lows.length], [2, 2], `e ${e}: two highs and two lows in the 3 a.m. to 3 a.m. day`);
    const slope = t => Math.abs(M.tideHeight(t + 0.01, e) - M.tideHeight(t - 0.01, e)) / 0.02;
    ok(slope(3) > 0.15 && slope(27) > 0.15, `e ${e}: the curve is on its way at both edges (${slope(3).toFixed(2)}, ${slope(27).toFixed(2)} m per hour)`);
  });
  ok(M.tideDay(0).highs.some(p => p.t > 24) && /after midnight/.test(M.tideTimesWords(M.tideDay(0), 'high')), 'a time in the small hours says "after midnight"');
  eq([3, 9, 15, 21, 27, 24, 12].map(M.clockShort), ['3 am', '9 am', '3 pm', '9 pm', '3 am', '12 am', '12 pm'], 'the axis clock times');
  ok(/same line \(or nearly\)/.test(M.tideWhy(10)) && /right angles \(or nearly\)/.test(M.tideWhy(80)) && /neither along one line nor at right angles/.test(M.tideWhy(45)), 'the why for each kind, with the nearly');
  ok(dMid.range < dSpring.range && dMid.range > dNeap.range, 'the range in between is between');
  ok(M.tideDay(180).range > M.tideDay(135).range && M.tideDay(135).range > M.tideDay(90).range, 'the range grows from the quarter to full moon');
  // highs and lows are found from the curve: against a fine scan (two-second steps) to the minute
  let worst = 0, events = 0, mismatchCount = 0;
  for (let e = 0; e < 360; e += full ? 7 : 31) {
    const x = M.tideExtremes(e);
    const all = x.highs.map(p => ({ p, sign: 1 })).concat(x.lows.map(p => ({ p, sign: -1 })));
    all.forEach(({ p, sign }) => {
      let best = p.t - 0.5, bestY = -Infinity;
      for (let t = p.t - 0.5; t <= p.t + 0.5; t += 1 / 1800) { const y = sign * M.tideHeight(t, e); if (y > bestY) { bestY = y; best = t; } }
      worst = Math.max(worst, Math.abs(best - p.t) * 3600);
      events++;
    });
    // and no extreme is missed or invented: count the local maxima and minima of a fine scan inside the day
    let fine = 0;
    for (let t = 3 + 1 / 360; t < 27 - 1 / 360; t += 1 / 360) {
      const y0 = M.tideHeight(t - 1 / 360, e), y1 = M.tideHeight(t, e), y2 = M.tideHeight(t + 1 / 360, e);
      if ((y1 > y0 && y1 >= y2) || (y1 < y0 && y1 <= y2)) fine++;
    }
    if (Math.abs(fine - (x.highs.length + x.lows.length)) > 1) mismatchCount++;
    x.highs.concat(x.lows).forEach(p => { if (!Number.isInteger(p.min) || p.min < 180 || p.min >= 1620) bad.push('a time is a whole minute inside the 3 a.m. to 3 a.m. day'); });
  }
  ok(worst <= 31, `every high and low is within half a minute of a ten-second... two-second scan (worst ${worst.toFixed(1)} s over ${events})`);
  eq(mismatchCount, 0, 'the fine scan finds the same number of highs and lows');
  // usually two highs and two lows; some days hold only three; never fewer or more
  const counts = {};
  for (let e = 0; e < 360; e += STEP) { const d = M.tideDay(e); const key = d.highs.length + 'h' + d.lows.length + 'l'; counts[key] = (counts[key] || 0) + 1; }
  if (full) {
    eq(Object.keys(counts).sort(), ['1h2l', '2h1l', '2h2l'], 'a day holds two highs and two lows, or three of the four, never another count');
    ok(counts['2h2l'] > 300 && counts['1h2l'] > 0 && counts['2h1l'] > 0, 'two and two is usual (' + counts['2h2l'] + ' of 360), the three-tide days exist');
  } else ok(Object.keys(counts).every(k => ['1h2l', '2h1l', '2h2l'].indexOf(k) >= 0), 'no other count of tides in a day');
  // highs alternate with lows, and the highs are higher than the lows
  for (let e = 0; e < 360; e += full ? 5 : 23) {
    const x = M.tideDay(e);
    const seq = x.highs.map(p => [p.min, 'H']).concat(x.lows.map(p => [p.min, 'L'])).sort((a, b) => a[0] - b[0]).map(a => a[1]).join('');
    ok(/^(HL)+H?$|^(LH)+L?$/.test(seq), `highs and lows alternate (e ${e}: ${seq})`);
    ok(x.highs.every(p => p.h > 0) && x.lows.every(p => p.h < 0), `highs are above the middle and lows below it (e ${e})`);
  }
  // the words are true on a three-tide day
  const findE = f => { for (let e = 0; e < 360; e++) if (f(M.tideDay(e))) return e; return -1; };
  const one = M.tideDay(findE(d => d.highs.length === 1));
  ok(one.highs.length === 1 && /Only one high tide falls in these 24 hours/.test(M.tideTimesWords(one, 'high')) && !/Only one/.test(M.tideTimesWords(one, 'low')), 'the words name the day with one high: ' + M.tideTimesWords(one, 'high'));
  const oneLow = M.tideDay(findE(d => d.lows.length === 1));
  ok(oneLow.lows.length === 1 && /Only one low tide falls/.test(M.tideTimesWords(oneLow, 'low')) && !/Only one/.test(M.tideTimesWords(oneLow, 'high')), 'and the day with one low');
  ok(!/Only one/.test(M.tideTimesWords(M.tideDay(45), 'high') + M.tideTimesWords(M.tideDay(45), 'low')), 'and say nothing of the sort on a day of four');
  // high tide is about 50 minutes later each day
  {
    let lags = [], missing = 0;
    (full ? [0, 37, 100, 211] : [0]).forEach(start => {
      for (let d = 0; d < 30; d++) {
        const a = M.tideExtremes((start + d * M.E_PER_DAY) % 360).highs, b = M.tideExtremes((start + (d + 1) * M.E_PER_DAY) % 360).highs;
        let found = 0;
        a.forEach(p => b.forEach(q => { const lag = ((q.min - p.min) % 1440 + 1440) % 1440; if (lag < 240) { lags.push(lag); found++; } }));
        if (!found) missing++;
      }
    });
    const mean = lags.reduce((s, x) => s + x, 0) / lags.length;
    ok(near(mean, 50, 3), `a high tide comes about 50 minutes later each day on average (${mean.toFixed(1)})`);
    ok(Math.min.apply(null, lags) >= 30 && Math.max.apply(null, lags) <= 100, `and any one day's lag is between 30 and 100 minutes (${Math.min.apply(null, lags)} to ${Math.max.apply(null, lags)})`);
    eq(missing, 0, 'every day has a high to compare with the next day\'s');
    ok(near(M.E_PER_DAY / 15 * 60, 48.8, 0.1), 'the Moon rises 48.8 minutes later each day, the same lag the page already shows');
  }
  // the words of each kind
  eq([45, 135, 225, 315].map(e => /shrinking toward neap/.test(M.tideKindWords(e)) ? 'shrinking' : /growing toward spring/.test(M.tideKindWords(e)) ? 'growing' : '?'),
    ['shrinking', 'growing', 'shrinking', 'growing'], 'in between: the range shrinks after new and full moon, grows after the quarters');
  ok(/nothing to do with the season/.test(M.tideKindWords(0)) && /range between high and low is big/.test(M.tideKindWords(180)), 'spring tides: not the season, the range is big');
  ok(/range between high and low is small/.test(M.tideKindWords(90)) && !/season/.test(M.tideKindWords(270)), 'neap tides: the range is small');
  // the water is an OVAL: the outline is convex at every angle of the Moon, for the sum and for each part alone, and stays out of Earth's disc
  {
    let minConv = Infinity, minR = Infinity;
    const conv = fn => { let m = Infinity; for (let a = 0; a < 360; a += 1) { const h = 0.01, r = fn(a), r1 = (fn(a + h) - fn(a - h)) / (2 * h * Math.PI / 180), r2 = (fn(a + h) - 2 * r + fn(a - h)) / Math.pow(h * Math.PI / 180, 2); m = Math.min(m, r * r + 2 * r1 * r1 - r * r2); } return m; };
    for (let e = 0; e < 360; e++) {
      minConv = Math.min(minConv, conv(a => M.bulgeFactor(a, e)), conv(a => M.bulgeMoonOnly(a, e)), conv(a => M.bulgeSunOnly(a)));
      for (let a = 0; a < 360; a += 3) minR = Math.min(minR, M.bulgeFactor(a, e));
    }
    ok(minConv > 0, `the outline is convex at 360 angles (least ${minConv.toFixed(4)})`);
    ok(minR > 0.7, `the water never comes near Earth's disc (least radius ${minR.toFixed(3)} of its mean)`);
    ok(M.BULGE_MOON + M.BULGE_SUN < 0.2, 'the two bulges together stay under 0.2, the limit of an oval');
    [0, 40, 90, 130, 180, 250].forEach(e => {
      let top = 0, topA = 0;
      for (let a = 0; a < 180; a += 0.25) { const f = M.bulgeFactor(a, e); if (f > top) { top = f; topA = a; } }
      const want = Math.atan2(M.BULGE_MOON * Math.sin(2 * e * Math.PI / 180), M.BULGE_SUN + M.BULGE_MOON * Math.cos(2 * e * Math.PI / 180)) / 2 * 180 / Math.PI;
      ok(Math.abs((((topA - want) % 180) + 270) % 180 - 90) < 0.6, `e ${e}: the long axis is where the sum of the two cos 2 terms puts it (${topA} vs ${want.toFixed(1)})`);
    });
  }
  // the bulges: the long axis lies on the Moon's line when the Sun is on it, and between when not
  ok(near(M.bulgeFactor(0, 0), 1 + M.BULGE_MOON + M.BULGE_SUN, 1e-9) && near(M.bulgeFactor(180, 0), M.bulgeFactor(0, 0), 1e-9), 'both sides bulge the same: new moon, the pull of both on one line');
  ok(near(M.bulgeFactor(90, 0), 1 - M.BULGE_MOON - M.BULGE_SUN, 1e-9), 'and the water is lowest at right angles to that line');
  ok(near(M.BULGE_SUN / M.BULGE_MOON, 0.46, 1e-6), 'the Sun\'s bulge is 0.46 of the Moon\'s');
  {
    let top = 0, topA = 0;
    for (let a = 0; a < 180; a += 0.5) { const f = M.bulgeFactor(a, 45); if (f > top) { top = f; topA = a; } }
    ok(topA > 22.5 && topA < 45, `with the Moon at 45 the long axis lies between the Sun's line (0) and the Moon's (45), nearer the Moon's: ${topA}`);
  }
  ok(M.bulgeFactor(0, 90) < M.bulgeFactor(90, 90) && M.bulgeSunOnly(0) > M.bulgeSunOnly(90), 'the Moon\'s bulge is the bigger one at a quarter');
  ok(M.meters(-0.04) === '0.0 m' && M.meters(1.46) === '1.5 m' && M.meters(-1.46) === '−1.5 m', 'heights as words');

  return bad;
}

let failed = 0;
const bad = check(load(), true);
if (bad.length) { failed++; console.log('FAIL the real file:'); bad.forEach(b => console.log('  ' + b)); }

/* each mutant breaks one rule; the checks must catch it */
const MUTANTS = [
  ['k uses + cos', s => s.replace('(1 - Math.cos(wrap360(e) * RAD)) / 2', '(1 + Math.cos(wrap360(e) * RAD)) / 2')],
  ['bins not centred', s => s.replace('(wrap360(e) + 22.5) / 45', 'wrap360(e) / 45')],
  ['names out of order', s => s.replace("'Waxing gibbous',\n    'Full moon'", "'Full moon',\n    'Waxing gibbous'")],
  ['wrong month', s => s.replace('var SYNODIC_DAYS = 29.530589;', 'var SYNODIC_DAYS = 27.321661;')],
  ['moonrise 6 h late', s => s.replace('return tidy(6 + wrap360(e) / 15);', 'return tidy(12 + wrap360(e) / 15);')],
  ['set 11 h after rise', s => s.replace('moonrise(e) + 12', 'moonrise(e) + 11')],
  ['node distance mod 360', s => s.replace('var x = wrap(Number(e) - Number(nu), 180);', 'var x = wrap(Number(e) - Number(nu), 360);')],
  ['solar limit 12', s => s.replace('var SOLAR_NODE_LIMIT = 17;', 'var SOLAR_NODE_LIMIT = 12;')],
  ['lunar limit 17', s => s.replace('var LUNAR_NODE_LIMIT = 12;', 'var LUNAR_NODE_LIMIT = 17;')],
  ['tilt ignored', s => s.replace("if (!tilted || d <= SOLAR_NODE_LIMIT) out.kind = 'solar';", "out.kind = 'solar';")],
  ['flat orbit ignored', s => s.replace("if (!tilted || d <= LUNAR_NODE_LIMIT) out.kind = 'lunar';", "if (d <= LUNAR_NODE_LIMIT) out.kind = 'lunar';")],
  ['window too wide', s => s.replace('var SYZYGY_WINDOW = 1.5;', 'var SYZYGY_WINDOW = 5;')],
  ['height uses cos', s => s.replace('TILT * Math.sin((Number(e) - Number(nu)) * RAD)', 'TILT * Math.cos((Number(e) - Number(nu)) * RAD)')],
  ['node turns forwards', s => s.replace('var NU_PER_DAY = -360 / ECLIPSE_YEAR_DAYS;', 'var NU_PER_DAY = 360 / ECLIPSE_YEAR_DAYS;')],
  ['eclipse year a year', s => s.replace('var ECLIPSE_YEAR_DAYS = 346.62;', 'var ECLIPSE_YEAR_DAYS = 365.25;')],
  ['snap 5', s => s.replace('var SNAP = 3;', 'var SNAP = 5;')],
  ['sweep flipped', s => s.replace('var s = c > 0 ? 0 : 1;', 'var s = c > 0 ? 1 : 0;')],
  ['lit side ignores the hemisphere', s => s.replace('return waxing(x) !== !!southern;', 'return waxing(x);')],
  ['moon wave 12 h', s => s.replace('var TIDE_MOON_PERIOD = 12.42;', 'var TIDE_MOON_PERIOD = 12;')],
  ['sun wave too big', s => s.replace('var TIDE_SUN_AMP = 0.46;', 'var TIDE_SUN_AMP = 0.9;')],
  ['phase sign flipped (cancels at new moon)', s => s.replace('- 2 * wrap360(e)) * RAD);', '+ 2 * wrap360(e) + 180) * RAD);')],
  ['phase uses e, not 2 e', s => s.replace('- 2 * wrap360(e)) * RAD);', '- wrap360(e)) * RAD);')],
  ['spring and neap swapped', s => s.replace("return 'spring';\n    if (gap(x, 90)", "return 'neap';\n    if (gap(x, 90)")],
  ['neap window 45', s => s.replace('var TIDE_WITHIN = 30;', 'var TIDE_WITHIN = 45;')],
  ['highs from a second formula', s => s.replace('var min = Math.round((a + b) / 2 * 60);', 'var min = Math.round((a + b) / 2 * 60) + 7;')],
  ['keeps tomorrow\'s tides', s => s.replace('if (min < DAY_START * 60 || min >= (DAY_START + 24) * 60) continue;', '')],
  ['day from midnight', s => s.replace('var DAY_START = 3;', 'var DAY_START = 0;')],
  ['bulge too big for an oval', s => s.replace('var BULGE_MOON = 0.135;', 'var BULGE_MOON = 0.28;')],
  ['range from unrounded heights', s => s.replace('Math.round(best.h * 10) / 10 - Math.round(worst.h * 10) / 10', 'best.h - worst.h')],
  ['no one-high words', s => s.replace("' tide falls in these 24 hours;", "' tide falls;")],
  ['bulge on one side only', s => s.replace('BULGE_MOON * Math.cos(2 * (Number(a) - Number(e)) * RAD) + BULGE_SUN * Math.cos(2 * Number(a) * RAD)', 'BULGE_MOON * Math.cos((Number(a) - Number(e)) * RAD) + BULGE_SUN * Math.cos(Number(a) * RAD)')],
  ['growing backwards', s => s.replace('return (x >= 90 && x < 180) || x >= 270;', 'return (x >= 0 && x < 90) || (x >= 180 && x < 270);')],
  ['noon as 12:00 p.m.', s => s.replace("if (mins === 12 * 60) return '12:00 noon';", '')],
];
let caught = 0;
for (const [name, mutate] of MUTANTS) {
  let res;
  try { res = check(load(mutate)); } catch (e) {
    if (/changed nothing/.test(e.message)) { failed++; console.log('FAIL mutant changed nothing: ' + name); continue; }
    res = ['threw: ' + e.message];
  }
  if (res.length) caught++;
  else { failed++; console.log('FAIL mutant not caught: ' + name); }
}

console.log(failed ? `mp-model.test: FAILED (${bad.length} on the real file, ${MUTANTS.length - caught} mutants missed)`
  : `mp-model.test: all checks pass, ${caught} of ${MUTANTS.length} mutants caught`);
process.exit(failed ? 1 : 0);
