// pfc-templates.test.mjs — 070's templates (E10, AI-157). Pure Node.
//
//   node Tools/peer-feedback-checklist-generator/test/pfc-templates.test.mjs
//
// Pins:
//   - pfc-templates.js runs as a classic script and sets PfcTemplates, with
//     ORDER naming every template once, in menu order
//   - every template has a label, a name and categories of non-empty lines
//   - the four templates the page held inline before E10 are byte for byte
//     what it held (frozen below, copied from the page at 538c9d29)
//   - the six E10 added (analysis, research, poem, summary, cer, cops) and the
//     four speaking templates AI-338 appended (oral, speech, booktalk, seminar) keep to
//     at most four categories, three lines in each and nine in all; their weight
//     (categories plus lines) is at most 17 and the page prints them at its
//     compact size or smaller, never tight (sizeClassFor in the page)
//   - no line is a question and none repeats inside its template
//   - and the page's own sizeClassFor is the rule this suite counts with
//
// Exits 1 on any failure.

import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const SITE = path.resolve(HERE, '..', '..', '..');
const FILE = path.join(HERE, '..', 'pfc-templates.js');
const PAGE = path.join(SITE, 'Tools', '070-peer-feedback-checklist-generator.html');

let passed = 0, failed = 0;
const ok = (cond, label) => { if (cond) { passed++; return true; } failed++; console.log('  FAIL ' + label); return false; };
const eq = (a, b, label) => ok(JSON.stringify(a) === JSON.stringify(b), `${label} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);

const ctx = { window: {} };
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(FILE, 'utf8'), ctx, { filename: FILE });
const T = ctx.window.PfcTemplates;
ok(T && typeof T === 'object', 'pfc-templates.js sets window.PfcTemplates');

const ORIGINAL = {
  narrative: {
    name: 'Personal Narrative',
    categories: [
      { name: 'Story Elements', items: ['Has a clear beginning, middle, and end', 'Characters and setting are introduced clearly', 'There is a clear problem or turning point'] },
      { name: 'Language & Style', items: ['Uses descriptive or sensory details', 'Sentences vary in length and structure', 'Dialogue (if used) is punctuated correctly'] },
      { name: 'Grammar & Mechanics', items: ['Complete sentences, no run-ons or fragments', 'Correct capitalization and punctuation', 'Spelling has been checked'] }
    ]
  },
  argumentative: {
    name: 'Argumentative / Persuasive Essay',
    categories: [
      { name: 'Argument & Evidence', items: ['States a clear claim or thesis', 'Gives at least two pieces of evidence or support', 'Addresses a counterargument'] },
      { name: 'Structure & Organization', items: ['Introduction has a clear hook and states the claim', 'Body paragraphs are organized logically', 'Conclusion restates the claim and wraps up'] },
      { name: 'Grammar & Mechanics', items: ['Complete sentences, no run-ons or fragments', 'Correct capitalization and punctuation', 'Spelling has been checked'] }
    ]
  },
  informative: {
    name: 'Informative / Expository Writing',
    categories: [
      { name: 'Content & Accuracy', items: ['Topic or focus is clearly stated', 'Facts and details support the topic', 'Includes at least one interesting example'] },
      { name: 'Structure & Organization', items: ['Ideas are in a logical order', 'Transitions connect ideas smoothly', 'Strong introduction and conclusion'] },
      { name: 'Grammar & Mechanics', items: ['Complete sentences, no run-ons or fragments', 'Correct capitalization and punctuation', 'Spelling has been checked'] }
    ]
  },
  blank: {
    name: 'General Peer Feedback',
    categories: [
      { name: 'Content', items: ['The main idea is clear', 'Ideas are supported with details or examples'] },
      { name: 'Organization', items: ['Writing is organized in a logical order', 'Has a clear beginning and ending'] },
      { name: 'Grammar & Mechanics', items: ['Complete sentences', 'Punctuation and capitalization are correct'] }
    ]
  }
};
// The menu wording the page's <select> carried for the four.
const ORIGINAL_LABELS = { narrative: 'Narrative Writing', argumentative: 'Argumentative / Persuasive', informative: 'Informative / Expository', blank: 'Blank / General' };
const ADDED = ['analysis', 'research', 'poem', 'summary', 'cer', 'cops'];
const SPEAKING = ['oral', 'speech', 'booktalk', 'seminar'];
const BEFORE_SPEAKING = ['narrative', 'argumentative', 'informative', 'analysis', 'research', 'poem', 'summary', 'cer', 'cops', 'blank'];

// The page's rule, read off the page so the two cannot drift.
const page = fs.readFileSync(PAGE, 'utf8');
const rule = page.match(/function sizeClassFor\(weight\) \{\s*if \(weight <= (\d+)\) return '';\s*if \(weight <= (\d+)\) return ' compact';\s*return ' tight';/);
ok(rule, 'the page still has sizeClassFor with its two steps');
const COMPACT_MAX = rule ? Number(rule[2]) : 17;
eq(COMPACT_MAX, 17, 'the compact step ends at 17, the bound E10 was written against');
ok(/src="peer-feedback-checklist-generator\/pfc-templates\.js"/.test(page), 'the page loads pfc-templates.js');
ok(!/var TEMPLATES = \{/.test(page), 'and keeps no inline copy of the templates');

// ORDER
const order = Array.from(T.ORDER || []);
eq(order.length, 14, 'ORDER names fourteen templates');
eq(order.slice(0, 10), BEFORE_SPEAKING, 'the first ten keep their places, the speaking four come after (the menu order does not move)');
eq(order.slice(10), SPEAKING, 'and the speaking four are oral, speech, booktalk, seminar');
eq(new Set(order).size, order.length, 'none twice');
const keys = Object.keys(T).filter(k => k !== 'ORDER');
eq([...keys].sort(), [...order].sort(), 'ORDER names exactly the templates the file defines');
for (const k of [...Object.keys(ORIGINAL), ...ADDED, ...SPEAKING]) ok(order.includes(k), `ORDER includes ${k}`);

// shape
for (const k of order) {
  const t = T[k];
  ok(t && typeof t.label === 'string' && t.label.trim(), `${k}: has a menu label`);
  ok(t && typeof t.name === 'string' && t.name.trim(), `${k}: has a name`);
  ok(t && Array.isArray(t.categories) && t.categories.length > 0, `${k}: has categories`);
  const seen = new Set();
  for (const c of (t && t.categories) || []) {
    ok(typeof c.name === 'string' && c.name.trim(), `${k}: every category has a name`);
    ok(Array.isArray(c.items) && c.items.length > 0, `${k} / ${c.name}: has lines`);
    for (const line of c.items || []) {
      ok(typeof line === 'string' && line.trim() === line && line.length > 0, `${k} / ${c.name}: line is trimmed text: ${JSON.stringify(line)}`);
      ok(!/\?\s*$/.test(line), `${k}: a line is a statement, not a question: ${JSON.stringify(line)}`);
      ok(!seen.has(line), `${k}: no line repeats: ${JSON.stringify(line)}`);
      seen.add(line);
    }
  }
}

// originals frozen
for (const [k, want] of Object.entries(ORIGINAL)) {
  eq({ name: T[k].name, categories: T[k].categories }, want, `${k}: byte for byte what the page held before E10`);
  eq(T[k].label, ORIGINAL_LABELS[k], `${k}: keeps its menu wording`);
}

// the ten added: size limits
for (const k of [...ADDED, ...SPEAKING]) {
  const t = T[k];
  ok(t.categories.length <= 4, `${k}: at most four categories (has ${t.categories.length})`);
  for (const c of t.categories) ok(c.items.length <= 3, `${k} / ${c.name}: at most three lines (has ${c.items.length})`);
  const weight = t.categories.reduce((n, c) => n + 1 + c.items.length, 0);
  ok(weight <= COMPACT_MAX, `${k}: weight ${weight} prints at compact or smaller, never tight`);
  // The weight alone is not enough: four categories of three lines measured
  // 534 px against a 478 px half sheet. Nine lines is what fits
  // (smoke-saves.mjs holds the real PDF to two sheets a page).
  const lines = t.categories.reduce((n, c) => n + c.items.length, 0);
  ok(lines <= 9, `${k}: at most nine lines in all (has ${lines})`);
}

// the speaking templates: three categories of three lines, delivery first
// (except the seminar self-check), every line distinct across the four
for (const k of SPEAKING) {
  const t = T[k];
  eq(t.categories.length, 3, `${k}: three categories`);
  for (const c of t.categories) eq(c.items.length, 3, `${k} / ${c.name}: three lines`);
}
for (const k of ['oral', 'speech', 'booktalk']) ok(T[k].categories.some(c => c.name === 'Delivery'), `${k}: has a Delivery category`);
ok(T.speech.categories[0].items.filter(l => /important ideas/.test(l)).length === 1, 'speech: only one Delivery line says "important ideas"');
ok(T.seminar.categories[0].name === 'Preparation & Text' && T.seminar.categories[0].items.some(l => /specific page or line/.test(l)), 'seminar: the text-evidence line sits under Preparation & Text');
ok(T.seminar.categories[2].items.includes('I asked the group a question about the text'), 'seminar: the question line asks the group a question about the text');
ok(T.oral.categories.some(c => c.name === 'Visuals'), 'oral: has a Visuals category');
ok(T.seminar.categories.some(c => c.name === 'Listening & Building'), 'seminar: has Listening & Building');
ok(T.seminar.categories.every(c => c.items.every(l => /^I /.test(l))), 'seminar: every line is the student’s own check, in the first person');
ok(T.oral.categories[0].items.some(l => /looks? at the audience/i.test(l)), 'oral: delivery names eye contact');
ok(T.oral.categories[0].items.some(l => /loud|volume/i.test(l)) && T.oral.categories[0].items.some(l => /pace/i.test(l)), 'oral: delivery names volume and pace');
const spoken = SPEAKING.flatMap(k => T[k].categories.flatMap(c => c.items));
eq(new Set(spoken).size, spoken.length, 'no line repeats across the four speaking templates');

// COPS is the spec's own example
eq(T.cops.categories.map(c => c.name), ['Capitalization', 'Organization', 'Punctuation', 'Spelling'], 'cops: the four letters, in order');

console.log('\n070 — checklist templates (E10)\n');
console.log(`${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
