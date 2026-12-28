// sim-vocab.test.mjs — _shared/sim-vocab.js (WS22): the word boxes of the nine sims and a short definition of each.
// Plain Node, no browser.   node Tools/sim-vocab/test/sim-vocab.test.mjs   (npm run test:sim-vocab)
//
// What it holds: every literal word list in the seven pages that have one (102, 103, 114, 126, 127, 140, 142; 103's
// extra word is a conditional concat) has a definition in SimVocab, so a word added to a page and not here fails
// here; no list has a duplicate term; every definition is 1-120 characters, ends like a sentence, and does not
// contain its own term (whole phrase, or the word itself for a one-word term), so none is circular; SimVocab holds
// nothing a page does not show; the lookups are case-blind, hand back copies, and a word with no definition comes
// back with an empty one (040 shows it blank); a page's own definition wins. 095 and 104 build their word boxes
// from data files and have no list here (their buttons pass those definitions; see test:cycle-stepper for 095's).
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { SITE } from '../../board-check/harness.mjs';

let passed = 0, failed = 0;
const ok = (c, l) => { if (c) passed++; else { failed++; console.log('  FAIL ' + l); } };
const eq = (a, b, l) => ok(JSON.stringify(a) === JSON.stringify(b), `${l} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);
const read = f => fs.readFileSync(path.join(SITE, ...f.split('/')), 'utf8');

const ctx = vm.createContext({ window: {} });
ctx.globalThis = ctx;
vm.runInContext(read('_shared/sim-vocab.js'), ctx, { filename: 'sim-vocab.js' });
const V = ctx.window.SimVocab;

const PAGES = {
  'moon-phases': '102-moon-phases', 'punnett-square': '103-punnett-square-lab', 'wave-explorer': '114-wave-explorer',
  'density-buoyancy': '126-density-buoyancy', 'plate-boundaries': '127-plate-boundaries', 'forces-and-motion': '140-forces-and-motion',
  'seasons-and-tilt': '142-seasons-and-tilt'
};
eq(V.slugs().slice().sort(), Object.keys(PAGES).sort(), 'one list for each of the seven sims whose words are literal in the page');

/* Every quoted word in the page's literal list: `vocab: [ ... ]` or `var SIM_WORDS = [ ... ]` (114 also has one per scene: `var SIM_WORDS_PULSES = [ ... ]`), and 103's concat. */
function pageWords(file) {
  const src = read('Tools/' + file + '.html');
  const out = [];
  const re = /(?:vocab:\s*|var SIM_WORDS\w* = )\[([^\]]*)\]/g;
  let m;
  while ((m = re.exec(src))) for (const w of m[1].matchAll(/'([^']+)'/g)) out.push(w[1]);
  for (const m2 of src.matchAll(/(?:vocab:|function simWords\(\))[^\n]*concat\(([^\n]*)\)/g)) for (const b of m2[1].matchAll(/\[([^\]]*)\]/g)) for (const w of b[1].matchAll(/'([^']+)'/g)) out.push(w[1]);
  return [...new Set(out)];
}

const sentence = /[.!?)]$/;
for (const [slug, file] of Object.entries(PAGES)) {
  const list = V.list(slug);
  const words = pageWords(file);
  ok(words.length >= 5, `${slug}: the page's word list was found (${words.length} words)`);
  const terms = list.map(r => r.term);
  eq(new Set(terms.map(t => t.toLowerCase())).size, terms.length, `${slug}: no duplicate terms`);
  for (const w of words) ok(V.define(slug, w) !== '', `${slug}: the page's word "${w}" has a definition`);
  for (const t of terms) ok(words.includes(t), `${slug}: "${t}" is a word the page shows`);
  for (const r of list) {
    const d = r.definition, low = d.toLowerCase(), t = r.term.toLowerCase();
    ok(d.length >= 10 && d.length <= 120, `${slug}/${r.term}: 10-120 characters (${d.length})`);
    ok(sentence.test(d), `${slug}/${r.term}: ends like a sentence`);
    ok(!low.includes(t), `${slug}/${r.term}: does not contain its own term`);
    if (!/\s|-/.test(t)) ok(!new RegExp('\\b' + t.replace(/s$/, '') + '(s|es|ed|ing)?\\b').test(low), `${slug}/${r.term}: not even a form of the word`);
    /* a two-word term does not borrow its own main words either (plate, valley, arc...), bar the word a whole list is about */
    for (const w of t.split(/[\s-]+/).filter(w => w.length >= 4 && !/^(moon|force|density|mass|plate)$/.test(w))) {
      ok(!new RegExp('\\b' + w.replace(/s$/, '') + '(s|es|ed|ing)?\\b').test(low), `${slug}/${r.term}: does not reuse "${w}" from its own term`);
    }
    ok(!/[\n\t]/.test(d) && d === d.trim(), `${slug}/${r.term}: one clean line`);
  }
}
eq(V.list('density-buoyancy').length + V.list('forces-and-motion').length + V.list('wave-explorer').length, 37, 'the three wired pages: 6 + 6 + 25 (114 also defines the words of its new scenes\' sheets)');
eq(Object.values(PAGES).length, 7, 'seven literal lists');
eq(V.slugs().reduce((n, s) => n + V.list(s).length, 0), 79, 'seventy-nine definitions in all (nineteen for the scenes of 114, seven for the tides of 102)');

/* The lookups. */
eq(V.define('density-buoyancy', 'DENSITY'), V.list('density-buoyancy')[0].definition, 'define() ignores case');
eq(V.define('density-buoyancy', '  density '), V.list('density-buoyancy')[0].definition, 'and surrounding blanks');
eq(V.define('density-buoyancy', 'nonsense'), '', 'an unknown word has no definition');
eq(V.define('no-such-sim', 'density'), '', 'an unknown sim has none');
eq(V.list('no-such-sim'), [], 'and no list');
const a = V.list('wave-explorer'); a[0].definition = 'changed'; a.pop();
eq(V.list('wave-explorer').length, 25, 'list() hands back a copy');
ok(V.list('wave-explorer')[0].definition !== 'changed', 'a copy of each row too');
const es = V.entries('wave-explorer', ['frequency', 'FREQUENCY', ' ', 'zzz', { term: 'medium', definition: 'My own.' }, null, 7]);
eq(es.map(r => r.term), ['frequency', 'zzz', 'medium', '7'], 'entries(): a repeat (any case) once, blanks dropped, order kept');
eq(es.map(r => r.definition), [V.define('wave-explorer', 'frequency'), '', 'My own.', ''], 'a word with none comes back with an empty definition, a page\'s own wins');
eq(V.entries('wave-explorer', 'not a list'), [], 'entries() of a non-list is empty');

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
