// tze-map.js — the world outline of 151 Time Zone Explorer (wishlist WH09, AI-443).
//
// No new map data: it reads 046's world-land-110m.json (Natural Earth, already vendored in
// ../blank-map-generator/data/) and draws it through _shared/geo-project.js (traceFeature, projectPoint), the
// same plate carree projection 046, 062 and 117 use. The land becomes ONE SVG path string in a frame as wide as the
// page asks for; the page places and clips it. Nothing under Tools/blank-map-generator/ is written to.

import { traceFeature, projectPoint } from '../../_shared/geo-project.js';

/** The part of the world drawn: all longitudes, 70 N (Iceland, Alaska) to 50 S (below Auckland and Buenos Aires). */
export const BOUNDS = { west: -180, east: 180, north: 70, south: -50 };

/** Height of the map frame for a given width (plate carree: a degree of latitude is as long as a degree of longitude). */
export function mapHeight(width) {
  return Math.round(width * (BOUNDS.north - BOUNDS.south) / (BOUNDS.east - BOUNDS.west));
}

/** A longitude and latitude as a point in a width by mapHeight(width) frame. */
export function toXY(lon, lat, width) {
  return projectPoint(BOUNDS, width, mapHeight(width), lon, lat);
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

/** One SVG path string for every polygon of a land FeatureCollection, in a width by mapHeight(width) frame. */
export function landPath(geo, width) {
  const rec = pathRecorder();
  const h = mapHeight(width);
  for (const f of geo.features || []) traceFeature(rec, f, BOUNDS, width, h, false);
  return rec.d();
}

let geoPromise = null;
/** The land FeatureCollection (fetched once). Rejects with a plain message when the file cannot be read. */
export function loadLand() {
  if (!geoPromise) {
    geoPromise = fetch(new URL('../blank-map-generator/data/world-land-110m.json', import.meta.url))
      .then(res => {
        if (!res.ok) throw new Error("couldn't read the built-in map data (" + res.status + ')');
        return res.json();
      })
      .catch(err => { geoPromise = null; throw err; });
  }
  return geoPromise;
}
