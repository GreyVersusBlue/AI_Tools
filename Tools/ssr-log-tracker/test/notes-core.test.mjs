// notes-core.test.mjs — 033's conference-note and challenge helpers (ssr-notes.js), pure Node.
//   node Tools/ssr-log-tracker/test/notes-core.test.mjs
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const ctx = {}; vm.createContext(ctx);
vm.runInContext(readFileSync(path.join(here, '..', 'ssr-notes.js'), 'utf8'), ctx);
const N = ctx.SsrNotes;

let passed = 0, failed = 0;
const ok = (c, l) => { if (c) passed++; else { failed++; console.log('  FAIL ' + l); } };
const eq = (a, b, l) => ok(JSON.stringify(a) === JSON.stringify(b), `${l} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);

console.log('SSR Log Tracker — conference notes and challenge helpers');

// clean(): the one reader of a stored notes value
eq(N.clean(undefined), {}, 'nothing stored is an empty object');
eq(N.clean(null), {}, 'null is empty');
eq(N.clean([1, 2]), {}, 'an array is not a notes map');
eq(N.clean('x'), {}, 'a string is not a notes map');
eq(N.clean({ Ada: [{ id: 'a', date: '2026-10-01', text: '  Likes mysteries  ' }] }), { Ada: [{ id: 'a', date: '2026-10-01', text: 'Likes mysteries' }] }, 'a good note is kept, its text trimmed');
eq(N.clean({ Ada: [{ id: 'a', date: 'tomorrow', text: 'x' }, { id: 'b', date: '2026-10-01', text: '   ' }, { id: 'c', date: '2026-10-01' }, null, 7, 'x'] }), {}, 'bad date, blank text, no text, junk entries are dropped, and a student with none is dropped');
eq(N.clean({ Ada: 'a note' }), {}, 'a student whose value is not a list is dropped');
const long = N.clean({ Ada: [{ id: 'a', date: '2026-10-01', text: 'x'.repeat(5000) }] }).Ada[0].text;
eq(long.length, N.MAX_TEXT, 'text is cut to ' + N.MAX_TEXT + ' characters');
const dup = N.clean({ Ada: [{ id: 'a', date: '2026-10-01', text: 'one' }, { id: 'a', date: '2026-10-02', text: 'two' }, { date: '2026-10-03', text: 'three' }] }).Ada;
eq(dup.length, 3, 'three notes kept');
eq(new Set(dup.map(n => n.id)).size, 3, 'ids are unique even when stored twice or missing');
eq(N.clean({ Ada: [{ id: 'a', date: '2026-10-01', text: '<img src=x onerror=1>', extra: 'zzz' }] }).Ada[0], { id: 'a', date: '2026-10-01', text: '<img src=x onerror=1>' }, 'markup stays text; unknown fields are not kept');
const twice = N.clean(N.clean({ Ada: [{ id: 'a', date: '2026-10-01', text: 'one' }, { date: '2026-10-02', text: 'two' }] }));
eq(twice, N.clean(twice), 'cleaning is idempotent');

// newest first
const L = [{ id: 'a', date: '2026-10-01', text: '1' }, { id: 'b', date: '2026-10-05', text: '2' }, { id: 'c', date: '2026-10-05', text: '3' }, { id: 'd', date: '2026-09-30', text: '4' }];
eq(N.newestFirst(L).map(n => n.id), ['c', 'b', 'a', 'd'], 'newest date first; the later-added of two on one day first');
eq(L.map(n => n.id), ['a', 'b', 'c', 'd'], 'the stored list is not reordered');
eq(N.newestFirst(undefined), [], 'no list, no notes');

// count
eq(N.count({ Ada: [1, 2], Ben: [3], Cy: 'x' }), 3, 'count adds the lists');
eq(N.count(null), 0, 'count of nothing is 0');

// target and progress
eq([N.target(40), N.target('12'), N.target(0), N.target(-1), N.target('x'), N.target(2000), N.target(3.9)], [40, 12, 0, 0, 0, 1000, 3], 'target is a whole number 1 to 1000, or 0');
eq(N.progress(12, 40), { finished: 12, target: 40, text: '12 of 40', percent: 30, done: false }, '12 of 40');
eq(N.progress(0, 40).percent, 0, '0 of 40 is an empty bar');
eq(N.progress(40, 40).done, true, '40 of 40 is done');
eq(N.progress(43, 40), { finished: 43, target: 40, text: '43 of 40', percent: 100, done: true }, 'over the target: the text says so, the bar stops at full');
eq(N.progress(39, 40).percent, 97, '39 of 40 floors to 97, never full');
eq(N.progress(5, 0).percent, 0, 'no target, no bar');
eq(N.progress(-3, 40).finished, 0, 'a negative count is 0');

console.log(`${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
