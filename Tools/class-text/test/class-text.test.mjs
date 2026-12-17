// class-text.test.mjs — _shared/class-text.js, the class's current book (wishlist WE13, part A). Pure Node.
//
//   node Tools/class-text/test/class-text.test.mjs   (npm run test:class-text)
//
// The module runs over the real _shared/store.js (and book-titles.js) in a vm context with a fake localStorage.
// Held here:
//   - clean(): every string trimmed, spaces collapsed and capped (title 200, author 120, chapter 120, character 80);
//     blank lines dropped; at most 60 chapters and 20 characters; a character listed twice (any case) kept once;
//     a text area's string reads as one entry per line; junk (null, array, number, a field of the wrong type) cleans to empty;
//   - round trip: set() stores a Store envelope, version 1, under `gvb-class-text`; get() returns the same record;
//     the stored record holds those four fields and nothing else, whatever the caller passes (no student, no date);
//   - an empty record removes the key; clear() removes it; a stored value that is junk reads as empty and is left on disk;
//   - set() calls BookTitles.add({ title, author }) (and only that), never overwrites an author already listed, and does
//     nothing for a record with no title; with no BookTitles loaded set() still stores;
//   - use(): fills run, an overwrite runs only on a yes, a no keeps everything typed, noOverwrite never asks, and the
//     confirm text names each field with what it holds now and what it would become;
//   - rollover: the registry gives the key the 'keep' rule, the clear plans nothing for it, and 072 owns it while 105,
//     084, 111 and 120 declare it written (and the shared book list it adds to);
//   - the last section runs the same checks against broken copies of the module (each must be caught).
// Exits 1 on any failure.

import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const site = path.join(here, '..', '..', '..');
const read = f => fs.readFileSync(path.join(site, f), 'utf8');
const STORE_SRC = read('_shared/store.js');
const BT_SRC = read('_shared/book-titles.js');
const CT_SRC = read('_shared/class-text.js');
const REG_SRC = read('_shared/tool-registry.js');
const BR_SRC = read('Tools/backup-restore/br-rollover.js');
const KEY = 'gvb-class-text';
const plain = v => (v === undefined ? undefined : JSON.parse(JSON.stringify(v)));

function fakeStorage() {
  const map = new Map();
  const writes = [];
  return {
    map, writes,
    get length() { return map.size; },
    key: i => [...map.keys()][i] ?? null,
    getItem: k => (map.has(k) ? map.get(k) : null),
    setItem(k, v) { map.set(k, String(v)); writes.push([k, String(v)]); },
    removeItem(k) { map.delete(k); },
  };
}

function make(ctSrc = CT_SRC, { withBT = true, raw } = {}) {
  const ls = fakeStorage();
  if (raw !== undefined) ls.map.set(KEY, raw);
  const win = { localStorage: ls, console };
  win.window = win;
  const ctx = vm.createContext(win);
  vm.runInContext(STORE_SRC, ctx, { filename: 'store.js' });
  if (withBT) vm.runInContext(BT_SRC, ctx, { filename: 'book-titles.js' });
  vm.runInContext(ctSrc, ctx, { filename: 'class-text.js' });
  return {
    CT: win.ClassText, BT: win.BookTitles, ls, win,
    stored: () => { const r = ls.map.get(KEY); return r === undefined ? undefined : JSON.parse(r); },
  };
}

let rolloverB = null;
function run(ctSrc, report) {
  let passed = 0, failed = 0;
  const ok = (cond, label) => { if (cond) passed++; else { failed++; if (report) console.log('  FAIL ' + label); } return cond; };
  const eq = (a, b, label) => ok(JSON.stringify(plain(a)) === JSON.stringify(plain(b)), `${label} (got ${JSON.stringify(plain(a))}, want ${JSON.stringify(plain(b))})`);
  const guard = (label, fn) => { try { fn(); } catch (e) { ok(false, label + ' threw ' + e.message); } };
  const EMPTY = { title: '', author: '', chapters: [], characters: [] };

  guard('clean: strings', () => {
    const { CT } = make(ctSrc);
    eq(CT.clean({ title: '  Esperanza \n  Rising ', author: ' Pam   Muñoz Ryan ' }),
      { title: 'Esperanza Rising', author: 'Pam Muñoz Ryan', chapters: [], characters: [] }, 'trimmed and space-collapsed');
    eq(CT.clean({ title: 'x'.repeat(300), author: 'y'.repeat(300) }).title.length, 200, 'title capped at 200');
    eq(CT.clean({ title: 'x'.repeat(300), author: 'y'.repeat(300) }).author.length, 120, 'author capped at 120');
    eq(CT.clean({ chapters: ['c'.repeat(300)] }).chapters[0].length, 120, 'a chapter capped at 120');
    eq(CT.clean({ characters: ['k'.repeat(300)] }).characters[0].length, 80, 'a character capped at 80');
  });

  guard('clean: lists', () => {
    const { CT } = make(ctSrc);
    const many = Array.from({ length: 90 }, (_, i) => 'Chapter ' + (i + 1));
    eq(CT.clean({ chapters: many }).chapters.length, 60, 'at most 60 chapters');
    eq(CT.clean({ chapters: many }).chapters[59], 'Chapter 60', 'the first 60 are the ones kept');
    const names = Array.from({ length: 30 }, (_, i) => 'Person ' + String.fromCharCode(65 + i % 26) + i);
    eq(CT.clean({ characters: names }).characters.length, 20, 'at most 20 characters');
    eq(CT.clean({ characters: ['Esperanza', ' esperanza ', 'MAMA', 'Mama', 'Miguel'] }).characters, ['Esperanza', 'MAMA', 'Miguel'], 'a character listed twice (any case) is kept once, first spelling');
    eq(CT.clean({ chapters: ['One', '', '   ', 'One', 'Two'] }).chapters, ['One', 'One', 'Two'], 'blank chapters dropped, a repeated chapter name kept');
    eq(CT.clean({ chapters: 'Las Uvas\r\n\nLas Papas\n  ', characters: 'Mama\nAbuelita' }), { title: '', author: '', chapters: ['Las Uvas', 'Las Papas'], characters: ['Mama', 'Abuelita'] }, 'a text area string is one entry per line');
    eq(CT.clean({ chapters: 'a\nb', characters: 7 }).characters, [], 'a non-list, non-string field is empty');
    const spare = CT.clean({ title: 'T', student: 'Mira Pell', date: '2026-12-17', id: 4 });
    eq(Object.keys(spare).sort(), ['author', 'chapters', 'characters', 'title'], 'only the four fields come out');
  });

  guard('clean: junk', () => {
    const { CT } = make(ctSrc);
    for (const v of [null, undefined, 5, 'Holes', [], [{ title: 'Holes' }], true]) eq(CT.clean(v), EMPTY, 'junk cleans to empty: ' + JSON.stringify(v));
    ok(CT.isEmpty(null) && CT.isEmpty({}) && CT.isEmpty({ title: '   ' }), 'isEmpty on nothing');
    ok(!CT.isEmpty({ author: 'A' }) && !CT.isEmpty({ characters: ['Mama'] }) && !CT.isEmpty({ chapters: ['1'] }), 'isEmpty false when anything is set');
  });

  guard('round trip', () => {
    const { CT, stored, ls } = make(ctSrc);
    eq(CT.get(), EMPTY, 'nothing stored reads as empty');
    const rec = { title: 'Esperanza Rising', author: 'Pam Muñoz Ryan', chapters: ['Las Uvas', 'Las Papas'], characters: ['Esperanza', 'Mama', 'Miguel'] };
    const res = CT.set(rec);
    ok(res.ok, 'set reports ok');
    eq(res.record, rec, 'set returns the cleaned record');
    eq(stored(), { v: 1, data: rec }, 'stored as a Store envelope, version 1, under gvb-class-text');
    eq(CT.get(), rec, 'get returns what set stored');
    CT.set({ ...rec, student: 'Mira Pell', date: '2026-12-17' });
    ok(!/Mira|2026/.test(ls.map.get(KEY)), 'a caller cannot put a student or a date in');
    CT.set({ title: '  Holes ', characters: 'Stanley\nZero' });
    eq(CT.get(), { title: 'Holes', author: '', chapters: [], characters: ['Stanley', 'Zero'] }, 'set cleans before it stores');
  });

  guard('empty and clear', () => {
    const { CT, ls } = make(ctSrc);
    CT.set({ title: 'Holes' });
    ok(ls.map.has(KEY), 'stored');
    ok(CT.set({ title: '  ', chapters: [''] }).ok, 'setting an empty record is ok');
    ok(!ls.map.has(KEY), 'and removes the key');
    CT.set({ title: 'Holes' });
    CT.clear();
    ok(!ls.map.has(KEY), 'clear removes the key');
    eq(CT.get(), EMPTY, 'and reads empty');
  });

  guard('junk on disk', () => {
    for (const [raw, label] of [
      ['not json {', 'unparsable text'],
      [JSON.stringify({ v: 1, data: 'Holes' }), 'a string'],
      [JSON.stringify({ v: 1, data: [1, 2] }), 'an array'],
      [JSON.stringify({ v: 1, data: null }), 'null'],
      [JSON.stringify({ v: 1, data: 7 }), 'a number'],
    ]) {
      const { CT, ls } = make(ctSrc, { raw });
      eq(CT.get(), EMPTY, 'reads as empty: ' + label);
      eq(ls.map.get(KEY), raw, 'and is left on disk by the read: ' + label);
    }
    const { CT, stored } = make(ctSrc, { raw: 'not json {' });
    CT.set({ title: 'Holes' });
    eq(stored().data.title, 'Holes', 'the next set replaces it');
  });

  guard('BookTitles.add', () => {
    const { CT, BT, ls } = make(ctSrc);
    const calls = [];
    const real = BT.add;
    BT.add = rec => { calls.push(plain(rec)); return real(rec); };
    CT.set({ title: 'Esperanza Rising', author: 'Pam Muñoz Ryan', chapters: ['x'], characters: ['Mama'] });
    eq(calls, [{ title: 'Esperanza Rising', author: 'Pam Muñoz Ryan' }], 'add is called once with the title and author only');
    eq(BT.list(), [{ title: 'Esperanza Rising', author: 'Pam Muñoz Ryan', genre: '' }], 'the shared list now holds the class book');
    CT.set({ author: 'No Title' });
    eq(calls.length, 1, 'a record with no title adds nothing to the list');
    CT.clear();
    eq(BT.list().length, 1, 'clearing the class text leaves the shared list alone');
    BT.add({ title: 'Holes', author: 'Louis Sachar' });
    CT.set({ title: 'holes', author: 'Someone Else' });
    eq(BT.find('Holes').author, 'Louis Sachar', 'an author already listed is never overwritten');
    ok(ls.map.get('gvb-book-titles') !== undefined, 'the shared list is written under its own key');
  });

  guard('without BookTitles', () => {
    const { CT, stored } = make(ctSrc, { withBT: false });
    ok(CT.set({ title: 'Holes' }).ok, 'set still stores');
    eq(stored().data.title, 'Holes', 'and the record is there');
  });

  guard('without Store', () => {
    const win = { console }; win.window = win;
    const ctx = vm.createContext(win);
    vm.runInContext(ctSrc, ctx);
    const CT = win.ClassText;
    eq(CT.get(), EMPTY, 'reads empty');
    ok(CT.set({ title: 'Holes' }).ok === false, 'set reports not ok and does not throw');
    CT.clear();
  });

  guard('use', () => {
    const { CT } = make(ctSrc);
    const log = [];
    const mk = () => ({
      fills: [{ label: 'Story title', run: () => log.push('fill:title') }],
      overwrites: [
        { label: 'Author', current: 'Typed Name', next: 'Pam Muñoz Ryan', run: () => log.push('over:author') },
        { label: 'Book or story', current: 'x'.repeat(100), next: 'Holes', run: () => log.push('over:book') },
      ],
    });
    let asked = null;
    let r = CT.use({}, mk(), { confirm: t => { asked = t; return false; } });
    eq(log, ['fill:title'], 'a no runs the fills and no overwrite');
    eq(r, { filled: ['Story title'], replaced: [], kept: ['Author', 'Book or story'] }, 'the result says what was kept');
    ok(/Author: "Typed Name" becomes "Pam Muñoz Ryan"/.test(asked), 'the confirm names the field, what it holds and what it becomes');
    ok(/"x{57}\.\.\."/.test(asked), 'a long current value is shortened in the confirm');
    log.length = 0;
    r = CT.use({}, mk(), { confirm: () => true });
    eq(log, ['fill:title', 'over:author', 'over:book'], 'a yes runs the fills then the overwrites');
    eq(r.replaced, ['Author', 'Book or story'], 'and says so');
    log.length = 0; asked = null;
    r = CT.use({}, mk(), { noOverwrite: true, confirm: () => { asked = 'asked'; return true; } });
    eq(log, ['fill:title'], 'noOverwrite never overwrites');
    eq(asked, null, 'and never asks');
    asked = null;
    CT.use({}, { fills: [{ label: 'a', run() {} }], overwrites: [] }, { confirm: () => { asked = 'asked'; return true; } });
    eq(asked, null, 'no overwrites, no confirm');
    eq(CT.use({}, null), { filled: [], replaced: [], kept: [] }, 'no plan does nothing');
  });

  guard('rollover keeps it', () => {
    const win = { crypto: globalThis.crypto, TextEncoder };
    const ctx = vm.createContext({ window: win, document: { currentScript: null }, TextEncoder, setTimeout, clearTimeout, globalThis: {} });
    vm.runInContext(REG_SRC, ctx, { filename: 'tool-registry.js' });
    vm.runInContext(fs.readFileSync(path.join(site, '_shared/restore-kit.js'), 'utf8'), ctx);
    vm.runInContext(fs.readFileSync(path.join(site, '_shared/backup-crypto.js'), 'utf8'), ctx);
    vm.runInContext(BR_SRC, ctx, { filename: 'br-rollover.js' });
    const R = win.ToolRegistry, B = win.BrRollover;
    eq(R.rolloverRule(KEY), 'keep', 'the registry says keep');
    eq(R.classifyKey ? R.classifyKey(KEY) : 'settings', 'settings', 'it is not student data');
    ok(!B.ruleFor(KEY) || B.ruleFor(KEY).kind === 'keep', 'the clear has no rule that changes it');
    const tools = R.tools;
    eq(tools.filter(t => (t.keys || []).some(e => e.k === KEY)).map(t => t.slug), ['plot-diagram-builder'], '072 owns the key');
    eq(tools.filter(t => (t.writes || []).includes(KEY)).map(t => t.slug).sort(),
      ['cer-paragraph-builder', 'characterization-organizer', 'graphic-organizer-maker', 'socratic-seminar-prep-organizer'],
      '105 (part A) and 084, 111, 120 (part B) declare it written');
    const bookWriters = tools.filter(t => (t.writes || []).includes('gvb-book-titles')).map(t => t.slug);
    ok(['plot-diagram-builder', 'characterization-organizer', 'socratic-seminar-prep-organizer', 'cer-paragraph-builder', 'graphic-organizer-maker'].every(sl => bookWriters.includes(sl)),
      'every adopter declares the shared book list it adds to: ' + JSON.stringify(bookWriters));
    rolloverB = B;
  });

  return { passed, failed };
}

const main = run(CT_SRC, true);

// The clear plans nothing for the key (the plan is asynchronous, so it is checked once, here).
{
  const local = { [KEY]: '{"v":1,"data":{"title":"Holes"}}', np_rosters: '{"P1":["Ada Okonkwo"]}' };
  const plan = await rolloverB.plan('t', local, local, { names: ['Ada Okonkwo'] });
  const hit = plan.items.some(i => i.key === KEY);
  if (hit) { console.log('  FAIL the rollover clear plans a change for gvb-class-text'); main.failed++; } else main.passed++;
  if (!plan.items.some(i => i.key === 'np_rosters')) { console.log('  FAIL the clear plan sees no roster (the check above proves nothing)'); main.failed++; } else main.passed++;
}

// Mutants: each break must be caught.
const MUTANTS = [
  ['no space collapse', ".replace(/\\s+/g, ' ').trim()", '.trim()'],
  ['no title cap', 'title: squash(o.title, MAX_TITLE)', 'title: squash(o.title, 100000)'],
  ['chapter cap 61', 'var MAX_CHAPTERS = 60;', 'var MAX_CHAPTERS = 61;'],
  ['character cap 21', 'var MAX_CHARACTERS = 20;', 'var MAX_CHARACTERS = 21;'],
  ['characters not deduped', 'cleanList(o.characters, MAX_CHARACTERS, MAX_CHARACTER, true)', 'cleanList(o.characters, MAX_CHARACTERS, MAX_CHARACTER, false)'],
  ['dedupe is case-sensitive', 'var k = s.toLowerCase();', 'var k = s;'],
  ['blank lines kept', 'if (!s) return;', ''],
  ['stores the whole record', 'global.Store.set(KEY, r, { version: 1 })', 'global.Store.set(KEY, rec, { version: 1 })'],
  ['wrong version', 'global.Store.set(KEY, r, { version: 1 })', 'global.Store.set(KEY, r, { version: 2 })'],
  ['empty record kept', 'if (isEmpty(r)) { global.Store.remove(KEY); return { ok: true, record: r }; }', ''],
  ['BookTitles.add not called', 'global.BookTitles.add({ title: r.title, author: r.author });', ''],
  ['BookTitles.add with the whole record', 'global.BookTitles.add({ title: r.title, author: r.author });', 'global.BookTitles.add(r);'],
  ['BookTitles.add with no title', 'if (r.title && global.BookTitles', 'if (global.BookTitles'],
  ['clear also clears the shared list', 'if (store()) global.Store.remove(KEY);', 'if (store()) { global.Store.remove(KEY); global.Store.remove("gvb-book-titles"); }'],
  ['overwrites without asking', 'var yes = ask(', 'var yes = true || ask('],
  ['a no still overwrites', "if (yes) { o.run(); out.replaced.push(o.label); }", "if (true) { o.run(); out.replaced.push(o.label); }"],
  ['noOverwrite asks', 'if (opts.noOverwrite) {', 'if (false) {'],
  ['fills skipped', "(plan.fills || []).forEach(function (f) { f.run();", "(plan.fills || []).forEach(function (f) { "],
  ['junk read as a record', "return clean(global.Store.get(KEY, { default: null, version: 1 }));", "return global.Store.get(KEY, { default: EMPTY_REC, version: 1 });"],
];
let caught = 0;
for (const [name, from, to] of MUTANTS) {
  if (!CT_SRC.includes(from)) { console.log('  FAIL mutant source not found: ' + name); main.failed++; continue; }
  const r = run(CT_SRC.replace(from, to), false);
  if (r.failed > 0) caught++;
  else { console.log('  FAIL mutant survived: ' + name); main.failed++; }
}
console.log(`class-text: ${main.passed} passed, ${main.failed} failed; ${caught}/${MUTANTS.length} mutants caught`);
process.exit(main.failed ? 1 : 0);
