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
   Five more (WS12, AI-426), none of which changes the seven above:
     spring       spring scale, 0-10 N, marks every 0.2 N, zero at the TOP and the pointer moving down
                  (as on a real one); like the others it is read to half a mark (0.1 N)
     stopwatch    a 30 s analogue dial, marks every 0.2 s, one turn of the hand = 30 s (angle = 12 degrees
                  per second); its digital face shows the same time to 0.01 s, and only after Reveal
     beaker       a 250 mL beaker (marks every 50 mL, good only to plus or minus 5 mL) beside a 100 mL
                  cylinder holding the SAME water: "which reading do you trust?"; the true value is a whole
                  number of 5 mL and the accepted range is plus or minus 5 mL, stated
     displace     two 50 mL cylinders, before and after a stone goes in; the answer is the stone's volume,
                  after minus before; both levels sit on a mark or a half mark
     ph           a pH strip against a printed scale of fourteen colours, a number under each; whole
                  numbers 1 to 14 only, and the accepted range is that one number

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
  var BEAKER_H = 400;       /* drawing px from the 0 level to the 250 mL mark of the beaker; the cylinder beside it
                               is 100 mL over the same 400 px */
  var BEAKER_CYL_MAX = 100;
  var DISP_PX_PER_ML = 8;   /* the two 50 mL cylinders of the displacement pair: 400 px for 50 mL, whole cylinder in view */
  var PH_PITCH = 58;        /* drawing px between two colours on the pH scale */
  /* the universal-indicator series, pH 1 to 14: red, orange, yellow, green, blue, violet (each swatch is also printed
     with its number, so colour is never the only cue) */
  var PH_COLORS = ['#c8102e', '#e8392a', '#f77f1c', '#ffa52e', '#ffd21f', '#c5d92d', '#5db84a',
    '#2aa57f', '#2b8cc4', '#2350c8', '#5a3fb8', '#8e3cc8', '#c13fa8', '#4a1763'];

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
      label: 1, mid: 0.5, name: '30 cm ruler', aria: 'Ruler, 30 centimetre' },
    /* WS12: `step` is the grain a generated true value has and `tol` the half-width of the accepted range; both default
       to half the smallest division (the rule above), and the beaker and the pH strip say otherwise */
    spring: { id: 'spring', kind: 'spring', min: 0, max: 10, division: 0.2, unit: 'N', unitWord: 'newton',
      label: 1, mid: 1, name: 'Spring scale, 0 to 10 N', aria: 'Spring scale, 0 to 10 newton' },
    stopwatch: { id: 'stopwatch', kind: 'stopwatch', min: 0, max: 30, division: 0.2, unit: 's', unitWord: 'second',
      label: 5, mid: 1, name: 'Stopwatch, 30 s dial', aria: 'Stopwatch with a 30 second dial and a digital face' },
    beaker: { id: 'beaker', kind: 'beaker', min: 0, max: 250, division: 50, step: 5, tol: 5, unit: 'mL', unitWord: 'millilitre',
      label: 50, name: 'Beaker beside a cylinder', aria: 'Beaker beside a graduated cylinder holding the same water' },
    displace: { id: 'displace', kind: 'displacement', min: 0, max: 50, division: 1, unit: 'mL', unitWord: 'millilitre',
      label: 10, mid: 5, name: 'Stone in a cylinder (displacement)', aria: 'Two 50 millilitre graduated cylinders, before and after a stone is put in' },
    ph: { id: 'ph', kind: 'ph', min: 1, max: 14, division: 1, step: 1, tol: 0, unit: 'pH', unitFirst: true, unitWord: 'pH',
      name: 'pH test strip', aria: 'pH test strip beside a printed scale from 1 to 14' }
  };
  var CYLINDERS = ['cyl10', 'cyl25', 'cyl50', 'cyl100'];

  var TIPS = {
    cylinder: 'Put your eye level with the liquid\'s surface, then read the bottom of the curved surface (the meniscus), not where it climbs the glass.',
    balance: 'Zero the balance first. Then move the largest rider first: the 100 g notches on the back beam, then the 10 g notches on the middle beam, then slide the front rider until the pointer rests at zero. Add the three riders.',
    thermometer: 'Keep the bulb in the liquid without touching the container, and wait for the liquid in the tube to stop moving. Then read with your eye level with the top of the column.',
    ruler: 'Start the object at the 0 mark, or subtract the starting mark from the ending mark. Keep your eye straight above the mark to avoid parallax.',
    spring: 'Hold the scale straight up and down and let the pointer stop moving. Read with your eye level with the bottom edge of the red marker (the pointer). The zero is at the top, so the numbers get bigger going down.',
    stopwatch: 'The hand goes once round the dial in 30 seconds and each small mark is 0.2 s. Read the last mark the hand has passed; if the hand is halfway to the next mark, add half a mark (0.1 s). The digital face shows the time to 0.01 s.',
    beaker: 'A beaker\'s marks are rough, 50 mL apart and good to about plus or minus 5 mL. To measure a volume you can trust, pour it into a graduated cylinder and read that.',
    displacement: 'Read the water level before and after, each at the bottom of the curve. The stone pushes aside its own volume of water, so the volume of the stone is the level after minus the level before. Make sure the stone is completely under the water.',
    ph: 'Match the colour of the strip to the nearest colour on the printed scale and read the number under it. Below 7 is acidic, 7 is neutral and above 7 is basic.'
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
  /* the grain of a generated true value, and the half-width of the accepted range: half a division unless an
     instrument says otherwise (the beaker, the pH strip) */
  function stepOf(i) { return i.step !== undefined ? i.step : i.division / 2; }
  function tolOf(i) { return i.tol !== undefined ? i.tol : i.division / 2; }
  /* places a value is written to: those of half a division (of the step, for the beaker and the pH strip) */
  function places(id) { return placesOf(stepOf(inst(id))); }
  function tidy(v, d) { return Number((+v).toFixed(d)); }
  function half(id) { return tidy(inst(id).division / 2, places(id) + 1); }

  function fmt(id, v) {
    var s = tidy(v, places(id)).toFixed(places(id));
    return s === '-0' || /^-0\.0*$/.test(s) ? s.slice(1) : s;
  }
  /* "62.5 mL"; the pH strip is "pH 7" */
  function fmtUnit(id, v) { var i = inst(id); return i.unitFirst ? i.unit + ' ' + fmt(id, v) : fmt(id, v) + ' ' + i.unit; }

  /* the accepted range: the true value plus or minus half the smallest division */
  function accepted(id, v) {
    var h = tolOf(inst(id)), d = places(id);
    return { lo: tidy(v - h, d), hi: tidy(v + h, d) };
  }
  function rangeText(id, v) {
    var r = accepted(id, v);
    if (r.lo === r.hi) return fmtUnit(id, v) + ' only';              /* the pH strip: one whole number counts */
    var i = inst(id);
    return i.unitFirst ? i.unit + ' ' + fmt(id, r.lo) + ' to ' + fmt(id, r.hi) : fmt(id, r.lo) + ' to ' + fmt(id, r.hi) + ' ' + i.unit;
  }
  /* is a value someone read inside the accepted range (ends included)? */
  function inRange(id, v, read) {
    var r = accepted(id, v), x = tidy(read, places(id) + 2);
    return x >= r.lo - 1e-9 && x <= r.hi + 1e-9;
  }
  function divisionText(id) {
    var i = inst(id);
    if (id === 'ph') return 'Whole numbers, 1 to 14';
    return String(i.division) + ' ' + i.unit + (id === 'ruler' ? ' (1 mm)' : '');
  }
  /* the line under the stage that says what counts as right; the first is the one every instrument had before WS12 */
  var RULE_TAIL = ' The accepted range is the true value plus or minus half the smallest division.';
  function ruleFor(id) {
    var k = inst(id).kind;
    if (k === 'beaker') return 'The beaker\'s marks are 50 mL apart and only good to about plus or minus 5 mL: read it, then read the cylinder beside it, which holds the same water. The accepted range for the beaker is the true value plus or minus 5 mL.';
    if (k === 'displacement') return 'Read the water level before the stone goes in and after, each to the smallest mark (half a mark if it is halfway), and subtract: after minus before is the stone\'s volume.' + RULE_TAIL;
    if (k === 'ph') return 'Match the colour of the strip to the printed scale and read the whole number under it. This printed scale shows only whole numbers, so write the whole number under the colour that matches best.';
    if (k === 'spring' || k === 'stopwatch') return 'Read to the smallest mark; if the pointer is halfway between two marks, add half a mark (0.1).' + RULE_TAIL;
    return RULE + RULE_TAIL;
  }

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
    if (i.kind === 'spring') return { pos: (v - i.min) / i.division * PX_PER_DIV };           /* px BELOW the 0 mark */
    if (i.kind === 'stopwatch') return { angle: (v - i.min) / (i.max - i.min) * 360 };        /* degrees clockwise from the top */
    if (i.kind === 'beaker') return { level: (v - i.min) / (i.max - i.min) * BEAKER_H, cyl: v / BEAKER_CYL_MAX * BEAKER_H };
    if (i.kind === 'displacement') { var b0 = opts.before || 0; return { b1: b0 * DISP_PX_PER_ML, b2: (b0 + v) * DISP_PX_PER_ML }; }
    if (i.kind === 'ph') return { x: (v - i.min) * PH_PITCH };                               /* left edge of the matching swatch */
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
    if (i.kind === 'spring') return i.min + g.pos / PX_PER_DIV * i.division;
    if (i.kind === 'stopwatch') return i.min + g.angle / 360 * (i.max - i.min);
    if (i.kind === 'beaker') return i.min + g.level / BEAKER_H * (i.max - i.min);
    if (i.kind === 'displacement') return (g.b2 - g.b1) / DISP_PX_PER_ML;
    if (i.kind === 'ph') return i.min + g.x / PH_PITCH;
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
    var h = stepOf(i), d = places(id), out = { instrument: id, seed: seed };
    var v;
    if (i.kind === 'cylinder') {
      /* between 15% and 90% full, so the surface and two numbered marks are always in view */
      var lo = Math.ceil(i.max * 0.15 / h), hi = Math.floor(i.max * 0.9 / h);
      v = tidy(pick(rand, lo, hi) * h, d);
    } else if (i.kind === 'thermometer') {
      v = tidy(pick(rand, Math.ceil(-15 / h), Math.floor(100 / h)) * h, d);
    } else if (i.kind === 'spring') {
      v = tidy(pick(rand, 6, 94) * 0.1, 1);                        /* 0.6 to 9.4 N */
    } else if (i.kind === 'stopwatch') {
      v = tidy(pick(rand, 10, 290) * 0.1, 1);                      /* 1.0 to 29.0 s */
    } else if (i.kind === 'beaker') {
      v = pick(rand, 4, 19) * 5;                                   /* 20 to 95 mL: inside the 100 mL cylinder beside it */
    } else if (i.kind === 'displacement') {
      out.before = tidy(pick(rand, 30, 60) * 0.5, 1);              /* 15.0 to 30.0 mL, on a mark or a half mark */
      var vol = pick(rand, 6, Math.round((45 - out.before) / 0.5 > 30 ? 30 : (45 - out.before) / 0.5));   /* 3.0 mL up to 15.0 mL, both levels at most 45 */
      v = tidy(vol * 0.5, 1);
      out.after = tidy(out.before + v, 1);
    } else if (i.kind === 'ph') {
      v = pick(rand, 1, 14);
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
    out.geometry = valueToGeometry(id, v, { start: out.start, before: out.before });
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
  var SHEET_CHOICES = ['cyl10', 'cyl25', 'cyl50', 'cyl100', 'balance', 'thermo', 'ruler', 'spring', 'stopwatch', 'beaker', 'displace', 'ph'];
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
    BEAKER_H: BEAKER_H,
    BEAKER_CYL_MAX: BEAKER_CYL_MAX,
    DISP_PX_PER_ML: DISP_PX_PER_ML,
    PH_PITCH: PH_PITCH,
    PH_COLORS: PH_COLORS,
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
    ruleFor: ruleFor,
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
