/* mp-model.js — the Moon's phase and eclipse arithmetic for 102 Moon Phases &
   Eclipses (improvement list S02, AI-125). `window.MoonModel`. Pure: no DOM,
   no storage, no clock. Held by Tools/moon-phases/test/mp-model.test.mjs.

   THE ANGLES. `e` (elongation) is the angle at Earth from the Sun to the Moon,
   0 to 360, counter-clockwise seen from above the North Pole: 0 new, 90 first
   quarter, 180 full, 270 third quarter. `nu` is where the Moon's orbit crosses
   the Earth-Sun plane (the node line), measured the same way, 0 to 180 (a line
   has two ends, nu and nu + 180).

   THE SIMPLIFICATIONS, each named where it is used: sunlight arrives in
   parallel rays (the Sun is about 390 times farther than the Moon, so the
   error is a fraction of a degree); the orbit is a circle; moonrise is for an
   observer at a middle latitude at an equinox, when the Sun rises at 6:00 and
   sets at 18:00; an eclipse is "possible" inside the limits below, which are
   round numbers inside the real ranges.

   THE TIDES (the Tides view, WS16, AI-495). An EQUILIBRIUM model with no coastline: the height of
   the water at one invented harbour, Gull Harbor, over one day, as the sum of two waves. The
   Moon's part has a period of 12.42 hours and an amplitude of 1 metre (a 2 metre range by itself);
   the Sun's part has a period of 12.00 hours and an amplitude of 0.46 metre (the Sun's pull on the
   water is about 46 percent of the Moon's). Both are on the local solar clock, noon being the Sun
   overhead. `e` is the Moon's elongation AT NOON. It is NOT held still through the day: the Moon
   goes on round its orbit, about 12 degrees in a day, and that is exactly why the Moon's wave takes
   12.42 hours and not 12 (the Moon's hour angle grows 15 degrees an hour less half a degree). So the
   picture, the graph, the readout and the words all use e = the angle at noon, and the 12.42 in the
   Moon's wave carries the drift; nothing moves the Moon a second time. The Moon's wave is
   cos(360 (t - 12) / 12.42 - 2 e) and the Sun's is 0.46 cos(360 (t - 12) / 12): they add at noon
   at new moon (e 0) and at full moon (e 180), and work against each other at both quarters (e 90,
   270). Over a day the Moon's wave slips about 24 degrees against the Sun's, so a day is not
   exactly its noon. High and low tides are FOUND from the curve (every minute scanned, then
   refined), never from a second formula. The simplifications: no coast, no depth, no friction;
   real tides differ from place to place. */
(function (root) {
  'use strict';

  /* ── the constants, each with the value it stands for ── */
  var SYNODIC_DAYS = 29.530589;    // mean synodic month, new moon to new moon (days)
  var ECLIPSE_YEAR_DAYS = 346.62;  // the Sun's return to the same node (days); eclipse seasons
                                   // come every half of it, 173.31 days
  var TILT = 5.145;                // inclination of the Moon's orbit to the ecliptic (degrees)
  var SOLAR_NODE_LIMIT = 17;       // a solar eclipse needs new moon within about 15.4 to 18.5
                                   // degrees of a node; 17 is used
  var LUNAR_NODE_LIMIT = 12;       // a lunar eclipse needs full moon within about 12 degrees of a node
  var SYZYGY_WINDOW = 1.5;         // how close (degrees) to exactly new or full counts as "at" it
  var SNAP = 3;                    // a drag snaps to a multiple of 45 within this many degrees

  var NAMES = ['New moon', 'Waxing crescent', 'First quarter', 'Waxing gibbous',
    'Full moon', 'Waning gibbous', 'Third quarter', 'Waning crescent'];

  var RAD = Math.PI / 180;

  /* An angle put into 0 (inclusive) to 360 (exclusive). */
  function wrap360(a) {
    var x = Number(a) % 360;
    if (x < 0) x += 360;
    return x === 360 ? 0 : x;
  }
  /* The shortest way round between two angles, 0 to 180. */
  function gap(a, b) {
    var d = Math.abs(wrap360(a) - wrap360(b));
    return d > 180 ? 360 - d : d;
  }
  function tidy(v) { return Math.round(v * 1e9) / 1e9; }

  /* The fraction of the Moon's disc we see lit: (1 - cos e) / 2, parallel sunlight. */
  function litFraction(e) {
    return tidy((1 - Math.cos(wrap360(e) * RAD)) / 2);
  }

  /* Eight names, each a 45-degree bin centred on 0, 45, ... 315 (new is 337.5 to 22.5). */
  function phaseIndex(e) {
    return Math.floor((wrap360(e) + 22.5) / 45) % 8;
  }
  function phaseName(e) { return NAMES[phaseIndex(e)]; }

  /* Waxing: lit part growing, between new and full. */
  function waxing(e) { var x = wrap360(e); return x > 0 && x < 180; }

  function dayOfCycle(e) { return tidy(wrap360(e) / 360 * SYNODIC_DAYS); }

  /* Moonrise in hours after midnight, 6 to 30 (the Moon rises 6 + e / 15: about
     50 minutes later each day). Set is 12 hours after rise. clockOf() turns
     either into a time of day. */
  function moonrise(e) { return tidy(6 + wrap360(e) / 15); }
  function moonset(e) { return tidy(moonrise(e) + 12); }

  /* "6:00 a.m.", "12:00 noon", "12:00 midnight", "6:04 p.m." */
  function clockOf(hours) {
    var mins = Math.round(wrap(hours, 24) * 60) % (24 * 60);
    var h = Math.floor(mins / 60), m = mins % 60;
    var mm = (m < 10 ? '0' : '') + m;
    if (mins === 0) return '12:00 midnight';
    if (mins === 12 * 60) return '12:00 noon';
    var h12 = h % 12 === 0 ? 12 : h % 12;
    return h12 + ':' + mm + (h < 12 ? ' a.m.' : ' p.m.');
  }
  function wrap(v, n) { var x = v % n; return x < 0 ? x + n : x; }

  /* Distance in degrees from the Moon to the nearer node: of (e - nu) to the
     nearest multiple of 180. */
  function nodeDistance(e, nu) {
    var x = wrap(Number(e) - Number(nu), 180);
    return tidy(Math.min(x, 180 - x));
  }

  /* The Moon's height above the Earth-Sun plane (ecliptic latitude), in degrees:
     tilt * sin(e - nu). With tilt off it is 0 everywhere. */
  function height(e, nu, tilted) {
    if (!tilted) return 0;
    return tidy(TILT * Math.sin((Number(e) - Number(nu)) * RAD));
  }

  /* What happens at this setup: { kind: 'solar' | 'lunar' | 'none',
     at: 'new' | 'full' | null, nodeDistance, height, limit }. */
  function eclipse(e, nu, tilted) {
    var atNew = gap(e, 0) <= SYZYGY_WINDOW;
    var atFull = gap(e, 180) <= SYZYGY_WINDOW;
    var d = nodeDistance(e, nu);
    var h = height(e, nu, tilted);
    var out = { kind: 'none', at: atNew ? 'new' : atFull ? 'full' : null, nodeDistance: d, height: h, limit: null };
    if (atNew) {
      out.limit = SOLAR_NODE_LIMIT;
      if (!tilted || d <= SOLAR_NODE_LIMIT) out.kind = 'solar';
    } else if (atFull) {
      out.limit = LUNAR_NODE_LIMIT;
      if (!tilted || d <= LUNAR_NODE_LIMIT) out.kind = 'lunar';
    }
    return out;
  }

  /* Time passing: the Moon goes round once a synodic month, and the node line
     turns backwards (seen with the Sun held still) once an eclipse year. */
  var E_PER_DAY = 360 / SYNODIC_DAYS;
  var NU_PER_DAY = -360 / ECLIPSE_YEAR_DAYS;
  function advance(state, days) {
    return {
      e: tidy(wrap360(state.e + E_PER_DAY * days)),
      nu: tidy(wrap(state.nu + NU_PER_DAY * days, 180)),
      tilted: !!state.tilted
    };
  }

  /* A drag snaps to 0, 45, ... 315 within SNAP degrees; otherwise whole degrees. */
  function snap(e) {
    var x = wrap360(e);
    var k = Math.round(x / 45) * 45;
    if (Math.abs(x - k) <= SNAP) return wrap360(k);
    return wrap360(Math.round(x));
  }

  /* The next new or full moon strictly after e: 180 from anything in 0 to 179, else 0. */
  function nextSyzygy(e) {
    var x = wrap360(e);
    return x < 180 - 1e-9 ? 180 : 0;
  }

  /* The sky view's lit shape, for a disc of radius r centred on 0,0, with the lit
     limb on the right: the right semicircle, then back along a half-ellipse whose
     x radius is |cos e| * r (0 at the quarters: a straight terminator). The page
     mirrors it when litOnRight() is false. */
  function litPath(e, r) {
    var c = Math.cos(wrap360(e) * RAD);
    var rx = tidy(Math.abs(c) * r);
    var s = c > 0 ? 0 : 1;
    var f = function (v) { return String(tidy(v)); };
    return {
      d: 'M0,' + f(-r) + ' A' + f(r) + ' ' + f(r) + ' 0 0 1 0,' + f(r) + ' A' + f(rx) + ' ' + f(r) + ' 0 0 ' + s + ' 0,' + f(-r),
      rx: rx
    };
  }
  /* The lit limb is on the right when (waxing and northern) or (waning and southern). */
  function litOnRight(e, southern) {
    var x = wrap360(e);
    if (x === 0 || x === 180) return !southern;   // new or full: no side to choose; draw as waxing
    return waxing(x) !== !!southern;
  }

  /* ── the tides (the Tides view, WS16): see THE TIDES in the header ── */
  var TIDE_MOON_PERIOD = 12.42;   // hours: the Moon's wave (half a lunar day of 24.84 hours)
  var TIDE_SUN_PERIOD = 12;       // hours: the Sun's wave (half a day)
  var TIDE_MOON_AMP = 1;          // meters: the Moon's wave alone has a 2 m range
  var TIDE_SUN_AMP = 0.46;        // meters: the Sun's pull is about 46 percent of the Moon's
  var DAY_START = 3;              // the day shown runs from 3 a.m. to 3 a.m.
  var TIDE_WITHIN = 30;           // degrees: within this of 0/180 is spring, of 90/270 is neap
  var BULGE_MOON = 0.135;         // the drawn bulge: the Moon's, as a fraction of the water's radius (exaggerated). Water stretched by a tide is an OVAL:
                                  // r = 1 + a cos 2(angle) is convex while a <= 0.2, so the two bulges together stay under 0.2
  var BULGE_SUN = tidy(BULGE_MOON * TIDE_SUN_AMP / TIDE_MOON_AMP);   // the Sun's, in the same proportion as the waves

  /* The Moon's part of the height (meters) t hours after midnight, with e the Moon's angle at noon. */
  function tideMoon(t, e) {
    return TIDE_MOON_AMP * Math.cos((360 * (Number(t) - 12) / TIDE_MOON_PERIOD - 2 * wrap360(e)) * RAD);
  }
  /* The Sun's part. */
  function tideSun(t) {
    return TIDE_SUN_AMP * Math.cos(360 * (Number(t) - 12) / TIDE_SUN_PERIOD * RAD);
  }
  /* The height of the water (meters above the middle level) at hour t, 0 to 24, on a day when the Moon is at e at noon. */
  function tideHeight(t, e) { return tideMoon(t, e) + tideSun(t); }

  /* 'spring' within 30 degrees of new or full, 'neap' within 30 of a quarter, else 'between'. */
  function tideKind(e) {
    var x = wrap360(e);
    if (gap(x, 0) <= TIDE_WITHIN + 1e-9 || gap(x, 180) <= TIDE_WITHIN + 1e-9) return 'spring';
    if (gap(x, 90) <= TIDE_WITHIN + 1e-9 || gap(x, 270) <= TIDE_WITHIN + 1e-9) return 'neap';
    return 'between';
  }
  var TIDE_LABELS = { spring: 'Spring tides', neap: 'Neap tides', between: 'In between' };
  function tideLabel(e) { return TIDE_LABELS[tideKind(e)]; }
  /* For 'between': is the range growing toward spring (true) or shrinking toward neap (false)? The Moon
     goes round e 0, 90, 180, 270: the range falls from new to first quarter, rises to full, falls to the third
     quarter and rises back to new. */
  function tideGrowing(e) {
    var x = wrap360(e);
    return (x >= 90 && x < 180) || x >= 270;
  }

  /* THE DAY RUNS FROM 3 A.M. TO 3 A.M. (DAY_START 3, 24 hours; the Moon's noon position e unchanged), so that at new, full
     and both quarter moons it holds two highs and two lows and the curve is on its way at both edges. Times after midnight
     (24 up to 27) are the small hours of the next morning.
     The day's highs and lows, FOUND FROM THE CURVE: the height is read every minute from an hour before the day starts
     to an hour after it ends, a local top or bottom is refined by a ternary search on tideHeight itself, and the time is
     rounded to the minute. Only the ones from 3:00 up to (not including) 27:00 are kept. Each is
     { min, t, h }: minutes after midnight (up to 1620: 3 a.m. the next morning), hours after midnight, meters at that minute. Usually two of each; on
     some days the day holds only three of the four (the fourth falls just before or just after midnight). */
  function tideExtremes(e) {
    var lo = DAY_START - 1, n = 26 * 60, ys = [], i;
    for (i = 0; i <= n; i++) ys.push(tideHeight(lo + i / 60, e));
    var highs = [], lows = [];
    for (i = 1; i < n; i++) {
      var top = ys[i] > ys[i - 1] && ys[i] >= ys[i + 1];
      var bottom = ys[i] < ys[i - 1] && ys[i] <= ys[i + 1];
      if (!top && !bottom) continue;
      var sign = top ? 1 : -1, a = lo + (i - 1) / 60, b = lo + (i + 1) / 60;
      for (var k = 0; k < 60; k++) {
        var m1 = a + (b - a) / 3, m2 = b - (b - a) / 3;
        if (sign * tideHeight(m1, e) < sign * tideHeight(m2, e)) a = m1; else b = m2;
      }
      var min = Math.round((a + b) / 2 * 60);
      if (min < DAY_START * 60 || min >= (DAY_START + 24) * 60) continue;
      (top ? highs : lows).push({ min: min, t: min / 60, h: tideHeight(min / 60, e) });
    }
    return { highs: highs, lows: lows };
  }

  /* The day in one object: the kind, the highs and lows, and the range from the highest high to the lowest low
     of the day's own list (null when the day has no high or no low, which does not happen). */
  function tideDay(e) {
    var x = tideExtremes(e);
    var best = null, worst = null;
    x.highs.forEach(function (p) { if (!best || p.h > best.h) best = p; });
    x.lows.forEach(function (p) { if (!worst || p.h < worst.h) worst = p; });
    return {
      kind: tideKind(e), label: tideLabel(e), highs: x.highs, lows: x.lows,
      highest: best, lowest: worst,
      /* the range is the difference of the two heights AS SHOWN (one place of decimals), so the page never contradicts itself */
      range: best && worst ? tidy(Math.round(best.h * 10) / 10 - Math.round(worst.h * 10) / 10) : null,
      count: x.highs.length + x.lows.length
    };
  }

  /* A whole hour as a short clock time for an axis: "3 am", "12 pm", "12 am" (hour 24 and over wrap). */
  function clockShort(h) {
    var x = Math.round(wrap(Number(h), 24));
    return (x % 12 === 0 ? 12 : x % 12) + (x < 12 ? ' am' : ' pm');
  }
  /* Height as words: "1.5 m" or "−1.5 m" (a real minus sign), one place of decimals, "0.0 m" never "-0.0 m". */
  function meters(h) {
    var r = Math.round(Number(h) * 10) / 10;
    if (r === 0) r = 0;
    return (r < 0 ? '−' : '') + Math.abs(r).toFixed(1) + ' m';
  }
  function tideList(list) {
    return list.map(function (p) { return clockOf(p.t) + (p.t > 24 ? ', after midnight' : '') + ' (' + meters(p.h) + ')'; }).join(', ');
  }
  /* What the day holds, as words that are true whatever the count: "2 high tides: …" and "2 low tides: …", and
     when one of them has only one, that the other falls in the next or the last day. */
  function tideTimesWords(day, which) {
    var list = which === 'high' ? day.highs : day.lows;
    var noun = which === 'high' ? 'high' : 'low';
    if (!list.length) return 'None today: it is just outside them.';
    var text = tideList(list);
    if (list.length === 1) text += '. Only one ' + noun + ' tide falls in these 24 hours; the other falls just outside these 24 hours.';
    return text;
  }
  /* The kind of day in a sentence. Spring tides are not about the season (said here once, short). */
  function tideKindWords(e) {
    var kind = tideKind(e);
    if (kind === 'spring') return 'Spring tides come at new moon and full moon, twice a month, in every season: it has nothing to do with the season spring. The Sun and the Moon stretch the water along the same line, or nearly, so the range between high and low is big.';
    if (kind === 'neap') return 'Neap tides come near the quarter moons. The Sun and the Moon stretch the water in directions at right angles, or nearly, so they work against each other and the range between high and low is small.';
    return tideGrowing(e)
      ? 'In between: the range between high and low is growing toward spring tides.'
      : 'In between: the range between high and low is shrinking toward neap tides.';
  }

  /* Why the range is what it is, for the key: the bulges add, work against each other, or partly do either. */
  function tideWhy(e) {
    var k = tideKind(e);
    if (k === 'spring') return 'The Sun\u2019s bulge and the Moon\u2019s bulge lie along the same line (or nearly), so they add: the water is stretched most, and the range between high and low is big.';
    if (k === 'neap') return 'The Sun\u2019s bulge and the Moon\u2019s bulge lie at right angles (or nearly), so they work against each other: the water is stretched least, and the range between high and low is small.';
    return 'The Sun\u2019s bulge and the Moon\u2019s bulge are neither along one line nor at right angles, so they only partly add: the range between high and low is in between, ' + (tideGrowing(e) ? 'growing toward spring tides.' : 'shrinking toward neap tides.');
  }
  /* How far the drawn water reaches from Earth's centre, as a fraction of its mean radius, in the direction a
     (degrees, counter-clockwise from the Sun, like e): a bulge on each side of the Moon's line and a smaller one
     on each side of the Sun's. The two add, so the long axis lies between the Moon's line and the Sun's when they
     are not along one line. Drawn exaggerated. */
  function bulgeFactor(a, e) {
    return 1 + BULGE_MOON * Math.cos(2 * (Number(a) - Number(e)) * RAD) + BULGE_SUN * Math.cos(2 * Number(a) * RAD);
  }
  function bulgeMoonOnly(a, e) { return 1 + BULGE_MOON * Math.cos(2 * (Number(a) - Number(e)) * RAD); }
  function bulgeSunOnly(a) { return 1 + BULGE_SUN * Math.cos(2 * Number(a) * RAD); }

  var api = {
    TIDE_MOON_PERIOD: TIDE_MOON_PERIOD, TIDE_SUN_PERIOD: TIDE_SUN_PERIOD, TIDE_MOON_AMP: TIDE_MOON_AMP, TIDE_SUN_AMP: TIDE_SUN_AMP,
    TIDE_WITHIN: TIDE_WITHIN, BULGE_MOON: BULGE_MOON, BULGE_SUN: BULGE_SUN,
    tideMoon: tideMoon, tideSun: tideSun, tideHeight: tideHeight, tideKind: tideKind, tideLabel: tideLabel, tideGrowing: tideGrowing,
    tideExtremes: tideExtremes, tideDay: tideDay, meters: meters, tideTimesWords: tideTimesWords, tideKindWords: tideKindWords, clockShort: clockShort, tideWhy: tideWhy, DAY_START: DAY_START,
    bulgeFactor: bulgeFactor, bulgeMoonOnly: bulgeMoonOnly, bulgeSunOnly: bulgeSunOnly,
    SYNODIC_DAYS: SYNODIC_DAYS, ECLIPSE_YEAR_DAYS: ECLIPSE_YEAR_DAYS, TILT: TILT,
    SOLAR_NODE_LIMIT: SOLAR_NODE_LIMIT, LUNAR_NODE_LIMIT: LUNAR_NODE_LIMIT,
    SYZYGY_WINDOW: SYZYGY_WINDOW, SNAP: SNAP, NAMES: NAMES.slice(),
    E_PER_DAY: E_PER_DAY, NU_PER_DAY: NU_PER_DAY,
    wrap360: wrap360, gap: gap,
    litFraction: litFraction, phaseIndex: phaseIndex, phaseName: phaseName, waxing: waxing,
    dayOfCycle: dayOfCycle, moonrise: moonrise, moonset: moonset, clockOf: clockOf,
    nodeDistance: nodeDistance, height: height, eclipse: eclipse,
    advance: advance, snap: snap, nextSyzygy: nextSyzygy,
    litPath: litPath, litOnRight: litOnRight
  };
  root.MoonModel = api;
})(typeof window !== 'undefined' ? window : globalThis);
