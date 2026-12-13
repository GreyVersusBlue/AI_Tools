// msd-logic.js — 117 Map Scale & Distance Generator's arithmetic (H17, AI-174). Pure: no DOM,
// no fetch, no storage. The page (Tools/117-map-scale-distance.html) and msd-map.js draw what
// this module works out, and test/msd-logic.test.mjs holds it.
//
// THE PROJECTION, AND WHY THE KEY IS HONEST
//
// The map is 046's plate carrée crop (x linear in longitude, y linear in latitude, through
// bmg-latlong.js's `fromLatLon`/`toLatLon`), with one change: the frame's width is the
// longitude span times cos(middle latitude), so one map unit is the same number of kilometres
// east-west and north-south along the map's middle line (an equirectangular map with its
// standard parallel at the middle, rather than at the equator). The scale bar is
// `metersPerMapPixel` at the middle row, i.e. 046's own east-west scale, which with this frame
// is also the north-south scale. Away from the middle, east-west distances are stretched (north
// of it, in the northern hemisphere) or shrunk, which is why the page says "accurate along the
// middle of the map" and never claims one true scale.
//
// A question's answer is what a student gets with a ruler and the printed bar: the straight
// line on the page times the bar's scale. Every pair of cities is also measured along the globe
// (haversine), and a pair whose page distance differs from that by more than 10% is never asked
// about (`MAX_ERROR`). The key gives "about N (accept N-10% to N+10%)".
//
// Cities: copied from the Timeline Builder's gazetteer (Tools/timeline-builder/tlb-places.js),
// which is not loaded. Dakar, Addis Ababa, Casablanca and Kinshasa are not in it; their
// coordinates were read from two sources each on 2026-12-05 (geodatos.net and Wikipedia or
// WorldAtlas or latlong.net, which agree to 0.01 degree after rounding; HISTORY, AI-174).

import { metersPerMapPixel, fromLatLon, toLatLon, computeScaleBar } from '../blank-map-generator/bmg-latlong.js';

export const EARTH_RADIUS_KM = 6371;
export const MI_PER_KM = 0.621371;
/** The largest allowed gap between the page answer and the globe, as a fraction of the globe. */
export const MAX_ERROR = 0.10;
/** The width of every frame, in map units (the SVG's viewBox width). */
export const VIEW_W = 1000;
export const LETTERS = ['A', 'B', 'C', 'D', 'E', 'F'];
export const COMPASS = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
export const COMPASS_WORDS = {
  N: 'north', NE: 'northeast', E: 'east', SE: 'southeast',
  S: 'south', SW: 'southwest', W: 'west', NW: 'northwest',
};
export const STYLES = ['distance', 'pair', 'closer', 'bearing'];
export const STYLE_LABELS = {
  distance: 'How far is it from A to B?',
  pair: 'Which two cities are about … apart?',
  closer: 'Is B closer to A or to C?',
  bearing: 'In what direction is B from A?',
};

/* The three maps. `bounds` is 046's preset (bmg-vector.js BASE_MAP_PRESETS), kept here as the
   fallback the page uses if that module cannot be read; the test holds the two equal. */
export const MAPS = {
  'usa-48': {
    key: 'usa-48', label: 'United States (lower 48)', dataset: 'us', file: 'us-states-10m.json',
    bounds: { north: 50, south: 24, west: -125, east: -66.5 },
    cities: [
      { name: 'New York City', lat: 40.71, lon: -74.01 },
      { name: 'Chicago', lat: 41.88, lon: -87.63 },
      { name: 'Houston', lat: 29.76, lon: -95.37 },
      { name: 'Denver', lat: 39.74, lon: -104.99 },
      { name: 'Los Angeles', lat: 34.05, lon: -118.24 },
      { name: 'Seattle', lat: 47.61, lon: -122.33 },
      { name: 'Atlanta', lat: 33.75, lon: -84.39 },
      { name: 'Miami', lat: 25.77, lon: -80.19 },
      { name: 'Washington, D.C.', lat: 38.91, lon: -77.04 },
      { name: 'New Orleans', lat: 29.95, lon: -90.07 },
      { name: 'San Francisco', lat: 37.77, lon: -122.42 },
      { name: 'Boston', lat: 42.36, lon: -71.06 },
    ],
  },
  europe: {
    key: 'europe', label: 'Europe', dataset: 'world', file: 'world-countries-110m.json',
    bounds: { north: 72, south: 34, west: -25, east: 45 },
    cities: [
      { name: 'London', lat: 51.51, lon: -0.13 },
      { name: 'Paris', lat: 48.86, lon: 2.35 },
      { name: 'Rome', lat: 41.90, lon: 12.50 },
      { name: 'Berlin', lat: 52.52, lon: 13.40 },
      { name: 'Madrid', lat: 40.42, lon: -3.70 },
      { name: 'Athens', lat: 37.98, lon: 23.73 },
      { name: 'Moscow', lat: 55.76, lon: 37.62 },
      { name: 'Istanbul', lat: 41.01, lon: 28.98 },
      { name: 'Vienna', lat: 48.21, lon: 16.37 },
      { name: 'Lisbon', lat: 38.72, lon: -9.14 },
    ],
  },
  africa: {
    key: 'africa', label: 'Africa', dataset: 'world', file: 'world-countries-110m.json',
    bounds: { north: 38, south: -36, west: -20, east: 53 },
    cities: [
      { name: 'Cairo', lat: 30.04, lon: 31.24 },
      { name: 'Lagos', lat: 6.52, lon: 3.38 },
      { name: 'Nairobi', lat: -1.29, lon: 36.82 },
      { name: 'Cape Town', lat: -33.92, lon: 18.42 },
      { name: 'Timbuktu', lat: 16.77, lon: -3.01 },
      { name: 'Dakar', lat: 14.69, lon: -17.44 },
      { name: 'Addis Ababa', lat: 9.03, lon: 38.74 },
      { name: 'Casablanca', lat: 33.59, lon: -7.61 },
      { name: 'Kinshasa', lat: -4.33, lon: 15.31 },
    ],
  },
};
export const MAP_KEYS = Object.keys(MAPS);

export const UNITS = {
  mi: { key: 'mi', label: 'miles', one: 'mile', perKm: MI_PER_KM },
  km: { key: 'km', label: 'kilometers', one: 'kilometer', perKm: 1 },
};

/* ── random numbers: seeded, so a saved worksheet prints the same every time ── */

export function rng(seed) {
  let a = (seed >>> 0) || 1;
  return function () {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffle(list, rand) {
  const a = list.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    const t = a[i]; a[i] = a[j]; a[j] = t;
  }
  return a;
}

/* ── geometry ── */

export function haversineKm(lat1, lon1, lat2, lon2) {
  const r = d => (d * Math.PI) / 180;
  const s1 = Math.sin(r(lat2 - lat1) / 2);
  const s2 = Math.sin(r(lon2 - lon1) / 2);
  const a = s1 * s1 + Math.cos(r(lat1)) * Math.cos(r(lat2)) * s2 * s2;
  return 2 * EARTH_RADIUS_KM * Math.asin(Math.min(1, Math.sqrt(a)));
}

/**
 * The frame for a map's bounds: the calibration bmg-latlong.js reads, the width (VIEW_W) and the
 * height that make one unit the same distance east-west and north-south along the middle
 * latitude, and that latitude.
 */
export function frameFor(bounds) {
  const midLat = (bounds.north + bounds.south) / 2;
  const lonSpan = Math.abs(bounds.east - bounds.west);
  const latSpan = Math.abs(bounds.north - bounds.south);
  const width = VIEW_W;
  const height = (VIEW_W * latSpan) / (lonSpan * Math.cos((midLat * Math.PI) / 180));
  const calibration = { north: bounds.north, south: bounds.south, west: bounds.west, east: bounds.east, projection: 'equirectangular' };
  return { calibration, width, height, midLat, kmPerUnit: metersPerMapPixel(calibration, width, height, height / 2) / 1000 };
}

/** A city's place on the frame, in map units. */
export function place(frame, city) {
  return fromLatLon(frame.calibration, frame.width, frame.height, city.lat, city.lon);
}

/** The latitude at a frame row (the inverse, for the test and the note). */
export function latAt(frame, y) {
  return toLatLon(frame.calibration, frame.width, frame.height, frame.width / 2, y).lat;
}

/** Compass point (0 = N, clockwise) of a vector given east and north components. */
function compassDeg(east, north) {
  const d = (Math.atan2(east, north) * 180) / Math.PI;
  return (d + 360) % 360;
}

export function pointOf(deg) {
  return COMPASS[Math.round(deg / 45) % 8];
}

/** The initial great-circle bearing from `a` to `b`, degrees clockwise from north. */
export function initialBearing(a, b) {
  const r = d => (d * Math.PI) / 180;
  const y = Math.sin(r(b.lon - a.lon)) * Math.cos(r(b.lat));
  const x = Math.cos(r(a.lat)) * Math.sin(r(b.lat)) - Math.sin(r(a.lat)) * Math.cos(r(b.lat)) * Math.cos(r(b.lon - a.lon));
  return (Math.atan2(y, x) * 180 / Math.PI + 360) % 360;
}

/**
 * Everything about one pair: the page distance (units and km by the bar), the globe distance,
 * the error, the page direction from `a` to `b`, the direction on the ground (east and north
 * components at the pair's mean latitude), the great-circle bearing at the start and at the end
 * of the shortest route, and whether the pair may be asked about.
 */
export function measurePair(frame, a, b) {
  const pa = place(frame, a), pb = place(frame, b);
  const dx = pb.x - pa.x, dy = pb.y - pa.y;
  const units = Math.hypot(dx, dy);
  const pageKm = units * frame.kmPerUnit;
  const globeKm = haversineKm(a.lat, a.lon, b.lat, b.lon);
  const error = Math.abs(pageKm - globeKm) / globeKm;
  const pageDeg = compassDeg(dx, -dy);
  const meanLat = ((a.lat + b.lat) / 2) * Math.PI / 180;
  const groundDeg = compassDeg((b.lon - a.lon) * Math.cos(meanLat), b.lat - a.lat);
  const startDeg = initialBearing(a, b);
  const endDeg = (initialBearing(b, a) + 180) % 360;
  return { units, pageKm, globeKm, error, ok: error <= MAX_ERROR, pageDeg, groundDeg, startDeg, endDeg };
}

/** How far `deg` sits from the nearest boundary between two of the eight points. */
function marginDeg(deg) {
  const off = ((deg % 45) + 45) % 45;
  return Math.abs(off - 22.5);
}

/**
 * A bearing question needs the page direction 8 degrees clear of a boundary, and the same point
 * on the ground, at the start of the shortest route on a globe and at its end, so a teacher who
 * checks the answer with a string on a globe gets it too (the Opus check, AI-174: Los Angeles to
 * New York City reads E on the page but starts NE on a globe, and is not asked).
 */
export function bearingOk(m) {
  const p = pointOf(m.pageDeg);
  return marginDeg(m.pageDeg) >= 8 && p === pointOf(m.groundDeg) && p === pointOf(m.startDeg) && p === pointOf(m.endDeg);
}

/* ── the scale bar ── */

/**
 * The bar: computeScaleBar at the middle row, aimed at about 45% of the frame's width, in 1-2-5
 * steps. Returns the bar's width in map units, its number, the unit, and its tick marks.
 */
export function scaleBar(frame, unit) {
  const bar = computeScaleBar(frame.calibration, frame.width, frame.height, frame.height / 2, 1, unit, frame.width * 0.45);
  if (!bar) return null;
  const value = parseFloat(bar.label);
  const lead = Math.round(value / Math.pow(10, Math.floor(Math.log10(value))));
  const parts = lead === 5 ? 5 : 4;
  const ticks = [];
  for (let i = 0; i <= parts; i++) ticks.push({ at: (bar.widthPx * i) / parts, value: (value * i) / parts });
  return { widthUnits: bar.widthPx, value, unit, parts, ticks };
}

/* ── rounding the answers ── */

function roundStep(v) { return v < 200 ? 5 : v < 1000 ? 10 : 50; }

export function roundAnswer(v) {
  const s = roundStep(v);
  return Math.round(v / s) * s;
}

/**
 * About N, and the accept range N-10%..N+10% rounded outward to whole tens (fives under 500),
 * worked in whole numbers so 3000 does not come out as 3310. When the distance along the globe
 * (`globe`, in the same unit) falls outside that, the range is widened to take it in, so a
 * student who knows the real distance is never marked wrong.
 */
export function acceptRange(n, globe) {
  const s = n < 500 ? 5 : 10;
  let low = Math.floor((n * 9) / 10 / s) * s;
  let high = Math.ceil((n * 11) / 10 / s) * s;
  if (globe != null && Number.isFinite(globe)) {
    const g = Math.round(globe);
    if (g < low) low = Math.floor(g / s) * s;
    if (g > high) high = Math.ceil(g / s) * s;
  }
  return { low, high };
}

export function fmt(n) {
  return Math.round(n).toLocaleString('en-US');
}

function inUnit(km, unit) { return km * UNITS[unit].perKm; }

/* ── choosing the six cities ── */

/** All 15 pairs of a city list, measured. */
export function allPairs(frame, cities) {
  const out = [];
  for (let i = 0; i < cities.length; i++) {
    for (let j = i + 1; j < cities.length; j++) {
      out.push(Object.assign({ i, j }, measurePair(frame, cities[i], cities[j])));
    }
  }
  return out;
}

/** The smallest gap, in map units, between two of the cities: under MIN_GAP their labels touch. */
export const MIN_GAP = 45;

/**
 * The number a "which two cities are about … apart?" question asks about for pair `p`, in
 * `unit`, or 0 when it cannot be asked: the page distance rounded to a step that suits its size
 * (5 under 100, 10 under 250, 25 under 500, 50 under 2,000, else 100), within 5% of the page
 * distance, and every other pair more than 20% away from that number and from `p`'s own length,
 * so only one pair answers it.
 */
export function pairTarget(p, pairs, unit) {
  if (!p.ok) return 0;
  const raw = inUnit(p.pageKm, unit);
  const step = raw < 100 ? 5 : raw < 250 ? 10 : raw < 500 ? 25 : raw < 2000 ? 50 : 100;
  const target = Math.round(raw / step) * step;
  if (!target || Math.abs(raw - target) / target > 0.05) return 0;
  const clash = pairs.some(o => o !== p && (Math.abs(inUnit(o.pageKm, unit) - target) / target <= 0.2 || Math.abs(o.pageKm - p.pageKm) / p.pageKm <= 0.2));
  return clash ? 0 : target;
}

/**
 * Six cities for a seed: up to 60 seeded draws, keeping the first with no two closer than
 * MIN_GAP, at least eight askable pairs and a pair a "which two" question can ask about in
 * miles and in kilometers (AI-313: before, a third of the Europe and Africa sheets had none),
 * else the draw that comes nearest (a "which two" pair first, then the most askable pairs).
 * Letters A-F follow the draw's order.
 */
export function pickCities(mapKey, seed, bounds) {
  const map = MAPS[mapKey];
  const frame = frameFor(bounds || map.bounds);
  const rand = rng(seed);
  let best = null;
  for (let t = 0; t < 60; t++) {
    const six = shuffle(map.cities, rand).slice(0, 6);
    const pairs = allPairs(frame, six);
    if (pairs.some(p => p.units < MIN_GAP)) continue;
    const askable = pairs.filter(p => p.ok).length;
    const two = pairs.some(p => pairTarget(p, pairs, 'mi') && pairTarget(p, pairs, 'km')) ? 1 : 0;
    const score = two * 100 + askable;
    if (!best || score > best.score) best = { six, score };
    if (askable >= 8 && two) break;
  }
  if (!best) best = { six: map.cities.slice(0, 6), score: 0 };
  return best.six.map((c, k) => Object.assign({ letter: LETTERS[k] }, c));
}

/* ── the questions ── */

function cityRef(c) { return c.letter + ' (' + c.name + ')'; }

/**
 * Questions for a worksheet. `opts`: { map, seed, count, unit, styles, bounds }. Returns
 * { map, frame, cities, bar, questions }; each question is
 * { n, style, text, short (the text without the list of choices, for the key), answer, accept?, detail,
 * pair: [i, j], third? }.
 * Styles are taken in turn; a style with nothing left to ask drops out.
 */
export function makeQuestions(opts) {
  const mapKey = MAPS[opts.map] ? opts.map : 'usa-48';
  const unit = UNITS[opts.unit] ? opts.unit : 'mi';
  const count = Math.max(1, Math.min(12, Math.round(opts.count) || 8));
  const styles = (opts.styles && opts.styles.length ? opts.styles : STYLES).filter(s => STYLES.includes(s));
  const seed = (opts.seed >>> 0) || 1;
  const bounds = opts.bounds || MAPS[mapKey].bounds;
  const frame = frameFor(bounds);
  const cities = pickCities(mapKey, seed, bounds);
  const bar = scaleBar(frame, unit);
  const pairs = allPairs(frame, cities);
  const askable = pairs.filter(p => p.ok);
  const rand = rng(seed ^ 0x9E3779B9);
  const u = UNITS[unit];
  const dist = p => roundAnswer(inUnit(p.pageKm, unit));
  const pairOf = (i, j) => pairs.find(p => (p.i === i && p.j === j) || (p.i === j && p.j === i));

  // A pair a "which two" question can ask about goes to the back of the distance pool, so a
  // distance question (asked first) does not use it up: the two never share a pair.
  const twoOk = new Set(askable.filter(p => pairTarget(p, pairs, unit)));
  const byTwo = list => list.filter(p => !twoOk.has(p)).concat(list.filter(p => twoOk.has(p)));
  const pools = {
    distance: byTwo(shuffle(askable, rand)).map(p => {
      const [a, b] = rand() < 0.5 ? [p.i, p.j] : [p.j, p.i];
      const n = dist(p);
      const g = roundAnswer(inUnit(p.globeKm, unit));
      const r = acceptRange(n, g);
      return {
        style: 'distance', pair: [a, b],
        text: 'How far is it from ' + cities[a].letter + ' to ' + cities[b].letter + '?',
        answer: 'About ' + fmt(n) + ' ' + u.label + ' (accept ' + fmt(r.low) + ' to ' + fmt(r.high) + ')',
        value: n, accept: r,
        detail: cityRef(cities[a]) + ' to ' + cityRef(cities[b]) + '; along the globe about ' + fmt(g) + ' ' + u.label + '.',
      };
    }),
    pair: shuffle(askable, rand).map(p => {
      // Every other pair more than 20% from the asked number and from the answer pair's own length.
      const target = pairTarget(p, pairs, unit);
      if (!target) return null;
      return {
        style: 'pair', pair: [p.i, p.j],
        text: 'Which two cities are about ' + fmt(target) + ' ' + u.label + ' apart?',
        answer: cities[p.i].letter + ' and ' + cities[p.j].letter,
        value: target,
        detail: cityRef(cities[p.i]) + ' and ' + cityRef(cities[p.j]) + ', about ' + fmt(dist(p)) + ' ' + u.label + ' on the page; every other pair is more than 20% away from ' + fmt(target) + '.',
      };
    }).filter(Boolean),
    closer: [],
    bearing: shuffle(askable.filter(bearingOk), rand).map(p => {
      const [a, b] = rand() < 0.5 ? [p.i, p.j] : [p.j, p.i];
      const m = a === p.i ? p : measurePair(frame, cities[a], cities[b]);
      const pt = pointOf(m.pageDeg);
      return {
        style: 'bearing', pair: [a, b],
        text: 'In what direction is ' + cities[b].letter + ' from ' + cities[a].letter + '? (N, NE, E, SE, S, SW, W or NW)',
        short: 'In what direction is ' + cities[b].letter + ' from ' + cities[a].letter + '?',
        answer: pt + ' (' + COMPASS_WORDS[pt] + ')',
        value: pt,
        detail: cityRef(cities[b]) + ' from ' + cityRef(cities[a]) + '; the line on the page points ' + Math.round(m.pageDeg) + '° from north.',
      };
    }),
  };
  // "Is B closer to A or to C?": both pairs askable, one at least 25% longer than the other.
  for (let b = 0; b < cities.length; b++) {
    for (let a = 0; a < cities.length; a++) {
      for (let c = a + 1; c < cities.length; c++) {
        if (a === b || c === b) continue;
        const pa = pairOf(a, b), pc = pairOf(c, b);
        if (!pa.ok || !pc.ok) continue;
        const near = pa.pageKm < pc.pageKm ? a : c;
        const far = near === a ? c : a;
        const pn = pairOf(near, b), pf = pairOf(far, b);
        if (pf.pageKm < pn.pageKm * 1.25 || pf.globeKm <= pn.globeKm) continue;
        const [x, y] = rand() < 0.5 ? [a, c] : [c, a];
        pools.closer.push({
          style: 'closer', pair: [near, b], third: far,
          text: 'Is ' + cities[b].letter + ' closer to ' + cities[x].letter + ' or to ' + cities[y].letter + '?',
          answer: cities[near].letter,
          value: cities[near].letter,
          detail: cityRef(cities[b]) + ' is about ' + fmt(dist(pn)) + ' ' + u.label + ' from ' + cityRef(cities[near]) + ' and about ' + fmt(dist(pf)) + ' from ' + cityRef(cities[far]) + '.',
        });
      }
    }
  }
  pools.closer = shuffle(pools.closer, rand);

  const questions = [];
  const used = new Set();
  // An unordered pair is measured in at most two questions; a "closer" question measures two pairs.
  const uses = new Map();
  const measured = q => [q.pair].concat(q.third != null ? [[q.pair[1], q.third]] : []).map(p => p.slice().sort().join('-'));
  const live = styles.slice();
  let k = 0;
  while (questions.length < count && live.length) {
    const s = live[k % live.length];
    const pool = pools[s];
    let q = null;
    while (pool.length && !q) {
      const cand = pool.shift();
      // A distance and a "which two" question never share a pair: one would give the other away.
      const kind = s === 'pair' ? 'distance' : s;
      const sig = kind + ':' + cand.pair.slice().sort().join('-') + (cand.third != null ? '-' + cand.third : '');
      const ms = measured(cand);
      if (!used.has(sig) && ms.every(m => (uses.get(m) || 0) < 2)) {
        used.add(sig);
        ms.forEach(m => uses.set(m, (uses.get(m) || 0) + 1));
        q = cand;
      }
    }
    if (q) { q.n = questions.length + 1; if (!q.short) q.short = q.text; questions.push(q); k++; }
    else live.splice(k % live.length, 1);
  }
  return { map: mapKey, unit, frame, cities, bar, pairs, questions };
}

/** One key line per question, numbered as the worksheet is. */
export function keyLines(questions) {
  return questions.map(q => q.n + '. ' + q.answer);
}

/** The page's one sentence about the scale. */
export function scaleNote(frame) {
  const lat = Math.round(frame.midLat);
  const where = lat === 0 ? 'the equator' : Math.abs(lat) + '° ' + (lat > 0 ? 'N' : 'S');
  const c = frame.calibration;
  // East-west distances read long where the latitude is farther from the equator than the middle line.
  const edge = l => Math.abs(l) > Math.abs(frame.midLat) ? 'too long' : 'too short';
  const top = edge(c.north), bottom = edge(c.south);
  const how = top === bottom
    ? 'toward both the top and the bottom edges, east-west distances measured with the bar come out ' + top
    : 'toward the top edge, east-west distances measured with the bar come out ' + top + ', and toward the bottom edge ' + bottom;
  return 'The scale is accurate along the middle of the map (about ' + where + '). On this map, ' + how + '.';
}

/** A stored document, cleaned: every field checked, anything unknown replaced by its default. */
export function cleanDoc(d, name) {
  const o = d && typeof d === 'object' ? d : {};
  const styles = Array.isArray(o.styles) ? o.styles.filter(s => STYLES.includes(s)) : STYLES.slice();
  const count = Math.round(Number(o.count));
  const seed = Math.round(Number(o.seed));
  return {
    name: String(name || o.name || 'New worksheet').slice(0, 80),
    map: MAPS[o.map] ? o.map : 'usa-48',
    unit: UNITS[o.unit] ? o.unit : 'mi',
    count: count >= 1 && count <= 12 ? count : 8,
    seed: seed >= 1 && seed <= 999999 ? seed : 1,
    styles: styles.length ? styles : STYLES.slice(),
    names: o.names !== false,
  };
}
