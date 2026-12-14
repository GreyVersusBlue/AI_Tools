/* ss-model.js — the arithmetic and the data of 128 Solar System Scale (improvement list S14, AI-199).
   `window.ScaleModel`. Pure: no DOM, no storage, no clock. Held by
   Tools/solar-system-scale/test/ss-model.test.mjs (npm run test:solar-scale).

   WHERE THE NUMBERS COME FROM (each checked by hand against a reference, 2026-12-06):

     Mean distance from the Sun, in AU (a): the semi-major axes of JPL's "Keplerian Elements for
     Approximate Positions of the Major Planets" (ssd.jpl.nasa.gov/planets/approx_pos.html):
       Mercury 0.38710, Venus 0.72333, Earth 1.00000, Mars 1.52371, Jupiter 5.20289,
       Saturn 9.53668, Uranus 19.18916, Neptune 30.06992, rounded to three or four figures here.
       (Other tables give Saturn 9.55 to 9.58, Uranus 19.2 and Neptune 30.1: the planets' pulls on
       each other move an orbit's average a little, and the page's pairs of distance and period
       must obey P^2 = a^3, which these do to within 0.15 percent.)
     Diameter, km: the NASA Planetary Fact Sheet's volumetric mean diameters, to four figures:
       Mercury 4,879, Venus 12,104, Earth 12,742, Mars 6,779, Jupiter 139,820 (the equator is
       142,984 km: a planet spun fast is a little flat), Saturn 116,460 (equator 120,536 km),
       Uranus 50,724, Neptune 49,244. Sun 1,392,700 km. Moon 3,474 km, at a mean 384,400 km.
     Orbital period (sidereal), Earth years: Mercury 0.2408 (87.97 d), Venus 0.6152 (224.70 d),
       Earth 1.0000, Mars 1.8808 (686.98 d), Jupiter 11.862, Saturn 29.457, Uranus 84.02,
       Neptune 164.8.
     Surface gravity, m/s^2 (NASA Planetary Fact Sheet; the gas giants' is at the 1 bar cloud tops):
       Mercury 3.70, Venus 8.87, Earth 9.81 (standard 9.80665), Mars 3.71, Jupiter 24.79,
       Saturn 10.44, Uranus 8.87, Neptune 11.15, Moon 1.62. Weight is m g (newtons); a bathroom
       scale set on Earth reads m g / 9.81 kg; the same push-off lifts h0 * 9.81 / g.
     1 AU = 149,597,871 km (the IAU's 2012 value: 149,597,870.7 km). A year here is the Julian
       year, 31,557,600 s.

   THE SCALE MODEL. For a Sun that is S cm across, any length in km becomes km * S / 1,392,700 cm.
   With S = 24.0 cm (a basketball) 1 AU is 25.78 m, Earth is 2.2 mm across and Neptune is 775 m
   away; a pace of 0.75 m makes Neptune about 1,034 paces.

   THE TWO PICTURES. Readable: the orbit's radius in pixels is 270 sqrt(a / 30.07), so Neptune's
   orbit is 270 px and the spacing is squeezed; planet dots are enlarged or, at "True", are drawn to
   the Sun's size at 20 px radius (a planet under 1.5 px is drawn as a 1.5 px dot). Distances to
   scale: 9 px per AU (Neptune at 270.6 px), or 135 px per AU in the inner zoom. Every orbit is a
   circle; the real ones are slightly oval (eccentricity at most 0.21, Mercury's), which this page
   says on the picture.

   ORBIT SPEED is the circumference over the period, v = 2 pi a / P, the speed of a planet on the
   circle drawn here. Mercury's comes to 47.9 km/s; NASA's average for its real oval orbit is
   47.4 km/s, which is why the test allows 2 percent. */
(function (global) {
  'use strict';

  var TAU = 2 * Math.PI;
  var AU_KM = 149597871;
  var SUN_KM = 1392700;
  var MOON_KM = 3474;
  var MOON_DIST_KM = 384400;
  var YEAR_S = 31557600;
  var COMPRESS_PX = 270;          // the outer orbit in the readable layout
  var NEPTUNE_AU = 30.07;
  var PX_PER_AU = 9;              // distances to scale
  var PX_PER_AU_ZOOM = 135;       // the inner zoom, 0 to 2 AU
  var ZOOM_AU = 2;

  var PLANETS = [
    { id: 'mercury', name: 'Mercury', a: 0.387, d: 4879, P: 0.2408, start: 25, g: 3.7 },
    { id: 'venus', name: 'Venus', a: 0.723, d: 12104, P: 0.6152, start: 290, g: 8.87 },
    { id: 'earth', name: 'Earth', a: 1.000, d: 12742, P: 1.0000, start: 150, g: 9.81 },
    { id: 'mars', name: 'Mars', a: 1.524, d: 6779, P: 1.8808, start: 60, g: 3.71 },
    { id: 'jupiter', name: 'Jupiter', a: 5.203, d: 139820, P: 11.862, start: 205, g: 24.79 },
    { id: 'saturn', name: 'Saturn', a: 9.537, d: 116460, P: 29.457, start: 330, g: 10.44 },
    { id: 'uranus', name: 'Uranus', a: 19.19, d: 50724, P: 84.02, start: 100, g: 8.87 },
    { id: 'neptune', name: 'Neptune', a: 30.07, d: 49244, P: 164.8, start: 240, g: 11.15 }
  ];
  /* surface gravity, m/s^2 (NASA Planetary Fact Sheet; Earth's is the 9.81 the jump formula divides by).
     Jupiter, Saturn, Uranus and Neptune have no surface: theirs is at the cloud tops (1 bar). */
  var EARTH_G = 9.81;
  var MOON_G = 1.62;
  var IDS = PLANETS.map(function (p) { return p.id; });

  /* the Sun's stand-ins, in cm across: a men's basketball is 75 cm round (23.9 cm across), a
     size-5 soccer ball 68 to 70 cm round (about 22 cm), a grapefruit is about 11 cm */
  var SUNS = {
    basketball: { cm: 24, label: 'Basketball', noun: 'a basketball' },
    soccer: { cm: 22, label: 'Soccer ball', noun: 'a soccer ball' },
    grapefruit: { cm: 11, label: 'Grapefruit', noun: 'a grapefruit' }
  };
  var RANGES = {
    custom: { min: 1, max: 200, step: 0.5, value: 24 },
    pace: { min: 0.3, max: 1.2, step: 0.05, value: 0.75 }
  };

  function planet(id) {
    for (var i = 0; i < PLANETS.length; i++) if (PLANETS[i].id === id) return PLANETS[i];
    return null;
  }
  function need(id) { var p = planet(id); if (!p) throw new Error('no planet ' + id); return p; }

  /* ── weight and jumping ── */
  function weight(kg, g) { return kg * g; }                              // newtons
  function scaleKg(kg, g) { return kg * g / EARTH_G; }                   // what a bathroom scale (set on Earth) would read
  function jump(h0, g) { return h0 * EARTH_G / g; }                      // same push-off as an h0 jump on Earth

  /* ── the scale model ── */
  function cmPerKm(S) { return S / SUN_KM; }
  function modelCm(km, S) { return km * S / SUN_KM; }                    // any length in km, as cm
  function mPerAU(S) { return AU_KM * S / SUN_KM / 100; }                // 25.78 at S = 24
  function distanceM(id, S) { return need(id).a * mPerAU(S); }
  function diameterCm(id, S) { return modelCm(need(id).d, S); }
  function moonModel(S) { return { diameterCm: modelCm(MOON_KM, S), distanceCm: modelCm(MOON_DIST_KM, S) }; }
  function sunsAcrossToEarth() { return AU_KM / SUN_KM; }                // 107.4 Sun-widths from the Sun to Earth
  function earthsAcrossSun() { return SUN_KM / need('earth').d; }        // 109.3
  function paces(m, pace) { return pace > 0 ? m / pace : NaN; }

  /* ── what the orbits say ── */
  function auKm(a) { return a * AU_KM; }
  function distanceMillionKm(id) { return need(id).a * AU_KM / 1e6; }
  function orbitSpeed(id) { var p = need(id); return TAU * p.a * AU_KM / (p.P * YEAR_S); }     // km/s
  function keplerRatio(id) { var p = need(id); return p.P * p.P / (p.a * p.a * p.a); }         // 1 when P^2 = a^3
  /* where a planet is, degrees counterclockwise from the right, `years` after the start */
  function angleAt(id, years) {
    var p = need(id), d = (p.start - 360 * years / p.P) % 360;
    return d < 0 ? d + 360 : d;
  }
  /* turning "1 month" into years, and the steps of the Time control */
  var RATES = { month: 1 / 12, year: 1, decade: 10 };      // years of sim time per second of watching
  var STEP_YEARS = 1 / 12;

  /* ── the two layouts ── */
  function compressedRadius(a) { return COMPRESS_PX * Math.sqrt(a / NEPTUNE_AU); }
  function scaleRadius(a, zoom) { return a * (zoom ? PX_PER_AU_ZOOM : PX_PER_AU); }
  function enlargedRadius(id) { return 3.5 + 7 * Math.sqrt(need(id).d / 139820); }               // a planet's dot, px, not to scale
  var TRUE_SUN_RADIUS = 20;                                                                      // px, in "True" sizes
  function trueRadius(id) { return Math.max(1.5, TRUE_SUN_RADIUS * need(id).d / SUN_KM); }       // sized to the Sun's 20 px
  function trueRadiusRaw(id) { return TRUE_SUN_RADIUS * need(id).d / SUN_KM; }

  /* ── words for lengths: everyday units ── */
  function fix(v, d) { return v.toFixed(d); }
  function sizeText(cm) {                                  // a size across, from cm
    if (cm >= 100) return fix(cm / 100, 2) + ' m';
    if (cm >= 1) return fix(cm, 1) + ' cm';
    var mm = cm * 10;
    return fix(mm, mm < 1 ? 2 : 1) + ' mm';
  }
  function distanceText(m) {                               // a distance away, from m
    if (m >= 1000) return fix(m / 1000, 2) + ' km';
    if (m >= 1) return fix(m, 1) + ' m';
    return fix(m * 100, 1) + ' cm';
  }
  function pacesText(n) { return Math.round(n).toLocaleString('en-US') + (Math.round(n) === 1 ? ' pace' : ' paces'); }
  function bigNumber(n) { return Math.round(n).toLocaleString('en-US'); }

  /* "Earth: 2.2 mm, 25.8 m away" */
  function lineFor(id, S) { return need(id).name + ': ' + sizeText(diameterCm(id, S)) + ', ' + distanceText(distanceM(id, S)) + ' away'; }

  /* Labels that must not overlap: each { x, y, w, h } (y the top). Returns the labels moved down, in
     the order given, until no two overlap; each keeps its x. Pure. */
  function overlaps(a, b) { return a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h; }
  function spreadLabels(items) {
    var out = [];
    var order = items.map(function (it, i) { return i; }).sort(function (i, j) { return items[i].y - items[j].y || i - j; });
    var placed = [];
    order.forEach(function (i) {
      var it = { x: items[i].x, y: items[i].y, w: items[i].w, h: items[i].h };
      for (var guard = 0; guard < 60; guard++) {
        var hit = null;
        for (var k = 0; k < placed.length; k++) if (overlaps(it, placed[k])) { hit = placed[k]; break; }
        if (!hit) break;
        it.y = hit.y + hit.h + 1;
      }
      placed.push(it);
      out[i] = it;
    });
    return out;
  }

  /* the labels of the Model walk's mini-map: one row each, cycling through `rows` rows, so that
     planets 9 px apart do not print over each other */
  function stagger(index, rows) { return index % rows; }

  /* ── the scrolling strip: its scale is 464 px per AU whatever the Sun is made of ── */
  var WALK_PX_PER_AU = 464;
  function walkMax() { return 31; }                       // AU: the strip scrolls from the Sun past Neptune
  function walkX(au, atAU) { return 450 + (au - atAU) * WALK_PX_PER_AU; }

  global.ScaleModel = {
    AU_KM: AU_KM, SUN_KM: SUN_KM, MOON_KM: MOON_KM, MOON_DIST_KM: MOON_DIST_KM, YEAR_S: YEAR_S,
    EARTH_G: EARTH_G, MOON_G: MOON_G, weight: weight, scaleKg: scaleKg, jump: jump,
    COMPRESS_PX: COMPRESS_PX, NEPTUNE_AU: NEPTUNE_AU, PX_PER_AU: PX_PER_AU, PX_PER_AU_ZOOM: PX_PER_AU_ZOOM, ZOOM_AU: ZOOM_AU,
    WALK_PX_PER_AU: WALK_PX_PER_AU, TRUE_SUN_RADIUS: TRUE_SUN_RADIUS,
    PLANETS: PLANETS, IDS: IDS, SUNS: SUNS, RANGES: RANGES, RATES: RATES, STEP_YEARS: STEP_YEARS,
    planet: planet, cmPerKm: cmPerKm, modelCm: modelCm, mPerAU: mPerAU, distanceM: distanceM, diameterCm: diameterCm,
    moonModel: moonModel, sunsAcrossToEarth: sunsAcrossToEarth, earthsAcrossSun: earthsAcrossSun, paces: paces,
    auKm: auKm, distanceMillionKm: distanceMillionKm, orbitSpeed: orbitSpeed, keplerRatio: keplerRatio, angleAt: angleAt,
    compressedRadius: compressedRadius, scaleRadius: scaleRadius, enlargedRadius: enlargedRadius,
    trueRadius: trueRadius, trueRadiusRaw: trueRadiusRaw,
    sizeText: sizeText, distanceText: distanceText, pacesText: pacesText, bigNumber: bigNumber, lineFor: lineFor,
    spreadLabels: spreadLabels, stagger: stagger, walkMax: walkMax, walkX: walkX
  };
})(typeof window !== 'undefined' ? window : this);
