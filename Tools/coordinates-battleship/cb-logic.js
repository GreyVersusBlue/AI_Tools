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
/** The coordinate-plane boards (WM23): x and y each run from -n to n, n being one of these. */
export const PLANE_SIZES = Object.freeze([5, 10]);
export const DEFAULT_PLANE_SIZE = 5;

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
 * A record with `board: 'plane'` and a `size` of 5 or 10 is a coordinate-plane game
 * (WM23); anything else, an old record with no `board` among it, is a map game, and a
 * map game's record is exactly what it always was (it has no `board` field).
 */
export function cleanGame(raw) {
  const g = raw && typeof raw === 'object' ? raw : {};
  const map = MAPS.some(m => m.key === g.map) ? g.map : DEFAULT_MAP;
  const step = STEPS.includes(g.step) ? g.step : null;
  let teams = Array.isArray(g.teams) ? g.teams.map(t => str(t, 30)).slice(0, MAX_TEAMS) : [];
  if (teams.length < MIN_TEAMS) teams = defaultTeams(MIN_TEAMS).map((d, i) => teams[i] || d);
  teams = teams.map((t, i) => t || 'Team ' + (i + 1));
  const plane = g.board === 'plane';
  const size = PLANE_SIZES.includes(g.size) ? g.size : DEFAULT_PLANE_SIZE;
  const shots = (Array.isArray(g.shots) ? g.shots : []).map(s => {
    if (!s || typeof s !== 'object') return null;
    let lat, lon, x, y;
    if (plane) {
      x = num(s.x); y = num(s.y);
      if (!(Number.isInteger(x) && Number.isInteger(y) && Math.abs(x) <= size && Math.abs(y) <= size)) return null;
    } else {
      lat = num(s.lat); lon = num(s.lon);
      if (!(Math.abs(lat) <= 90 && Math.abs(lon) <= 180)) return null;
    }
    const by = Number.isInteger(s.by) && s.by >= 0 && s.by < teams.length ? s.by : 0;
    let at = Number.isInteger(s.at) && s.at >= 0 && s.at < teams.length && s.at !== by ? s.at : defaultTarget(by, teams.length);
    if (at === by) at = defaultTarget(by, teams.length);
    const out = plane ? { x: x + 0, y: y + 0, by, at, result: s.result === 'hit' || s.result === 'miss' ? s.result : null }
      : { lat, lon, by, at, result: s.result === 'hit' || s.result === 'miss' ? s.result : null };
    if (!plane && out.result === 'hit' && s.place) out.place = str(s.place, 60);
    return out;
  }).filter(Boolean).slice(0, 400);
  const turn = Number.isInteger(g.turn) && g.turn >= 0 && g.turn < teams.length ? g.turn : 0;
  const seed = Number.isInteger(g.seed) && g.seed > 0 && g.seed < 1e6 ? g.seed : 1;
  if (plane) return { board: 'plane', size, map, step, teams, nameAtHit: false, shots, turn, seed };
  return { map, step, teams, nameAtHit: g.nameAtHit === true, shots, turn, seed };
}

/* ── the coordinate plane (WM23) ─────────────────────────────────────────
   A second board: x and y each run from -n to n (n = 5 or 10), step 1, ships on the grid
   points. Everything here is new and stands apart from the map functions above, so the map
   path is untouched. A point is an ORDERED PAIR (x, y): across first, then up or down. (3, -4)
   and (-4, 3) are two different points, and nothing here ever reads one as the other. */

/** The minus sign as it is written on the board and in messages (U+2212). */
export const MINUS = '−';
/** Every dash a keyboard, a phone or a pasted worksheet might give for a minus: read as one. */
const MINUS_LIKE = /[−‐‑‒–—―⁃˗﹘﹣－]/g;

/** One number as the board writes it: "-3" with a true minus, "0", "4". */
export const numLabel = v => (v < 0 ? MINUS + Math.abs(v) : String(v === 0 ? 0 : v));
/** "(−3, 4)" */
export const formatXY = p => '(' + numLabel(p.x) + ', ' + numLabel(p.y) + ')';
/** "−5 to 5" */
export const planeRange = n => numLabel(-n) + ' to ' + n;

/**
 * Reads what a teacher typed for a shot on the plane: "(−3, 4)", "-3,4", "−3 4",
 * "( -3 , 4 )", "3;-4", with any minus or dash. x is always first. Whole numbers only.
 * With `n`, a value off the board (past -n..n) is refused too. Returns { x, y }, or a
 * sentence saying what is wrong (a string), the same way parseCoord does.
 */
export function parseXY(text, n) {
  let s = String(text == null ? '' : text).replace(MINUS_LIKE, '-').replace(/[\s ​]+/g, ' ').trim();
  if (!s) return 'Type an ordered pair, like (3, -4): x first, then y.';
  if (/[a-z]/i.test(s)) return 'Use numbers only, like (3, -4): x first, then y. I do not read letters or words.';
  if (/[()]/.test(s)) {
    const m = /^\(([^()]*)\)$/.exec(s);
    if (!m) return 'Put the pair in one set of parentheses, like (3, -4), or leave them off: 3, -4.';
    s = m[1].trim();
  }
  const parts = s.split(/\s*[,;]\s*|\s+/);
  if (parts.some(p => p === '-' || p === '+')) return 'Write a minus sign right against its number, like -3.';
  if (parts.length === 1 && parts[0] !== '' && !/^[+-]?\d+$/.test(parts[0])) return 'I could not read "' + String(text).trim() + '". Try (3, -4).';
  if (parts.length < 2 || parts.some(p => p === '')) {
    return parts.length === 1 && parts[0] !== '' ? 'One number is not a point. Type two, x then y, like (3, -4).' : 'Type two numbers, x then y, like (3, -4).';
  }
  if (parts.length > 2) return 'Type just two numbers, x then y, like (3, -4); I found ' + parts.length + '.';
  const dec = parts.find(p => /^[+-]?(\d+\.\d*|\.\d+)$/.test(p));
  if (dec !== undefined && Number(dec) === Math.trunc(Number(dec))) return 'Whole numbers only, without a decimal point: type ' + numLabel(Number(dec) + 0) + ', not ' + dec.replace('-', MINUS) + '.';
  if (dec !== undefined) return 'Whole numbers only: the ships sit on grid points, and a decimal like ' + dec.replace('-', MINUS) + ' is between them.';
  const bad = parts.find(p => !/^[+-]?\d+$/.test(p));
  if (bad !== undefined) return 'I could not read "' + String(text).trim() + '". Try (3, -4).';
  const x = Number(parts[0]) + 0, y = Number(parts[1]) + 0;
  if (n) {
    const off = [];
    if (Math.abs(x) > n) off.push('x = ' + numLabel(x));
    if (Math.abs(y) > n) off.push('y = ' + numLabel(y));
    if (off.length) return off.join(' and ') + (off.length > 1 ? ' are' : ' is') + ' off this board: x and y each run from ' + planeRange(n) + '.';
  }
  return { x, y };
}

/** Which quadrant a point is in ("I" to "IV"), or '' on an axis (and at the origin: no quadrant). */
export function quadrantOf(p) {
  if (p.x === 0 || p.y === 0) return '';
  return p.x > 0 ? (p.y > 0 ? 'I' : 'IV') : (p.y > 0 ? 'II' : 'III');
}

/** Where a point is, in words: "in Quadrant II", "on the y-axis, in no quadrant", "at the origin, in no quadrant". */
export function whereIs(p) {
  const q = quadrantOf(p);
  if (q) return 'in Quadrant ' + q;
  if (p.x === 0 && p.y === 0) return 'at the origin, in no quadrant';
  return 'on the ' + (p.y === 0 ? 'x' : 'y') + '-axis, in no quadrant';
}

/** The grid of an n board: { n, xs } left to right and { ys } top to bottom (positive y is up, so first). */
export function planeGrid(n) {
  const xs = [], ys = [];
  for (let v = -n; v <= n; v++) { xs.push(v); ys.push(n - (v + n)); }
  return { n, xs, ys };
}

/** Whether a point is a grid point of the n board. */
export const planeOnGrid = (p, n) => Number.isInteger(p.x) && Number.isInteger(p.y) && Math.abs(p.x) <= n && Math.abs(p.y) <= n;

/** What a called shot lands on: { ok, point } or { ok: false, note }. A swapped pair is a real shot at its own point. */
export function placePlaneShot(p, n) {
  if (!planeOnGrid(p, n)) return { ok: false, note: [Math.abs(p.x) > n ? 'x = ' + numLabel(p.x) : '', Math.abs(p.y) > n ? 'y = ' + numLabel(p.y) : ''].filter(Boolean).join(' and ') + ' is off this board: x and y each run from ' + planeRange(n) + '.' };
  return { ok: true, point: { x: p.x + 0, y: p.y + 0 }, note: '' };
}

const keyXY = p => p.x + ',' + p.y;

/** The points from one end of a ship to the other along a row or a column; or a sentence saying why not. */
export function planeShipPoints(from, to) {
  if (from.y === to.y) {
    const dir = to.x >= from.x ? 1 : -1, len = Math.abs(to.x - from.x);
    return Array.from({ length: len + 1 }, (_, i) => ({ x: from.x + dir * i, y: from.y }));
  }
  if (from.x === to.x) {
    const dir = to.y >= from.y ? 1 : -1, len = Math.abs(to.y - from.y);
    return Array.from({ length: len + 1 }, (_, i) => ({ x: from.x, y: from.y + dir * i }));
  }
  return 'A ship runs along one row or one column of the grid, not on a slant.';
}

/**
 * Checks a plane fleet: `ships` is a list of lists of points. One ship of each length in FLEET
 * (5, 4, 3, 3, 2), each a straight line of neighbouring points along a row or a column, none sharing
 * a point, all on the n board. Returns { ok, problems }, each problem a sentence.
 */
export function planeFleetOk(ships, n) {
  const problems = [];
  const list = Array.isArray(ships) ? ships : [];
  const lengths = list.map(s => (Array.isArray(s) ? s.length : 0)).sort((a, b) => b - a);
  const want = FLEET.slice().sort((a, b) => b - a);
  if (lengths.join() !== want.join()) {
    const say = a => a.length > 1 ? a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1] : String(a[0]);
    problems.push('The fleet should be ships of ' + say(want) + ' points; this one has ' + (!lengths.length ? 'none' : lengths.length === 1 ? 'one ship, of ' + lengths[0] + (lengths[0] === 1 ? ' point' : ' points') : 'ships of ' + say(lengths) + ' points') + '.');
  }
  const seen = new Map();
  list.forEach((ship, i) => {
    if (!Array.isArray(ship) || !ship.length) return;
    const name = 'Ship ' + (i + 1);
    const rowLine = ship.every(c => c.y === ship[0].y);
    const colLine = ship.every(c => c.x === ship[0].x);
    if (ship.length > 1 && !rowLine && !colLine) problems.push(name + ' is not in a straight row or column.');
    else if (ship.length > 1) {
      const vals = ship.map(c => (rowLine ? c.x : c.y)).sort((a, b) => a - b);
      for (let k = 1; k < vals.length; k++) {
        if (vals[k] - vals[k - 1] !== 1) { problems.push(name + ' has a gap or a repeat: its points must be next to each other.'); break; }
      }
    }
    for (const c of ship) {
      if (n && !planeOnGrid(c, n)) { problems.push(name + ' has ' + formatXY(c) + ', which is off this board: x and y each run from ' + planeRange(n) + '.'); break; }
    }
    for (const c of ship) {
      const k = keyXY(c);
      if (seen.has(k) && seen.get(k) !== i) { problems.push(name + ' overlaps Ship ' + (seen.get(k) + 1) + ' at ' + formatXY(c) + '.'); break; }
      seen.set(k, i);
    }
  });
  return { ok: problems.length === 0, problems };
}

/** Reads a typed plane fleet, one ship a line: "(-4, 2) to (0, 2)" (or one point alone). { ships } or { error }. */
export function parsePlaneFleet(text, n) {
  const ships = [];
  const lines = String(text || '').split(/\r?\n/).map(l => l.trim()).filter(Boolean);
  for (let i = 0; i < lines.length; i++) {
    const parts = lines[i].split(/\s+to\s+|\s*→\s*/i);
    if (parts.length > 2) return { error: 'Line ' + (i + 1) + ': give the two ends of the ship, joined by "to".' };
    const ends = parts.map(p => parseXY(p, n));
    const bad = ends.find(e => typeof e === 'string');
    if (bad) return { error: 'Line ' + (i + 1) + ': ' + bad };
    const pts = ends.length === 1 ? [ends[0]] : planeShipPoints(ends[0], ends[1]);
    if (typeof pts === 'string') return { error: 'Line ' + (i + 1) + ': ' + pts };
    ships.push(pts);
  }
  return { ships };
}

/**
 * `count` different points of the n board, in an order fixed by `seed`, and chosen so every sheet is
 * worth working through: at least three in each quadrant and one on each axis, the rest drawn freely,
 * then dealt in an order with no quadrant three times running. (No property of the points is tied to
 * the seed or to the line number.)
 */
export function planeCallSheet(n, seed, count = 20) {
  const grid = planeGrid(n);
  const all = [];
  for (const y of grid.ys) for (const x of grid.xs) all.push({ x, y });
  const r = rng(seed);
  const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  shuffle(all);
  count = Math.min(count, all.length);
  const picked = [], taken = new Set();
  const take = (pred, want) => {
    let got = picked.filter(pred).length;
    for (const p of all) {
      if (got >= want || picked.length >= count) break;
      if (!taken.has(keyXY(p)) && pred(p)) { taken.add(keyXY(p)); picked.push(p); got++; }
    }
  };
  for (const q of ['I', 'II', 'III', 'IV']) take(p => quadrantOf(p) === q, 3);
  take(p => p.y === 0 && p.x !== 0, 1);
  take(p => p.x === 0 && p.y !== 0, 1);
  for (const p of all) { if (picked.length >= count) break; if (!taken.has(keyXY(p))) { taken.add(keyXY(p)); picked.push(p); } }
  // deal them: reshuffle until no quadrant (or axis) comes three times running
  const kind = p => quadrantOf(p) || (p.y === 0 ? 'x' : 'y');
  let best = picked.slice();
  for (let tries = 0; tries < 60; tries++) {
    shuffle(best);
    if (!best.some((p, i) => i >= 2 && kind(p) === kind(best[i - 1]) && kind(p) === kind(best[i - 2]))) break;
  }
  return best;
}
