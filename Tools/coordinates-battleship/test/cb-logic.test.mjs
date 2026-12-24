// cb-logic.test.mjs — the pure half of 116 Coordinates Battleship (H16, AI-173).
//
//   node Tools/coordinates-battleship/test/cb-logic.test.mjs   (npm run test:coord-battleship)
//
// parseCoord's valid and invalid forms, hemisphere signs and ranges; the grid, its 13-by-13
// ceiling and the steps each map is offered; snapping and placing a shot; the plotted position
// of 30° N, 90° W against _shared/geo-project.js's projectPoint and the grid line drawn there;
// the fleet check; the call sheet; the tally; the stored-record cleaner. Pure Node, no browser.
// Exits 1 on any failure.

import { MAPS, STEPS, FLEET, parseCoord, formatCoord, latLabel, lonLabel, gridLines, stepsFor, snap, onGrid,
  placeShot, shipPoints, fleetOk, parseFleet, callSheet, rng, tally, nextTeam, defaultTarget, cleanGame,
  PLANE_SIZES, parseXY, formatXY, numLabel, planeRange, quadrantOf, whereIs, planeGrid, planeOnGrid, placePlaneShot,
  planeShipPoints, planeFleetOk, parsePlaneFleet, planeCallSheet } from '../cb-logic.js';
import * as LIVE from '../cb-logic.js';
import { battery } from './_map-battery.mjs';
import { readFileSync } from 'node:fs';
import { planeBoard, pointForXY, xAt, yAt, MARGIN, cellFor } from '../cb-plane.js';
import { FALLBACK_BOUNDS, layout, pointFor, PAD, MAX_W, MAX_H } from '../cb-map.js';
import { projectPoint } from '../../../_shared/geo-project.js';
import { BASE_MAP_PRESETS } from '../../blank-map-generator/bmg-vector.js';

let passed = 0, failed = 0;
const ok = (cond, label) => { if (cond) { passed++; return true; } failed++; console.log('  FAIL ' + label); return false; };
const eq = (a, b, label) => ok(JSON.stringify(a) === JSON.stringify(b), `${label} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);
const isErr = (v, re, label) => ok(typeof v === 'string' && (!re || re.test(v)), `${label} (got ${JSON.stringify(v)})`);

/* ── parseCoord: the forms the spec names, and more ── */
const P3090 = { lat: 30, lon: -90 };
for (const t of ['30N 90W', '30° N, 90° W', '30 north 90 west', '30 North, 90 West', '30n90w', '30°N 90°W', ' 30 N  90 W ',
  '90W 30N', '90° W, 30° N', 'N 30 W 90', 'n30 w90', '30, -90', '+30 -90', '30 degrees north 90 degrees west', '30 N and 90 W',
  '30 −90', '30N; 90W', '30N / 90W', '30 N, -90', '30 N, −90']) {
  eq(parseCoord(t), P3090, 'parseCoord(' + JSON.stringify(t) + ')');
}
eq(parseCoord('-30, -90'), { lat: -30, lon: -90 }, 'signed: -30, -90 is 30 S, 90 W');
eq(parseCoord('30S 90E'), { lat: -30, lon: 90 }, 'south is negative latitude, east positive longitude');
eq(parseCoord('30 south 90 east'), { lat: -30, lon: 90 }, 'words for south and east');
eq(parseCoord('90E 30S'), { lat: -30, lon: 90 }, 'longitude first when the letters say so');
eq(parseCoord('-45.5, 120.25'), { lat: -45.5, lon: 120.25 }, 'decimals');
eq(parseCoord('.5N 0.5W'), { lat: 0.5, lon: -0.5 }, 'a leading decimal point');
eq(parseCoord('0, 0'), { lat: 0, lon: 0 }, 'the equator on the prime meridian');
eq(parseCoord('0S 0W'), { lat: 0, lon: 0 }, 'zero with a south or west letter is still 0, not -0');
ok(!Object.is(parseCoord('0S 0W').lat, -0), 'no -0 latitude');
eq(parseCoord('90N 180W'), { lat: 90, lon: -180 }, 'the ends of the ranges are allowed');
eq(parseCoord('-90 180'), { lat: -90, lon: 180 }, 'the ends of the ranges, signed');
isErr(parseCoord('30N 90'), /^Add E or W to 90, so it says which way\.$/, 'a bare longitude beside a lettered latitude is refused, not read as east');
isErr(parseCoord('30 north 90'), /Add E or W to 90/, 'the same in words');
eq([parseCoord('0 90W'), parseCoord('30N 0'), parseCoord('30N 180')], [{ lat: 0, lon: -90 }, { lat: 30, lon: 0 }, { lat: 30, lon: 180 }], '0° and 180° of longitude need no letter');
isErr(parseCoord('30 90W'), /^Add N or S to 30/, 'a bare latitude beside a lettered longitude');
isErr(parseCoord('40 W 30'), /Add N or S to 30/, 'a letter on the first-typed number, a bare second');
eq(parseCoord('30 N -90'), P3090, 'a signed bare number beside a lettered one is read by its sign');

isErr(parseCoord(''), /Type a coordinate/, 'empty');
isErr(parseCoord('   '), /Type a coordinate/, 'blank');
isErr(parseCoord(null), /Type a coordinate/, 'null');
isErr(parseCoord('30'), /two numbers/, 'one number');
isErr(parseCoord('30N'), /two numbers/, 'one number with a letter');
isErr(parseCoord('30 40 50'), /two numbers/, 'three numbers');
isErr(parseCoord('abc'), /could not read/, 'words');
isErr(parseCoord('30X 90W'), /could not read/, 'an unknown letter');
isErr(parseCoord('30N 90Wst'), /could not read/, 'a letter run on');
isErr(parseCoord("30°30'N 90W"), /minutes/, 'minutes are refused with a reason');
isErr(parseCoord('-30N 90W'), /minus sign or a direction letter/, 'a minus and a letter');
isErr(parseCoord('30N -90W'), /minus sign or a direction letter/, 'a minus and a letter on the longitude');
isErr(parseCoord('30N 90N'), /Both numbers say north or south/, 'two latitudes');
isErr(parseCoord('30E 90W'), /Both numbers say east or west/, 'two longitudes');
isErr(parseCoord('30 N S 90'), /Both numbers say north or south/, 'N after 30 and S before 90: two latitudes');
isErr(parseCoord('30 90 W N'), /Two direction letters|no number/, 'trailing letters');
isErr(parseCoord('30 90 W N W'), /Two direction letters/, 'three letters');
isErr(parseCoord('N'), /no number/, 'a letter alone');
isErr(parseCoord('91N 0'), /Latitude runs from 90° S to 90° N; 91°/, 'latitude past 90 north');
isErr(parseCoord('-90.5, 0'), /Latitude runs/, 'latitude past 90 south');
isErr(parseCoord('0 181'), /Longitude runs from 180° W to 180° E; 181°/, 'longitude past 180');
isErr(parseCoord('0 200W'), /Longitude runs/, 'longitude past 180 west');
isErr(parseCoord('100 30'), /Latitude runs from 90° S to 90° N; 100° is out of range\. Latitude comes first\./, 'a latitude over 90 typed first: says latitude comes first');
isErr(parseCoord('100N 30W'), /out of range\.$/, 'with letters it does not say latitude comes first');

/* ── labels ── */
eq([latLabel(30), latLabel(-30), latLabel(0), lonLabel(-90), lonLabel(90), lonLabel(0), lonLabel(180), lonLabel(-180)],
  ['30° N', '30° S', '0°', '90° W', '90° E', '0°', '180°', '180°'], 'axis labels (180 is neither east nor west)');
eq(formatCoord({ lat: 30, lon: -90 }), '30° N, 90° W', 'formatCoord');
eq(formatCoord({ lat: -12.5, lon: 45.25 }), '12.5° S, 45.25° E', 'formatCoord with decimals');
for (const t of ['30N 90W', '-30, -90', '12.5S 45.25E', '0, 0', '60N 150E']) eq(parseCoord(formatCoord(parseCoord(t))), parseCoord(t), 'formatCoord reads back: ' + t);

/* ── the grid ── */
const NA = FALLBACK_BOUNDS['north-america'];
eq(gridLines(NA, 10), { lats: [70, 60, 50, 40, 30, 20, 10], lons: [-170, -160, -150, -140, -130, -120, -110, -100, -90, -80, -70, -60, -50] }, 'North America at 10°');
eq(gridLines(FALLBACK_BOUNDS.world, 30), { lats: [60, 30, 0, -30, -60], lons: [-180, -150, -120, -90, -60, -30, 0, 30, 60, 90, 120, 150] }, 'the world at 30°: no poles, 180 not twice');
eq(gridLines({ north: 90, south: -90, west: -180, east: 180 }, 45).lats, [45, 0, -45], 'the poles are never grid lines');
eq(gridLines(FALLBACK_BOUNDS.asia, 15).lons.slice(-2), [165, 180], 'Asia keeps 180 when -180 is not on the map');

// 046's own presets agree with the fallback table for every map
for (const m of MAPS) eq((BASE_MAP_PRESETS.find(p => p.key === m.key) || {}).bounds, FALLBACK_BOUNDS[m.key], 'fallback bounds match 046 for ' + m.key);

const offered = Object.fromEntries(MAPS.map(m => [m.key, stepsFor(FALLBACK_BOUNDS[m.key])]));
eq(offered, { world: [30], 'north-america': [10, 15], 'south-america': [10], europe: [10], asia: [15, 20], africa: [10, 15], oceania: [10] }, 'the steps each map is offered');
for (const m of MAPS) {
  ok(offered[m.key].length > 0, m.key + ' has at least one step');
  for (const s of offered[m.key]) {
    const g = gridLines(FALLBACK_BOUNDS[m.key], s);
    ok(g.lats.length <= 13 && g.lons.length <= 13, `${m.key} at ${s}°: at most 13 by 13 (${g.lats.length} by ${g.lons.length})`);
    ok(g.lats.length * g.lons.length >= FLEET.reduce((a, b) => a + b, 0), `${m.key} at ${s}°: the whole fleet fits`);
    ok(Math.max(g.lats.length, g.lons.length) >= 5, `${m.key} at ${s}°: a ship of 5 fits in a line`);
    ok(STEPS.includes(s), 'a step from the list');
  }
}
const NAG = gridLines(NA, 10);
ok(gridLines(FALLBACK_BOUNDS.world, 20).lons.length > 13, 'the world at 20° would be more than 13 meridians (why it is offered 30°)');
ok(gridLines(FALLBACK_BOUNDS.asia, 10).lons.length > 13, 'Asia at 10° would be more than 13 meridians (why it is offered 15° and 20°)');

/* ── snapping and placing ── */
eq(snap({ lat: 34, lon: -94 }, 10), { lat: 30, lon: -90 }, 'snap to the nearest crossing');
eq(snap({ lat: 35, lon: -95 }, 10), { lat: 40, lon: -90 }, 'snap: halves round up (toward +infinity)');
eq(snap({ lat: -34, lon: 176 }, 30), { lat: -30, lon: -180 }, 'snap past 165 E on a 30° grid lands on 180, written -180');
const AS15 = gridLines(FALLBACK_BOUNDS.asia, 15), AS20 = gridLines(FALLBACK_BOUNDS.asia, 20), OC = gridLines(FALLBACK_BOUNDS.oceania, 10);
eq(snap({ lat: 31, lon: 178 }, 15, AS15), { lat: 30, lon: 180 }, 'on a grid that holds +180, snap writes +180');
for (const [t, grid, step, want, label] of [
  ['30N 180W', AS15, 15, { lat: 30, lon: 180 }, 'Asia 15°: 180° W is the 180 line'],
  ['30N 180E', AS15, 15, { lat: 30, lon: 180 }, 'Asia 15°: 180° E'],
  ['30N 178E', AS15, 15, { lat: 30, lon: 180 }, 'Asia 15°: 178° E snaps to 180'],
  ['30N 179W', AS15, 15, { lat: 30, lon: 180 }, 'Asia 15°: 179° W snaps across to 180'],
  ['40N 180E', AS20, 20, { lat: 40, lon: 180 }, 'Asia 20°: 40 N 180'],
  ['30N 180E', AS20, 20, { lat: 40, lon: 180 }, 'Asia 20°: 30 N 180 snaps to 40 N 180'],
  ['20S 180W', OC, 10, { lat: -20, lon: 180 }, 'Oceania: 180° W'],
]) { const r = placeShot(parseCoord(t), grid, step); eq([r.ok, r.point], [true, want], label + ' (' + r.note + ')'); }
ok(onGrid({ lat: 30, lon: -180 }, AS15) && onGrid({ lat: 30, lon: 180 }, AS15), 'onGrid: -180 and 180 are one line on Asia too');
ok(onGrid({ lat: 30, lon: -90 }, NAG) && !onGrid({ lat: 35, lon: -90 }, NAG) && !onGrid({ lat: 80, lon: -90 }, NAG), 'onGrid');
const WG = gridLines(FALLBACK_BOUNDS.world, 30);
ok(onGrid({ lat: 0, lon: 180 }, WG), '180 E is the -180 line on the world grid');

let pl = placeShot({ lat: 30, lon: -90 }, NAG, 10);
eq([pl.ok, pl.point, pl.snapped, pl.note], [true, { lat: 30, lon: -90 }, false, ''], 'a shot on a crossing');
pl = placeShot({ lat: 33, lon: -88 }, NAG, 10);
eq([pl.ok, pl.point, pl.snapped], [true, { lat: 30, lon: -90 }, true], 'a shot between lines is moved to the nearest crossing');
ok(/33° N, 88° W is between grid lines: plotted at the nearest crossing, 30° N, 90° W\./.test(pl.note), 'and says so: ' + pl.note);
pl = placeShot({ lat: -30, lon: 90 }, NAG, 10);
eq(pl.ok, false, 'a shot off the map is refused');
ok(/30° S, 90° E is outside this grid\. Its grid runs 70° N to 10° N and 170° W to 50° W\./.test(pl.note), 'and names the grid: ' + pl.note);
pl = placeShot({ lat: 0, lon: 180 }, WG, 30);
eq([pl.ok, pl.point, pl.snapped], [true, { lat: 0, lon: -180 }, false], '0, 180 on the world grid is the -180 crossing');
pl = placeShot({ lat: 4, lon: -171 }, NAG, 10);
eq(pl.ok, false, 'a shot that snaps to a line just off the grid (0° N) is refused');

/* ── 30° N, 90° W is plotted where the grid draws it ── */
for (const m of MAPS) {
  const b = FALLBACK_BOUNDS[m.key];
  for (const step of stepsFor(b)) {
    const board = layout(b, step);
    ok(board.w <= MAX_W && board.h <= MAX_H && (board.w === MAX_W || board.h === MAX_H), `${m.key} ${step}°: the map fills ${MAX_W} by ${MAX_H} one way (${board.w} by ${board.h})`);
    ok(Math.abs((board.w / board.h) - ((b.east - b.west) / (b.north - b.south))) < 0.02, `${m.key} ${step}°: plate carrée, one degree the same size both ways`);
    for (const { lat, y } of board.latY) for (const { lon, x } of board.lonX) {
      const p = pointFor(board, { lat, lon });
      if (p.x !== x || p.y !== y) { ok(false, `${m.key} ${step}°: crossing ${lat},${lon} drawn where it is plotted`); }
    }
  }
}
const naBoard = layout(NA, 10);
const proj = projectPoint(NA, naBoard.w, naBoard.h, -90, 30);
const shot = pointFor(naBoard, parseCoord('30N 90W'));
eq(shot, { x: proj.x + PAD.left, y: proj.y + PAD.top }, '30 N 90 W: plotted at projectPoint of the preset bounds, moved by the padding');
eq([naBoard.lonX.find(l => l.lon === -90).x, naBoard.latY.find(l => l.lat === 30).y], [shot.x, shot.y], '30 N 90 W: on the 90° W line and the 30° N line the grid draws');
eq([Math.round(shot.x * 1000) / 1000, Math.round(shot.y * 1000) / 1000], [Math.round((PAD.left + 80 / 120 * naBoard.w) * 1000) / 1000, Math.round((PAD.top + 42 / 67 * naBoard.h) * 1000) / 1000], '30 N 90 W: 80/120 across and 42/67 down North America');

/* ── the fleet ── */
eq(shipPoints({ lat: 30, lon: -90 }, { lat: 30, lon: -50 }, 10).map(formatCoord), ['30° N, 90° W', '30° N, 80° W', '30° N, 70° W', '30° N, 60° W', '30° N, 50° W'], 'a ship along a parallel');
eq(shipPoints({ lat: 60, lon: -100 }, { lat: 40, lon: -100 }, 10).map(formatCoord), ['60° N, 100° W', '50° N, 100° W', '40° N, 100° W'], 'a ship along a meridian, north to south');
isErr(shipPoints({ lat: 30, lon: -90 }, { lat: 40, lon: -80 }, 10), /slant/, 'a diagonal ship');
isErr(shipPoints({ lat: 30, lon: -90 }, { lat: 30, lon: -85 }, 10), /whole number of grid steps/, 'ends off the step');
const good = [
  shipPoints({ lat: 70, lon: -170 }, { lat: 70, lon: -130 }, 10),
  shipPoints({ lat: 50, lon: -120 }, { lat: 20, lon: -120 }, 10),
  shipPoints({ lat: 40, lon: -90 }, { lat: 40, lon: -70 }, 10),
  shipPoints({ lat: 20, lon: -60 }, { lat: 20, lon: -80 }, 10),
  shipPoints({ lat: 10, lon: -100 }, { lat: 10, lon: -90 }, 10),
];
eq(fleetOk(good, NAG, 10), { ok: true, problems: [] }, 'a legal fleet of 5, 4, 3, 3, 2');
eq(fleetOk(good.slice().reverse(), NAG, 10).ok, true, 'in any order');
let r = fleetOk(good.slice(0, 4), NAG, 10);
ok(!r.ok && /ships of 5, 4, 3, 3 and 2 crossings; this one has 5, 4, 3 and 3\./.test(r.problems[0]), 'a missing ship: ' + r.problems[0]);
r = fleetOk([good[0], good[1], good[2], good[3], shipPoints({ lat: 70, lon: -150 }, { lat: 60, lon: -150 }, 10)], NAG, 10);
ok(!r.ok && r.problems.some(p => /Ship 5 overlaps Ship 1 at 70° N, 150° W/.test(p)), 'two ships on one crossing: ' + r.problems.join(' '));
r = fleetOk([good[0], good[1], good[2], good[3], [{ lat: 10, lon: -100 }, { lat: 20, lon: -90 }]], NAG, 10);
ok(!r.ok && r.problems.some(p => /Ship 5 is not in a straight line/.test(p)), 'a bent ship');
r = fleetOk([good[0], good[1], good[2], good[3], [{ lat: 10, lon: -100 }, { lat: 10, lon: -80 }]], NAG, 10);
ok(!r.ok && r.problems.some(p => /Ship 5 has a gap/.test(p)), 'a ship with a gap');
r = fleetOk([good[0], good[1], good[2], good[3], [{ lat: 0, lon: -100 }, { lat: 0, lon: -90 }]], NAG, 10);
ok(!r.ok && r.problems.some(p => /Ship 5 has 0°, 100° W, which is not on this grid/.test(p)), 'a ship off the grid');
eq(fleetOk([], NAG, 10).ok, false, 'no ships');
eq(fleetOk(null).ok, false, 'not a list');

let pf = parseFleet('70N 170W to 70N 130W\n50N 120W to 20N 120W\n40N 90W to 40N 70W\n\n20N 60W to 20N 80W\n10N 100W to 10N 90W', 10);
eq(pf.ships.map(s => s.length), [5, 4, 3, 3, 2], 'parseFleet: five typed ships');
eq(fleetOk(pf.ships, NAG, 10).ok, true, 'and they are a legal fleet');
pf = parseFleet('70N 170W → 70N 130W', 10);
eq(pf.ships[0].length, 5, 'an arrow joins ends too');
eq(parseFleet('30N 90W', 10).ships, [[P3090]], 'one coordinate is a one-crossing ship');
isErr(parseFleet('70N 170W to 70N 130W\nfoo to 30N 90W', 10).error, /^Line 2: I could not read/, 'parseFleet names the bad line');
isErr(parseFleet('30N 90W to 40N 80W', 10).error, /^Line 1: .*slant/, 'parseFleet: a slanted ship');
isErr(parseFleet('30N 90W to 30N 80W to 30N 70W', 10).error, /two ends/, 'parseFleet: three ends');
eq(parseFleet('', 10), { ships: [] }, 'parseFleet: nothing typed');

/* ── the call sheet ── */
const c1 = callSheet(NAG, 4821), c2 = callSheet(NAG, 4821), c3 = callSheet(NAG, 4822);
eq(c1.length, 20, 'twenty calls');
eq(c1, c2, 'the same number gives the same sheet');
ok(JSON.stringify(c1) !== JSON.stringify(c3), 'another number gives another sheet');
eq(new Set(c1.map(c => c.lat + ',' + c.lon)).size, 20, 'no crossing called twice');
ok(c1.every(c => onGrid(c, NAG)), 'every call is a crossing on the grid');
eq(callSheet({ lats: [10, 0], lons: [5, 6, 7] }, 3).length, 6, 'a small grid gives every crossing once');
const seq = rng(7); const a = [seq(), seq(), seq()];
ok(a.every(v => v >= 0 && v < 1) && rng(7)() === a[0], 'rng is in [0, 1) and repeatable');
const counts = new Array(10).fill(0); const rr = rng(99);
for (let i = 0; i < 5000; i++) counts[Math.floor(rr() * 10)]++;
ok(counts.every(n => n > 400 && n < 600), 'rng spreads evenly: ' + counts.join(' '));

/* ── the game ── */
eq(tally([{ by: 0, result: 'hit' }, { by: 0, result: 'miss' }, { by: 1, result: null }, { by: 0, result: null }, { by: 5, result: 'hit' }], 2),
  [{ shots: 3, hits: 1, misses: 1 }, { shots: 1, hits: 0, misses: 0 }], 'tally: shots, hits and misses per team, a stray team ignored');
eq([nextTeam(0, 2), nextTeam(1, 2), nextTeam(2, 3), nextTeam(1, 4)], [1, 0, 0, 2], 'turns go round');
eq([defaultTarget(0, 2), defaultTarget(1, 2), defaultTarget(3, 4)], [1, 0, 0], 'a shot is aimed at the next team by default');

const fresh = cleanGame(null);
eq(fresh, { map: 'north-america', step: null, teams: ['Team 1', 'Team 2'], nameAtHit: false, shots: [], turn: 0, seed: 1 }, 'cleanGame: a first visit');
const messy = cleanGame({
  map: 'mars', step: 7, teams: ['Red', '', 'Blue', 'Gold', 'Extra'], nameAtHit: 'yes', turn: 9, seed: -3,
  shots: [{ lat: 30, lon: -90, by: 1, at: 1, result: 'hit', place: 'United States of America' }, { lat: 95, lon: 0, by: 0 },
    'junk', { lat: 10, lon: -100, by: 9, at: 2, result: 'maybe', place: 'X' }, { lat: '10', lon: 5 }],
});
eq(messy.map, 'north-america', 'cleanGame: an unknown map');
eq(messy.step, null, 'cleanGame: a step not in the list');
eq(messy.teams, ['Red', 'Team 2', 'Blue', 'Gold'], 'cleanGame: four teams at most, a blank name filled');
eq([messy.nameAtHit, messy.turn, messy.seed], [false, 0, 1], 'cleanGame: flags and numbers');
eq(messy.shots, [{ lat: 30, lon: -90, by: 1, at: 2, result: 'hit', place: 'United States of America' }, { lat: 10, lon: -100, by: 0, at: 2, result: null }],
  'cleanGame: bad shots dropped, a team firing at itself re-aimed, a place kept only on a hit');
eq(cleanGame({ teams: ['Solo'] }).teams, ['Solo', 'Team 2'], 'cleanGame: at least two teams');
eq(cleanGame({ teams: ['A'.repeat(50), 'B'] }).teams[0].length, 30, 'cleanGame: a long name is cut to 30');
eq(cleanGame(cleanGame({ map: 'asia', step: 15, teams: ['A', 'B', 'C'], shots: [{ lat: 30, lon: 90, by: 2, at: 0, result: 'miss' }], turn: 2, seed: 55, nameAtHit: true })),
  { map: 'asia', step: 15, teams: ['A', 'B', 'C'], nameAtHit: true, shots: [{ lat: 30, lon: 90, by: 2, at: 0, result: 'miss' }], turn: 2, seed: 55 }, 'cleanGame keeps a good record as it is');

/* ── the map game is untouched (WM23): the battery's answers match main's, to the last character ── */
{
  const golden = JSON.parse(readFileSync(new URL('./map-golden.json', import.meta.url), 'utf8'));
  const now = JSON.parse(JSON.stringify(battery(LIVE)));
  for (const k of Object.keys(golden)) {
    const a = JSON.stringify(now[k]), b = JSON.stringify(golden[k]);
    ok(a === b, 'the map game: "' + k + '" is identical to main\'s (' + (a === b ? 'same' : 'DIFFERENT') + ')');
  }
  eq(Object.keys(now), Object.keys(golden), 'the map battery has the same sections');
  ok(!('board' in cleanGame({ map: 'asia' })) && !('size' in cleanGame({ map: 'asia' })), 'a map game record has no board or size field');
  eq(Object.keys(cleanGame({ map: 'asia' })), ['map', 'step', 'teams', 'nameAtHit', 'shots', 'turn', 'seed'], 'a map record keeps its field order');
  eq(cleanGame({ map: 'asia', board: 'map', size: 10 }).map, 'asia', 'an unknown board kind reads as a map game');
}

/* ── the coordinate plane (WM23) ── */
eq(PLANE_SIZES, [5, 10], 'two plane sizes');
const T = (t, n) => parseXY(t, n);
for (const t of ['(-3, 4)', '(−3, 4)', '-3,4', '−3 4', '( -3 , 4 )', '(−3,4)', '(–3, 4)', '(—3; 4)', '(‐3 4)', '－3, 4', '  -3 ,   4  ', '-3;4', '(-03, 04)', ' (-3, 4)']) {
  eq(T(t, 5), { x: -3, y: 4 }, 'parseXY(' + JSON.stringify(t) + ')');
}
eq(T('(3, -4)', 5), { x: 3, y: -4 }, 'x first: (3, -4)');
ok(JSON.stringify(T('(3, -4)')) !== JSON.stringify(T('(-4, 3)')), '(3, -4) and (-4, 3) are different shots');
eq(T('(-4, 3)', 5), { x: -4, y: 3 }, 'a swapped pair is read as itself, never as the other');
eq(T('0,0', 5), { x: 0, y: 0 }, 'the origin');
eq(T('(0, -5)', 5), { x: 0, y: -5 }, 'a point on the y-axis, at the edge');
eq(T('(5, 0)', 5), { x: 5, y: 0 }, 'a point on the x-axis, at the edge');
eq(T('(+2, +3)', 5), { x: 2, y: 3 }, 'a plus sign');
ok(!Object.is(T('-0, -0', 5).x, -0) && !Object.is(T('-0, -0', 5).y, -0), 'no -0');
eq(T('(10, -10)', 10), { x: 10, y: -10 }, 'the corners of the 10 board');
isErr(T('(2.5, 1)', 5), /^Whole numbers only.*2\.5/, 'a decimal is refused, named');
isErr(T('(1, -0.5)', 5), /Whole numbers only.*−0\.5/, 'a negative decimal is refused');
isErr(T('3.0, 4', 5), /^Whole numbers only, without a decimal point: type 3, not 3\.0\.$/, '3.0 is refused with a true reason: it is not between two points');
isErr(T('3, -4.', 5), /type −4, not −4\.\.$/, 'and so is a number with a bare point');
isErr(T('(.5, 1)', 5), /Whole numbers only/, 'a leading decimal point is refused');
isErr(T('(1, 2.)', 5), /Whole numbers only/, 'a trailing decimal point is refused');
isErr(T('x=3, y=4', 5), /numbers only/, 'letters are refused');
isErr(T('three, four', 5), /numbers only/, 'words are refused');
isErr(T('(3)', 5), /One number is not a point/, 'one number is refused');
isErr(T('3', 5), /One number is not a point/, 'one bare number is refused');
isErr(T('(1, 2, 3)', 5), /just two numbers/, 'three numbers are refused');
isErr(T('', 5), /Type an ordered pair/, 'nothing typed');
isErr(T('(3, 4', 5), /parentheses/, 'an unclosed parenthesis');
isErr(T('3, 4)', 5), /parentheses/, 'an unopened parenthesis');
isErr(T('((3, 4))', 5), /parentheses/, 'doubled parentheses');
isErr(T('3 - 4', 5), /minus sign right against/, 'a spaced minus is refused, not read as a subtraction');
isErr(T('(3,, 4)', 5), /Type two numbers/, 'a doubled comma');
isErr(T('(3-4)', 5), /could not read/, 'a number with a dash inside');
isErr(T('(7, 2)', 5), /^x = 7 is off this board: x and y each run from −5 to 5\.$/, 'off the board by x, the range named');
isErr(T('(2, -6)', 5), /^y = −6 is off this board: x and y each run from −5 to 5\.$/, 'off the board by y');
isErr(T('(9, -12)', 10), /^y = \u221212 is off this board: x and y each run from \u221210 to 10\.$/, 'the 10 board names its own range');
isErr(T('(-11, 12)', 10), /^x = −11 and y = 12 are off this board: x and y each run from −10 to 10\.$/, 'both off');
eq(T('(7, 2)'), { x: 7, y: 2 }, 'with no board size, any whole pair reads');
eq(formatXY({ x: -3, y: 4 }), '(−3, 4)', 'formatXY writes a true minus');
eq(formatXY({ x: 0, y: -0 }), '(0, 0)', 'formatXY: no -0');
eq(numLabel(-10), '−10', 'numLabel');
eq(planeRange(5), '−5 to 5', 'planeRange');
for (const p of [{ x: -3, y: 4 }, { x: 3, y: -4 }, { x: 0, y: 0 }, { x: 5, y: 5 }, { x: -10, y: -7 }]) eq(T(formatXY(p), 10), p, 'formatXY round-trips ' + formatXY(p));
eq(['I', 'II', 'III', 'IV'], [quadrantOf({ x: 1, y: 1 }), quadrantOf({ x: -1, y: 1 }), quadrantOf({ x: -1, y: -1 }), quadrantOf({ x: 1, y: -1 })], 'the four quadrants');
eq([quadrantOf({ x: 0, y: 3 }), quadrantOf({ x: -2, y: 0 }), quadrantOf({ x: 0, y: 0 })], ['', '', ''], 'a point on an axis is in no quadrant');
eq([whereIs({ x: -3, y: 4 }), whereIs({ x: 0, y: 3 }), whereIs({ x: -2, y: 0 }), whereIs({ x: 0, y: 0 })],
  ['in Quadrant II', 'on the y-axis, in no quadrant', 'on the x-axis, in no quadrant', 'at the origin, in no quadrant'], 'whereIs says it');
const g5 = planeGrid(5);
eq([g5.xs.length, g5.ys.length, g5.xs[0], g5.xs[10], g5.ys[0], g5.ys[10]], [11, 11, -5, 5, 5, -5], 'a -5..5 grid: 11 by 11, y from the top down');
eq(planeGrid(10).xs.length * planeGrid(10).ys.length, 441, 'a -10..10 grid is 21 by 21 points');
eq(placePlaneShot({ x: -3, y: 4 }, 5), { ok: true, point: { x: -3, y: 4 }, note: '' }, 'a shot on the grid is placed as called');
eq(placePlaneShot({ x: 4, y: -3 }, 5).point, { x: 4, y: -3 }, 'a swapped pair is its own point');
ok(placePlaneShot({ x: 6, y: 0 }, 5).ok === false && /off this board.*−5 to 5/.test(placePlaneShot({ x: 6, y: 0 }, 5).note), 'off the board: refused, range named');
ok(!planeOnGrid({ x: 1.5, y: 0 }, 5) && planeOnGrid({ x: 0, y: 0 }, 5) && planeOnGrid({ x: -5, y: 5 }, 5) && !planeOnGrid({ x: 0, y: 6 }, 5), 'planeOnGrid');
/* ships */
eq(planeShipPoints({ x: -5, y: 2 }, { x: -1, y: 2 }).length, 5, 'a ship of 5 along a row');
eq(planeShipPoints({ x: 0, y: 3 }, { x: 0, y: 0 }), [{ x: 0, y: 3 }, { x: 0, y: 2 }, { x: 0, y: 1 }, { x: 0, y: 0 }], 'a column, either direction');
isErr(planeShipPoints({ x: 0, y: 0 }, { x: 2, y: 3 }), /not on a slant/, 'a slant is refused');
const fleet5 = '(-5, 5) to (-1, 5)\n(-5, 3) to (-2, 3)\n(0, 0) to (0, -2)\n(2, 4) to (4, 4)\n(5, -5) to (5, -4)';
const plf = parsePlaneFleet(fleet5, 5);
ok(plf.ships && plf.ships.length === 5, 'a -5..5 fleet reads');
eq(planeFleetOk(plf.ships, 5), { ok: true, problems: [] }, 'ships of 5, 4, 3, 3 and 2 fit on a -5..5 plane');
eq(planeFleetOk(parsePlaneFleet('(-10, 10) to (-6, 10)\n(-10, 8) to (-7, 8)\n(0, 0) to (0, -2)\n(2, 4) to (4, 4)\n(10, -10) to (10, -9)', 10).ships, 10).ok, true, 'and on a -10..10 plane');
ok(planeFleetOk(plf.ships, 5).ok && /off this board/.test(planeFleetOk(parsePlaneFleet('(-10, 10) to (-6, 10)', 10).ships, 5).problems.join(' ')), 'a ship off a smaller board is named');
const bad = planeFleetOk(parsePlaneFleet('(-5, 5) to (-1, 5)\n(-5, 3) to (-2, 3)\n(-1, 5) to (-1, 3)\n(2, 4) to (4, 4)\n(5, -5) to (5, -4)', 5).ships, 5);
ok(!bad.ok && /overlaps Ship 1 at \(−1, 5\)/.test(bad.problems.join(' ')), 'two ships sharing a point are named');
ok(/should be ships of 5, 4, 3, 3 and 2 points/.test(planeFleetOk([[{ x: 0, y: 0 }]], 5).problems[0]), 'the rule says points, not degrees or crossings');
ok(!/degree|°|crossing|map/i.test(JSON.stringify([bad, planeFleetOk([], 5), planeFleetOk([[{ x: 0, y: 0 }, { x: 2, y: 2 }]], 5)])), 'no degrees, crossings or map words in the plane rules');
ok(!planeFleetOk([[{ x: 0, y: 0 }, { x: 2, y: 0 }]], 5).ok, 'a gap in a ship is a problem');
isErr(parsePlaneFleet('(1, 2) to (3, 4)', 5).error, /Line 1: A ship runs along one row or one column/, 'a slant in a typed fleet');
isErr(parsePlaneFleet('(1, 2) to (3, 4) to (5, 6)', 5).error, /give the two ends/, 'three ends');
isErr(parsePlaneFleet('(1, 2) to (9, 2)', 5).error, /Line 1: x = 9 is off this board/, 'an end off the board, by line');
/* the call sheet */
const quadOf = p => quadrantOf(p) || (p.y === 0 ? 'x' : 'y');
for (const n of PLANE_SIZES) {
  let sheetsOk = true, why = '';
  for (let seed = 1; seed <= 600 && sheetsOk; seed++) {
    const sh = planeCallSheet(n, seed);
    const keys = new Set(sh.map(p => p.x + ',' + p.y));
    const count = q => sh.filter(p => quadOf(p) === q).length;
    const kinds = sh.map(quadOf);
    if (sh.length !== 20 || keys.size !== 20) { sheetsOk = false; why = 'seed ' + seed + ': ' + keys.size + ' different of ' + sh.length; }
    else if (!sh.every(p => planeOnGrid(p, n))) { sheetsOk = false; why = 'seed ' + seed + ': a point off the board'; }
    else if (['I', 'II', 'III', 'IV'].some(q => count(q) < 3)) { sheetsOk = false; why = 'seed ' + seed + ': a quadrant has under 3'; }
    else if (!count('x') && !sh.some(p => p.x === 0 && p.y === 0) || !count('y') && !sh.some(p => p.x === 0 && p.y === 0)) { sheetsOk = false; why = 'seed ' + seed + ': an axis has none'; }
    else if (kinds.some((k, i) => i >= 2 && k === kinds[i - 1] && k === kinds[i - 2])) { sheetsOk = false; why = 'seed ' + seed + ': a quadrant three times running'; }
    else if (sh.filter(p => Math.abs(p.x) === Math.abs(p.y)).length > 9) { sheetsOk = false; why = 'seed ' + seed + ': most points on the diagonals'; }
    else if (sh.every(p => p.x > 0 === p.y > 0) || sh.every(p => p.x !== 0 && p.y !== 0 && (p.x % 2 === 0) === (p.y % 2 === 0))) { sheetsOk = false; why = 'seed ' + seed + ': x tied to y'; }
    else if (kinds.length > 8 && kinds.every((k, i) => i < 4 || k === kinds[i - 4])) { sheetsOk = false; why = 'seed ' + seed + ': a repeating cycle of kinds'; }
    else if (kinds.every((k, i) => i < 2 || k === kinds[i - 2])) { sheetsOk = false; why = 'seed ' + seed + ': alternating kinds'; }
  }
  ok(sheetsOk, 'the ' + planeRange(n) + ' call sheet, 600 seeds, each sheet on its own: 20 different points, 3+ per quadrant, an axis each, no run of three in a quadrant, no pattern' + (why ? ' (' + why + ')' : ''));
}
eq(planeCallSheet(5, 77), planeCallSheet(5, 77), 'the same number brings the same sheet back');
ok(JSON.stringify(planeCallSheet(5, 77)) !== JSON.stringify(planeCallSheet(5, 78)), 'a different number, a different sheet');
eq(planeCallSheet(5, 3, 5).length, 5, 'a short sheet');
/* the stored record */
const pg = cleanGame({ board: 'plane', size: 10, teams: ['A', 'B', 'C'], turn: 2, seed: 9,
  shots: [{ x: -3, y: 4, by: 0, at: 1, result: 'hit' }, { x: 11, y: 0, by: 0 }, { x: 1.5, y: 2 }, { lat: 30, lon: -90 }, { x: '3', y: 1 }, { x: -0, y: 10, by: 1, at: 1, result: 'maybe' }, 'junk'] });
eq(pg, { board: 'plane', size: 10, map: 'north-america', step: null, teams: ['A', 'B', 'C'], nameAtHit: false,
  shots: [{ x: -3, y: 4, by: 0, at: 1, result: 'hit' }, { x: 0, y: 10, by: 1, at: 2, result: null }], turn: 2, seed: 9 }, 'cleanGame: a plane game keeps its good shots and drops the rest');
ok(!Object.is(pg.shots[1].x, -0), 'cleanGame: no -0 in a stored shot');
eq(cleanGame(pg), pg, 'cleanGame: a plane record round-trips');
eq(cleanGame(JSON.parse(JSON.stringify(pg))), pg, 'cleanGame: and through JSON');
eq(cleanGame({ board: 'plane' }).size, 5, 'cleanGame: a plane game with no size is -5..5');
eq(cleanGame({ board: 'plane', size: 7 }).size, 5, 'cleanGame: a size not offered is -5..5');
eq(cleanGame({ board: 'plane', size: '10' }).size, 5, 'cleanGame: a size typed as text is -5..5');
eq(cleanGame({ board: 'plane', size: 5, shots: [{ x: 6, y: 0 }] }).shots, [], 'cleanGame: a shot off a -5..5 plane is dropped');
eq(cleanGame({ board: 'plane', size: 10, shots: [{ x: 6, y: 0, by: 0, at: 1, result: 'miss' }] }).shots.length, 1, 'cleanGame: and kept on a -10..10 one');
eq(cleanGame({ board: 'plane', map: 'asia', step: 15, shots: [{ lat: 30, lon: 90, by: 0, at: 1 }] }).shots, [], 'cleanGame: map shots are no shots on a plane');
eq(cleanGame({ map: 'asia', step: 15, shots: [{ x: 1, y: 2, by: 0, at: 1 }] }).shots, [], 'cleanGame: plane shots are no shots on a map');
eq(cleanGame({ board: 'plane', map: 'asia', step: 15 }).map, 'asia', 'cleanGame: the map choice is kept for switching back');
eq(cleanGame({ board: 'plane', nameAtHit: true }).nameAtHit, false, 'cleanGame: no country name on a plane');
eq(cleanGame({ board: 'plane', shots: [{ x: 1, y: 1, by: 0, at: 1, result: 'hit', place: 'Peru' }] }).shots[0].place, undefined, 'cleanGame: no place on a plane shot');
eq(cleanGame({ board: 'plane', shots: Array.from({ length: 450 }, () => ({ x: 1, y: 1, by: 0, at: 1 })) }).shots.length, 400, 'cleanGame: at most 400 shots');
eq(tally([{ by: 0, result: 'hit' }, { by: 1, result: 'miss' }, { by: 0, result: null }], 2), [{ shots: 2, hits: 1, misses: 0 }, { shots: 1, hits: 0, misses: 1 }], 'the tally counts plane shots the same way');

/* the plane board's geometry */
for (const n of PLANE_SIZES) {
  const b = planeBoard(n);
  eq([b.xs.length, b.ys.length], [2 * n + 1, 2 * n + 1], 'the ' + planeRange(n) + ' board has ' + (2 * n + 1) + ' lines each way');
  ok(pointForXY(b, { x: 1, y: 0 }).x > pointForXY(b, { x: 0, y: 0 }).x, 'positive x is to the right');
  ok(pointForXY(b, { x: 0, y: 1 }).y < pointForXY(b, { x: 0, y: 0 }).y, 'positive y is UP (a smaller y in the drawing)');
  eq(pointForXY(b, { x: 0, y: 0 }), { x: b.frame.x + b.side / 2, y: b.frame.y + b.side / 2 }, 'the origin is at the middle of the frame');
  eq(b.xs.map(l => l.v), Array.from({ length: 2 * n + 1 }, (_, i) => i - n), 'x lines run -n to n, left to right');
  eq(b.ys.map(l => l.v), Array.from({ length: 2 * n + 1 }, (_, i) => i - n), 'y lines listed -n to n');
  ok(b.ys[0].py > b.ys[2 * n].py, 'and y = -n is the lowest line');
  ok(xAt(b, -n) - b.frame.x === MARGIN && b.frame.x + b.side - xAt(b, n) === MARGIN, 'a margin of ' + MARGIN + ' units past the outermost points on each side');
  ok(yAt(b, n) - b.frame.y === MARGIN && b.frame.y + b.side - yAt(b, -n) === MARGIN, 'and above and below');
  eq(b.xs[1].px - b.xs[0].px, cellFor(n), 'one cell is ' + cellFor(n) + ' units');
  ok(b.width > b.side && b.height > b.side && Math.abs(b.side - 2 * n * cellFor(n) - 2 * MARGIN) < 1e-9, 'the board is wider and taller than its frame, which is a square');
  const big = planeBoard(n, 24);
  ok(big.pad.left > b.pad.left && big.pad.bottom > b.pad.bottom, 'bigger labels get bigger padding');
}

console.log(`cb-logic: ${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
