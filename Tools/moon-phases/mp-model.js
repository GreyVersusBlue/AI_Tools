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
   round numbers inside the real ranges. */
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

  var api = {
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
