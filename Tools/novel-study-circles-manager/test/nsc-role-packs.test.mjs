// nsc-role-packs.test.mjs — 027's skill-role pack (improvement E07), in pure Node.
//
//   node Tools/novel-study-circles-manager/test/nsc-role-packs.test.mjs   (npm run test:nsc-role-packs-core)
//
// nsc-role-packs.js is data plus two helpers. Held here: six roles with the names the spec lists; four prompts and
// four stems each, every one a non-empty single line; a prompt has exactly one question mark; a stem has a "..." blank
// and ends with "..." (or "...?" for a question stem); no prompt or stem repeats anywhere in the pack; no pack role is
// named like one of 027's six classic roles (read from the page itself, so the two cannot drift); toRole() gives the
// stored record shape with newline-joined copies; find() finds by exact name and nothing else. NSC_FILE points at
// another copy (the deliberate-break runs use it). Exits 1 on any failure.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const file = process.env.NSC_FILE || path.join(here, '..', 'nsc-role-packs.js');
await import(pathToFileURL(file).href);
const P = globalThis.NscRolePacks;

let passed = 0, failed = 0;
const ok = (c, l) => { if (c) passed++; else { failed++; console.log('  FAIL ' + l); } };
const same = (a, b, l) => ok(JSON.stringify(a) === JSON.stringify(b), `${l} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);

console.log('027 — skill-role pack');

same(P.skill.map(r => r.name), ['Theme Tracker', 'Character Change Tracker', "Author's Craft Spotter", 'Figurative Language Finder', 'Questioner', 'Predictor'], 'the six roles, in order');

const seen = new Set();
for (const r of P.skill) {
  same(Object.keys(r).sort(), ['name', 'prompts', 'stems'], `${r.name}: name, prompts, stems and nothing else`);
  same([r.prompts.length, r.stems.length], [4, 4], `${r.name}: four prompts and four stems`);
  for (const t of [...r.prompts, ...r.stems]) {
    ok(typeof t === 'string' && t.trim() === t && t.length > 8 && !/\n/.test(t), `${r.name}: "${t}" is one trimmed line`);
    ok(!seen.has(t.toLowerCase()), `${r.name}: "${t}" appears once in the pack`);
    seen.add(t.toLowerCase());
  }
  for (const p of r.prompts) {
    ok((p.match(/\?/g) || []).length === 1, `${r.name}: prompt "${p}" has exactly one question mark`);
    ok(!p.includes('...'), `${r.name}: prompt "${p}" has no blank`);
  }
  for (const s of r.stems) ok(/\.\.\.\??$/.test(s), `${r.name}: stem "${s}" ends with "..."`);
}

// The classic roles, read off the page so a renamed default is caught here.
const page = fs.readFileSync(path.join(here, '..', '..', '027-novel-study-circles-manager.html'), 'utf8');
const m = page.match(/var DEFAULT_ROLES = \[([^\]]*)\]/);
ok(!!m, 'DEFAULT_ROLES found in the page');
const classic = m ? [...m[1].matchAll(/'([^']+)'/g)].map(x => x[1]) : [];
same(classic.length, 6, 'six classic roles');
const key = n => n.trim().replace(/\s+/g, ' ').toLowerCase();
for (const r of P.skill) ok(!classic.some(c => key(c) === key(r.name)), `${r.name} is not named like a classic role`);
ok(new Set(P.skill.map(r => key(r.name))).size === 6, 'no two pack roles share a name');

// toRole: the stored shape, copies.
const rec = P.toRole(P.skill[4]);
same(rec, { name: 'Questioner', prompts: P.skill[4].prompts.join('\n'), stems: P.skill[4].stems.join('\n') }, 'toRole gives { name, prompts, stems } joined by newlines');
rec.prompts = 'changed';
same(P.skill[4].prompts.length, 4, 'changing the record leaves the pack alone');

// find
same(P.find('Predictor') && P.find('Predictor').name, 'Predictor', 'find by exact name');
same(P.find('predictor'), null, 'find is exact');
same(P.find('constructor'), null, 'an inherited name is not a role');
same(P.find('Discussion Director'), null, 'a classic role is not in the pack');

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
