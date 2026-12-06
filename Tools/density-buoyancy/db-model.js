/* db-model.js — the arithmetic of 126 Density & Buoyancy (improvement list S08, AI-197).
   `window.DensityModel`. Pure: no DOM, no storage, no clock. Held by
   Tools/density-buoyancy/test/db-model.test.mjs (npm run test:density-buoyancy).

   THE IDEA (MS-PS1-2 uses density as one of the properties that tell substances apart; NGSS
   gives density no expectation of its own): whether a thing sinks or floats depends on its
   DENSITY compared with the liquid's, not on how big it is and not on how heavy it is.

       density = mass / volume              g/cm3 when the mass is in g and the volume in cm3
       classify(rho_object, rho_liquid)     'floats' below the liquid, 'sinks' above it,
                                            'hovers' within 0.005 g/cm3 of it
       fraction under (a floater)           rho_object / rho_liquid, never more than 1
       apparent mass of a sinker            m - rho_liquid * V   (the liquid holds some of it up)

   THE NUMBERS. Every density below is a typical value at room temperature, written to the
   figures a middle-school table gives; real samples vary (the page says so). Source for each:
   the CRC Handbook of Chemistry and Physics (water, ice and the metals) and Engineering
   ToolBox's density tables (oils, syrup, honey, wood, cork, plastics, wax), each a typical value
   inside the published range:
       vegetable oil 0.92   (soybean and canola oils, 0.91 to 0.93)
       water         1.00   (0.998 at 20 C)
       corn syrup    1.38   (light corn syrup, about 1.33 to 1.40)
       honey         1.42   (1.36 to 1.45)
       cork 0.24 (0.12 to 0.30)   pine wood 0.50 (white and yellow pine, about 0.35 to 0.60)
       candle (paraffin) wax 0.90 (0.88 to 0.92)   ice 0.917 (at 0 C)   HDPE plastic 0.95 (0.94 to 0.97)
       aluminum 2.70 (2.699)   steel 7.85 (7.75 to 8.05)   copper 8.96   lead 11.3   gold 19.3 (19.32)
   SALT WATER is rho = 1.000 + 0.0072 w for w percent salt by mass, 0 to 26: a straight-line fit
   rounded to 0.001 g/cm3 (the line gives 1.0252 at 3.5 percent, sea water, shown as 1.025) and 1.072 at 10 percent (a measured
   10 percent table salt solution is 1.071), and is within about 1 percent of the measured
   density all the way to a saturated 26 percent solution (measured 1.197; the line gives 1.187).

   THE CLAY. One lump of 60 g of modelling clay: pressed into a ball its volume is 30 cm3 and its
   density 2.0, so it sinks; shaped into a bowl, the bowl encloses 120 cm3 of space and displaces
   that much water before it sinks, so the bowl as a whole has an average density of 60 / 120 = 0.5
   and floats. (The same idea as a steel ship: its average density, with the air inside counted.)

   THE SHAPES. A shape is how much of an object's VOLUME lies in the lowest u of its height:
       box   F(u) = u                   (a cube or block)
       ball  F(u) = u^2 (3 - 2u)        (a sphere, height 2 r)
       bowl  F(u) = u^2 (3 - u) / 2     (a hemisphere, rim up, height R: its enclosed volume)
   From F the model finds where an object rests in a stack of liquid layers: the height at which
   the average density of the liquid it displaces equals its own. Heights are in pixels, y down,
   because the page draws from them; the model does not care what unit.

   THE DROP. Only the end state is held to a test. The motion is a damped fall,
   a = G (1 - rho_displaced / rho_object) - k v, in display units (G is scaled so a drop takes about
   a second, not real gravity); a sinker's pull is never under a fifth of G so a nearly neutral
   object still arrives. */
(function (global) {
  'use strict';

  var TOL = 0.005;                // g/cm3: within this a thing hovers
  var G = 1500;                   // display gravity, px/s2
  var K = 6;                      // drag, 1/s
  var MIN_PULL = 0.2;             // a sinker is never pulled under this fraction of G

  function clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }

  /* ── density, classification, forces ── */
  function density(mass, volume) { return mass / volume; }
  function classify(rhoObj, rhoFluid) {
    if (rhoObj < rhoFluid - TOL) return 'floats';
    if (rhoObj > rhoFluid + TOL) return 'sinks';
    return 'hovers';
  }
  /* The part of a floater under the liquid (by volume). A sinker or a hoverer is wholly under: 1. */
  function submergedFraction(rhoObj, rhoFluid) { return Math.min(1, rhoObj / rhoFluid); }
  /* The mass of liquid an object pushes aside (g): rho_liquid times the volume under. */
  function displacedMass(rhoFluid, volume, fraction) { return rhoFluid * volume * (fraction === undefined ? 1 : fraction); }
  /* What a scale would read with the object held in the liquid (g). Only a sinker has one worth showing. */
  function apparentMass(mass, volume, rhoFluid) { return mass - rhoFluid * volume; }
  /* salt water: percent salt by mass, 0 to 26 */
  function saltDensity(w) { return Math.round((1 + 0.0072 * clamp(Number(w) || 0, 0, 26)) * 1000) / 1000; }

  /* ── what is in the tank ── */
  var LIQUIDS = [
    { id: 'oil', name: 'Vegetable oil', short: 'oil', rho: 0.92 },
    { id: 'water', name: 'Water', short: 'water', rho: 1.00, salty: true },
    { id: 'salt', name: 'Salt water', short: 'salt water', salty: true },
    { id: 'syrup', name: 'Corn syrup', short: 'syrup', rho: 1.38 },
    { id: 'honey', name: 'Honey', short: 'honey', rho: 1.42 }
  ];
  var OBJECTS = [
    { id: 'cork', name: 'Cork', short: 'Cork', rho: 0.24 },
    { id: 'pine', name: 'Pine wood', short: 'Pine', rho: 0.50 },
    { id: 'wax', name: 'Candle wax', short: 'Wax', rho: 0.90 },
    { id: 'ice', name: 'Ice', short: 'Ice', rho: 0.917 },
    { id: 'hdpe', name: 'HDPE plastic', short: 'HDPE', rho: 0.95 },
    { id: 'aluminium', name: 'Aluminum', short: 'Aluminum', rho: 2.70 },
    { id: 'steel', name: 'Steel', short: 'Steel', rho: 7.85 },
    { id: 'copper', name: 'Copper', short: 'Copper', rho: 8.96 },
    { id: 'lead', name: 'Lead', short: 'Lead', rho: 11.3 },
    { id: 'gold', name: 'Gold', short: 'Gold', rho: 19.3 }
  ];
  var CLAY = { mass: 60, ball: 30, bowl: 120 };
  var RANGES = {
    mass: { min: 1, max: 500, step: 1, value: 50 },
    volume: { min: 1, max: 200, step: 1, value: 25 },
    salt: { min: 0, max: 26, step: 0.5, value: 0 },     // half steps so that 3.5 percent (sea water) can be set
    size: 27                                       // cm3: a 3 cm cube, the size of every named material
  };
  var SALT_SEA = 3.5;                              // percent: sea water

  function byId(list, id) { for (var i = 0; i < list.length; i++) if (list[i].id === id) return list[i]; return null; }
  function liquid(id) { return byId(LIQUIDS, id); }
  function object(id) { return byId(OBJECTS, id); }

  /* The liquid's density. Water carries the salt slider (0 is fresh water); "salt water" is the
     same thing named for the column, where it sits beside plain water. */
  function liquidDensity(id, salt) {
    var l = liquid(id);
    if (!l) return null;
    if (id === 'salt') return saltDensity(salt);
    if (id === 'water') return saltDensity(salt);
    return l.rho;
  }
  /* In the column, plain water stays plain and the salt layer takes the slider. */
  function columnDensity(id, salt) { return id === 'water' ? 1.00 : liquidDensity(id, salt); }

  /* The object as the page holds it: { kind, material?, shape, mass, volume, rho, name }.
     `volume` overrides a named material's 27 cm3 (a log, a nail). */
  function build(spec) {
    var s = spec || {};
    if (s.kind === 'clay') {
      var bowl = s.shape === 'bowl';
      var vol = bowl ? CLAY.bowl : CLAY.ball;
      return { kind: 'clay', shape: bowl ? 'bowl' : 'ball', mass: CLAY.mass, volume: vol, rho: density(CLAY.mass, vol), name: bowl ? 'Clay bowl' : 'Clay ball', short: bowl ? 'Clay bowl' : 'Clay ball' };
    }
    if (s.kind === 'custom') {
      var m = clamp(Math.round(s.mass) || RANGES.mass.value, RANGES.mass.min, RANGES.mass.max);
      var v = clamp(Math.round(s.volume) || RANGES.volume.value, RANGES.volume.min, RANGES.volume.max);
      return { kind: 'custom', shape: 'box', mass: m, volume: v, rho: density(m, v), name: 'Custom object', short: 'Object' };
    }
    var o = object(s.material) || object('aluminium');
    var V = s.size > 0 ? s.size : RANGES.size;
    return { kind: 'material', material: o.id, shape: 'box', mass: o.rho * V, volume: V, rho: o.rho, name: o.name, short: o.short };
  }

  /* ── the column ── */
  /* The layers of the column, lightest first (top to bottom). A repeat is dropped. */
  function orderLayers(ids, salt) {
    var seen = {}, out = [];
    (ids || []).forEach(function (id) {
      if (seen[id] || !liquid(id)) return;
      seen[id] = true;
      out.push({ id: id, name: liquid(id).name, short: liquid(id).short, rho: columnDensity(id, salt) });
    });
    out.forEach(function (l, i) { l.i = i; });
    out.sort(function (a, b) { return a.rho - b.rho || a.i - b.i; });
    return out;
  }
  /* Where, among layers (lightest first), an object of density rho belongs. */
  function columnPlace(rho, layers) {
    if (!layers.length) return { kind: 'none' };
    for (var h = 0; h < layers.length; h++) if (Math.abs(rho - layers[h].rho) <= TOL) return { kind: 'in', i: h };
    if (rho < layers[0].rho) return { kind: 'top', i: 0 };
    if (rho > layers[layers.length - 1].rho) return { kind: 'bottom', i: layers.length - 1 };
    for (var i = 0; i < layers.length - 1; i++) if (rho > layers[i].rho && rho < layers[i + 1].rho) return { kind: 'between', i: i };
    return { kind: 'bottom', i: layers.length - 1 };
  }

  /* ── where it rests ── */
  function F(shape, u) {
    u = clamp(u, 0, 1);
    if (shape === 'ball') return u * u * (3 - 2 * u);
    if (shape === 'bowl') return u * u * (3 - u) / 2;
    return u;
  }
  /* The height fraction u at which a floater's submerged volume is `fraction` of its whole: F inverted. */
  function depthFor(shape, fraction) {
    var lo = 0, hi = 1, f = clamp(fraction, 0, 1);
    for (var i = 0; i < 60; i++) { var mid = (lo + hi) / 2; if (F(shape, mid) < f) lo = mid; else hi = mid; }
    return (lo + hi) / 2;
  }
  /* layers: [{ top, bottom, rho }] in px, y down. The object (height H) has its bottom at yb.
     The average density of what it pushes aside: the sum over layers of rho times the share of
     its volume inside that layer (air above the first layer has no density). */
  function displacedDensity(shape, H, layers, yb) {
    var sum = 0;
    for (var i = 0; i < layers.length; i++) {
      var L = layers[i];
      var hLo = clamp(yb - L.bottom, 0, H), hHi = clamp(yb - L.top, 0, H);
      sum += L.rho * (F(shape, hHi / H) - F(shape, hLo / H));
    }
    return sum;
  }
  /* Where an object of density rhoObj and height H comes to rest: { yb, kind: 'floor'|'float'|'hover' }.
     floorY is the tank floor, layers[0].top the surface. */
  function restBottom(shape, H, layers, floorY, rhoObj) {
    for (var h = 0; h < layers.length; h++) {
      if (Math.abs(rhoObj - layers[h].rho) <= TOL) {
        var centre = (layers[h].top + layers[h].bottom) / 2;
        return { yb: Math.min(floorY, centre + H / 2), kind: 'hover', layer: h };
      }
    }
    var surface = layers[0].top;
    if (rhoObj > displacedDensity(shape, H, layers, floorY)) return { yb: floorY, kind: 'floor' };
    var lo = surface, hi = floorY;
    for (var i = 0; i < 80; i++) {
      var mid = (lo + hi) / 2;
      if (displacedDensity(shape, H, layers, mid) < rhoObj) lo = mid; else hi = mid;
    }
    return { yb: (lo + hi) / 2, kind: 'float' };
  }

  /* The downward acceleration of an object whose bottom is at yb, in display px/s2. */
  function pull(shape, H, layers, yb, rhoObj, rest) {
    var disp = displacedDensity(shape, H, layers, yb);
    var a = G * (1 - disp / rhoObj);
    if (rest.kind === 'floor' && a < MIN_PULL * G && disp > 0) a = MIN_PULL * G;
    if (rest.kind === 'hover' && disp > 0) a = 40 * (rest.yb - yb);     // settle gently to the middle of its layer
    return a;
  }
  /* One fixed step of the fall. state { yb, v }; returns { yb, v, landed }. */
  function dropStep(state, dt, shape, H, layers, floorY, rhoObj, rest) {
    var a = pull(shape, H, layers, state.yb, rhoObj, rest) - K * state.v;
    var v = state.v + a * dt;
    var yb = state.yb + v * dt;
    if (yb >= floorY) { yb = floorY; v = 0; }
    return { yb: yb, v: v, landed: yb >= floorY };
  }
  /* Whether a fall is over: still, and where it will rest (or a long time gone). */
  function settled(state, rest, t) {
    return t > 12 || (Math.abs(state.v) < 3 && Math.abs(state.yb - rest.yb) < 1.5 && t > 0.2);
  }

  /* ── the words and numbers a page shows ── */
  /* three significant figures, no trailing zeros past two decimals under ten: 0.917, 2.70, 11.3, 19.3, 0.24 */
  function sig3(v) {
    if (!isFinite(v)) return '—';
    var a = Math.abs(v);
    if (a >= 100) return String(Math.round(v));
    var s = (v * (1 + 1e-12)).toPrecision(3);      // 1.025 is 1.02499999… in floating point: it must read 1.03
    if (s.indexOf('.') < 0) return s;
    if (a >= 10) return String(Number(s));
    var d = s.split('.')[1];
    while (d.length > 2 && d.charAt(d.length - 1) === '0') d = d.slice(0, -1);
    return s.split('.')[0] + '.' + d;
  }
  /* percent under, to three figures with no trailing zero: 24, 50, 91.7, 89.5 */
  function percent(fraction) { return String(Number((fraction * 100 * (1 + 1e-12)).toPrecision(3))); }
  /* a mass or volume: a whole number as it is, else three figures */
  function qty(v) { return Math.round(v) === v ? String(v) : sig3(v); }
  function resultText(rhoObj, rhoFluid) {
    var c = classify(rhoObj, rhoFluid);
    if (c === 'sinks') return 'Sinks';
    if (c === 'hovers') return 'Hovers';
    return 'Floats, ' + percent(submergedFraction(rhoObj, rhoFluid)) + ' percent under';
  }
  function columnText(rho, layers) {
    var p = columnPlace(rho, layers);
    if (p.kind === 'none') return '—';
    if (p.kind === 'top') return 'Floats on the ' + layers[0].short.toLowerCase();
    if (p.kind === 'bottom') return 'Sinks to the bottom';
    if (p.kind === 'in') return 'Hovers in the ' + layers[p.i].short.toLowerCase();
    return 'Rests between the ' + layers[p.i].short.toLowerCase() + ' and the ' + layers[p.i + 1].short.toLowerCase();
  }

  /* ── the density bar ── */
  var BAR = { lo: 0.2, hi: 20, ticks: [0.2, 1, 2, 5, 10, 20] };
  /* 0 at 0.2 g/cm3, 1 at 20: a log scale, held to the ends */
  function barFraction(rho) {
    var r = clamp(rho, BAR.lo, BAR.hi);
    return (Math.log(r) - Math.log(BAR.lo)) / (Math.log(BAR.hi) - Math.log(BAR.lo));
  }
  /* Label heights pushed apart to at least `gap`, kept inside [lo, hi], in the order given back (same order as ys). */
  function spreadLabels(ys, gap, lo, hi) {
    var idx = ys.map(function (y, i) { return i; }).sort(function (a, b) { return ys[a] - ys[b] || a - b; });
    var out = idx.map(function (i) { return clamp(ys[i], lo, hi); });
    for (var k = 1; k < out.length; k++) if (out[k] < out[k - 1] + gap) out[k] = out[k - 1] + gap;
    if (out.length && out[out.length - 1] > hi) {
      out[out.length - 1] = hi;
      for (var j = out.length - 2; j >= 0; j--) if (out[j] > out[j + 1] - gap) out[j] = out[j + 1] - gap;
    }
    var res = new Array(ys.length);
    idx.forEach(function (orig, pos) { res[orig] = out[pos]; });
    return res;
  }

  global.DensityModel = {
    TOL: TOL, G: G, K: K, LIQUIDS: LIQUIDS, OBJECTS: OBJECTS, CLAY: CLAY, RANGES: RANGES, SALT_SEA: SALT_SEA, BAR: BAR,
    density: density, classify: classify, submergedFraction: submergedFraction, displacedMass: displacedMass,
    apparentMass: apparentMass, saltDensity: saltDensity,
    liquid: liquid, object: object, liquidDensity: liquidDensity, columnDensity: columnDensity, build: build,
    orderLayers: orderLayers, columnPlace: columnPlace,
    F: F, depthFor: depthFor, displacedDensity: displacedDensity, restBottom: restBottom, pull: pull, dropStep: dropStep, settled: settled,
    sig3: sig3, qty: qty, percent: percent, resultText: resultText, columnText: columnText,
    barFraction: barFraction, spreadLabels: spreadLabels
  };
})(typeof window !== 'undefined' ? window : globalThis);
