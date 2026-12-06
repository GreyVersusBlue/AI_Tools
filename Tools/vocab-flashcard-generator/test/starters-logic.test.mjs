// starters-logic.test.mjs — pure-logic checks for vfg-starters.js (improvement list E03): 040's
// starter word lists. No browser.
//
//   node Tools/vocab-flashcard-generator/test/starters-logic.test.mjs
//
// Holds the packs to the rules in the file's header: the ids and counts, the word shape (exactly
// WordList's less the id, unchanged by WordList.normalizeWord), the part of speech and tag sets,
// definitions of at most 15 words that never use the term, an example holding the term as spelled
// for every word that is not an affix (so Fill in the blank uses it, through vfg-study.js's own
// blankOut), no repeated term inside a pack, and asList() handing out a copy. The content itself
// was read by a second model; this suite cannot judge whether a definition is right.
//
// Exits 1 on any failure.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const dir = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(dir, '..', '..', '..');
const shim = {};
new Function('window', fs.readFileSync(path.join(dir, '..', 'vfg-starters.js'), 'utf8'))(shim);
for (const f of ['vfg-printables.js', 'vfg-study.js']) new Function('global', fs.readFileSync(path.join(dir, '..', f), 'utf8'))(shim);
new Function('window', fs.readFileSync(path.join(root, '_shared', 'word-list.js'), 'utf8'))(shim);
const { VfgStarters: V, VfgStudy: S, WordList: WL } = shim;

let failures = 0, checks = 0;
function ok(cond, msg) { checks++; if (!cond) { failures++; console.error('FAIL: ' + msg); } }
function eq(a, b, msg) { ok(JSON.stringify(a) === JSON.stringify(b), msg + ' — got ' + JSON.stringify(a) + ', want ' + JSON.stringify(b)); }

ok(V && Array.isArray(V.packs), 'VfgStarters.packs is published');
ok(WL && typeof WL.normalizeWord === 'function', 'WordList.normalizeWord is reachable');

/* ---- the packs, their ids and counts (part 1 of E03) ---- */
const WANT = { argument: 30, informational: 30, affixes: 40 };
eq(V.packs.map((p) => p.id), Object.keys(WANT), 'the pack ids, in order');
for (const p of V.packs) eq(p.words.length, WANT[p.id], `pack ${p.id} count`);
eq(V.packs.reduce((n, p) => n + p.words.length, 0), 100, 'part 1 ships 100 words');
const aff = V.get('affixes').words;
eq(aff.filter((w) => w.partOfSpeech === 'prefix').length, 25, '25 prefixes');
eq(aff.filter((w) => w.partOfSpeech === 'suffix').length, 15, '15 suffixes');
eq(new Set(V.packs.map((p) => p.name)).size, V.packs.length, 'pack names are distinct (a name is the list name)');
for (const p of V.packs) {
  ok(typeof p.name === 'string' && p.name.trim() === p.name && p.name, `pack ${p.id} has a name`);
  ok(typeof p.description === 'string' && p.description.length > 10, `pack ${p.id} has a description`);
  ok(typeof p.grade === 'string' && p.grade, `pack ${p.id} has a grade`);
}
ok(V.get('nope') === null && V.asList('nope') === null, 'an unknown id is null');

/* ---- every word ---- */
const POS = new Set(['noun', 'verb', 'adjective', 'adverb', 'prefix', 'suffix', 'root']);
const TAGS = new Set(['greek', 'latin', 'prefix', 'suffix', 'tier2', 'argument', 'informational', 'grade:6', 'grade:7', 'grade:8']);
const KEYS = ['term', 'definition', 'example', 'partOfSpeech', 'tags'];
const isAffix = (w) => w.partOfSpeech === 'prefix' || w.partOfSpeech === 'suffix';
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const wholeWord = (text, word) => new RegExp('(^|[^\\p{L}\\p{M}\\p{N}])' + esc(word) + '(?![\\p{L}\\p{M}\\p{N}])', 'iu').test(text);
let words = 0, inCloze = 0;
for (const p of V.packs) {
  const seen = new Set();
  for (const w of p.words) {
    words++;
    const at = `${p.id}/${w.term}`;
    eq(Object.keys(w).sort(), KEYS.slice().sort(), `${at}: exactly the WordList fields less id`);
    ok(!('id' in w), `${at}: no id`);
    const n = WL.normalizeWord(w);
    ok(n && n.id === '', `${at}: normalizeWord takes it and gives no id`);
    for (const k of KEYS) eq(n[k], w[k], `${at}: normalizeWord leaves ${k} as written`);
    ok(POS.has(w.partOfSpeech), `${at}: part of speech ${w.partOfSpeech}`);
    ok(w.tags.length > 0 && w.tags.every((t) => TAGS.has(t)), `${at}: tags from the fixed set (${w.tags})`);
    ok(!w.tags.some((t) => /^unit:/i.test(t)), `${at}: no unit: tag`);
    ok(!/[|\t\n]/.test(w.term + w.definition + w.example), `${at}: no character the 040 text form splits on`);
    const dw = w.definition.split(/\s+/).filter(Boolean).length;
    ok(dw >= 1 && dw <= 15, `${at}: definition is ${dw} words (at most 15)`);
    ok(w.definition === w.definition.trim() && !/\.$/.test(w.definition), `${at}: definition trimmed, no closing full stop`);
    if (w.partOfSpeech === 'verb') ok(/^to /.test(w.definition), `${at}: a verb's definition starts "to"`);
    ok(/^[A-Z].*[.?!]$/.test(w.example), `${at}: the example is a sentence`);
    const lc = w.term.toLowerCase();
    ok(!seen.has(lc), `${at}: term is not repeated in the pack`);
    seen.add(lc);
    if (isAffix(w)) {
      const bare = w.term.replace(/-/g, '');
      ok((w.partOfSpeech === 'prefix') === /-$/.test(w.term) && (w.partOfSpeech === 'suffix') === /^-/.test(w.term), `${at}: an affix's hyphen is on the joining side`);
      ok(!wholeWord(w.definition, bare), `${at}: the definition does not use the affix`);
      ok(new RegExp(w.partOfSpeech === 'prefix' ? '\\b' + esc(bare) : esc(bare) + '\\b', 'i').test(w.example), `${at}: the example has a word built on the affix`);
      ok(w.tags.includes(w.partOfSpeech), `${at}: tagged ${w.partOfSpeech}`);
    } else {
      ok(!wholeWord(w.definition, w.term), `${at}: the definition does not use the term`);
      ok(!w.definition.toLowerCase().includes(lc), `${at}: the definition does not contain the term at all`);
      ok(w.example.includes(w.term) && wholeWord(w.example, w.term), `${at}: the example holds the term exactly as spelled`);
      const b = S.blankOut(w.example, w.term);
      ok(b && b.answer === w.term, `${at}: Fill in the blank finds the term in the example`);
      if (b) inCloze++;
      ok(w.tags.includes(p.id), `${at}: tagged ${p.id}`);
    }
  }
}
eq(words, 100, 'every word was read');
eq(inCloze, 60, 'the 60 non-affix words all work in Fill in the blank');

/* ---- what the page hands the Word Lists review ---- */
for (const p of V.packs) {
  const l = V.asList(p.id);
  eq(l.name, p.name, `asList(${p.id}) is named for the pack`);
  eq(l.words, p.words, `asList(${p.id}) holds the pack's words`);
  l.words[0].term = 'changed'; l.words[0].tags.push('x');
  ok(p.words[0].term !== 'changed' && !p.words[0].tags.includes('x'), `asList(${p.id}) is a copy`);
}

/* ---- the cloze sheet: the affix pack is left out word for word, the others are whole ---- */
const cl = S.cloze(V.get('affixes').words, {});
ok(!cl.ok && cl.skipped.length === 40, 'Fill in the blank leaves out every affix card, and says so');
const ci = S.cloze(V.get('informational').words, {});
ok(ci.ok && ci.rows.length === 30 && ci.skipped.length === 0, 'Fill in the blank uses every informational word');
const ca = S.cloze(V.get('argument').words, {});
ok(ca.ok && ca.rows.length === 30 && ca.skipped.length === 0, 'Fill in the blank uses every argument word');

console.log(failures ? `starters-logic: ${failures} of ${checks} checks FAILED` : `starters-logic: all ${checks} checks passed`);
process.exit(failures ? 1 : 0);
