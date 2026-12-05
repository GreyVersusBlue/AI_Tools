// ecm-map.js — the outline map of 115 Electoral College Map (H14, AI-171).
//
// The geometry is 046's: the vendored US states file in `../blank-map-generator/data/` is read
// directly (no new map data), framed by 046's own `usa-50` preset, pulled in through the same
// guarded dynamic import of `bmg-vector.js` that 062's gbq-map.js uses, with the preset's bounds
// as a fallback. Nothing under `Tools/blank-map-generator/` is written to.
//
// Drawing goes through `_shared/geo-project.js`'s `traceFeature`, handed a tiny path recorder
// instead of a canvas context, so each state comes out as an SVG `d` string: the page can then
// fill it with a CSS colour and a hatch pattern that follow the theme. Clicks go through the same
// module's `buildRegionIndex` / `hitTestRegion`, so what is hit is exactly what was drawn.

import { traceFeature, buildRegionIndex, hitTestRegion, largestRing } from '../../_shared/geo-project.js';

const DATA_URL = new URL('../blank-map-generator/data/us-states-10m.json', import.meta.url);
const FALLBACK_BOUNDS = { north: 72, south: 18, west: -170, east: -66 };

/** 046's `usa-50` bounds, or the same numbers kept here if that module cannot be read. */
export function loadBounds() {
  return import(new URL('../blank-map-generator/bmg-vector.js', import.meta.url).href)
    .then(mod => {
      const p = (mod.BASE_MAP_PRESETS || []).find(x => x.key === 'usa-50');
      return p && p.bounds ? p.bounds : FALLBACK_BOUNDS;
    })
    .catch(() => FALLBACK_BOUNDS);
}

let geoPromise = null;
export function loadStates() {
  if (geoPromise) return geoPromise;
  geoPromise = fetch(DATA_URL)
    .then(res => {
      if (!res.ok) throw new Error("couldn't read the built-in map data (" + res.status + ')');
      return res.json();
    })
    .catch(err => { geoPromise = null; throw err; });
  return geoPromise;
}

/** Records moveTo/lineTo/closePath as an SVG path, dropping points under half a unit apart. */
function pathRecorder() {
  const parts = [];
  let lx = NaN, ly = NaN;
  const r = v => Math.round(v * 10) / 10;
  return {
    moveTo(x, y) { parts.push('M' + r(x) + ' ' + r(y)); lx = x; ly = y; },
    lineTo(x, y) {
      if (Math.abs(x - lx) < 0.5 && Math.abs(y - ly) < 0.5) return;
      parts.push('L' + r(x) + ' ' + r(y)); lx = x; ly = y;
    },
    closePath() { parts.push('Z'); },
    d() { return parts.join(''); },
  };
}

/** Area-weighted centroid of a projected ring ({x, y} points). */
function centroid(ring) {
  let a = 0, cx = 0, cy = 0;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const f = ring[j].x * ring[i].y - ring[i].x * ring[j].y;
    a += f; cx += (ring[j].x + ring[i].x) * f; cy += (ring[j].y + ring[i].y) * f;
  }
  if (Math.abs(a) < 1e-9) return ring[0] || { x: 0, y: 0 };
  return { x: cx / (3 * a), y: cy / (3 * a) };
}

/* Where a label sits off its shape's centroid, in map units, for shapes whose centroid reads
   badly (Florida's is in the Gulf side of the peninsula's root; Hawaii's islands are tiny;
   Michigan's lower peninsula, Louisiana's boot). */
const LABEL_NUDGE = { FL: [12, 8], HI: [26, 6], MI: [6, 12], LA: [-6, 0], CA: [-4, 4], ID: [0, 12], KY: [4, 2], VA: [4, 2] };

/**
 * Projects every state in `names` (map name -> unit id) into a `width` x `height` box framed by
 * `bounds`: an SVG path, a label point and the hit-test index, which is only over those states.
 */
export function buildMap(geo, bounds, width, height, names) {
  const features = (geo.features || []).filter(f => f.properties && names[f.properties.name]);
  const shapes = features.map(f => {
    const rec = pathRecorder();
    traceFeature(rec, f, bounds, width, height, false);
    return { name: f.properties.name, id: names[f.properties.name], d: rec.d() };
  });
  const index = buildRegionIndex({ type: 'FeatureCollection', features }, bounds, width, height);
  for (const s of shapes) {
    const entry = index.find(e => e.name === s.name);
    const c = entry ? centroid(largestRing(entry.rings)) : { x: 0, y: 0 };
    const n = LABEL_NUDGE[s.id] || [0, 0];
    s.label = { x: Math.round(c.x + n[0]), y: Math.round(c.y + n[1]) };
  }
  return { shapes, index };
}

/** The state name under (x, y) in map units, or null for the sea. */
export function stateAt(index, x, y) {
  const hit = hitTestRegion(index, x, y);
  return hit ? hit.name : null;
}
