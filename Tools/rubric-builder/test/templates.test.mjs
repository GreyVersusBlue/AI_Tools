// templates.test.mjs — the shape of 003's starter rubrics (WG14).
//
//   node Tools/rubric-builder/test/templates.test.mjs
//
// Pure Node: runs rb-templates.js in a vm context (it is a classic script that
// sets window.RubricTemplates) and holds every template to the shape the page's
// loader assumes: unique keys, one non-empty cell per level in every criterion,
// a known picker group, and a comment list of at most MAX_COMMENTS non-empty
// strings. The original three templates are pinned so the subject starters
// cannot move them (their keys, labels, level points and criterion names are
// what saved links and teachers' memory point at). Then a handful of mutants
// prove the checks bite.
//
// Exits 1 on any failure.

import fs from 'node:fs';
import vm from 'node:vm';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const SRC = fs.readFileSync(path.join(HERE, '..', 'rb-templates.js'), 'utf8');

let passed = 0, failed = 0;
const fails = [];
const ok = (cond, label) => {
  if (cond) { passed++; return true; }
  failed++; fails.push(label); console.log('  FAIL ' + label); return false;
};
const eq = (a, b, label) => ok(JSON.stringify(a) === JSON.stringify(b), `${label} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);

function load(src) {
  const ctx = { window: {} };
  vm.createContext(ctx);
  vm.runInContext(src, ctx, { filename: 'rb-templates.js' });
  return ctx.window.RubricTemplates;
}

/** Every problem with a template list, as strings; [] means it is sound. */
function problems(R) {
  const out = [];
  const keys = new Set();
  R.TEMPLATES.forEach((t, ti) => {
    const where = `template ${ti} (${t && t.key})`;
    if (!t || typeof t.key !== 'string' || !t.key) { out.push(`${where}: no key`); return; }
    if (keys.has(t.key)) out.push(`${where}: duplicate key`);
    keys.add(t.key);
    if (typeof t.label !== 'string' || !t.label.trim()) out.push(`${where}: no label`);
    if (t.group !== undefined && !R.GROUPS.includes(t.group)) out.push(`${where}: unknown group ${t.group}`);
    if (!Array.isArray(t.levels) || !t.levels.length) { out.push(`${where}: no levels`); return; }
    t.levels.forEach((l, li) => {
      if (!l || typeof l.label !== 'string' || !l.label.trim()) out.push(`${where}: level ${li} has no label`);
      if (!l || typeof l.points !== 'number' || !isFinite(l.points)) out.push(`${where}: level ${li} points not a number`);
    });
    if (!Array.isArray(t.criteria)) { out.push(`${where}: no criteria list`); return; }
    const names = new Set();
    t.criteria.forEach((c, ci) => {
      const cw = `${where} criterion ${ci} (${c && c.name})`;
      if (!c || typeof c.name !== 'string' || !c.name.trim()) out.push(`${cw}: no name`);
      else if (names.has(c.name)) out.push(`${cw}: duplicate criterion name`);
      else names.add(c.name);
      if (!Array.isArray(c.cells) || c.cells.length !== t.levels.length) out.push(`${cw}: ${c.cells && c.cells.length} cells for ${t.levels.length} levels`);
      else c.cells.forEach((x, xi) => { if (typeof x !== 'string' || !x.trim()) out.push(`${cw}: cell ${xi} empty`); });
      if (c.comments !== undefined) {
        if (!Array.isArray(c.comments)) out.push(`${cw}: comments not a list`);
        else {
          if (c.comments.length > R.MAX_COMMENTS) out.push(`${cw}: ${c.comments.length} comments, over ${R.MAX_COMMENTS}`);
          c.comments.forEach((x, xi) => { if (typeof x !== 'string' || !x.trim()) out.push(`${cw}: comment ${xi} empty`); });
          if (new Set(c.comments).size !== c.comments.length) out.push(`${cw}: a comment is repeated`);
        }
      }
    });
  });
  return out;
}

const R = load(SRC);

console.log('rb-templates.js shape');
eq(problems(R), [], 'every template is sound');
eq(R.MAX_COMMENTS, 12, 'MAX_COMMENTS is 12');
eq(R.GROUPS, ['General', 'Science', 'ELA', 'Speaking', 'Arts', 'PE', 'World language'], 'the picker groups, in order');

console.log('the original three are unchanged');
const original = k => {
  const t = R.byKey(k);
  return t && { label: t.label, group: R.groupOf(t), levels: t.levels.map(l => [l.label, l.points]), criteria: t.criteria.map(c => c.name), comments: t.criteria.some(c => c.comments) };
};
eq(original('four-point-standard'), {
  label: '4-Point Standard (Excellent / Good / Fair / Poor)', group: 'General',
  levels: [['Excellent', 4], ['Good', 3], ['Fair', 2], ['Poor', 1]],
  criteria: ['Content', 'Organization', 'Mechanics (Grammar & Spelling)'], comments: false,
}, 'four-point-standard');
eq(original('check-system'), {
  label: 'Check System (Check+ / Check / Check−)', group: 'General',
  levels: [['Check+', 2], ['Check', 1], ['Check−', 0]],
  criteria: ['Effort', 'Following Directions', 'Preparedness'], comments: false,
}, 'check-system');
eq(original('blank'), {
  label: 'Blank (default levels, no criteria)', group: 'General',
  levels: [['Excellent', 4], ['Good', 3], ['Fair', 2], ['Poor', 1]], criteria: [], comments: false,
}, 'blank');
eq(R.TEMPLATES[0].key, 'four-point-standard', 'the 4-Point Standard is still first (the picker\'s default)');

console.log('the four subject starters (part a)');
const STARTERS = {
  cer: ['Science', ['Claim', 'Evidence', 'Reasoning', 'Scientific vocabulary']],
  'lab-report': ['Science', ['Question and hypothesis', 'Procedure', 'Data, tables and graphs', 'Analysis', 'Conclusion', 'Conventions']],
  'argumentative-essay': ['ELA', ['Claim', 'Evidence', 'Reasoning and analysis', 'Counterclaim and rebuttal', 'Organization', 'Conventions']],
  'oral-presentation': ['Speaking', ['Content', 'Organization', 'Delivery (voice, eye contact)', 'Visual aids', 'Time and Q&A']],
};
let cells = 0, comments = 0;
for (const [key, [group, names]] of Object.entries(STARTERS)) {
  const t = R.byKey(key);
  if (!ok(t, `${key} exists`)) continue;
  eq(t.group, group, `${key} group`);
  eq(t.levels.map(l => l.points), [4, 3, 2, 1], `${key} levels are 4/3/2/1`);
  eq(t.criteria.map(c => c.name), names, `${key} criteria`);
  t.criteria.forEach(c => {
    eq(c.comments && c.comments.length, 6, `${key} / ${c.name} has six comments`);
    eq(new Set(c.cells).size, c.cells.length, `${key} / ${c.name}: the four levels say different things`);
    cells += c.cells.length; comments += (c.comments || []).length;
  });
}
eq([cells, comments], [84, 126], 'part a ships 84 descriptors and 126 comments');

console.log('grouped() and commentsFor()');
eq(R.grouped().map(g => [g.label, g.templates.map(t => t.key)]), [
  ['General', ['four-point-standard', 'check-system', 'blank']],
  ['Science', ['cer', 'lab-report']],
  ['ELA', ['argumentative-essay']],
  ['Speaking', ['oral-presentation']],
], 'grouped(): General first, empty groups left out');
const cer = R.byKey('cer');
const copy = R.commentsFor(cer.criteria[0]);
eq(copy, cer.criteria[0].comments, 'commentsFor() returns the comments');
copy.push('mutated');
eq(cer.criteria[0].comments.length, 6, 'commentsFor() returns a copy (the template is not changed by a bank edit)');
eq(R.commentsFor({ comments: Array.from({ length: 20 }, (_, i) => 'c' + i) }).length, 12, 'commentsFor() caps at 12');
eq(R.commentsFor({ comments: ['  a ', '', 3, null, 'b'] }), ['a', 'b'], 'commentsFor() drops empty and non-string entries');
eq(R.commentsFor({}), [], 'commentsFor() of a criterion with no comments is []');
eq(R.groupOf({ group: 'Nope' }), 'General', 'an unknown group files under General');

console.log('mutants (the shape check bites)');
const mutate = (find, repl, label) => {
  ok(SRC.includes(find), `mutant anchor present: ${label}`);
  const M = load(SRC.replace(find, repl));
  ok(problems(M).length > 0, `mutant caught: ${label}`);
};
mutate("key: 'lab-report'", "key: 'cer'", 'duplicate key');
mutate("'Gives no data, or the data does not support the claim.'", "''", 'empty cell');
mutate("'Gives no data, or the data does not support the claim.'", "", 'missing cell');
mutate("group: 'Speaking'", "group: 'Drama'", 'unknown group');
mutate("'Your claim answers the question directly and accurately.',",
  "'Your claim answers the question directly and accurately.'," + " 'x',".repeat(7), 'thirteen comments');
mutate("'Your claim answers the question directly and accurately.',", "'  ',", 'blank comment');

console.log(`\n${passed} passed, ${failed} failed`);
if (failed) { console.log('Failures:\n  ' + fails.join('\n  ')); process.exit(1); }
