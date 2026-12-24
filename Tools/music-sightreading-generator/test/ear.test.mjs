// ear.test.mjs — the arithmetic of "Which did I play?" (WG20 c), pure Node, no port.
//
//   node Tools/music-sightreading-generator/test/ear.test.mjs   (npm run test:music-ear-core)
//
// Nobody has listened to this: the sound ships unheard and wants a person's ears. What this holds is
// the arithmetic of the round and of the sound.
//
//   The round: three patterns, each the meter's length, that differ by ear (their ONSET lists differ,
//   not their note names: a half note beside a quarter and a quarter rest is one sound on a wood
//   block), made independently and put in a random order, with an answer that is a random one of the
//   three. Over 3,000 rounds the answer is spread evenly over A, B and C, the next answer does not
//   depend on the last, and it does not depend on what the patterns hold (it is not the busiest, the
//   first made, the longest). A pool that cannot make three patterns that sound different says so.
//
//   The sound: with a fake AudioContext, every wood-block onset is at start + tick * the length of a
//   tick on the audio clock, to the microsecond, at 40, 90 and 200 beats a minute and in 6/8 (where a
//   click is an eighth); rests make no sound; a count-in measure of clicks comes first and is a
//   different kind of sound from the pattern; stop() silences what has not sounded; the timer only
//   reports, it never decides when a sound starts. Then each MUTANT re-runs the source with one
//   deliberate defect and the suite must notice.

import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const read = (f) => fs.readFileSync(path.join(here, '..', f), 'utf8');
function load(src, name) {
  const sandbox = { setInterval() { throw new Error('the test passes its own timer'); }, clearInterval() {} };
  sandbox.globalThis = sandbox;
  vm.runInNewContext(src, sandbox, { filename: name + '.js' });
  return sandbox[name];
}
const R = load(read('msrg-rhythm.js'), 'MsrgRhythm');

let passed = 0, failed = 0;
const ok = (cond, label) => {
  if (cond) { passed++; return true; }
  failed++; console.log('  FAIL ' + label); return false;
};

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

console.log('Music Sight-Reading Generator — Which did I play?');

/* ---------- the round ---------- */
const POOLS = {
  '4 all': ['4', R.valuesFor('4')],
  '3 old': ['3', ['quarter', 'eighthPair', 'half', 'quarterRest']],
  '2/4 eighths and rests (few patterns: one onset apart is allowed)': ['2', ['quarter', 'eighthPair', 'quarterRest'], 1],
  '6/8 all': ['6-8', R.valuesFor('6-8')],
  '6/8 dotted quarters, three eighths': ['6-8', ['dottedQuarter', 'eighths3']]
};
for (const [name, [meterKey, pool, minApart = 2]] of Object.entries(POOLS)) {
  for (const count of [1, 2]) {
    const rng = seeded(100 + count);
    let bad = '';
    for (let i = 0; i < 300 && !bad; i++) {
      const r = R.makeRound(meterKey, pool, count, rng);
      if (!r) { bad = 'no round'; break; }
      const m = R.meter(meterKey);
      if (r.patterns.length !== 3) bad = 'not three patterns';
      if (!(r.answer >= 0 && r.answer <= 2 && Number.isInteger(r.answer))) bad = 'answer ' + r.answer;
      const ons = r.patterns.map((p) => R.onsets(p, meterKey));
      r.patterns.forEach((p) => {
        if (p.length !== count) bad = 'a pattern has ' + p.length + ' measures';
        p.forEach((me) => { if (R.measureTicks(me) !== m.ticks) bad = 'a measure is not ' + m.ticks + ' ticks'; });
      });
      for (let a = 0; a < 3; a++) for (let b = a + 1; b < 3; b++) {
        if (ons[a].join() === ons[b].join()) bad = `patterns ${a} and ${b} sound the same: ${ons[a]}`;
        if (R.symmetricDifference(ons[a], ons[b]) < minApart) bad = `patterns ${a} and ${b} differ by one onset only`;
      }
      ons.forEach((o) => { if (o.length < minApart) bad = 'a pattern with fewer than ' + minApart + ' sounds'; });
    }
    ok(!bad, `${name}, ${count} measure(s): 300 rounds, three whole patterns that sound different ${bad}`);
  }
}
// the example the Operator named: a half note beside a quarter and a quarter rest is one sound
{
  const a = R.onsets([['half', 'quarter', 'quarterRest']], '4').join();
  const b = R.onsets([['half', 'quarterRest', 'quarter']], '4').join();
  const c = R.onsets([['half', 'half']], '4').join();
  ok(R.onsets([['half', 'quarterRest', 'quarterRest']], '4').join() === R.onsets([['quarter', 'quarterRest', 'quarterRest', 'quarterRest']], '4').join(), 'a half note and a quarter note, each followed by rests, sound the same');
  ok(a === c && a !== b, 'half + quarter + rest sounds exactly like half + half (hits at 0 and 8): never offered together; half + rest + quarter (0 and 12) is different');
  ok(R.onsets([['half', 'quarterRest', 'quarterRest']], '4').join() === '0', '... and a half note then two rests is one hit');
}
// a pool that cannot make three
ok(R.makeRound('4', ['quarter'], 1, seeded(1)) === null, 'quarter notes only cannot make three patterns that sound different: no round');
ok(R.makeRound('2', ['half'], 1, seeded(1)) === null, 'a lone half note in 2/4 cannot either');
ok(R.makeRound('4', ['quarter', 'quarterRest'], 1, seeded(1)) !== null, 'quarters and quarter rests can (16 sounds)');

/* ---------- 3,000 rounds: spread, no pattern, no tie to the content ---------- */
for (const [name, meterKey, pool, count] of [['4/4, everything, 1 measure', '4', R.valuesFor('4'), 1], ['4/4, everything, 2 measures', '4', R.valuesFor('4'), 2], ['6/8, everything, 2 measures', '6-8', R.valuesFor('6-8'), 2], ['3/4, old values, 1 measure', '3', ['quarter', 'eighthPair', 'half', 'quarterRest'], 1]]) {
  const rng = seeded(2024);
  const N = 3000;
  const answers = [];
  let busiest = 0, busiestN = 0, firstMade = 0, sumAns = 0, sumOther = 0, lastIsAns = 0, mostIsAns = 0;
  let dup = 0, close = 0;
  for (let i = 0; i < N; i++) {
    const r = R.makeRound(meterKey, pool, count, rng);
    answers.push(r.answer);
    const ons = r.patterns.map((p) => R.onsets(p, meterKey));
    const lens = ons.map((o) => o.length);
    const mx = Math.max(...lens);
    if (lens.filter((x) => x === mx).length === 1) { busiestN++; if (lens[r.answer] === mx) busiest++; }
    sumAns += lens[r.answer];
    sumOther += (lens.reduce((s, x) => s + x, 0) - lens[r.answer]) / 2;
    for (let a = 0; a < 3; a++) for (let b = a + 1; b < 3; b++) {
      if (ons[a].join() === ons[b].join()) dup++;
      if (R.symmetricDifference(ons[a], ons[b]) < 2) close++;
    }
  }
  const counts = [0, 0, 0];
  answers.forEach((a) => counts[a]++);
  const sigma = Math.sqrt(N * (1 / 3) * (2 / 3));
  ok(counts.every((c) => Math.abs(c - N / 3) < 4 * sigma), `${name}: ${N} rounds spread over A, B, C: ${counts.join(' / ')} (each within 4 sigma = ${Math.round(4 * sigma)} of ${N / 3})`);
  // the next answer does not depend on this one
  const trans = [[0, 0, 0], [0, 0, 0], [0, 0, 0]];
  for (let i = 1; i < N; i++) trans[answers[i - 1]][answers[i]]++;
  let tbad = '';
  trans.forEach((row, a) => { const n = row.reduce((s, x) => s + x, 0); const sg = Math.sqrt(n * (1 / 3) * (2 / 3)); row.forEach((c, b) => { if (Math.abs(c - n / 3) > 4.5 * sg) tbad += ` ${'ABC'[a]}->${'ABC'[b]}:${c}/${n}`; }); });
  ok(!tbad, `${name}: what follows A, B or C is spread evenly too (no alternating, no streaks) ${tbad}`);
  let same2 = 0;
  for (let i = 2; i < N; i++) if (answers[i] === answers[i - 2]) same2++;
  ok(Math.abs(same2 / (N - 2) - 1 / 3) < 0.04, `${name}: the answer two rounds back says nothing (${(same2 / (N - 2)).toFixed(3)} the same, 0.333 expected)`);
  let run = 1, longest = 1;
  for (let i = 1; i < N; i++) { run = answers[i] === answers[i - 1] ? run + 1 : 1; longest = Math.max(longest, run); }
  ok(longest <= 12, `${name}: the longest run of one letter is ${longest}`);
  // not tied to the content
  ok(busiestN > 500 && Math.abs(busiest / busiestN - 1 / 3) < 0.06, `${name}: the answer is the pattern with the most sounds about a third of the time (${busiest}/${busiestN})`);
  ok(Math.abs(sumAns - sumOther) / N < 0.2, `${name}: the answer has as many sounds as the others on average (${(sumAns / N).toFixed(2)} against ${(sumOther / N).toFixed(2)})`);
  ok(dup === 0 && close === 0, `${name}: in ${N} rounds no two patterns sounded the same (${dup}) or differed by one onset (${close})`);
  void firstMade; void lastIsAns; void mostIsAns;
}
// per session: the first 12 rounds of many sessions are not a fixed order or an alternation
{
  const firsts = {};
  for (let s = 0; s < 400; s++) {
    const rng = seeded(5000 + s);
    const seq = [];
    for (let i = 0; i < 6; i++) seq.push('ABC'[R.makeRound('4', R.valuesFor('4'), 1, rng).answer]);
    firsts[seq.join('')] = (firsts[seq.join('')] || 0) + 1;
  }
  const kinds = Object.keys(firsts).length;
  const top = Math.max(...Object.values(firsts));
  ok(kinds > 200 && top < 10, `400 sessions of 6 rounds: ${kinds} different answer orders, the most common ${top} times (not one order)`);
  const aaa = Object.keys(firsts).filter((k) => k === 'ABCABC' || k === 'ABABAB' || k === 'ACACAC').reduce((s, k) => s + firsts[k], 0);
  ok(aaa < 8, `400 sessions: a fixed rotation (ABCABC, ABABAB, ACACAC) came up ${aaa} times`);
}

/* ---------- the sound ---------- */
function fakeContext() {
  const made = [];
  const param = (log) => ({ setValueAtTime(v, t) { log.push(['set', v, t]); }, exponentialRampToValueAtTime(v, t) { log.push(['ramp', v, t]); } });
  const ctx = {
    currentTime: 0, state: 'running', destination: { name: 'destination' }, made,
    createOscillator() {
      const o = { kind: 'osc', type: null, freqLog: [], startAt: null, stopAt: [], disconnected: 0 };
      o.frequency = param(o.freqLog); o.connect = () => {}; o.disconnect = () => { o.disconnected++; };
      o.start = (t) => { o.startAt = t; }; o.stop = (t) => { o.stopAt.push(t); };
      made.push(o); return o;
    },
    createGain() {
      const g = { kind: 'gain', gainLog: [], disconnected: 0 };
      g.gain = param(g.gainLog); g.connect = () => {}; g.disconnect = () => { g.disconnected++; };
      made.push(g); return g;
    }
  };
  return ctx;
}
function fakeTimer() {
  const t = { fn: null, cleared: 0, set: 0 };
  t.setTimer = (fn) => { t.fn = fn; t.set++; return 7; };
  t.clearTimer = (id) => { if (id === 7) { t.cleared++; t.fn = null; } };
  return t;
}

function suite(A, label, mutant) {
  const results = [];
  const check = (cond, what) => { results.push([!!cond, `${label}: ${what}`]); };
  const near5ms = (a, b) => Math.abs(a - b) < 0.005;

  for (const [meterKey, measures] of [['4', [['quarter', 'eighthPair', 'half'], ['sixteenths4', 'dottedEighthSixteenth', 'quarterRest', 'quarter']]], ['6-8', [['eighths3', 'dottedQuarter'], ['quarterEighth', 'eighthRest', 'eighthPair']]], ['3', [['half', 'quarterRest'], ['dottedHalf']]]]) {
    const m = R.meter(meterKey);
    const ticks = R.onsets(measures, meterKey);
    for (const bpm of [40, 90, 200]) {
      const ctx = fakeContext();
      ctx.currentTime = 5;
      const tm = fakeTimer();
      const events = { counts: [], pattern: 0, end: 0 };
      const p = A.playRhythm(ctx, ticks, bpm, {
        clicks: m.clicks, clickTicks: m.clickTicks, accents: m.accents, totalTicks: m.ticks * measures.length,
        setTimer: tm.setTimer, clearTimer: tm.clearTimer,
        onCount: (k) => events.counts.push(k), onPattern: () => { events.pattern++; }, onEnd: () => { events.end++; }
      });
      const tickSec = 60 / bpm / m.clickTicks;
      const oscs = ctx.made.filter((x) => x.kind === 'osc');
      const clicks = oscs.filter((o) => o.type === 'sine');
      const hits = oscs.filter((o) => o.type !== 'sine');
      const t0 = clicks.length ? clicks[0].startAt : 0;
      const start = p.startTime();
      const tag = `${meterKey === '6-8' ? '6/8' : meterKey + '/4'} at ${bpm}`;
      check(near5ms(t0, 5.1), `${tag}: the count-in starts just after Play on the audio clock (${t0})`);
      check(clicks.length === m.clicks, `${tag}: the count-in is ${m.clicks} clicks (got ${clicks.length})`);
      check(clicks.every((c, i) => near5ms(c.startAt, t0 + i * m.clickTicks * tickSec)), `${tag}: the count-in clicks are ${m.clickTicks * tickSec} s apart`);
      check(near5ms(start, t0 + m.clicks * m.clickTicks * tickSec), `${tag}: the pattern starts one count-in measure after the first click`);
      check(hits.length === ticks.length, `${tag}: one wood-block hit for each onset, none for a rest (${hits.length} for ${ticks.length})`);
      const order = hits.map((h) => h.startAt).sort((a, b) => a - b);
      check(ticks.every((tk, i) => near5ms(order[i], start + tk * tickSec)), `${tag}: every onset is at start + tick x ${tickSec.toFixed(4)} s, to within 5 ms`);
      check(ticks.every((tk, i) => Math.abs(order[i] - (start + tk * tickSec)) < 1e-9), `${tag}: and in fact to the audio clock's own precision`);
      check(hits.every((h) => h.type === 'triangle') && clicks.every((c) => c.type === 'sine'), `${tag}: the count-in is a sine click, the pattern a triangle wood block: told apart by sound`);
      const f = (o) => o.freqLog[0][1];
      check(Math.min(...clicks.map(f)) > Math.max(...hits.map(f)), `${tag}: the clicks are higher than the wood block`);
      const accentF = clicks.map(f);
      check(accentF.every((fr, i) => (m.accents.indexOf(i) !== -1) === (fr === Math.max(...accentF))), `${tag}: the count-in's higher clicks are the accents (${m.accents.map((a) => a + 1)})`);
      // nothing was waiting on the timer
      check(tm.set === 1, `${tag}: one timer, only for reporting`);
      // the timer reports the count-in, the start and the end
      ctx.currentTime = t0 + 0.001; p.tick();
      check(events.counts.join() === '0', `${tag}: the page hears count-in click 1 once its time has come`);
      ctx.currentTime = start - 0.001; p.tick();
      check(events.counts.length === m.clicks && events.pattern === 0, `${tag}: all clicks reported, the pattern not begun a moment early`);
      ctx.currentTime = start + 0.001; p.tick();
      check(events.pattern === 1, `${tag}: the page hears the pattern begin`);
      check(p.running() && events.end === 0, `${tag}: still playing`);
      ctx.currentTime = start + m.ticks * measures.length * tickSec + 0.2; p.tick();
      check(events.end === 1 && !p.running() && tm.cleared === 1, `${tag}: it ends, once, and clears its timer`);
      ctx.currentTime += 5; p.tick();
      check(events.end === 1, `${tag}: and says nothing more`);
    }
  }

  // stop silences what has not sounded and nothing starts after
  {
    const ctx = fakeContext(); const tm = fakeTimer(); let stopped = '';
    const p = A.playRhythm(ctx, [0, 4, 8, 12], 90, { setTimer: tm.setTimer, clearTimer: tm.clearTimer, onStop: (r) => { stopped = r; } });
    const before = ctx.made.length;
    p.stop('Stopped.');
    check(!p.running() && tm.cleared === 1 && stopped === 'Stopped.', 'stop(): stops, clears the timer, says why');
    check(ctx.made.filter((x) => x.kind === 'osc').every((o) => o.stopAt.indexOf(0) !== -1) && ctx.made.filter((x) => x.kind === 'gain').every((g) => g.disconnected >= 1), 'stop(): every sound still waiting is silenced (stopped at 0, gain disconnected)');
    ctx.currentTime = 99; p.tick();
    check(ctx.made.length === before, 'stop(): nothing is made after it');
    p.stop('again');
    check(stopped === 'Stopped.', 'stop() twice is harmless');
  }
  // restarting cleanly: a second player does not leave the first one's sounds
  {
    const ctx = fakeContext(); const tm = fakeTimer();
    const a = A.playRhythm(ctx, [0, 4], 90, { setTimer: tm.setTimer, clearTimer: tm.clearTimer });
    const firstSounds = ctx.made.filter((x) => x.kind === 'osc').slice();
    ctx.currentTime = 0.5;
    a.stop('Restarted');
    const b = A.playRhythm(ctx, [0, 4], 90, { setTimer: tm.setTimer, clearTimer: tm.clearTimer });
    check(firstSounds.every((o) => o.stopAt.indexOf(0) !== -1), 'a restart silences the first run before the second starts');
    check(b.startTime() > a.startTime() && b.running() && !a.running(), 'and the second starts afresh from the clock');
  }
  // an empty pattern, a count-in off
  {
    const ctx = fakeContext(); const tm = fakeTimer();
    const p = A.playRhythm(ctx, [], 90, { setTimer: tm.setTimer, clearTimer: tm.clearTimer, countIn: false, totalTicks: 16 });
    check(ctx.made.length === 0 && p.running(), 'no onsets and no count-in: no sound is made');
    const q = A.playRhythm(fakeContext(), [{ tick: 0, rest: true }, { tick: 4 }, 8], 90, { setTimer: tm.setTimer, clearTimer: tm.clearTimer, countIn: false });
    check(q.scheduled().length === 2, 'a rest in the list is silent');
  }
  // nothing happens at load: the module makes no context
  check(typeof A.audioContext === 'function' && A.WOOD && A.WOOD.dur < 0.15, 'a wood-block hit is short: it has no length to compare');
  void mutant;
  return results;
}

const SRC = read('msrg-audio.js');
const A = load(SRC, 'MsrgAudio');
for (const [okk, what] of suite(A, 'real', null)) ok(okk, what);

/* ---------- mutants: each re-runs the source with one defect; the suite must notice ---------- */
const MUTANTS = [
  ['an onset 10 ms late', 'ticks.forEach(function (tk) { nodes.push(wood(ctx, dest, start + tk * tickSec)); });', 'ticks.forEach(function (tk) { nodes.push(wood(ctx, dest, start + tk * tickSec + 0.01)); });'],
  ['tick length from the quarter in 6/8', 'var tickSec = 60 / bpm / clickTicks;', 'var tickSec = 60 / bpm / 4;'],
  ['no count-in', 'var lead = countIn ? clicks : 0;', 'var lead = 0;'],
  ['the count-in clicks all accented', 'accents.indexOf(i) !== -1', 'true'],
  ['a rest plays', "return typeof x === 'number' ? x : (x && !x.rest ? x.tick : null);", "return typeof x === 'number' ? x : (x ? x.tick : null);"],
  ['the wood block a sine like the click', "type: 'triangle', f0: 900", "type: 'sine', f0: 900"],
  ['stop() leaves the sounds', "try { n.osc.stop(0); } catch (e) { /* already stopped */ }\n        });\n        nodes = [];\n        onStop(reason);", "});\n        nodes = [];\n        onStop(reason);"],
  ['the pattern starts with the count-in', 'var start = t0 + lead * clickTicks * tickSec;', 'var start = t0;']
];
for (const [name, from, to] of MUTANTS) {
  if (SRC.indexOf(from) === -1) { ok(false, `mutant "${name}": the source text it changes was not found`); continue; }
  const A2 = load(SRC.replace(from, to), 'MsrgAudio');
  let caught = false;
  try { caught = suite(A2, 'mutant', name).some(([okk]) => !okk); } catch (e) { caught = true; }
  ok(caught, `mutant "${name}" is caught`);
}
// the rhythm side too: a round that offers two patterns with the same onsets
{
  const RSRC = read('msrg-rhythm.js');
  const from = 'var apart = made.every(function (x) { return symmetricDifference(x.onsets, o) >= (strict ? 2 : 1); });';
  ok(RSRC.indexOf(from) !== -1, 'the round has its distinctness check');
  const R2 = load(RSRC.replace(from, 'var apart = true;'), 'MsrgRhythm');
  let dup = 0;
  const rng = seeded(3);
  for (let i = 0; i < 300; i++) { const r = R2.makeRound('2', ['quarter', 'quarterRest', 'half'], 1, rng); if (r) { const o = r.patterns.map((p) => R.onsets(p, '2').join()); if (new Set(o).size < 3) dup++; } }
  ok(dup > 0, `mutant "no distinctness check" offers patterns that sound the same (${dup} of 300 rounds), which this suite checks for`);
  const from2 = 'answer: Math.floor(rng() * 3)';
  ok(RSRC.indexOf(from2) !== -1, 'the answer is a random one of three');
  const R3 = load(RSRC.replace(from2, 'answer: 0'), 'MsrgRhythm');
  const r3 = R3.makeRound('4', R3.valuesFor('4'), 1, seeded(9));
  ok(r3.answer === 0, 'mutant "answer always A" is what the spread check above would catch');
}

console.log(`${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
