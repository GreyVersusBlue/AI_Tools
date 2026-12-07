// book-titles.test.mjs — _shared/book-titles.js, the shared list of book titles (improvement E08, step 3). Pure Node.
//
//   node Tools/book-titles/test/book-titles.test.mjs   (npm run test:book-titles)
//
// The module runs over the real _shared/store.js in a vm context with a fake localStorage. Held here:
//   - dedupe on the trimmed, space-collapsed, case-folded title; the first spelling is kept;
//   - add() never deletes and never overwrites: a repeat only fills an author or genre that is still empty, and after
//     300 seeded adds every title ever added is still listed;
//   - only { title, author, genre } is stored, whatever the caller passes (no student, count or date gets in);
//   - a corrupt value (not JSON, a non-array, a bare unenveloped array) reads as an empty list and is left on disk by
//     reads; an element the module cannot read is skipped by list() and kept as it was by add();
//   - fields are trimmed, collapsed and capped; addAll() is one write; a no-op add() writes nothing;
//   - find(), the sort, fill() (the page's own titles and the shared ones, deduped, sorted, as <option> values), onChange;
//   - with no Store loaded it reads empty and does not throw.
// The last section runs the same checks against broken copies of the module (each must be caught).
// Exits 1 on any failure.

import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const site = path.join(here, '..', '..', '..');
const STORE_SRC = fs.readFileSync(path.join(site, '_shared/store.js'), 'utf8');
const BT_SRC = fs.readFileSync(path.join(site, '_shared/book-titles.js'), 'utf8');
const KEY = 'gvb-book-titles';

const plain = v => (v === undefined ? undefined : JSON.parse(JSON.stringify(v)));

function fakeStorage() {
  const map = new Map();
  const writes = [];
  return {
    map, writes,
    get length() { return map.size; },
    key: i => [...map.keys()][i] ?? null,
    getItem: k => (map.has(k) ? map.get(k) : null),
    setItem(k, v) { map.set(k, String(v)); if (k === KEY) writes.push(String(v)); },
    removeItem(k) { map.delete(k); },
  };
}

function make(btSrc = BT_SRC, { withStore = true, raw } = {}) {
  const ls = fakeStorage();
  if (raw !== undefined) ls.map.set(KEY, raw);
  const win = { localStorage: ls, console };
  win.window = win;
  const ctx = vm.createContext(win);
  if (withStore) vm.runInContext(STORE_SRC, ctx, { filename: 'store.js' });
  vm.runInContext(btSrc, ctx, { filename: 'book-titles.js' });
  return { BT: win.BookTitles, ls, stored: () => { const r = ls.map.get(KEY); return r === undefined ? undefined : JSON.parse(r); } };
}

function fakeDatalist() {
  const kids = [];
  const doc = { createElement: tag => ({ tagName: tag.toUpperCase(), value: '' }) };
  return {
    ownerDocument: doc, kids,
    get firstChild() { return kids[0] || null; },
    removeChild(n) { kids.splice(kids.indexOf(n), 1); },
    appendChild(n) { kids.push(n); },
  };
}

function run(btSrc, report) {
  let passed = 0, failed = 0;
  const ok = (cond, label) => { if (cond) passed++; else { failed++; if (report) console.log('  FAIL ' + label); } return cond; };
  const eq = (a, b, label) => ok(JSON.stringify(plain(a)) === JSON.stringify(plain(b)), `${label} (got ${JSON.stringify(plain(a))}, want ${JSON.stringify(plain(b))})`);
  const guard = (label, fn) => { try { fn(); } catch (e) { ok(false, label + ' threw ' + e.message); } };

  guard('empty', () => {
    const { BT } = make(btSrc);
    eq(BT.list(), [], 'an empty store lists nothing');
    eq(BT.find('The Giver'), null, 'find on an empty store');
    eq(BT.KEY, KEY, 'the key');
  });

  guard('add and dedupe', () => {
    const { BT, stored, ls } = make(btSrc);
    eq(BT.add({ title: 'The Giver' }), { title: 'The Giver', author: '', genre: '' }, 'add a title alone');
    eq(stored(), { v: 1, data: [{ title: 'The Giver', author: '', genre: '' }] }, 'stored as a Store envelope, version 1');
    BT.add({ title: '  the   GIVER ' });
    eq(BT.list().map(r => r.title), ['The Giver'], 'case, outer and inner spaces fold to one book, first spelling kept');
    const before = ls.writes.length;
    BT.add({ title: 'THE GIVER' });
    eq(ls.writes.length, before, 'a repeat that changes nothing writes nothing');
    BT.add({ title: 'the giver', author: 'Lois Lowry' });
    eq(BT.find('The Giver'), { title: 'The Giver', author: 'Lois Lowry', genre: '' }, 'a repeat fills an empty author');
    BT.add({ title: 'The Giver', author: 'Someone Else', genre: 'Science fiction' });
    eq(BT.find('the giver'), { title: 'The Giver', author: 'Lois Lowry', genre: 'Science fiction' }, 'never overwrites the author; fills the empty genre');
    BT.add({ title: 'The Giver', genre: 'Dystopian' });
    eq(BT.find('THE GIVER').genre, 'Science fiction', 'never overwrites the genre');
    eq(BT.add({ title: '   ' }), null, 'a blank title is refused');
    eq(BT.add(null), null, 'null is refused');
    eq(BT.add('Hatchet'), null, 'a bare string is not a record');
    eq(BT.list().length, 1, 'refusals add nothing');
  });

  guard('titles only', () => {
    const { BT, stored } = make(btSrc);
    BT.add({ title: 'Hatchet', author: 'Gary Paulsen', genre: 'Adventure', student: 'Mira Pell', pages: 42, date: '2026-12-07', count: 3, id: 'x' });
    eq(Object.keys(stored().data[0]).sort(), ['author', 'genre', 'title'], 'only title, author and genre are stored');
    ok(!/Mira|42|2026|"x"/.test(JSON.stringify(stored())), 'no student, page count, date or id reaches storage');
  });

  guard('never deletes', () => {
    const { BT } = make(btSrc);
    let seed = 11; const rnd = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296;
    const words = ['Holes', 'Wonder', 'Hatchet', 'The Giver', 'Esperanza Rising', 'Book', 'Part', 'Two', 'river'];
    const added = new Map();
    let prev = 0, shrank = false;
    for (let i = 0; i < 300; i++) {
      const t = words[Math.floor(rnd() * words.length)] + (rnd() < 0.5 ? '' : ' ' + Math.floor(rnd() * 40));
      const spelled = rnd() < 0.3 ? t.toUpperCase() : (rnd() < 0.5 ? '  ' + t + ' ' : t);
      BT.add({ title: spelled, author: rnd() < 0.3 ? 'A' + i : '', genre: rnd() < 0.3 ? 'G' + i : '' });
      if (!added.has(t.toLowerCase())) added.set(t.toLowerCase(), t);
      const n = BT.list().length;
      if (n < prev) shrank = true;
      prev = n;
    }
    ok(!shrank, 'the list never got shorter over 300 adds');
    const listed = new Set(BT.list().map(r => r.title.toLowerCase()));
    ok([...added.keys()].every(k => listed.has(k)), 'every title ever added is still listed');
    eq(BT.list().length, added.size, 'and each exactly once');
    ok(typeof BT.remove === 'undefined' && typeof BT.clear === 'undefined', 'there is no remove or clear');
  });

  guard('corrupt values', () => {
    for (const [raw, label] of [
      ['not json {', 'unparsable text'],
      [JSON.stringify({ v: 1, data: { title: 'Holes' } }), 'an object, not an array'],
      [JSON.stringify({ v: 1, data: 'Holes' }), 'a string'],
      [JSON.stringify({ v: 1, data: null }), 'null'],
      [JSON.stringify([{ title: 'Holes' }]), 'a bare array with no envelope'],
      [JSON.stringify({ v: 9, data: 5 }), 'a number under a newer version'],
    ]) {
      const { BT, ls } = make(btSrc, { raw });
      eq(BT.list(), [], 'reads as empty: ' + label);
      eq(BT.find('Holes'), null, 'find reads as empty: ' + label);
      eq(ls.map.get(KEY), raw, 'reading leaves it on disk: ' + label);
      BT.add({ title: 'Wonder', author: 'R. J. Palacio' });
      eq(BT.list(), [{ title: 'Wonder', author: 'R. J. Palacio', genre: '' }], 'the next add replaces it: ' + label);
    }
  });

  guard('unreadable elements kept', () => {
    const data = [null, 5, 'Holes', { title: '' }, { author: 'Nobody' }, { title: 'Hatchet', genre: 'Adventure' }, { title: 'HATCHET', author: 'dup' }];
    const { BT, stored } = make(btSrc, { raw: JSON.stringify({ v: 1, data }) });
    eq(BT.list(), [{ title: 'Hatchet', author: '', genre: 'Adventure' }], 'list skips what it cannot read and shows a duplicate once');
    BT.add({ title: 'Holes', author: 'Louis Sachar' });
    const after = stored().data;
    eq(after.slice(0, data.length), data, 'add keeps every element it could not read, as it was');
    eq(after[data.length], { title: 'Holes', author: 'Louis Sachar', genre: '' }, 'and appends the new book');
    BT.add({ title: 'hatchet', author: 'Gary Paulsen' });
    eq(BT.find('Hatchet'), { title: 'Hatchet', author: 'Gary Paulsen', genre: 'Adventure' }, 'a repeat fills the first readable record');
    eq(stored().data[6], { title: 'HATCHET', author: 'dup' }, 'the later duplicate element is left alone');
  });

  guard('fields', () => {
    const { BT, ls } = make(btSrc);
    const long = 'A'.repeat(500);
    const r = BT.add({ title: '  Esperanza \n\t Rising ', author: ' Pam  Muñoz Ryan ', genre: long });
    eq(r, { title: 'Esperanza Rising', author: 'Pam Muñoz Ryan', genre: 'A'.repeat(120) }, 'trimmed, collapsed, author and genre capped at 120');
    eq(BT.add({ title: long }).title.length, 200, 'title capped at 200');
    eq(BT.add({ title: 7 }).title, '7', 'a number title becomes text');
    const w = ls.writes.length;
    BT.addAll([{ title: 'Holes' }, { title: 'Wonder' }, { title: 'holes', genre: 'Mystery' }, null, { title: '' }]);
    eq(ls.writes.length, w + 1, 'addAll is one write');
    eq(BT.find('Holes'), { title: 'Holes', author: '', genre: 'Mystery' }, 'addAll dedupes inside the batch too');
    eq(BT.addAll('nope'), [], 'addAll of a non-array adds nothing');
  });

  guard('sort, find, fold', () => {
    const { BT } = make(btSrc);
    ['wonder', 'Holes', 'esperanza Rising', 'Hatchet'].forEach(t => BT.add({ title: t }));
    eq(BT.list().map(r => r.title), ['esperanza Rising', 'Hatchet', 'Holes', 'wonder'], 'sorted by title, case ignored');
    eq(BT.find(' HOLES  ').title, 'Holes', 'find folds the same way');
    eq(BT.find(''), null, 'find of nothing');
    eq(BT.fold('  The \t Giver '), 'the giver', 'fold');
    const l = BT.list(); l[0].title = 'changed';
    eq(BT.list()[0].title, 'esperanza Rising', 'list() hands out copies');
  });

  guard('fill', () => {
    const { BT } = make(btSrc);
    BT.addAll([{ title: 'Holes' }, { title: 'The Giver' }]);
    const dl = fakeDatalist();
    dl.appendChild({ value: 'stale' });
    BT.fill(dl, ['hatchet', 'HOLES', '', '  ']);
    eq(dl.kids.map(k => k.value), ['hatchet', 'HOLES', 'The Giver'], 'own titles first in a tie, shared added, deduped, sorted, old options gone');
    ok(dl.kids.every(k => k.tagName === 'OPTION'), 'built as option elements');
    BT.fill(dl);
    eq(dl.kids.map(k => k.value), ['Holes', 'The Giver'], 'fill with no own titles');
    BT.fill(null);
    ok(true, 'fill(null) does not throw');
  });

  guard('onChange', () => {
    const { BT } = make(btSrc);
    let n = 0;
    const off = BT.onChange(() => { n++; });
    BT.add({ title: 'Holes' });
    eq(n, 1, 'onChange fires on an add');
    BT.add({ title: 'holes' });
    eq(n, 1, 'and not for a no-op');
    off();
    BT.add({ title: 'Wonder' });
    eq(n, 1, 'unsubscribe works');
  });

  guard('no Store', () => {
    const { BT } = make(btSrc, { withStore: false });
    eq(BT.list(), [], 'without store.js the list reads empty');
    BT.add({ title: 'Holes' });
    eq(BT.list(), [], 'and an add is not kept');
    ok(typeof BT.onChange(() => {}) === 'function', 'onChange still returns an unsubscribe');
  });

  return { passed, failed };
}

const main = run(BT_SRC, true);

// Mutants: each break must be caught.
const MUTANTS = [
  ['no case fold', ".toLowerCase();\n  }", ";\n  }"],
  ['no inner-space collapse', ".replace(/\\s+/g, ' ').trim()", '.trim()'],
  ['overwrites the author', 'author: have.author || rec.author', 'author: rec.author || have.author'],
  ['overwrites the genre', 'genre: have.genre || rec.genre', 'genre: rec.genre || have.genre'],
  ['writes the cleaned list (drops unreadable elements)', 'global.Store.set(KEY, raw)', 'global.Store.set(KEY, list())'],
  ['stores the whole record', 'raw.push(rec);', 'raw.push(input);'],
  ['writes on every add', 'if (changed && store())', 'if (store())'],
  ['a non-array is read', 'return Array.isArray(data) ? data : [];', 'return data ? [].concat(data) : [];'],
  ['no cap', 'slice(0, max)', 'slice(0)'],
  ['fill ignores own titles', '(Array.isArray(own) ? own : [])', '[]'],
];
let caught = 0;
for (const [name, from, to] of MUTANTS) {
  if (!BT_SRC.includes(from)) { console.log('  FAIL mutant source not found: ' + name); main.failed++; continue; }
  const r = run(BT_SRC.replace(from, to), false);
  if (r.failed > 0) caught++;
  else { console.log('  FAIL mutant survived: ' + name); main.failed++; }
}
console.log(`book-titles: ${main.passed} passed, ${main.failed} failed; ${caught}/${MUTANTS.length} mutants caught`);
process.exit(main.failed ? 1 : 0);
