// wpg-tags.test.mjs — pure Node. The writing prompt's grade and purpose tags
// (wpg-tags.js, E05) against the bank they are keyed to.
//
//   node Tools/writing-prompt-generator/test/wpg-tags.test.mjs
//
// A tag is keyed by a prompt's exact text, so the one thing that must never
// happen silently is a prompt edited and its tag left behind: every key has to
// name a prompt. WPG_TAGS_FILE points the suite at a damaged copy.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const dir = path.join(here, '..');
const ctx = vm.createContext({});
ctx.global = ctx;
vm.runInContext(fs.readFileSync(path.join(dir, 'wpg-prompts.js'), 'utf8'), ctx);
vm.runInContext(fs.readFileSync(process.env.WPG_TAGS_FILE || path.join(dir, 'wpg-tags.js'), 'utf8'), ctx);
const BANK = ctx.WritingPrompts, T = ctx.WpgTags;

let passed = 0, failed = 0;
const fails = [];
const ok = (cond, label) => {
  if (cond) { passed++; return true; }
  failed++; fails.push(label); if (failed <= 40) console.log('  FAIL ' + label); return false;
};
const eq = (a, b, label) => ok(JSON.stringify(a) === JSON.stringify(b), `${label} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);

console.log('Writing prompt tags — grades and purposes');

const BANDS = Object.keys(BANK.PROMPTS);
const GENRES = BANK.GENRES.map(g => g.key);
const OLD = ['narrative', 'persuasive', 'descriptive', 'expository', 'creative'];
const NEW = ['response', 'analysis', 'poetry', 'cer'];
const PURPOSE_KEYS = T.PURPOSES.map(p => p.key);

/** The bank's prompts as { band, genre, text }. */
function bankItems(bank) {
  const out = [];
  for (const b of Object.keys(bank.PROMPTS)) for (const g of Object.keys(bank.PROMPTS[b])) {
    for (const text of bank.PROMPTS[b][g]) out.push({ band: b, genre: g, text });
  }
  return out;
}
/** TAGS keys that name no prompt in the bank. */
function orphanKeys(tags, bank) {
  const texts = new Set(bankItems(bank).map(i => i.text));
  return Object.keys(tags).filter(k => !texts.has(k));
}
const ITEMS = bankItems(BANK);

/* ── 1. the bank's shape is the one the page and the stored data rely on ── */
eq(BANDS, ['ms', 'hs'], 'the bands are ms then hs');
eq(GENRES.slice(0, 5), OLD, 'the five old genre keys are first and in their old order');
eq(GENRES.slice(5), NEW, 'the four E05 genres follow');
eq(Array.from(BANK.MIXED), OLD, '"All genres" mixes the five old genres only');
for (const b of BANDS) for (const g of GENRES) {
  ok(Array.isArray(BANK.PROMPTS[b][g]), `${b}/${g} has an array`);
}
for (const b of BANDS) for (const g of OLD) eq(BANK.PROMPTS[b][g].length, 20, `${b}/${g} still has its twenty prompts`);
// E05 session 2: 18 middle school prompts per new genre (6 for each grade) and
// 10 high school ones, so 72 + 40 = 112.
for (const g of NEW) eq(BANK.PROMPTS.ms[g].length, 18, `ms/${g} has eighteen prompts`);
for (const g of NEW) eq(BANK.PROMPTS.hs[g].length, 10, `hs/${g} has ten prompts`);
for (const g of NEW) for (const n of [6, 7, 8]) {
  eq(BANK.PROMPTS.ms[g].filter(text => (T.TAGS[text] && T.TAGS[text].grades || []).join() === String(n)).length, 6, `ms/${g} has six grade ${n} prompts`);
}
eq(NEW.reduce((sum, g) => sum + BANK.PROMPTS.ms[g].length, 0), 72, '72 new middle school prompts');
eq(NEW.reduce((sum, g) => sum + BANK.PROMPTS.hs[g].length, 0), 40, '40 new high school prompts');
// The content brief's mechanical rules: a full stop or question mark at the end,
// plain ASCII, no title; reading prompts say "the text"; a poem is written; a
// CER prompt names a claim, a count of evidence and the reasoning.
const COUNT = /\b(one|two|three|a|each|every|single)\b.*\b(detail|details|evidence|examples?|pieces?|passages?|quotations?|sentences?|line|lines|words?|moments|places|parts?)\b/i;
for (const b of BANDS) for (const g of NEW) for (const text of BANK.PROMPTS[b][g]) {
  const short = `${b}/${g} "${text.slice(0, 40)}"`;
  ok(/[.?]$/.test(text), `${short} ends with a full stop or question mark`);
  ok(/^[\x20-\x7e]+$/.test(text), `${short} is plain ASCII`);
  if (g !== 'poetry') ok(/\bthe text\b/.test(text), `${short} says "the text"`);
  if (g !== 'poetry') ok(COUNT.test(text), `${short} says how much evidence`);
  if (g === 'poetry') ok(/^(Write|Choose a poem)/.test(text) && /\b(poem|haiku|sonnet|cinquain|villanelle|ode|elegy|quatrains)\b/.test(text), `${short} asks for a poem`);
  if (g === 'cer') ok(/\bclaim\b/.test(text) && /\b(evidence|quotations?|examples?)\b/.test(text) && /\b(explain|reasoning)\b/i.test(text), `${short} names claim, evidence and reasoning`);
}
ok(new Set(ITEMS.map(i => i.text)).size === ITEMS.length, 'no prompt text appears twice in the bank');

/* ── 2. every tag names a prompt, and is well formed ──────────────────── */
const orphans = orphanKeys(T.TAGS, BANK);
ok(!orphans.length, `every TAGS key is a prompt in the bank (orphans: ${orphans.map(s => s.slice(0, 50)).join(' / ')})`);
for (const [text, tag] of Object.entries(T.TAGS)) {
  const short = text.slice(0, 40);
  ok(Array.isArray(tag.purposes) && tag.purposes.length >= 1, `"${short}" has at least one purpose`);
  ok((tag.purposes || []).every(p => PURPOSE_KEYS.includes(p)), `"${short}" names only known purposes`);
  ok(new Set(tag.purposes).size === (tag.purposes || []).length, `"${short}" repeats no purpose`);
  if ('grades' in tag) {
    ok(Array.isArray(tag.grades) && tag.grades.length >= 1 && tag.grades.every(n => T.GRADES.includes(n)), `"${short}" names only grades 6, 7, 8`);
    const where = ITEMS.filter(i => i.text === text);
    ok(where.every(i => i.band === 'ms'), `"${short}" has grades and is a middle school prompt`);
  }
}
// a deliberate break: an edited prompt whose tag was left behind is caught
const edited = Object.assign({}, T.TAGS);
const firstKey = Object.keys(edited)[0];
edited[firstKey + ' (edited)'] = edited[firstKey];
delete edited[firstKey];
eq(orphanKeys(edited, BANK), [firstKey + ' (edited)'], 'a tag keyed to a prompt that was edited is reported');

/* ── 3. the four new genres are tagged one by one ─────────────────────── */
for (const g of NEW) {
  for (const text of BANK.PROMPTS.ms[g]) {
    const tag = T.TAGS[text];
    ok(!!tag && Array.isArray(tag.grades) && tag.grades.length === 1, `ms/${g} "${text.slice(0, 40)}" is tagged with exactly one grade`);
  }
  for (const text of BANK.PROMPTS.hs[g]) {
    const tag = T.TAGS[text];
    ok(!!tag && !('grades' in tag), `hs/${g} "${text.slice(0, 40)}" is tagged, with no grade`);
  }
  for (const n of T.GRADES) {
    ok(BANK.PROMPTS.ms[g].some(text => (T.TAGS[text] && T.TAGS[text].grades || []).includes(n)), `ms/${g} has a grade ${n} prompt`);
  }
}

/* ── 4. defaults ──────────────────────────────────────────────────────── */
for (const g of GENRES) {
  const d = T.DEFAULT_PURPOSES[g];
  ok(Array.isArray(d) && d.length && d.every(p => PURPOSE_KEYS.includes(p)), `${g} has default purposes`);
}
eq(Array.from(T.DEFAULT_PURPOSES.narrative), ['quick-write', 'journal'], 'narrative defaults to quick write and journal');
eq(Array.from(T.DEFAULT_PURPOSES.descriptive), ['quick-write', 'journal'], 'descriptive defaults to quick write and journal');
eq(Array.from(T.DEFAULT_PURPOSES.persuasive), ['assessment'], 'persuasive defaults to assessment');
eq(Array.from(T.DEFAULT_PURPOSES.expository), ['assessment'], 'expository defaults to assessment');
eq(Array.from(T.DEFAULT_PURPOSES.creative), ['creative', 'quick-write'], 'creative defaults to creative and quick write');
eq(T.PURPOSES.map(p => p.label), ['Quick write', 'Journal', 'On-demand assessment', 'Creative'], 'the purpose labels');

/* ── 5. the helpers ───────────────────────────────────────────────────── */
const msNarr = { band: 'ms', genre: 'narrative', text: BANK.PROMPTS.ms.narrative[0] };
const hsNarr = { band: 'hs', genre: 'narrative', text: BANK.PROMPTS.hs.narrative[0] };
eq(T.gradesOf(msNarr), [6, 7, 8], 'an untagged ms prompt is for grades 6, 7 and 8');
eq(T.gradesOf(hsNarr), [], 'an hs prompt has no grade');
eq(T.purposesOf(msNarr), ['quick-write', 'journal'], 'an untagged prompt takes its genre default');
const g7 = { band: 'ms', genre: 'analysis', text: BANK.PROMPTS.ms.analysis[0] };
eq(T.gradesOf(g7), [7], 'a tagged ms prompt has its own grade');
eq(T.gradesOf({ band: 'hs', genre: 'analysis', text: g7.text }), [], 'a tagged text read as hs still has no grade');
const custom = { band: 'ms', genre: 'narrative', text: 'My own prompt.', purpose: 'assessment' };
eq(T.purposesOf(custom), ['assessment'], 'a teacher\'s own purpose wins');
eq(T.purposesOf({ band: 'ms', genre: 'cer', text: 'Mine.', purpose: 'nonsense' }), ['assessment'], 'an unknown own purpose falls back to the genre');
eq(T.purposesOf({ band: 'ms', genre: 'unknown', text: 'x' }), [], 'an unknown genre has no purpose');
eq(T.gradesOf(null), [], 'no item, no grade');
eq(T.purposesOf(undefined), [], 'no item, no purpose');
ok(T.matches(msNarr, {}) && T.matches(msNarr, { grade: 'any', purpose: 'any' }) && T.matches(msNarr, { grade: null }), 'no filter lets everything through');
ok(T.matches(msNarr, { grade: 7 }) && T.matches(msNarr, { grade: '7' }), 'grade 7 as a number or text');
ok(!T.matches(hsNarr, { grade: 7 }), 'a grade filter drops hs prompts');
ok(T.matches(g7, { grade: 7 }) && !T.matches(g7, { grade: 6 }) && !T.matches(g7, { grade: 8 }), 'a grade 7 prompt passes only grade 7');
ok(T.matches(msNarr, { purpose: 'journal' }) && !T.matches(msNarr, { purpose: 'assessment' }), 'a purpose filter reads the defaults');
ok(T.matches(custom, { purpose: 'assessment' }) && !T.matches(custom, { purpose: 'journal' }), 'a purpose filter reads a teacher\'s purpose');
ok(T.isPurpose('journal') && !T.isPurpose('Journal') && !T.isPurpose(undefined), 'isPurpose is exact');
ok(T.isGrade(6) && !T.isGrade('6') && !T.isGrade(9), 'isGrade takes the numbers 6, 7, 8');
eq(T.purposeLabel('assessment'), 'On-demand assessment', 'purposeLabel');
eq(T.purposeLabel('x'), '', 'purposeLabel of nothing');

/* ── 6. a grade filter over the whole bank never leaks another grade ──── */
for (const n of T.GRADES) {
  const got = ITEMS.filter(i => T.matches(i, { grade: n }));
  ok(got.length > 0 && got.every(i => i.band === 'ms' && T.gradesOf(i).includes(n)), `grade ${n}: ${got.length} prompts, all middle school and all for grade ${n}`);
  for (const g of NEW) {
    const inG = got.filter(i => i.genre === g);
    ok(inG.length > 0 && inG.every(i => (T.TAGS[i.text] && T.TAGS[i.text].grades || []).join() === String(n)), `grade ${n} in ${g} returns only prompts tagged ${n}`);
  }
}
for (const p of PURPOSE_KEYS) {
  ok(ITEMS.some(i => T.matches(i, { purpose: p })), `purpose ${p} finds at least one prompt`);
}

console.log(`\n${passed} passed, ${failed} failed`);
if (failed) { console.log('\nFailures:\n  ' + fails.slice(0, 40).join('\n  ')); process.exit(1); }
