// library.test.mjs — 057's saved keys by name and the migration from the one
// bare { title, steps } dkb_key_v1 held before (improvement list S21, part 2).
// Pure Node, no browser: dkb-library.js and the real _shared/store.js run in a
// vm context over a fake localStorage.
//
//   node Tools/dichotomous-key-builder/test/library.test.mjs
//
// Exits 1 on any failure.

import fs from 'node:fs';
import vm from 'node:vm';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(here, '..', '..', '..');

function fakeStorage() {
  const m = new Map();
  return {
    getItem: k => (m.has(k) ? m.get(k) : null),
    setItem: (k, v) => { m.set(k, String(v)); },
    removeItem: k => { m.delete(k); },
    clear: () => m.clear(),
    _map: m,
  };
}
function context() {
  const ls = fakeStorage();
  const ctx = { localStorage: ls, console };
  ctx.window = ctx;
  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(path.join(root, '_shared', 'store.js'), 'utf8'), ctx);
  vm.runInContext(fs.readFileSync(path.join(here, '..', 'dkb-library.js'), 'utf8'), ctx);
  return ctx;
}

let passed = 0, failed = 0;
const ok = (c, label) => { if (c) passed++; else { failed++; console.log('  FAIL ' + label); } };
const eq = (a, b, label) => ok(JSON.stringify(a) === JSON.stringify(b), `${label} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);
const plain = v => JSON.parse(JSON.stringify(v));

console.log('057 saved keys (dkb-library.js)');

/* A real pre-v816 value: what the old page wrote with JSON.stringify(state)
   after a teacher edited the sample key, with ids from its uid(). */
const OLD = '{"title":"Rocks of the Schoolyard","steps":[{"id":"smf0a1b2c3","a":{"text":"Shiny","leadsTo":"smf0a1b2d4","result":"","examples":""},"b":{"text":"Dull","leadsTo":"","result":"Sedimentary","examples":"Shale"}},{"id":"smf0a1b2d4","a":{"text":"Layered","leadsTo":"","result":"Metamorphic","examples":"Slate"},"b":{"text":"Not layered","leadsTo":"","result":"Igneous","examples":"Basalt, Granite"}}]}';
const KEY = 'dkb_key_v1';
const read = ctx => ctx.Store.get(KEY, { version: ctx.DkbLibrary.VERSION, migrate: ctx.DkbLibrary.migrate, default: null });

/* 1. the old value becomes one named key, steps byte for byte */
{
  const ctx = context();
  ctx.localStorage.setItem(KEY, OLD);
  const doc = plain(read(ctx));
  ok(doc && Array.isArray(doc.list) && doc.list.length === 1, 'an old key becomes a library of one');
  const e = doc.list[0];
  eq(e.name, 'Rocks of the Schoolyard', 'named after its title');
  eq(e.title, 'Rocks of the Schoolyard', 'and keeps the title');
  eq(JSON.stringify(e.steps), JSON.stringify(JSON.parse(OLD).steps), 'its steps are byte-identical, ids and every leadsTo included');
  eq(doc.current, e.id, 'and it is the current key');
  ok(/^k[0-9a-z]+$/.test(e.id), 'with an entry id of its own: ' + e.id);
  eq(ctx.localStorage.getItem(KEY), OLD, 'reading migrates in memory only: the old value is still on disk untouched');

  /* the first save writes the envelope; reading that back gives the same library */
  const r = ctx.Store.set(KEY, doc, { version: 2 });
  ok(r.ok, 'the first save succeeds');
  const raw = JSON.parse(ctx.localStorage.getItem(KEY));
  eq(raw.v, 2, 'and writes Store version 2');
  eq(Object.keys(raw.data).sort(), ['current', 'list'], 'with { current, list } inside');
  eq(plain(read(ctx)), doc, 'a second read gives the same library');
}

/* 2. edge cases of the old shape */
{
  const m = (v, d) => { const ctx = context(); return plain(ctx.DkbLibrary.migrate(v, d)); };
  eq(m(0, { title: '', steps: JSON.parse(OLD).steps }).list[0].name, 'My key', 'an untitled old key is named "My key"');
  eq(m(0, { title: '   ', steps: JSON.parse(OLD).steps }).list[0].name, 'My key', 'and so is one titled only with spaces');
  eq(m(0, { steps: JSON.parse(OLD).steps }).list[0].title, '', 'a missing title becomes an empty one');
  const extra = m(0, { title: 'T', steps: JSON.parse(OLD).steps, note: 'kept', future: { a: 1 } }).list[0];
  ok(extra.note === 'kept' && extra.future.a === 1, 'a field this file does not know is carried over');
  eq(m(0, { title: 'T', steps: [] }), null, 'an old key with no steps is refused, as the old page ignored it');
  eq(m(0, { title: 'T' }), null, 'and one with no steps array');
  eq(m(0, null), null, 'null is refused');
  eq(m(0, []), null, 'a bare array is refused');
  eq(m(0, 'text'), null, 'a string is refused');
  eq(m(0, 42), null, 'a number is refused');
  eq(m(1, { title: 'T', steps: JSON.parse(OLD).steps }), null, 'an unknown version 1 is refused, not guessed at');
}

/* 3. corrupt and empty storage, through the real Store */
{
  for (const [label, raw] of [['unparseable JSON', '{"title":"x","steps":[{'], ['an empty string', ''], ['the word null', 'null'],
    ['an old key with no steps', '{"title":"Empty","steps":[]}'], ['a bare array', '[1,2]']]) {
    const ctx = context();
    ctx.localStorage.setItem(KEY, raw);
    eq(read(ctx), null, `${label}: read gives the default, so the page shows its sample key`);
    eq(ctx.localStorage.getItem(KEY), raw, `${label}: and the value is left on disk`);
  }
  const ctx = context();
  eq(read(ctx), null, 'nothing saved: the default');
}

/* 4. normalize: a v2 library cleaned, nothing of a good entry lost */
{
  const ctx = context();
  const L = ctx.DkbLibrary;
  const steps = JSON.parse(OLD).steps;
  const n = plain(L.normalize({ current: 'nope', list: [
    { id: 'a', name: 'One', title: 'One', steps },
    { id: 'a', name: 'Dup id', title: 'x', steps },
    { id: 'c', name: '', title: 'Titled', steps },
    { id: 'd', name: 'No steps' },
    null, 7, [],
    { id: 'e', name: 'Extra', title: 'E', steps, specimenImages: { shale: 'idb:1' } },
  ] }));
  eq(n.list.map(e => e.name), ['One', 'Dup id', 'Titled', 'Extra'], 'entries without steps are dropped, the rest kept in order');
  ok(n.list[1].id !== 'a', 'a repeated id is given a fresh one');
  eq(n.current, 'a', 'a current that names nothing falls back to the first key');
  eq(n.list[3].specimenImages, { shale: 'idb:1' }, 'a field a later part adds is kept');
  eq(L.normalize(null), null, 'null is not a library');
  eq(L.normalize({ list: 'x' }), null, 'nor is one whose list is not an array');
  eq(plain(L.normalize({ list: [] })), { current: null, list: [] }, 'an empty library is a library');
  eq(plain(L.migrate(2, { current: 'a', list: [{ id: 'a', name: 'One', title: 'One', steps }] })).current, 'a', 'migrate passes a v2 library through normalize');
}

/* 5. names */
{
  const ctx = context();
  const L = ctx.DkbLibrary;
  const list = [{ name: 'Rocks' }, { name: 'rocks (2)' }, { name: 'Leaves' }];
  eq(L.uniqueName(list, 'Minerals'), 'Minerals', 'a free name is kept');
  eq(L.uniqueName(list, 'Rocks'), 'Rocks (3)', 'a taken name gets the next free number, case-blind');
  eq(L.uniqueName(list, 'leaves'), 'leaves (2)', 'case-blind for the first clash too');
  eq(L.uniqueName(list, '  '), 'My key', 'a blank name falls back to "My key"');
  eq(L.uniqueName([], ' Spaced '), 'Spaced', 'and names are trimmed');
  const src = { title: 'K', steps: [{ id: 'x' }] };
  const e = L.entryFrom(src, 'Named');
  ok(e !== src && e.steps !== src.steps, 'entryFrom copies, it does not share');
  eq(e.name, 'Named', 'and takes the name it is given');
  ok(L.newId() !== L.newId(), 'two new ids differ');
}

/* 6. mutants: the checks above would catch a migration that lost something */
{
  const ctx = context();
  const L = ctx.DkbLibrary;
  const steps = JSON.parse(OLD).steps;
  // a migration that rebuilt the steps (dropping examples) must not look byte-identical
  const rebuilt = plain(L.migrate(0, { title: 'T', steps }));
  rebuilt.list[0].steps[1].b.examples = 'Basalt';
  ok(JSON.stringify(rebuilt.list[0].steps) !== JSON.stringify(steps), 'mutant: a lost example is visible to the byte comparison');
  // a library whose current was lost would not pass section 1's current check
  const lost = plain(L.migrate(0, { title: 'T', steps }));
  lost.current = null;
  ok(lost.current !== lost.list[0].id, 'mutant: a lost current is visible');
}

/* 7. two tabs (AI-282): merge() writes only what a tab changed */
{
  const ctx = context();
  const L = ctx.DkbLibrary;
  const st = t => [{ id: 's1', a: { text: t, leadsTo: '', result: 'R', examples: '' }, b: { text: 'n', leadsTo: '', result: 'S', examples: '' } }];
  const E = (id, name, t) => ({ id, name, title: name, steps: st(t || name) });
  // the reported case: tab A added "Tab A key"; tab B, which never saw it, edits "My key"
  const disk = { current: 'a', list: [E('m', 'My key'), E('a', 'Tab A key')] };
  const tabB = { current: 'm', list: [E('m', 'My key', 'edited in B')] };
  const out = plain(L.merge(disk, tabB, ['m'], []));
  eq(out.list.map(e => e.id), ['m', 'a'], 'a key the writing tab never saw is kept');
  eq(out.list[0].steps[0].a.text, 'edited in B', 'and the key it changed takes its edit');
  eq(out.current, 'm', 'current is the writing tab\'s');
  // a stale copy of a key the tab did not change never overwrites disk's
  const disk2 = { current: 'a', list: [E('m', 'My key', 'new on disk'), E('a', 'A')] };
  const stale = { current: 'a', list: [E('m', 'My key', 'old'), E('a', 'A', 'edit')] };
  const out2 = plain(L.merge(disk2, stale, ['a'], []));
  eq(out2.list[0].steps[0].a.text, 'new on disk', 'an unchanged stale entry does not overwrite disk');
  eq(out2.list[1].steps[0].a.text, 'edit', 'the changed one does');
  // delete: only the id asked for goes; a key added elsewhere stays
  const out3 = plain(L.merge({ current: 'm', list: [E('m', 'M'), E('x', 'X'), E('y', 'Y')] }, { current: 'm', list: [E('m', 'M'), E('x', 'X')] }, [], ['x']));
  eq(out3.list.map(e => e.id), ['m', 'y'], 'a delete removes that key only');
  // a stale tab's list missing a key does not delete it
  eq(plain(L.merge({ current: 'm', list: [E('m', 'M'), E('y', 'Y')] }, { current: 'm', list: [E('m', 'M')] }, [], [])).list.map(e => e.id), ['m', 'y'], 'a key missing from the tab\'s memory is not deleted');
  // a new key is appended; a changed key deleted elsewhere comes back (the edit wins)
  eq(plain(L.merge({ current: 'm', list: [E('m', 'M')] }, { current: 'n', list: [E('m', 'M'), E('n', 'N')] }, ['n'], [])).list.map(e => e.id), ['m', 'n'], 'a new key is added at the end');
  eq(plain(L.merge({ current: 'y', list: [E('y', 'Y')] }, { current: 'm', list: [E('m', 'M', 'typed')] }, ['m'], [])).list.map(e => e.id), ['y', 'm'], 'an edited key another tab deleted is written back, not lost');
  // current falls back when the tab's current is gone
  eq(plain(L.merge({ current: 'y', list: [E('y', 'Y'), E('z', 'Z')] }, { current: 'gone', list: [] }, [], [])).current, 'y', 'current falls back to disk\'s');
  eq(plain(L.merge({ current: 'x', list: [E('x', 'X'), E('z', 'Z')] }, { current: 'm', list: [] }, [], ['x'])).current, 'z', 'then to the first key');
  eq(plain(L.merge(null, { current: 'n', list: [E('n', 'N')] }, ['n'], [])).list.map(e => e.id), ['n'], 'an empty disk takes the new key');
  // pure
  const d0 = { current: 'm', list: [E('m', 'M')] }, d0s = JSON.stringify(d0);
  L.merge(d0, { current: 'm', list: [E('m', 'M', 'x')] }, ['m'], ['m']);
  eq(JSON.stringify(d0), d0s, 'merge changes neither argument');
  // the migration's id is the same in every tab that reads the same old value
  const a = plain(L.migrate(0, JSON.parse(OLD))), b = plain(L.migrate(0, JSON.parse(OLD)));
  eq(a.list[0].id, b.list[0].id, 'two tabs migrating the same old key give it one id');
  ok(a.list[0].id !== plain(L.migrate(0, { title: 'Other', steps: JSON.parse(OLD).steps })).list[0].id, 'a different old key gets a different id');
}

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
