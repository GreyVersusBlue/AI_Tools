// safety-symbols.test.mjs — _shared/safety-symbols.js, the lab hazard symbols (S23).
// Plain Node, no browser.
//
//   node Tools/safety-symbols/test/safety-symbols.test.mjs     (npm run test:safety-symbols)
//
// What it holds down:
//   - the ten keys, in 074's order, are the ones saved labels and 065 templates
//     store (a rename would strand them), each with a name, a colour and a path;
//   - hazards() is the nine without the equipment box;
//   - byKey() and svg() know only those keys: anything else (a key from a link,
//     a prototype name, a non-string) gives null / '', never markup;
//   - svg() is a well-formed 32 x 32 SVG coloured by the entry's colour, with
//     nothing but the entry's own constant path inside it;
//   - 074 and 065 read the module and neither keeps an inline copy of the art.
//
// Exits 1 on any failure.

import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { SITE } from '../../board-check/harness.mjs';

let passed = 0, failed = 0;
const fails = [];
const ok = (cond, label) => {
  if (cond) { passed++; return true; }
  failed++; fails.push(label); console.log('  FAIL ' + label); return false;
};
const eq = (a, b, label) =>
  ok(JSON.stringify(a) === JSON.stringify(b), `${label} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);
const read = f => fs.readFileSync(path.join(SITE, ...f.split('/')), 'utf8');

const win = {};
win.window = win;
vm.runInContext(read('_shared/safety-symbols.js'), vm.createContext(win), { filename: 'safety-symbols.js' });
const S = win.SafetySymbols;

console.log('safety-symbols — the list');
const KEYS = ['flammable', 'corrosive', 'toxic', 'biohazard', 'electrical', 'sharp', 'eyeprotect', 'hot', 'fragile', 'none'];
eq(S.list.map(s => s.key), KEYS, 'the ten keys, in 074\'s order');
ok(S.list.every(s => typeof s.name === 'string' && s.name && /^var\(--[a-z0-9-]+\)$/.test(s.color) && /^<(path|circle|ellipse|rect) /.test(s.path)),
  'each has a name, a var() colour and an SVG body');
eq(new Set(S.list.map(s => s.name)).size, 10, 'and the names are all different');
eq(S.hazards().map(s => s.key), KEYS.slice(0, 9), 'hazards() is the nine without the equipment box');
ok(S.hazards()[0] === S.list[0], 'and hands back the same entries, not copies');

console.log('\nsafety-symbols — lookups');
ok(S.byKey('hot') === S.list[7], 'byKey finds an entry');
for (const bad of ['', 'HOT', 'constructor', '__proto__', 'toString', null, undefined, 7, {}]) {
  eq(S.byKey(bad), null, 'byKey(' + JSON.stringify(bad) + ') is null');
  eq(S.svg(bad), '', 'svg(' + JSON.stringify(bad) + ') is empty');
}
eq(S.node('nope'), null, 'node() of an unknown key is null');

console.log('\nsafety-symbols — the markup');
for (const s of S.list) {
  const m = S.svg(s.key);
  ok(m.startsWith('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32" aria-hidden="true" focusable="false" style="color:' + s.color + '">') &&
     m.endsWith(s.path + '</svg>'), s.key + ': svg() is the 32 x 32 frame, the colour and the entry\'s own path');
  eq((m.match(/<svg/g) || []).length, 1, s.key + ': one <svg>');
}

console.log('\nsafety-symbols — who reads it');
for (const f of ['Tools/074-science-safety-label-maker.html', 'Tools/065-lab-report-template-builder.html']) {
  const html = read(f);
  ok(html.includes('<script src="../_shared/safety-symbols.js"></script>'), f + ' loads the module');
  ok(!S.list.some(s => html.includes(s.path)), f + ' keeps no inline copy of any symbol\'s art');
}
ok(/var SYMBOLS = SafetySymbols\.list;/.test(read('Tools/074-science-safety-label-maker.html')), '074\'s SYMBOLS is the shared list');

console.log(`\n${passed} passed, ${failed} failed`);
if (failed) { fails.forEach(f => console.log('  - ' + f)); process.exit(1); }
