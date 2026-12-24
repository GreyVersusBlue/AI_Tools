// handoffs.test.mjs — _shared/handoffs.js and the registry's `share.param`.
// Plain Node, no browser.
//
//   node Tools/share/test/handoffs.test.mjs      (part of: npm run test:share)
//
// Path 6 P4's claim is that a cross-tool "Send to…" is a DECLARED entry — the
// receiver's page and parameter come from _shared/tool-registry.js — rather
// than a file name and a parameter hard-coded in the sender the way 046 and
// 056 did it. That claim is only worth anything if the registry cannot drift
// from the pages, so section 1 reads every tool page that calls
// Share.receive(), finds the parameter it reads, and checks the registry says
// the same. A receiver that renames its parameter fails here, not in a
// teacher's browser.
//
// Sections 2-4 drive the module itself in a vm with the REAL state-link.js
// and tool-registry.js: the one declared handoff (052 -> 040) transforms a
// cognate list into 040's "term: definition" lines, the link is built against
// 040's page with 040's parameter, and a handoff to a tool that cannot
// receive is refused with a sentence rather than a dead link.
//
// Exits 1 on any failure.

import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { SITE } from '../../board-check/harness.mjs';

let passed = 0, failed = 0;
const fails = [];
const ok = (cond, label) => {
  if (cond) { passed++; return true; }
  failed++; fails.push(label); console.log('  FAIL ' + label); return false;
};
const eq = (a, b, label) =>
  ok(JSON.stringify(a) === JSON.stringify(b), `${label} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);

const read = f => fs.readFileSync(path.join(SITE, ...f.split('/')), 'utf8');

function make({ noRegistry = false, withBracket = false } = {}) {
  const opened = [];
  const win = {
    location: { href: 'https://aspermylessonplan.com/Tools/052-cognates-false-friends-builder.html' },
    history: { replaceState() {} },
    open(url) { opened.push(url); return win.__block ? null : {}; },
    __opened: opened,
    URL, encodeURIComponent, decodeURIComponent, btoa, atob, TextEncoder, TextDecoder,
    console,
  };
  win.window = win;
  const ctx = vm.createContext(win);
  vm.runInContext(read('_shared/state-link.js'), ctx, { filename: 'state-link.js' });
  if (!noRegistry) vm.runInContext(read('_shared/tool-registry.js'), ctx, { filename: 'tool-registry.js' });
  if (withBracket) vm.runInContext(read('_shared/bracket.js'), ctx, { filename: 'bracket.js' });
  vm.runInContext(read('_shared/handoffs.js'), ctx, { filename: 'handoffs.js' });
  return win;
}

/* A sim page (095, 102, 103, 104) receives through SimKit.state(opts), which
   hands Share.receive() its own receiver inside _shared/sim-kit.js, so the
   page's source never says Share.receive(. It receives when it builds the
   state and calls .receive() on it; the parameter is opts.param, which the
   kit defaults to 'sim'. Returns a match-shaped [whole, param], or null. */
function simReceiver(html) {
  const at = html.indexOf('SimKit.state(');
  if (at === -1 || !/\.receive\(\s*\)/.test(html)) return null;
  /* The call's own text, by bracket depth, so a param: elsewhere on the page is not read. */
  let depth = 0, end = at + 'SimKit.state'.length;
  for (; end < html.length; end++) {
    const c = html[end];
    if (c === '(' || c === '{' || c === '[') depth++;
    else if (c === ')' || c === '}' || c === ']') { depth--; if (depth === 0) break; }
  }
  const call = html.slice(at, end + 1);
  const named = call.match(/\bparam\s*:\s*'([a-z]+)'/);
  return [call, named ? named[1] : 'sim'];
}

/* ── 1. the registry's share.param matches every receiving page ──────────── */
console.log('handoffs — the registry cannot drift from the pages');
{
  const win = make();
  const reg = win.ToolRegistry;
  const pages = fs.readdirSync(path.join(SITE, 'Tools')).filter(f => /^\d{3}-.*\.html$/.test(f)).sort();
  let receivers = 0;
  for (const file of pages) {
    const html = read('Tools/' + file);
    /* The registry writes a space as %20, the way sw.js's precache list does. */
    const row = reg.tools.find(t => t.file === 'Tools/' + file.replace(/ /g, '%20'));
    ok(row, `every tool page has a registry row: ${file}`);
    if (!row) continue;
    /* 064, P1's own adopter, consumes the parameter through StateLink.getParam
       directly; every later adopter goes through Share.receive(). */
    const sim = simReceiver(html);
    const receives = html.indexOf('Share.receive(') !== -1 || html.indexOf('StateLink.getParam(SHARE_PARAM)') !== -1 || !!sim;
    /* The parameter the page reads, off its own source: a SHARE_PARAM
       constant, the literal in its Share.receive({ param }) call (007), or
       the one its SimKit.state() call names ('sim' when it names none). */
    const m = html.match(/SHARE_PARAM\s*=\s*'([a-z]+)'/) || html.match(/Share\.receive\(\{\s*param\s*:\s*'([a-z]+)'/) || sim;
    if (receives) {
      receivers++;
      ok(m, `${file.slice(0, 3)}: a page that consumes a share parameter names its parameter in a way this suite can read`);
      ok(row.share && row.share.param, `${file.slice(0, 3)}: its registry row declares share.param`);
      if (m && row.share) eq(row.share.param, m[1], `${file.slice(0, 3)}: and the registry's parameter is the one the page reads`);
    } else {
      ok(!row.share, `${file.slice(0, 3)}: a page with no receiver declares no share.param (a handoff to it would be a dead link)`);
    }
  }
  ok(receivers >= 24, `at least the 24 receivers known on 2026-09-08 were found: ${receivers}`);
}

/* ── 2. the declared table ──────────────────────────────────────────────── */
console.log('\nhandoffs — the table');
{
  const win = make();
  const H = win.Handoffs;
  ok(Array.isArray(H.all) && H.all.length >= 6, 'the six handoffs of 2026-09-24 are declared');
  for (const h of H.all) {
    ok(win.ToolRegistry.bySlug(h.from), `entry ${h.from} -> ${h.to}: the sender is a registry slug`);
    const t = win.ToolRegistry.bySlug(h.to);
    ok(t, `entry ${h.from} -> ${h.to}: the receiver is a registry slug`);
    ok(t && t.share && t.share.param, `entry ${h.from} -> ${h.to}: the receiver can receive a link`);
    ok(typeof h.transform === 'function', `entry ${h.from} -> ${h.to}: has a transform`);
    ok(typeof h.label === 'string' && h.label.length > 4, `entry ${h.from} -> ${h.to}: has a row label`);
  }
  eq(H.from('cognates-false-friends-builder').map(h => h.to), ['vocab-flashcard-generator'],
    '052 has exactly one handoff, to 040');
  eq(H.from('no-such-tool'), [], 'an unknown sender has none');
}

/* ── 3. 052 -> 040: the transform and the link ──────────────────────────── */
console.log('\nhandoffs — cognates to flashcards');
{
  const win = make();
  const H = win.Handoffs;
  const entry = H.from('cognates-false-friends-builder')[0];
  const state = {
    lang: 'Portuguese',
    cognates: [{ id: 'c1', target: 'animal', english: 'animal' }, { id: 'c2', target: '  ', english: 'blank, skipped' },
               { id: 'c3', target: 'nota: bene', english: 'note' }],
    falseFriends: [{ id: 'f1', target: 'puxar', looksLike: 'push', actual: 'to pull' },
                   { id: 'f2', target: 'pasta', looksLike: '', actual: 'folder' }],
  };
  const payload = entry.transform(state);
  eq(payload.name, 'Portuguese cognates & false friends', 'the list is named after the language');
  const lines = payload.words.split('\n');
  eq(lines[0], 'animal: animal', 'a cognate is one "term: definition" line, 040\'s own format');
  eq(lines.length, 4, 'a blank target is skipped, not sent as an empty card');
  ok(lines[1].indexOf('nota') === 0 && lines[1].indexOf(': note') !== -1 && lines[1].indexOf('nota:') === -1,
    'a colon inside a term is softened so 040 does not split the card there: ' + JSON.stringify(lines[1]));
  eq(lines[2], 'puxar: to pull (not “push”)', 'a false friend carries its trap on the back');
  eq(lines[3], 'pasta: folder', 'and one with no look-alike carries only its meaning');
  eq(entry.transform({ lang: '', cognates: [], falseFriends: [] }).words, '', 'an empty list transforms to no lines');
  eq(entry.transform({}).name, 'cognates & false friends', 'and a state with no language still has a name');

  const built = H.url(entry, state);
  ok(built.url.indexOf('https://aspermylessonplan.com/Tools/040-vocab-flashcard-generator.html?deck=') === 0,
    'the link opens 040\'s page with 040\'s parameter, both read off the registry: ' + built.url.slice(0, 90));
  const decoded = win.StateLink.decodeState(new URL(built.url).searchParams.get('deck'));
  eq(decoded, payload, 'and decodes to exactly the transformed payload');
  eq(built.target.slug, 'vocab-flashcard-generator', 'the receiver row comes back with it');
  ok(JSON.stringify(decoded).indexOf('"id"') === -1, 'no editor ids from the sender travel');

  const r = H.open(entry, state);
  eq(r.ok, true, 'open() reports success when the tab opened');
  eq(win.__opened, [built.url], 'and opened exactly that link');
  ok(/new tab/.test(r.message), 'with the entry\'s own sentence: ' + JSON.stringify(r.message));
  win.__block = true;
  const b = H.open(entry, state);
  eq(b.ok, false, 'a blocked pop-up is reported, not swallowed');
  ok(/pop-ups/.test(b.message), 'and says what to do: ' + JSON.stringify(b.message));
}

/* ── 3b. the rollout's entries (2026-09-24) ─────────────────────────────── */
console.log('\nhandoffs — map places to a timeline, a source to a worksheet, drill words to cards');
{
  const win = make();
  const H = win.Handoffs;
  const one = (from, to) => H.all.filter(h => h.from === from && h.to === to);

  /* 046 -> 015. The page supplies the coordinates; the entry builds 015's timeline. */
  const map = one('blank-map-generator', 'timeline-builder');
  eq(map.length, 1, '046 -> 015 is declared once');
  const tl = map[0].transform({ name: 'Silk Road', places: [
    { name: 'Samarkand', lat: 39.65, lon: 66.96 }, { name: '  ', lat: 1, lon: 1 }, { name: 'Nowhere', lat: NaN, lon: 0 },
    { name: 'Kashgar', lat: 39.47, lon: 75.99 }] });
  eq(tl.name, 'Silk Road', 'the timeline is named after the map');
  eq(tl.events.map(e => e.title), ['Samarkand', 'Kashgar'], 'every named place with real coordinates becomes an event; a blank or unplaced one does not');
  eq(tl.events[0].place, { name: 'Samarkand', lat: 39.65, lon: 66.96 }, 'with its name and coordinates as 015 files a place');
  ok(tl.events.every(e => e.yearStart === 0 && e.yearEnd === null), 'every event lands at year 0, the visible placeholder');
  eq(tl.events.map(e => e.id), [1, 2], 'with 015-local ids from 1');
  eq(map[0].transform({ places: [] }).name, 'Places from a map', 'an unnamed map still gives the timeline a name');
  const tlUrl = H.url(map[0], { name: 'Silk Road', places: [{ name: 'Samarkand', lat: 39.65, lon: 66.96 }] }).url;
  ok(tlUrl.indexOf('https://aspermylessonplan.com/Tools/015-timeline-builder.html?timeline=') === 0,
    '015\'s page and ?timeline= come off the registry, not out of 046: ' + tlUrl.slice(0, 90));

  /* 056 -> 028. One source, from its own row button; no row in the sheet. */
  const psa = one('dbq-source-packet-builder', 'primary-source-analysis-generator');
  eq(psa.length, 1, '056 -> 028 is declared once');
  eq(psa[0].sheet, false, 'and it has no row in the share sheet — it sends one source, not the packet');
  const ws = psa[0].transform({ source: { title: '', text: 'We the People…', citation: 'U.S. Constitution, 1787' }, letter: 'Source B', packetTitle: 'Founding documents' });
  eq(ws.sourceTitle, 'Source B', 'an untitled source goes by its letter');
  eq(ws.name, 'Source B — Founding documents', 'and the worksheet is named after it and the packet');
  eq(ws.sourceText, 'We the People…', 'its text travels as typed');
  eq(ws.citationOrigin, 'U.S. Constitution, 1787', 'its citation too');
  eq(ws.framework, 'soapstone', 'as a SOAPSTone worksheet, 028\'s framework for written sources');
  eq(ws.imageDataUrl, '', 'and never with a picture');
  ok(H.url(psa[0], { source: { text: 'x' } }).url.indexOf('/Tools/028-primary-source-analysis-generator.html?worksheet=') !== -1,
    '028\'s page and ?worksheet= come off the registry');

  /* 039 -> 040. The words, not the verbs. */
  const drill = one('vocab-conjugation-drill', 'vocab-flashcard-generator');
  eq(drill.length, 1, '039 -> 040 is declared once');
  const deck = drill[0].transform({ name: 'Spanish 1 — food', vocabText: 'la manzana: apple\n\n  el pan: bread  \n', conjugations: [{ verb: 'comer' }] });
  eq(deck, { name: 'Spanish 1 — food', words: 'la manzana: apple\nel pan: bread' }, 'the vocabulary travels as 040\'s "term: definition" lines, blank lines dropped');
  ok(JSON.stringify(deck).indexOf('comer') === -1, 'and the conjugation verbs do not travel');

  /* 079 -> 039. The poster's verbs with the forms as they stand. */
  const vp = one('verb-conjugation-poster-generator', 'vocab-conjugation-drill');
  eq(vp.length, 1, '079 -> 039 is declared once');
  eq(vp[0].label, 'Send to Vocab & Conjugation Drill', 'with its label');
  const set = vp[0].transform({
    title: 'Reflexive Verbs', lang: 'es', tense: 'present', persons: ['yo', 'tú', 'él', 'nos', 'vos', 'ellos'],
    panels: [
      { id: 'a', name: 'levantarse (to get up)', verb: 'levantarse', tense: 'Present', forms: ['me levanto', 'te levantas', 'se levanta (edited)', 'nos levantamos', 'os levantáis', 'se levantan'] },
      { id: 'b', name: '', verb: '', forms: [] },
      { id: 'c', name: 'old panel, no verb', forms: ['a', 'b'] }
    ]
  });
  eq(set.mode, 'conjugation', 'a conjugation set');
  eq(set.name, 'Reflexive Verbs', 'named after the poster');
  eq(set.langPreset, 'spanish', 'the language becomes 039\'s preset');
  eq(set.conjugations.map(c => c.infinitive), ['levantarse', 'old panel, no verb'], 'a panel with a verb sends it, one with only a name sends the name, an empty panel is dropped');
  eq(set.conjugations[0].forms[2], 'se levanta (edited)', 'the forms travel as typed, not recomputed');
  eq(set.conjugations[1].forms, ['a', 'b', '', '', '', ''], 'and a short form list is padded to the persons');
  eq(vp[0].transform({ lang: 'de', panels: [{ verb: 'spielen', forms: [] }], persons: ['ich'] }).langPreset, 'german', 'German poster -> german preset');
  eq(vp[0].transform({ panels: [{ name: 'x', forms: [] }], persons: [] }).langPreset, 'spanish', 'no language -> spanish');
  ok(H.url(vp[0], { panels: [{ verb: 'x', forms: [] }], persons: [] }).url.indexOf('/Tools/039-vocab-conjugation-drill.html?set=') !== -1,
    '039\'s page and ?set= come off the registry');

  /* The decided exception: no entry writes 037's grades. */
  eq(H.all.filter(h => h.to === 'grade-distribution-visualizer').length, 0,
    '003 -> 037 is NOT a link: it carries student names beside their scores, which are not written to be published');
}

/* ── 3c. the roster chain (2026-09-24) ──────────────────────────────────── */
console.log('\nhandoffs — groups to lab roles, lab groups to a seating chart');
{
  const win = make();
  const H = win.Handoffs;
  const one = (from, to) => H.all.filter(h => h.from === from && h.to === to);

  /* 006/007 -> 002 is decided NOT to be a link: 002 reads the same saved
     class lists through roster.js on the same device. */
  eq(H.all.filter(h => h.to === 'group-team-generator' && h.from !== 'name-picker').length, 0,
    '006 -> 002 is NOT a link: the roster already reaches 002 through roster.js, with no URL');
  /* 007's Team Draft is the one exception (Path 15 P5): a finished draft is a result, not the roster. */
  eq(H.all.filter(h => h.to === 'group-team-generator').map(h => h.from), ['name-picker'],
    'the only other sender to 002 is 007\'s Team Draft');

  /* 002 -> 022: exactly 002's own share payload, cleaned. */
  const lab = one('group-team-generator', 'lab-group-role-randomizer');
  eq(lab.length, 1, '002 -> 022 is declared once');
  ok(lab[0].sheet !== false, 'and it is a row in 002\'s sheet');
  const lg = lab[0].transform({ v: 1, title: 'Period 3', groups: [
    { label: 'Red', members: ['Ada', '  ', 'Bram'] }, { label: 'Blue', members: [] }, { label: 'Green', members: ['Cleo'] }],
    roster: 'must not travel', pairHistory: {} });
  eq(lg, { v: 1, name: 'Period 3', groups: [{ label: 'Red', members: ['Ada', 'Bram'] }, { label: 'Green', members: ['Cleo'] }] },
    'labels and names travel; a blank name and an empty group do not, and nothing outside the groups does');
  eq(lab[0].transform({}).name, 'Groups from the Group Generator', 'an untitled grouping still gives the class a name');
  ok(H.url(lab[0], lg).url.indexOf('/Tools/022-lab-group-role-randomizer.html?labgroups=') !== -1,
    '022\'s page and ?labgroups= come off the registry');

  /* 002 -> 087 (G12): the same labels and names as 002 -> 022, nothing else. */
  const cs = one('group-team-generator', 'class-screen');
  eq(cs.length, 1, '002 -> 087 is declared once');
  ok(cs[0].sheet !== false, 'and it is a row in 002\'s sheet');
  eq(cs[0].label, 'Send to Class Screen', 'labelled Send to Class Screen');
  const cg = cs[0].transform({ v: 1, title: 'Period 3', groups: [
    { label: 'Red', members: ['Ada', '  ', 'Bram'] }, { label: 'Blue', members: [] }, { label: 'Green', members: ['Cleo'] }],
    roster: 'must not travel', pairHistory: {} });
  eq(cg, lg, 'it carries exactly what 002 -> 022 carries');
  ok(H.url(cs[0], cg).url.indexOf('/Tools/087-class-screen.html?groups=') !== -1, '087\'s page and ?groups= come off the registry');

  /* 002 -> 008 (WG12): the same labels and names again; 008 matches them to its students. */
  const bp = one('group-team-generator', 'behavior-points-tracker');
  eq(bp.length, 1, '002 -> 008 is declared once');
  ok(bp[0].sheet !== false, 'and it is a row in 002\'s sheet');
  eq(bp[0].label, 'Send to Behavior & Points', 'labelled Send to Behavior & Points');
  const bg = bp[0].transform({ v: 1, title: 'Period 3', groups: [
    { label: 'Red', members: ['Ada', '  ', 'Bram'] }, { label: 'Blue', members: [] }, { label: 'Green', members: ['Cleo'] }],
    roster: 'must not travel', pairHistory: {} });
  eq(bg, lg, 'it carries exactly what 002 -> 022 carries');
  ok(H.url(bp[0], bg).url.indexOf('/Tools/008-behavior-points-tracker.html?teams=') !== -1, '008\'s page and ?teams= come off the registry');

  /* 022 -> 005: a whole section, one pod per group, everyone seated. */
  const seat = one('lab-group-role-randomizer', 'seating-chart');
  eq(seat.length, 1, '022 -> 005 is declared once');
  eq(seat[0].sheet, false, 'with no sheet row: 022 sends from its own button');
  const groups = [['Ada', 'Bram', 'Cleo', 'Dov'], ['Esme', 'Fitz', 'Gus', 'Hana', 'Ivo'], ['Juno']];
  const sec = seat[0].transform({ name: 'Period 3', groups, roles: ['Recorder'], history: { Ada: ['Recorder'] } });
  eq(sec.name, 'Period 3 — lab groups', 'the section is named after the lab class');
  eq(sec.students.map(x => x.name), groups.flat(), 'every student, in group order');
  eq(new Set(sec.students.map(x => x.id)).size, sec.students.length, 'with distinct ids');
  eq(Object.keys(sec.assign).length, sec.students.length, 'and every one seated');
  eq(new Set(Object.values(sec.assign)).size, sec.students.length, 'at a desk of their own');
  const at = Object.fromEntries(Object.entries(sec.assign).map(([d, s]) => [sec.students.find(x => x.id === s).name, sec.desks.find(k => k.id === d)]));
  const dist = (a, b) => Math.hypot(at[a].x - at[b].x, at[a].y - at[b].y);
  ok(dist('Ada', 'Dov') < 142 * 1.2 && dist('Ada', 'Bram') < 142, 'a group of four is a 2×2 pod, within 005\'s neighbour distance');
  ok(dist('Esme', 'Ivo') < 3 * 80 + 1, 'a group of five is a pod three rows deep');
  ok(dist('Dov', 'Esme') > 106 + 40, 'and pods do not touch');
  ok(sec.desks.every(d => d.x >= 0 && d.x <= 1280 - 106 && d.y >= 0 && d.y <= 900 - 70), 'every desk is inside 005\'s room');
  ok(!/Recorder/.test(JSON.stringify(sec)), 'no role and no role history travels');
  eq(sec.history, [], '(005\'s own seating history starts empty)');
  eq(sec.apart, [], 'and no keep-apart pair');
  const many = seat[0].transform({ name: 'Big', groups: Array.from({ length: 14 }, (_, i) => ['a' + i, 'b' + i, 'c' + i, 'd' + i]) });
  ok(many.desks.every(d => d.x <= 1280 - 106 && d.y <= 900 - 70), 'fourteen groups of four still fit the room');
  eq(seat[0].transform({ groups: [['  '], []] }).students, [], 'a blank group seats nobody');
  ok(H.url(seat[0], { name: 'x', groups }).url.indexOf('/Tools/005-Seating%20Chart%20Generator.html?section=') !== -1,
    '005\'s page and ?section= come off the registry');
}

/* ── 3b. trivia to the question bank ─────────────────────────────────────── */
console.log('\nhandoffs — custom trivia to the question bank');
{
  const win = make();
  vm.runInContext(read('Tools/cultural-trivia-card-generator/ctcg-bank.js'), win, { filename: 'ctcg-bank.js' });
  const H = win.Handoffs;
  const trivia = H.all.filter(h => h.from === 'cultural-trivia-card-generator' && h.to === 'review-game-board');
  eq(trivia.length, 1, '053 -> 030 is declared once');
  ok(trivia[0].sheet !== false, 'as a row in 053\'s sheet');
  const state = { questions: [
    { category: 'hispanic', q: '  What is a quinceañera? ', a: ' A 15th birthday ' },
    { category: 'francophone', q: 'Capital of Senegal?', a: 'Dakar' },
    { category: 'constructor', q: 'Unknown category?', a: 'Kept, with no unit' },
    { category: 'global', q: '', a: 'no question' }, { category: 'global', q: 'no answer', a: '   ' }, null,
    { id: 'c9', category: 'global', q: 'Has a local id?', a: 'It does not travel' },
  ] };
  const built = H.url(trivia[0], state, { base: 'https://aspermylessonplan.com/Tools/053-cultural-trivia-card-generator.html' });
  const u = new URL(built.url);
  eq(u.pathname, '/Tools/030-review-game-board.html', '030\'s page comes off the registry');
  eq([...u.searchParams.keys()], ['questions'], 'and so does its parameter, ?questions=');
  const payload = win.StateLink.decodeState(u.searchParams.get('questions'));
  eq(payload, { v: 1, from: 'cultural-trivia-card-generator', name: 'Custom trivia', questions: [
    { prompt: 'What is a quinceañera?', answer: 'A 15th birthday', unit: 'Hispanic World' },
    { prompt: 'Capital of Senegal?', answer: 'Dakar', unit: 'Francophone World' },
    { prompt: 'Unknown category?', answer: 'Kept, with no unit', unit: '' },
    { prompt: 'Has a local id?', answer: 'It does not travel', unit: 'Global Culture' },
  ] }, 'q and a become prompt and answer, the category its label as the unit; blanks are skipped and no id travels');
  eq(H.url(trivia[0], null, { base: u.href }).payload.questions, [], 'no state is an empty list, not a throw');
  eq(H.url(trivia[0], { questions: 'x' }, { base: u.href }).payload.questions, [], 'and so is a state of the wrong shape');
  const long = H.url(trivia[0], { questions: [{ category: 'global', q: 'x'.repeat(9000), a: 'y'.repeat(9000) }] }, { base: u.href }).payload.questions[0];
  eq([long.prompt.length, long.answer.length], [2000, 2000], 'a text is cut to the bank\'s link bound before it is sent');

  /* A list too long for one link is refused in words, and no tab opens. */
  const listOf = n => ({ questions: Array.from({ length: n }, (_, i) => ({ category: 'global', q: 'Made-up question number ' + (i + 1) + '?', a: 'Answer ' + (i + 1) })) });
  eq(trivia[0].maxLink, 7500, 'the entry bounds its link at 7,500 characters');
  const fits = H.open(trivia[0], listOf(40));
  eq([fits.ok, win.__opened.length, win.__opened[0].length < 7500], [true, 1, true], 'forty short questions fit and are sent');
  const over = H.open(trivia[0], listOf(150));
  eq([over.ok, over.tooLong, over.url, win.__opened.length], [false, true, null, 1], 'a hundred and fifty do not: open() refuses and no second tab is opened');
  ok(/^Your 150 questions make a link of [\d,]+ characters, and a link longer than about 7,500 may not open\. Nothing was sent\./.test(over.message), 'and says so with the numbers: ' + JSON.stringify(over.message));
  const MATH_SENDERS = ['math-drill-generator', 'fraction-decimal-percent-drill-generator', 'math-find-the-mistake-generator', 'word-problem-warmup-generator', 'pythagorean-explorer'];
  const others = H.all.filter(h => h !== trivia[0] && h.from !== 'scientific-method-planner' && h.from !== 'data-chart-builder' && h.to !== 'data-chart-builder' && MATH_SENDERS.indexOf(h.from) === -1);
  ok(others.every(h => h.maxLink === undefined), 'no other old entry has a bound, so none of them changed (059 -> 065, 038 -> 065 and the sims -> 038 have their own, tested below)');
  /* WM21 (AI-474): the five math generators' "Add to question bank" to 030, declared once each (their content is
     Tools/share/test/math-bank-senders.test.mjs). */
  MATH_SENDERS.forEach(slug => {
    const e = H.all.filter(h => h.from === slug && h.to === 'review-game-board');
    eq(e.length, 1, slug + ' -> 030 is declared once');
    eq([e[0].sheet, e[0].label, e[0].maxLink, typeof e[0].file], [false, 'Add to question bank', 7500, 'function'], slug + ': its own button (no share-sheet row), a bound and a bank file');
  });
  const st = H.url(H.all.find(h => h.from === 'math-drill-generator'), { name: 'Two-Step Equations — Dec 23', items: [{ prompt: 'Solve for x: 2x + 3 = 11', answer: 'x = 4', unit: 'Two-Step Equations', tags: ['math', 'twostep'] }] }, { base: 'https://aspermylessonplan.com/Tools/026-math-drill-generator.html' });
  eq([st.target.slug, st.payload], ['review-game-board', { v: 1, from: 'math-drill-generator', name: 'Two-Step Equations — Dec 23', questions: [{ prompt: 'Solve for x: 2x + 3 = 11', answer: 'x = 4', unit: 'Two-Step Equations', tags: ['math', 'twostep'] }] }], 'a sheet becomes 030\'s link shape, with the tags');
  ok(/\/Tools\/030-review-game-board\.html\?questions=/.test(st.url), 'and the link is 030\'s, in its parameter');

  /* What 053 sends is what the bank's own reader takes, whole. */
  vm.runInContext(read('_shared/question-bank.js'), win, { filename: 'question-bank.js' });
  const got = win.QuestionBank.fromLink(payload);
  eq([got.ok, got.from, got.questions.length, got.dropped, got.over], [true, 'cultural-trivia-card-generator', 4, 0, 0], 'QuestionBank.fromLink() reads every question 053 sent');
  eq(got.questions.map(x => [x.prompt, x.answer, x.unit]), payload.questions.map(x => [x.prompt, x.answer, x.unit]), 'word for word');
  eq([win.QuestionBank.LINK.prompt, win.QuestionBank.LINK.answer], [2000, 2000], 'and the sender\'s cut is the reader\'s bound');
}

/* ── 4. refusals ────────────────────────────────────────────────────────── */
/* ── 3d. Team Draft's teams to 002 and to 020 (Path 15 P5) ──────────────── */
console.log('\nhandoffs — Team Draft to groups and to a bracket');
{
  const win = make({ withBracket: true });
  const H = win.Handoffs;
  const to = (slug) => H.all.filter(h => h.from === 'name-picker' && h.to === slug);
  const draft = { name: 'Period 3 draft', teams: [
    { name: 'Red', picks: ['Ada', ' Bram ', '', 'Cleo'] }, { name: 'Blue', picks: ['Dov', 'Esme'] }, { name: 'Empty', picks: [] },
    { name: 'Red', picks: ['Fitz'] }],
    roster: 'must not travel', absent: ['Zed'], history: [1, 2, 3] };

  const g = to('group-team-generator');
  eq(g.length, 1, '007 -> 002 is declared once');
  eq(g[0].sheet, false, 'with no sheet row: the Team Draft board has its own button');
  const gp = g[0].transform(draft);
  eq(gp, { v: 1, title: 'Period 3 draft', groups: [
    { label: 'Red', members: ['Ada', 'Bram', 'Cleo'] }, { label: 'Blue', members: ['Dov', 'Esme'] }, { label: 'Red', members: ['Fitz'] }] },
    'team names and who is on each travel; a blank name and an empty team do not');
  ok(!/must not travel|Zed|history/.test(JSON.stringify(gp)), 'and nothing else of the page does');
  eq(g[0].transform({}).title, 'Team Draft', 'an unnamed draft still has a title');
  const gu = H.url(g[0], draft).url;
  ok(gu.indexOf('/Tools/002-group-team-generator.html?groups=') !== -1, '002\'s page and ?groups= come off the registry');
  const looks = (o) => !!o && typeof o === 'object' && Array.isArray(o.groups) && o.groups.length && o.groups.every(x => x && Array.isArray(x.members));
  ok(looks(gp), 'the payload passes 002\'s own looksLikeSharePayload');
  ok(!looks(g[0].transform({ teams: [{ name: 'A', picks: [] }] })), 'a draft with nobody on any team makes a payload 002 refuses (the button must not offer it)');

  const b = to('bracket-tournament-generator');
  eq(b.length, 1, '007 -> 020 is declared once');
  eq(b[0].sheet, false, 'with no sheet row');
  const bp = b[0].transform(draft);
  eq(bp.name, 'Period 3 draft — Bracket', 'the bracket is named after the draft');
  const entrants = bp.slots[0].filter(x => x);
  eq(entrants, ['Red', 'Blue', 'Empty', 'Red (2)'], 'the teams are the entrants, in the order drafted, a repeated name made distinct');
  eq(bp.slots.length, 3, 'four teams make a two-round bracket (round 0, semifinals... final)');
  eq(bp.members, { Red: ['Ada', 'Bram', 'Cleo'], Blue: ['Dov', 'Esme'], 'Red (2)': ['Fitz'] }, 'members ride in the field 020 reads, only for teams that have some');
  const ref = win.Bracket.buildBracket('Period 3 draft — Bracket', ['Red', 'Blue', 'Empty', 'Red (2)'], 'asEntered');
  eq({ ...bp, members: undefined }, { ...ref, members: undefined }, 'and the bracket is exactly what Bracket.buildBracket builds, with no second builder');
  eq(JSON.stringify(b[0].transform(draft)), JSON.stringify(bp), 'the same draft gives the same link every time');
  const odd = b[0].transform({ teams: [{ name: 'A', picks: ['x'] }, { name: 'B', picks: [] }, { name: 'C', picks: ['y'] }] });
  eq(odd.slots[0].length, 4, 'three teams get a bye in a four-slot first round');
  ok(odd.slots[0].filter(x => x === null).length === 1, 'exactly one bye');
  ok(H.url(b[0], draft).url.indexOf('/Tools/020-bracket-tournament-generator.html?bracket=') !== -1, '020\'s page and ?bracket= come off the registry');
  let msg = null;
  try { b[0].transform({ teams: [{ name: 'Solo', picks: ['a'] }] }); } catch (e) { msg = e.message; }
  ok(msg && /at least two teams/.test(msg), 'one team is refused with the reason: ' + JSON.stringify(msg));
  const r = H.open(b[0], { teams: [{ name: 'Solo', picks: ['a'] }] });
  eq(r.ok, false, 'and open() turns that into a result, opening nothing');
  eq(win.__opened, [], '(no tab)');
  const bare = make();
  const rr = bare.Handoffs.open(bare.Handoffs.all.find(h => h.to === 'bracket-tournament-generator'), draft);
  eq(rr.ok, false, 'a page that did not load bracket.js gets a sentence, not a crash');
  ok(/bracket\.js/.test(rr.message), 'naming the file: ' + JSON.stringify(rr.message));
}

console.log('\nhandoffs — refusals');
{
  const win = make();
  const H = win.Handoffs;
  const bad = { from: 'x', to: 'hall-pass-log', transform: s => s };
  let msg = null;
  try { H.url(bad, {}); } catch (e) { msg = e.message; }
  ok(msg && /cannot receive/.test(msg), 'a receiver with no share.param is refused with the reason: ' + JSON.stringify(msg));
  const r = H.open(bad, {});
  eq(r.ok, false, 'open() turns that into a result rather than throwing');
  ok(/cannot receive/.test(r.message), 'carrying the same sentence');
  eq(win.__opened, [], 'and no tab was opened');
  msg = null;
  try { H.url({ from: 'x', to: 'no-such-slug' }, {}); } catch (e) { msg = e.message; }
  ok(msg && /no tool with slug/.test(msg), 'an unknown receiver is refused by name');

  const bare = make({ noRegistry: true });
  msg = null;
  try { bare.Handoffs.url(bare.Handoffs.all[0], {}); } catch (e) { msg = e.message; }
  ok(msg && /tool-registry\.js/.test(msg), 'without the registry the module says which file is missing');
}

/* ── 3c. a plan to a lab report (rank 90) ────────────────────────────────── */
console.log('\nhandoffs — an experiment plan to a lab report template');
{
  const win = make();
  const H = win.Handoffs;
  const e = H.all.filter(h => h.from === 'scientific-method-planner' && h.to === 'lab-report-template-builder');
  eq(e.length, 1, '059 -> 065 is declared once');
  eq(e[0].sheet, false, 'with no sheet row: 059 has no share sheet and calls open() itself');
  const plan = { title: ' Soil drain ', question: 'How fast?', hypIf: 'sandy', hypThen: '', hypBecause: 'gaps', varIndependent: 'soil', varDependent: 'secs',
    controlled: [{ id: 'c', text: 'cup' }], materials: [{ id: 'a', text: ' cup ' }, { id: 'b', text: '' }, null], procedure: [{ id: 'p', text: 'x'.repeat(400) }] };
  const built = H.url(e[0], plan, { base: 'https://aspermylessonplan.com/Tools/059-experiment-design-planner.html' });
  const u = new URL(built.url);
  eq(u.pathname, '/Tools/065-lab-report-template-builder.html', '065\'s page comes off the registry');
  eq([...u.searchParams.keys()], ['template'], 'and so does its parameter, ?template=');
  const got = win.StateLink.decodeState(u.searchParams.get('template'));
  eq([got.name, got.title, got.objective], ['Soil drain', 'Soil drain', 'How fast?'], 'name, title and objective');
  eq(got.hypothesisPrompt, 'If sandy, then ____, because gaps.', 'the hypothesis with ____ for a missing part');
  eq(got.materials, [{ text: 'cup' }], 'blank and null rows dropped, text trimmed');
  eq(got.procedure[0].text.length, 300, 'a step is cut at 300 characters');
  ok(!('columns' in got) && !('conclusion' in got) && !JSON.stringify(got).includes('soil\"'), 'no columns, no conclusion, no variables');
  const big = { question: 'q', materials: Array.from({ length: 40 }, (_, i) => ({ text: 'm'.repeat(300) + i })), procedure: [] };
  const r = H.open(e[0], big);
  eq([r.ok, r.tooLong, r.url], [false, true, null], 'a plan too long for a link is refused by open(), not opened');
  ok(/Nothing was sent/.test(r.message) && /7,500/.test(r.message), 'with the sentence: ' + r.message.slice(0, 80));
  const ok2 = H.url(e[0], {}, { base: 'https://aspermylessonplan.com/Tools/059-experiment-design-planner.html' });
  eq(win.StateLink.decodeState(new URL(ok2.url).searchParams.get('template')).hypothesisPrompt, 'If ____, then ____, because ____.', 'an empty plan is still a well-formed link');

  /* S24 (AI-167): trials and measure. A plan with neither sends exactly what it did before. */
  const T = e[0].transform;
  eq(T({ ...plan, trials: undefined }), T(plan), 'a plan with no trials and no measure: unchanged');
  eq(Object.keys(T(plan)).sort(), ['from', 'hypothesisPrompt', 'materials', 'name', 'objective', 'procedure', 'title', 'v'], 'and the same keys as before S24');
  eq(T({ ...plan, trials: '', measure: '   ' }), T(plan), 'an emptied trials and a blank measure send nothing more');
  eq(T({ ...plan, trials: 4 }).dataRows, 4, 'trials become dataRows');
  eq(T({ ...plan, trials: '6' }).dataRows, 6, 'a typed string counts too');
  ok(!('columns' in T({ ...plan, trials: 4 })), 'trials alone keep 065\'s generic columns');
  for (const bad of [0, 11, 2.5, 'x', -1]) ok(!('dataRows' in T({ ...plan, trials: bad })), 'trials ' + JSON.stringify(bad) + ' are not sent');
  const m = T({ ...plan, trials: 3, measure: 'stopwatch (s)' });
  eq([m.dataRows, m.columns], [3, [{ text: 'Trial', type: 'number' }, { text: 'Measurement', type: 'number', units: 's' }, { text: 'Observation', type: 'text' }]],
    'a measure adds a number column "Measurement", its "(unit)" split off');
  eq(T({ ...plan, measure: 'a stopwatch', varDependent: 'time to drain (seconds) ' }).columns[1], { text: 'Measurement', type: 'number', units: 'seconds' },
    'no unit on the measure: the dependent variable\'s trailing "(unit)"');
  eq(T({ ...plan, measure: 'ruler (cm)', varDependent: 'height (m)' }).columns[1].units, 'cm', 'the measure\'s unit wins');
  eq(T({ ...plan, measure: 'a stopwatch, in seconds' }).columns[1], { text: 'Measurement', type: 'number' }, 'no "(unit)" anywhere: no units');
  ok(!('dataRows' in T({ ...plan, measure: 'ruler' })), 'a measure alone leaves 065\'s default row count');
  const mj = JSON.stringify(T({ ...plan, measure: 'a secret ruler (cm)', varDependent: 'secs drained (s)' }));
  ok(!/secret|drained/.test(mj), 'the words of the measure and the variable stay on the plan');
}

/* ── WS19 part 1: a sim to a new plan in 059 (the entry list, the receiver's registry row) ───────── */
console.log('\nhandoffs — a simulation to a new plan in 059');
{
  const win = make();
  const H = win.Handoffs;
  const plans = H.all.filter(h => h.to === 'scientific-method-planner');
  eq(plans.map(h => h.from), ['forces-and-motion', 'density-buoyancy', 'energy-skate-ramp', 'wave-explorer'], 'four sims send to 059: 140 (part 1) and 126, 144 and 114 (part 2)');
  plans.forEach(h => eq([h.sheet, h.label, h.to], [false, 'Plan an experiment from this sim', 'scientific-method-planner'], h.from + ': one entry, no share-sheet row'));
  const e = plans[0];
  eq([e.sheet, e.label], [false, 'Plan an experiment from this sim'], 'no share-sheet row (the sim\'s own button sends it), the button\'s wording');
  ok(/your other plans are not changed/i.test(e.sent), 'the sentence says no other plan changes: ' + e.sent);
  eq(win.ToolRegistry.bySlug('scientific-method-planner').share, { param: 'plan' }, '059 reads ?plan=, off its registry row');
  const state = { title: ' Forces & Motion ', planTitle: 'Forces & Motion: mass and acceleration', question: 'How does the mass of the cart affect the acceleration of the cart?',
    varIndependent: 'Mass (kg)', varDependent: 'Acceleration (m/s²)', controlled: ['Push force: 10.0 N', '', 'Friction coefficient: 0.10', null] };
  eq(e.transform(state), { v: 1, from: 'forces-and-motion', name: 'Forces & Motion', title: 'Forces & Motion: mass and acceleration',
    question: 'How does the mass of the cart affect the acceleration of the cart?', varIndependent: 'Mass (kg)', varDependent: 'Acceleration (m/s²)',
    controlled: ['Push force: 10.0 N', 'Friction coefficient: 0.10'] }, 'the payload is 059\'s own: names and settings, blank rows dropped');
  const long = 'x'.repeat(400);
  const c = e.transform({ title: long, planTitle: long, question: long, varIndependent: long, varDependent: long, controlled: Array.from({ length: 20 }, () => long), readout: 5, velocity: 3.2 });
  eq([c.name.length, c.title.length, c.question.length, c.varIndependent.length, c.varDependent.length, c.controlled.length, c.controlled[0].length], [100, 200, 300, 120, 120, 12, 120],
    'every text is clipped (100/200/300/120/120) and at most 12 controlled');
  eq(Object.keys(c).sort(), ['controlled', 'from', 'name', 'question', 'title', 'v', 'varDependent', 'varIndependent'], 'nothing else travels: no readout, no run');
  eq(e.transform({}), { v: 1, from: 'forces-and-motion', name: '', title: '', question: '', varIndependent: '', varDependent: '', controlled: [] }, 'an empty state sends an empty, well-formed payload (059 refuses it: no question)');
  const built = H.url(e, state, { base: 'https://aspermylessonplan.com/Tools/140-forces-and-motion.html' });
  const u = new URL(built.url);
  eq([u.pathname, [...u.searchParams.keys()].join()], ['/Tools/059-experiment-design-planner.html', 'plan'], 'to 059\'s ?plan=');
  /* 059's own receiver check, cut from its page, accepts what 140 sends and refuses a bare or empty one. */
  const src059 = read('Tools/059-experiment-design-planner.html');
  const m = src059.match(/function isPlausiblePlan\(p\) \{[\s\S]*?\n\s{2}\}\n/);
  ok(m, '059 has isPlausiblePlan()');
  const plausible = vm.runInNewContext('(' + m[0].replace(/^function isPlausiblePlan/, 'function') + ')');
  ok(plausible(win.StateLink.decodeState(u.searchParams.get('plan'))), '059\'s own isPlausiblePlan accepts the link');
  ok(!plausible(e.transform({})) && !plausible(null) && !plausible([]) && !plausible({ question: 5 }), 'and refuses an empty question, null, an array and a non-string question');
  ok(/<script src="\.\.\/_shared\/state-link\.js"><\/script>\s*<script src="\.\.\/_shared\/share\.js"><\/script>/.test(src059), '059 loads share.js after state-link.js');
  ok(/Share\.receive\(\{\s*param: SHARE_PARAM/.test(src059) && /var SHARE_PARAM = 'plan'/.test(src059), '059 receives through Share.receive on ?plan=');
  const src140 = read('Tools/140-forces-and-motion.html');
  const at = n => src140.indexOf('<script src="../_shared/' + n + '"></script>');
  ok(at('tool-registry.js') !== -1 && at('handoffs.js') > at('tool-registry.js') && at('sim-kit.js') > at('handoffs.js'), '140 loads tool-registry.js, handoffs.js, then the kit');
  ok(/SimKit\.mountPlan\(\$\('plan'\), \{\s*tool: 'forces-and-motion'/.test(src140), '140 mounts the plan button under its own slug');
  /* part 2: the other three sims load what Handoffs.open() needs, then the kit, and mount the button under their own slug */
  const PLAN_PAGES = { 'density-buoyancy': '126-density-buoyancy', 'energy-skate-ramp': '144-energy-skate-ramp', 'wave-explorer': '114-wave-explorer' };
  Object.keys(PLAN_PAGES).forEach(slug => {
    const src = read('Tools/' + PLAN_PAGES[slug] + '.html');
    const at2 = n => src.indexOf('<script src="../_shared/' + n + '"></script>');
    ok(at2('tool-registry.js') !== -1 && at2('handoffs.js') > at2('tool-registry.js') && at2('sim-kit.js') > at2('handoffs.js'), slug + ' loads tool-registry.js, handoffs.js, then the kit');
    ok(new RegExp("SimKit\\.mountPlan\\(\\$\\('plan'\\), \\{\\s*tool: '" + slug + "'").test(src), slug + ' mounts the plan button under its own slug');
    ok(/<button[^>]*id="plan"[^>]*>Plan an experiment<\/button>/.test(src), slug + ' has the Plan an experiment button');
  });
}

/* ── 082 -> 111: citations as the evidence's sources (WE20) ─────────────── */
console.log('\nhandoffs — citations to the CER builder');
{
  const win = make();
  const H = win.Handoffs;
  const e = H.all.filter(h => h.from === 'citation-generator' && h.to === 'cer-paragraph-builder');
  eq(e.length, 1, '082 -> 111 is declared once');
  eq([e[0].sheet, e[0].label], [false, 'Use as evidence in CER Builder'], 'with no sheet row (082 sends only the ticked citations from a button of its own)');
  eq(win.ToolRegistry.bySlug('cer-paragraph-builder').share.param, 'cer', '111\'s registry parameter is ?cer=');
  const base = 'https://aspermylessonplan.com/Tools/082-citation-generator.html';
  const built = H.url(e[0], { intext: ['(Rivera 45)', '(Okafor, 2020, p. 7)'] }, { base });
  const u = new URL(built.url);
  eq([u.pathname, [...u.searchParams.keys()]], ['/Tools/111-cer-argument-builder.html', ['cer']], '111\'s page and parameter come off the registry');
  const got = win.StateLink.decodeState(u.searchParams.get('cer'));
  eq(got.evidence, [{ text: '', source: 'Rivera 45' }, { text: '', source: 'Okafor, 2020, p. 7' }], 'two citations make two evidence rows, outer parentheses off, text left empty');
  eq([typeof got.claim, got.name], ['string', 'Evidence from citations'], 'a claim string is there (111\'s receiver requires one) and the paragraph is named');
  eq(Object.keys(got).sort(), ['claim', 'evidence', 'from', 'name', 'v'], 'nothing else travels: no reference list, no annotation');
  const four = e[0].transform({ intext: ['(A 1)', '(B 2)', '(C 3)', '(D 4)'] });
  eq(four.evidence.map(x => x.source), ['A 1', 'B 2', 'C 3'], 'at most three');
  eq(e[0].transform({ intext: ['', '  ', 'x'.repeat(300)] }).evidence.map(x => x.source.length), [200], 'blank ones are dropped and a source is cut at 111\'s 200');
  eq(e[0].transform({ intext: ['(“A Title,” 2020)'] }).evidence[0].source, '“A Title,” 2020', 'a title in quotes stays');
  eq(e[0].transform({}).evidence, [{ text: '', source: '' }], 'nothing ticked: one blank row, still a well-formed paragraph');
  /* 111's own gate reads it the way it reads any link. */
  const ctx = vm.createContext({ window: null, globalThis: null });
  ctx.window = ctx; ctx.globalThis = ctx;
  vm.runInContext(read('Tools/cer-paragraph-builder/cer-stems.js'), ctx, { filename: 'cer-stems.js' });
  vm.runInContext(read('Tools/cer-paragraph-builder/cer-model.js'), ctx, { filename: 'cer-model.js' });
  const doc = ctx.CerParagraph.normalize(got, 'Evidence from citations');
  eq(doc.evidence.map(x => x.source), ['Rivera 45', 'Okafor, 2020, p. 7'], '111\'s normalize() keeps both sources');
  eq(ctx.CerParagraph.build({ ...doc, evidence: [{ text: 'the river rose two feet', source: doc.evidence[0].source }] }).text,
    'For example, the river rose two feet (Rivera 45).', 'and the sentence carries the source in its own parentheses');
}

/* ── 157 Essay Planner (WE03): the ?essay= link carries the plan text only ─ */
console.log('\nhandoffs — 157 Essay Planner share parameter');
{
  const win = make();
  eq(win.ToolRegistry.bySlug('essay-planner').share, { param: 'essay' }, '157 reads ?essay=, off its registry row');
  ok(!win.Handoffs.all.some(h => h.to === 'essay-planner' || h.from === 'essay-planner'), 'no handoff declared to or from it yet (WE20 adds the citation hand-in)');
  const src = read('Tools/157-essay-planner.html');
  ok(/var SHARE_PARAM = 'essay'/.test(src) && /Share\.receive\(\{\s*param: SHARE_PARAM/.test(src), '157 receives through Share.receive on ?essay=');
  const ctx = vm.createContext({ window: null, globalThis: null });
  ctx.window = ctx; ctx.globalThis = ctx;
  vm.runInContext(read('Tools/essay-planner/ep-stems.js'), ctx, { filename: 'ep-stems.js' });
  vm.runInContext(read('Tools/essay-planner/ep-model.js'), ctx, { filename: 'ep-model.js' });
  const sample = ctx.EpModel.sample();
  const link = win.StateLink.buildShareUrl('essay', sample, { base: 'https://aspermylessonplan.com/Tools/157-essay-planner.html' });
  const back = ctx.EpModel.normalize(win.StateLink.decodeState(new URL(link).searchParams.get('essay')), 'Shared plan');
  eq(JSON.parse(JSON.stringify(back)).bodies.length, 3, 'a plan round-trips through the link with its bodies');
  const text = JSON.stringify(sample);
  ok(!/student/i.test(Object.keys(sample).join()) && Object.keys(sample).sort().join() === 'bodies,conclusion,hook,name,position,reasonForm,reasons,thesis,topic', 'the record holds plan text only: ' + Object.keys(sample).sort().join());
  void text;
}

/* ── 038 -> 065: a data table starts a lab report (S23) ─────────────────── */
console.log('\nhandoffs — a data table to a lab report template');
{
  const BASE038 = 'https://aspermylessonplan.com/Tools/038-data-chart-builder.html';
  const SAMPLE = 'Month\tRainfall (cm)\tTemperature (C)\nJan\t8.1\t2\nFeb\t7.4\t3.5\nMar\t9\t7\nApr\t6.2\t12\nMay\t5.5\t17\nJun\t4\t21\n';
  const check = (win, label) => {
    const H = win.Handoffs;
    const e = H.all.filter(h => h.from === 'data-chart-builder' && h.to === 'lab-report-template-builder');
    eq(e.length, 1, label + '038 -> 065 is declared once');
    ok(e[0].sheet !== false, label + 'as a row in 038\'s share sheet');
    eq(e[0].maxLink, 7500, label + 'with the same bound as 059 -> 065');
    const p = e[0].transform({ data: SAMPLE, hasHeaders: true, title: ' Rainfall and temperature ', chartType: 'line' });
    eq(p.columns, [{ text: 'Month', type: 'text' }, { text: 'Rainfall', type: 'number', units: 'cm' }, { text: 'Temperature', type: 'number', units: 'C' }],
      label + 'the header row becomes typed columns, "(cm)" becoming units');
    eq(p.dataRows, 6, label + 'one blank row per row of the table');
    eq([p.name, p.title], ['Rainfall and temperature', 'Rainfall and temperature'], label + 'the chart title is the name and the heading');
    ok(!/8\.1|Jan|Jun|21/.test(JSON.stringify(p)), label + 'and no value from the table travels');
    const built = H.url(e[0], { data: SAMPLE, title: 'R' }, { base: BASE038 });
    const u = new URL(built.url);
    eq([u.pathname, [...u.searchParams.keys()].join()], ['/Tools/065-lab-report-template-builder.html', 'template'], label + 'to 065\'s ?template=');
    const empty = e[0].transform({ data: '', title: '' });
    ok(!('columns' in empty) && !('dataRows' in empty), label + 'an empty table sends no columns: ' + JSON.stringify(empty));
    eq(empty.name, 'Lab report from a data table', label + 'and a name of its own');
    const semi = e[0].transform({ data: 'Height (m);Group\n1.2;A\n1.4;B\n', title: '' });
    eq(semi.columns, [{ text: 'Height', type: 'number', units: 'm' }, { text: 'Group', type: 'text' }], label + 'semicolons split a row too');
    const comma = e[0].transform({ data: 'Trial,Notes\n1,\n2,fizz\n', title: '' });
    eq(comma.columns.map(c => c.type), ['number', 'text'], label + 'commas, and a blank cell does not stop a number column');
    const noHead = e[0].transform({ data: '1\t2\n3\t4\n', hasHeaders: false });
    eq([noHead.columns.map(c => c.text).join(), noHead.dataRows], ['Column 1,Column 2', 2], label + 'no header row: the columns are numbered and every line is a row');
    const tall = e[0].transform({ data: 'x\n' + Array.from({ length: 40 }, (_, i) => i).join('\n') });
    eq(tall.dataRows, 20, label + 'at most 20 rows, 065\'s own bound');
  };
  check(make(), '');
  /* The page loads paste-table.js: the same answers through PasteTable. */
  const withPT = make();
  vm.runInContext(read('_shared/paste-table.js'), vm.createContext(withPT), { filename: 'paste-table.js' });
  ok(!!withPT.PasteTable, 'PasteTable loaded for the second pass');
  check(withPT, '[PasteTable] ');
  ok(read('Tools/038-data-chart-builder.html').includes('<script src="../_shared/handoffs.js"></script>'), '038 loads handoffs.js, so its sheet has the row');
}

/* ── a sim's run -> 038 (WS01 part a) ──────────────────────────────────── */
console.log('\nhandoffs — a simulation run to the Data Chart Builder');
{
  const win = make();
  const H = win.Handoffs;
  const sims = H.all.filter(h => h.to === 'data-chart-builder');
  eq(sims.map(h => h.from), ['forces-and-motion', 'energy-skate-ramp', 'natural-selection', 'states-of-matter', 'wave-explorer'], 'five sims send their run to 038: 140 (part a) and 144, 146, 139 and 114 (part b)');
  const e = sims[0];
  eq([e.sheet, e.label, e.maxLink], [false, 'Open in Data Chart Builder', 7500], 'no share-sheet row (the Data menu sends it), the menu\'s wording, a 7,500 bound');
  ok(/does not save there until you save it/.test(e.sent), 'the sentence says 038 saves nothing by itself: ' + JSON.stringify(e.sent));
  eq(win.ToolRegistry.bySlug('data-chart-builder').share.param, 'chart', '038 reads ?chart=, off its registry row');
  const TSV = 'Time (s)\tPosition (m)\tVelocity (m/s)\tAcceleration (m/s²)\n0.00\t0.00\t0.00\t2.00\n0.50\t0.25\t1.00\t2.00\n';
  const p = e.transform({ tsv: TSV, columns: 4, chartType: 'scatter', title: ' Forces and motion ', yLabel: 'Position (m), velocity (m/s)' });
  eq(p, { data: TSV, hasHeaders: true, showValues: false, chartType: 'scatter', title: 'Forces and motion', yLabel: 'Position (m), velocity (m/s)',
    categoryCol: 0, valueCols: [1, 2, 3], scatterX: 0, scatterY: 1, scatterYs: [2, 3] }, 'the payload is 038\'s own: the table, headers on, x the first column, every other a y');
  eq(e.transform({ tsv: TSV, columns: 2, chartType: 'pie' }).chartType, 'line', 'a chart type other than scatter is a line');
  eq(e.transform({ tsv: TSV, columns: 2 }).scatterYs, [], 'two columns: one y, no extras');
  eq(e.transform({ tsv: TSV, columns: 40 }).scatterYs.length, 10, 'never more than 12 columns are chosen');
  eq(e.transform({}).data, '', 'an empty state sends an empty table, which 038 refuses as no data');
  const built = H.url(e, { tsv: TSV, columns: 4, chartType: 'scatter', title: 'T' }, { base: 'https://aspermylessonplan.com/Tools/140-forces-and-motion.html' });
  const u = new URL(built.url);
  eq([u.pathname, [...u.searchParams.keys()].join()], ['/Tools/038-data-chart-builder.html', 'chart'], 'to 038\'s ?chart=');
  eq(win.StateLink.decodeState(u.searchParams.get('chart')).data, TSV, 'and the table arrives exactly as sent');
  /* 038's own validator, cut out of its page: the arrival is one it accepts. */
  const page038 = read('Tools/038-data-chart-builder.html');
  const valSrc = page038.match(/function isPlausibleChart\(obj\) \{[\s\S]*?\n {2}\}/);
  ok(valSrc, '038 still has isPlausibleChart()');
  if (valSrc) {
    const isPlausibleChart = vm.runInNewContext('(' + valSrc[0] + ')');
    ok(isPlausibleChart(built.payload), '038\'s validator takes the payload');
    ok(!isPlausibleChart(e.transform({})), 'and refuses an empty one');
  }
  const CHART_TYPES = (page038.match(/var CHART_TYPES = \[([^\]]+)\]/) || [])[1] || '';
  ok(/'scatter'/.test(CHART_TYPES) && /'line'/.test(CHART_TYPES), '038 still draws a line and a scatter: ' + CHART_TYPES);
  for (const f of ['data', 'hasHeaders', 'chartType', 'title', 'yLabel', 'scatterX', 'scatterY', 'scatterYs', 'categoryCol', 'valueCols', 'showValues']) {
    ok(page038.includes('c.' + f), '038\'s receiver reads c.' + f);
  }
  /* Each sender page loads what Handoffs.open() needs, before share.js and the kit, and mounts the Data menu under its own slug. */
  const PAGES = { 'forces-and-motion': '140-forces-and-motion', 'energy-skate-ramp': '144-energy-skate-ramp', 'natural-selection': '146-natural-selection',
    'states-of-matter': '139-states-of-matter', 'wave-explorer': '114-wave-explorer' };
  for (const e2 of sims) {
    const src = read('Tools/' + PAGES[e2.from] + '.html');
    const at = n => src.indexOf('<script src="../_shared/' + n + '"></script>');
    ok(at('tool-registry.js') !== -1 && at('handoffs.js') > at('tool-registry.js') && at('share.js') > at('handoffs.js') && at('sim-kit.js') > at('handoffs.js'),
      PAGES[e2.from].slice(0, 3) + ' loads tool-registry.js, then handoffs.js, before share.js and the kit');
    ok(new RegExp("SimKit\\.mountData\\(\\$\\('data'\\), \\{\\s*tool: '" + e2.from + "'").test(src), PAGES[e2.from].slice(0, 3) + ' mounts the Data menu under its own slug');
    ok(/<button type="button" class="sim-btn" id="data">Data<\/button>/.test(src), PAGES[e2.from].slice(0, 3) + ' has the Data button in its toolbar');
  }
}

/* WS22 part 1: a sim's word box -> 040. Nine entries (one per sim with a word box), the payload 040's own. */
{
  const win = make();
  const H = win.Handoffs;
  const words = H.all.filter(h => h.to === 'vocab-flashcard-generator' && h.label === 'Make flashcards from these words');
  eq(words.map(h => h.from), ['cycle-stepper', 'moon-phases', 'punnett-square', 'cell-explorer', 'wave-explorer', 'density-buoyancy', 'plate-boundaries', 'forces-and-motion', 'seasons-and-tilt'],
    'nine sims send their word box to 040: 095, 102, 103, 104, 114, 126, 127, 140 and 142');
  for (const e of words) {
    ok(win.ToolRegistry.bySlug(e.from), e.from + ' is a registry slug');
    eq([e.sheet, e.maxLink], [false, undefined], e.from + ': no share-sheet row (the sim\'s own button sends it), no bound');
  }
  const e = words[0];
  eq(win.ToolRegistry.bySlug('vocab-flashcard-generator').share.param, 'deck', '040 reads ?deck=, off its registry row');
  const p = e.transform({ title: ' Density and Buoyancy ', words: [
    { term: 'density', definition: 'How much mass is in each unit of volume.' },
    { term: 'ratio: mass', definition: ' x ' },
    { term: 'displace', definition: '' },
    { term: '   ', definition: 'dropped' },
    { definition: 'no term' }] });
  eq(p, { name: 'Density and Buoyancy words', words: 'density: How much mass is in each unit of volume.\nratio\uff1a mass: x\ndisplace: ' },
    'the list is named "<title> words", one "term: definition" line a word, a colon in a term softened, a word with no definition as "term: ", blank terms dropped');
  eq(e.transform({ words: [{ term: 'a', definition: 'b' }] }).name, 'Simulation words', 'no title: a plain name');
  eq(e.transform({}), { name: 'Simulation words', words: '' }, 'an empty state sends no words');
  eq(e.transform({ words: Array.from({ length: 90 }, (_, i) => ({ term: 'w' + i, definition: 'd' })) }).words.split('\n').length, 60, 'at most sixty words');
  const built = H.url(e, { title: 'Wave Explorer', words: [{ term: 'medium', definition: 'what a wave travels through' }] }, { base: 'https://aspermylessonplan.com/Tools/114-wave-explorer.html' });
  const u = new URL(built.url);
  eq([u.pathname, [...u.searchParams.keys()].join()], ['/Tools/040-vocab-flashcard-generator.html', 'deck'], 'to 040\'s ?deck=');
  eq(win.StateLink.decodeState(u.searchParams.get('deck')), { name: 'Wave Explorer words', words: 'medium: what a wave travels through' }, 'and the list arrives exactly as sent: only a name and the words');
  /* All nine pages (126, 140, 114 in part 1; the other six in part 2) load what Handoffs.open() needs, then the vocab, and mount the button under their own slug. */
  const PAGES = { 'density-buoyancy': '126-density-buoyancy', 'forces-and-motion': '140-forces-and-motion', 'wave-explorer': '114-wave-explorer',
    'cycle-stepper': '095-cycle-stepper', 'moon-phases': '102-moon-phases', 'punnett-square': '103-punnett-square-lab', 'cell-explorer': '104-cell-explorer',
    'plate-boundaries': '127-plate-boundaries', 'seasons-and-tilt': '142-seasons-and-tilt' };
  eq(Object.keys(PAGES).filter(slug => !win.Handoffs.all.some(h => h.from === slug && h.to === 'vocab-flashcard-generator')), [], 'every one of the nine pages has its entry to 040');
  for (const slug of Object.keys(PAGES)) {
    const src = read('Tools/' + PAGES[slug] + '.html');
    const at = n => src.indexOf('<script src="../_shared/' + n + '"></script>');
    ok(at('tool-registry.js') !== -1 && at('handoffs.js') > at('tool-registry.js') && at('sim-kit.js') > at('handoffs.js') && at('sim-vocab.js') > at('sim-kit.js'),
      PAGES[slug].slice(0, 3) + ' loads tool-registry.js, handoffs.js, the kit, then sim-vocab.js');
    ok(new RegExp("SimKit\\.mountWords\\(\\$\\('words'\\), \\{\\s*tool: '" + slug + "'").test(src), PAGES[slug].slice(0, 3) + ' mounts the flashcards button under its own slug');
    ok(/<button type="button" class="sim-btn" id="words">Flashcards<\/button>/.test(src), PAGES[slug].slice(0, 3) + ' has the Flashcards button (id=words), in the toolbar or the side panel');
  }
}

/* ── 096 -> 064: civilizations as a trading-card deck (WH22) ───────────── */
console.log('\nhandoffs — civilizations to the Trading Card Maker');
{
  const win = make();
  const H = win.Handoffs;
  const e = H.all.filter(h => h.from === 'civilization-comparison-chart' && h.to === 'historical-trading-card-maker');
  eq(e.length, 1, '096 -> 064 is declared once');
  eq([e[0].sheet, e[0].label], [false, 'Make trading cards'], 'with no sheet row (096 has no share sheet; its own button sends)');
  eq(win.ToolRegistry.bySlug('historical-trading-card-maker').share.param, 'deck', '064\'s registry parameter is ?deck=');
  ok(/SHARE_PARAM\s*=\s*'deck'/.test(read('Tools/064-historical-trading-card-maker.html')), 'and 064\'s own source reads ?deck=');
  /* The real cells, off 096's data file. */
  const dctx = vm.createContext({}); dctx.window = dctx;
  vm.runInContext(read('Tools/civilization-comparison-chart/ccc-data.js'), dctx, { filename: 'ccc-data.js' });
  const civs = dctx.CccData.CIVILIZATIONS.filter(c => ['han', 'mali', 'aztec', 'inca'].includes(c.key))
    .map(c => ({ name: c.name, dates: c.dates, geography: c.cells.geography, achievements: c.cells.achievements }));
  const base = 'https://aspermylessonplan.com/Tools/096-civilization-comparison-chart.html';
  const built = H.url(e[0], { civs }, { base });
  const u = new URL(built.url);
  eq([u.pathname, [...u.searchParams.keys()].join()], ['/Tools/064-historical-trading-card-maker.html', 'deck'], '064\'s page and parameter come off the registry');
  const got = win.StateLink.decodeState(u.searchParams.get('deck'));
  eq([got.v, got.name, got.cards.length], [1, 'Civilizations from 096', 4], 'a v1 deck named "Civilizations from 096", one card per civilization');
  eq(got.cards[0], { name: 'Han China', image: null, stats: [{ label: 'Dates', value: civs[0].dates }],
    facts: [civs[0].geography, civs[0].achievements], meta: { rarity: 'epic', setName: '', cardNo: 0, setSize: 0, stars: 0 }, theme: null },
    'a card: the dates as its one stat, geography and achievements as its facts (no politics: three overflow a standard card), epic, no stars, no photo');
  eq(got.settings, { size: 'reference', theme: 'classic' }, 'the deck opens at 064\'s reference size (the size every card\'s back fits), classic theme');
  eq(Object.keys(got).sort(), ['cards', 'name', 'settings', 'v'], 'nothing else travels: no other cell');
  ok(u.href.length < 7000, 'four civilizations make a link well under 7,000 characters (' + u.href.length + ')');
  const all = dctx.CccData.CIVILIZATIONS.map(c => ({ name: c.name, dates: c.dates, geography: c.cells.geography, achievements: c.cells.achievements }));
  eq(e[0].transform({ civs: all }).cards.length, 7, 'at most seven cards, the chart\'s own limit');
  ok(H.url(e[0], { civs: all.slice(0, 7) }, { base }).url.length < 7500, 'seven civilizations still make a link under 7,500 characters');
  eq(e[0].transform({ civs: [{ name: '  ' }, null, { name: 'X', dates: '', geography: '', achievements: 'a' }] }).cards.map(c => [c.name, c.stats.length, c.facts]),
    [['X', 0, ['a']]], 'a blank name or a missing record is dropped, and an empty stat or fact is not sent');
  eq(e[0].transform({}).cards, [], 'an empty state sends no cards');
  /* 064's own reader keeps every field: run its HtcmStore.repairDoc() over the arrival. */
  const sctx = vm.createContext({ localStorage: { getItem: () => null, setItem() {}, removeItem() {} }, Date, Math });
  sctx.window = sctx;
  vm.runInContext(read('Tools/historical-trading-card-maker/htcm-store.js'), sctx, { filename: 'htcm-store.js' });
  const doc = sctx.HtcmStore.repairDoc({ cards: got.cards, settings: got.settings });
  eq(doc.settings, { size: 'reference', theme: 'classic' }, '064\'s repairDoc() keeps the reference size');
  eq(doc.cards.map(c => [c.name, c.stats, c.facts.length, c.meta.rarity, c.meta.stars, c.theme]),
    got.cards.map(c => [c.name, [{ label: 'Dates', value: c.stats[0].value }], 2, 'epic', 0, null]),
    '064\'s repairDoc() keeps each card\'s name, Dates stat, two facts, rarity and stars');
  const src = read('Tools/096-civilization-comparison-chart.html');
  const at = n => src.indexOf('<script src="../_shared/' + n + '"></script>');
  ok(at('state-link.js') !== -1 && at('tool-registry.js') !== -1 && at('handoffs.js') > at('tool-registry.js') && at('handoffs.js') > at('state-link.js'),
    '096 loads state-link.js and tool-registry.js, then handoffs.js');
  ok(/Handoffs\.from\('civilization-comparison-chart'\)/.test(src), '096 sends under its own slug');
}

/* ── 099 -> 110: a straight rule's line (WM15) ─────────────────────────── */
console.log('\nhandoffs — Function Machine to Slope & Line Explorer');
{
  const win = make();
  const H = win.Handoffs;
  const e = H.all.filter(h => h.from === 'function-machine' && h.to === 'slope-line-explorer');
  eq(e.length, 1, '099 -> 110 is declared once');
  eq([e[0].sheet, e[0].label], [false, 'Graph it in Slope & Line Explorer'], 'with no sheet row (099 has no share sheet; its own button sends)');
  eq(win.ToolRegistry.bySlug('slope-line-explorer').share.param, 'line', '110\'s registry parameter is ?line=');
  ok(/param:\s*'line'/.test(read('Tools/110-slope-line-explorer.html')), 'and 110\'s own source reads ?line=');
  const base = 'https://aspermylessonplan.com/Tools/099-function-machine.html';
  const built = H.url(e[0], { points: [[1, 5], [2, 7], [3, 9]] }, { base });
  const u = new URL(built.url);
  eq([u.pathname, [...u.searchParams.keys()].join()], ['/Tools/110-slope-line-explorer.html', 'line'], '110\'s page and parameter come off the registry');
  eq(win.StateLink.decodeState(u.searchParams.get('line')), { a: [1, 5], b: [2, 7] }, 'the first two points become A and B, and nothing else travels');
  eq(e[0].transform({ points: [[4, 1], [4, 3], [5, 2]] }), { a: [4, 1], b: [5, 2] }, 'a second point with the same input is skipped (a vertical line is never sent)');
  eq(e[0].transform({ points: [[1, 5], [30, 7], [2, 9]] }), { a: [1, 5], b: [2, 9] }, 'a point off the plane is skipped');
  eq(e[0].transform({ points: [[1, 5]] }), { a: [1, 5], b: null }, 'one point is not a line (110 refuses it)');
  eq(e[0].transform({}), { a: null, b: null }, 'no points sends nothing usable');
  const src = read('Tools/099-function-machine.html');
  const at = n => src.indexOf('<script src="../_shared/' + n + '"></script>');
  ok(at('state-link.js') !== -1 && at('tool-registry.js') !== -1 && at('handoffs.js') > at('tool-registry.js') && at('handoffs.js') > at('state-link.js'),
    '099 loads state-link.js and tool-registry.js, then handoffs.js');
  ok(/Handoffs\.from\('function-machine'\)/.test(src), '099 sends under its own slug');
  const r = read('Tools/110-slope-line-explorer.html');
  ok(r.indexOf('state-link.js') !== -1 && r.indexOf('share.js') > r.indexOf('state-link.js'), '110 loads state-link.js, then share.js');
}

console.log(`\n${passed} passed, ${failed} failed`);
if (failed) { fails.forEach(f => console.log('  - ' + f)); process.exit(1); }
