// core.test.mjs — go-core.js and go-examples.js of 120 Graphic Organizer Maker (G31), pure Node.
//
//   node Tools/graphic-organizer-maker/test/core.test.mjs   (npm run test:organizer-core)
//
// Pins: the six types and their names; fieldsOf() for each type and count, in reading order, every key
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

eq(C.TYPES, ['venn', 'tchart', 'cause-effect', 'sequence', 'kwl', 'main-idea'], 'the six types, in the menu order');
C.TYPES.forEach(t => ok(typeof C.NAMES[t] === 'string' && C.NAMES[t].length > 0, `${t} has a name`));

// ---- fieldsOf ------------------------------------------------------------------
const keysOf = (t, n) => C.fieldsOf(t, n).map(f => f.kind[0] + ':' + f.key);
eq(keysOf('venn'), ['h:a', 'h:b', 'h:c', 'i:left', 'i:both', 'i:right'], 'Venn: three headings then left, both, right');
eq(keysOf('kwl'), ['h:k', 'h:w', 'h:l', 'i:k', 'i:w', 'i:l'], 'KWL: K, W, L');
eq(keysOf('tchart', 2), ['h:a', 'h:b', 'i:l1', 'i:r1', 'i:l2', 'i:r2'], 'T-chart: two headings, then each row left then right');
eq(keysOf('cause-effect', 2), ['h:a', 'h:b', 'i:c1', 'i:e1', 'i:c2', 'i:e2'], 'cause and effect: each pair cause then effect');
eq(keysOf('sequence', 3), ['h:s1', 'i:t1', 'h:s2', 'i:t2', 'h:s3', 'i:t3'], 'sequence: each step its heading then its text');
eq(keysOf('main-idea', 3), ['h:main', 'h:detail', 'i:main', 'i:d1', 'i:d2', 'i:d3'], 'main idea: two headings, the main idea, then the details');
for (const t of C.TYPES) {
  const c = C.COUNTS[t];
  const ns = c ? Array.from({ length: c.max - c.min + 1 }, (_, i) => c.min + i) : [0];
  for (const n of ns) {
    const fs = C.fieldsOf(t, n);
    const ks = fs.map(f => f.kind + ':' + f.key);
    eq(new Set(ks).size, ks.length, `${t} ${n}: every key once`);
    ok(fs.every(f => f.label && typeof f.label === 'string'), `${t} ${n}: every field labelled`);
    ok(fs.filter(f => f.kind === 'heading').every(f => f.def && f.def.length <= C.CAPS.heading), `${t} ${n}: every heading has a short default`);
    if (c) {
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
  eq(Object.keys(b.headings).length + Object.keys(b.items).length, C.fieldsOf(t, b.count).length, `blank(${t}) has every field`);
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
  for (const n of ns) for (const f of C.itemsOf(tp, n)) {
    const one = C.linesFor(tp, f.part, 1, n), two = C.linesFor(tp, f.part, 2, n);
    ok(Number.isInteger(one) && one >= 1 && Number.isInteger(two) && two >= 1, `${tp} ${n} ${f.key}: at least one line`);
    ok(two <= one, `${tp} ${n} ${f.key}: no more lines on a half sheet (${two} <= ${one})`);
  }
}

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
  eq(d.headings, Object.assign({}, ...C.headingsOf(tp, d.count).map(f => ({ [f.key]: EX[tp].headings[f.key] }))), `${tp} example: every heading given, none cut`);
  ok(Object.keys(EX[tp].items).every(k => d.items[k] === EX[tp].items[k]), `${tp} example: no item dropped or cut`);
  ok(C.hasText(d), `${tp} example has text`);
  if (EX[tp].count !== undefined) eq(d.count, EX[tp].count, `${tp} example: its count is in bounds`);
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
