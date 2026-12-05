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
//   S25 adds:
//   - 22 keys in all (the ten, nine GHS pictograms, three equipment signs),
//     unique; the ten old paths byte-identical to S23's (frozen as hashes);
//     `list` and `hazards()` unchanged, so 065 and 013 see what they saw;
//   - every new path is well-formed SVG markup with only literal standard
//     colours, a GHS pictogram is the red-bordered diamond, and each new
//     entry has a short name and a one-line meaning;
//   - the three picker groups cover every key once;
//   - 074's three ready-made sets name only keys that exist.
//
// Exits 1 on any failure.

import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import crypto from 'node:crypto';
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
ok(/var SYMBOLS = SafetySymbols\.all;/.test(read('Tools/074-science-safety-label-maker.html')), '074\'s SYMBOLS is the shared list (all 22 since S25)');

console.log('\nsafety-symbols — S25: the GHS pictograms and equipment signs');
const OLD_PATHS = { flammable: '30255e78bafbf145', corrosive: '263c7f95bcc58d9b', toxic: 'bd452c15bfb4f957', biohazard: '0f76fc90952d1c5c',
  electrical: '8ae3a702c6a7d289', sharp: 'b066747cadb580a1', eyeprotect: 'a742a355358a9237', hot: 'ecba1135e55224f4', fragile: '88bd442e28143f5b', none: '6bc4a0143aabd027' };
const sha = t => crypto.createHash('sha256').update(t).digest('hex').slice(0, 16);
eq(Object.fromEntries(S.list.map(s => [s.key, sha(s.path)])), OLD_PATHS, 'the ten old paths are byte-identical to S23\'s');
const GHS_KEYS = ['ghs01', 'ghs02', 'ghs03', 'ghs04', 'ghs05', 'ghs06', 'ghs07', 'ghs08', 'ghs09'];
const EQ_KEYS = ['eyewash', 'extinguisher', 'firstaid'];
eq(S.ghs.map(s => s.key), GHS_KEYS, 'the nine GHS keys');
eq(S.equipment.map(s => s.key), EQ_KEYS, 'the three equipment signs');
eq(S.all.map(s => s.key), KEYS.concat(GHS_KEYS, EQ_KEYS), 'all is the 22: list, ghs, equipment');
eq(new Set(S.all.map(s => s.key)).size, 22, 'the 22 keys are unique');
eq(new Set(S.all.map(s => s.name)).size, 22, 'and so are the 22 names');
for (const k of GHS_KEYS.concat(EQ_KEYS)) ok(S.byKey(k) && S.byKey(k).key === k && S.svg(k).includes(S.byKey(k).path), k + ': byKey and svg know it');

/** A small well-formedness check for an SVG body: every tag is one of the
    shapes we draw, attributes are name="value", and tags nest and close. */
const TAGS = new Set(['path', 'circle', 'ellipse', 'rect', 'g', 'line', 'polygon']);
function wellFormed(body) {
  const stack = [];
  const re = /<(\/?)([a-z]+)((?:\s+[a-z-]+="[^"<>]*")*)\s*(\/?)>/g;
  let at = 0, m;
  while ((m = re.exec(body))) {
    if (m.index !== at) return false;
    at = re.lastIndex;
    if (!TAGS.has(m[2])) return false;
    if (m[1]) { if (stack.pop() !== m[2]) return false; }
    else if (!m[4]) stack.push(m[2]);
  }
  return at === body.length && stack.length === 0;
}
ok(S.all.every(s => wellFormed(s.path)), 'every one of the 22 paths is well-formed SVG markup of shapes');
ok(!wellFormed('<path d="M0 0"><circle r="1"/>') && !wellFormed('<script/>') && !wellFormed('<path d="x" onload="y"/>x'), 'and the check refuses an unclosed tag, a script and stray text');
const COLOURS = new Set(['#fff', '#111', '#c8102e', '#11713f', 'none']);
for (const s of S.ghs.concat(S.equipment)) {
  const used = [...s.path.matchAll(/(?:fill|stroke)="([^"]*)"/g)].map(m => m[1]);
  ok(used.length && used.every(c => COLOURS.has(c)), s.key + ': only the standard literal colours (' + [...new Set(used)].join(' ') + ')');
  ok(!/currentColor|var\(/.test(s.path), s.key + ': a standard sign does not follow the theme');
  ok(typeof s.short === 'string' && s.short.length > 2 && typeof s.meaning === 'string' && /^[A-Z][^<>]{10,140}\.$/.test(s.meaning), s.key + ': a short name and a one-line meaning');
}
ok(S.ghs.every(s => s.path.startsWith('<path d="M16 1l15 15-15 15L1 16z" fill="#fff" stroke="#c8102e" stroke-width="2.4"/>')), 'every GHS pictogram is the red-bordered white diamond');
ok(S.ghs.every(s => s.name.endsWith('(' + s.key.toUpperCase() + ')')), 'and its name ends with its GHS code');
ok(/district/.test(S.NOTE) && /classroom/.test(S.NOTE), 'NOTE says the labels are for the classroom and names the district plan');

console.log('\nsafety-symbols — S25: the picker groups');
const G = S.groups();
eq(G.map(g => g.name), ['Chemical hazards (GHS)', 'Other hazards', 'Equipment and first aid'], 'the three groups, in order');
eq(G.flatMap(g => g.keys).sort(), S.all.map(s => s.key).sort(), 'between them every key, once');
eq(G[1].keys, S.hazards().map(s => s.key), '"Other hazards" is hazards()');
G[0].keys.push('x');
eq(S.groups()[0].keys.length, 9, 'groups() hands back a fresh copy');

console.log('\nsafety-symbols — S25: 074\'s ready-made sets');
const pw = {}; pw.window = pw;
vm.runInContext(read('Tools/science-safety-label-maker/presets.js'), vm.createContext(pw), { filename: 'presets.js' });
const P = pw.SslmPresets;
eq(P.map(p => p.name), ['Chemical storage', 'Bio bench', 'Physics cart'], 'three sets');
eq(P.map(p => p.labels.length), [8, 6, 6], 'of 8, 6 and 6 labels');
const bad = P.flatMap(p => p.labels.filter(l => !S.byKey(l.symbol)).map(l => p.id + ':' + l.symbol));
eq(bad, [], 'every label names a key that exists');
ok(P.every(p => p.labels.every(l => l.qty === 1 && typeof l.text === 'string' && l.text.trim() === l.text && l.text)), 'every label is one copy of a non-empty text');
eq(P[0].labels.map(l => l.symbol), ['ghs02', 'ghs05', 'ghs05', 'ghs03', 'ghs06', 'ghs07', 'ghs04', 'ghs09'], 'the chemical storage set uses the GHS pictograms the spec names');
ok(read('Tools/074-science-safety-label-maker.html').includes('<script src="science-safety-label-maker/presets.js"></script>'), '074 loads the sets');

console.log(`\n${passed} passed, ${failed} failed`);
if (failed) { fails.forEach(f => console.log('  - ' + f)); process.exit(1); }
