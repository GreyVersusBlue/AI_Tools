// drr-core.test.mjs — the pure half of 158 Debate & Speech Round Runner (WE04): the five formats and the round engine.
//
//   node Tools/debate-round-runner/test/drr-core.test.mjs   (npm run test:drr-core)
//
// Pins: the speech order, side and time of every format, sides that alternate, the two sides' speaking time level, the prep
// banks; the clock on a pinned time (a tab that sleeps for ten minutes, a pause, Back and Next in the middle of a speech, a
// prep that runs while a speech is paused, a bank that never goes below zero, one clock at a time); the warning announced
// once; a reload in the middle of a speech and in the middle of a prep, and one after time ran out; the names a round
// shows; and that nothing here declares a winner or counts a vote. No browser.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const SITE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const load = () => {
  const c = {}; vm.createContext(c);
  for (const f of ['_shared/countdown.js', 'Tools/debate-round-runner/drr-formats.js', 'Tools/debate-round-runner/drr-core.js']) vm.runInContext(fs.readFileSync(path.join(SITE, f), 'utf8'), c);
  return c;
};
const C = load();
const { DrrCore: D, DrrFormats: F, Countdown: CD } = C;

let passed = 0, failed = 0;
const ok = (c, m) => { if (c) { passed++; return true; } failed++; console.log('  FAIL ' + m); return false; };
const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), `${m} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);
const S = 1000;
const T = 1_800_000_000_000;

// ---- the formats ----
eq(F.FORMATS.map(f => f.id), ['ld', 'pf', 'corners', 'impromptu', 'pitch'], 'five formats, in menu order');
eq(F.FORMATS.map(f => f.name), ['Classroom Lincoln-Douglas', 'Public-forum-lite', 'Four-corners debate', 'Impromptu speech', 'Elevator pitch'], 'their names');
ok(F.FORMATS.every(f => f.adaptedFrom && f.blurb && f.topicLabel), 'every format says what it is adapted from, and has a blurb and a topic label');
ok(F.FORMATS.every(f => !/official|league|nsda|ndca/i.test(f.name + ' ' + f.blurb)), 'no format name or blurb claims to be an official league rule set');
ok(F.byId('nope') === null && F.byId('ld').id === 'ld', 'byId');
ok(!/winner|wins|vote|tally|judge|score/i.test(JSON.stringify(F.FORMATS)), 'no format data names a winner, a vote, a tally or a score');
ok(Object.keys(D).every(k => !/win|vote|tally|score/i.test(k)), 'the core has no function that declares a winner or counts a vote');

const rows = (id, setup = {}) => D.speeches(id, setup).map(s => [s.kind, s.label, s.seconds, s.sides.join('+')]);
eq(rows('ld'), [
  ['speech', 'Affirmative constructive', 240, 'Aff'], ['cx', 'Neg questions Aff', 120, 'Neg'], ['speech', 'Negative constructive', 300, 'Neg'],
  ['cx', 'Aff questions Neg', 120, 'Aff'], ['speech', 'First Affirmative rebuttal', 180, 'Aff'], ['speech', 'Negative rebuttal', 240, 'Neg'],
  ['speech', 'Second Affirmative rebuttal', 120, 'Aff']], 'Lincoln-Douglas: the order, the times and who is up');
eq(rows('pf').map(r => [r[1], r[2], r[3]]), [
  ['Pro constructive', 180, 'Pro'], ['Con constructive', 180, 'Con'], ['Crossfire: first speakers', 120, 'Pro+Con'],
  ['Pro rebuttal', 180, 'Pro'], ['Con rebuttal', 180, 'Con'], ['Crossfire: second speakers', 120, 'Pro+Con'],
  ['Pro summary', 120, 'Pro'], ['Con summary', 120, 'Con'], ['Grand crossfire: all four', 120, 'Pro+Con'],
  ['Pro final focus', 60, 'Pro'], ['Con final focus', 60, 'Con']], 'public-forum-lite: the order, the times and who is up');
eq(rows('corners').map(r => [r[1], r[2], r[3]]).slice(0, 2), [['Corners confer', 180, 'Strongly agree+Agree+Disagree+Strongly disagree'], ['States its case', 60, 'Strongly agree']], 'four corners opens with the conference, then the first corner');
eq(D.speeches('corners', {}).map(s => s.sides.length === 1 ? s.sides[0] : 'all'), ['all', 'Strongly agree', 'Strongly disagree', 'Agree', 'Disagree', 'Agree', 'Disagree', 'Strongly agree', 'Strongly disagree', 'all'], 'four corners: the corners speak in an alternating order, and answer in the pairs reversed, so the last corner of round one opens neither');
eq(D.speeches('corners', {}).map(s => s.seconds), [180, 60, 60, 60, 60, 45, 45, 45, 45, 60], 'four corners: the times');
eq(D.speeches('impromptu', { count: 2 }).map(s => [s.label, s.seconds, s.who]), [['Think time', 60, 'Speaker 1'], ['Speech', 120, 'Speaker 1'], ['Think time', 60, 'Speaker 2'], ['Speech', 120, 'Speaker 2']], 'impromptu: think then speak, once for every speaker');
eq(D.speeches('pitch', { speakers: ['Ana', 'Ben', 'Cy'] }).map(s => [s.label, s.seconds, s.who]).slice(0, 4), [['Pitch', 60, 'Ana'], ['Questions from the class', 30, 'Ana'], ['Pitch', 60, 'Ben'], ['Questions from the class', 30, 'Ben']], 'elevator pitch: a pitch and its questions for each speaker in the order typed');
eq(D.speeches('pitch', { speakers: ['Ana', 'Ben', 'Cy'] }).length, 6, 'one pair of blocks for each of three speakers');

// sides alternate: the speeches (not the questions) of a two-sided round go Aff, Neg, Aff, Neg ...; four corners alternate agree and disagree
for (const id of ['ld', 'pf']) {
  const seq = F.byId(id).speeches.filter(s => s.kind === 'speech').map(s => s.side);
  ok(seq.every((s, i) => i === 0 || s !== seq[i - 1]), id + ': no side gives two speeches in a row');
  eq(seq[0], F.byId(id).sides[0], id + ': the first side opens');
  const tot = D.speakingSeconds(id);
  const [a, b] = F.byId(id).sides;
  ok(tot[a] === tot[b] && tot[a] > 0, `${id}: each side speaks the same time (${tot[a]} s and ${tot[b]} s)`);
}
{
  const agree = new Set(['Strongly agree', 'Agree']);
  const cs = F.byId('corners').speeches.filter(s => s.kind === 'speech');
  const first = cs.slice(0, 4).map(s => agree.has(s.side)), second = cs.slice(4).map(s => agree.has(s.side));
  const all8 = first.concat(second);
  ok(all8.every((v, i) => i === 0 || v !== all8[i - 1]), 'four corners: agree-side and disagree-side corners alternate through all eight turns');
  eq(new Set(cs.slice(0, 4).map(s => s.side)).size, 4, 'every corner states its case once');
  eq(new Set(cs.slice(4).map(s => s.side)).size, 4, 'every corner answers once');
  const t = D.speakingSeconds('corners');
  ok(Object.values(t).every(v => v === 105), 'every corner speaks 105 s');
}
eq(F.byId('ld').prepSeconds, 180, 'LD prep is 3:00 a side'); eq(F.byId('pf').prepSeconds, 120, 'PF-lite prep is 2:00 a team');
ok(F.byId('corners').prepSeconds === 0 && F.byId('impromptu').prepSeconds === 0 && F.byId('pitch').prepSeconds === 0, 'the formats with no bank say 0');
ok(F.FORMATS.every(f => (f.speeches || f.perSpeaker).every(s => Number.isInteger(s.seconds) && s.seconds > 0 && s.seconds <= 600)), 'every time is whole seconds, 1 to 600');
ok(F.byId('pf').speeches.every(s => s.speaker === undefined || s.speaker < F.byId('pf').speakersPerSide), 'every speaker index is inside the team');

// ---- names ----
{
  const sp = D.speeches('ld', { names: { Aff: ['Maya'], Neg: ['Jo'] } });
  eq(sp.map(s => s.who), ['Maya (Aff)', 'Jo (Neg) asks, Maya answers', 'Jo (Neg)', 'Maya (Aff) asks, Jo answers', 'Maya (Aff)', 'Jo (Neg)', 'Maya (Aff)'], 'LD with names: who is up, who asks');
  eq(D.speeches('ld', {}).map(s => s.who).slice(0, 2), ['Aff', 'Neg asks, Aff answers'], 'LD with no names: the side');
  const pf = D.speeches('pf', { names: { Pro: ['Ana', 'Bo'], Con: ['Cy'] } });
  eq([pf[0].who, pf[2].who, pf[3].who, pf[5].who, pf[8].who, pf[9].who, pf[10].who], ['Ana (Pro)', 'Ana and Cy', 'Bo (Pro)', 'Bo and Con speaker 2', 'All four speakers', 'Bo (Pro)', 'Con speaker 2'], 'PF with names and one missing: the speaker index, crossfire pairs, the gap named');
  const long = 'x'.repeat(100);
  eq(D.cleanSetup({ formatId: 'ld', names: { Aff: [long, 'extra'] } }).names.Aff[0].length, 60, 'a name is cut at 60 characters, and extra names are dropped');
  eq(D.cleanSetup({ formatId: 'zzz' }).formatId, 'pf', 'an unknown format falls back to the default');
  eq(D.cleanSetup({ formatId: 'impromptu', speakers: ['', ' Ana ', 'Bo'], count: 99 }).speakers, ['Ana', 'Bo'], 'blank speaker lines are dropped and names trimmed');
  eq(D.cleanSetup({ formatId: 'impromptu', count: 99 }).count, 3, 'a count out of range falls back');
}

// ---- the clock, on a pinned time ----
const mk = (id = 'ld', setup = {}) => D.create({ formatId: id, ...setup }, T);
{
  const r = mk();
  eq([r.i, D.speechLeftMs(r, T), D.speechRunning(r), D.prepLeftMs(r, 'Aff', T), D.prepLeftMs(r, 'Neg', T)], [0, 240 * S, false, 180 * S, 180 * S], 'a new round: speech 1 of the format, stopped, both banks full');
  D.startSpeech(r, T);
  ok(D.speechRunning(r) && D.speechLeftMs(r, T + 10 * S) === 230 * S, 'running: 10 s later, 230 s left');
  eq(D.tick(r, T + 10 * S), [], 'no event on an ordinary tick');
  // a tab that sleeps ten minutes: one tick afterwards says time is up once, and nothing goes below zero
  const ev = D.tick(r, T + 600 * S);
  eq(ev.map(e => e.type), ['over'], 'a tab asleep past the end: time up announced, and the skipped warning is not replayed late');
  ok(ev.filter(e => e.type === 'over').length === 1 && !D.speechRunning(r) && D.speechDone(r) && D.speechLeftMs(r, T + 700 * S) === 0, 'time up once, stopped, nothing left, never negative');
  eq(D.tick(r, T + 601 * S), [], 'and no second time-up on the next tick');
}
{
  // the warning: 30 s on a 240 s speech, announced once
  const r = mk(); D.startSpeech(r, T);
  eq(D.tick(r, T + 209 * S), [], '31 s left: no warning'); 
  eq(D.tick(r, T + 210 * S).map(e => e.type), ['warn'], '30 s left: the warning, once');
  ok(D.inWarning(r, T + 215 * S), 'in warning while the last 30 s run');
  eq(D.tick(r, T + 211 * S), [], 'not again');
  eq(D.tick(r, T + 240 * S).map(e => e.type), ['over'], 'then time up');
  ok(!D.inWarning(r, T + 241 * S), 'a finished speech is no longer "in warning"');
  eq([D.warnMs(240 * S), D.warnMs(90 * S), D.warnMs(60 * S), D.warnMs(45 * S), D.warnMs(30 * S)], [30 * S, 30 * S, 20 * S, 15 * S, 10 * S], 'the warning is 30 s, or a third of a short speech');
}
{
  // pause: the clock stops and resumes where it stopped
  const r = mk(); D.startSpeech(r, T);
  D.pauseSpeech(r, T + 100 * S);
  eq([D.speechRunning(r), D.speechLeftMs(r, T + 100 * S), D.speechLeftMs(r, T + 500 * S)], [false, 140 * S, 140 * S], 'paused at 100 s: 140 s left, and still 140 s much later');
  D.toggleSpeech(r, T + 500 * S);
  eq(D.speechLeftMs(r, T + 530 * S), 110 * S, 'resumed: 30 s later, 110 s left');
  D.resetSpeech(r, T + 531 * S);
  eq([D.speechRunning(r), D.speechLeftMs(r, T + 531 * S), r.warned, r.over], [false, 240 * S, -1, -1], 'reset: the full length, stopped, the announcements cleared');
}
{
  // Back and Next in the middle of a speech
  const r = mk(); D.startSpeech(r, T);
  ok(D.next(r, T + 60 * S), 'Next works mid-speech');
  eq([r.i, D.current(r).label, D.speechRunning(r), D.speechLeftMs(r, T + 60 * S)], [1, 'Neg questions Aff', false, 120 * S], 'Next lands on the next speech, stopped, at its full length');
  D.startSpeech(r, T + 70 * S);
  ok(D.back(r, T + 100 * S), 'Back works mid-speech');
  eq([r.i, D.current(r).label, D.speechRunning(r), D.speechLeftMs(r, T + 100 * S)], [0, 'Affirmative constructive', false, 240 * S], 'Back lands on the one before, stopped, at its full length');
  ok(!D.back(r, T), 'Back at the first speech does nothing');
  eq(D.upNext(r).label, 'Neg questions Aff', 'the next speech is named');
  while (D.next(r, T)) { /* to the end */ }
  ok(D.isLast(r) && r.i === 6 && D.upNext(r) === null && !D.next(r, T), 'Next stops at the last speech and there is no one after it');
}
{
  // prep draws from the bank, and never below zero
  const r = mk();
  ok(D.startPrep(r, 'Aff', T), 'Aff starts prep');
  eq(D.prepRunning(r), 'Aff', 'it is running');
  ok(D.startPrep(r, 'Neg', T + 50 * S) && D.prepRunning(r) === 'Neg', 'starting Neg\'s prep stops Aff\'s: one prep at a time');
  eq([D.prepLeftMs(r, 'Aff', T + 50 * S), D.prepLeftMs(r, 'Aff', T + 900 * S)], [130 * S, 130 * S], 'Aff drew exactly the 50 s it ran and keeps 130 s');
  D.stopPrep(r, T + 80 * S);
  eq(D.prepLeftMs(r, 'Neg', T + 80 * S), 150 * S, 'Neg drew 30 s');
  ok(!D.startPrep(r, 'Zed', T), 'a side that is not in the round cannot start prep');
  // run Aff's bank dry through a long sleep
  D.startPrep(r, 'Aff', T + 100 * S);
  const ev = D.tick(r, T + 100 * S + 999 * S);
  eq(ev, [{ type: 'prepEnd', side: 'Aff' }], 'the bank runs out and says so once');
  eq([D.prepLeftMs(r, 'Aff', T + 5000 * S), D.prepRunning(r)], [0, ''], 'the bank is 0, not negative, and nothing runs');
  ok(!D.startPrep(r, 'Aff', T + 5000 * S), 'an empty bank cannot start');
  ok(['Aff', 'Neg'].every(s => r.prep[s].leftMs >= 0 && D.prepLeftMs(r, s, T + 1e7) >= 0), 'no bank is ever below 0');
  ok(!D.togglePrep(r, 'Aff', T + 5001 * S), 'toggling an empty bank does not start it');
  ok(D.togglePrep(r, 'Neg', T + 5002 * S) && !D.togglePrep(r, 'Neg', T + 5010 * S), 'toggling Neg starts it and then stops it');
  eq(D.prepLeftMs(r, 'Neg', T + 5010 * S), 142 * S, 'with 8 s drawn');
}
{
  // prep while a speech is paused: the speech keeps what it had
  const r = mk(); D.startSpeech(r, T); D.pauseSpeech(r, T + 40 * S);
  ok(D.startPrep(r, 'Neg', T + 60 * S), 'prep starts while a speech is paused');
  eq([D.speechRunning(r), D.speechLeftMs(r, T + 60 * S), D.speechLeftMs(r, T + 160 * S)], [false, 200 * S, 200 * S], 'the paused speech holds its 200 s through the prep');
  D.stopPrep(r, T + 100 * S);
  eq([D.prepLeftMs(r, 'Neg', T + 100 * S), D.speechLeftMs(r, T + 100 * S), r.i], [140 * S, 200 * S, 0], 'prep drew 40 s; the speech still has 200 s and is still the first one');
  // starting a prep during a running speech pauses the speech where it was; starting the speech stops the prep
  D.startSpeech(r, T + 200 * S);
  D.startPrep(r, 'Aff', T + 230 * S);
  eq([D.speechRunning(r), D.speechLeftMs(r, T + 300 * S), D.prepRunning(r)], [false, 170 * S, 'Aff'], 'a prep started mid-speech pauses the speech at 170 s');
  D.startSpeech(r, T + 260 * S);
  eq([D.prepRunning(r), D.prepLeftMs(r, 'Aff', T + 260 * S), D.speechRunning(r)], ['', 150 * S, true], 'starting the speech stops the prep after 30 s drawn');
  // Next while a prep runs stops it and keeps the draw
  D.startPrep(r, 'Aff', T + 270 * S); D.next(r, T + 290 * S);
  eq([D.prepRunning(r), D.prepLeftMs(r, 'Aff', T + 290 * S), r.i], ['', 130 * S, 1], 'Next stops a running prep and the bank keeps what it has left');
}
{
  // no prep bank in a format without one
  const r = mk('corners');
  eq([D.hasPrep(r), Object.keys(r.prep), D.startPrep(r, 'Agree', T)], [false, [], false], 'four corners has no prep bank and prep does not start');
  ok(D.hasPrep(mk('ld')) && D.hasPrep(mk('pf')) && !D.hasPrep(mk('impromptu')) && !D.hasPrep(mk('pitch')), 'banks in LD and PF-lite only');
  eq(Object.keys(mk('pf').prep), ['Pro', 'Con'], 'PF-lite: a bank for each team');
}

// a speech visited again warns again
{
  const r = mk(); D.startSpeech(r, T);
  eq(D.tick(r, T + 215 * S).map(e => e.type), ['warn'], 'first visit: the warning');
  D.next(r, T + 216 * S); D.back(r, T + 217 * S); D.startSpeech(r, T + 218 * S);
  eq([r.warned, r.over], [-1, -1], 'Back to a speech clears what was announced for it');
  eq(D.tick(r, T + 218 * S + 215 * S).map(e => e.type), ['warn'], 'and the repeated speech warns again');
}

// ---- a reload ----
{
  const r = mk('pf', { names: { Pro: ['Ana', 'Bo'], Con: ['Cy', 'Di'] }, topic: 'Resolved: homework should be optional.' });
  D.startSpeech(r, T); D.pauseSpeech(r, T + 20 * S); D.next(r, T + 20 * S); D.startSpeech(r, T + 30 * S);
  const saved = JSON.parse(JSON.stringify(D.serialize(r)));
  // reloaded 50 s later, in the middle of the second speech (180 s): 130 s left and still running
  const q = D.restore(saved, T + 80 * S);
  eq([q.i, q.formatId, q.topic, q.names.Con[1]], [1, 'pf', 'Resolved: homework should be optional.', 'Di'], 'the round comes back: its place, format, topic and names');
  ok(D.speechRunning(q) && D.speechLeftMs(q, T + 80 * S) === 130 * S, 'a reload mid-speech: the clock kept running, 130 s left');
  eq(D.tick(q, T + 81 * S), [], 'nothing is announced for the reload');
  eq([D.prepLeftMs(q, 'Pro', T), D.prepLeftMs(q, 'Con', T)], [120 * S, 120 * S], 'the banks come back full');
  // mid-prep
  const r2 = mk('ld'); D.startPrep(r2, 'Neg', T + 10 * S);
  const q2 = D.restore(JSON.parse(JSON.stringify(D.serialize(r2))), T + 70 * S);
  eq([D.prepRunning(q2), D.prepLeftMs(q2, 'Neg', T + 70 * S), D.prepLeftMs(q2, 'Aff', T + 70 * S), D.speechRunning(q2)], ['Neg', 120 * S, 180 * S, false], 'a reload mid-prep: Neg\'s bank kept drawing (60 s gone), Aff\'s is whole');
  // after time ran out while the page was closed
  const r3 = mk(); D.startSpeech(r3, T);
  const q3 = D.restore(JSON.parse(JSON.stringify(D.serialize(r3))), T + 400 * S);
  ok(D.speechDone(q3) && !D.speechRunning(q3) && D.speechLeftMs(q3, T + 400 * S) === 0, 'a speech that ended while the page was closed comes back finished');
  eq(D.tick(q3, T + 401 * S), [], 'and does not ring late');
  const r4 = mk(); D.startPrep(r4, 'Aff', T);
  const q4 = D.restore(JSON.parse(JSON.stringify(D.serialize(r4))), T + 900 * S);
  eq([D.prepLeftMs(q4, 'Aff', T + 900 * S), D.prepRunning(q4)], [0, ''], 'a prep that ran out while closed is 0, never negative, and not running');
  // the warning already given is not given again after a reload inside it
  const r5 = mk(); D.startSpeech(r5, T); D.tick(r5, T + 215 * S);
  const q5 = D.restore(JSON.parse(JSON.stringify(D.serialize(r5))), T + 220 * S);
  eq(D.tick(q5, T + 221 * S), [], 'a reload inside the last 30 s does not warn again');
  // damaged saves
  eq([D.restore(null, T), D.restore('x', T), D.restore({ v: 2 }, T), D.restore({ v: 1, formatId: 'nope' }, T)], [null, null, null, null], 'junk is not a round');
  const q6 = D.restore({ v: 1, formatId: 'ld', i: 99, speech: { totalMs: 5, endAt: 0, leftMs: 5 }, prep: { Aff: { totalMs: 1, endAt: 0, leftMs: -5 } }, names: 5 }, T);
  eq([q6.i, D.speechLeftMs(q6, T), D.prepLeftMs(q6, 'Aff', T)], [0, 240 * S, 180 * S], 'a bad index, a clock of the wrong length and a bad bank are set right');
  const both = D.serialize(mk()); both.speech = { totalMs: 240 * S, endAt: T + 100 * S, leftMs: 0 }; both.prep.Aff = { totalMs: 180 * S, endAt: T + 50 * S, leftMs: 0 };
  const q7 = D.restore(both, T);
  ok(!(D.speechRunning(q7) && D.prepRunning(q7)), 'a save with two clocks running comes back with one');
}
// the saved shape holds what the page stores for the reload, and nothing about how anyone did
{
  const r = mk('pf', { names: { Pro: ['Ana'], Con: ['Cy'] } });
  eq(Object.keys(D.serialize(r)).sort(), ['formatId', 'i', 'names', 'open', 'over', 'prep', 'speech', 'topic', 'v', 'warned'], 'a saved round holds the format, topic, names, place and clocks only');
}
eq(D.say(180 * S), '3 minutes', 'say: minutes'); eq(D.say(75 * S), '1 minute 15 seconds', 'say: both'); eq(D.say(30 * S), '30 seconds', 'say: seconds');
eq([D.fmtTime(240 * S), D.fmtTime(1), D.fmtTime(0)], ['4:00', '0:01', '0:00'], 'times are m:ss and round up while any time is left');
ok(typeof CD.create === 'function', 'the clock maths is Countdown\'s');

console.log(`drr-core: ${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
