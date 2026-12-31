// smoke-role-packs.mjs — 027's skill roles and discussion stems on the running page (improvement E07).
//
//   node Tools/novel-study-circles-manager/test/smoke-role-packs.mjs   (npm run test:nsc-role-packs, port 8824)
//
// The Discussion Roles card has an "Add skill roles" list (six roles from nsc-role-packs.js) and every role an
// optional "Discussion stems" box; a role card prints its stems under "Say it like this". Held here:
//   - a project saved before stems existed opens with its stored roles untouched (no `stems` field appears, even after
//     a save), logs a meeting, and prints role cards whose markup is exactly the old template's (a frozen copy below);
//   - ticking two skill roles adds them with the pack's prompts and stems, shown in their boxes, and saved;
//   - a ticked role the project already has (any case, extra spaces) is skipped and named, never doubled or overwritten;
//   - with a meeting already logged, logging another hands out the new roles, and their printed cards show the
//     prompts and the stems; a role with no stems prints no "Say it like this";
//   - a stem typed by the teacher is saved, survives a reload, and a stem written like markup prints as text;
//     emptying the box takes the field off the role again;
//   - export carries the stems and import brings them back;
//   - no console error; axe finds nothing serious with the list open; no sideways scroll at 360 px.
// print() is stubbed; nothing was printed on paper. Every name is invented. Exits 1 on any failure.

/* global NscRolePacks -- the page's pack, read inside page.evaluate() */
import { serve, launch, prepPage, settle, a11yScan, downloadText } from '../../board-check/harness.mjs';
import { answers } from '../../missing-work-tracker/test/_asks.mjs';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const PORT = 8824;
const BASE = `http://127.0.0.1:${PORT}`;
const URL_PAGE = BASE + '/Tools/027-novel-study-circles-manager.html';
const STORE = 'novel-study-circles', CUR = 'novel-study-circles-current';

let passed = 0, failed = 0;
const fails = [];
const ok = (cond, label) => {
  if (cond) { passed++; return true; }
  failed++; fails.push(label); console.log('  FAIL ' + label); return false;
};
const eq = (a, b, label) => ok(JSON.stringify(a) === JSON.stringify(b), `${label} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);

const server = await serve(PORT);
const browser = await launch();

const NAMES = ['Mira Pell', 'Oto Vance', 'Juno Hart'];
const OLD_ROLES = [
  { name: 'Discussion Director', prompts: 'What should the group talk about first?\nWhat surprised you?' },
  { name: 'questioner ', prompts: 'My own question prompt?' }
];
const oldProject = () => ({
  name: 'Circle A', students: NAMES.join('\n'), bookTitle: 'The Lantern Field', mode: 'count', splitValue: 1,
  groups: [{ id: 'g1', label: 'Group 1', members: NAMES.slice() }],
  roles: JSON.parse(JSON.stringify(OLD_ROLES)), together: true, history: {},
  meetings: [{ id: 'm1', date: '2026-11-02', together: true, wholeClassCheckpoint: 'Ch. 1-3', vocab: [],
    groups: [{ id: 'g1', label: 'Group 1', checkpoint: 'Ch. 1-3', assignment: [
      { name: 'Mira Pell', role: 'Discussion Director' }, { name: 'Oto Vance', role: 'questioner ' }, { name: 'Juno Hart', role: null }] }] }],
  schedule: null
});

// The role card exactly as the page drew it before stems existed (027 at v659), for "prints identically".
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const oldCard = (role, name, group, checkpoint, prompts) => '<div class="role-card"><h3>' + esc(role) + '</h3>' +
  '<p class="rc-student">' + esc(name) + ' &middot; ' + esc(group) + '</p>' +
  (checkpoint ? '<p class="rc-checkpoint">' + esc(checkpoint) + '</p>' : '') +
  (prompts.length ? '<ol>' + prompts.map(p => '<li>' + esc(p) + '</li>').join('') + '</ol>'
    : '<p class="rc-no-prompts">Come ready to lead this job in the discussion.</p>') + '</div>';
// innerHTML serializes &middot; back as the character, so compare through the browser's own parse.
const normal = (page, html) => page.evaluate(h => { const d = document.createElement('div'); d.innerHTML = h; return d.innerHTML; }, html);

async function open(proj, size = { width: 1280, height: 1000 }) {
  const page = await prepPage(browser, BASE, size);
  const errors = [];
  page.on('pageerror', e => errors.push(String(e)));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  page.errors = errors;
  await page.addInitScript(() => { window.__printCalls = 0; window.print = () => { window.__printCalls++; }; });
  await answers(page);
  await page.addInitScript(([store, cur, p]) => {
    if (p && !localStorage.getItem(store)) { localStorage.setItem(store, JSON.stringify({ [p.name]: p })); localStorage.setItem(cur, p.name); }
  }, [STORE, CUR, proj]);
  await page.goto(URL_PAGE, { waitUntil: 'load' });
  await settle(page, 400);
  return page;
}
const saved = page => page.evaluate(([s, c]) => JSON.parse(localStorage.getItem(s))[localStorage.getItem(c)], [STORE, CUR]);
const grid = page => page.evaluate(() => document.getElementById('printRoleCardsGrid').innerHTML);
const roleNames = page => page.$$eval('#roleList input[data-role-idx]', els => els.map(e => e.value));

console.log('027 — skill roles and discussion stems');

// ── an old project: untouched, rotates, prints as before ────────────────────
let page = await open(oldProject());
eq((await saved(page)).roles, OLD_ROLES, 'an old project\'s stored roles are untouched on open');
eq(await page.$$eval('#roleList .role-stems', els => els.map(e => e.value)), ['', ''], 'each role has an empty stems box');
await page.click('#printRoleCardsBtn');
const oldExpected = oldCard('Discussion Director', 'Mira Pell', 'Group 1', 'Ch. 1-3', ['What should the group talk about first?', 'What surprised you?']) +
  oldCard('questioner ', 'Oto Vance', 'Group 1', 'Ch. 1-3', ['My own question prompt?']);
eq(await grid(page), await normal(page, oldExpected), 'its role cards print exactly as the old template drew them');
eq(await page.evaluate(() => window.__printCalls), 1, 'print was called');
await page.fill('#meetingDate', '2026-11-09');
await page.click('#logMeetingBtn');
await settle(page, 200);
let s = await saved(page);
eq(s.meetings.length, 2, 'a meeting logs (rotation runs) on the old project');
eq(s.roles, OLD_ROLES, 'and the saved roles still carry no stems field');
eq(s.meetings[0].groups[0].assignment.map(a => a.role).filter(Boolean).sort(), ['Discussion Director', 'questioner'], 'the two old roles are handed out (rotation trims the name, as it always has)');

// ── add skill roles ─────────────────────────────────────────────────────────
await page.click('#skillRoles summary');
eq(await page.$$eval('#skillRoleList input[type=checkbox]', els => els.map(e => e.value)),
  ['Theme Tracker', 'Character Change Tracker', "Author's Craft Spotter", 'Figurative Language Finder', 'Questioner', 'Predictor'], 'the list offers the six skill roles');
const packs = await page.evaluate(() => JSON.parse(JSON.stringify(NscRolePacks.skill)));
const PRED = packs.find(r => r.name === 'Predictor'), QUES = packs.find(r => r.name === 'Questioner');
await page.click('#addSkillRolesBtn');
eq(await page.textContent('#skillRolesStatus'), 'Tick at least one role to add.', 'nothing ticked says so');
await page.check('input[data-skill-role="Questioner"]');
await page.check('input[data-skill-role="Predictor"]');
await page.click('#addSkillRolesBtn');
eq(await page.textContent('#skillRolesStatus'), 'Added Predictor. Skipped Questioner: this project already has that role.', 'a role the project has is skipped and named');
eq(await roleNames(page), ['Discussion Director', 'questioner ', 'Predictor'], 'Predictor is added once, at the end');
s = await saved(page);
eq(s.roles[1], OLD_ROLES[1], 'the existing "questioner " is not overwritten');
eq(s.roles[2], { name: 'Predictor', prompts: PRED.prompts.join('\n'), stems: PRED.stems.join('\n') }, 'Predictor is saved with the pack\'s prompts and stems');
eq(await page.$eval('[data-role-stems-idx="2"]', e => e.value), PRED.stems.join('\n'), 'its stems are in its stems box');
eq(await page.$eval('[data-role-prompts-idx="2"]', e => e.value), PRED.prompts.join('\n'), 'and its prompts in its prompts box');
eq(await page.$$eval('#skillRoleList input:checked', els => els.length), 0, 'the ticks are cleared after adding');
await page.check('input[data-skill-role="Predictor"]');
await page.click('#addSkillRolesBtn');
eq((await saved(page)).roles.length, 3, 'adding Predictor again adds nothing');

// rename the old questioner, then Questioner can be added
await page.fill('[data-role-idx="1"]', 'Connector');
await page.check('input[data-skill-role="Questioner"]');
await page.click('#addSkillRolesBtn');
eq(await roleNames(page), ['Discussion Director', 'Connector', 'Predictor', 'Questioner'], 'Questioner adds once the name is free');

// four roles, three students: drop Discussion Director so every role is handed out
await page.click('[data-remove-role="0"]');
eq(await roleNames(page), ['Connector', 'Predictor', 'Questioner'], 'three roles for three students');

// ── a meeting already logged; log another, print ─────────────────────────────
await page.fill('#meetingDate', '2026-11-16');
await page.click('#logMeetingBtn');
await settle(page, 200);
s = await saved(page);
eq(s.meetings[0].groups[0].assignment.map(a => a.role).sort(), ['Connector', 'Predictor', 'Questioner'], 'the new meeting hands out the skill roles');
await page.click('#printRoleCardsBtn');
const cards = await page.$$eval('#printRoleCardsGrid .role-card', els => els.map(c => ({
  role: c.querySelector('h3').textContent,
  prompts: [...c.querySelectorAll('ol li')].map(li => li.textContent),
  head: (c.querySelector('.rc-stems-head') || {}).textContent || null,
  stems: [...c.querySelectorAll('ul.rc-stems li')].map(li => li.textContent)
})));
const byRole = Object.fromEntries(cards.map(c => [c.role, c]));
eq(byRole.Predictor && [byRole.Predictor.prompts, byRole.Predictor.head, byRole.Predictor.stems], [PRED.prompts, 'Say it like this', PRED.stems], 'Predictor\'s card prints its prompts and its stems');
eq(byRole.Questioner && [byRole.Questioner.prompts, byRole.Questioner.stems], [QUES.prompts, QUES.stems], 'Questioner\'s card too');
eq(byRole.Connector && [byRole.Connector.head, byRole.Connector.stems], [null, []], 'a role without stems prints no "Say it like this"');
eq(await page.evaluate(() => document.getElementById('printRoleCardsArea').classList.contains('active')), true, 'the role cards are the sheet being printed');

// ── a typed stem: saved, reloaded, printed as text, cleared ──────────────────
await page.fill('[data-role-stems-idx="0"]', 'This reminds me of ...\n<b>bold</b> idea ...');
s = await saved(page);
eq(s.roles[0].stems, 'This reminds me of ...\n<b>bold</b> idea ...', 'a typed stem is saved on the role');
await page.reload({ waitUntil: 'load' });
await settle(page, 400);
eq(await page.$eval('[data-role-stems-idx="0"]', e => e.value), 'This reminds me of ...\n<b>bold</b> idea ...', 'it survives a reload');
eq(await page.$eval('[data-role-stems-idx="1"]', e => e.value), PRED.stems.join('\n'), 'and so do the pack stems');
await page.click('#printRoleCardsBtn');
const conn = await page.$$eval('#printRoleCardsGrid .role-card', els => { const c = els.find(e => e.querySelector('h3').textContent === 'Connector'); return { stems: [...c.querySelectorAll('ul.rc-stems li')].map(li => li.textContent), bold: c.querySelectorAll('b').length }; });
eq(conn, { stems: ['This reminds me of ...', '<b>bold</b> idea ...'], bold: 0 }, 'a stem written like markup prints as text');

// export, then import as a copy
const exported = JSON.parse(await downloadText(page, '#exportProjectBtn', { what: 'the project export' }));
eq(exported.roles.map(r => r.stems || null), ['This reminds me of ...\n<b>bold</b> idea ...', PRED.stems.join('\n'), QUES.stems.join('\n')], 'export carries every role\'s stems');
const tmp = fs.mkdtempSync(path.join(os.homedir(), '.cache', 'nsc-role-packs-'));
const f = path.join(tmp, 'project.json');
fs.writeFileSync(f, JSON.stringify(exported));
await page.setInputFiles('#importProjectFile', f);
await settle(page, 400);
s = await saved(page);
eq([s.name, s.roles], ['Circle A (2)', exported.roles], 'import brings the stems back');
fs.rmSync(tmp, { recursive: true, force: true });

// clearing the box takes the field off
await page.fill('[data-role-stems-idx="0"]', '  ');
s = await saved(page);
eq(Object.keys(s.roles[0]).sort(), ['name', 'prompts'], 'an emptied stems box leaves no stems field');

// a11y with the list open, console
await page.evaluate(() => { document.getElementById('skillRoles').open = true; });
const v = await a11yScan(page, { impact: 'serious' });
eq(v.map(x => x.id), [], 'axe finds nothing serious with the skill-role list open');
eq(page.errors, [], 'no console errors');
await page.close();

// ── a phone ──────────────────────────────────────────────────────────────────
page = await open(oldProject(), { width: 360, height: 800 });
await page.click('#skillRoles summary');
eq(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), true, 'no sideways scroll at 360 px with the list open');
eq(page.errors, [], 'no console errors on a phone');
await page.close();

await browser.close();
server.close();
console.log(`\n${passed} passed, ${failed} failed`);
if (failed) { console.log(fails.map(f => '  - ' + f).join('\n')); process.exit(1); }
