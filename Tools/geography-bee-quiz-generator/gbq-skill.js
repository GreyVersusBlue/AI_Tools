/* Geography Bee / Map Skills Quiz Generator (062): the drawn skill questions
   (improvement list H10, step 2). Three kinds, each worked out from a seed:

     latlong    which of four lettered dots is at a latitude and longitude, on
                a map with a labelled 10 degree grid
     scale      about how far apart two dots are, by the map's scale bar
     direction  which of the eight compass points dot B lies in from dot A

   Nothing about an answer is typed: a row is [id, kind, crop, seed], and the
   dots, the question, the answer and the four choices all come from those, so
   a question draws the same every time. gbq-map.js's renderSkill() draws the
   `scene` this file makes. A plain script with no DOM and no storage;
   publishes window.GeographyBeeSkills. Only 062 loads it, so these are not in
   the site's question bank (gbq-bank.js): a question without its map is none.

   THE MAPS ARE PLATE CARRÉE, as every map here is. For `scale` and `direction`
   the picture is made `aspect` times as tall, 1/cos of the latitude midway
   between the two dots, which makes a mile the same length on screen east-west
   and north-south there. That is what lets one scale bar and the plain screen
   directions be right. `latlong` is not stretched; a grid reads the same.

   Held by test/skill-questions.test.mjs, which works every question out again
   by its own arithmetic over many seeds. */
(function (global) {
  'use strict';

  var CATEGORY = 'skills';
  var CAT_LABEL = 'Drawn Map Skills';
  var EARTH_MILES = 6371 * 0.621371;
  var MILES_PER_DEGREE = EARTH_MILES * Math.PI / 180;

  /* The bounds are 046's BASE_MAP_PRESETS for the same keys (the test holds
     them together); `dataset` is which vendored outline file draws the land. */
  var CROPS = {
    'usa-48': { dataset: 'us', area: 'north-america', bounds: { north: 50, south: 24, west: -125, east: -66.5 } },
    africa: { dataset: 'world', area: 'africa', bounds: { north: 38, south: -36, west: -20, east: 53 } },
    europe: { dataset: 'world', area: 'europe', bounds: { north: 72, south: 34, west: -25, east: 45 } },
    'south-america': { dataset: 'world', area: 'south-america', bounds: { north: 14, south: -56, west: -82, east: -33 } },
    oceania: { dataset: 'world', area: 'oceania', bounds: { north: 0, south: -48, west: 110, east: 180 } }
  };

  var DIRECTIONS = ['North', 'Northeast', 'East', 'Southeast', 'South', 'Southwest', 'West', 'Northwest'];
  var LETTERS = ['A', 'B', 'C', 'D'];

  /* Append only: a teacher's hidden-question list points at these ids. */
  var ROWS = [
    ['bi300', 'latlong', 'usa-48', 1], ['bi301', 'latlong', 'usa-48', 2], ['bi302', 'latlong', 'usa-48', 3],
    ['bi303', 'latlong', 'africa', 1], ['bi304', 'latlong', 'africa', 2], ['bi305', 'latlong', 'africa', 4],
    ['bi306', 'latlong', 'south-america', 1], ['bi307', 'latlong', 'south-america', 2],
    ['bi308', 'latlong', 'europe', 2], ['bi309', 'latlong', 'europe', 4],
    ['bi310', 'latlong', 'oceania', 1], ['bi311', 'latlong', 'oceania', 13],
    ['bi312', 'scale', 'usa-48', 1], ['bi313', 'scale', 'usa-48', 2], ['bi314', 'scale', 'africa', 1],
    ['bi315', 'scale', 'africa', 7], ['bi316', 'scale', 'south-america', 1], ['bi317', 'scale', 'south-america', 5],
    ['bi318', 'scale', 'europe', 9], ['bi319', 'scale', 'oceania', 9],
    ['bi320', 'direction', 'usa-48', 1], ['bi321', 'direction', 'usa-48', 4], ['bi322', 'direction', 'africa', 2],
    ['bi323', 'direction', 'africa', 5], ['bi324', 'direction', 'south-america', 3], ['bi325', 'direction', 'europe', 7],
    ['bi326', 'direction', 'europe', 34], ['bi327', 'direction', 'oceania', 112]
  ];

  /* mulberry32, the same generator the page seeds a quiz version with. */
  function makeRng(seed) {
    var a = seed >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) >>> 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function pick(list, rng) { return list[Math.floor(rng() * list.length)]; }
  function shuffled(list, rng) {
    var out = list.slice();
    for (var i = out.length - 1; i > 0; i--) {
      var j = Math.floor(rng() * (i + 1));
      var t = out[i]; out[i] = out[j]; out[j] = t;
    }
    return out;
  }
  function rad(d) { return d * Math.PI / 180; }
  function miles(a, b) {
    var h = Math.pow(Math.sin(rad(b.lat - a.lat) / 2), 2) +
      Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.pow(Math.sin(rad(b.lon - a.lon) / 2), 2);
    return 2 * EARTH_MILES * Math.asin(Math.sqrt(h));
  }
  function initialBearing(a, b) {
    var dl = rad(b.lon - a.lon);
    var y = Math.sin(dl) * Math.cos(rad(b.lat));
    var x = Math.cos(rad(a.lat)) * Math.sin(rad(b.lat)) - Math.sin(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.cos(dl);
    return (Math.atan2(y, x) * 180 / Math.PI + 360) % 360;
  }
  function flatBearing(east, north) { return (Math.atan2(east, north) * 180 / Math.PI + 360) % 360; }
  function offBy(bearing, centre) { return Math.abs((bearing - centre + 540) % 360 - 180); }

  function degreeText(value, plus, minus, zero) {
    return value === 0 ? '0° (' + zero + ')' : Math.abs(value) + '° ' + (value > 0 ? plus : minus);
  }
  function latText(lat) { return degreeText(lat, 'N', 'S', 'the equator'); }
  function lonText(lon) { return degreeText(lon, 'E', 'W', 'the prime meridian'); }

  /* ---------- latitude and longitude ---------- */
  /* The grid lines a dot may sit on: every tenth degree at least five degrees
     inside the map, so its letter has room and its line is labelled. */
  function tens(low, high) {
    var out = [];
    for (var v = Math.ceil((low + 5) / 10) * 10; v <= high - 5; v += 10) out.push(v + 0); // + 0: never -0
    return out;
  }
  function latlong(crop, rng) {
    var b = crop.bounds;
    var lats = tens(b.south, b.north), lons = tens(b.west, b.east);
    var lat = pick(lats, rng), lon = pick(lons, rng);
    var otherLats = shuffled(lats.filter(function (v) { return v !== lat; }), rng);
    var otherLons = shuffled(lons.filter(function (v) { return v !== lon; }), rng);
    /* Right latitude only, right longitude only, and neither. */
    var spots = shuffled([
      { lat: lat, lon: lon, right: true },
      { lat: lat, lon: otherLons[0] },
      { lat: otherLats[0], lon: lon },
      { lat: otherLats[otherLats.length - 1], lon: otherLons[otherLons.length - 1] }
    ], rng);
    var dots = spots.map(function (s, i) { return { label: LETTERS[i], lat: s.lat, lon: s.lon }; });
    var right = 0;
    spots.forEach(function (s, i) { if (s.right) right = i; });
    return {
      q: 'Which dot is at ' + latText(lat) + ', ' + lonText(lon) + '?',
      a: 'Dot ' + LETTERS[right],
      options: LETTERS.map(function (l) { return 'Dot ' + l; }),
      keepOrder: true,
      scene: { dots: dots, aspect: 1, grid: 10, target: { lat: lat, lon: lon } }
    };
  }

  /* ---------- two dots ---------- */
  /* Corners the drawing keeps for itself: the scale bar bottom left, the north
     arrow top right. */
  function covered(kind, b, p) {
    var x = (p.lon - b.west) / (b.east - b.west), y = (p.lat - b.south) / (b.north - b.south);
    return kind === 'scale' ? x < 0.45 && y < 0.34 : x > 0.76 && y > 0.7;
  }
  function randomPoint(b, rng) {
    function between(low, high) { return Math.round((low + 6 + rng() * (high - low - 12)) * 2) / 2; }
    return { lat: between(b.south, b.north), lon: between(b.west, b.east) };
  }
  function twoDots(kind, crop, rng) {
    var b = crop.bounds;
    var A = randomPoint(b, rng), B = randomPoint(b, rng);
    if (covered(kind, b, A) || covered(kind, b, B)) return null;
    var mid = (A.lat + B.lat) / 2;
    var east = (B.lon - A.lon) * Math.cos(rad(mid)), north = B.lat - A.lat;
    /* Apart on screen by at least a quarter of the map's shorter side. */
    var width = (b.east - b.west) * Math.cos(rad(mid)), height = b.north - b.south;
    if (Math.hypot(east, north) < 0.25 * Math.min(width, height)) return null;
    return {
      A: A, B: B, mid: mid, east: east, north: north,
      scene: {
        dots: [{ label: 'A', lat: A.lat, lon: A.lon }, { label: 'B', lat: B.lat, lon: B.lon }],
        aspect: 1 / Math.cos(rad(mid)), midLat: mid
      }
    };
  }

  /* ---------- scale ---------- */
  var STEP = 1.6; // each choice is this many times the one below it
  function hundred(v) { return Math.round(v / 100) * 100; }
  function scale(crop, rng) {
    var two = twoDots('scale', crop, rng);
    if (!two || Math.abs(two.north) > 10) return null; // east-west scale drifts with latitude
    var truth = miles(two.A, two.B);
    var byBar = Math.hypot(two.east, two.north) * MILES_PER_DEGREE; // what a ruler and the bar give
    var right = hundred(truth);
    if (truth < 600 || truth > 2600) return null;
    if (Math.abs(right - truth) > 0.05 * truth || Math.abs(right - byBar) > 0.08 * byBar || Math.abs(byBar - truth) > 0.05 * truth) return null;
    var across = (crop.bounds.east - crop.bounds.west) * Math.cos(rad(two.mid)) * MILES_PER_DEGREE;
    var bar = [500, 200, 1000].filter(function (n) { return right / n >= 1.3 && right / n <= 4 && n / across >= 0.12 && n / across <= 0.35; })[0];
    if (!bar) return null;
    var place = Math.floor(rng() * 4);
    var choices = [0, 1, 2, 3].map(function (k) { return k === place ? right : hundred(right * Math.pow(STEP, k - place)); });
    for (var k = 0; k < 4; k++) {
      if (choices[k] < 200 || (k && choices[k] < choices[k - 1] * 1.3)) return null;
      if (k !== place && Math.abs(choices[k] - truth) < 0.3 * truth) return null;
    }
    var options = choices.map(function (n) { return 'About ' + n.toLocaleString('en-US') + ' miles'; });
    two.scene.barMiles = bar;
    return { q: 'Use the scale bar. About how far is dot A from dot B?', a: options[place], options: options, keepOrder: true, scene: two.scene };
  }

  /* ---------- direction ---------- */
  function direction(crop, rng) {
    var two = twoDots('direction', crop, rng);
    if (!two || miles(two.A, two.B) > 1600) return null;
    var onScreen = flatBearing(two.east, two.north);
    var at = Math.round(onScreen / 45) % 8, centre = at * 45;
    /* Well inside its eighth on the picture, and the same eighth by the raw
       degrees and by the great circle, so no way of reading it disagrees. */
    if (offBy(onScreen, centre) > 10) return null;
    if (offBy(flatBearing(two.B.lon - two.A.lon, two.B.lat - two.A.lat), centre) > 20) return null;
    if (offBy(initialBearing(two.A, two.B), centre) > 20) return null;
    /* Wrong choices are at least a right angle away. */
    var wrong = shuffled([2, 3, 4, 5, 6], rng).slice(0, 3).map(function (step) { return DIRECTIONS[(at + step) % 8]; });
    return { q: 'Which direction is dot B from dot A?', a: DIRECTIONS[at], options: shuffled([DIRECTIONS[at]].concat(wrong), rng), keepOrder: false, scene: two.scene };
  }

  var KINDS = { latlong: latlong, scale: scale, direction: direction };

  /** The question a kind, crop and seed make. The same three give the same
      question; a draw that breaks a rule is thrown away and the next taken. */
  function generate(kind, cropKey, seed) {
    var crop = CROPS[cropKey], make = KINDS[kind];
    if (!crop || !make) return null;
    var rng = makeRng(Math.imul(seed >>> 0, 104729) ^ (kind.length * 7919 + cropKey.length * 31 + cropKey.charCodeAt(0)));
    for (var tries = 0; tries < 20000; tries++) {
      var out = make(crop, rng);
      if (!out) continue;
      out.scene.kind = kind;
      out.scene.crop = cropKey;
      out.scene.dataset = crop.dataset;
      out.scene.bounds = { north: crop.bounds.north, south: crop.bounds.south, west: crop.bounds.west, east: crop.bounds.east };
      return out;
    }
    return null;
  }

  /** The built-in drawn questions, shaped as gbq-bank.js's items() are, with
      `skill`, `scene`, the four `options` and whether their order is kept. */
  function items() {
    return ROWS.map(function (row) {
      var made = generate(row[1], row[2], row[3]);
      return {
        id: row[0], category: CATEGORY, custom: false, q: made.q, a: made.a, area: CROPS[row[2]].area,
        skill: { kind: row[1], seed: row[3], crop: row[2] },
        options: made.options, keepOrder: made.keepOrder, scene: made.scene
      };
    });
  }

  global.GeographyBeeSkills = {
    CATEGORY: CATEGORY, CAT_LABEL: CAT_LABEL, CROPS: CROPS, DIRECTIONS: DIRECTIONS, ROWS: ROWS,
    generate: generate, items: items
  };
})(window);
