// format.test.mjs: CgFormat (Tools/citation-generator/cg-format.js), 082's formatting.
// The golden: every fixture in _fixtures.mjs, in MLA, APA and Chicago, must come out exactly as
// the page's own formatters wrote it before they moved into cg-format.js (golden-old.json,
// recorded by _record-golden.mjs from the page at a fixed commit), and so must the sort keys and
// the headings.
//   node Tools/citation-generator/test/format.test.mjs   (npm run test:citation-format)
// Pure Node, no browser, no port. Exits 1 on any failure.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import { FIXTURES, STYLES } from './_fixtures.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const SRC = fs.readFileSync(path.join(here, '..', 'cg-format.js'), 'utf8');
const GOLDEN = JSON.parse(fs.readFileSync(path.join(here, 'golden-old.json'), 'utf8'));

function load(src = SRC) {
  const ctx = {}; ctx.window = ctx; vm.createContext(ctx);
  vm.runInContext(src, ctx);
  return ctx.CgFormat;
}

const fails = [];
let passed = 0;
const ok = (cond, msg) => { if (cond) passed++; else fails.push(msg); };

const C = load();

// ---- the golden ----
ok(Object.keys(GOLDEN.fixtures).length === FIXTURES.length, `golden has ${Object.keys(GOLDEN.fixtures).length} fixtures, _fixtures.mjs ${FIXTURES.length}`);
const types = new Set(FIXTURES.map(f => f.type));
ok(C.TYPE_ORDER.every(t => types.has(t)), 'every type has a fixture: missing ' + C.TYPE_ORDER.filter(t => !types.has(t)).join(', '));
for (const fx of FIXTURES) {
  const g = GOLDEN.fixtures[fx.name];
  if (!g) { fails.push(`${fx.name}: not in golden-old.json`); continue; }
  for (const s of STYLES) {
    const got = C.format(s, fx.type, fx.fields);
    ok(got === g[s], `${fx.name} ${s}:\n     got ${JSON.stringify(got)}\n    want ${JSON.stringify(g[s])}`);
  }
  ok(C.sortKeyFor(fx.fields) === g.sortKey, `${fx.name} sort key: ${C.sortKeyFor(fx.fields)} vs ${g.sortKey}`);
}
for (const s of STYLES) ok(C.headingFor(s) === GOLDEN.headings[s], `heading ${s}`);

// ---- report ----
if (fails.length) {
  console.log(`FAIL citation-format: ${fails.length} failed, ${passed} passed`);
  fails.forEach(f => console.log('  FAIL ' + f));
  process.exit(1);
}
console.log(`PASS citation-format: ${passed} checks`);
