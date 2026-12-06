/* pb-model.js — the arithmetic and the words of 127 Plate Boundaries (improvement list S12, AI-198).
   `window.PlatesModel`. Pure: no DOM, no storage, no clock, no Math.random. Held by
   Tools/plate-boundaries/test/pb-model.test.mjs (npm run test:plate-boundaries).

   THE ONE RULE OF MOTION. 1 cm per year is 10 km per million years, so

       km = rate_cm_per_yr * 10 * Myr

   Every rate here is an "about" value and the page says so: real plates speed up and slow down,
   and a boundary does not keep one speed for fifty million years. The page is a time-lapse at
   today's rate, nothing more. Plates move about as fast as fingernails grow, and the page never
   draws them as fast.

   SUBDUCTION. The sinking plate dips at an angle `d` (default 35 degrees, 20 to 70). Measured
   from the trench, the slab is at depth  x * tan(d)  at horizontal distance x. The volcanic arc
   stands above the place where the slab is about 100 km down, so
       arcDistance(d) = 100 / tan(d)        142.8 km at 35 degrees, 57.7 at 60, 274.7 at 20.
   Earthquakes lie along the slab from the trench down to 700 km: shallow 0-70 km, intermediate
   70-300 km, deep 300-700 km; the farthest horizontal reach is maxReach(d) = 700 / tan(d).
   Depth is measured from the trench, a simplification (the trench is itself a few km down).
   The slab's length down its own dip is the distance the plate has moved, `km(rate, Myr)`,
   stopped at 700 km depth (the page draws no deeper; real slabs flatten or sink farther).
   Volcanoes appear once the slab's top is 100 km down plus ARC_LAG_MYR (half a million years for
   the water driven off the slab to melt the mantle wedge and the magma to rise): 3.0 Myr at
   7 cm/yr and 35 degrees, "about 3 million years". Oceanic crust is about 7 km thick and dense
   so it goes down; continental crust is about 35 km thick and buoyant so it does not: a
   collision never subducts continental crust here, it thickens it.

   COLLISION. The sinking plate carries a continent behind an ocean strip that is GAP_KM wide
   (800 km, so India meets Eurasia after 17.8 Myr at 4.5 cm/yr). While the strip lasts the scene
   is a subduction zone; when it is gone the continents meet, the crust thickens (35 km to
   about 70 km) and mountains rise, up to about 8 km over 25 Myr (illustrative, stated).

   DIVERGENCE. `rate` is the FULL spreading rate: each plate moves at half of it, so the crust
   at distance d from the axis is  d / (rate * 5)  million years old.

   TRANSFORM. The two sides slide past each other: a road that crossed the fault is offset by
   km(rate, Myr).  Right-lateral: stand on either side and the other side moves to your right.

   Built crust and landforms are illustrative build-up curves (trench 8-10 km deep after about
   10 Myr, and so on), labelled "about"; the picture exaggerates the vertical scale. */
(function (global) {
  'use strict';

  var RAD = Math.PI / 180;

  var RATE = { min: 0.5, max: 10, step: 0.1 };      // cm per year (the spec's 0.5 step cannot hold 0.7)
  var TIME = { min: 0, max: 50, step: 0.5, value: 0 };   // million years
  var DIP = { min: 20, max: 70, step: 5, value: 35 };    // degrees
  var ARC_DEPTH_KM = 100, MAX_DEPTH_KM = 700, ARC_LAG_MYR = 0.5;
  var GAP_KM = 800, MOUNTAIN_KM = 8, MOUNTAIN_MYR = 25, TRENCH_MYR = 10;
  var SHALLOW_KM = 70, INTERMEDIATE_KM = 300;

  function clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }
  function round1(v) { return Math.round(v * 10) / 10; }

  /* The six boundaries. `kind` says which scene draws them. */
  var BOUNDARIES = [
    { id: 'oc-conv', kind: 'subduction', label: 'Ocean plate meets continent (convergent)', short: 'Ocean–continent convergent', rate: 7,
      rateNote: 'about 7 cm per year',
      example: 'The Nazca Plate sinks beneath South America: the Peru–Chile Trench and the Andes.',
      does: 'The dense ocean plate sinks beneath the lighter continent.' },
    { id: 'oo-conv', kind: 'subduction', label: 'Ocean plate meets ocean plate (convergent)', short: 'Ocean–ocean convergent', rate: 8,
      rateNote: 'about 8 cm per year near Japan (slower at the Mariana Trench)',
      example: 'The Pacific Plate sinks at the Japan Trench, below Japan (whose volcanoes began as an island arc), and at the Mariana Trench, below the Mariana Islands, a true island arc.',
      does: 'The older, denser ocean plate sinks beneath the other ocean plate.' },
    { id: 'cc-conv', kind: 'collision', label: 'Continent meets continent (convergent)', short: 'Continent–continent convergent', rate: 4.5,
      rateNote: 'about 4.5 cm per year',
      example: 'India runs into Asia: the Himalaya and the Tibetan Plateau.',
      does: 'Neither continent is dense enough to sink, so the crust crumples and thickens.' },
    { id: 'o-div', kind: 'divergent', label: 'Ocean plates move apart (divergent)', short: 'Ocean divergent', rate: 2.5,
      rateNote: 'about 2.5 cm per year in all (each plate about half of it)',
      example: 'The Mid-Atlantic Ridge, where North America and Eurasia (and South America and Africa) move apart; Iceland is a part of it above the sea.',
      does: 'The plates move apart. Magma rises into the gap and hardens as new ocean crust.' },
    { id: 'c-div', kind: 'divergent', label: 'Continent splits (divergent rift)', short: 'Continental rift', rate: 0.7,
      rateNote: 'about 0.7 cm per year',
      example: 'The East African Rift, where the African Plate is slowly splitting.',
      does: 'The continent is stretched and thinned, and blocks of crust drop down between faults to make a rift valley.' },
    { id: 'transform', kind: 'transform', label: 'Plates slide past (transform)', short: 'Transform', rate: 3.5,
      rateNote: 'about 3.5 cm per year of slip on the fault (the two plates together move about 5)',
      example: 'The San Andreas Fault in California, where the Pacific Plate slides north-west past the North American Plate.',
      does: 'The plates grind past each other; crust is neither made nor destroyed.' }
  ];
  var BY_ID = {};
  BOUNDARIES.forEach(function (b) { BY_ID[b.id] = b; });
  function boundary(id) { return BY_ID[id] || null; }
  function isBoundary(id) { return Object.prototype.hasOwnProperty.call(BY_ID, id); }
  function isSubduction(id) { var b = BY_ID[id]; return !!b && (b.kind === 'subduction' || b.kind === 'collision'); }

  /* ── distance and the slab ── */
  function km(rate, myr) { return rate * 10 * myr; }
  function slabDepth(xKm, dip) { return xKm * Math.tan(dip * RAD); }
  function arcDistance(dip) { return ARC_DEPTH_KM / Math.tan(dip * RAD); }
  function maxReach(dip) { return MAX_DEPTH_KM / Math.tan(dip * RAD); }
  function depthBand(depthKm) { return depthKm <= SHALLOW_KM ? 'shallow' : depthKm <= INTERMEDIATE_KM ? 'intermediate' : 'deep'; }
  /* the longest the slab can be drawn: along its dip down to 700 km */
  function slabMax(dip) { return MAX_DEPTH_KM / Math.sin(dip * RAD); }
  /* how much plate has gone down: the distance moved, never more than the ocean strip of a collision, never past 700 km deep */
  function slabLength(id, rate, myr, dip) {
    var s = km(rate, myr);
    if (id === 'cc-conv') s = Math.min(s, GAP_KM);
    return Math.min(s, slabMax(dip));
  }
  function slabTip(id, rate, myr, dip) {
    var s = slabLength(id, rate, myr, dip);
    return { length: s, x: s * Math.cos(dip * RAD), depth: s * Math.sin(dip * RAD) };
  }

  /* ── what builds and when ── */
  function arcStartMyr(rate, dip) { return ARC_LAG_MYR + (ARC_DEPTH_KM / Math.sin(dip * RAD)) / (rate * 10); }
  function collisionStartMyr(rate) { return GAP_KM / (rate * 10); }
  function collided(rate, myr) { return myr >= collisionStartMyr(rate); }
  function gapKm(rate, myr) { return Math.max(0, GAP_KM - km(rate, myr)); }
  /* 0 to 1 */
  function growth(myr, start, span) { return clamp((myr - start) / span, 0, 1); }
  function arcPresent(id, rate, myr, dip) {
    if (id !== 'oc-conv' && id !== 'oo-conv' && id !== 'cc-conv') return false;
    if (id === 'cc-conv' && collided(rate, myr)) return false;     // the arc dies when the ocean is gone
    return myr >= arcStartMyr(rate, dip);
  }
  function arcGrowth(rate, myr, dip) { return growth(myr, arcStartMyr(rate, dip), 6); }
  function trenchDepthKm(id, myr) {
    var max = id === 'oo-conv' ? 10 : id === 'oc-conv' || id === 'cc-conv' ? 8 : 0;
    return max * growth(myr, 0, TRENCH_MYR);
  }
  function mountainKm(rate, myr) { return MOUNTAIN_KM * growth(myr, collisionStartMyr(rate), MOUNTAIN_MYR); }
  function crustKm(rate, myr) { return 35 + 35 * growth(myr, collisionStartMyr(rate), MOUNTAIN_MYR); }
  /* divergent: width of new crust (both sides together) and its age */
  function newCrustKm(rate, myr) { return km(rate, myr); }
  function crustAgeAt(distKm, rate) { return distKm / (rate * 5); }
  function distAtAge(ageMyr, rate) { return ageMyr * rate * 5; }
  function riftDepth(myr) { return growth(myr, 0, 15); }
  function offsetKm(rate, myr) { return km(rate, myr); }

  /* The quake sample: n fixed points (u along the slab or fault, v across it, both 0 to 1), the same
     every time, thicker toward 0 (the shallow end). No Math.random: a picture must come back. */
  function quakeSample(n) {
    var out = [];
    for (var i = 0; i < n; i++) {
      var u = (0.5 + (i + 1) * 0.7548776662466927) % 1;      // two coordinates from the plastic number:
      var v = (0.5 + (i + 1) * 0.5698402909980532) % 1;      // an even spread, no rows or lines
      out.push({ u: Math.pow(u, 1.2), v: v });
    }
    return out;
  }

  /* ── the words ── */
  function landforms(id, myr, rate, dip) {
    var out = [];
    if (!(myr > 0)) return out;
    var b = BY_ID[id];
    if (!b) return out;
    if (id === 'oc-conv' || id === 'oo-conv') {
      out.push({ id: 'trench', label: 'Trench' }, { id: 'slab', label: 'Sinking plate' });
      if (arcPresent(id, rate, myr, dip)) out.push({ id: 'arc', label: id === 'oo-conv' ? 'Island arc' : 'Volcanic arc' });
      out.push({ id: 'quakes', label: 'Earthquakes along the slab' });
    } else if (id === 'cc-conv') {
      if (!collided(rate, myr)) {
        out.push({ id: 'trench', label: 'Trench' }, { id: 'slab', label: 'Sinking plate' });
        if (arcPresent(id, rate, myr, dip)) out.push({ id: 'arc', label: 'Volcanic arc' });
        out.push({ id: 'closing', label: 'Closing ocean' });
      } else {
        out.push({ id: 'mountains', label: 'Mountains' }, { id: 'root', label: 'Thick crust' });
      }
      out.push({ id: 'quakes', label: 'Earthquakes' });
    } else if (id === 'o-div') {
      out.push({ id: 'ridge', label: 'Mid-ocean ridge' }, { id: 'rift', label: 'Rift valley' }, { id: 'newcrust', label: 'New ocean crust' },
        { id: 'quakes', label: 'Shallow earthquakes' });
    } else if (id === 'c-div') {
      out.push({ id: 'rift', label: 'Rift valley' }, { id: 'faults', label: 'Faults' });
      if (myr >= 5) out.push({ id: 'volcanoes', label: 'Volcanoes' });
      out.push({ id: 'quakes', label: 'Shallow earthquakes' });
    } else if (id === 'transform') {
      out.push({ id: 'fault', label: 'Transform fault' }, { id: 'offset', label: 'Offset road and stream' }, { id: 'quakes', label: 'Shallow earthquakes' });
    }
    return out;
  }

  function commas(n) { return String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ','); }
  function myrText(v) { return (Math.round(v * 10) / 10) + ' million years'; }

  /* One sentence on what is there now. */
  function sentence(id, myr, rate, dip) {
    var b = BY_ID[id];
    if (!b) return '';
    if (!(myr > 0)) return 'Time zero. Press Play, or drag the time bar, to see what this boundary builds.';
    var moved = commas(km(rate, myr)) + ' km';
    var head = 'After ' + myrText(myr) + ' the plates have moved about ' + moved + '. ';
    if (id === 'oc-conv' || id === 'oo-conv') {
      var s = head + b.does + ' A trench forms where the sinking plate bends down';
      if (arcPresent(id, rate, myr, dip)) {
        s += id === 'oo-conv'
          ? ', and a chain of volcanic islands (an island arc) rises on the upper plate about ' + round1(arcDistance(dip)) + ' km from the trench'
          : ', and a chain of volcanoes (a volcanic arc) rises on the continent about ' + round1(arcDistance(dip)) + ' km from the trench';
      } else {
        s += '; volcanoes start once the sinking plate is about ' + ARC_DEPTH_KM + ' km down, at about ' + round1(arcStartMyr(rate, dip)) + ' million years';
      }
      return s + '. Earthquakes occur all along the sinking plate.';
    }
    if (id === 'cc-conv') {
      if (!collided(rate, myr)) {
        return head + 'The ocean floor between the two continents is still being pulled down at a trench, with a volcanic arc behind it; about ' + commas(gapKm(rate, myr)) +
          ' km of ocean is left, and the continents meet at about ' + round1(collisionStartMyr(rate)) + ' million years.';
      }
      return head + 'The continents have met. Neither can sink, so the crust crumples, folds and thickens to about ' + Math.round(crustKm(rate, myr)) +
        ' km, and mountains rise about ' + round1(mountainKm(rate, myr)) + ' km high (the picture stretches heights). There are earthquakes but few volcanoes.';
    }
    if (id === 'o-div') {
      return head + b.does + ' About ' + commas(newCrustKm(rate, myr)) + ' km of new crust has formed, the youngest at the ridge. Eruptions and earthquakes are shallow.';
    }
    if (id === 'c-div') {
      return head + b.does + ' The two sides are about ' + commas(km(rate, myr)) + ' km farther apart' + (myr >= 5 ? ', and volcanoes grow in the valley' : '') + '.';
    }
    return head + b.does + ' A road and a stream that crossed the fault are now offset by about ' + moved + '. There are many shallow earthquakes and almost no volcanoes.';
  }

  global.PlatesModel = {
    RATE: RATE, TIME: TIME, DIP: DIP, BOUNDARIES: BOUNDARIES,
    ARC_DEPTH_KM: ARC_DEPTH_KM, MAX_DEPTH_KM: MAX_DEPTH_KM, ARC_LAG_MYR: ARC_LAG_MYR, GAP_KM: GAP_KM,
    SHALLOW_KM: SHALLOW_KM, INTERMEDIATE_KM: INTERMEDIATE_KM,
    boundary: boundary, isBoundary: isBoundary, isSubduction: isSubduction,
    km: km, slabDepth: slabDepth, arcDistance: arcDistance, maxReach: maxReach, depthBand: depthBand,
    slabMax: slabMax, slabLength: slabLength, slabTip: slabTip,
    arcStartMyr: arcStartMyr, collisionStartMyr: collisionStartMyr, collided: collided, gapKm: gapKm,
    arcPresent: arcPresent, arcGrowth: arcGrowth, trenchDepthKm: trenchDepthKm,
    mountainKm: mountainKm, crustKm: crustKm, newCrustKm: newCrustKm, crustAgeAt: crustAgeAt, distAtAge: distAtAge,
    riftDepth: riftDepth, offsetKm: offsetKm, growth: growth, quakeSample: quakeSample,
    landforms: landforms, sentence: sentence, commas: commas, round1: round1, clamp: clamp,
    fingernail: function (rate) { return rate < 10; },
    pace: function (rate) { return rate < 2 ? 'Slower than fingernails grow.' : rate <= 6 ? 'About as fast as fingernails grow.' : rate < 10 ? 'A little faster than fingernails grow.' : ''; }
  };
})(typeof window !== 'undefined' ? window : globalThis);
