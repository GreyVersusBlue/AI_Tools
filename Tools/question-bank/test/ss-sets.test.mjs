// ss-sets.test.mjs — the social studies seed sets of wishlist WH01
// (Tools/question-bank/qb-ss-*.js), loaded the way a page loads them: the real
// _shared/question-bank.js first, then each data file, in a vm.
//
//   node Tools/question-bank/test/ss-sets.test.mjs   (or: npm run test:ss-sets)
//
// WH01 lands one set per session (Civics first, then Economics, US History,
// World History). LANDED below is the list of sets that have landed; a session
// that adds a set adds its row there, and every check below covers it. A
// qb-ss-*.js file in the folder with no row here fails the suite, so a set
// cannot land untested. What is held, for every landed set:
//   - registerSet took it: ids unique across sets, 55-65 questions, dropped 0,
//     the set's own id on every question, the title and source the spec names;
//   - every unit the spec lists for the set is present, at its size, and no
//     other unit; every question has exactly one grade tag, "Grades 6-8" or
//     "Grades 9-12", and about 80% have "Grades 6-8" (decision A1);
//   - no choices (the boards draw wrong answers from the set), short answers;
//   - no prompt and no answer repeats another (normalized: case, accents,
//     punctuation, a leading article), within a set, across the sets, or
//     against 062 Geography Bee's civics and economics questions bi200-bi259;
//   - the file is a no-op without the module, and loading it twice changes
//     nothing;
//   - 030, 018, 019, 020 and 040 load every landed file, after pss-bank.js
//     (so after gbq-bank.js and the WH02 sets), in LANDED's order, the same
//     on all five; 007 loads none; sw.js precaches each, outside SHELL_URLS
//     and outside OPEN_ONCE.
// The words themselves were checked by a second model (HISTORY.md). Exits 1
// on any failure.

import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(here, '..', '..', '..');
const read = f => fs.readFileSync(path.join(ROOT, f), 'utf8');

const BANDS = ['Grades 6-8', 'Grades 9-12'];
/* Lower case, with "the": the pages read it inside a sentence ("These come with
   the social studies question pack (AI_Tools) and ..."; AI-402). */
const SOURCE = 'the social studies question pack (AI_Tools)';

/* The landed sets, in the order the pages load them. The next set's row is
   added here by the session that lands it (units and sizes from the spec,
   ~/projects/AI_Tools-WISHLIST-SPECS/social-studies.md, WH01). */
const LANDED = [
  {
    file: 'Tools/question-bank/qb-ss-civics.js', global: 'SsBankCivics', id: 'ss-civics', title: 'Civics',
    units: { 'Founding documents': 8, 'Three branches and checks': 10, 'Federalism and powers': 8, 'Bill of Rights and amendments': 10, 'Landmark cases': 8, 'Elections and parties': 8, 'Citizenship and state and local': 8 },
  },
  {
    file: 'Tools/question-bank/qb-ss-economics.js', global: 'SsBankEconomics', id: 'ss-econ', title: 'Economics',
    units: { 'Scarcity and choice': 8, 'Markets and prices': 10, 'Money and banking': 8, 'Personal finance': 10, 'Government and the economy': 8, 'Trade': 8, 'Measuring the economy': 8 },
  },
  {
    file: 'Tools/question-bank/qb-ss-us-history.js', global: 'SsBankUsHistory', id: 'ss-us', title: 'US History',
    units: { 'Colonial America': 8, 'Revolution and Founding': 10, 'Early Republic and Expansion': 8, 'Civil War and Reconstruction': 8, 'Industry, Immigration and Progressives': 8, 'World Wars and Depression': 8, 'Cold War and Civil Rights': 10 },
  },
  {
    file: 'Tools/question-bank/qb-ss-world-history.js', global: 'SsBankWorldHistory', id: 'ss-world', title: 'World History',
    units: { 'Ancient river valleys': 8, 'Greece and Rome': 8, 'Classical Asia (China, India)': 8, 'Islamic world and Africa (Mali, Ghana, Songhai)': 8, 'Medieval Europe and Byzantium': 6, 'Americas (Maya, Aztec, Inca)': 6, 'Renaissance, Reformation, Exploration': 8, 'Revolutions to today': 8 },
  },
];
const PAGES = ['030-review-game-board.html', '018-qr-scavenger-hunt-builder.html', '019-escape-room-builder.html', '020-bracket-tournament-generator.html', '040-vocab-flashcard-generator.html'];

let passed = 0, failed = 0;
const ok = (cond, label) => { if (cond) { passed++; return true; } failed++; console.log('  FAIL ' + label); return false; };
const eq = (a, b, label) => ok(JSON.stringify(a) === JSON.stringify(b), `${label} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);

function context(files) {
  const c = {}; c.window = c; c.globalThis = c; vm.createContext(c);
  for (const f of files) vm.runInContext(read(f), c, { filename: f });
  return c;
}
const plain = v => JSON.parse(JSON.stringify(v));
const norm = s => String(s).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
  .replace(/[‘’“”"'`]/g, '').replace(/[^a-z0-9]+/g, ' ').trim().replace(/^(the|a|an) /, '');

/* ── the folder holds no unlisted set ───────────────────────────────────── */
console.log('the landed sets');
const onDisk = fs.readdirSync(path.join(ROOT, 'Tools/question-bank')).filter(f => /^qb-ss-.*\.js$/.test(f)).map(f => 'Tools/question-bank/' + f).sort();
eq(onDisk, LANDED.map(s => s.file).sort(), 'every qb-ss-*.js file in Tools/question-bank/ has a row in LANDED, and every row a file');

/* ── registered as a page registers them ────────────────────────────────── */
const ctx = context(['_shared/question-bank.js', 'Tools/cultural-trivia-card-generator/ctcg-bank.js', 'Tools/geography-bee-quiz-generator/gbq-bank.js', ...LANDED.map(s => s.file)]);
const QB = ctx.QuestionBank;
const sets = plain(QB.sets());
eq(sets.map(s => s.id), ['053', '062', ...LANDED.map(s => s.id)], `the module lists ${LANDED.length} social studies set(s) after 053's and 062's`);
eq(new Set(sets.map(s => s.id)).size, sets.length, 'set ids are unique');

const all = [];   // { set, id, prompt, answer }
for (const S of LANDED) {
  const api = ctx[S.global];
  if (!ok(api && typeof api.questions === 'function', `${S.id}: the file publishes window.${S.global}`)) continue;
  const reg = plain(api.registered);
  const info = sets.find(s => s.id === S.id) || {};
  eq([reg.ok, reg.id, reg.dropped], [true, S.id, 0], `${S.id}: registerSet took it with nothing dropped`);
  ok(reg.count >= 55 && reg.count <= 65, `${S.id}: 55 to 65 questions (${reg.count})`);
  eq([info.title, info.source, info.count], [S.title, SOURCE, reg.count], `${S.id}: title, source and count as the chooser shows them`);
  ok(info.note && info.note.length > 20, `${S.id}: a note says what is in it`);
  eq(api.SET_ID, S.id, `${S.id}: SET_ID`);

  const qs = plain(QB.setQuestions(S.id));
  eq(qs.length, reg.count, `${S.id}: setQuestions gives every question`);
  ok(qs.every(q => q.id.indexOf('seed:' + S.id + ':') === 0), `${S.id}: every id is the set's seed id`);
  eq(new Set(qs.map(q => q.id)).size, qs.length, `${S.id}: ids are unique`);

  const units = {};
  qs.forEach(q => { units[q.unit] = (units[q.unit] || 0) + 1; });
  eq(units, S.units, `${S.id}: the spec's units, each at its size, and no other`);
  eq(plain(api.UNITS).map(u => [u.name, u.count]), Object.entries(S.units), `${S.id}: UNITS names them in that order`);
  // Rows are grouped by unit, in the unit order.
  const order = qs.map(q => q.unit).filter((u, i, a) => i === 0 || a[i - 1] !== u);
  eq(order, Object.keys(S.units), `${S.id}: the rows run unit by unit, in order`);

  const badTag = qs.filter(q => q.tags.length !== 1 || !BANDS.includes(q.tags[0]));
  eq(badTag.map(q => q.id), [], `${S.id}: every question has exactly one grade tag, "Grades 6-8" or "Grades 9-12"`);
  const low = qs.filter(q => q.tags[0] === BANDS[0]).length / qs.length;
  ok(low >= 0.75 && low <= 0.85, `${S.id}: about 80% are Grades 6-8 (${Math.round(low * 100)}%)`);
  ok(qs.some(q => q.tags[0] === BANDS[1]), `${S.id}: and some are Grades 9-12`);

  eq(qs.filter(q => q.choices).map(q => q.id), [], `${S.id}: no question carries choices`);
  eq(qs.filter(q => q.answer.length > 60 || q.answer.split(/\s+/).length > 8).map(q => q.id), [], `${S.id}: every answer is a word or a short phrase (60 characters, 8 words at most)`);
  eq(qs.filter(q => !/\?$/.test(q.prompt)).map(q => q.id), [], `${S.id}: every prompt is a question`);
  eq(qs.filter(q => QB.validate(q).length).map(q => q.id), [], `${S.id}: the module finds nothing wrong with any question`);
  eq(qs.filter(q => q.prompt.toLowerCase().includes(norm(q.answer)) && norm(q.answer).length > 3).map(q => q.id), [], `${S.id}: no prompt holds its own answer`);
  eq(qs.filter(q => /[<>&]/.test(q.prompt + q.answer)).map(q => q.id), [], `${S.id}: no markup characters`);
  qs.forEach(q => all.push({ set: S.id, id: q.id, prompt: q.prompt, answer: q.answer }));
}

/* ── no repeats, within, across, or against 062 ─────────────────────────── */
console.log('no repeats');
const gbq = plain(ctx.GeographyBeeBank.items()).filter(it => /^bi(2[0-5]\d)$/.test(it.id));
eq([gbq.length, gbq[0].id, gbq[59].id], [60, 'bi200', 'bi259'], '062\'s civics and economics rows, bi200 to bi259, are the ones compared');
function dupes(field, against) {
  const seen = new Map(), out = [];
  for (const g of against) seen.set(norm(g[field]), g.id);
  for (const q of all) {
    const k = norm(q[field]);
    if (seen.has(k)) out.push(`${q.id} = ${seen.get(k)}`); else seen.set(k, q.id);
  }
  return out;
}
eq(dupes('prompt', gbq.map(g => ({ id: g.id, prompt: g.q }))), [], 'no prompt repeats another, in any set or in 062\'s bi200-bi259');
eq(dupes('answer', gbq.map(g => ({ id: g.id, answer: g.a }))), [], 'no answer repeats another, in any set or in 062\'s bi200-bi259');

/* ── a no-op without the module; loading twice changes nothing ──────────── */
for (const S of LANDED) {
  let c;
  try { c = context([S.file]); } catch (e) { c = null; }
  ok(c && c[S.global] && c[S.global].registered === null && c[S.global].questions().length > 0, `${S.id}: on a page without question-bank.js the file only publishes ${S.global}`);
  const c2 = context(['_shared/question-bank.js', S.file]);
  const once = JSON.stringify(c2.QuestionBank.setQuestions(S.id));
  vm.runInContext(read(S.file), c2);
  eq([c2.QuestionBank.sets().length, JSON.stringify(c2.QuestionBank.setQuestions(S.id)) === once], [1, true], `${S.id}: loaded twice, still one set with the same questions`);
}

/* ── the pages and the service worker ───────────────────────────────────── */
console.log('pages and sw.js');
const srcs = html => [...html.matchAll(/<script src="([^"]+)"/g)].map(m => m[1]);
const rel = LANDED.map(s => s.file.replace(/^Tools\//, ''));
const loads = {};
for (const p of PAGES) {
  const list = srcs(read('Tools/' + p));
  const at = list.indexOf('primary-secondary-sort/pss-bank.js');
  ok(at > list.indexOf('geography-bee-quiz-generator/gbq-bank.js') && list.indexOf('geography-bee-quiz-generator/gbq-bank.js') > list.indexOf('../_shared/question-bank.js'), `${p}: loads question-bank.js, then gbq-bank.js, then pss-bank.js`);
  eq(list.slice(at + 1, at + 1 + rel.length), rel, `${p}: the landed sets come right after pss-bank.js, in order`);
  loads[p] = list.filter(s => /qb-ss-/.test(s));
}
ok(Object.values(loads).every(l => JSON.stringify(l) === JSON.stringify(rel)), 'the five pages load the same files in the same order');
const p007 = fs.readdirSync(path.join(ROOT, 'Tools')).find(f => /^007-.*\.html$/.test(f));
eq(srcs(read('Tools/' + p007)).filter(s => /qb-ss-/.test(s)), [], '007 (no seed sets) loads none');

const sw = read('sw.js');
const block = name => { const m = sw.match(new RegExp('const ' + name + ' = \\[([\\s\\S]*?)\\];')); return m ? m[1] : ''; };
for (const S of LANDED) {
  ok(block('PRECACHE_URLS').includes(`"${S.file}"`), `${S.id}: sw.js PRECACHE_URLS has ${S.file}`);
  ok(!block('SHELL_URLS').includes(S.file), `${S.id}: and SHELL_URLS does not`);
  ok(!sw.slice(sw.indexOf('const OPEN_ONCE = {')).includes(S.file), `${S.id}: and no OPEN_ONCE list does`);
}

console.log(`\n${passed} passed, ${failed} failed`);
if (failed) process.exit(1);
