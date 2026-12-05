// bmg-coordsheet.js — the points of 046's "Give the coordinates" worksheet (improvement list H02).
//
// Pure: no DOM, no fetch, no storage. The page hands in the map's calibration, its pixel size, the
// region index it already builds for click-to-shade (buildRegionIndex, the same shapes the map was
// drawn from) and the part of the map the worksheet shows; this file hands back up to six points,
// each on land, spread out, with a latitude and longitude a student can read off the grid.
//
// **The coordinates are chosen first and the dot is placed from them**, not the other way round:
// a point is a rounded latitude and longitude (whole degrees on a map wider than 40 degrees, half
// degrees on a narrower one) put on the map with fromLatLon, the same projection the grid and the
// label sets use. So the key is exact by construction; coordsheet.test.mjs checks it by turning
// every dot back into a latitude and longitude with toLatLon.
//
// Seeded: the same map, view and version always gives the same points, so a lost copy reprints
// as the same paper, and versions 2 to 4 (a different seed each) put their dots in other places.

import { fromLatLon, toLatLon, isCalibrated } from "./bmg-latlong.js";
import { pointInRings } from "./bmg-hittest.js";

export const LETTERS = ["A", "B", "C", "D", "E", "F"];
export const MAX_POINTS = LETTERS.length;
/** No two points closer than this share of the shown map's width. */
export const MIN_GAP = 0.12;
/** Points stay this share of the width and height away from the shown map's edges. */
export const EDGE = 0.05;
const ATTEMPTS = 6000;
/** Points keep inside the polar circles' rough edge while they can (a world sheet is not half Antarctica); only a map with no room elsewhere goes past it. */
export const POLAR = 70;

/** Small seeded PRNG (the same mulberry32 046's worksheet shuffles with). */
function rng(seed) {
  let a = seed >>> 0;
  return function () {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A whole-number seed from a string (the map id), so two maps in one class get different points. */
export function seedFrom(text, version = 1) {
  let h = 2166136261;
  for (const ch of String(text || "")) h = Math.imul(h ^ ch.codePointAt(0), 16777619);
  return ((h >>> 0) + Math.imul(version, 9973)) >>> 0;
}

/** The step a point's coordinates are rounded to: 1 degree when the shown map spans more than 40 degrees of longitude, 0.5 otherwise. */
export function roundStep(spanDegrees) {
  return Math.abs(spanDegrees) > 40 ? 1 : 0.5;
}

function clampArea(area, size) {
  const a = area || { x0: 0, y0: 0, x1: size.width, y1: size.height };
  return {
    x0: Math.max(0, Math.min(a.x0, a.x1)), x1: Math.min(size.width, Math.max(a.x0, a.x1)),
    y0: Math.max(0, Math.min(a.y0, a.y1)), y1: Math.min(size.height, Math.max(a.y0, a.y1)),
  };
}

function onLand(entries, x, y) {
  for (const e of entries) {
    const b = e.bbox;
    if (b && (x < b.minX || x > b.maxX || y < b.minY || y > b.maxY)) continue;
    if (pointInRings(e.rings, x, y)) return e;
  }
  return null;
}

/**
 * Up to `count` (at most six) points on land inside `opts.area` (stage pixels; the whole map if
 * left out), each `{ letter, lat, lon, x, y, place }`, lettered A, B, C... in reading order (top to
 * bottom, then left to right). `opts.entries` is the region index; with none there is no land to
 * stand on and the answer is an empty list. Fewer than `count` come back when the shown map has no
 * room for that many at the spacing; the page says so rather than crowding them. `opts.avoid` is a
 * list of stage rectangles `{ x0, y0, x1, y1 }` a dot may not sit in (the sheet's compass and scale bar).
 */
export function pickPoints(calibration, size, count = MAX_POINTS, seed = 1, opts = {}) {
  const entries = opts.entries || [];
  const avoid = opts.avoid || [];
  if (!isCalibrated(calibration) || !size || !size.width || !size.height || !entries.length) return [];
  const want = Math.max(1, Math.min(MAX_POINTS, Math.floor(count) || MAX_POINTS));
  const area = clampArea(opts.area, size);
  const w = area.x1 - area.x0, h = area.y1 - area.y0;
  if (w <= 0 || h <= 0) return [];

  const nw = toLatLon(calibration, size.width, size.height, area.x0, area.y0);
  const se = toLatLon(calibration, size.width, size.height, area.x1, area.y1);
  const step = roundStep(se.lon - nw.lon);
  const latLo = Math.min(nw.lat, se.lat), latHi = Math.max(nw.lat, se.lat);
  const lonLo = Math.min(nw.lon, se.lon), lonHi = Math.max(nw.lon, se.lon);
  const gap = MIN_GAP * w;
  // a dot this far from every coast, so it is plainly on land at print size
  const inset = Math.max(2, w * 0.006);
  const rand = rng(seed);
  const picked = [];

  for (let i = 0; i < ATTEMPTS && picked.length < want; i++) {
    const polarOk = i >= ATTEMPTS / 2;
    const lat = Math.round((latLo + rand() * (latHi - latLo)) / step) * step;
    const lon = Math.round((lonLo + rand() * (lonHi - lonLo)) / step) * step;
    if (!polarOk && Math.abs(lat) > POLAR) continue;
    const { x, y } = fromLatLon(calibration, size.width, size.height, lat, lon);
    if (!Number.isFinite(x) || !Number.isFinite(y)) continue;
    if (x < area.x0 + EDGE * w || x > area.x1 - EDGE * w || y < area.y0 + EDGE * h || y > area.y1 - EDGE * h) continue;
    if (avoid.some(r => x >= r.x0 && x <= r.x1 && y >= r.y0 && y <= r.y1)) continue;
    const hit = onLand(entries, x, y);
    if (!hit) continue;
    if (![[inset, 0], [-inset, 0], [0, inset], [0, -inset]].every(([dx, dy]) => onLand(entries, x + dx, y + dy))) continue;
    if (picked.some(p => Math.hypot(p.x - x, p.y - y) < gap)) continue;
    picked.push({ lat: clean(lat), lon: clean(lon), x, y, place: hit.name });
  }

  picked.sort((a, b) => (a.y - b.y) || (a.x - b.x));
  return picked.map((p, i) => ({ letter: LETTERS[i], ...p }));
}

function clean(n) {
  const r = Math.round(n * 2) / 2;
  return Object.is(r, -0) ? 0 : r;
}

function degrees(n) {
  const a = Math.abs(n);
  return Number.isInteger(a) ? String(a) : a.toFixed(1);
}

/** One coordinate as the key prints it: "40° N", "90.5° W", and "0°" on the equator or the prime meridian. */
export function formatCoord(value, axis) {
  if (value === 0) return "0°";
  const dir = axis === "lat" ? (value > 0 ? "N" : "S") : (value > 0 ? "E" : "W");
  return `${degrees(value)}° ${dir}`;
}

/** The two halves of a point's answer, for the key's "Latitude" and "Longitude" blanks. */
export function answerParts(p) {
  return { lat: formatCoord(p.lat, "lat"), lon: formatCoord(p.lon, "lon") };
}

/** A point's answer in formatLatLon's order and style: "40° N, 90° W". */
export function answerText(p) {
  const { lat, lon } = answerParts(p);
  return `${lat}, ${lon}`;
}

/** Reads an answerText() string back into numbers (the test's check that the key says what the dot is). */
export function parseAnswer(text) {
  const m = /^(\d+(?:\.\d+)?)°(?: ([NS]))?, (\d+(?:\.\d+)?)°(?: ([EW]))?$/.exec(String(text || "").trim());
  if (!m) return null;
  const lat = Number(m[1]) * (m[2] === "S" ? -1 : 1);
  const lon = Number(m[3]) * (m[4] === "W" ? -1 : 1);
  return { lat, lon };
}

export const DEFAULT_INSTRUCTIONS = "Write the latitude and longitude of each lettered point to the nearest degree.";
export const DEFAULT_INSTRUCTIONS_HALF = "Write the latitude and longitude of each lettered point to the nearest half degree.";

/** The instructions line for a sheet whose points are rounded to `step` degrees (see roundStep). */
export function defaultInstructions(step = 1) {
  return step < 1 ? DEFAULT_INSTRUCTIONS_HALF : DEFAULT_INSTRUCTIONS;
}

/** The rounding step for the part of the map a sheet shows (the same rule pickPoints uses). */
export function stepForArea(calibration, size, area) {
  if (!isCalibrated(calibration) || !size || !size.width || !size.height) return 1;
  const a = clampArea(area, size);
  const nw = toLatLon(calibration, size.width, size.height, a.x0, a.y0);
  const se = toLatLon(calibration, size.width, size.height, a.x1, a.y1);
  return roundStep(se.lon - nw.lon);
}
