// image.test.mjs — the pure half of dkb-image.js, 057's specimen pictures
// (improvement list S21, part 4). Pure Node, no browser.
//
//   node Tools/dichotomous-key-builder/test/image.test.mjs
//
// What it holds down:
//   nameKey(): a specimen name trimmed, inner spaces collapsed, lower case.
//   pictureOf(): the value under a name however it is typed, '' for a name
//   with none, an entry with no field, or a value that is not a picture.
//   setPicture(): puts a value, refuses anything that is not an `idb:`
//   reference or a base64 image data URL, takes one out with '', and drops
//   the field when its last picture goes, so a key without pictures is
//   stored exactly as before part 4; reports whether anything changed.
//   valuesIn(): every picture an entry holds. clean(): anything in the field
//   that could reach an <img src> other than a picture value is removed (a
//   URL, javascript:, an SVG data URL, a quote that would break an attribute),
//   and a field that is not an object goes; an entry without the field is
//   left exactly as it was.
//   Mutants: each rule above is broken in a copy of the module and the suite
//   must notice.
//
// Exits 1 on any failure.

import fs from 'node:fs';
import vm from 'node:vm';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const imgSrc = fs.readFileSync(path.join(here, '..', 'dkb-image.js'), 'utf8');

function load(src) {
  const ctx = {};
  vm.createContext(ctx);
  vm.runInContext(src, ctx);
  return ctx.DkbImage;
}

const REF = 'idb:h0123456789abcdef0123456789abcdef';
const REF2 = 'idb:hfedcba9876543210fedcba9876543210';
const PNG = 'data:image/png;base64,iVBORw0KGgo=';

function run(I, loud) {
  let passed = 0, failed = 0;
  const ok = (c, label) => { if (c) { passed++; return; } failed++; if (loud) console.log('  FAIL ' + label); };
  const eq = (a, b, label) => ok(JSON.stringify(a) === JSON.stringify(b), `${label} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);

  /* 1. names */
  eq(I.nameKey('  Red   Maple '), 'red maple', 'nameKey trims, collapses spaces, lower-cases');
  eq([I.nameKey(''), I.nameKey(null), I.nameKey(undefined)], ['', '', ''], 'nameKey of nothing is empty');

  /* 2. set and read */
  const e = { id: 'k1', name: 'Leaves', title: 'Leaves', steps: [] };
  const plain = JSON.stringify(e);
  eq(I.pictureOf(e, 'Red maple'), '', 'no field: no picture');
  eq(I.setPicture(e, 'Red maple', REF), true, 'setPicture reports a change');
  eq(e.specimenImages, { 'red maple': REF }, 'stored under the name key');
  eq(I.pictureOf(e, ' RED  maple'), REF, 'read back however the name is typed');
  eq(I.setPicture(e, 'red maple', REF), false, 'the same value again is no change');
  eq(I.setPicture(e, 'Sugar maple', PNG), true, 'an inline image is accepted');
  eq(I.valuesIn(e).sort(), [PNG, REF].sort(), 'valuesIn lists both');
  for (const bad of ['https://example.org/x.png', 'javascript:alert(1)', 'data:image/svg+xml;base64,PHN2Zz4=', 'idb:h"onerror=x', 'idb:', 42, {}]) {
    eq(I.setPicture(e, 'Bad', bad), false, 'refused: ' + JSON.stringify(bad));
  }
  eq(I.pictureOf(e, 'bad'), '', 'nothing stored for a refused value');
  eq(I.setPicture(e, '   ', REF), false, 'a blank name takes no picture');

  /* 3. take out; the field goes with the last one */
  eq(I.setPicture(e, 'Nobody', ''), false, 'removing a picture that is not there is no change');
  eq(I.setPicture(e, 'sugar maple', ''), true, 'remove one');
  eq(e.specimenImages, { 'red maple': REF }, 'the other stays');
  eq(I.setPicture(e, 'Red Maple', ''), true, 'remove the last');
  eq(JSON.stringify(e), plain, 'the entry is exactly as it was before any picture');
  eq(I.valuesIn(e), [], 'valuesIn of no field is empty');

  /* 4. clean */
  const dirty = { id: 'k2', steps: [], specimenImages: {
    'red maple': REF, 'oak': 'https://evil.example/x.png', 'elm': 'javascript:alert(1)', 'ash': 'data:image/svg+xml;base64,PHN2Zz4=',
    'Pine': REF2, 'fir': 'idb:x" onerror="alert(1)', 'birch': PNG, '': REF } };
  eq(I.clean(dirty), true, 'clean reports a change');
  eq(dirty.specimenImages, { 'red maple': REF, birch: PNG }, 'clean keeps only picture values under proper name keys');
  const allBad = { steps: [], specimenImages: { oak: 'nope' } };
  I.clean(allBad);
  eq('specimenImages' in allBad, false, 'a field left empty is removed');
  const notObj = { steps: [], specimenImages: 'idb:abc' };
  eq(I.clean(notObj), true, 'a field that is not an object is a change');
  eq('specimenImages' in notObj, false, 'and is removed');
  const none = { id: 'k3', steps: [{ id: 'q1' }] };
  const noneJson = JSON.stringify(none);
  eq(I.clean(none), false, 'an entry with no field is no change');
  eq(JSON.stringify(none), noneJson, 'and is left exactly as it was');
  eq(I.clean({ steps: [], specimenImages: { 'red maple': REF } }), false, 'a clean field is no change');

  return { passed, failed };
}

console.log('057 specimen pictures (dkb-image.js, pure half)');
const real = run(load(imgSrc), true);

const mutants = [
  ['nameKey keeps case', s => s.replace(".replace(/\\s+/g, ' ').toLowerCase();", ".replace(/\\s+/g, ' ');")],
  ['nameKey keeps inner spaces', s => s.replace(".trim().replace(/\\s+/g, ' ').toLowerCase();", ".trim().toLowerCase();")],
  ['any string is a picture', s => s.replace("return typeof v === 'string' && (REF_RE.test(v) || INLINE_RE.test(v));", "return typeof v === 'string' && !!v;")],
  ['svg data URLs accepted', s => s.replace('(?:png|jpeg|gif|webp)', '(?:png|jpeg|gif|webp|svg\\+xml)')],
  ['empty field kept', s => s.replace("      if (!Object.keys(map).length) delete entry[FIELD];\n      return true;", "      return true;")],
  ['clean keeps bad values', s => s.replace("if (!isValue(map[k]) || k !== nameKey(k) || !k)", "if (!k)")],
  ['clean touches entries without the field', s => s.replace("if (!isObj(entry) || !Object.prototype.hasOwnProperty.call(entry, FIELD)) return false;", "if (!isObj(entry)) return false; if (!entry[FIELD]) { entry[FIELD] = {}; }")],
  ['pictureOf ignores the name key', s => s.replace('var k = nameKey(name);\n    if (!map', 'var k = String(name);\n    if (!map')],
  ['setPicture always reports a change', s => s.replace("if (map && map[k] === value) return false;", "")]
];
let missed = 0;
for (const [name, edit] of mutants) {
  const src = edit(imgSrc);
  if (src === imgSrc) { console.log('  FAIL mutant did not apply: ' + name); missed++; continue; }
  let r;
  try { r = run(load(src), false); } catch (e) { r = { failed: 1 }; }
  if (!r.failed) { console.log('  FAIL mutant survived: ' + name); missed++; }
}
console.log(`  ${mutants.length - missed} of ${mutants.length} mutants caught`);

const failed = real.failed + missed;
console.log(`\n${real.passed + mutants.length - missed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
