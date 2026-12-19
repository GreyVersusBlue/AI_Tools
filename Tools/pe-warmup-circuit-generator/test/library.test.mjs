// library.test.mjs — 069's exercise library (pwc-library.js), in pure Node.
//
//   node Tools/pe-warmup-circuit-generator/test/library.test.mjs
//
// The library is data a teacher puts on a printed card, so the shape is pinned:
// 55 entries, the per-category counts, three tiers each (short enough for a
// share link), unique ids, nothing empty, no max-effort or medical wording.
// PWC_LIBRARY_FILE points the suite at another copy; the deliberate-break runs
// use it. Exits 1 on any failure.

import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const file = process.env.PWC_LIBRARY_FILE || path.join(here, '..', 'pwc-library.js');
await import(pathToFileURL(file).href);
const L = globalThis.PwcLibrary;

let passed = 0, failed = 0;
const ok = (cond, label) => {
  if (cond) { passed++; return true; }
  failed++; console.log('  FAIL ' + label); return false;
};
const eq = (a, b, label) => ok(JSON.stringify(a) === JSON.stringify(b), `${label} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);

console.log('shape');
eq(L.EXERCISES.length, 55, '55 entries');
eq(L.CATEGORIES.map((c) => c.id), ['warmup', 'basketball', 'volleyball', 'soccer', 'cooldown'], 'five categories in order');
const want = { warmup: 15, basketball: 10, volleyball: 10, soccer: 10, cooldown: 10 };
for (const c of L.CATEGORIES) {
  eq(L.byCategory(c.id).length, want[c.id], `${c.id}: ${want[c.id]} entries`);
  ok(typeof c.label === 'string' && c.label.length > 0, `${c.id}: has a label`);
}
eq(L.EXERCISES.filter((x) => !want[x.cat]).length, 0, 'every entry is in a known category');

console.log('entries');
const ids = new Set(), names = new Set();
for (const x of L.EXERCISES) {
  ok(/^[a-z]{2}-[a-z0-9-]+$/.test(x.id), `${x.id}: id shape`);
  ids.add(x.id); names.add(x.cat + '|' + x.name);
  ok(x.emoji && x.name && x.instructions, `${x.id}: emoji, name and instructions are filled`);
  ok(x.name.length <= 40, `${x.id}: name fits a card (${x.name.length})`);
  ok(x.instructions.length >= 40 && x.instructions.length <= 260, `${x.id}: instructions length ${x.instructions.length}`);
  ok(Array.isArray(x.tiers) && x.tiers.length === 3, `${x.id}: three tiers`);
  ok(x.tiers.every((t) => typeof t === 'string' && t.length > 0 && t.length <= L.TIER_MAX), `${x.id}: each tier is 1-${L.TIER_MAX} characters`);
  ok(new Set(x.tiers).size === 3, `${x.id}: the three tiers differ`);
  ok(L.byId(x.id) === x, `${x.id}: byId finds it`);
  ok(x.id.slice(0, 2) === { warmup: 'wu', basketball: 'bb', volleyball: 'vb', soccer: 'sc', cooldown: 'cd' }[x.cat], `${x.id}: id prefix matches ${x.cat}`);
}
eq(ids.size, 55, 'ids are unique');
eq(names.size, 55, 'names are unique inside a category');

console.log('safety wording');
// A cue never promises a result, never asks for a maximum, never gives medical advice.
const banned = /\b(max(imum|imal)?|all[- ]out|as (many|fast|hard) as|to failure|until you (drop|fail)|burn|lose weight|cure|treat|heal|injur(y|ies)|pain relief|doctor|diagnos|no pain no gain|push through (the )?pain)\b/i;
for (const x of L.EXERCISES) {
  ok(!banned.test(x.instructions + ' ' + x.name + ' ' + x.tiers.join(' ')), `${x.id}: no max-effort or medical wording`);
}
// Every cue carries at least one safety cue word.
const cue = /(land|soft|balance|control|clear|careful|gentl|comfortable|relax|slow|easy|stay|keep|watch|check|wait|space|only|never|start|do not|knees|warm|stop)/i;
for (const x of L.EXERCISES) ok(cue.test(x.instructions), `${x.id}: has a safety or form cue`);

console.log('cool-down holds');
const ONE_SIDE = ['cd-quad', 'cd-hamstring', 'cd-calf', 'cd-triceps', 'cd-shoulder', 'cd-side-reach', 'cd-seated-twist', 'cd-hip-flexor'];
for (const x of L.byCategory('cooldown')) {
  eq(x.tiers, ONE_SIDE.includes(x.id) ? ['20 sec each side', '25 sec each side', '30 sec each side'] : ['20 sec', '25 sec', '30 sec'], `${x.id}: holds are 20 / 25 / 30 seconds, each side where it has two`);
  ok(/never pain/.test(x.instructions) && /do not bounce/.test(x.instructions), `${x.id}: says never pain and do not bounce`);
}

console.log('helpers');
eq(L.tierLine(['10 reps', '15 reps', '20 reps']), 'B 10 reps / S 15 reps / A 20 reps', 'tierLine');
eq(L.tierLine(['10', '', '20']), '', 'tierLine needs all three');
eq(L.tierLine(null), '', 'tierLine of nothing');
eq(L.cleanTiers(['a', 'b']), ['a', 'b', ''], 'cleanTiers pads to three');
eq(L.cleanTiers(['', '', '']), null, 'cleanTiers: all blank is null');
eq(L.cleanTiers('x'), null, 'cleanTiers: not an array is null');
eq(L.cleanTiers(['x'.repeat(50), 1, null])[0].length, 30, 'cleanTiers clips to 30');
eq(L.cleanTiers([' a  b ', 'c', 'd']), ['a b', 'c', 'd'], 'cleanTiers trims and collapses spaces');
eq(L.cleanTiers(['a', 'b', 'c', 'd']).length, 3, 'cleanTiers keeps three');

console.log(`${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
