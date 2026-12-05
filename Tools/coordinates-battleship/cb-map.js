// cb-map.js — the base map and grid of 116 Coordinates Battleship (H16, AI-173).
//
// The geometry is 046's: the vendored Natural Earth countries file in
// `../blank-map-generator/data/` is read directly (no new map data), and the
// crops are 046's own `BASE_MAP_PRESETS`, pulled in through the same guarded
// dynamic import of `bmg-vector.js` that 062's gbq-map.js uses, with the
// preset bounds kept here as a fallback. Nothing under
// `Tools/blank-map-generator/` is written to.
//
// Drawing goes through `_shared/geo-project.js`: `traceFeature` is handed a
// small path recorder instead of a canvas context (115's ecm-map.js does the
// same), so the land and the borders come out as SVG `d` strings the page can
// colour from the theme and print in black and white. Every position on the
// board, a grid line, an axis label or a plotted shot, is `projectPoint` of
// the preset's bounds, so a shot at 30° N, 90° W lands exactly on the crossing
// the grid draws there. The country at a hit is `buildRegionIndex` and
// `hitTestRegion` over the same bounds and size.
//
// `layout()` and `pointFor()` are pure (no DOM, no fetch) and the Node suite
// calls them; the loaders touch the network only when called.

import { projectPoint, traceFeature, buildRegionIndex, hitTestRegion } from '../../_shared/geo-project.js';
import { gridLines } from './cb-logic.js';

const DATA_URL = new URL('../blank-map-generator/data/world-countries-110m.json', import.meta.url);

/* 046's presets are the source of truth; this table is used only if the import fails. */
export const FALLBACK_BOUNDS = Object.freeze({
  world: { north: 84, south: -90, west: -180, east: 180 },
  africa: { north: 38, south: -36, west: -20, east: 53 },
  europe: { north: 72, south: 34, west: -25, east: 45 },
  asia: { north: 78, south: -12, west: 25, east: 180 },
  'north-america': { north: 72, south: 5, west: -170, east: -50 },
  'south-america': { north: 14, south: -56, west: -82, east: -33 },
  oceania: { north: 0, south: -48, west: 110, east: 180 },
});

let boundsPromise = null;
/** 046's BASE_MAP_PRESETS as key -> bounds for the maps above, or the fallback table. */
export function loadBounds() {
  if (boundsPromise) return boundsPromise;
  boundsPromise = import(new URL('../blank-map-generator/bmg-vector.js', import.meta.url).href)
    .then(mod => {
      const out = {};
      (mod.BASE_MAP_PRESETS || []).forEach(p => { if (FALLBACK_BOUNDS[p.key]) out[p.key] = p.bounds; });
      return Object.keys(FALLBACK_BOUNDS).every(k => out[k]) ? out : FALLBACK_BOUNDS;
    })
    .catch(() => FALLBACK_BOUNDS);
  return boundsPromise;
}

let geoPromise = null;
export function loadCountries() {
  if (geoPromise) return geoPromise;
  geoPromise = fetch(DATA_URL)
    .then(res => {
      if (!res.ok) throw new Error("couldn't read the built-in map data (" + res.status + ')');
      return res.json();
    })
    .catch(err => { geoPromise = null; throw err; });
  return geoPromise;
}

/* The board, in SVG units: the map fits inside MAX_W by MAX_H, with room round it for the
   axis labels (latitude left and right, longitude above and below). */
export const MAX_W = 1000;
export const MAX_H = 600;
export const PAD = Object.freeze({ left: 64, right: 64, top: 30, bottom: 30 });

/**
 * Where everything goes, for one map and step: the map's pixel size `w` by `h`
 * (plate carrée, one degree the same size both ways), the whole board's
 * `width` by `height`, and each grid line's position. Pure.
 */
export function layout(bounds, step) {
  const lonSpan = bounds.east - bounds.west, latSpan = bounds.north - bounds.south;
  const scale = Math.min(MAX_W / lonSpan, MAX_H / latSpan);
  const w = Math.round(lonSpan * scale), h = Math.round(latSpan * scale);
  const grid = gridLines(bounds, step);
  const board = { bounds, step, grid, w, h, width: w + PAD.left + PAD.right, height: h + PAD.top + PAD.bottom };
  board.latY = grid.lats.map(lat => ({ lat, y: pointFor(board, { lat, lon: bounds.west }).y }));
  board.lonX = grid.lons.map(lon => ({ lon, x: pointFor(board, { lat: bounds.north, lon }).x }));
  return board;
}

/** A coordinate's position on the board (the map's own projectPoint, moved by the padding). */
export function pointFor(board, coord) {
  const p = projectPoint(board.bounds, board.w, board.h, coord.lon, coord.lat);
  return { x: p.x + PAD.left, y: p.y + PAD.top };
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

/** A feature's lon/lat box, to skip countries nowhere near a continent's crop. */
function lonLatBox(feature) {
  let w = Infinity, e = -Infinity, s = Infinity, n = -Infinity;
  const walk = a => {
    if (typeof a[0] === 'number') {
      if (a[0] < w) w = a[0]; if (a[0] > e) e = a[0];
      if (a[1] < s) s = a[1]; if (a[1] > n) n = a[1];
      return;
    }
    for (const x of a) walk(x);
  };
  const g = feature.geometry;
  if (g && g.coordinates) walk(g.coordinates);
  return { w, e, s, n };
}

function nearCrop(feature, b) {
  const box = lonLatBox(feature);
  if (!(box.e >= box.w)) return false;
  if (box.n < b.south - 2 || box.s > b.north + 2) return false;
  if (box.e - box.w > 180) return true;   // wraps the antimeridian: let geo-project.js sort it out
  return [-360, 0, 360].some(sh => box.e + sh >= b.west - 2 && box.w + sh <= b.east + 2);
}

/** The land (one even-odd path) and the borders (one stroke path), in board units. */
export function mapPaths(geo, board) {
  const features = (geo.features || []).filter(f => nearCrop(f, board.bounds));
  const land = pathRecorder(PAD.left, PAD.top);
  const borders = pathRecorder(PAD.left, PAD.top);
  for (const f of features) {
    traceFeature(land, f, board.bounds, board.w, board.h, false);
    traceFeature(borders, f, board.bounds, board.w, board.h, true);
  }
  return { land: land.d(), borders: borders.d() };
}

/** The country at a coordinate on this board, or '' for the sea. */
export function countryAt(geo, board, coord) {
  if (!board.index) {
    board.index = buildRegionIndex({ type: 'FeatureCollection', features: (geo.features || []).filter(f => nearCrop(f, board.bounds)) }, board.bounds, board.w, board.h);
  }
  const p = projectPoint(board.bounds, board.w, board.h, coord.lon, coord.lat);
  const hit = hitTestRegion(board.index, p.x, p.y);
  return hit ? hit.name : '';
}
