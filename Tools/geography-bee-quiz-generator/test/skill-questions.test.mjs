// skill-questions.test.mjs — 062's drawn skill questions (H10 step 2). Every answer is
// worked out again here, from the dots and the picture's shape, by arithmetic of this
// file's own (law of cosines for distance where gbq-skill.js uses the haversine; pixel
// coordinates for directions and the scale bar), for the 28 built-ins and for many seeds
// of every kind and crop. Mutants show the checker can fail.
//
//   node Tools/geography-bee-quiz-generator/test/skill-questions.test.mjs   (npm run test:geo-bee-skill)
// Pure Node, no browser, no port. Exits 1 on any failure.

import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import { BASE_MAP_PRESETS } from '../../blank-map-generator/bmg-vector.js';
import { metersPerMapPixel } from '../../blank-map-generator/bmg-latlong.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const SRC = fs.readFileSync(path.join(here, '..', 'gbq-skill.js'), 'utf8');
const BANK = fs.readFileSync(path.join(here, '..', 'gbq-bank.js'), 'utf8');

function load(src) {
  const window = {};
  vm.runInNewContext(src, { window });
  return window.GeographyBeeSkills;
}

const R_MILES = 3958.76;
const rad = d => d * Math.PI / 180;
const arcMiles = (a, b) => R_MILES * Math.acos(Math.min(1,
  Math.sin(rad(a.lat)) * Math.sin(rad(b.lat)) + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.cos(rad(b.lon - a.lon))));
const NAMES = ['North', 'Northeast', 'East', 'Southeast', 'South', 'Southwest', 'West', 'Northwest'];
const off = (a, b) => Math.abs(((a - b) % 360 + 540) % 360 - 180);
/** Initial great-circle bearing by vectors: the angle of B in A's local north/east plane. */
function trueBearing(a, b) {
  const v = p => [Math.cos(rad(p.lat)) * Math.cos(rad(p.lon)), Math.cos(rad(p.lat)) * Math.sin(rad(p.lon)), Math.sin(rad(p.lat))];
  const dot = (x, y) => x[0] * y[0] + x[1] * y[1] + x[2] * y[2];
  const north = [-Math.sin(rad(a.lat)) * Math.cos(rad(a.lon)), -Math.sin(rad(a.lat)) * Math.sin(rad(a.lon)), Math.cos(rad(a.lat))];
  const east = [-Math.sin(rad(a.lon)), Math.cos(rad(a.lon)), 0];
  return (Math.atan2(dot(v(b), east), dot(v(b), north)) * 180 / Math.PI + 360) % 360;
}

/** Every way one question could be wrong, as a list of messages. */
function check(made, name) {
  const out = [];
  const want = (cond, msg) => { if (!cond) out.push(name + ': ' + msg); };
  if (!made) return [name + ': nothing was made'];
  const { scene, options, q, a } = made;
  const b = scene.bounds;
  const preset = BASE_MAP_PRESETS.find(p => p.key === scene.crop);
  want(preset && JSON.stringify(preset.bounds) === JSON.stringify(b), 'the crop is 046’s preset');
  want(preset && preset.dataset === scene.dataset, 'the land comes from the preset’s data file');
  want(options.length === 4 && new Set(options).size === 4, 'four different choices');
  want(options.filter(o => o === a).length === 1, 'the answer is exactly one of them');
  const dots = scene.dots;
  want(dots.every(d => d.lat > b.south + 4 && d.lat < b.north - 4 && d.lon > b.west + 4 && d.lon < b.east - 4), 'every dot is well inside the map');

  const W = 1000, H = W * (b.north - b.south) / (b.east - b.west) * scene.aspect;
  const px = d => ({ x: (d.lon - b.west) / (b.east - b.west) * W, y: (b.north - d.lat) / (b.north - b.south) * H });
  const P = dots.map(px);

  if (scene.kind === 'latlong') {
    const m = q.match(/^Which dot is at (\d+)° (?:([NS])|\(the equator\)), (\d+)° (?:([EW])|\(the prime meridian\))\?$/);
    want(!!m, 'the question reads as a latitude and a longitude: ' + q);
    if (!m) return out;
    const lat = (m[2] === 'S' ? -1 : 1) * Number(m[1]), lon = (m[4] === 'W' ? -1 : 1) * Number(m[3]);
    const here = dots.filter(d => d.lat === lat && d.lon === lon);
    want(here.length === 1 && a === 'Dot ' + here[0].label, 'the dot at that place is the answer');
    want(dots.map(d => d.label).join('') === 'ABCD' && options.join() === 'Dot A,Dot B,Dot C,Dot D' && made.keepOrder, 'choice A is dot A');
    want(dots.every(d => d.lat % 10 === 0 && d.lon % 10 === 0), 'every dot is on two grid lines');
    want(new Set(dots.map(d => d.lat + ',' + d.lon)).size === 4, 'no two dots in one place');
    want(dots.some(d => d.lat === lat && d.lon !== lon) && dots.some(d => d.lon === lon && d.lat !== lat), 'one wrong dot has each coordinate right');
    want(scene.grid === 10 && scene.aspect === 1, 'a ten degree grid, unstretched');
    return out;
  }

  want(dots.length === 2 && dots[0].label === 'A' && dots[1].label === 'B', 'two dots, A and B');
  const mid = (dots[0].lat + dots[1].lat) / 2;
  want(Math.abs(scene.aspect - 1 / Math.cos(rad(mid))) < 1e-9 && scene.midLat === mid, 'the picture is stretched for the latitude between the dots');
  const apart = Math.hypot(P[1].x - P[0].x, P[1].y - P[0].y);
  want(apart > 0.2 * Math.min(W, H), 'the dots are well apart on screen');

  if (scene.kind === 'scale') {
    // The bar as gbq-map.js draws it, from 046's metersPerMapPixel.
    const perPixel = metersPerMapPixel(b, W, H, px({ lat: mid, lon: b.west }).y);
    const bar = scene.barMiles * 1609.344 / perPixel;
    const mine = scene.barMiles / ((b.east - b.west) * rad(1) * R_MILES * Math.cos(rad(mid))) * W;
    want(Math.abs(bar - mine) < 0.005 * mine, 'the bar is the length its label says');
    const read = apart / bar * scene.barMiles, truth = arcMiles(dots[0], dots[1]);
    const miles = options.map(o => Number(o.replace(/^About ([\d,]+) miles$/, '$1').replace(/,/g, '')));
    want(miles.every(n => n > 0 && n % 100 === 0), 'every choice is a round hundred of miles');
    want(miles.every((n, i) => !i || n >= miles[i - 1] * 1.3), 'the choices go up, each at least 30% over the last');
    const right = miles[options.indexOf(a)];
    want(Math.abs(right - truth) <= 0.1 * truth, 'the answer is within 10% of the great circle: ' + right + ' vs ' + Math.round(truth));
    want(Math.abs(right - read) <= 0.1 * read, 'the answer is within 10% of a reading by the bar: ' + right + ' vs ' + Math.round(read));
    want(miles.every(n => n === right || (Math.abs(n - truth) >= 0.25 * truth && Math.abs(n - read) >= 0.25 * read)), 'every wrong choice is at least 25% off both ways');
    want(read / scene.barMiles >= 1.2 && read / scene.barMiles <= 4.3, 'between one and a few bar lengths');
    want(P.every(p => !(p.x < 0.4 * W && p.y > 0.7 * H)), 'no dot under the scale bar');
    return out;
  }

  const screen = (Math.atan2(P[1].x - P[0].x, P[0].y - P[1].y) * 180 / Math.PI + 360) % 360;
  const at = NAMES.indexOf(a);
  want(at >= 0 && off(screen, at * 45) <= 11, 'on the picture B lies ' + a + ' of A (' + Math.round(screen) + '°)');
  want(off(trueBearing(dots[0], dots[1]), at * 45) < 22.5, 'and by the great circle');
  const flat = (Math.atan2(dots[1].lon - dots[0].lon, dots[1].lat - dots[0].lat) * 180 / Math.PI + 360) % 360;
  want(off(flat, at * 45) < 22.5, 'and by the plain degrees');
  want(options.every(o => o === a || (NAMES.includes(o) && off(NAMES.indexOf(o) * 45, at * 45) >= 90)), 'every wrong choice is a right angle or more away');
  want(P.every(p => !(p.x > 0.8 * W && p.y < 0.25 * H)), 'no dot under the north arrow');
  return out;
}

const SEEDS = 150;
function problems(src, seeds) {
  const S = load(src);
  const out = [];
  const items = S.items();
  items.forEach(it => out.push(...check({ ...it }, it.id)));
  for (const kind of ['latlong', 'scale', 'direction']) {
    for (const crop of Object.keys(S.CROPS)) {
      for (let seed = 1; seed <= seeds && out.length < 20; seed++) out.push(...check(S.generate(kind, crop, seed), kind + ' ' + crop + ' ' + seed));
    }
  }
  return out;
}

let failed = 0;
const fail = m => { failed++; console.error('FAIL  ' + m); };
const S = load(SRC);
const items = S.items();
const eq = (a, b) => JSON.stringify(a) === JSON.stringify(b);

problems(SRC, SEEDS).forEach(fail);
if (!eq(items.map(i => i.id), Array.from({ length: 28 }, (_, i) => 'bi' + (300 + i)))) fail('the ids are bi300 to bi327');
if (!eq(S.ROWS.map(r => r[0]), items.map(i => i.id))) fail('each row writes its own id');
const count = k => items.filter(i => i.skill.kind === k).length;
if (!eq([count('latlong'), count('scale'), count('direction')], [12, 8, 8])) fail('12 latlong, 8 scale, 8 direction');
if (!eq(items.filter(i => i.skill.kind === 'direction').map(i => i.a).sort(), [...NAMES].sort())) fail('each of the eight directions is an answer once');
if (new Set(items.map(i => i.q + i.a + JSON.stringify(i.scene.dots))).size !== 28) fail('no question twice');
for (const l of 'ABCD') if (items.filter(i => i.a === 'Dot ' + l).length !== 3) fail('dot ' + l + ' is the answer three times');
if (!eq(S.items(), load(SRC).items())) fail('a seed draws the same question every time');

// The shared bank neither holds these ids nor lists them.
const window = {};
vm.runInNewContext(BANK, { window });
const bankIds = window.GeographyBeeBank.items().map(i => i.id);
if (items.some(i => bankIds.includes(i.id))) fail('no id is also in gbq-bank.js');
if (window.GeographyBeeBank.questions().length !== 150) fail('the seed set is still the 150 text questions');

const mutants = [
  ['the answer letter off by one', "a: 'Dot ' + LETTERS[right]", "a: 'Dot ' + LETTERS[(right + 1) % 4]"],
  ['the distance taken from the wrong choice', 'a: options[place]', 'a: options[(place + 1) % 4]'],
  ['choices crowded together', 'var STEP = 1.6;', 'var STEP = 1.15;'],
  ['kilometres called miles', 'var EARTH_MILES = 6371 * 0.621371;', 'var EARTH_MILES = 6371;'],
  ['the picture not stretched', 'aspect: 1 / Math.cos(rad(mid))', 'aspect: 1'],
  ['east and west swapped', "'Northeast', 'East', 'Southeast'", "'Northwest', 'West', 'Southwest'"],
  ['a neighbouring direction offered', '[2, 3, 4, 5, 6]', '[1, 1, 1, 1, 1]'],
  ['a loose sector', 'offBy(onScreen, centre) > 10', 'offBy(onScreen, centre) > 22'],
];
for (const [name, from, to] of mutants) {
  const src = SRC.replace(from, to);
  if (src === SRC) { fail('mutant did not apply: ' + name); continue; }
  let caught;
  try { caught = problems(src, 25).length > 0; } catch (e) { caught = true; }
  if (!caught) fail('mutant not caught: ' + name);
}

if (failed) { console.error(failed + ' failed'); process.exit(1); }
console.log(`skill questions: 28 built-ins and ${15 * SEEDS} generated ones checked, ${mutants.length} mutants caught`);
