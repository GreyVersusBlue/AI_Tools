// ecm-map.js — the outline map of 115 Electoral College Map (H14, AI-171).
//
// The geometry is 046's: the vendored US states file in `../blank-map-generator/data/` is read
// directly (no new map data). The lower 48 are framed by 046's own `usa-48` preset, pulled in
// through the same guarded dynamic import of `bmg-vector.js` that 062's gbq-map.js uses, with the
// preset's bounds kept here as a fallback. Alaska and Hawaii are drawn in two insets, each framed
// by its own box (the spec named `usa-50`, which puts them at true coordinates; on a projector
// that left the lower 48 at 57% of the width and off the bottom of a 1080 screen; HISTORY, AI-171).
// Nothing under `Tools/blank-map-generator/` is written to.
//
// Drawing goes through `_shared/geo-project.js`'s `traceFeature`, handed a tiny path recorder
// instead of a canvas context, so each state comes out as an SVG `d` string: the page can then
// fill it with a CSS colour and a hatch pattern that follow the theme. Clicks go through the same
// module's `buildRegionIndex` / `hitTestRegion`, one index per frame, so what is hit is exactly
// what was drawn.

import { TILES, DISTRICT_TILES, DISTRICT_TILE_H, TILE_COLS, TILE_ROWS } from './ecm-data.js';
import { traceFeature, buildRegionIndex, hitTestRegion, largestRing } from '../../_shared/geo-project.js';

const DATA_URL = new URL('../blank-map-generator/data/us-states-10m.json', import.meta.url);
const FALLBACK_BOUNDS = { north: 50, south: 24, west: -125, east: -66.5 };

/* The whole picture is VIEW_W by VIEW_H map units. The lower 48 fill the width; Alaska and
   Hawaii sit in boxes over the empty sea and Mexico at the bottom left. Each inset's bounds
   frame that state only, and its drawing is clipped to its box. */
export const VIEW_W = 1040;
const MAIN_H = Math.round(VIEW_W * (FALLBACK_BOUNDS.north - FALLBACK_BOUNDS.south) / (FALLBACK_BOUNDS.east - FALLBACK_BOUNDS.west));
export const VIEW_H = MAIN_H + 6;
const INSETS = [
  { key: 'AK', only: 'Alaska', bounds: { north: 72, south: 51, west: -170, east: -129 }, x: 4, y: MAIN_H - 128, w: 230 },
  { key: 'HI', only: 'Hawaii', bounds: { north: 22.4, south: 18.8, west: -160.4, east: -154.6 }, x: 248, y: MAIN_H - 80, w: 120 },
];

/** 046's `usa-48` bounds, or the same numbers kept here if that module cannot be read. */
export function loadBounds() {
  return import(new URL('../blank-map-generator/bmg-vector.js', import.meta.url).href)
    .then(mod => {
      const p = (mod.BASE_MAP_PRESETS || []).find(x => x.key === 'usa-48');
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
function pathRecorder(ox, oy) {
  const parts = [];
  let lx = NaN, ly = NaN;
  const r = v => Math.round(v * 10) / 10;
  return {
    moveTo(x, y) { parts.push('M' + r(x + ox) + ' ' + r(y + oy)); lx = x; ly = y; },
    lineTo(x, y) {
      if (Math.abs(x - lx) < 0.5 && Math.abs(y - ly) < 0.5) return;
      parts.push('L' + r(x + ox) + ' ' + r(y + oy)); lx = x; ly = y;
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
   badly. */
const LABEL_NUDGE = { FL: [14, 10], MI: [8, 16], LA: [-8, 0], CA: [-6, 6], ID: [0, 16], KY: [6, 2], VA: [8, 4], HI: [-34, -6] };

/** The frames: the lower 48 on `bounds`, then the insets, each with its box in map units. */
export function frames(bounds) {
  const main = { key: 'main', only: null, bounds, x: 0, y: 0, w: VIEW_W, h: MAIN_H };
  return [main].concat(INSETS.map(f => {
    const h = Math.round(f.w * (f.bounds.north - f.bounds.south) / (f.bounds.east - f.bounds.west));
    return Object.assign({}, f, { h });
  }));
}

/**
 * Projects every state in `names` (map name -> unit id) into its frame: an SVG path (in whole-
 * picture map units), a label point and the frame's key; and one hit-test index per frame.
 */
export function buildMap(geo, bounds, names) {
  const all = (geo.features || []).filter(f => f.properties && names[f.properties.name]);
  const fr = frames(bounds);
  const shapes = [];
  for (const f of fr) {
    const insetNames = new Set(INSETS.map(i => i.only));
    const features = all.filter(ft => f.only ? ft.properties.name === f.only : !insetNames.has(ft.properties.name));
    f.index = buildRegionIndex({ type: 'FeatureCollection', features }, f.bounds, f.w, f.h);
    for (const ft of features) {
      const rec = pathRecorder(f.x, f.y);
      traceFeature(rec, ft, f.bounds, f.w, f.h, false);
      const id = names[ft.properties.name];
      const entry = f.index.find(e => e.name === ft.properties.name);
      const c = entry ? centroid(largestRing(entry.rings)) : { x: 0, y: 0 };
      const n = LABEL_NUDGE[id] || [0, 0];
      shapes.push({ name: ft.properties.name, id, frame: f.key, d: rec.d(),
        label: { x: Math.round(f.x + c.x + n[0]), y: Math.round(f.y + c.y + n[1]) } });
    }
  }
  return { shapes, frames: fr };
}

/** The state name under (x, y) in map units, or null for the sea. Insets are tested first. */
export function stateAt(fr, x, y) {
  for (const f of fr.slice(1).concat(fr[0])) {
    if (x < f.x || y < f.y || x > f.x + f.w || y > f.y + f.h) continue;
    const hit = hitTestRegion(f.index, x - f.x, y - f.y);
    if (hit) return hit.name;
    if (f.key !== 'main') return null;
  }
  return null;
}

/* ── the tile grid (WH15, AI-438) ──────────────────────────────────────────
   Every unit is a square on a 12 by 8 grid, TILE_CELL map units to a cell with TILE_GAP between squares;
   the districts are smaller. Pure: nothing here reads the map data. */
export const TILE_CELL = 70;
export const TILE_GAP = 4;
export const TILE_W = TILE_COLS * TILE_CELL;
export const TILE_H = TILE_ROWS * TILE_CELL;

/** Every tile as { id, x, y, w, h, district }, in reading order (row by row, left to right): the keyboard order. */
export function buildTiles() {
  const size = TILE_CELL - TILE_GAP;
  const rects = [];
  for (const t of TILES) {
    rects.push({ id: t.abbr, x: t.col * TILE_CELL + TILE_GAP / 2, y: t.row * TILE_CELL + TILE_GAP / 2, w: size, h: size, district: false, row: t.row, col: t.col });
  }
  for (const t of DISTRICT_TILES) {
    rects.push({ id: t.abbr, x: t.col * TILE_CELL + TILE_GAP / 2, y: Math.round(t.row * TILE_CELL) + TILE_GAP / 2, w: size,
      h: Math.round(DISTRICT_TILE_H * TILE_CELL) - TILE_GAP / 2, district: true, row: t.row, col: t.col });
  }
  rects.sort((a, b) => Math.floor(a.row) - Math.floor(b.row) || a.col - b.col || a.row - b.row);
  return rects.map(({ row, col, ...r }) => r);
}

/** The unit id under (x, y) in tile-grid map units, or null. */
export function tileAt(rects, x, y) {
  for (const r of rects) if (x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h) return r.id;
  return null;
}
