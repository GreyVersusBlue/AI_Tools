// st-model.test.mjs — SeasonsModel (Tools/seasons-and-tilt/st-model.js), 142 Seasons & Tilt (S11, AI-236).
// The spec's "Done when" for the model: day 172 gives delta = 23.43 +/- 0.05; at latitude 40 on day 172 daylight
// 14.84 +/- 0.05 h (cosH -0.3637, H 111.3); on day 355 9.16 +/- 0.05 h; noon Sun height at 40 N on Jun 21 73.4 +/- 0.1,
// Dec 21 26.6 +/- 0.1; the equator at the March equinox 12.00 h; latitude 70 on day 172 24 h, day 355 0 h; tilt 0 gives
// 12.00 h at every latitude and day; latitude 66.56 on day 172 between 23.7 and 24.0 h; distance on day 3 0.9833 and on
// day 185 1.0167 (+/- 0.0002); the year's day lengths average 12.0 h at 40 N (within 0.1). Then almanac spot checks
// (the geometric day is a few minutes shorter than an almanac's), the sunlight formula, the seasons, the dates and
// the words. Then each rule is run against deliberately broken copies of the file (the spec's two mutants and
// more), which must fail it.
//   node Tools/seasons-and-tilt/test/st-model.test.mjs   (npm run test:seasons-tilt)
// Pure Node, no browser, no port. Exits 1 on any failure.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const site = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const SRC = fs.readFileSync(path.join(site, 'Tools/seasons-and-tilt/st-model.js'), 'utf8');

function load(mutate) {
  let src = SRC;
  if (mutate) { const o = mutate(src); if (o === src) throw new Error('mutant changed nothing'); src = o; }
  const ctx = {}; ctx.window = ctx; vm.createContext(ctx);
  vm.runInContext(src, ctx);
  return ctx.SeasonsModel;
}
const near = (a, b, tol) => Math.abs(a - b) <= tol;

function check(M) {
  const bad = [];
  const ok = (c, m) => { if (!c) bad.push(m); };
  const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), `${m} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);
  const dec = (d, e) => M.declination(d, e);
  const hrs = (phi, d, e) => M.dayLength(phi, dec(d, e));
  const noon = (phi, d, e) => M.noonHeight(phi, dec(d, e));

  eq([M.TILT, M.S0, M.ECC, M.PERIHELION_DAY, M.EQUINOX_DAY], [23.44, 1361, 0.0167, 3, 79.5], 'the constants: tilt 23.44, S0 1361, e 0.0167, perihelion day 3, equinox day 79.5');

  // ── the spec's points ──
  ok(near(dec(172), 23.43, 0.05), 'day 172: declination 23.43 +/- 0.05 (got ' + dec(172) + ')');
  ok(near(M.cosH(40, dec(172)), -0.3637, 0.0005), 'latitude 40, day 172: cosH -0.3637 (got ' + M.cosH(40, dec(172)) + ')');
  ok(near(hrs(40, 172), 14.84, 0.05), 'latitude 40, day 172: 14.84 +/- 0.05 h (got ' + hrs(40, 172) + ')');
  ok(near(hrs(40, 172) * 7.5, 111.3, 0.1), 'and H = 111.3 degrees');
  ok(near(hrs(40, 355), 9.16, 0.05), 'latitude 40, day 355: 9.16 +/- 0.05 h (got ' + hrs(40, 355) + ')');
  ok(near(noon(40, 172), 73.4, 0.1), 'noon Sun at 40 N on Jun 21: 73.4 +/- 0.1 (got ' + noon(40, 172) + ')');
  ok(near(noon(40, 355), 26.6, 0.1), 'noon Sun at 40 N on Dec 21: 26.6 +/- 0.1 (got ' + noon(40, 355) + ')');
  ok(near(hrs(0, 79), 12, 0.005) && near(hrs(0, 79.5), 12, 1e-9), 'the equator at the March equinox: 12.00 h');
  ok(hrs(70, 172) === 24, 'latitude 70, day 172: 24 h (got ' + hrs(70, 172) + ')');
  ok(hrs(70, 355) === 0, 'latitude 70, day 355: 0 h (got ' + hrs(70, 355) + ')');
  { let worst = 0; for (let phi = -90; phi <= 90; phi += 1) for (let d = 1; d <= 365; d++) worst = Math.max(worst, Math.abs(hrs(phi, d, 0) - 12)); ok(worst < 0.005, 'tilt 0: 12.00 h at every whole latitude -90..90 and every day (worst off by ' + worst + ' h)'); }
  ok(hrs(66.56, 172) >= 23.7 && hrs(66.56, 172) <= 24.0, 'latitude 66.56, day 172: between 23.7 and 24.0 h (got ' + hrs(66.56, 172) + ')');
  ok(near(M.distanceAU(3), 0.9833, 0.0002), 'distance on day 3: 0.9833 AU (got ' + M.distanceAU(3) + ')');
  ok(near(M.distanceAU(185), 1.0167, 0.0002), 'distance on day 185: 1.0167 AU (got ' + M.distanceAU(185) + ')');
  { let s = 0; for (let d = 1; d <= 365; d++) s += hrs(40, d); ok(near(s / 365, 12, 0.1), 'the year\'s day lengths at 40 N average 12.0 h (got ' + (s / 365) + ')'); }

  // ── beyond the spec: almanac spot checks and the shape of the year ──
  ok(near(hrs(0, 172), 12, 0.005) && near(hrs(0, 355), 12, 0.005), 'the equator has 12 h on the solstices too');
  { let worst = 0; for (let d = 1; d <= 365; d++) worst = Math.max(worst, Math.abs(hrs(0, d) - 12)); ok(worst < 0.005, 'the equator has 12 h every day'); }
  // US Naval Observatory, Philadelphia (40.0 N), sunrise to sunset: Jun 21 about 15 h 01 min, Dec 21 about 9 h 20 min;
  // the geometric day is shorter by the refraction and the Sun's half-width, about 10 to 11 minutes at this latitude.
  { const diffJun = 15.02 - hrs(40, 172), diffDec = 9.33 - hrs(40, 355); ok(diffJun > 0.05 && diffJun < 0.25 && diffDec > 0.05 && diffDec < 0.25, 'an almanac\'s day at 40 N is 3 to 15 minutes longer (measured: about 10 to 11) than the geometric one (Jun ' + (diffJun * 60).toFixed(1) + ' min, Dec ' + (diffDec * 60).toFixed(1) + ' min)'); }
  ok(near(hrs(40, 79.5), 12, 1e-9) && near(hrs(40, 262.125), 12, 0.01), 'every latitude has 12 h at the equinoxes (lam 0 and 180)');
  ok(near(hrs(-40, 172), hrs(40, 355), 0.02) && near(hrs(-40, 172) + hrs(40, 172), 24, 1e-9), 'the Southern Hemisphere mirrors the Northern: 40 S on Jun 21 = 24 h less 40 N\'s day');
  ok(hrs(90, 172) === 24 && hrs(90, 355) === 0 && hrs(-90, 172) === 0 && hrs(-90, 355) === 24, 'the poles: 24 h and 0 h at the solstices, the other way round in the south');
  ok(hrs(90, 120) === 24 && hrs(90, 300) === 0, 'the North Pole has its Sun up all of the northern spring and summer and none of the autumn and winter');
  ok(near(hrs(90, 79.5, 0), 12, 1e-9), 'a pole at tilt 0 has the Sun on the horizon: 12 h by the formula');
  ok(near(noon(90, 172), dec(172), 1e-9), 'at the North Pole the noon Sun height is the declination');
  ok(noon(70, 355) < 0, 'at 70 N on Dec 21 the noon Sun is below the horizon');
  ok(near(noon(23.44, 172), 90, 0.01), 'on the Tropic of Cancer on Jun 21 the noon Sun is overhead');
  ok(near(noon(0, 172), 66.57, 0.05) && near(noon(-40, 172), 26.57, 0.05), 'south of the overhead Sun: the equator on Jun 21 66.6, 40 S 26.6');
  ok(near(noon(0, 79.5), 90, 1e-9), 'on the equator at the March equinox the noon Sun is overhead');
  { let mx = -99, md = 0, mn = 99, nd = 0; for (let d = 1; d <= 365; d++) { const v = dec(d); if (v > mx) { mx = v; md = d; } if (v < mn) { mn = v; nd = d; } } ok(md >= 170 && md <= 173 && nd >= 353 && nd <= 357, 'the declination peaks near Jun 21 and bottoms near Dec 21 (days ' + md + ', ' + nd + ')'); ok(near(mx, 23.44, 0.01) && near(mn, -23.44, 0.01), 'and swings +-23.44'); }
  ok(near(dec(172, 45), 44.98, 0.05) && near(dec(172, 0), 0, 1e-12), 'the declination follows the tilt: 45 gives about 45, 0 gives 0');
  ok(near(M.lam(79.5), 0, 1e-9) && near(M.lam(170.8125), 90, 1e-9) && near(M.lam(1), 360 - 78.5 * 360 / 365.25, 1e-9), 'lam: 0 at day 79.5, 90 a quarter-year later, wraps to 0..360');

  // the distance: nearest early January, farthest early July, and NOT lined up with the seasons
  { let mn = 9, nd = 0, mx = 0, xd = 0; for (let d = 1; d <= 365; d++) { const r = M.distanceAU(d); if (r < mn) { mn = r; nd = d; } if (r > mx) { mx = r; xd = d; } } ok(nd === 3 && (xd === 185 || xd === 186), 'nearest on day 3 (Jan 3), farthest on day 185 or 186 (Jul 4 or 5; half a 365.25-day year after day 3 is 185.6): ' + nd + ', ' + xd); }
  ok(near(M.distanceKm(3) / 1e6, 147.1, 0.05) && near(M.distanceKm(185) / 1e6, 152.1, 0.05), 'that is 147.1 and 152.1 million km');
  ok(near(M.distanceKm(185) / M.distanceKm(3) - 1, 0.034, 0.001), 'the farthest is only 3.4 percent farther than the nearest');
  ok(M.distanceAU(172) > 1.016 && hrs(40, 172) > 14, 'on the northern summer solstice Earth is near its FARTHEST and 40 N has its longest day');

  // the sunlight: the formula, the poles, the share
  ok(near(M.sunlight(0, 0), 1361 / Math.PI, 1e-9), 'the equator at an equinox gets S0/pi = 433.2 W/m2 a day on average');
  ok(near(M.sunlight(90, dec(172)), 1361 * Math.sin(dec(172) * Math.PI / 180), 1e-6), 'the North Pole in June gets S0 sin(delta), the Sun circling at the declination');
  ok(M.sunlight(90, dec(172)) > M.sunlight(0, dec(172)), 'which is MORE than the equator gets that day (24 h of Sun)');
  ok(M.sunlight(70, dec(355)) === 0, 'no sunlight in the polar night');
  ok(near(M.sunlightShare(172, 40), 1, 0.002) && M.sunlightShare(355, 40) < 0.35 && M.sunlightShare(355, 40) > 0.25, '40 N: the most on Jun 21, about 30 percent of it on Dec 21 (got ' + M.sunlightShare(355, 40) + ')');
  ok(near(M.sunlightShare(100, 40, 0), 1, 1e-9), 'tilt 0: every day gets the same sunlight');
  ok(M.sunlightShare(172, 90, 0) === null, 'a pole at tilt 0 gets none all year: no share');
  ok(M.at(172, 40).share === M.sunlightShare(172, 40) && near(M.at(172, 40).hours, hrs(40, 172), 1e-12) && M.at(172, 40).eps === 23.44, 'at() gathers the same numbers, the tilt 23.44 unless given');

  // the seasons, by date
  eq([1, 78, 79, 171, 172, 264, 265, 354, 355, 365].map(d => M.season(d, 'N')), ['winter', 'winter', 'spring', 'spring', 'summer', 'summer', 'autumn', 'autumn', 'winter', 'winter'], 'northern seasons: spring from 79, summer from 172, autumn from 265, winter from 355');
  eq([79, 172, 265, 355].map(d => M.season(d, 'S')), ['autumn', 'winter', 'spring', 'summer'], 'the Southern Hemisphere has the opposite season');

  // the words
  eq([1, 31, 32, 59, 60, 79, 172, 265, 355, 365, 366, 0].map(M.dateLabel), ['Jan 1', 'Jan 31', 'Feb 1', 'Feb 28', 'Mar 1', 'Mar 20', 'Jun 21', 'Sep 22', 'Dec 21', 'Dec 31', 'Jan 1', 'Dec 31'], 'date labels (a 365-day year, wrapping)');
  eq([M.wrapDay(366), M.wrapDay(365.5), M.wrapDay(0.5), M.wrapDay(730)], [1, 365.5, 365.5, 365], 'wrapDay folds into [1, 366)');
  eq([14.84, 9.1567, 24, 0, 12, 23.999, 0.004].map(M.hoursText), ['14 h 50 min', '9 h 9 min', '24 h', '0 h', '12 h', '24 h', '0 h'], 'hours as "14 h 50 min"');
  eq([40, -33.87, 0, 66.56, 90].map(M.latText), ['40° N', '33.87° S', '0° (the equator)', '66.56° N', '90° N'], 'latitudes');
  eq([23.4348, -23.4348, -0.04, 0].map(M.degText), ['23.4', '−23.4', '0.0', '0.0'], 'one decimal, a true minus sign, no -0.0');
  return bad;
}

let failed = 0, passed = 0;
const base = check(load());
if (base.length) { failed += base.length; base.forEach(m => console.log('  FAIL ' + m)); }
else passed++;
console.log(base.length ? `model: ${base.length} failures` : 'model: every rule holds');

const MUTANTS = {
  'swap sin and cos in delta': s => s.replace('Math.asin(Math.sin(eps * D2R) * Math.sin(lam(day) * D2R))', 'Math.asin(Math.cos(eps * D2R) * Math.sin(lam(day) * D2R))'),
  'swap sin and cos of lam in delta': s => s.replace('Math.asin(Math.sin(eps * D2R) * Math.sin(lam(day) * D2R))', 'Math.asin(Math.sin(eps * D2R) * Math.cos(lam(day) * D2R))'),
  'drop the clamp': s => s.replace('return Math.acos(clamp(cosH(phi, delta), -1, 1));', 'return Math.acos(cosH(phi, delta));'),
  'cosH sign flipped': s => s.replace('return -Math.tan(phi * D2R) * Math.tan(delta * D2R);', 'return Math.tan(phi * D2R) * Math.tan(delta * D2R);'),
  'day length in half-days': s => s.replace('return 2 * hourAngle(phi, delta) * 12 / Math.PI;', 'return hourAngle(phi, delta) * 12 / Math.PI;'),
  'equinox at day 90 (Mar 31)': s => s.replace('var EQUINOX_DAY = 79.5;', 'var EQUINOX_DAY = 90;'),
  'noon height without the absolute value': s => s.replace('return 90 - Math.abs(phi - delta);', 'return 90 - (phi - delta);'),
  'perihelion in July': s => s.replace('var PERIHELION_DAY = 3;', 'var PERIHELION_DAY = 185;'),
  'distance with a + (nearest in July)': s => s.replace('return 1 - ECC * Math.cos', 'return 1 + ECC * Math.cos'),
  'tilt 25 by default': s => s.replace('var TILT = 23.44;', 'var TILT = 25;'),
  'sunlight without the sin(H) term': s => s.replace('Math.cos(p) * Math.cos(d) * Math.sin(H)', 'Math.cos(p) * Math.cos(d)'),
  'seasons not flipped in the south': s => s.replace("return hemisphere === 'S' ? OPPOSITE[s] : s;", 'return s;'),
  'summer starts a day late': s => s.replace('d < 172 ?', 'd < 173 ?'),
  'February with 29 days': s => s.replace('var LENGTHS = [31, 28,', 'var LENGTHS = [31, 29,'),
  'hours rounded down, not to the minute': s => s.replace('var min = Math.round(clamp(h, 0, 24) * 60);', 'var min = Math.floor(clamp(h, 0, 24) * 60);')
};
for (const [name, mut] of Object.entries(MUTANTS)) {
  const res = check(load(mut));
  if (res.length === 0) { failed++; console.log('  FAIL mutant survived: ' + name); }
  else { passed++; console.log('  mutant killed: ' + name + ' (' + res.length + ')'); }
}
console.log(`\nseasons-tilt model: ${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
