// core.test.mjs — go-core.js and go-examples.js of 120 Graphic Organizer Maker (G31), pure Node.
//
//   node Tools/graphic-organizer-maker/test/core.test.mjs   (npm run test:organizer-core)
//
// Pins: the thirteen types (the six originals first, in their old order) and their names; fieldsOf() for each type and count, in reading order, every key
// unique and every heading with a default; blank() has every field of its type; clean() caps the title
// (120), a heading (60) and an item (400), drops keys the type does not have, keeps an emptied heading,
// clamps the counts (T-chart 2-12, cause and effect 1-5, sequence 3-8, main idea 3-5) and the print
// settings; retype() keeps the title and print settings and nothing else; addRow/removeRow stop at the
// bounds, keep the text of the groups that stay and re-word only the sequence headings still at their
// default; linesFor() gives fewer lines on a half sheet and at least one; every example cleans to
// itself (so nothing in it is cut or dropped). Exits 1 on any failure.
import fs from 'node:fs';
import vm from 'node:vm';
// The files are classic scripts (the repo's package.json is "type": "module"), so they run in a context.
const ctx = {}; ctx.globalThis = ctx; vm.createContext(ctx);
for (const f of ['../go-core.js', '../go-examples.js']) vm.runInContext(fs.readFileSync(new URL(f, import.meta.url), 'utf8'), ctx);
const C = ctx.GoCore;
const EX = ctx.GoExamples;

let passed = 0, failed = 0;
const ok = (c, m) => { if (c) { passed++; return true; } failed++; console.log('  FAIL ' + m); return false; };
const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), `${m} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);

eq(C.TYPES.slice(0, 6), ['venn', 'tchart', 'cause-effect', 'sequence', 'kwl', 'main-idea'], 'the six original types keep their keys and their place in the menu');
eq(C.TYPES.slice(6), ['swbst', 'fishbone', 'four-square', 'web', 'problem-solution', 'matrix', 'flow'], 'the seven added in WE15 follow them');
C.TYPES.forEach(t => ok(typeof C.NAMES[t] === 'string' && C.NAMES[t].length > 0, `${t} has a name`));

// ---- fieldsOf ------------------------------------------------------------------
const keysOf = (t, n, m) => C.fieldsOf(t, n, m).map(f => f.kind[0] + ':' + f.key);
eq(keysOf('venn'), ['h:a', 'h:b', 'h:c', 'i:left', 'i:both', 'i:right'], 'Venn: three headings then left, both, right');
eq(keysOf('kwl'), ['h:k', 'h:w', 'h:l', 'i:k', 'i:w', 'i:l'], 'KWL: K, W, L');
eq(keysOf('tchart', 2), ['h:a', 'h:b', 'i:l1', 'i:r1', 'i:l2', 'i:r2'], 'T-chart: two headings, then each row left then right');
eq(keysOf('cause-effect', 2), ['h:a', 'h:b', 'i:c1', 'i:e1', 'i:c2', 'i:e2'], 'cause and effect: each pair cause then effect');
eq(keysOf('sequence', 3), ['h:s1', 'i:t1', 'h:s2', 'i:t2', 'h:s3', 'i:t3'], 'sequence: each step its heading then its text');
eq(keysOf('main-idea', 3), ['h:main', 'h:detail', 'i:main', 'i:d1', 'i:d2', 'i:d3'], 'main idea: two headings, the main idea, then the details');
for (const t of C.TYPES) {
  const c = C.COUNTS[t], c2 = C.COUNTS2[t];
  const ns = c ? Array.from({ length: c.max - c.min + 1 }, (_, i) => c.min + i) : [0];
  const ms = c2 ? Array.from({ length: c2.max - c2.min + 1 }, (_, i) => c2.min + i) : [0];
  for (const n of ns) for (const m of ms) {
    const fs = C.fieldsOf(t, n, m);
    const ks = fs.map(f => f.kind + ':' + f.key);
    eq(new Set(ks).size, ks.length, `${t} ${n}: every key once`);
    ok(fs.every(f => f.label && typeof f.label === 'string'), `${t} ${n}: every field labelled`);
    ok(fs.filter(f => f.kind === 'heading').every(f => f.def && f.def.length <= C.CAPS.heading), `${t} ${n}: every heading has a short default`);
    if (c && t !== 'problem-solution') {
      const groups = [...new Set(fs.filter(f => f.kind === 'item' && f.group).map(f => f.group))];
      eq(groups.length, n, `${t} ${n}: ${n} groups of items`);
    }
  }
}
// out-of-range counts are clamped by fieldsOf too
eq(C.itemsOf('tchart', 99).length, 24, 'T-chart: at most 12 rows (24 items)');
eq(C.itemsOf('tchart', 0).length, 4, 'T-chart: at least 2 rows');
eq(C.itemsOf('sequence', 1).length, 3, 'sequence: at least 3 steps');
eq(C.itemsOf('cause-effect', 9).length, 10, 'cause and effect: at most 5 pairs');
eq(C.itemsOf('main-idea', 9).length, 6, 'main idea: the main idea and at most 5 details');

// the sequence's default step words read in order
const seqWords = n => C.headingsOf('sequence', n).map(f => f.def);
eq(seqWords(3), ['First', 'Next', 'Finally'], 'three steps: First, Next, Finally');
eq(seqWords(4), ['First', 'Next', 'Then', 'Finally'], 'four steps: First, Next, Then, Finally');
eq(seqWords(8), ['First', 'Next', 'Then', 'After that', 'Later', 'After this', 'Soon after', 'Finally'], 'eight steps: no word twice');
for (let n = 3; n <= 8; n++) {
  const w = seqWords(n);
  ok(w[0] === 'First' && w[n - 1] === 'Finally' && w.slice(1, -1).every(x => x !== 'First' && x !== 'Finally'), `${n} steps: First only first, Finally only last (${w.join(', ')})`);
}

// ---- blank and clean -------------------------------------------------------------
for (const t of C.TYPES) {
  const b = C.blank(t);
  eq(b.type, t, `blank(${t}) is a ${t}`);
  eq(C.clean(b), b, `blank(${t}) is already clean`);
  eq(Object.keys(b.headings).length + Object.keys(b.items).length, C.fieldsOf(t, b.count, b.cols).length, `blank(${t}) has every field`);
  eq('cols' in b, t === 'matrix', `blank(${t}): only a matrix has cols, so no other record changes shape`);
  ok(Object.values(b.items).every(v => v === ''), `blank(${t}): items start empty`);
}
eq(C.blank('nonsense').type, 'venn', 'an unknown type is a Venn diagram');
eq(C.clean(null).type, 'venn', 'clean(null) is a blank Venn diagram');
eq(C.clean('x'), C.blank('venn'), 'clean of a string is a blank Venn diagram');

const long = 'x'.repeat(1000);
const dirty = C.clean({ type: 'tchart', count: 2, title: long + '\nmore', headings: { a: long, b: '', zz: 'gone' },
  items: { l1: long, r1: 'keep\nlines', l9: 'gone', l2: 5 }, perPage: '2', paper: 'a4', showTitleLines: false, mode: 'blank', extra: 1 });
eq(dirty.title.length, 120, 'title capped at 120');
ok(!dirty.title.includes('\n'), 'title has no line break');
eq(dirty.headings.a.length, 60, 'heading capped at 60');
eq(dirty.headings.b, '', 'an emptied heading stays empty');
ok(!('zz' in dirty.headings), 'a heading the type lacks is dropped');
eq(dirty.items.l1.length, 400, 'item capped at 400');
eq(dirty.items.r1, 'keep\nlines', 'an item keeps its line breaks');
ok(!('l9' in dirty.items), 'an item past the count is dropped');
eq(dirty.items.l2, '', 'a non-string item is empty');
eq([dirty.perPage, dirty.paper, dirty.showTitleLines, dirty.mode], [2, 'a4', false, 'blank'], 'print settings kept');
ok(!('extra' in dirty), 'an unknown top-level key is dropped');
eq(C.clean({ type: 'sequence', count: 100 }).count, 8, 'sequence count clamped to 8');
eq(C.clean({ type: 'main-idea', count: -3 }).count, 3, 'main idea count clamped to 3');
eq(C.clean({ type: 'cause-effect', count: 'abc' }).count, 3, 'a count that is not a number is the start count');
eq(C.clean({ type: 'kwl', count: 7 }).count, 0, 'a fixed type has count 0');
eq([C.clean({ perPage: 3 }).perPage, C.clean({ paper: 'legal' }).paper, C.clean({ mode: 'x' }).mode], [1, 'letter', 'filled'], 'odd print settings fall back');
eq(C.clean({ headings: { a: 'Line\nbreak' } }).headings.a, 'Line break', 'a heading is one line');

// ---- retype, add and remove -------------------------------------------------------
const v = C.clean({ type: 'venn', title: 'T', items: { left: 'L' }, perPage: 2, paper: 'a4', mode: 'blank', showTitleLines: false });
const r = C.retype(v, 'kwl');
eq([r.type, r.title, r.perPage, r.paper, r.mode, r.showTitleLines], ['kwl', 'T', 2, 'a4', 'blank', false], 'retype keeps the title and print settings');
eq(r.items, { k: '', w: '', l: '' }, 'retype clears the items');
eq(C.retype(v, 'venn'), v, 'retype to the same type changes nothing');
eq(C.retype(v, 'bogus'), v, 'retype to an unknown type changes nothing');

let t = C.clean({ type: 'tchart', count: 2, items: { l1: 'a', r1: 'b', l2: 'c', r2: 'd' } });
ok(!C.canRemove(t), 'a 2-row T-chart cannot lose a row');
eq(C.removeRow(t), t, 'removeRow at the minimum changes nothing');
t = C.addRow(t);
eq(t.count, 3, 'addRow adds a row');
eq([t.items.l1, t.items.r2, t.items.l3, t.items.r3], ['a', 'd', '', ''], 'the old rows keep their text, the new one is empty');
t = C.removeRow(t);
eq(t.count, 2, 'removeRow takes the last row');
for (let i = 0; i < 20; i++) t = C.addRow(t);
eq(t.count, 12, 'addRow stops at 12 rows');
ok(!C.canAdd(t), 'a 12-row T-chart cannot add');
eq(C.addRow(C.blank('kwl')), C.blank('kwl'), 'a KWL chart has no rows to add');
ok(!C.canAdd(C.blank('venn')) && !C.canRemove(C.blank('venn')), 'a Venn diagram neither adds nor removes');

let s = C.clean({ type: 'sequence', count: 4, headings: { s1: 'First', s2: 'Then we', s3: 'Then', s4: 'Finally' } });
s = C.addRow(s);
eq(C.headingsOf('sequence', 5).map(f => s.headings[f.key]), ['First', 'Then we', 'Then', 'After that', 'Finally'],
  'adding a step re-words the default headings and keeps the one the teacher changed');
s = C.removeRow(C.removeRow(s));
eq(s.count, 3, 'two steps removed');
eq([s.headings.s1, s.headings.s2, s.headings.s3], ['First', 'Then we', 'Finally'], 'the new last step reads Finally');
for (let i = 0; i < 9; i++) s = C.addRow(s);
eq(s.count, 8, 'sequence stops at 8');
let m = C.blank('main-idea');
for (let i = 0; i < 5; i++) m = C.addRow(m);
eq(m.count, 5, 'main idea stops at 5 details');
let ce = C.blank('cause-effect');
for (let i = 0; i < 5; i++) ce = C.removeRow(ce);
eq(ce.count, 1, 'cause and effect goes down to 1 pair');

// ---- writing lines --------------------------------------------------------------
for (const tp of C.TYPES) {
  const c = C.COUNTS[tp];
  const ns = c ? [c.min, c.max] : [0];
  for (const n of ns) for (const f of C.itemsOf(tp, n, C.COUNTS2[tp] ? C.COUNTS2[tp].max : 0)) {
    const one = C.linesFor(tp, f.part, 1, n), two = C.linesFor(tp, f.part, 2, n);
    ok(Number.isInteger(one) && one >= 1 && Number.isInteger(two) && two >= 1, `${tp} ${n} ${f.key}: at least one line`);
    ok(two <= one, `${tp} ${n} ${f.key}: no more lines on a half sheet (${two} <= ${one})`);
  }
}

// ---- the seven added in WE15 (AI-352) ----------------------------------------------
eq(keysOf('swbst'), ['h:who', 'h:want', 'h:but', 'h:so', 'h:then', 'i:who', 'i:want', 'i:but', 'i:so', 'i:then'], 'SWBST: five headings then five items');
eq(keysOf('fishbone', 4), ['h:effect', 'i:effect', 'h:b1', 'i:c1', 'h:b2', 'i:c2', 'h:b3', 'i:c3', 'h:b4', 'i:c4'], 'fishbone: the effect, then each bone heading and text');
eq(keysOf('four-square'), ['h:center', 'h:q1', 'h:q2', 'h:q3', 'h:q4', 'i:center', 'i:q1', 'i:q2', 'i:q3', 'i:q4'], 'four-square: the middle and four squares');
eq(keysOf('web', 3), ['h:center', 'h:spoke', 'i:center', 'i:s1', 'i:s2', 'i:s3'], 'web: two headings, the middle, then the spokes');
eq(keysOf('problem-solution', 2), ['h:problem', 'h:solution', 'h:result', 'i:problem', 'i:s1', 'i:r1', 'i:s2', 'i:r2'], 'problem and solution: the problem, then each solution and its result');
eq(keysOf('matrix', 2, 2), ['h:corner', 'h:c1', 'h:c2', 'h:r1', 'h:r2', 'i:r1c1', 'i:r1c2', 'i:r2c1', 'i:r2c2'], 'matrix: corner, column and row headings, then the cells row by row');
eq(keysOf('flow', 3), ['h:start', 'h:end', 'i:t1', 'i:t2', 'i:t3'], 'flow: Start and End, then the steps');
const BOUNDS = { fishbone: [4, 8, 6], web: [3, 8, 6], flow: [3, 10, 5], 'problem-solution': [1, 4, 2], matrix: [2, 8, 4] };
for (const [tp, [lo, hi, st]] of Object.entries(BOUNDS)) {
  eq([C.COUNTS[tp].min, C.COUNTS[tp].max, C.COUNTS[tp].start], [lo, hi, st], `${tp}: bounds ${lo}-${hi}, starts at ${st}`);
  eq(C.clean({ type: tp, count: 99 }).count, hi, `${tp}: a count past ${hi} is ${hi}`);
  eq(C.clean({ type: tp, count: -5 }).count, lo, `${tp}: a count under ${lo} is ${lo}`);
  eq(C.clean({ type: tp, count: 'x' }).count, st, `${tp}: a count that is not a number is ${st}`);
  eq(C.blank(tp).count, st, `${tp}: blank starts at ${st}`);
  let d = C.blank(tp);
  for (let i = 0; i < 12; i++) d = C.addRow(d);
  eq(d.count, hi, `${tp}: addRow stops at ${hi}`);
  ok(!C.canAdd(d), `${tp}: cannot add past ${hi}`);
  for (let i = 0; i < 12; i++) d = C.removeRow(d);
  eq(d.count, lo, `${tp}: removeRow stops at ${lo}`);
  ok(!C.canRemove(d), `${tp}: cannot remove under ${lo}`);
}
eq([C.COUNTS2.matrix.min, C.COUNTS2.matrix.max, C.COUNTS2.matrix.start], [2, 5, 3], 'matrix columns: 2-5, start 3');
eq([C.clean({ type: 'matrix', cols: 99 }).cols, C.clean({ type: 'matrix', cols: 0 }).cols, C.clean({ type: 'matrix', cols: 'x' }).cols], [5, 2, 3], 'matrix: columns clamped, a bad one is the start');
ok(!('cols' in C.clean({ type: 'tchart', cols: 4 })), 'a type with no columns drops cols');
{
  let m = C.clean({ type: 'matrix', count: 2, cols: 2, headings: { c1: 'A', c2: 'B', r1: 'one', r2: 'two' }, items: { r1c1: 'x', r1c2: 'y', r2c1: 'z', r2c2: 'w' } });
  ok(!C.canRemoveCol(m) && C.canAddCol(m), 'a 2-column matrix can add but not remove a column');
  eq(C.removeCol(m), m, 'removeCol at the minimum changes nothing');
  m = C.addCol(m);
  eq(m.cols, 3, 'addCol adds a column');
  eq([m.items.r1c1, m.items.r2c2, m.items.r1c3, m.items.r2c3, m.headings.c3], ['x', 'w', '', '', 'Column 3'], 'the old cells keep their text; the new column is empty with its default heading');
  eq([m.headings.c1, m.headings.r2, m.count], ['A', 'two', 2], 'headings and rows are kept');
  m = C.addRow(m);
  eq([m.count, m.cols, m.items.r3c3, m.items.r1c1], [3, 3, '', 'x'], 'addRow keeps the columns');
  m = C.removeCol(m);
  eq([m.cols, 'r1c3' in m.items, m.items.r1c2], [2, false, 'y'], 'removeCol drops the last column\'s cells only');
  for (let i = 0; i < 9; i++) m = C.addCol(m);
  eq(m.cols, 5, 'addCol stops at 5');
  ok(!C.canAddCol(m), 'cannot add past 5 columns');
  eq(C.addCol(C.blank('flow')), C.blank('flow'), 'a flow chart has no columns to add');
  eq(C.retype(m, 'flow').cols, undefined, 'retype away from a matrix drops cols');
  eq(C.retype(C.blank('flow'), 'matrix').cols, 3, 'retype to a matrix starts at 3 columns');
}
eq(C.flowCols(3), 3, 'flow: 3 steps in a row'); eq(C.flowCols(4), 4, 'flow: 4 steps in a row');
eq([5, 6, 7, 8, 9, 10].map(C.flowCols), [3, 3, 4, 4, 5, 5], 'flow: wider rows for longer charts');
for (let n = 3; n <= 10; n++) ok(Math.ceil(n / C.flowCols(n)) <= 2, `flow ${n}: never more than two rows`);
for (let n = 3; n <= 8; n++) {
  const cells = C.WEB_CELLS[n];
  eq(cells.length, n, `web ${n}: a cell for each spoke`);
  eq(new Set(cells.map(c => c.join(','))).size, n, `web ${n}: no cell twice`);
  ok(cells.every(([r, c]) => r >= 0 && r <= 2 && c >= 0 && c <= 2 && !(r === 1 && c === 1)), `web ${n}: every cell is in the grid and none is the middle`);
}
for (const tp of ['swbst', 'fishbone', 'four-square', 'web', 'problem-solution', 'matrix', 'flow']) {
  const b = C.blank(tp);
  ok(C.fieldsOf(tp, b.count, b.cols).filter(f => f.kind === 'heading').every(f => f.def.length > 0), `${tp}: every heading has a default`);
  eq(C.retype(C.blank('venn'), tp).type, tp, `retype to ${tp}`);
  const d = C.clean({ type: tp, items: { zz: 'gone' }, headings: { zz: 'gone' } });
  ok(!('zz' in d.items) && !('zz' in d.headings), `${tp}: unknown keys dropped`);
}
// the six original records keep exactly the shape saved data already has (no new key, no reordered key)
for (const tp of ['venn', 'tchart', 'cause-effect', 'sequence', 'kwl', 'main-idea']) {
  eq(Object.keys(C.clean(C.blank(tp))), ['v', 'type', 'title', 'count', 'headings', 'items', 'showTitleLines', 'paper', 'perPage', 'mode'], `${tp}: the stored record has the same keys in the same order as before WE15`);
}
eq(C.blank('tchart').headings, { a: 'Pros', b: 'Cons' }, 'the T-chart still starts with Pros and Cons');

// ---- hasText ----------------------------------------------------------------------
ok(!C.hasText(C.blank('venn')), 'a blank organizer has no text');
ok(!C.hasText(C.clean({ items: { left: '   ' } })), 'spaces are not text');
ok(C.hasText(C.clean({ items: { both: 'x' } })), 'one item is text');

// ---- the examples ------------------------------------------------------------------
eq(Object.keys(EX).sort(), [...C.TYPES].sort(), 'one example for each type');
for (const tp of C.TYPES) {
  const raw = Object.assign({ type: tp }, EX[tp]);
  const d = C.clean(raw);
  ok(d.title.length > 0, `${tp} example has a title`);
  eq(d.headings, Object.assign({}, ...C.headingsOf(tp, d.count, d.cols).map(f => ({ [f.key]: EX[tp].headings[f.key] }))), `${tp} example: every heading given, none cut`);
  ok(Object.keys(EX[tp].items).every(k => d.items[k] === EX[tp].items[k]), `${tp} example: no item dropped or cut`);
  ok(C.hasText(d), `${tp} example has text`);
  if (EX[tp].count !== undefined) eq(d.count, EX[tp].count, `${tp} example: its count is in bounds`);
  if (EX[tp].cols !== undefined) eq(d.cols, EX[tp].cols, `${tp} example: its columns are in bounds`);
}

// ---- the Venn diagram's regions (AI-189b) ----------------------------------------
{
  const parts = ['left', 'both', 'right'];
  const corners = r => [[r.left, r.top], [r.left + r.width, r.top], [r.left, r.top + r.height], [r.left + r.width, r.top + r.height]].map(([x, y]) => [x / 100, y / 100]);
  for (const part of parts) {
    for (const half of C.VENN_HALVES) {
      const r = C.vennRect(part, half);
      ok(r && r.width > 0 && r.height > 0, `${part} at half ${half}: a rectangle`);
      ok(corners(r).every(([x, y]) => C.vennInside(part, x, y)), `${part} at half ${half}: every corner is inside its region`);
      // the margin: a point a little past each corner is still inside the region
      const c = r.left + r.width / 2;
      ok(C.vennInside(part, c / 100, (r.top - 1) / 100) && C.vennInside(part, c / 100, (r.top + r.height + 1) / 100), `${part} at half ${half}: the rectangle stays off the stroke`);
    }
    const t = C.VENN_HALVES.map(h => C.vennRect(part, h).width);
    ok(t.every((w, i) => i === 0 || w < t[i - 1]), `${part}: a taller rectangle is a narrower one`);
    eq(C.vennRect(part, 0), null, `${part}: no rectangle of no height`);
    eq(C.vennRect(part, 50), null, `${part}: no rectangle taller than the circle`);
  }
  eq(C.vennRect('middle', 20), null, 'an unknown part has no rectangle');
  const l = C.vennRect('left', 27), rr = C.vennRect('right', 27);
  ok(Math.abs(l.left - (100 - rr.left - rr.width)) < 1e-9 && Math.abs(l.width - rr.width) < 1e-9, 'left and right are mirror images');
  const b = C.vennRect('both', 27);
  ok(Math.abs(b.left + b.width / 2 - 50) < 1e-9, 'the middle is centred');
  // AI-189's fixed boxes (left 13% to 31%, 20% to 80% high) crossed the middle arc: the left box's
  // right edge must stop short of where the right circle begins, at every height
  for (const half of C.VENN_HALVES) {
    const r = C.vennRect('left', half), tip = (C.VENN.cx[1] - C.VENN.rx) / C.VENN.w * 100;
    ok(r.left + r.width < tip, `left at half ${half}: stops before the right circle (${(r.left + r.width).toFixed(2)}% < ${tip.toFixed(2)}%)`);
  }
  ok(C.vennInside('left', 0.2, 0.5) && C.vennInside('both', 0.5, 0.5) && C.vennInside('right', 0.8, 0.5), 'one point in each region');
  ok(!C.vennInside('left', 0.01, 0.01) && !C.vennInside('both', 0.5, 0.01) && !C.vennInside('right', 0.99, 0.99), 'the corners of the box are in no region');
}

console.log(`go-core: ${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
