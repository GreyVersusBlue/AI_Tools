// preview-adopters-parts.test.mjs — the print-preview adopter suite is several suites (AI-480), and nothing may
// fall between them. No browser: it reads the table in _preview-adopters.mjs, the parts' own text, package.json
// and Tools/board-check/suites.json / suite-durations.json.
//
//   node Tools/print-kit/test/preview-adopters-parts.test.mjs
//
// Fails when: an adopter page is in no part or in two; a part's header ("Pages this suite opens", which is what
// the suite selector reads) does not name exactly the pages of the adopters it runs; a part file is missing, extra,
// or does not run its own number; the old single suite is still there; package.json, suites.json or
// suite-durations.json does not name every part; a part is timed over 12 minutes; `--only` with a number nobody
// holds, or with no number, passes. Exits 1 on any failure.

import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { TOOLS, PARTS, PORT0 } from './_preview-adopters.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const SITE = path.join(here, '..', '..', '..');
let passed = 0, failed = 0;
const ok = (c, m) => { if (c) { passed++; return true; } failed++; console.log('  FAIL ' + m); return false; };
const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), `${m} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);
console.log('print-preview adopter parts');

const rel = f => 'Tools/print-kit/test/' + f;
const partNumbers = Object.keys(PARTS).map(Number);
const fileOf = k => `smoke-preview-adopters-${k}.mjs`;
const numbers = [...new Set(TOOLS.map(t => t.n))];

// every adopter in exactly one part, no part holds one the table lacks
const held = {};
for (const k of partNumbers) for (const n of PARTS[k]) (held[n] = held[n] || []).push(k);
for (const n of numbers) eq(held[n] || [], [partNumbers.find(k => PARTS[k].includes(n))].filter(Boolean), `adopter ${n} is in exactly one part`);
for (const n of Object.keys(held)) ok(numbers.includes(n), `part table: ${n} is an adopter in TOOLS`);
for (const k of partNumbers) ok(PARTS[k].length > 0, `part ${k} is not empty`);
// both entries of a number that is in the table twice (134) stay together: --only runs by number
ok(numbers.length < TOOLS.length ? TOOLS.filter(t => TOOLS.filter(u => u.n === t.n).length > 1).every(t => held[t.n].length === 1) : true, 'an adopter number the table holds twice is in one part');

// the parts on disk
const onDisk = fs.readdirSync(here).filter(f => /^smoke-preview-adopters(-\d+)?\.mjs$/.test(f)).sort();
eq(onDisk, partNumbers.map(fileOf).sort(), 'the part files on disk are the parts of the table, and the old single suite is gone');
const headerPages = {};
for (const k of partNumbers) {
  const text = fs.existsSync(path.join(here, fileOf(k))) ? fs.readFileSync(path.join(here, fileOf(k)), 'utf8') : '';
  ok(new RegExp(`^await runPart\\(${k}\\);$`, 'm').test(text), `part ${k} runs its own number`);
  ok(/^import \{ runPart \} from '\.\/_preview-adopters\.mjs';$/m.test(text), `part ${k} imports the shared runner`);
  const block = (text.match(/Pages this suite opens[^\n]*\n((?:\/\/ {3}Tools\/[^\n]*\n)+)/) || [])[1] || '';
  const pages = block.split('\n').filter(Boolean).map(l => l.replace(/^\/\/ {3}/, '').replace(/ {3}\(.*$/, '').trim());
  headerPages[k] = pages;
  const want = [...new Set(TOOLS.filter(t => PARTS[k].includes(t.n)).map(t => 'Tools/' + t.file))];
  eq([...pages].sort(), [...want].sort(), `part ${k}: its header names exactly the pages of its adopters`);
}
// a page named by two parts' headers, or by none
const seen = {};
for (const k of partNumbers) for (const p of headerPages[k]) (seen[p] = seen[p] || []).push(k);
for (const t of TOOLS) eq((seen['Tools/' + t.file] || []).length, 1, `${t.n}: its page is named by exactly one part`);

// the wiring
const pkg = JSON.parse(fs.readFileSync(path.join(SITE, 'package.json'), 'utf8'));
eq(pkg.scripts['test:preview-adopters'], 'node Tools/print-kit/test/_preview-adopters-all.mjs', 'test:preview-adopters runs every part through the all-parts helper');
const suites = JSON.parse(fs.readFileSync(path.join(SITE, 'Tools/board-check/suites.json'), 'utf8')).suites;
const durations = JSON.parse(fs.readFileSync(path.join(SITE, 'Tools/board-check/suite-durations.json'), 'utf8')).seconds;
for (const k of partNumbers) {
  ok(suites.includes(rel(fileOf(k))), `suites.json lists part ${k}`);
  const d = durations[rel(fileOf(k))];
  ok(Number.isFinite(d) && d > 0, `suite-durations.json times part ${k} (${d})`);
  ok(d <= 720, `part ${k} is timed at ${d} s on CI, no more than 12 minutes`);
}
ok(!suites.includes(rel('smoke-preview-adopters.mjs')) && !(rel('smoke-preview-adopters.mjs') in durations), 'the old single suite is in neither suites.json nor suite-durations.json');
eq(suites.filter(s => /preview-adopters/.test(s) || /preview-adopters-parts/.test(s)).length, partNumbers.length + 1, 'suites.json holds the parts and this test, once each');
ok(suites.includes(rel('preview-adopters-parts.test.mjs')), 'suites.json lists this test');
ok(PORT0 > 11200, 'the ports of the parts start above the old ones');

// --only: a number nobody holds fails, with a message, and so does no number; neither opens a browser
for (const args of [['--only', '999'], ['--only']]) {
  const r = spawnSync(process.execPath, [path.join(here, fileOf(partNumbers[0])), ...args], { encoding: 'utf8', timeout: 60000 });
  eq(r.status, 1, `${fileOf(partNumbers[0])} ${args.join(' ')} fails`);
  ok(/FAIL/.test(r.stdout) && !/passed/.test(r.stdout), `${args.join(' ')} says why and does not claim a pass`);
}
{
  const r = spawnSync(process.execPath, [path.join(here, '_preview-adopters-all.mjs'), '--only', '999'], { encoding: 'utf8', timeout: 60000 });
  eq(r.status, 1, 'the all-parts helper fails for a number nobody holds');
}

console.log(`${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
