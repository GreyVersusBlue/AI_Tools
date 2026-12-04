// mp-model.test.mjs — MoonModel (Tools/moon-phases/mp-model.js), 102 Moon Phases & Eclipses (S02, AI-125).
// The spec's "Done when" for the model: k(0)=0, k(90)=0.5, k(180)=1, k(270)=0.5; the phase names at
// 0, 44, 46, 90, 135, 180, 225, 270, 315; day of cycle at 90 = 7.38; moonrise at 90 = 12:00, 180 =
// 18:00, 270 = 24:00; the eclipse flags for (e 0, nu 10) solar, (e 0, nu 90) none, (e 180, nu 170)
// lunar, (e 180, nu 15) none; node distance is (e - nu) to the nearest multiple of 180; 173.31 days
// moves nu by 180 +/- 0.1. Then the sky view's path, the snap, the clock words and the lit side.
// Then each rule is run against a deliberately broken copy of the file, which must fail it.
//   node Tools/moon-phases/test/mp-model.test.mjs   (npm run test:moon-phases)
// Pure Node, no browser, no port. Exits 1 on any failure.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const site = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const SRC = fs.readFileSync(path.join(site, 'Tools/moon-phases/mp-model.js'), 'utf8');

function load(mutate) {
  let src = SRC;
  if (mutate) { const o = mutate(src); if (o === src) throw new Error('mutant changed nothing'); src = o; }
  const ctx = {}; ctx.window = ctx; vm.createContext(ctx);
  vm.runInContext(src, ctx);
  return ctx.MoonModel;
}

const near = (a, b, tol) => Math.abs(a - b) <= tol;

function check(M) {
  const bad = [];
  const ok = (c, m) => { if (!c) bad.push(m); };
  const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), `${m} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);

  // the lit fraction
  eq([0, 90, 180, 270].map(M.litFraction), [0, 0.5, 1, 0.5], 'k at 0, 90, 180, 270');
  ok(near(M.litFraction(45), 0.1464, 1e-4), 'k(45) is (1 - cos 45) / 2');
  ok(near(M.litFraction(360 + 90), 0.5, 1e-9) && near(M.litFraction(-90), 0.5, 1e-9), 'angles wrap');

  // the names, 45-degree bins centred on the eight
  eq([0, 44, 46, 90, 135, 180, 225, 270, 315].map(M.phaseName),
    ['New moon', 'Waxing crescent', 'Waxing crescent', 'First quarter', 'Waxing gibbous', 'Full moon', 'Waning gibbous', 'Third quarter', 'Waning crescent'],
    'names at 0, 44, 46, 90, 135, 180, 225, 270, 315');
  eq([22.4, 22.5, 337.4, 337.5, 359].map(M.phaseName), ['New moon', 'Waxing crescent', 'Waning crescent', 'New moon', 'New moon'], 'new moon is 337.5 to 22.5');
  eq([67.4, 67.5, 112.4, 112.5].map(M.phaseName), ['Waxing crescent', 'First quarter', 'First quarter', 'Waxing gibbous'], 'first quarter is 67.5 to 112.5');

  // day of the cycle
  eq(M.dayOfCycle(90).toFixed(2), '7.38', 'day of cycle at 90 is 7.38');
  eq(M.dayOfCycle(0), 0, 'day 0 at new moon');
  ok(near(M.dayOfCycle(180), 14.765, 1e-3), 'full moon is half the month: 14.77');

  // rise and set
  eq([0, 90, 180, 270].map(M.moonrise), [6, 12, 18, 24], 'moonrise at 0, 90, 180, 270: 6, 12, 18, 24');
  eq([0, 90, 180, 270].map(M.moonset), [18, 24, 30, 36], 'moonset 12 hours after rise');
  eq([6, 12, 18, 24, 30, 36, 6 + 1 / 15].map(M.clockOf), ['6:00 a.m.', '12:00 noon', '6:00 p.m.', '12:00 midnight', '6:00 a.m.', '12:00 noon', '6:04 a.m.'], 'clock words');
  eq(M.clockOf(13.5), '1:30 p.m.', '13.5 hours is 1:30 p.m.');

  // the node, the height, the eclipses
  eq([M.nodeDistance(0, 10), M.nodeDistance(180, 170), M.nodeDistance(180, 15), M.nodeDistance(0, 90), M.nodeDistance(200, 10), M.nodeDistance(0, 175)],
    [10, 10, 15, 90, 10, 5], 'node distance is (e - nu) to the nearest multiple of 180');
  eq(M.eclipse(0, 10, true).kind, 'solar', '(e 0, nu 10): a solar eclipse');
  eq(M.eclipse(0, 90, true).kind, 'none', '(e 0, nu 90): no eclipse');
  eq(M.eclipse(180, 170, true).kind, 'lunar', '(e 180, nu 170): a lunar eclipse');
  eq(M.eclipse(180, 15, true).kind, 'none', '(e 180, nu 15): no eclipse, 15 degrees from a node is over the 12-degree limit');
  eq(M.eclipse(0, 5, true).kind, 'solar', 'the solar eclipse preset (e 0, nu 5)');
  eq(M.eclipse(0, 17, true).kind, 'solar', 'a solar eclipse at the 17-degree limit');
  eq(M.eclipse(0, 18, true).kind, 'none', 'none past it');
  eq(M.eclipse(180, 12, true).kind, 'lunar', 'a lunar eclipse at the 12-degree limit');
  eq(M.eclipse(90, 90, true).kind, 'none', 'no eclipse away from new and full, even on the node');
  eq(M.eclipse(0, 90, false).kind, 'solar', 'with a flat orbit every new moon eclipses the Sun');
  eq(M.eclipse(180, 90, false).kind, 'lunar', 'and every full moon is eclipsed');
  eq(M.eclipse(1.5, 0, true).kind, 'solar', 'within 1.5 degrees of new counts');
  eq(M.eclipse(2, 0, true).kind, 'none', 'two degrees away does not');
  eq(M.eclipse(358.5, 0, true).at, 'new', 'the window wraps round 0');
  ok(near(M.height(0, 90, true), -5.145, 1e-9), 'the Moon is 5.1 degrees below the plane at (e 0, nu 90)');
  ok(near(M.height(180, 90, true), 5.145, 1e-9), 'and 5.1 above at full');
  eq(M.height(0, 90, false), 0, 'a flat orbit has no height');
  eq(M.height(90, 90, true), 0, 'on the node the height is 0');

  // time passing
  const a = M.advance({ e: 0, nu: 90, tilted: true }, 173.31);
  ok(near(a.nu, 90 - 180 + 180, 0.1) || near(a.nu, 90, 0.1), `173.31 days moves nu by 180 (nu ${a.nu})`);
  const nuMove = M.NU_PER_DAY * 173.31;
  ok(near(Math.abs(nuMove), 180, 0.1), `the node turns 180 +/- 0.1 degrees in 173.31 days (${nuMove})`);
  ok(near(M.advance({ e: 10, nu: 0, tilted: true }, M.SYNODIC_DAYS).e, 10, 1e-6), 'one synodic month brings the Moon back to the same phase');
  ok(M.NU_PER_DAY < 0, 'the node line turns backwards with the Sun held still');
  ok(near(M.advance({ e: 0, nu: 0, tilted: true }, 1).nu, 180 - 360 / 346.62, 1e-6), 'nu stays in 0 to 180');

  // snap and next
  eq([2, 3, 4, 44, 47, 88.6, 359, 357.2].map(M.snap), [0, 0, 4, 45, 45, 90, 0, 0], 'a drag snaps within 3 degrees of a multiple of 45');
  eq([0, 90, 179, 180, 270].map(M.nextSyzygy), [180, 180, 180, 0, 0], 'the next new or full moon');

  // the sky view
  eq(M.litPath(90, 100).rx, 0, 'first quarter: a straight terminator, rx 0');
  eq(M.litPath(90, 100).d, 'M0,-100 A100 100 0 0 1 0,100 A0 100 0 0 0 0,-100', 'the first-quarter path');
  eq(M.litPath(180, 100).d, 'M0,-100 A100 100 0 0 1 0,100 A100 100 0 0 1 0,-100', 'full: the right half and the left half');
  eq(M.litPath(45, 100).d.endsWith('0 0 0 0,-100'), true, 'a crescent comes back on the lit side (sweep 0)');
  eq(M.litPath(135, 100).d.endsWith('0 0 1 0,-100'), true, 'a gibbous comes back on the dark side (sweep 1)');
  eq([45, 90, 135, 225, 270, 315].map(e => M.litOnRight(e, false)), [true, true, true, false, false, false], 'Northern Hemisphere: waxing lit on the right, waning on the left');
  eq([45, 270].map(e => M.litOnRight(e, true)), [false, true], 'Southern Hemisphere: the other way round');

  return bad;
}

let failed = 0;
const bad = check(load());
if (bad.length) { failed++; console.log('FAIL the real file:'); bad.forEach(b => console.log('  ' + b)); }

/* each mutant breaks one rule; the checks must catch it */
const MUTANTS = [
  ['k uses + cos', s => s.replace('(1 - Math.cos(wrap360(e) * RAD)) / 2', '(1 + Math.cos(wrap360(e) * RAD)) / 2')],
  ['bins not centred', s => s.replace('(wrap360(e) + 22.5) / 45', 'wrap360(e) / 45')],
  ['names out of order', s => s.replace("'Waxing gibbous',\n    'Full moon'", "'Full moon',\n    'Waxing gibbous'")],
  ['wrong month', s => s.replace('var SYNODIC_DAYS = 29.530589;', 'var SYNODIC_DAYS = 27.321661;')],
  ['moonrise 6 h late', s => s.replace('return tidy(6 + wrap360(e) / 15);', 'return tidy(12 + wrap360(e) / 15);')],
  ['set 11 h after rise', s => s.replace('moonrise(e) + 12', 'moonrise(e) + 11')],
  ['node distance mod 360', s => s.replace('var x = wrap(Number(e) - Number(nu), 180);', 'var x = wrap(Number(e) - Number(nu), 360);')],
  ['solar limit 12', s => s.replace('var SOLAR_NODE_LIMIT = 17;', 'var SOLAR_NODE_LIMIT = 12;')],
  ['lunar limit 17', s => s.replace('var LUNAR_NODE_LIMIT = 12;', 'var LUNAR_NODE_LIMIT = 17;')],
  ['tilt ignored', s => s.replace("if (!tilted || d <= SOLAR_NODE_LIMIT) out.kind = 'solar';", "out.kind = 'solar';")],
  ['flat orbit ignored', s => s.replace("if (!tilted || d <= LUNAR_NODE_LIMIT) out.kind = 'lunar';", "if (d <= LUNAR_NODE_LIMIT) out.kind = 'lunar';")],
  ['window too wide', s => s.replace('var SYZYGY_WINDOW = 1.5;', 'var SYZYGY_WINDOW = 5;')],
  ['height uses cos', s => s.replace('TILT * Math.sin((Number(e) - Number(nu)) * RAD)', 'TILT * Math.cos((Number(e) - Number(nu)) * RAD)')],
  ['node turns forwards', s => s.replace('var NU_PER_DAY = -360 / ECLIPSE_YEAR_DAYS;', 'var NU_PER_DAY = 360 / ECLIPSE_YEAR_DAYS;')],
  ['eclipse year a year', s => s.replace('var ECLIPSE_YEAR_DAYS = 346.62;', 'var ECLIPSE_YEAR_DAYS = 365.25;')],
  ['snap 5', s => s.replace('var SNAP = 3;', 'var SNAP = 5;')],
  ['sweep flipped', s => s.replace('var s = c > 0 ? 0 : 1;', 'var s = c > 0 ? 1 : 0;')],
  ['lit side ignores the hemisphere', s => s.replace('return waxing(x) !== !!southern;', 'return waxing(x);')],
  ['noon as 12:00 p.m.', s => s.replace("if (mins === 12 * 60) return '12:00 noon';", '')],
];
let caught = 0;
for (const [name, mutate] of MUTANTS) {
  let res;
  try { res = check(load(mutate)); } catch (e) {
    if (/changed nothing/.test(e.message)) { failed++; console.log('FAIL mutant changed nothing: ' + name); continue; }
    res = ['threw: ' + e.message];
  }
  if (res.length) caught++;
  else { failed++; console.log('FAIL mutant not caught: ' + name); }
}

console.log(failed ? `mp-model.test: FAILED (${bad.length} on the real file, ${MUTANTS.length - caught} mutants missed)`
  : `mp-model.test: all checks pass, ${caught} of ${MUTANTS.length} mutants caught`);
process.exit(failed ? 1 : 0);
