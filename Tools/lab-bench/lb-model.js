/* lb-model.js — BenchModel, the numbers behind 147 Virtual Lab Bench (improvement list S19, AI-245).

   Pure: no DOM, no storage, no clock, no Math.random. Every random reading comes from
   Grouping.rng (_shared/grouping.js, loaded first), seeded from the instrument, the ruler's
   start choice and the reading's seed, so "Reading #7" on the 100 mL cylinder is the same
   reading on every machine, on paper and on the projector.

   THE RULE FOR EVERY INSTRUMENT (the spec's): read to the smallest mark, then estimate one
   more digit, half a mark. So
     - every generated true value is a whole number of HALF divisions;
     - the best answer is the true value;
     - the accepted range is the true value plus or minus half the smallest division;
     - a value is written to the places of half a division (0.05 mL on the 10 mL cylinder
       is two places: 6.35 mL; 0.5 mL on the 100 mL cylinder is one: 62.5 mL).

   The instruments:
     cyl10   graduated cylinder, 0-10 mL, marks every 0.1 mL (numbered every 1, longer at 0.5)
     cyl25   0-25 mL, marks every 0.5 mL (numbered every 5, longer every 1)
     cyl50   0-50 mL, marks every 1 mL (numbered every 10, longer at 5)
     cyl100  0-100 mL, marks every 1 mL (numbered every 10, longer at 5)
     balance triple-beam: back beam 0-500 g in 100 g notches, middle beam 0-100 g in 10 g
             notches, front beam 0-10 g with 0.1 g marks (a sliding rider); the reading is the
             sum of the three riders, 0-610 g
     thermo  thermometer (a red alcohol column, never mercury), -20 to 110 C, marks every 1 C
     ruler   30 cm, marks every 1 mm (0.1 cm); the object starts at 0 or off zero, and the
             reading is end minus start

   GEOMETRY is what the drawing is made from, in drawing units (px of the 900x600 stage before
   any scaling): valueToGeometry gives it, geometryToValue reads it back, and the suite holds
   the round trip to 1e-9. For a cylinder it is the height above the 0 mark of the BOTTOM of
   the meniscus (the curve's lowest point, which is what is read) and of its TOP, where it
   climbs the glass (which is not); for the ruler the x of each end of the object; for the
   thermometer the height of the top of the column; for the balance the three riders, in grams.

   Plain global script (`window.BenchModel`), like the rest of the site's models. */
(function (global) {
  'use strict';

  var PX_PER_DIV = 20;      /* drawing px between two smallest marks, magnified */
  var MENISCUS = 18;        /* how far the curve climbs the glass, in px */

  var INSTRUMENTS = {
    cyl10: { id: 'cyl10', kind: 'cylinder', min: 0, max: 10, division: 0.1, unit: 'mL', unitWord: 'millilitre',
      label: 1, mid: 0.5, name: '10 mL graduated cylinder', aria: 'Graduated cylinder, 10 millilitre' },
    cyl25: { id: 'cyl25', kind: 'cylinder', min: 0, max: 25, division: 0.5, unit: 'mL', unitWord: 'millilitre',
      label: 5, mid: 1, name: '25 mL graduated cylinder', aria: 'Graduated cylinder, 25 millilitre' },
    cyl50: { id: 'cyl50', kind: 'cylinder', min: 0, max: 50, division: 1, unit: 'mL', unitWord: 'millilitre',
      label: 10, mid: 5, name: '50 mL graduated cylinder', aria: 'Graduated cylinder, 50 millilitre' },
    cyl100: { id: 'cyl100', kind: 'cylinder', min: 0, max: 100, division: 1, unit: 'mL', unitWord: 'millilitre',
      label: 10, mid: 5, name: '100 mL graduated cylinder', aria: 'Graduated cylinder, 100 millilitre' },
    balance: { id: 'balance', kind: 'balance', min: 0, max: 610, division: 0.1, unit: 'g', unitWord: 'gram',
      name: 'Triple-beam balance', aria: 'Triple-beam balance' },
    thermo: { id: 'thermo', kind: 'thermometer', min: -20, max: 110, division: 1, unit: '°C', unitWord: 'degree Celsius',
      label: 10, mid: 5, name: 'Thermometer', aria: 'Thermometer, degrees Celsius' },
    ruler: { id: 'ruler', kind: 'ruler', min: 0, max: 30, division: 0.1, unit: 'cm', unitWord: 'centimetre',
      label: 1, mid: 0.5, name: '30 cm ruler', aria: 'Ruler, 30 centimetre' }
  };
  var CYLINDERS = ['cyl10', 'cyl25', 'cyl50', 'cyl100'];

  var TIPS = {
    cylinder: 'Put your eye level with the liquid\'s surface, then read the bottom of the curved surface (the meniscus), not where it climbs the glass.',
    balance: 'Zero the balance first. Then move the largest rider first: the 100 g notches on the back beam, then the 10 g notches on the middle beam, then slide the front rider until the pointer rests at zero. Add the three riders.',
    thermometer: 'Keep the bulb in the liquid without touching the container, and wait for the liquid in the tube to stop moving. Then read with your eye level with the top of the column.',
    ruler: 'Start the object at the 0 mark, or subtract the starting mark from the ending mark. Keep your eye straight above the mark to avoid parallax.'
  };
  var RULE = 'Read to the smallest mark, then estimate one more digit: if the reading is halfway between two marks, add half a mark.';

  /* ── numbers ── */
  function inst(id) {
    var i = Object.prototype.hasOwnProperty.call(INSTRUMENTS, id) ? INSTRUMENTS[id] : null;
    if (!i) throw new Error('BenchModel: no instrument "' + id + '"');
    return i;
  }
  function placesOf(step) {
    var s = String(step), d = s.indexOf('.');
    return d < 0 ? 0 : s.length - d - 1;
  }
  /* places a value is written to: those of half a division */
  function places(id) { return placesOf(inst(id).division / 2); }
  function tidy(v, d) { return Number((+v).toFixed(d)); }
  function half(id) { return tidy(inst(id).division / 2, places(id) + 1); }

  function fmt(id, v) {
    var s = tidy(v, places(id)).toFixed(places(id));
    return s === '-0' || /^-0\.0*$/.test(s) ? s.slice(1) : s;
  }
  function fmtUnit(id, v) { return fmt(id, v) + ' ' + inst(id).unit; }

  /* the accepted range: the true value plus or minus half the smallest division */
  function accepted(id, v) {
    var h = inst(id).division / 2, d = places(id);
    return { lo: tidy(v - h, d), hi: tidy(v + h, d) };
  }
  function rangeText(id, v) {
    var r = accepted(id, v);
    return fmt(id, r.lo) + ' to ' + fmt(id, r.hi) + ' ' + inst(id).unit;
  }
  /* is a value someone read inside the accepted range (ends included)? */
  function inRange(id, v, read) {
    var r = accepted(id, v), x = tidy(read, places(id) + 2);
    return x >= r.lo - 1e-9 && x <= r.hi + 1e-9;
  }
  function divisionText(id) { var i = inst(id); return String(i.division) + ' ' + i.unit + (id === 'ruler' ? ' (1 mm)' : ''); }

  /* ── the balance: three riders ── */
  /* riders { r500, r100, front } in grams: r500 a whole number of 100 g (0..500), r100 of 10 g
     (0..100), front 0..10 in 0.05 g; the reading is their sum */
  function readBalance(r) { return tidy(r.r500 + r.r100 + r.front, 2); }
  function ridersFor(v) {
    var n = Math.round(v * 100);                     /* hundredths of a gram: exact */
    if (n < 0 || n > 61000) throw new Error('BenchModel: a balance reads 0 to 610 g');
    var a = Math.min(5, Math.floor(n / 10000));
    n -= a * 10000;
    var b = Math.min(10, Math.floor(n / 1000));
    n -= b * 1000;
    return { r500: a * 100, r100: b * 10, front: n / 100 };
  }

  /* ── the ruler: end minus start ── */
  function readRuler(start, end) { return tidy(end - start, 2); }

  /* ── geometry ── */
  function valueToGeometry(id, v, opts) {
    var i = inst(id);
    opts = opts || {};
    if (i.kind === 'cylinder') {
      var b = (v - i.min) / i.division * PX_PER_DIV;
      return { bottom: b, top: b + MENISCUS };
    }
    if (i.kind === 'thermometer') return { top: (v - i.min) / i.division * PX_PER_DIV };
    if (i.kind === 'ruler') {
      var s = opts.start || 0;
      return { x0: s / i.division * PX_PER_DIV, x1: (s + v) / i.division * PX_PER_DIV };
    }
    return ridersFor(v);
  }
  function geometryToValue(id, g) {
    var i = inst(id);
    if (i.kind === 'cylinder') return i.min + g.bottom / PX_PER_DIV * i.division;
    if (i.kind === 'thermometer') return i.min + g.top / PX_PER_DIV * i.division;
    if (i.kind === 'ruler') return (g.x1 - g.x0) / PX_PER_DIV * i.division;
    return readBalance(g);
  }

  /* ── random readings ── */
  function rngFor(key) {
    var G = global.Grouping;
    if (!G || typeof G.rng !== 'function') throw new Error('BenchModel: load _shared/grouping.js first');
    return G.rng(key);
  }
  function pick(rand, lo, hi) { return lo + Math.floor(rand() * (hi - lo + 1)); }   /* whole number lo..hi */

  /* opts.rulerStart: 'zero' (default) or 'off' (the object starts at 1.0 to 5.0 cm, on a half
     centimetre, so the reading needs a subtraction) */
  function randomReading(id, seed, opts) {
    var i = inst(id);
    opts = opts || {};
    var startMode = i.kind === 'ruler' ? (opts.rulerStart === 'off' ? 'off' : 'zero') : '';
    var rand = rngFor('lb|' + id + '|' + startMode + '|' + String(seed));
    var h = i.division / 2, d = places(id), out = { instrument: id, seed: seed };
    var v;
    if (i.kind === 'cylinder') {
      /* between 15% and 90% full, so the surface and two numbered marks are always in view */
      var lo = Math.ceil(i.max * 0.15 / h), hi = Math.floor(i.max * 0.9 / h);
      v = tidy(pick(rand, lo, hi) * h, d);
    } else if (i.kind === 'thermometer') {
      v = tidy(pick(rand, Math.ceil(-15 / h), Math.floor(100 / h)) * h, d);
    } else if (i.kind === 'balance') {
      var r = { r500: pick(rand, 0, 5) * 100, r100: pick(rand, 0, 9) * 10, front: tidy(pick(rand, 0, 199) * 0.05, 2) };
      out.riders = r;
      v = readBalance(r);
    } else {
      var start = startMode === 'off' ? pick(rand, 2, 10) * 0.5 : 0;     /* 1.0 .. 5.0 cm */
      var len = tidy(pick(rand, Math.round(3 / h), Math.round(Math.min(20, 29.5 - start) / h)) * h, d);
      out.start = tidy(start, 1);
      out.end = tidy(start + len, d);
      v = readRuler(out.start, out.end);
    }
    out.value = v;
    out.geometry = valueToGeometry(id, v, { start: out.start });
    out.range = accepted(id, v);
    out.text = fmtUnit(id, v);
    out.rangeText = rangeText(id, v);
    return out;
  }

  /* "Practice: read it together": a fixed run of six readings (seed 1), every instrument and both
     ruler starts. (Part 1 ran cylinders and the ruler only; part 2, AI-276, put the balance and the
     thermometer in, in place of the 50 mL and 25 mL cylinders.) */
  var PRACTICE = [
    { instrument: 'cyl100' }, { instrument: 'balance' }, { instrument: 'ruler', rulerStart: 'zero' },
    { instrument: 'thermo' }, { instrument: 'ruler', rulerStart: 'off' }, { instrument: 'cyl10' }
  ];
  function practice(seed) {
    var s = seed === undefined ? 1 : seed;
    return PRACTICE.map(function (p, k) {
      var r = randomReading(p.instrument, 'practice:' + s + ':' + (k + 1), { rulerStart: p.rulerStart });
      r.rulerStart = p.rulerStart || null;
      return r;
    });
  }

  /* A worksheet's items (printed by the page since part 3, AI-293): count 6..20, from the instruments listed,
     taken in turn; a ruler item alternates from zero and not from zero. Same seed, same sheet. */
  function sheet(seed, opts) {
    opts = opts || {};
    var count = Math.max(6, Math.min(20, Math.round(+opts.count || 10)));
    var ids = (opts.instruments || ['cyl100', 'cyl10', 'ruler']).filter(function (id) { return !!INSTRUMENTS[id]; });
    if (!ids.length) ids = ['cyl100'];
    var items = [], rulers = 0;
    for (var k = 0; k < count; k++) {
      var id = ids[k % ids.length], o = {};
      if (id === 'ruler') o.rulerStart = (rulers++ % 2) ? 'off' : 'zero';
      var r = randomReading(id, 'sheet:' + seed + ':' + (k + 1), o);
      r.rulerStart = o.rulerStart || null;
      items.push(r);
    }
    return { seed: seed, count: count, instruments: ids.slice(), items: items };
  }

  function tip(id) { return TIPS[inst(id).kind]; }

  /* ── the worksheet's settings (part 3, AI-293): what the page's form and a ?sim= link may set ──
     count 6..20 (whole), the instruments a subset of SHEET_CHOICES in that order (none ticked: the 100 mL
     cylinder), the seed a whole number 1..999999. Anything else is put back inside those limits. */
  var SHEET_CHOICES = ['cyl10', 'cyl25', 'cyl50', 'cyl100', 'balance', 'thermo', 'ruler'];
  var SEED_MAX = 999999;
  function sheetSettings(o) {
    o = o || {};
    var n = Number(o.count), k = Number(o.seed);
    var want = Array.isArray(o.instruments) ? o.instruments : [];
    var ids = SHEET_CHOICES.filter(function (id) { return want.indexOf(id) >= 0; });
    return {
      count: isFinite(n) ? Math.max(6, Math.min(20, Math.round(n))) : 10,
      instruments: ids.length ? ids : ['cyl100'],
      seed: isFinite(k) && k >= 1 ? Math.min(SEED_MAX, Math.floor(k)) : 1
    };
  }

  /* ── the eye-level demo: where a line of sight meets the scale ──
     A side view: the eye at (ex, ey), looking at the bottom of the meniscus at (mx, my), which is in the middle
     of the liquid, behind the glass the scale is printed on (at x = wallX, between the two). The mark the eye
     sees the surface against is where that line crosses the scale: returns its y. y grows downward, so an eye
     above the surface (ey < my) gets a y above the surface (smaller): it reads too high; level reads true; below
     reads too low. That is parallax. */
  function sightCross(ex, ey, mx, my, wallX) {
    if (ex === mx) throw new Error('BenchModel: the eye is not beside the cylinder');
    var t = (wallX - ex) / (mx - ex);
    return ey + t * (my - ey);
  }

  /* ── the one-page "How to read" card: a worked example of each instrument (the spec's own numbers) ── */
  var HOW_TO = [
    { instrument: 'cyl100', value: 62.5, title: 'Graduated cylinder',
      steps: ['Put the cylinder on the table and bend down until your eye is level with the liquid.',
        'Find the bottom of the curved surface (the meniscus).',
        'Read the last mark below it, then estimate half a mark if it is halfway: 62.5 mL.'] },
    { instrument: 'balance', value: 246.35, title: 'Triple-beam balance',
      steps: ['With the pan empty, check the pointer rests at zero.',
        'Move the largest rider first, a notch at a time; when the pointer drops below zero, move it back one notch. Then do the same with the 10 g rider.',
        'Slide the front rider until the pointer rests at zero. Add the riders: 200 g + 40 g + 6.35 g = 246.35 g.'] },
    { instrument: 'thermo', value: 23.5, title: 'Thermometer',
      steps: ['Keep the bulb in the liquid, not touching the container.',
        'Wait until the liquid in the tube stops moving.',
        'With your eye level with the top of the column, read the last mark below it and estimate: 23.5 °C.'] },
    { instrument: 'ruler', value: 7.35, start: 2, title: 'Ruler',
      steps: ['Line the object up with the 0 mark, or note the mark where it starts.',
        'Look straight down at each end, so your eye is right above the mark.',
        'Read each end to the millimetre plus one estimated digit and subtract: 9.35 cm − 2.00 cm = 7.35 cm.'] }
  ];

  global.BenchModel = {
    PX_PER_DIV: PX_PER_DIV,
    MENISCUS: MENISCUS,
    INSTRUMENTS: INSTRUMENTS,
    CYLINDERS: CYLINDERS,
    TIPS: TIPS,
    RULE: RULE,
    PRACTICE: PRACTICE,
    inst: inst,
    places: places,
    half: half,
    fmt: fmt,
    fmtUnit: fmtUnit,
    accepted: accepted,
    rangeText: rangeText,
    inRange: inRange,
    divisionText: divisionText,
    readBalance: readBalance,
    ridersFor: ridersFor,
    readRuler: readRuler,
    valueToGeometry: valueToGeometry,
    geometryToValue: geometryToValue,
    randomReading: randomReading,
    practice: practice,
    sheet: sheet,
    tip: tip,
    SHEET_CHOICES: SHEET_CHOICES,
    SEED_MAX: SEED_MAX,
    sheetSettings: sheetSettings,
    sightCross: sightCross,
    HOW_TO: HOW_TO
  };
})(typeof window !== 'undefined' ? window : globalThis);
