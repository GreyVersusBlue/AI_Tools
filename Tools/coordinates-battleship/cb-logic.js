// cb-logic.js — the pure half of 116 Coordinates Battleship (H16, AI-173).
//
// No DOM, no fetch, no storage. Everything the page decides about a coordinate,
// the grid, a fleet, the tally and the stored record is here, and
// `test/cb-logic.test.mjs` (`npm run test:coord-battleship`) holds it.
//
// THE GRID. The map is plate carrée (046's projection, `_shared/geo-project.js`),
// so lines of latitude and longitude are straight and evenly spaced. Ships sit
// on the INTERSECTIONS of the grid lines, not in the cells between them, so a
// called shot names one crossing, read the way the axis labels read it.
// A board is held to at most 13 by 13 intersections: a step a map would draw
// more lines than that at is not offered for it.

/** The map choices: 046's preset keys (bounds come from 046 through cb-map.js). */
export const MAPS = Object.freeze([
  { key: 'world', label: 'World' },
  { key: 'north-america', label: 'North America' },
  { key: 'south-america', label: 'South America' },
  { key: 'europe', label: 'Europe' },
  { key: 'asia', label: 'Asia' },
  { key: 'africa', label: 'Africa' },
  { key: 'oceania', label: 'Australia & Oceania' },
]);

/** The grid steps offered, in degrees; a map gets the ones its board stays small enough at. */
export const STEPS = Object.freeze([10, 15, 20, 30]);
export const MAX_LINES = 13;
/** A board must hold the whole fleet with room to spare, and a straight line of 5. */
const MIN_POINTS = 24;
/** The fleet: ships of 5, 4, 3, 3 and 2 intersections. */
export const FLEET = Object.freeze([5, 4, 3, 3, 2]);
export const MIN_TEAMS = 2;
export const MAX_TEAMS = 4;

const EPS = 1e-9;
const tidy = v => { const r = Math.round(v * 1e6) / 1e6; return r === 0 ? 0 : r; };

/* ── reading a called coordinate ─────────────────────────────────────── */

const WORDS = [[/\bnorth\b/g, 'n'], [/\bsouth\b/g, 's'], [/\beast\b/g, 'e'], [/\bwest\b/g, 'w'],
  [/\bdegrees?\b/g, ' '], [/\bdeg\b/g, ' '], [/\band\b/g, ' ']];

/**
 * Reads what a teacher typed for a shot. Accepts "30N 90W", "30° N, 90° W",
 * "30 north 90 west", "90W 30N" (the letters say which is which), "N 30 W 90",
 * and signed decimals "-30, -90" (latitude first, then longitude; minus is
 * south or west). Returns { lat, lon } in signed degrees, or a sentence saying
 * what is wrong (a string).
 */
export function parseCoord(text) {
  let s = String(text == null ? '' : text).toLowerCase().trim();
  if (!s) return 'Type a coordinate, like 30° N, 90° W.';
  if (/['′"″]/.test(s)) return 'Use whole or decimal degrees (30.5), not minutes.';
  s = s.replace(/[°º˚]/g, ' ').replace(/−|–/g, '-');
  for (const [re, to] of WORDS) s = s.replace(re, to);
  s = s.replace(/[,;/]/g, ' ');
  const tokens = [];
  const re = /\s*(?:([+-]?(?:\d+(?:\.\d*)?|\.\d+))|([nsew])(?![a-z]))/y;
  let i = 0;
  while (i < s.length) {
    if (/\s/.test(s[i])) { i++; continue; }
    re.lastIndex = i;
    const m = re.exec(s);
    if (!m) return 'I could not read "' + String(text).trim() + '". Try 30° N, 90° W.';
    tokens.push(m[1] !== undefined ? { num: Number(m[1]), signed: /^[+-]/.test(m[1]) } : { hemi: m[2] });
    i = re.lastIndex;
  }
  // Each direction letter belongs to the number just before it, or else the one just after.
  const nums = [];
  let pending = null;
  for (const t of tokens) {
    if (t.num !== undefined) {
      nums.push({ num: t.num, signed: t.signed, hemi: pending });
      pending = null;
    } else {
      const last = nums[nums.length - 1];
      if (last && !last.hemi && pending === null) last.hemi = t.hemi;
      else if (pending === null) pending = t.hemi;
      else return 'Two direction letters in a row: use one for each number.';
    }
  }
  if (pending !== null) return 'A direction letter has no number with it.';
  if (nums.length !== 2) return 'Type two numbers: latitude, then longitude (30° N, 90° W).';
  for (const n of nums) if (n.hemi && n.signed) return 'Use a minus sign or a direction letter, not both.';
  const isLat = h => h === 'n' || h === 's';
  let latN, lonN;
  const [a, b] = nums;
  if (a.hemi && b.hemi) {
    if (isLat(a.hemi) === isLat(b.hemi)) return isLat(a.hemi) ? 'Both numbers say north or south: one should say east or west.' : 'Both numbers say east or west: one should say north or south.';
    [latN, lonN] = isLat(a.hemi) ? [a, b] : [b, a];
  } else if (a.hemi || b.hemi) {
    // One number has a letter. The other must say its own direction, by a letter or a sign:
    // "30 north 90" for the United States means west, and reading it as east would plot it in China.
    const [lettered, bare] = a.hemi ? [a, b] : [b, a];
    // 0° (and 180° of longitude) has no direction, so it needs none.
    const needsWay = bare.num !== 0 && !(isLat(lettered.hemi) && bare.num === 180);
    if (!bare.signed && needsWay) return 'Add ' + (isLat(lettered.hemi) ? 'E or W' : 'N or S') + ' to ' + bare.num + ', so it says which way.';
    [latN, lonN] = isLat(lettered.hemi) ? [lettered, bare] : [bare, lettered];
  } else {
    [latN, lonN] = [a, b];
  }
  const lat = tidy(latN.hemi === 's' ? -latN.num : latN.num);
  const lon = tidy(lonN.hemi === 'w' ? -lonN.num : lonN.num);
  if (Math.abs(lat) > 90 + EPS) return 'Latitude runs from 90° S to 90° N; ' + Math.abs(latN.num) + '° is out of range.' + (latN.hemi ? '' : ' Latitude comes first.');
  if (Math.abs(lon) > 180 + EPS) return 'Longitude runs from 180° W to 180° E; ' + Math.abs(lonN.num) + '° is out of range.';
  return { lat, lon };
}

/** One degree value as the axis labels write it: "30° N", "0°", "180°". */
function deg(v, pos, neg) {
  const a = tidy(Math.abs(v));
  if (a === 0 || (pos === 'E' && a === 180)) return a + '°';
  return a + '° ' + (v > 0 ? pos : neg);
}
export const latLabel = lat => deg(lat, 'N', 'S');
export const lonLabel = lon => deg(lon, 'E', 'W');
/** "30° N, 90° W" */
export const formatCoord = c => latLabel(c.lat) + ', ' + lonLabel(c.lon);

/* ── the grid ────────────────────────────────────────────────────────── */

function multiples(lo, hi, step) {
  const out = [];
  for (let k = Math.ceil(lo / step - EPS); k * step <= hi + EPS; k++) out.push(tidy(k * step));
  return out;
}

/**
 * The grid lines inside `bounds` at `step` degrees: { lats } north to south and
 * { lons } west to east. The poles are left out (every meridian meets there),
 * and 180° is left out when -180° is in (they are the same line).
 */
export function gridLines(bounds, step) {
  const lats = multiples(bounds.south, bounds.north, step).filter(v => Math.abs(v) < 90).reverse();
  let lons = multiples(bounds.west, bounds.east, step);
  if (lons.includes(-180) && lons.includes(180)) lons = lons.filter(v => v !== 180);
  return { lats, lons };
}

/** The steps a map may use: at most 13 lines each way, the fleet fits, and a line of 5. */
export function stepsFor(bounds) {
  return STEPS.filter(step => {
    const { lats, lons } = gridLines(bounds, step);
    return lats.length <= MAX_LINES && lons.length <= MAX_LINES &&
      lats.length * lons.length >= MIN_POINTS && Math.max(lats.length, lons.length) >= 5;
  });
}

/** 180° E and 180° W are one line: written the way `grid` holds it (-180 when there is no grid or it has -180). */
function sameMeridian(lon, grid) {
  if (Math.abs(Math.abs(lon) - 180) > EPS) return lon;
  return grid && grid.lons.includes(180) && !grid.lons.includes(-180) ? 180 : -180;
}

/** The nearest grid intersection to a coordinate; 180° is written as `grid` holds it. */
export function snap(coord, step, grid) {
  const lat = tidy(Math.round(coord.lat / step) * step);
  const lon = sameMeridian(tidy(Math.round(coord.lon / step) * step), grid);
  return { lat, lon };
}

/** Whether a coordinate is exactly one of the grid's intersections. */
export function onGrid(coord, grid) {
  const lon = sameMeridian(coord.lon, grid);
  return grid.lats.some(v => Math.abs(v - coord.lat) < EPS) && grid.lons.some(v => Math.abs(v - lon) < EPS);
}

/**
 * What a called shot lands on: { ok, point, snapped, note } where `point` is the
 * intersection it is plotted at. A coordinate between lines is moved to the
 * nearest intersection and says so; one off this map is refused.
 */
export function placeShot(coord, grid, step) {
  const exact = onGrid(coord, grid);
  const point = exact ? { lat: coord.lat, lon: sameMeridian(coord.lon, grid) } : snap(coord, step, grid);
  if (!onGrid(point, grid)) {
    return { ok: false, note: formatCoord(coord) + ' is outside this grid. Its grid runs ' + latLabel(grid.lats[0]) + ' to ' +
      latLabel(grid.lats[grid.lats.length - 1]) + ' and ' + lonLabel(grid.lons[0]) + ' to ' + lonLabel(grid.lons[grid.lons.length - 1]) + '.' };
  }
  return { ok: true, point, snapped: !exact, note: exact ? '' : formatCoord(coord) + ' is between grid lines: plotted at the nearest crossing, ' + formatCoord(point) + '.' };
}

/* ── a fleet (the optional check) ────────────────────────────────────── */

const same = (a, b) => Math.abs(a - b) < EPS;
const key = c => tidy(c.lat) + ',' + tidy(c.lon);

/**
 * The intersections from one end of a ship to the other, along a line of
 * latitude or of longitude, `step` apart; or a sentence saying why not.
 */
export function shipPoints(from, to, step) {
  if (same(from.lat, to.lat)) {
    const n = Math.round(Math.abs(to.lon - from.lon) / step);
    if (!same(n * step, Math.abs(to.lon - from.lon))) return 'The ends are not a whole number of grid steps apart.';
    const dir = to.lon >= from.lon ? 1 : -1;
    return Array.from({ length: n + 1 }, (_, i) => ({ lat: from.lat, lon: tidy(from.lon + dir * i * step) }));
  }
  if (same(from.lon, to.lon)) {
    const n = Math.round(Math.abs(to.lat - from.lat) / step);
    if (!same(n * step, Math.abs(to.lat - from.lat))) return 'The ends are not a whole number of grid steps apart.';
    const dir = to.lat >= from.lat ? 1 : -1;
    return Array.from({ length: n + 1 }, (_, i) => ({ lat: tidy(from.lat + dir * i * step), lon: from.lon }));
  }
  return 'A ship runs along one line of latitude or longitude, not on a slant.';
}

/**
 * Checks a fleet: `ships` is a list of lists of intersections. It must be one
 * ship of each length in FLEET (5, 4, 3, 3, 2), each in a straight line of
 * neighbouring intersections, none sharing an intersection, all on `grid` when
 * one is given. Returns { ok, problems } with each problem a sentence.
 */
export function fleetOk(ships, grid, step) {
  const problems = [];
  const list = Array.isArray(ships) ? ships : [];
  const lengths = list.map(s => (Array.isArray(s) ? s.length : 0)).sort((a, b) => b - a);
  const want = FLEET.slice().sort((a, b) => b - a);
  if (lengths.join() !== want.join()) {
    const list = a => a.length > 1 ? a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1] : String(a[0]);
    problems.push('The fleet should be ships of ' + list(want) + ' crossings; this one has ' + (lengths.length ? list(lengths) : 'none') + '.');
  }
  const seen = new Map();
  list.forEach((ship, i) => {
    if (!Array.isArray(ship) || !ship.length) return;
    const name = 'Ship ' + (i + 1);
    const rowLine = ship.every(c => same(c.lat, ship[0].lat));
    const colLine = ship.every(c => same(c.lon, ship[0].lon));
    if (ship.length > 1 && !rowLine && !colLine) problems.push(name + ' is not in a straight line along the grid.');
    else if (ship.length > 1 && step) {
      const vals = ship.map(c => (rowLine ? c.lon : c.lat)).sort((a, b) => a - b);
      for (let k = 1; k < vals.length; k++) {
        if (!same(vals[k] - vals[k - 1], step)) { problems.push(name + ' has a gap or a repeat: its crossings must be next to each other.'); break; }
      }
    }
    for (const c of ship) {
      if (grid && !onGrid(c, grid)) { problems.push(name + ' has ' + formatCoord(c) + ', which is not on this grid.'); break; }
    }
    for (const c of ship) {
      const k = key(c);
      if (seen.has(k) && seen.get(k) !== i) { problems.push(name + ' overlaps Ship ' + (seen.get(k) + 1) + ' at ' + formatCoord(c) + '.'); break; }
      seen.set(k, i);
    }
  });
  return { ok: problems.length === 0, problems };
}

/**
 * Reads a typed fleet, one ship a line, "30N 90W to 30N 50W" (or "… - …" is not
 * allowed, since a minus is a sign; use "to"). A ship of one intersection may be
 * a single coordinate. Returns { ships } or { error } naming the line.
 */
export function parseFleet(text, step) {
  const ships = [];
  const lines = String(text || '').split(/\r?\n/).map(l => l.trim()).filter(Boolean);
  for (let i = 0; i < lines.length; i++) {
    const parts = lines[i].split(/\s+to\s+|\s*→\s*/i);
    if (parts.length > 2) return { error: 'Line ' + (i + 1) + ': give the two ends of the ship, joined by "to".' };
    const ends = parts.map(parseCoord);
    const bad = ends.find(e => typeof e === 'string');
    if (bad) return { error: 'Line ' + (i + 1) + ': ' + bad };
    const pts = ends.length === 1 ? [ends[0]] : shipPoints(ends[0], ends[1], step);
    if (typeof pts === 'string') return { error: 'Line ' + (i + 1) + ': ' + pts };
    ships.push(pts);
  }
  return { ships };
}

/* ── the call sheet ──────────────────────────────────────────────────── */

/** mulberry32: a small seeded generator, so a call sheet's number brings the same sheet back. */
export function rng(seed) {
  let a = (Number(seed) >>> 0) || 1;
  return function () {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** `count` different intersections of `grid`, in an order fixed by `seed`. */
export function callSheet(grid, seed, count = 20) {
  const all = [];
  for (const lat of grid.lats) for (const lon of grid.lons) all.push({ lat, lon });
  const r = rng(seed);
  for (let i = all.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [all[i], all[j]] = [all[j], all[i]];
  }
  return all.slice(0, Math.min(count, all.length));
}

/* ── the game ────────────────────────────────────────────────────────── */

export const DEFAULT_MAP = 'north-america';

export function defaultTeams(n) {
  return Array.from({ length: n }, (_, i) => 'Team ' + (i + 1));
}

/** Per-team shots fired, hits and misses (a shot not marked yet counts as fired only). */
export function tally(shots, teamCount) {
  const out = Array.from({ length: teamCount }, () => ({ shots: 0, hits: 0, misses: 0 }));
  for (const s of shots || []) {
    const t = out[s.by];
    if (!t) continue;
    t.shots++;
    if (s.result === 'hit') t.hits++;
    else if (s.result === 'miss') t.misses++;
  }
  return out;
}

/** The team whose turn comes after `by`. */
export const nextTeam = (by, teamCount) => (by + 1) % teamCount;

/** The team a shot is aimed at by default: the next team round. */
export const defaultTarget = (by, teamCount) => nextTeam(by, teamCount);

const str = (v, max) => String(v == null ? '' : v).replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, max);
const num = v => (typeof v === 'number' && isFinite(v) ? v : NaN);

/**
 * A stored record made safe: anything missing or out of range is put back to
 * its default, and a shot that is not a real coordinate is dropped. Never throws.
 */
export function cleanGame(raw) {
  const g = raw && typeof raw === 'object' ? raw : {};
  const map = MAPS.some(m => m.key === g.map) ? g.map : DEFAULT_MAP;
  const step = STEPS.includes(g.step) ? g.step : null;
  let teams = Array.isArray(g.teams) ? g.teams.map(t => str(t, 30)).slice(0, MAX_TEAMS) : [];
  if (teams.length < MIN_TEAMS) teams = defaultTeams(MIN_TEAMS).map((d, i) => teams[i] || d);
  teams = teams.map((t, i) => t || 'Team ' + (i + 1));
  const shots = (Array.isArray(g.shots) ? g.shots : []).map(s => {
    if (!s || typeof s !== 'object') return null;
    const lat = num(s.lat), lon = num(s.lon);
    if (!(Math.abs(lat) <= 90 && Math.abs(lon) <= 180)) return null;
    const by = Number.isInteger(s.by) && s.by >= 0 && s.by < teams.length ? s.by : 0;
    let at = Number.isInteger(s.at) && s.at >= 0 && s.at < teams.length && s.at !== by ? s.at : defaultTarget(by, teams.length);
    if (at === by) at = defaultTarget(by, teams.length);
    const out = { lat, lon, by, at, result: s.result === 'hit' || s.result === 'miss' ? s.result : null };
    if (out.result === 'hit' && s.place) out.place = str(s.place, 60);
    return out;
  }).filter(Boolean).slice(0, 400);
  const turn = Number.isInteger(g.turn) && g.turn >= 0 && g.turn < teams.length ? g.turn : 0;
  const seed = Number.isInteger(g.seed) && g.seed > 0 && g.seed < 1e6 ? g.seed : 1;
  return { map, step, teams, nameAtHit: g.nameAtHit === true, shots, turn, seed };
}
