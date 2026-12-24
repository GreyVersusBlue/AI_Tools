// _map-battery.mjs: the map game's pure behaviour, run against any copy of cb-logic.js (AI-478, WM23).
// `map-golden.json` is this battery run against cb-logic.js as it stood BEFORE the coordinate plane was
// added (main at v1046, e4841261); cb-logic.test.mjs runs it against the live module and demands the
// same answers, to the last character, so the plane never changes the map game.

export const BOUNDS = {
  world: { north: 84, south: -90, west: -180, east: 180 }, africa: { north: 38, south: -36, west: -20, east: 53 },
  europe: { north: 72, south: 34, west: -25, east: 45 }, asia: { north: 78, south: -12, west: 25, east: 180 },
  'north-america': { north: 72, south: 5, west: -170, east: -50 }, 'south-america': { north: 14, south: -56, west: -82, east: -33 },
  oceania: { north: 0, south: -48, west: 110, east: 180 },
};
const TEXTS = ['30N 90W', '30° N, 90° W', '30 north 90 west', '90W 30N', 'N 30 W 90', '30, -90', '+30 -90', '30 −90', '30N; 90W', '-30, -90',
  '30S 90E', '45.5N 120.25E', '.5N 0.5W', '0, 0', '0S 0W', '90N 180W', '-90 180', '30N 90', '30 90', '30N 40N', '30E 40W', '95N 0E', '30N 181E',
  "30'N 90W", 'banana', '', '   ', '30', '30N 90W 10N', 'N W', '30 N 90 W 5', '-30N 90W', '12,5, 40', '0N 180', '180', '30° 90°', 'n30w90', '30n90w'];
const FLEETS = ['30N 90W to 30N 50W', '30N 90W to 30N 50W\n40N 90W to 40N 60W\n50N 90W to 50N 70W\n60N 90W to 60N 70W\n70N 90W to 70N 80W',
  '30N 90W to 40N 80W', '30N 90W', '30N 90W to 30N 85W', 'a to b to c', '30N 90W to 30N 50W\n30N 70W to 30N 60W', ''];
const SEEDS = [1, 2, 7, 42, 99, 12345, 999999];
const RAWS = [null, undefined, 5, 'x', [], {}, { map: 'asia', step: 15, teams: ['A', 'B', 'C'], shots: [{ lat: 30, lon: 90, by: 2, at: 0, result: 'miss' }], turn: 2, seed: 55, nameAtHit: true },
  { map: 'mars', step: 7, teams: ['Red', '', 'Blue', 'Gold', 'Extra'], nameAtHit: 'yes', turn: 9, seed: -3,
    shots: [{ lat: 30, lon: -90, by: 1, at: 1, result: 'hit', place: 'United States of America' }, { lat: 95, lon: 0, by: 0 }, 'junk',
      { lat: 10, lon: -100, by: 9, at: 2, result: 'maybe', place: 'X' }, { lat: '10', lon: 5 }] },
  { teams: ['Solo'] }, { teams: ['A'.repeat(50), 'B'] }, { map: 'europe', board: 'sphere', size: 9 }, { map: 'world', step: 30, shots: [{ lat: -45, lon: 150, by: 0, at: 1, result: 'hit', place: 'Y'.repeat(80) }] },
  { shots: Array.from({ length: 450 }, (_, i) => ({ lat: (i % 7) * 10, lon: -(i % 11) * 10, by: i % 2, at: (i + 1) % 2, result: i % 3 ? 'miss' : null })) }];

export function battery(L) {
  const out = {};
  out.parse = TEXTS.map(t => [t, L.parseCoord(t)]);
  out.labels = [-180, -90, -45.5, -30, 0, 0.5, 30, 90, 180].map(v => [v, L.latLabel(v), L.lonLabel(v), L.formatCoord({ lat: v, lon: v })]);
  out.consts = { maps: L.MAPS, steps: L.STEPS, max: L.MAX_LINES, fleet: L.FLEET, teams: [L.MIN_TEAMS, L.MAX_TEAMS], def: L.DEFAULT_MAP };
  out.grid = {};
  for (const [k, b] of Object.entries(BOUNDS)) {
    out.grid[k] = { steps: L.stepsFor(b), lines: L.STEPS.map(s => L.gridLines(b, s)) };
  }
  const g = L.gridLines(BOUNDS['north-america'], 10), w = L.gridLines(BOUNDS.world, 30);
  const coords = [{ lat: 30, lon: -90 }, { lat: 52, lon: -68 }, { lat: -30, lon: -90 }, { lat: 5, lon: -170 }, { lat: 72, lon: -50 }, { lat: 31.4, lon: -88.6 }, { lat: 0, lon: 180 }, { lat: 0, lon: -180 }, { lat: 90, lon: 0 }];
  out.snap = coords.map(c => [c, L.snap(c, 10), L.snap(c, 30, w), L.onGrid(c, g), L.onGrid(c, w), L.placeShot(c, g, 10), L.placeShot(c, w, 30)]);
  const ends = [[{ lat: 30, lon: -90 }, { lat: 30, lon: -50 }], [{ lat: 30, lon: -90 }, { lat: 60, lon: -90 }], [{ lat: 30, lon: -90 }, { lat: 40, lon: -80 }], [{ lat: 30, lon: -90 }, { lat: 30, lon: -85 }], [{ lat: 60, lon: -90 }, { lat: 30, lon: -90 }]];
  out.ships = ends.map(([a, b]) => L.shipPoints(a, b, 10));
  out.fleets = FLEETS.map(t => { const f = L.parseFleet(t, 10); return [t, f, f.ships ? [L.fleetOk(f.ships, g, 10), L.fleetOk(f.ships)] : null]; });
  out.sheets = {};
  for (const [k, b] of Object.entries(BOUNDS)) for (const st of L.stepsFor(b)) {
    const gr = L.gridLines(b, st);
    out.sheets[k + st] = SEEDS.map(s => L.callSheet(gr, s)).concat([L.callSheet(gr, 5, 3)]);
  }
  const r = L.rng(123); out.rng = [r(), r(), r(), L.rng(0)(), L.rng('x')()];
  const shots = [{ by: 0, result: 'hit' }, { by: 1, result: 'miss' }, { by: 0 }, { by: 0, result: 'miss' }, { by: 7, result: 'hit' }];
  out.tally = [L.tally(shots, 2), L.tally(shots, 4), L.tally(null, 3), L.tally([], 2)];
  out.turns = [L.nextTeam(0, 3), L.nextTeam(2, 3), L.defaultTarget(1, 2), L.defaultTeams(3)];
  out.clean = RAWS.map(raw => [L.cleanGame(raw), JSON.stringify(L.cleanGame(raw))]);
  out.cleanTwice = RAWS.map(raw => JSON.stringify(L.cleanGame(L.cleanGame(raw))));
  return out;
}
