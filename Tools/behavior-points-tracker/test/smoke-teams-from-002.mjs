// smoke-teams-from-002.mjs — 002 Group / Team Generator -> 008 Behavior &
// Points (WG12, part b).
//
//   node Tools/behavior-points-tracker/test/smoke-teams-from-002.mjs
//   npm run test:behavior-teams-from-002
//
// 002's share sheet has a "Send to Behavior & Points" row; the link it opens is
// 008's page at ?teams=, off the registry. 008 turns the groups into the
// CURRENT section's teams: labels become team names (a blank one "Team N"),
// each name is matched, ignoring case and extra spaces, to a student the
// section already has, and a name it does not have is listed and never added.
// Totals start at 0. A section that already has teams asks before they are
// replaced; two to eight groups only, and a link outside that (or unreadable)
// changes nothing and asks nothing. The students' own points, the roster and
// 002's keys are never written. At 360 px wide the page does not scroll
// sideways, with the teams card, the board and the message on it. Names invented.
//
// Run it under both fonts: FONTCONFIG_FILE=<dejavu conf> is what CI renders with.
// Exits 1 on any failure.

import { serve, launch, prepPage, settle, a11yScan } from '../../board-check/harness.mjs';
import { answers, asked as questions } from '../../missing-work-tracker/test/_asks.mjs';

const PORT = 9791;
const BASE = `http://127.0.0.1:${PORT}`;
const URL_PAGE = BASE + '/Tools/008-behavior-points-tracker.html';
const KEY = 'behavior-points-tracker-sections';
const NAMES = ['Ada Quill', 'Bram Sorrel', 'Cleo Varga', 'Dov Ansel', 'Esme Pruitt', 'Fitz Morrow', 'Gus Halden', 'Hana Obi'];

let passed = 0, failed = 0;
const fails = [];
const ok = (cond, label) => {
  if (cond) { passed++; return true; }
  failed++; fails.push(label); console.log('  FAIL ' + label); return false;
};
const eq = (a, b, label) => ok(JSON.stringify(a) === JSON.stringify(b), `${label} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);

const server = await serve(PORT);
const browser = await launch();
const errors = [];

function seed(extra) {
  const sec = {
    name: 'Period 3', namesText: NAMES.join('\n'), armedTagId: 'm+1',
    points: { 'Ada Quill': 4, 'Bram Sorrel': -1 }, posCount: { 'Ada Quill': 4 }, negCount: { 'Bram Sorrel': 1 },
    log: [], history: [], sortMode: 'name', displayMode: 'full', goals: {}, idNames: {}, boardLayout: 'sorted', seatingSectionId: '',
  };
  Object.assign(sec, extra || {});
  return { current: sec.name, sets: { [sec.name]: sec } };
}
const WITH_TEAMS = {
  teams: [{ id: 'tm1', name: 'Old Reds', color: 'red' }, { id: 'tm2', name: 'Old Blues', color: 'blue' }],
  teamOf: { 'Ada Quill': 'tm1', 'Bram Sorrel': 'tm2' }, teamBank: { tm1: 9, tm2: 4 }, teamDay: { tm1: 1, tm2: 0 }, teamLog: [], teamSeed: 1,
};

let answer = true;
const asked = [];
async function open(store, search = '', size = { width: 1400, height: 1000 }) {
  const page = await prepPage(browser, BASE, size);
  page.on('pageerror', e => errors.push(e.message));
  await answers(page, { yes: answer });
  if (store) await page.addInitScript(([k, v]) => { if (!localStorage.getItem(k)) localStorage.setItem(k, JSON.stringify(v)); }, [KEY, store]);
  await page.goto(URL_PAGE + search);
  await settle(page, 500); asked.push(...await questions(page));
  return page;
}
const link = (page, payload) => page.evaluate(v => '?teams=' + window.StateLink.encodeState(v), payload);
const sec = page => page.evaluate(k => { const s = JSON.parse(localStorage.getItem(k)); return s.sets[s.current]; }, KEY);
const msg = page => page.$eval('#msg', e => e.textContent);
const g = (label, members) => ({ label, members });
const FOUR = { v: 1, name: 'Period 3', groups: [g('Falcons', ['Ada Quill', 'Bram Sorrel']), g('', ['cleo  varga', 'DOV ANSEL', 'Zed Nobody']), g('Otters', ['Esme Pruitt', 'Fitz Morrow']), g('Wrens', ['Gus Halden', 'Hana Obi', 'Ghost Student'])] };

try {
  /* ── 1. 002's sheet has the row and builds 008's link ──────────────────── */
  console.log('Send to Behavior & Points — 002 → 008');
  const gen = await prepPage(browser, BASE, { width: 1400, height: 1000 });
  gen.on('pageerror', e => errors.push('002: ' + e.message));
  await gen.goto(BASE + '/Tools/002-group-team-generator.html', { waitUntil: 'load' });
  await settle(gen, 700);
  await gen.fill('#names-input', NAMES.join('\n'));
  await gen.dispatchEvent('#names-input', 'input');
  await settle(gen, 200);
  await gen.click('#generate-btn');
  await settle(gen, 400);
  const keysBefore = await gen.evaluate(() => Object.keys(localStorage).sort());
  await gen.click('#share-btn');
  await settle(gen, 250);
  const rows = await gen.$$eval('.share-sheet-rows button', bs => bs.map(b => b.getAttribute('data-share')));
  ok(rows.includes('send:behavior-points-tracker'), '002\'s sheet has a Send to Behavior & Points row: ' + JSON.stringify(rows));
  eq(await gen.textContent('.share-sheet button[data-share="send:behavior-points-tracker"] span'), 'Send to Behavior & Points', 'with the entry\'s label');
  const sent = await gen.evaluate(() => {
    const opened = [];
    window.open = u => { opened.push(u); return {}; };
    document.querySelector('.share-sheet button[data-share="send:behavior-points-tracker"]').click();
    return opened;
  });
  eq(sent.length, 1, 'clicking it opens one tab');
  ok(sent[0] && sent[0].indexOf(URL_PAGE + '?teams=') === 0, 'at 008 with ?teams=, off the registry: ' + JSON.stringify(sent[0] && sent[0].slice(0, 80)));
  const payload = await gen.evaluate(u => window.StateLink.decodeState(new URL(u).searchParams.get('teams')), sent[0]);
  eq(Object.keys(payload).sort(), ['groups', 'name', 'v'], 'the payload is a name, the groups and a version');
  eq(await gen.evaluate(() => Object.keys(localStorage).sort()), keysBefore, 'sending wrote nothing of 002\'s');
  await gen.close();

  /* ── 2. a real 002 link makes the teams ───────────────────────────────── */
  {
    const p0 = await open(seed());
    const real = await link(p0, payload);
    await p0.close();
    const page = await open(seed(), real);
    const s = await sec(page);
    eq(s.teams.length, payload.groups.length, 'the sent groups make as many teams as there are groups');
    eq(page.url().includes('teams='), false, 'the link is taken out of the address');
    eq(s.namesText, NAMES.join('\n'), 'the section\'s students are as they were');
    await page.context().close();
  }

  /* ── 3. four groups: names, matching, unmatched, totals ───────────────── */
  {
    const page = await open(seed());
    const l = await link(page, FOUR);
    await page.context().close();
    const p = await open(seed(), l);
    const s = await sec(p);
    eq(s.teams.map(t => t.name), ['Falcons', 'Team 2', 'Otters', 'Wrens'], 'four groups make four teams; a blank label is "Team 2"');
    eq(s.teamOf, { 'Ada Quill': 'tm1', 'Bram Sorrel': 'tm1', 'Cleo Varga': 'tm2', 'Dov Ansel': 'tm2', 'Esme Pruitt': 'tm3', 'Fitz Morrow': 'tm3', 'Gus Halden': 'tm4', 'Hana Obi': 'tm4' },
      'names match the section\'s students ignoring case and spaces, and use the section\'s own spelling');
    eq(Object.values(s.teamBank).concat(Object.values(s.teamDay)), [0, 0, 0, 0, 0, 0, 0, 0], 'every total starts at 0');
    eq(s.namesText, NAMES.join('\n'), 'no student was added from the link');
    eq({ points: s.points, posCount: s.posCount, negCount: s.negCount }, { points: { 'Ada Quill': 4, 'Bram Sorrel': -1 }, posCount: { 'Ada Quill': 4 }, negCount: { 'Bram Sorrel': 1 } }, 'the students\' own points are untouched');
    const m = await msg(p);
    ok(/Made 4 teams/.test(m) && /put 8 students/.test(m), 'the message says what was made: ' + JSON.stringify(m));
    ok(/Zed Nobody/.test(m) && /Ghost Student/.test(m) && /not added/.test(m), 'and lists the two names the section does not have: ' + JSON.stringify(m));
    eq(await p.$$eval('#teamTiles .team-tile', t => t.length), 4, 'the board shows four tiles');
    eq(asked, [], 'a section with no teams was not asked anything');
    eq(await p.$$eval('#teamAssign select.team-pick', sel => sel.filter(x => x.value).length), 8, 'the assignment table shows everyone on a team');
    await p.reload(); await settle(p, 400);
    eq((await sec(p)).teams.length, 4, 'a reload keeps the teams (and does not run the link again)');
    ok(!/Made 4 teams/.test(await msg(p)), 'and says nothing the second time');
    await p.context().close();
  }

  /* ── 4. replacing teams asks first ────────────────────────────────────── */
  {
    const page = await open(seed());
    const l = await link(page, FOUR);
    await page.context().close();
    asked.length = 0; answer = false;
    const keep = await open(seed(WITH_TEAMS), l);
    eq(asked.length, 1, 'a section with teams is asked before they are replaced');
    ok(/Replace this section.s 2 teams with the 4 from the link/.test(asked[0] || ''), 'the question says how many: ' + JSON.stringify(asked[0]));
    const s = await sec(keep);
    eq(s.teams.map(t => t.name), ['Old Reds', 'Old Blues'], 'Cancel keeps the old teams');
    eq([s.teamBank.tm1, s.teamDay.tm1], [9, 1], 'and their totals');
    ok(/Kept this section.s teams/.test(await msg(keep)), 'and says so: ' + JSON.stringify(await msg(keep)));
    await keep.context().close();
    asked.length = 0; answer = true;
    const repl = await open(seed(WITH_TEAMS), l);
    eq(asked.length, 1, 'asked once');
    const r = await sec(repl);
    eq(r.teams.map(t => t.name), ['Falcons', 'Team 2', 'Otters', 'Wrens'], 'OK replaces them');
    eq(Object.values(r.teamBank).concat(Object.values(r.teamDay)).every(v => v === 0), true, 'with totals at 0');
    eq(r.points, { 'Ada Quill': 4, 'Bram Sorrel': -1 }, 'students\' points still untouched');
    await repl.context().close();
    /* a point given in another tab while the question stands is not written over */
    const one = await open(seed(WITH_TEAMS)), two = await one.context().newPage();
    await two.goto(URL_PAGE + l); await two.waitForSelector('#leaveAsk[data-ask]'); const seen = await two.locator('#leaveAsk').count();
    await one.evaluate(k => { const s = JSON.parse(localStorage.getItem(k)); s.sets[s.current].points['Ada Quill'] = 9; localStorage.setItem(k, JSON.stringify(s)); }, KEY); await settle(one, 80);
    await two.click('#leaveAsk [data-answer="remove"]'); await settle(two, 600); const b = await sec(two);
    eq([seen, b.points['Ada Quill'], b.teams.map(t => t.name)], [1, 9, ['Falcons', 'Team 2', 'Otters', 'Wrens']], 'the teams are replaced, and what the other tab stored meanwhile stays');
    await one.context().close();
  }

  /* ── 5. a link outside two to eight groups, or unreadable, changes nothing ─ */
  {
    const base = await open(seed());
    const nine = await link(base, { v: 1, name: 'Nine', groups: Array.from({ length: 9 }, (_, i) => g('G' + (i + 1), [NAMES[i % NAMES.length]])) });
    const one = await link(base, { v: 1, name: 'One', groups: [g('Solo', NAMES)] });
    const wrongV = await link(base, { v: 2, name: 'x', groups: [g('A', ['Ada Quill']), g('B', ['Bram Sorrel'])] });
    const notReadable = await link(base, { v: 1, name: 'x', groups: [g('A', ['Ada Quill']), 'nope'] });
    await base.context().close();
    for (const [what, l, want] of [['nine groups', nine, /9 groups.*2 to 8 teams.*nothing was changed/], ['one group', one, /1 group\. .*nothing was changed/], ['a link of another version', wrongV, /not a set of groups/], ['a group that is not readable', notReadable, /not readable/]]) {
      asked.length = 0;
      const page = await open(seed(WITH_TEAMS), l);
      const s = await sec(page);
      ok(want.test(await msg(page)), `${what}: refused with a reason: ${JSON.stringify(await msg(page))}`);
      eq(s.teams.map(t => t.name), ['Old Reds', 'Old Blues'], `${what}: the section\'s teams are as they were`);
      eq(asked, [], `${what}: nothing was asked`);
      await page.context().close();
    }
    const bad = await open(seed(), '?teams=not-a-link');
    ok(/could not be read/.test(await msg(bad)), 'junk in ?teams= says it could not be read: ' + JSON.stringify(await msg(bad)));
    eq((await sec(bad)).teams, undefined, 'and the section has no teams');
    await bad.context().close();
  }

  /* ── 6. hostile text is text; duplicates stay with the first group ────── */
  {
    const page = await open(seed());
    const l = await link(page, { v: 1, name: 'x', groups: [g('<img src=x onerror=window.__x=1>', ['Ada Quill', 'Bram Sorrel']), g('B', ['ada quill', 'Cleo Varga'])] });
    await page.context().close();
    const p = await open(seed(), l);
    const s = await sec(p);
    eq(await p.evaluate(() => window.__x), undefined, 'a label with markup does not run');
    ok(/<img/.test(await p.$eval('#teamTiles .tile-name', e => e.textContent)), 'it shows as text on the board');
    eq(s.teamOf['Ada Quill'], 'tm1', 'a name in two groups stays with the first');
    eq(s.teams[0].name.length <= 24, true, 'a long label is cut to the team-name limit');
    await p.context().close();
  }

  /* ── 7. 360 px wide: no sideways scroll, page or stage ────────────────── */
  {
    const page = await open(seed(), '', { width: 360, height: 740 });
    const l = await link(page, FOUR);
    await page.context().close();
    const p = await open(seed(), l, { width: 360, height: 740 });
    const wide = () => p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    eq(await wide(), 0, '360 px: no sideways scroll with the teams, the board and the message on the page');
    await p.click('#projectTeamsBtn');
    await p.waitForSelector('#teamBoard.is-fullscreen');
    eq(await wide(), 0, '360 px: and none on the projected board');
    await p.click('#projectTeamsBtn');
    await p.context().close();
  }

  /* ── 8. a11y with the message on screen ───────────────────────────────── */
  {
    const page = await open(seed(), '', { width: 1400, height: 1000 });
    const l = await link(page, FOUR);
    await page.context().close();
    const p = await open(seed(), l);
    const scan = await a11yScan(p, { impact: 'minor' });
    eq(scan.filter(v => v.impact === 'serious' || v.impact === 'critical').map(v => v.id), [], 'a11y: no serious or critical violation');
    await p.context().close();
  }

  eq(errors, [], 'no page errors anywhere');
} finally {
  await browser.close();
  server.close();
}
console.log(`${passed} passed, ${failed} failed`);
if (failed) { console.log('\nFailed:\n  ' + fails.join('\n  ')); process.exit(1); }
