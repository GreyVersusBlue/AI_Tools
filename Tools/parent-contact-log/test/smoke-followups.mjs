// smoke-followups.mjs — follow-up dates, guardian notes and the class filter in 068 (WG09).
//
//   node Tools/parent-contact-log/test/smoke-followups.mjs        (port 9760)
//
// Holds down: logging with "Follow up by" raises the "N follow-ups due" banner, Done clears it,
// "Show them" narrows the history; picking a student presets Method from the guardian note;
// the Class filter keeps one saved roster's students; a rename carries the guardian note with
// it; an entry appended by 124 or 085 (no new fields) still shows and is stored untouched;
// the CSV gains a Guardian column; and at 360 px nothing scrolls sideways, with each new
// control inside the box that holds it.
//
// Run it again with FONTCONFIG_FILE=~/.cache/selector-scratch/op/dejavu-fonts.conf (CI draws
// with DejaVu Sans only). Every name here is invented. Exits 1 on any failure.

import { serve, launch, prepPage, settle, downloadText } from '../../board-check/harness.mjs';

const PORT = 9760;
const BASE = `http://127.0.0.1:${PORT}`;
const URL_PAGE = BASE + '/Tools/068-parent-contact-log.html';
const TODAY = '2026-03-10';

let passed = 0, failed = 0;
const fails = [];
const ok = (cond, label) => {
  if (cond) { passed++; return true; }
  failed++; fails.push(label); console.log('  FAIL ' + label); return false;
};
const eq = (a, b, label) => ok(JSON.stringify(a) === JSON.stringify(b), `${label} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);

const server = await serve(PORT);
const browser = await launch();
console.log('Parent Contact Log: follow-ups, guardians, class filter');

const ROSTER = ['Ada Okonkwo', 'Ben Marsh', 'Cy Dunn'];
const LEGACY = { id: 'legacy1', student: 'Ada Okonkwo', date: '2026-01-12', method: 'Phone call', initials: 'DM', outcome: 'Called about missing homework.' };
const FROM124 = { id: 'mwt-2026-03-09-ben-marsh', student: 'Ben Marsh', date: '2026-03-09', method: 'Email', reason: 'Grades / missing work', outcome: 'Missing: Lab 4', initials: '' };

async function open(width, seed) {
  const page = await prepPage(browser, BASE, { width, height: 900 });
  await page.clock.setFixedTime(new Date(TODAY + 'T12:00:00'));
  await page.addInitScript((s) => {
    window.print = () => {};
    if (localStorage.getItem('__seeded')) return;
    localStorage.setItem('__seeded', '1');
    for (const k of Object.keys(s)) localStorage.setItem(k, JSON.stringify(s[k]));
  }, seed);
  await page.goto(URL_PAGE, { waitUntil: 'networkidle' });
  await settle(page, 300);
  return page;
}
const stored = (page, k) => page.evaluate((key) => JSON.parse(localStorage.getItem(key)), k);
const rows = (page) => page.$$eval('#entryRows tr', trs => trs.map(tr => Array.from(tr.children).map(td => td.textContent.trim())));
const banner = (page) => page.evaluate(() => {
  const b = document.getElementById('followBanner');
  return b.hidden ? '' : document.getElementById('followBannerText').textContent.trim();
});

/* ── follow-ups ────────────────────────────────────────────────────────── */
{
  const page = await open(1400, { pcl_roster_v1: ROSTER, pcl_entries_v1: [LEGACY, FROM124] });
  eq(await banner(page), '', 'no follow-up anywhere: no banner');
  eq((await rows(page)).length, 2, 'the legacy entry and the 124-appended one both show');
  eq((await rows(page)).find(r => r[1] === 'Ben Marsh')[5], '—', 'an entry with no follow-up shows a dash in the new column');
  const before = JSON.stringify(await stored(page, 'pcl_entries_v1'));

  await page.selectOption('#entryStudent', 'Ada Okonkwo');
  await page.fill('#entryDate', '2026-03-03');
  await page.fill('#entryFollowUp', '2026-03-08');
  await page.fill('#entryOutcome', 'Left a message; will call again.');
  await page.click('#logEntryBtn');
  await settle(page, 250);
  eq(await banner(page), '1 follow-up due', 'log with a follow-up date already past: the banner says 1 follow-up due');
  const ada = (await stored(page, 'pcl_entries_v1')).find(e => e.outcome.startsWith('Left a message'));
  eq(ada.followUp, '2026-03-08', 'the date is stored on the entry');
  eq('followDone' in ada, false, 'and it is not Done');
  const rest = JSON.stringify((await stored(page, 'pcl_entries_v1')).filter(e => e.id === 'legacy1' || e.id === FROM124.id));
  eq(rest, JSON.stringify(JSON.parse(before)), 'the two older entries are byte for byte what they were');

  await page.selectOption('#entryStudent', 'Cy Dunn');
  await page.fill('#entryDate', '2026-03-10');
  await page.fill('#entryFollowUp', TODAY);
  await page.fill('#entryOutcome', 'Sent a note.');
  await page.click('#logEntryBtn');
  await settle(page, 250);
  await page.selectOption('#entryStudent', 'Cy Dunn');
  await page.fill('#entryFollowUp', '2026-03-11');
  await page.fill('#entryOutcome', 'A follow-up for tomorrow.');
  await page.click('#logEntryBtn');
  await settle(page, 250);
  eq(await banner(page), '2 follow-ups due', 'a follow-up due today counts, one for tomorrow does not');

  await page.click('#followShowBtn');
  await settle(page, 200);
  eq((await rows(page)).map(r => r[1]).sort(), ['Ada Okonkwo', 'Cy Dunn'], 'Show them keeps only the two that are due');
  eq(await page.textContent('#followShowBtn'), 'Show all', 'and the button turns into Show all');
  const cells = await page.$$eval('#entryRows tr', trs => trs.map(tr => tr.children[5].textContent.replace(/\s+/g, ' ').trim()));
  ok(cells.some(c => /Overdue/.test(c)) && cells.some(c => /Due today/.test(c)), 'the column names Overdue and Due today: ' + JSON.stringify(cells));

  await page.click('#entryRows button[data-done]');
  await settle(page, 250);
  eq(await banner(page), '1 follow-up due', 'Done on one drops the banner to 1');
  await page.click('#entryRows button[data-done]');
  await settle(page, 250);
  eq(await banner(page), '', 'Done on the last hides the banner');
  eq((await rows(page)).length, 5, 'and the due-only filter lets go: all five entries are back');
  const done = (await stored(page, 'pcl_entries_v1')).filter(e => e.followDone === true);
  eq(done.length, 2, 'both are stored as Done');
  eq(await page.locator('#entryRows button[data-done]').count(), 1, 'only the tomorrow one still offers Done');

  // editing keeps or clears the date
  await page.click('#entryRows tr:has-text("A follow-up for tomorrow") button[data-edit]');
  await settle(page, 200);
  eq(await page.inputValue('#entryFollowUp'), '2026-03-11', 'editing shows the stored follow-up date');
  await page.fill('#entryFollowUp', '');
  await page.click('#logEntryBtn');
  await settle(page, 250);
  const cleared = (await stored(page, 'pcl_entries_v1')).find(e => e.outcome === 'A follow-up for tomorrow.');
  eq([cleared.followUp, cleared.followDone], [undefined, undefined], 'clearing the field clears the date');
  await page.click('#entryRows tr:has-text("Sent a note") button[data-edit]');
  await settle(page, 200);
  await page.fill('#entryFollowUp', '2026-03-12');
  await page.click('#logEntryBtn');
  await settle(page, 250);
  const moved = (await stored(page, 'pcl_entries_v1')).find(e => e.outcome === 'Sent a note.');
  eq([moved.followUp, moved.followDone], ['2026-03-12', undefined], 'a new date on a Done entry is a new follow-up, not Done');
  await page.close();
}

/* ── guardians and the method preset, and a rename ─────────────────────── */
{
  const page = await open(1400, {
    pcl_roster_v1: ROSTER, pcl_entries_v1: [LEGACY, FROM124],
    pcl_idnames_v1: { roster: 'Period 3', ids: { s1: 'Ada Okonkwo', s2: 'Ben Marsh', s3: 'Cy Dunn' } },
    np_rosters: { 'Period 3': ['Ada Okonkwo', 'Ben Marsh', 'Cy Dunn'] },
    crh_students_v1: { v: 1, data: {} },
  });
  const box = page.locator('[data-guardian-for="Ben Marsh"]');
  await box.locator('summary').click();
  await box.locator('[data-g-name]').fill('  Rosa   Marsh ');
  await box.locator('[data-g-prefer]').selectOption('Text message');
  await box.locator('[data-g-name]').press('Tab');
  await settle(page, 200);
  eq(await stored(page, 'pcl_guardians_v1'), { v: 1, byName: { 'Ben Marsh': { guardian: 'Rosa Marsh', prefer: 'Text message' } } }, 'the guardian note is stored, tidied, with a name and a method only');
  eq(await box.locator('summary').textContent(), 'Guardian: Rosa Marsh · prefers Text message', 'the summary line shows it');
  eq(await page.locator('[data-guardian-for="Ben Marsh"]').evaluate(d => d.open), true, 'the box stays open while the teacher works');

  await page.selectOption('#entryStudent', 'Ben Marsh');
  eq(await page.inputValue('#entryMethod'), 'Text message', 'picking the student presets Method from the note');
  await page.selectOption('#entryStudent', 'Ada Okonkwo');
  eq(await page.inputValue('#entryMethod'), 'Text message', 'a student with no note leaves Method as it was');
  await page.selectOption('#entryMethod', 'Email');
  await page.selectOption('#entryStudent', 'Ben Marsh');
  await page.selectOption('#entryMethod', 'Phone call');
  await page.fill('#entryOutcome', 'Spoke by phone anyway.');
  await page.click('#logEntryBtn');
  await settle(page, 250);
  eq((await stored(page, 'pcl_entries_v1')).pop().method, 'Phone call', 'the preset is a start: the teacher can still pick another method');

  // CSV carries the guardian
  const csv = await downloadText(page, '#exportCsvBtn');
  const lines = csv.replace(/^﻿/, '').split(/\r\n/).filter(Boolean);
  eq(lines[0], 'Date,Student,Method,Reason,Outcome,By,Guardian', 'the CSV header ends with Guardian');
  ok(lines.some(l => /Ben Marsh/.test(l) && /,Rosa Marsh$/.test(l)), 'Ben\'s rows carry Rosa Marsh');
  ok(lines.filter(l => /Ada Okonkwo/.test(l)).every(l => /,$/.test(l)), 'a student with no note has an empty Guardian cell');

  // the packet says who the guardian is
  await page.click('[data-packet-student="Ben Marsh"]');
  await settle(page, 200);
  ok(/Guardian: Rosa Marsh \(prefers Text message\)/.test(await page.textContent('#printSummary')), 'the conference packet names the guardian and the preferred method');

  await page.close();
}

/* ── a rename: Class Roster Hub flips "Marsh, Ben" to "Ben Marsh", and 068 follows ─ */
{
  const OLD = ['Okonkwo, Ada', 'Marsh, Ben'], NEW = ['Ada Okonkwo', 'Ben Marsh'];
  const page = await open(1400, {
    pcl_roster_v1: OLD, pcl_entries_v1: [{ ...LEGACY, student: 'Marsh, Ben' }],
    pcl_guardians_v1: { v: 1, byName: { 'Marsh, Ben': { guardian: 'Rosa Marsh', prefer: 'Text message' } } },
  });
  await page.evaluate(([old, next]) => {
    Roster.setRoster('Period 3', old); Roster.syncRecords('Period 3', old);
    const ids = Roster.getStudents('Period 3').map(r => r.id);
    localStorage.setItem('pcl_idnames_v1', JSON.stringify({ roster: 'Period 3', ids: { [ids[0]]: old[0], [ids[1]]: old[1] } }));
    Roster.setRoster('Period 3', next); Roster.syncRecords('Period 3', next);
  }, [OLD, NEW]);
  await page.reload({ waitUntil: 'networkidle' });
  await settle(page, 300);
  await page.click('#loadNamePickerBtn');
  await settle(page, 300);
  eq(await stored(page, 'pcl_roster_v1'), NEW, 'the roster followed the rename');
  eq(await stored(page, 'pcl_guardians_v1'), { v: 1, byName: { 'Ben Marsh': { guardian: 'Rosa Marsh', prefer: 'Text message' } } }, 'a rename moves the guardian note to the new name');
  eq(await page.locator('[data-guardian-for="Ben Marsh"] summary').textContent(), 'Guardian: Rosa Marsh · prefers Text message', 'and it shows on the renamed row');
  await page.close();
}

/* ── class filter ──────────────────────────────────────────────────────── */
{
  const page = await open(1400, {
    pcl_roster_v1: ['Ada Okonkwo', 'Ben Marsh', 'Cy Dunn', 'Di Evans'],
    pcl_entries_v1: [LEGACY, FROM124,
      { id: 'c', student: 'Cy Dunn', date: '2026-03-01', method: 'Email', reason: 'Behavior', outcome: 'c', initials: '' },
      { id: 'd', student: 'Di Evans', date: '2026-03-02', method: 'Email', reason: 'Behavior', outcome: 'd', initials: '' }],
    np_rosters: { 'Period 1': ['ada  okonkwo', 'Cy Dunn'], 'Period 2': ['Ben Marsh', 'Di Evans'] },
  });
  eq(await page.$$eval('#filterClass option', o => o.map(x => x.textContent)), ['All classes', 'Period 1', 'Period 2'], 'the Class filter lists the saved rosters');
  eq((await rows(page)).length, 4, 'All classes shows everything');
  await page.selectOption('#filterClass', 'Period 1');
  await settle(page, 200);
  eq((await rows(page)).map(r => r[1]).sort(), ['Ada Okonkwo', 'Cy Dunn'], 'a class keeps only its students (names matched case- and spacing-insensitively)');
  await page.selectOption('#filterMethod', 'Email');
  await settle(page, 200);
  eq((await rows(page)).map(r => r[1]), ['Cy Dunn'], 'the class composes with the other filters');
  await page.close();
  const bare = await open(1400, { pcl_roster_v1: ROSTER, pcl_entries_v1: [LEGACY] });
  eq(await bare.locator('#filterClass').isVisible(), false, 'with no saved roster the Class filter is not offered');
  await bare.close();
}

/* ── 360 px: nothing scrolls sideways, each new control sits inside its box ─ */
for (const width of [360, 1024, 1280, 1920]) {
  const page = await open(width, {
    pcl_roster_v1: ['Ada Okonkwo-Reyes-Montgomery', 'Ben Marsh'],
    pcl_entries_v1: [{ ...LEGACY, student: 'Ada Okonkwo-Reyes-Montgomery', followUp: '2026-03-01' }, { ...FROM124, followUp: '2026-03-10' }],
    pcl_guardians_v1: { v: 1, byName: { 'Ada Okonkwo-Reyes-Montgomery': { guardian: 'Maria Guadalupe Okonkwo-Reyes de Montgomery', prefer: 'Text message' } } },
    np_rosters: { 'Period 1 (a long saved class name)': ['Ben Marsh'] },
  });
  await page.locator('[data-guardian-for] summary').first().click();
  await settle(page, 150);
  const m = await page.evaluate(() => {
    const de = document.documentElement;
    const inside = (el, box) => { const a = el.getBoundingClientRect(), b = box.getBoundingClientRect(); return a.left >= b.left - 0.5 && a.right <= b.right + 0.5; };
    const bad = [];
    const check = (sel, boxSel) => document.querySelectorAll(sel).forEach(el => { const box = el.closest(boxSel); if (box && !inside(el, box)) bad.push(sel + ' leaves ' + boxSel); });
    check('.guardian-fields input, .guardian-fields select, .guardian summary', '.roster-list li');
    check('#entryFollowUp', '.card');
    check('#followBanner, #followBanner button, #filterClass', '.card');
    const wrap = document.getElementById('entryRows').closest('div');
    return { sw: de.scrollWidth, cw: de.clientWidth, bad, tableSw: wrap.scrollWidth, tableCw: wrap.clientWidth };
  });
  if (width >= 1280) ok(m.tableSw <= m.tableCw, `${width}px: the history table fits its card with a follow-up, a badge and a Done button in a row (${m.tableSw} in ${m.tableCw})`);
  ok(m.sw <= m.cw, `${width}px: no sideways scroll (scrollWidth ${m.sw}, clientWidth ${m.cw})`);
  eq(m.bad, [], `${width}px: every new control stays inside its card or roster row`);
  await page.close();
}

await browser.close(); server.close();
console.log(`${passed} passed, ${failed} failed`);
if (failed) { console.log(fails.join('\n')); process.exit(1); }
