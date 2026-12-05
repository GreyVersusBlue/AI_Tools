// msd-map.js — the outline maps of 117 Map Scale & Distance Generator (H17, AI-174).
//
// The geometry is 046's: the vendored Natural Earth files in `../blank-map-generator/data/`
// are read directly (no new map data), and the crops are 046's own `BASE_MAP_PRESETS`, pulled
// in through the same guarded dynamic import of `bmg-vector.js` that 062's gbq-map.js and
// 115's ecm-map.js use, with msd-logic.js's copy of the bounds as the fallback. Nothing under
// `Tools/blank-map-generator/` is written to.
//
// Drawing goes through `_shared/geo-project.js`'s `traceFeature`, handed a small path recorder
// instead of a canvas context (115's trick), so every country or state is an SVG `d` string in
// the frame msd-logic.js's `frameFor()` sets up: the page fills and strokes it with CSS that
// follows the theme, and the printed sheet stays sharp at any size.

import { traceFeature } from '../../_shared/geo-project.js';
import { MAPS, frameFor } from './msd-logic.js';

const DATA_URL = name => new URL('../blank-map-generator/data/' + name, import.meta.url);

let presetsPromise = null;
/** 046's bounds for a map key, or msd-logic.js's copy if that module cannot be read. */
export function loadBounds(mapKey) {
  if (!presetsPromise) {
    presetsPromise = import(new URL('../blank-map-generator/bmg-vector.js', import.meta.url).href)
      .then(mod => mod.BASE_MAP_PRESETS || [])
      .catch(() => []);
  }
  return presetsPromise.then(list => {
    const p = list.find(x => x.key === mapKey);
    return p && p.bounds ? p.bounds : MAPS[mapKey].bounds;
  });
}

const geoCache = new Map();
function loadGeo(file) {
  if (geoCache.has(file)) return geoCache.get(file);
  const p = fetch(DATA_URL(file))
    .then(res => {
      if (!res.ok) throw new Error("couldn't read the built-in map data (" + res.status + ')');
      return res.json();
    })
    .catch(err => { geoCache.delete(file); throw err; });
  geoCache.set(file, p);
  return p;
}

function pathRecorder() {
  const parts = [];
  let lx = NaN, ly = NaN;
  const r = v => Math.round(v * 10) / 10;
  return {
    moveTo(x, y) { parts.push('M' + r(x) + ' ' + r(y)); lx = x; ly = y; },
    lineTo(x, y) {
      if (Math.abs(x - lx) < 0.6 && Math.abs(y - ly) < 0.6) return;
      parts.push('L' + r(x) + ' ' + r(y)); lx = x; ly = y;
    },
    closePath() { parts.push('Z'); },
    d() { return parts.join(''); },
  };
}

/** Longitude/latitude box of a feature, to skip what lies wholly outside the crop. */
function bbox(feature) {
  const b = { w: Infinity, e: -Infinity, s: Infinity, n: -Infinity };
  const walk = c => {
    if (typeof c[0] === 'number') {
      if (c[0] < b.w) b.w = c[0]; if (c[0] > b.e) b.e = c[0];
      if (c[1] < b.s) b.s = c[1]; if (c[1] > b.n) b.n = c[1];
      return;
    }
    for (const x of c) walk(x);
  };
  if (feature.geometry) walk(feature.geometry.coordinates);
  return b;
}

/** The outline paths ({ name, d }) of one map, in the frame msd-logic.js computes for `bounds`. */
export function buildPaths(geo, bounds) {
  const frame = frameFor(bounds);
  const out = [];
  for (const f of geo.features || []) {
    const b = bbox(f);
    if (b.e < bounds.west - 2 || b.w > bounds.east + 2 || b.n < bounds.south - 2 || b.s > bounds.north + 2) continue;
    const rec = pathRecorder();
    traceFeature(rec, f, frame.calibration, frame.width, frame.height, false);
    const d = rec.d();
    if (d) out.push({ name: (f.properties && f.properties.name) || '', d });
  }
  return { frame, paths: out };
}

/** Bounds and outline paths for a map key. */
export function loadMap(mapKey) {
  const map = MAPS[mapKey];
  return Promise.all([loadBounds(mapKey), loadGeo(map.file)])
    .then(([bounds, geo]) => Object.assign({ bounds }, buildPaths(geo, bounds)));
}
