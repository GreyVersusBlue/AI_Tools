// wrapper-compat.test.mjs — DegRotation and MsPick, now thin wrappers over _shared/no-repeat.js (WE12 part A),
// give the same picks and the same stored bytes as the two files they replaced.
//
//   node Tools/no-repeat/test/wrapper-compat.test.mjs   (npm run test:no-repeat-compat)
//
// legacy/deg-rotation.legacy.txt and legacy/ms-pick.legacy.txt are the two files exactly as main held them before
// the wrappers (frozen copies, never edited). For 1,000 random histories of each kind (nothing stored, half used,
// used up, the old shape without `by`, damaged values of every type, ids that no sentence has, a removed item) and
// 1,000 random pools, every function of both wrappers is run on the old and the new code with the same seeded rng and
// the results compared as JSON text, which is what a page writes to localStorage (key order included).
// Exits 1 on any difference.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(here, '..', '..', '..');
function load(files) {
  const ctx = {}; ctx.globalThis = ctx; vm.createContext(ctx);
  for (const f of files) vm.runInContext(fs.readFileSync(f, 'utf8'), ctx);
  return ctx;
}
const oldDeg = load([path.join(here, 'legacy', 'deg-rotation.legacy.txt')]).DegRotation;
const oldMs = load([path.join(here, 'legacy', 'ms-pick.legacy.txt')]).MsPick;
const nw = load([
  path.join(root, '_shared', 'no-repeat.js'),
  path.join(root, 'Tools', 'daily-editing-warmup-generator', 'deg-rotation.js'),
  path.join(root, 'Tools', 'mentor-sentence', 'ms-pick.js')
]);
const newDeg = nw.DegRotation, newMs = nw.MsPick;
if (!oldDeg || !oldMs || !newDeg || !newMs) { console.error('a module did not load'); process.exit(1); }

let passed = 0, failed = 0;
function same(a, b, msg) {
  const x = JSON.stringify(a), y = JSON.stringify(b);
  if (x === y) { passed++; return; }
  failed++;
  if (failed <= 20) console.log('  DIFF ' + msg + '\n    old ' + x + '\n    new ' + y);
}
function seeded(seed) { let s = seed >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
const names = Object.keys(oldDeg).sort().join();
same(Object.keys(newDeg).sort().join(), names, 'DegRotation exposes the same names');
same(Object.keys(newMs).sort().join(), Object.keys(oldMs).sort().join(), 'MsPick exposes the same names');
same(newDeg.MAX_IDS, oldDeg.MAX_IDS, 'MAX_IDS');

const R = seeded(20261224);
const pickOne = a => a[Math.floor(R() * a.length)];
const UNIVERSE = Array.from({ length: 70 }, (_, i) => 'b' + i);
const JUNK = [null, undefined, 7, 0, -1, 1.5, NaN, Infinity, '', 'x', '3', [], {}, [1, 'b1'], true, false, '__proto__'];
function subset(n) { const a = UNIVERSE.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(R() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a.slice(0, n); }
function pool() { return subset(1 + Math.floor(R() * 40)).sort((a, b) => Number(a.slice(1)) - Number(b.slice(1))); }
function cyclesVal() { return R() < 0.6 ? Math.floor(R() * 5) : pickOne(JUNK.concat([100000, 1e9, 2.9, '2', -3])); }
function history(p) {
  const kind = Math.floor(R() * 8);
  const used = n => subset(n);
  switch (kind) {
    case 0: return pickOne([null, undefined]);
    case 1: return { ids: used(Math.floor(p.length / 2)).filter(id => p.includes(id)), cycles: cyclesVal() };
    case 2: return { ids: p.slice(), cycles: cyclesVal() };                       // used up
    case 3: return { ids: used(Math.floor(R() * 30)), cycles: Math.floor(R() * 4) };   // the old shape, `by` absent
    case 4: return { ids: used(Math.floor(R() * 30)).concat(['gone1', 'gone2']), cycles: cyclesVal(), by: { '|6': 2, 'grammar|': 1, '': 3, junk: 'x', '0': 4 } };
    case 5: return pickOne(JUNK.concat(['{"ids":"junk"', 'text'])); // damaged
    case 6: return { ids: used(10).concat(Array.from({ length: 3 }, () => pickOne(JUNK))), cycles: cyclesVal(), by: pickOne([null, [], 'x', { a: 1 }, { '|7': '2', '|8': -1 }]) };
    default: { const ids = p.slice(0, Math.max(0, p.length - 1)); ids.push('removed' + Math.floor(R() * 3)); return { ids, cycles: cyclesVal() }; }
  }
}
const LISTS = ['', '', '|6', 'grammar|', 'a+b|8'];

for (let n = 0; n < 1000; n++) {
  const seed = 1 + n, p = pool(), h = history(p), list = pickOne(LISTS), k = Math.floor(R() * 12);
  // every random choice is made here, once, so the old and the new code are given the same thing
  const markId = pickOne([p[0], 'b99', '', 5]), badRng = pickOne([1, NaN, -1, 0.999999, 2]);
  const both = fn => same(fn(newDeg, seeded(seed)), fn(oldDeg, seeded(seed)), 'deg #' + n);
  const bothMs = fn => same(fn(newMs, seeded(seed)), fn(oldMs, seeded(seed)), 'ms #' + n);
  // DegRotation
  both((D) => D.clean(h));
  both((D) => D.clean(h, UNIVERSE.slice(0, 30).concat(['x'])));
  both((D) => D.unseen(p, (D.clean(h)).ids));
  both((D) => D.next(p, D.clean(h).ids, seeded(seed)));
  both((D) => D.next(p, D.clean(h).ids));
  both((D) => D.mark(h, markId));
  both((D) => D.restart(p, h));
  both((D, r) => D.order(p, h, r, list));
  both((D) => D.order(p, h, null, list));
  both((D, r) => D.pick(p, h, k, r, list));
  both((D, r) => D.pick(p.concat(p.slice(0, 3)), h, k, r, list));
  both((D) => { const pr = D.progress(p, h, list); return [pr, D.label(pr)]; });
  both((D) => D.label(null));
  // a chain of picks, each state fed to the next as a page does
  both((D, r) => { let s = h, out = []; for (let i = 0; i < 6; i++) { const x = D.pick(p, s, 1 + (i % 3), r, list); out.push(x.ids); s = x.state; } return [out, s]; });
  // MsPick
  const date = '2026-12-' + String(1 + (n % 28)).padStart(2, '0');
  const st = pickOne([null, { date, id: p[0] }, { date, id: 'gone' }, { date: '2026-11-01', id: p[0] }, 'junk', { date: 'x', id: 'y' }]);
  bothMs((M, r) => M.forDate(p, h, date, r, st));
  bothMs((M, r) => M.forDate(p, h, 'bad date', r, st));
  bothMs((M, r) => M.forDate(p, h, date, () => badRng, st));
  bothMs((M, r) => { let s = h, t = st, out = []; for (let i = 0; i < 10; i++) { const x = M.forDate(p, s, '2026-12-' + String(1 + i).padStart(2, '0'), r, t); out.push(x && x.id); if (x) { s = x.seen; t = x.state; } } return [out, s, t]; });
  bothMs((M) => M.cleanSeen(h));
  bothMs((M) => M.cleanState(st));
  bothMs((M) => M.restart(h));
  bothMs((M) => M.usedIn(p, h));
  bothMs((M) => M.upcoming(p, h, ['2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04', '2026-12-05', '2026-12-06', '2026-12-07'].slice(0, 1 + (n % 7)).concat(Array.from({ length: n % 30 }, (_, i) => '2027-01-' + String(1 + i).padStart(2, '0'))), st, id => Number(id.slice(1)) % 3));
  bothMs((M) => M.upcoming(p, h, [date, '2026-12-30'], st));
  bothMs((M) => M.schoolDates('2026-12-' + String(1 + (n % 20)).padStart(2, '0'), '2027-01-' + String(1 + (n % 25)).padStart(2, '0')));
  bothMs((M) => M.today(new Date(2026, n % 12, 1 + (n % 28), 23, 59)));
  // the inputs are not changed
  { const copy = JSON.stringify(h); newMs.forDate(p, h, date, seeded(seed), st); newDeg.pick(p, h, 3, seeded(seed), list); same(JSON.stringify(h), copy, 'inputs unchanged #' + n); }
}
console.log(`\nwrapper-compat: ${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
