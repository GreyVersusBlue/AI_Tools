// ss-queue.test.mjs — 084's speaking queue, pure (G21 part A, AI-240).
//
//   node Tools/socratic-seminar-prep-organizer/test/ss-queue.test.mjs   (npm run test:seminar-queue-core)
//
// The queue is the seminar's speaking order, or its inner circle in a fishbowl; it goes round; a name
// comes only from the roster; nothing is written to the record. Exits 1 on any failure.
import fs from 'node:fs';
import '../ss-queue.js';

const { SSQueue } = globalThis;

let passed = 0, failed = 0;
const eq = (a, b, label) => {
  if (JSON.stringify(a) === JSON.stringify(b)) { passed++; return; }
  failed++; console.log(`  FAIL ${label} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);
};

const freeze = o => { if (o && typeof o === 'object') { Object.values(o).forEach(freeze); Object.freeze(o); } return o; };
const NAMES = { a: 'Ava', b: 'Ben', c: 'Cy', d: 'Dee', e: 'Eli' };
const doc = over => freeze(Object.assign({
  roster: Object.keys(NAMES).map(id => ({ id, name: NAMES[id] })),
  order: ['c', 'a', 'e', 'b', 'd'],
  fishbowl: false,
  groups: {},
  tallies: { c: { c: 2, b: 1, e: 0 } }
}, over));
const ids = (d, cur) => SSQueue.queueView(d, cur).map(s => s.id);
const current = (d, cur) => SSQueue.queueView(d, cur).filter(s => s.current).map(s => s.id);

/* plain */
const plain = doc();
eq(ids(plain), ['c', 'a', 'e', 'b', 'd'], 'plain: the speaking order');
eq(current(plain), ['c'], 'with no current speaker the first is current');
eq(current(plain, 'e'), ['e'], 'the current speaker is marked, and only them');
eq(SSQueue.queueView(plain)[0], { id: 'c', name: 'Cy', group: 'inner', tally: { c: 2, b: 1, e: 0 }, current: true }, 'a row: id, name, group, tally, current');
eq(SSQueue.queueView(plain)[1].tally, { c: 0, b: 0, e: 0 }, 'no tally yet reads as zeros');
eq([SSQueue.nextSpeaker(plain, 'c'), SSQueue.nextSpeaker(plain, 'b'), SSQueue.nextSpeaker(plain, 'd')], ['a', 'd', 'c'], 'next goes down the order and round');
eq([SSQueue.prevSpeaker(plain, 'a'), SSQueue.prevSpeaker(plain, 'c')], ['c', 'd'], 'back goes up the order and round');
eq([SSQueue.nextSpeaker(plain, null), SSQueue.prevSpeaker(plain, null)], ['c', 'd'], 'with no current: next is the first, back the last');

/* fishbowl */
const bowl = doc({ fishbowl: true, groups: { c: 'outer', a: 'inner', e: 'outer', b: 'inner' } });   // d has no group: inner, as the tracker shows
eq(ids(bowl), ['a', 'b', 'd'], 'fishbowl: the inner circle only, in order');
eq(current(bowl), ['a'], 'fishbowl: the first inner speaker is current');
eq([SSQueue.nextSpeaker(bowl, 'a'), SSQueue.nextSpeaker(bowl, 'd'), SSQueue.prevSpeaker(bowl, 'a')], ['b', 'a', 'd'], 'fishbowl: next and back skip the outer circle');
eq([current(bowl, 'e'), SSQueue.nextSpeaker(bowl, 'e'), SSQueue.prevSpeaker(bowl, 'e')], [['b'], 'b', 'a'], 'a speaker moved to the outer circle: carry on from their place');
eq(ids(doc({ groups: { c: 'outer' } })), ['c', 'a', 'e', 'b', 'd'], 'groups are ignored when fishbowl is off');
const allOut = doc({ fishbowl: true, groups: { a: 'outer', b: 'outer', c: 'outer', d: 'outer', e: 'outer' } });
eq([ids(allOut), SSQueue.nextSpeaker(allOut, 'a'), SSQueue.turn(allOut, null, 2)], [[], null, { current: null, next: [], position: 0, total: 0 }], 'nobody in the inner circle: an empty queue');

/* only the roster's names */
const stray = doc({ order: ['zz', 'c', 'a', 'c', 'constructor', '__proto__'] });
eq(SSQueue.queueView(stray).map(s => s.name), ['Cy', 'Ava'], 'an id the roster lacks is not shown, and nobody twice');
eq(current(stray, 'zz'), ['c'], 'a current id no longer on the roster falls back to the first');
eq([ids(doc({ roster: [], order: [] })), ids({}), SSQueue.nextSpeaker({}, 'a')], [[], [], null], 'an empty or bare record is an empty queue');

const nameless = doc({ roster: [{ id: 'a', name: 'Ava' }, { id: 'b' }, { id: 'c', name: '  ' }, { id: 'd', name: null }, { id: 'e', name: 'Eli' }] });
eq(SSQueue.queueView(nameless).map(s => s.name), ['Ava', 'Eli'], 'an entry with no name is not in the queue, never "undefined"');

/* turn: current and the next two */
const names = t => [t.current && t.current.name, t.next.map(s => s.name), t.position, t.total];
eq(names(SSQueue.turn(plain, null, 2)), ['Cy', ['Ava', 'Eli'], 1, 5], 'turn: current and the next two');
eq(names(SSQueue.turn(plain, 'd', 2)), ['Dee', ['Cy', 'Ava'], 5, 5], 'turn: the next two wrap');
eq(names(SSQueue.turn(doc({ order: ['a', 'b'] }), 'a', 2)), ['Ava', ['Ben'], 1, 2], 'two speakers: one next, never the current one again');
eq(names(SSQueue.turn(doc({ order: ['a'] }), 'a', 2)), ['Ava', [], 1, 1], 'one speaker: no next');

/* the turn length */
eq([undefined, 60, 90, 120, 180, 45, '60', -1].map(n => SSQueue.speakSeconds({ speakSeconds: n })), [90, 60, 90, 120, 180, 90, 90, 90], 'one of 60/90/120/180, else 90');

/* no storage, no page */
const src = fs.readFileSync(new URL('../ss-queue.js', import.meta.url), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
eq(/localStorage|sessionStorage|indexedDB|document\.|innerHTML|fetch\(/.test(src), false, 'the module touches no storage and no page');

console.log(`ss-queue: ${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
