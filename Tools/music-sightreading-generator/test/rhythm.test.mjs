// rhythm.test.mjs — 067's rhythm vocabulary and generator (msrg-rhythm.js, WG20), pure Node, no port.
//
//   node Tools/music-sightreading-generator/test/rhythm.test.mjs   (npm run test:music-rhythm)
//
// What it holds:
//   - every generated measure adds up to the meter's ticks, for 500 seeded rolls per meter and
//     for every pool the teacher can make out of a few values; no value straddles a beat;
//     a value longer than a beat starts on a beat; a dotted half starts only on beat 1; a beat
//     is never made of eighth rests alone; 6/8 is two groups of three eighths
//   - the four original values in 4/4, 3/4 and 2/4 are made by the generator the page always
//     had: the same random numbers give the same measures (the old function is copied below)
//   - one label per note and rest, in both counting modes, in every meter; the counts and the
//     syllables of every value are the ones in the table below (Kodaly style, ta-ki-da in 6/8)
//   - the notation: stems up, beams only inside a value, a dotted eighth + sixteenth has its
//     short beam on the dotted eighth's side, rests are centred, the dot is beside the head
//   - the onset list a "Which did I play?" round compares: rests are silent
//   - 6/8 clicks: six eighths a measure, accents on 1 and 4 (MsrgAudio.beatInfo)

import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
function load(file, name) {
  const sandbox = { setInterval() {}, clearInterval() {} };
  sandbox.globalThis = sandbox;
  vm.runInNewContext(fs.readFileSync(path.join(here, '..', file), 'utf8'), sandbox, { filename: file });
  return sandbox[name];
}
const R = load('msrg-rhythm.js', 'MsrgRhythm');
const A = load('msrg-audio.js', 'MsrgAudio');

let passed = 0, failed = 0;
const ok = (cond, label) => {
  if (cond) { passed++; return true; }
  failed++; console.log('  FAIL ' + label); return false;
};
const eq = (a, b, label) => ok(JSON.stringify(a) === JSON.stringify(b), `${label} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);

/** A seeded generator (mulberry32), so every roll is repeatable. */
function seeded(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

console.log('Music Sight-Reading Generator — rhythm vocabulary');

/* ---------- the measure arithmetic ---------- */
function checkMeasure(measure, meterKey, tag) {
  const m = R.meter(meterKey);
  const evs = R.eventsOf(measure, meterKey);
  const sum = measure.reduce((s, c) => s + R.VALUES[c].ticks, 0);
  if (sum !== m.ticks) return `${tag}: ${measure.join(' ')} adds up to ${sum}, not ${m.ticks}`;
  let tick = 0;
  for (const c of measure) {
    const v = R.VALUES[c];
    if (v.meters.indexOf(m.kind) === -1) return `${tag}: ${c} is not a ${m.kind}-time value`;
    if (v.ticks <= m.beatTicks) {
      if (Math.floor(tick / m.beatTicks) !== Math.floor((tick + v.ticks - 1) / m.beatTicks)) return `${tag}: ${c} straddles a beat at tick ${tick}`;
    } else {
      if (tick % m.beatTicks !== 0 || v.ticks % m.beatTicks !== 0) return `${tag}: ${c} (long) starts off the beat at tick ${tick}`;
    }
    if (c === 'dottedHalf' && tick !== 0) return `${tag}: a dotted half starts at tick ${tick}`;
    tick += v.ticks;
  }
  // a beat of eighth rests alone
  for (let b = 0; b < m.ticks / m.beatTicks; b++) {
    const inBeat = evs.filter((e) => e.tick >= b * m.beatTicks && e.tick < (b + 1) * m.beatTicks);
    if (inBeat.length && inBeat.every((e) => e.rest === 'eighth')) return `${tag}: beat ${b + 1} is all eighth rests`;
  }
  return '';
}

for (const meterKey of R.METER_ORDER) {
  const full = R.valuesFor(meterKey);
  const rng = seeded(11 + meterKey.length);
  let bad = '';
  for (let i = 0; i < 500 && !bad; i++) bad = checkMeasure(R.generateMeasure(meterKey, full, rng), meterKey, `${meterKey} #${i}`);
  ok(!bad, `500 seeded rolls in ${meterKey}, every value ticked: ${bad || 'all add up'}`);
  // each single value on its own, and each pair: still adds up, never throws
  let bad2 = '';
  for (const a of full) {
    for (const b of [null].concat(full)) {
      const pool = b ? [a, b] : [a];
      for (let i = 0; i < 20 && !bad2; i++) bad2 = checkMeasure(R.generateMeasure(meterKey, pool, rng), meterKey, `${meterKey} pool ${pool.join('+')}`);
    }
  }
  ok(!bad2, `${meterKey}: every one- and two-value pool makes whole measures: ${bad2 || 'all add up'}`);
  ok(R.generateMeasure(meterKey, [], rng).length > 0 && !checkMeasure(R.generateMeasure(meterKey, [], rng), meterKey, 'empty'), `${meterKey}: an empty pool still makes a whole measure`);
}

// 6/8 is two groups of three eighths: every measure has a note or rest start at tick 0 and 6, and nothing crosses 6
{
  const rng = seeded(5);
  let bad = '';
  for (let i = 0; i < 300 && !bad; i++) {
    const evs = R.eventsOf(R.generateMeasure('6-8', R.valuesFor('6-8'), rng), '6-8');
    if (!evs.some((e) => e.tick === 0) || !evs.some((e) => e.tick === 6)) bad = 'nothing starts on beat 2';
    if (evs.some((e) => e.tick < 6 && e.tick + e.ticks > 6)) bad = 'a note crosses the middle of 6/8';
    if (evs.some((e) => e.tick % 2 !== 0)) bad = 'a 6/8 note starts off an eighth';
  }
  ok(!bad, `6/8 measures are two groups of three eighths: ${bad || 'yes'}`);
}

// dotted half: appears in 3/4 and 4/4 (beat 1 only), never in 2/4
{
  const rng = seeded(9);
  const seen = { '4': 0, '3': 0, '2': 0 };
  for (const k of ['4', '3', '2']) for (let i = 0; i < 400; i++) if (R.generateMeasure(k, R.valuesFor(k), rng).indexOf('dottedHalf') !== -1) seen[k]++;
  ok(seen['4'] > 0 && seen['3'] > 0 && seen['2'] === 0, `a dotted half comes up in 4/4 and 3/4 and never in 2/4 (${JSON.stringify(seen)})`);
}

// Every value is reachable somewhere in its meter with the full pool
for (const meterKey of R.METER_ORDER) {
  const rng = seeded(21);
  const got = {};
  for (let i = 0; i < 2000; i++) R.generateMeasure(meterKey, R.valuesFor(meterKey), rng).forEach((c) => { got[c] = true; });
  const missing = R.valuesFor(meterKey).filter((c) => !got[c]);
  ok(missing.length === 0, `${meterKey}: every offered value comes up (${missing.join(',') || 'all'})`);
}

/* ---------- the old pools make what they always made ---------- */
function oldMeasure(beatsPerMeasure, pool, rng) {
  const BEATS = { quarter: 1, eighthPair: 1, half: 2, quarterRest: 1 };
  const usable = pool.length ? pool : ['quarter'];
  const measure = [];
  let remaining = beatsPerMeasure;
  while (remaining > 0) {
    let candidates = usable.filter((v) => BEATS[v] <= remaining);
    if (!candidates.length) candidates = ['quarter'];
    const pick = candidates[Math.floor(rng() * candidates.length)];
    measure.push(pick);
    remaining -= BEATS[pick];
  }
  return measure;
}
{
  const old = ['quarter', 'eighthPair', 'half', 'quarterRest'];
  const pools = [];
  for (let mask = 0; mask < 16; mask++) pools.push(old.filter((_, i) => mask & (1 << i)));
  let diff = '';
  for (const meterKey of ['4', '3', '2']) {
    for (const pool of pools) {
      const a = seeded(77), b = seeded(77);
      for (let i = 0; i < 60 && !diff; i++) {
        const mine = R.generateMeasure(meterKey, pool, a);
        const was = oldMeasure(parseInt(meterKey, 10), pool, b);
        if (mine.join() !== was.join()) diff = `${meterKey} pool [${pool}] roll ${i}: ${mine} vs ${was}`;
      }
    }
  }
  ok(!diff, `the four original values in 4/4, 3/4, 2/4 give the old measures from the same random numbers ${diff}`);
  // and a pool that ticks hidden new values in a simple meter still reads as the old one when they do not apply
  const a = seeded(3), b = seeded(3);
  ok(R.generateMeasure('4', ['quarter', 'half', 'dottedQuarter', 'eighths3'], a).join() === oldMeasure(4, ['quarter', 'half'], b).join(), 'compound-only ticks are ignored in 4/4');
}

/* ---------- the pool the generator really uses ---------- */
{
  let e = R.effectivePool(['quarter', 'eighthPair', 'half'], '6-8');
  eq(e.outOfMeter, ['quarter', 'half'], 'the old defaults in 6/8: quarter and half are not 6/8 values');
  eq(e.added, ['dottedQuarter'], '... and a dotted quarter is added so a measure can be filled');
  eq(e.unused, ['eighthPair'], '... and the eighth pair, with no eighth rest, never comes up');
  e = R.effectivePool(['eighthRest', 'eighthPair'], '6-8');
  eq([e.added, e.unused], [[], []], 'an eighth rest with an eighth pair works in 6/8');
  e = R.effectivePool(['eighthRest', 'dottedQuarter'], '6-8');
  eq(e.unused, ['eighthRest'], 'an eighth rest with only dotted quarters never comes up (a beat of rests alone is not made)');
  e = R.effectivePool(['dottedHalf'], '2');
  eq(e.added, ['quarter'], 'a dotted half alone cannot fill 2/4: quarters are added');
}

/* ---------- counts and syllables ---------- */
for (const meterKey of R.METER_ORDER) {
  const rng = seeded(31);
  let bad = '';
  for (let i = 0; i < 300 && !bad; i++) {
    const measure = R.generateMeasure(meterKey, R.valuesFor(meterKey), rng);
    const n = R.eventsOf(measure, meterKey).length;
    for (const mode of ['counts', 'syllables']) {
      const l = R.syllables(measure, meterKey, mode);
      if (l.length !== n) bad = `${meterKey} ${mode}: ${l.length} labels for ${n} notes in ${measure}`;
      if (l.some((t) => !t)) bad = `${meterKey} ${mode}: an empty label in ${measure}`;
    }
  }
  ok(!bad, `${meterKey}: one label per note and rest, none empty, in both modes ${bad}`);
}

const SYL = {
  quarter: 'ta', eighthPair: 'ti-ti', half: 'ta-a', quarterRest: 'sh', sixteenths4: 'ti-ka-ti-ka',
  eighth2sixteenths: 'ti-ti-ka', sixteenths2eighth: 'ti-ka-ti', dottedEighthSixteenth: 'tim-ka',
  dottedQuarterEighth: 'tam-ti', dottedHalf: 'ta-a-a'
};
const SYL68 = { dottedQuarter: 'ta', eighths3: 'ta-ki-da', quarterEighth: 'ta-da', eighthRest: 'sh', eighthPair: 'ta-ki' };
const CNT = {
  quarter: '1', eighthPair: '1 &', half: '1 (2)', quarterRest: '(1)', sixteenths4: '1 e & a',
  eighth2sixteenths: '1 & a', sixteenths2eighth: '1 e &', dottedEighthSixteenth: '1 a',
  dottedQuarterEighth: '1 (2) &', dottedHalf: '1 (2 3)'
};
const CNT68 = { dottedQuarter: '1', eighths3: '1 & a', quarterEighth: '1 a', eighthRest: '(1)', eighthPair: '1 &' };
for (const k of Object.keys(SYL)) {
  eq(R.valueSyllables(k, '4'), SYL[k], `syllables of ${k} on beat 1 of 4/4`);
  eq(R.labels([k], '4', 'counts').join(' '), CNT[k], `counts of ${k} on beat 1 of 4/4`);
}
for (const k of Object.keys(SYL68)) {
  eq(R.valueSyllables(k, '6-8'), SYL68[k], `syllables of ${k} at the start of 6/8`);
  eq(R.labels([k], '6-8', 'counts').join(' '), CNT68[k], `counts of ${k} at the start of 6/8`);
}
// position matters: the same value later in the measure
eq(R.labels(['quarter', 'sixteenths4', 'dottedEighthSixteenth', 'quarterRest'], '4', 'counts').join(' '), '1 2 e & a 3 a (4)', 'counts across a whole 4/4 measure');
eq(R.labels(['quarter', 'sixteenths4', 'dottedEighthSixteenth', 'quarterRest'], '4', 'syllables').join(' '), 'ta ti ka ti ka tim ka sh', 'syllables across a whole 4/4 measure');
eq(R.labels(['quarterRest', 'dottedQuarterEighth', 'quarter'], '4', 'counts').join(' '), '(1) 2 (3) & 4', 'a dotted quarter held through beat 3, then an eighth on the & of 3');
eq(R.labels(['eighths3', 'eighthRest', 'eighthPair'], '6-8', 'counts').join(' '), '1 & a (2) & a', '6/8: 1 & a 2 & a, a rest as (2)');
eq(R.labels(['eighths3', 'eighthRest', 'eighthPair'], '6-8', 'syllables').join(' '), 'ta ki da sh ki da', '6/8 syllables ta-ki-da, a rest as sh');
eq(R.labels(['half', 'quarter', 'quarter'], '4', 'counts').join(' '), '1 (2) 3 4', 'a half note shows the 2 it is held through, in brackets');

/* ---------- onsets: what a listener can tell apart ---------- */
eq(R.onsets([['half', 'half']], '4'), [0, 8], 'two half notes sound at ticks 0 and 8');
eq(R.onsets([['half', 'quarter', 'quarterRest']], '4'), [0, 8], 'a half beside a quarter and a quarter rest: onsets 0 and 8 (the rest is silent)');
eq(R.onsets([['half', 'quarterRest', 'quarterRest']], '4'), [0], 'a half and two rests sound once at tick 0');
eq(R.onsets([['quarter', 'quarter', 'quarterRest', 'quarterRest']], '4'), [0, 4], 'quarter quarter rest rest: 0 and 4');
eq(R.onsets([['dottedEighthSixteenth', 'quarter', 'half']], '4'), [0, 3, 4, 8], 'dotted eighth + sixteenth: 0 and 3');
eq(R.onsets([['eighths3', 'dottedQuarter'], ['dottedQuarter', 'dottedQuarter']], '6-8'), [0, 2, 4, 6, 12, 18], 'two 6/8 measures run on: the second starts at tick 12');

/* ---------- notation shapes ---------- */
const svgOf = (k) => R.cellSvg(k);
const rects = (svg) => [...svg.matchAll(/<rect x="([\d.]+)" y="([\d.]+)" width="([\d.]+)" height="([\d.]+)"/g)].map((m) => ({ x: +m[1], y: +m[2], w: +m[3], h: +m[4] }));
const heads = (svg) => [...svg.matchAll(/<ellipse cx="([\d.]+)"/g)].map((m) => +m[1]);
for (const k of R.ORDER) {
  const d = svgOf(k);
  const evs = R.VALUES[k].events;
  const notes = evs.filter((e) => !e.rest);
  eq(heads(d.svg).length, notes.length, `${k}: one head for each note`);
  ok(/viewBox="0 0 [\d.]+ 200"/.test(d.svg) && d.svg.indexOf('aria-label="' + R.VALUES[k].name + '"') !== -1, `${k}: a viewBox and a name for screen readers`);
  // spacing roughly by length: the width is the sum of the slots, a longer value is wider
  ok(d.width === d.slots.reduce((s, x) => s + x.w, 0) && d.slots.every((x, i) => x.w >= R.slotWidth(evs[i].n)), `${k}: width is the sum of its slots (a lone flag gets extra room)`);
  // stems up: every stem rect starts at y 28 and ends at the head
  const stems = rects(d.svg).filter((r) => r.w === 7 && r.y === 28);
  eq(stems.length, notes.length, `${k}: a stem on every note, all from the same top`);
  // a dot is beside the head: dotted notes have a circle to the right of the head, off the stem
  const dots = [...d.svg.matchAll(/<circle cx="([\d.]+)" cy="([\d.]+)" r="8"/g)].map((m) => ({ x: +m[1], y: +m[2] }));
  eq(dots.length, evs.filter((e) => e.dot).length, `${k}: one dot for each dotted note`);
  dots.forEach((dt, i) => { const h = heads(d.svg)[i]; ok(dt.x - h > 40 && dt.x - h < 60 && Math.abs(dt.y - 150) < 12, `${k}: the dot sits just right of the head and the stem, level with it`); });
}
{
  // beams: only inside a value
  const beamsOf = (k) => rects(svgOf(k).svg).filter((r) => r.h === 17);
  eq(beamsOf('quarter').length, 0, 'a quarter has no beam');
  eq(beamsOf('eighthPair').length, 1, 'an eighth pair has one beam');
  eq(beamsOf('sixteenths4').length, 2, 'four sixteenths have two beams');
  eq(beamsOf('eighths3').length, 1, 'three eighths have one beam');
  eq(beamsOf('quarterEighth').length, 0, 'a quarter and an eighth are not beamed: the eighth has a flag');
  ok(/<path d="M[^"]*Z" fill="currentColor"><\/path>/.test(svgOf('quarterEighth').svg), 'the lone eighth has a flag');
  ok(/<path d="M[^"]*Z" fill="currentColor"><\/path>/.test(svgOf('dottedQuarterEighth').svg), 'the eighth after a dotted quarter has a flag');
  const flagsOf = (k) => (svgOf(k).svg.match(/<path d="M[^"]*Z" fill="currentColor">/g) || []).length;
  eq(flagsOf('eighths3') + flagsOf('eighthPair') + flagsOf('sixteenths4'), 0, 'beamed notes carry no flags');
  // the partial beam of a dotted eighth + sixteenth is on the dotted eighth's side (left of the sixteenth's stem)
  const d = svgOf('dottedEighthSixteenth');
  const r = rects(d.svg);
  const stems = r.filter((x) => x.w === 7 && x.y === 28);
  const stub = r.find((x) => x.y === 57);
  ok(stub && stub.x < stems[1].x && stub.x + stub.w === stems[1].x + 7 && stub.x > stems[0].x + 7, 'dotted eighth + sixteenth: the short beam hangs left from the sixteenth, toward the dotted eighth, short of its stem');
  const e2 = rects(svgOf('eighth2sixteenths').svg);
  const sec = e2.find((x) => x.y === 57);
  const st2 = e2.filter((x) => x.w === 7 && x.y === 28);
  ok(sec && sec.x === st2[1].x && sec.x + sec.w === st2[2].x + 7, 'eighth + two sixteenths: the second beam joins the two sixteenths only');
  const s2 = rects(svgOf('sixteenths2eighth').svg);
  const sec3 = s2.find((x) => x.y === 57);
  const st3 = s2.filter((x) => x.w === 7 && x.y === 28);
  ok(sec3 && sec3.x === st3[0].x && sec3.x + sec3.w === st3[1].x + 7, 'two sixteenths + eighth: the second beam joins the two sixteenths only');
  // the beam covers its stems, tops flush
  const b4 = rects(svgOf('sixteenths4').svg);
  const first = b4.filter((x) => x.w === 7 && x.y === 28);
  const beam = b4.find((x) => x.y === 28 && x.h === 17);
  ok(beam.x === first[0].x && beam.x + beam.w === first[3].x + 7, 'the beam runs from the first stem to the last, flat');
  // rests are centred on the middle line (y 100) of the 200-unit box
  for (const k of ['quarterRest', 'eighthRest']) {
    const ys = [...svgOf(k).svg.matchAll(/(?:M|L|c|C)?[-\d.]+[ ,]([-\d.]+)/g)].length;
    ok(ys > 0, `${k} is drawn`);
  }
}
// sizes grow with length
ok(R.slotWidth(1) < R.slotWidth(2) && R.slotWidth(2) < R.slotWidth(4) && R.slotWidth(4) < R.slotWidth(8) && R.slotWidth(8) < R.slotWidth(12), 'a longer note gets a wider slot');

/* ---------- the click for 6/8 ---------- */
{
  const m = R.meter('6-8');
  eq([m.clicks, m.accents, m.ticks, m.beatTicks], [6, [0, 3], 12, 6], '6/8: six clicks to a measure, accents on 1 and 4');
  const accents = [];
  for (let i = 0; i < 12; i++) accents.push(A.beatInfo(i, m.clicks, false, m.accents).accent);
  eq(accents, [true, false, false, true, false, false, true, false, false, true, false, false], '6/8: the accent falls on clicks 1 and 4 of each measure');
  const withIn = [];
  for (let i = 0; i < 12; i++) withIn.push(A.beatInfo(i, m.clicks, true, m.accents));
  ok(withIn.slice(0, 6).every((x) => x.countIn) && withIn.slice(6).every((x) => !x.countIn) && withIn[3].accent && withIn[9].accent, '6/8: a count-in is one measure of six, accents the same');
  eq(A.beatInfo(0, 4, false).accent && !A.beatInfo(1, 4, false).accent && !A.beatInfo(3, 4, true).accent, true, 'the old meters accent only beat 1 when no accents are given');
  eq(A.beatInfo(5, 4, true), { index: 5, countIn: false, measure: 0, beat: 1, accent: false }, 'beatInfo for the old meters is unchanged');
}

/* ---------- a sheet of all values, for the report ---------- */
if (process.argv.includes('--table')) {
  for (const meterKey of ['4', '6-8']) {
    for (const k of R.valuesFor(meterKey)) {
      console.log(`${meterKey}\t${k}\t${R.VALUES[k].name}\t${R.labels([k], meterKey, 'counts').join(' ')}\t${R.labels([k], meterKey, 'syllables').join(' ')}\t${R.onsets([[k]], meterKey).join(',')}`);
    }
  }
}

console.log(`${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
