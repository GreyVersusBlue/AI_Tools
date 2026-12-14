// smoke-packet-builder.mjs — 090 Packet Builder, the page (Path 10 P1 step 2).
//
//   node Tools/packet-builder/test/smoke-packet-builder.mjs   (or: npm run test:packet-builder; port 8594)
//
// What this pins:
//   - the page has no print block of its own and links the shared print files
//   - an empty profile: every section greyed, its checkbox off, a link to the tool that fills it in,
//     Print and Preview off, nothing thrown
//   - a seeded profile: the sections turn on, ticking them fills the live preview in the order shown,
//     Down/Up reorder them and the order is saved and survives a reload
//   - Print builds the same pages into #printArea and calls print() once; Chromium's PDF holds one
//     page per packet page
//   - what a source tool saved reaches the page as text, never as markup
//   - presets: a built-in one applies, a saved one stores section ids only, a delete asks first
//   - axe finds nothing serious on the empty page, the seeded page and in dark
//
// print() is stubbed. Nothing here has been checked against a printer. Exits 1 on any failure.

import fs from 'node:fs';
import path from 'node:path';
import { SITE, serve, launch, prepPage, settle, a11yScan } from '../../board-check/harness.mjs';

const PORT = 8594;
const BASE = `http://127.0.0.1:${PORT}`;
const FILE = '090-packet-builder.html';
const STANDING = 'subPlanBuilder.standingDetails.v1';

let passed = 0, failed = 0;
const ok = (cond, label) => { if (cond) { passed++; return true; } failed++; console.log('  FAIL ' + label); return false; };
const eq = (a, b, label) => ok(a === b, `${label} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);
const pdfPageCount = buf => (buf.toString('latin1').match(/\/Type\s*\/Page[^s]/g) || []).length;

const FULL = {
  teacherName: 'Ms. Example', roomNumber: '214', rosterLocation: 'Blue folder', absenceLocation: 'Tray by the door',
  emergencyLocation: 'Red bin', periods: [{ label: '1', time: '8:00-8:50' }, { label: '2', time: '8:55-9:45' }],
  fireRoute: 'Out the east door to the field', lockdownProcedure: 'Lights off, door locked', medicalAlerts: 'None this year',
  phoneNurse: '555-0100', signOffName: 'Ms. E'
};

async function open(browser, { seed = {}, dark = false, now = null } = {}) {
  const page = await prepPage(browser, BASE, { width: 1100, height: 900 });
  if (now) await page.clock.setFixedTime(now);
  await page.addInitScript(() => { window.__printCalls = 0; window.print = () => { window.__printCalls++; }; });
  await page.addInitScript(([seed, dark, first]) => {
    if (!first) return;
    for (const [k, v] of Object.entries(seed)) localStorage.setItem(k, JSON.stringify(v));
    if (dark) localStorage.setItem('gvb-a11y-prefs', JSON.stringify({ theme: 'dark' }));
  }, [seed, dark, true]);
  await page.goto(`${BASE}/Tools/${FILE}`, { waitUntil: 'load' });
  await settle(page, 300);
  return page;
}
const secs = page => page.evaluate(() => [...document.querySelectorAll('#secList .sec')].map(li => ({
  name: li.querySelector('.name').textContent, off: li.classList.contains('off'),
  checked: li.querySelector('input').checked, disabled: li.querySelector('input').disabled,
  link: li.querySelector('a.setup') ? li.querySelector('a.setup').getAttribute('href') : null,
  up: li.querySelector('button[aria-label$="up"]') ? !li.querySelector('button[aria-label$="up"]').disabled : null,
  down: li.querySelector('button[aria-label$="down"]') ? !li.querySelector('button[aria-label$="down"]').disabled : null
})));
const livePages = page => page.evaluate(() => [...document.querySelectorAll('#live .pb-page')].map(p => p.getAttribute('data-section')));

console.log('090 — Packet Builder');

const src = fs.readFileSync(path.join(SITE, 'Tools', FILE), 'utf8');
ok(/href="\.\.\/_shared\/print-area\.css"/.test(src), 'links _shared/print-area.css');
ok(/href="\.\.\/_shared\/print-kit\.css"/.test(src), 'links _shared/print-kit.css');
ok(/src="\.\.\/_shared\/print-kit\.js"/.test(src), 'loads _shared/print-kit.js');
ok(!/@media\s+print/.test(src), 'has no @media print block of its own');
ok(!/@page/.test(src), 'writes no @page rule of its own');

const server = await serve(PORT);
const browser = await launch();
try {
  // ---- an empty profile ----
  {
    const page = await open(browser);
    const s = await secs(page);
    ok(s.length >= 2, 'the sections are listed');
    ok(s.every(x => x.off && x.disabled && !x.checked), 'empty profile: every section greyed, disabled and unticked');
    ok(s.length === 19 && s.every(x => x.link && /^\d{3}-/.test(x.link)), 'empty profile: each links the tool that fills it in');
    eq(await page.$eval('#printBtn', b => b.disabled), true, 'empty profile: Print is off');
    eq(await page.$eval('#previewBtn', b => b.disabled), true, 'empty profile: Preview is off');
    ok(/Tick a page/.test(await page.$eval('#live', e => e.textContent)), 'empty profile: the preview says what to do');
    const bad = await a11yScan(page);
    ok(bad.length === 0, 'empty page: axe finds nothing serious ' + JSON.stringify(bad));
    await page.close();
  }

  // ---- a seeded profile ----
  for (const dark of [false, true]) {
    const page = await open(browser, { seed: { [STANDING]: FULL }, dark });
    const what = dark ? 'dark' : 'light';
    const s = await secs(page);
    ok(s.slice(0, 2).every(x => !x.off && !x.disabled && !x.checked) && s.slice(2).every(x => x.off), `${what}: the two sub plan sections are on and unticked at first, the other seventeen greyed`);
    await page.check('#secList .sec:nth-child(1) input');
    await page.check('#secList .sec:nth-child(2) input');
    ok((await livePages(page)).length === 2, `${what}: ticking both fills the preview with two pages`);
    const order1 = await livePages(page);
    await page.click('#secList .sec:nth-child(1) button[aria-label$="down"]');
    const order2 = await livePages(page);
    ok(order2.join() === [...order1].reverse().join(), `${what}: Down on the first reverses the pages`);
    ok(await page.evaluate(() => !!document.activeElement.closest('.order')), `${what}: focus stays on a reorder button`);
    const stored = await page.evaluate(() => JSON.parse(localStorage.getItem('gvb-packet:layout.v1')));
    ok(stored.v === 1 && stored.ids.join() === order2.join(), `${what}: the order is saved, ids only`);
    ok(!JSON.stringify(stored).includes('Ms. Example'), `${what}: no content is stored with the layout`);
    ok((await page.$eval('#live', e => e.textContent)).includes('Ms. Example'), `${what}: the preview shows the saved teacher name`);

    await page.click('#printBtn');
    await settle(page, 150);
    eq(await page.evaluate(() => window.__printCalls), 1, `${what}: it called print()`);
    eq(await page.evaluate(() => document.querySelectorAll('#printArea > .pk-page').length), 2, `${what}: printArea holds one .pk-page per page`);
    eq(await page.evaluate(() => getComputedStyle(document.getElementById('printArea')).display), 'none', `${what}: the sheet is hidden on screen`);
    await page.emulateMedia({ media: null });
    const pages = pdfPageCount(await page.pdf({ preferCSSPageSize: true, printBackground: false }));
    eq(pages, 2, `${what}: Chromium's PDF holds two pages`);

    const bad = await a11yScan(page);
    ok(bad.length === 0, `${what}: seeded page, axe finds nothing serious ${JSON.stringify(bad)}`);

    await page.reload({ waitUntil: 'load' });
    await settle(page, 300);
    ok((await livePages(page)).join() === order2.join(), `${what}: the order survives a reload`);
    await page.close();
  }

  // ---- drag to reorder (the buttons are the keyboard way; both end in the same saved order) ----
  {
    const page = await open(browser, { seed: { [STANDING]: FULL, 'gvb-packet:layout.v1': { v: 1, ids: ['sub-plan', 'emergency-info'] } } });
    eq((await livePages(page)).join(), 'sub-plan,emergency-info', 'drag: the saved order starts the page');
    eq(await page.evaluate(() => [...document.querySelectorAll('#secList .sec')].map(li => li.draggable).join()), 'true,true,' + Array(17).fill('false').join(), 'drag: only ticked pages can be dragged');
    await page.dragAndDrop('#secList .sec:nth-child(1) .name', '#secList .sec:nth-child(2) .name');
    eq((await livePages(page)).join(), 'emergency-info,sub-plan', 'drag: dropping the first on the second swaps them');
    eq(await page.evaluate(() => JSON.parse(localStorage.getItem('gvb-packet:layout.v1')).ids.join()), 'emergency-info,sub-plan', 'drag: the new order is saved');
    ok(/Moved .* to position 2 of 2/.test(await page.$eval('#layoutMsg', e => e.textContent)), 'drag: the move is announced');
    await page.click('#secList .sec:nth-child(2) button[aria-label$="up"]');
    eq((await livePages(page)).join(), 'sub-plan,emergency-info', 'drag: the Up button still moves it back');
    await page.close();
  }

  // ---- every section, the Sub day preset ----
  {
    const seed = {
      [STANDING]: FULL,
      'hall-pass-log-sections': { sets: { A: { destinations: [{ label: 'Restroom', overtimeMin: 5 }], oneOutAtATime: true } } },
      scv_calendar_v1: { __v: 2, meta: { start: '2026-08-17', end: '2027-06-04', yearLabel: '2026-27' }, dayTypes: [{ id: 'nosc', label: 'No school', noSchool: true }], days: {} },
      np_rosters: { 'Period 1': ['Ann Lee', 'Bo Ray'], 'Period 2': ['Cy Day'] },
      'behavior-points-tracker-sections': { sets: { A: { tags: [{ label: 'On task', delta: 1 }] } } },
      'gvb-exit-ticket:customPrompts': [{ text: 'What surprised you?' }],
      snfs_slip_v1: { prompts: [{ text: 'What worked?' }] },
      'gvb-question-bank': { v: 1, data: { schema: 1, questions: [{ id: 'q1', prompt: 'Name two causes.', answer: 'a', tags: ['do-now'] }] } },
      'subPlanBuilder.lastAbsence.v1': { dates: ['2026-10-29'] },
      'subPlanBuilder.history.v1': [{ date: '2026-10-29', lessonTitle: 'Fall of Rome' }],
      // 107 Daily Agenda's day and 119's week plan, at the page's own today (090 reads the day at localISO(new Date())); the clock
      // is pinned to a Wednesday so the week plan has a weekday to be on
      'daily-agenda': { v: 1, data: { current: '', defaults: { className: '' }, days: { '2026-12-09': { doNow: 'Name two causes.', agenda: [{ t: 'Notes', min: 10 }] } } } },
      'lesson-week-grid': { v: 1, data: { rows: [{ id: 'r1', name: 'Period 1 Civics', course: '' }], weeks: { '2026-12-07': { cells: { r1: { 3: { topic: 'Checks and balances', objective: 'I can name two checks.', activities: 'Notes\nCard sort', homework: 'Read p. 40' } } } } } } },
      'seating-chart-v1': { active: 's1', sections: [{ id: 's1', name: 'Period 1', students: [{ id: 'a', name: 'Ann Lee' }], desks: [{ id: 'd1', x: 100, y: 100, rot: 0 }, { id: 'd2', x: 260, y: 100, rot: 0 }], assign: { d1: 'a' } }] }
    };
    const page = await open(browser, { seed, now: new Date(2026, 11, 9, 10, 0, 0) });
    ok((await secs(page)).filter(x => !/Key contacts|Proctor lists|class jobs|Today.s duties|on a trip|Blank attendance/.test(x.name)).every(x => !x.off), 'every one of the sections that is in this seed is on (the six WG10 sections are not seeded here)');
    await page.selectOption('#presetSelect', 'b:Sub day');
    await page.click('#applyPresetBtn');
    eq((await livePages(page)).join(), 'sub-plan,school-calendar,class-rosters,class-rosters,seating,hall-pass-log,emergency-info', 'Sub day: the pages are in the preset order, one per class for the rosters and the chart');
    await page.click('#printBtn');
    await settle(page, 150);
    eq(await page.evaluate(() => document.querySelectorAll('#printArea > .pk-page').length), 7, 'Sub day: seven printed pages');
    ok((await page.$eval('#printArea', e => e.querySelector('[data-section="seating"] svg text:not([font-weight])')?.textContent)) === 'Ann Lee', 'Sub day: the seating page draws the seated name');
    await page.emulateMedia({ media: null });
    eq(pdfPageCount(await page.pdf({ preferCSSPageSize: true, printBackground: false })), 7, "Sub day: Chromium's PDF holds seven pages");
    await page.check('#secList .sec:has(.name:text-is("Today\'s lesson plan (from the week plan)")) input');
    await settle(page, 150);
    ok((await livePages(page)).includes('week-plan'), "the week plan's page is in the preview once ticked");
    const wp = await page.$eval('#live [data-section="week-plan"]', e => e.textContent);
    ok(/Period 1 Civics/.test(wp) && /Checks and balances/.test(wp) && /I can name two checks\./.test(wp) && /Card sort/.test(wp) && /Read p\. 40/.test(wp), "the week plan's page prints the class, topic, objective, activities and homework (" + wp.replace(/\s+/g, ' ').slice(0, 120) + ')');
    const bad = await a11yScan(page);
    ok(bad.length === 0, 'every section: axe finds nothing serious ' + JSON.stringify(bad));
    await page.close();
  }

  // ---- WG10: six more sections and three presets ----
  {
    const seed = {
      [STANDING]: FULL,
      scv_calendar_v1: { __v: 2, meta: { start: '2026-08-17', end: '2027-06-04', yearLabel: '2026-27' }, dayTypes: [{ id: 'nosc', label: 'No school', noSchool: true }], days: {} },
      np_rosters: { 'Period 1': ['Ann Lee', 'Bo Ray'], 'Period 2': ['Cy Day'] },
      'seating-chart-v1': { active: 's1', sections: [{ id: 's1', name: 'Period 1', students: [{ id: 'a', name: 'Ann Lee' }], desks: [{ id: 'd1', x: 100, y: 100, rot: 0 }], assign: { d1: 'a' } }] },
      sdb_directory_v1: [{ id: '1', name: 'Zed Wu', room: '101', ext: '201', subject: 'Math' }, { id: '2', name: 'Amy Ng', room: '102', ext: '202', subject: 'Art' }],
      tacg_cards_v1: { roster: ['Ann Lee', 'Bo Ray', 'Cy Day'], types: [{ id: 't1', name: 'Extended time' }, { id: 't2', name: 'Read aloud' }],
        assignments: { 'Ann Lee|t1': true, 'Bo Ray|t2': true, 'Cy Day|t1': true }, notes: { 'Ann Lee': 'SECRET NOTE' },
        rooms: [{ id: 'r1', name: 'Room 12', proctor: 'Ms. Lee' }, { id: 'r2', name: 'Library', proctor: '' }, { id: 'r3', name: 'Gym', proctor: 'Mr. Oh' }],
        roomOf: { 'Ann Lee': 'r1', 'Bo Ray': 'r1', 'Cy Day': 'r3' } },
      cjc_v1: { v: 1, data: { current: 'P1', classes: { P1: { students: [{ id: 's1', name: 'Ann' }], jobs: [{ id: 'j1', title: 'Line leader' }], weeks: [{ monday: '2026-12-07', assign: { j1: ['s1'] } }] } } } },
      drb_roster_v1: { duties: [{ id: 'd1', name: 'Hallway' }, { id: 'd2', name: 'Cafeteria' }], assignments: { 'd1|Wednesday': 'Amy', 'd2|Wednesday': 'Ben' }, weeks: 2 },
      'gvb-field-trip:list': ['Zoo'],
      'gvb-field-trip:data:Zoo': { destination: 'City Zoo', tripStartDate: '2026-12-09', tripEndDate: '2026-12-09', collected: { 'Ann Lee': { returned: true, payment: 'paid' }, 'Bo Ray': { returned: false } } }
    };
    const page = await open(browser, { seed, now: new Date(2026, 11, 9, 10, 0, 0) });
    const names = (await secs(page)).map(x => x.name);
    eq(names.slice(13).join('|'), 'Key contacts (staff directory)|Proctor lists (testing rooms)|' + "This week's class jobs|Today's duties|Who is on a trip today|Blank attendance sheet (a page per class)", 'WG10: the six new sections follow the thirteen');
    ok((await secs(page)).slice(13).every(x => !x.off && !x.disabled), 'WG10: with their sources saved, all six are on');
    eq(await page.$$eval('#presetSelect option', o => o.map(x => x.textContent).join('|')).then(t => t.includes('PE sub day') && t.includes('Music sub day') && t.includes('Testing day')), true, 'WG10: the preset menu lists the three new presets');

    const expect = {
      'PE sub day': 'sub-plan,school-calendar,attendance-blank,attendance-blank,duties-today,key-contacts,trip-today,emergency-info',
      'Music sub day': 'sub-plan,school-calendar,class-rosters,class-rosters,seating,class-jobs-week,key-contacts,emergency-info',
      'Testing day': 'proctor-lists,proctor-lists,attendance-blank,attendance-blank,key-contacts,emergency-info'
    };
    for (const [name, order] of Object.entries(expect)) {
      await page.selectOption('#presetSelect', 'b:' + name);
      await page.click('#applyPresetBtn');
      eq((await livePages(page)).join(), order, `${name}: the pages are in the preset order`);
      await page.click('#printBtn');
      await settle(page, 150);
      const n = order.split(',').length;
      eq(await page.evaluate(() => document.querySelectorAll('#printArea > .pk-page').length), n, `${name}: ${n} printed pages`);
      await page.emulateMedia({ media: null });
      eq(pdfPageCount(await page.pdf({ preferCSSPageSize: true, printBackground: false })), n, `${name}: Chromium's PDF holds ${n} pages`);
      await page.click('#previewBtn');
      await page.waitForFunction(() => /Page 1 of \d+/.test((document.querySelector('.pk-preview-status') || {}).textContent || ''), null, { timeout: 15000 });
      eq(await page.$eval('.pk-preview-status', e => Number(e.textContent.match(/of (\d+)/)[1])), n, `${name}: the preview counts ${n} pages`);
      await page.click('.pk-preview-close');
      await settle(page, 100);
    }

    // Testing day: one page per proctored room, the unproctored room and the notes left out
    await page.selectOption('#presetSelect', 'b:Testing day');
    await page.click('#applyPresetBtn');
    const proctor = await page.$$eval('#live [data-section="proctor-lists"]', ps => ps.map(p => p.textContent));
    eq(proctor.length, 2, 'Testing day: one page per room with a proctor');
    ok(proctor[0].includes('Room 12') && proctor[0].includes('Ms. Lee') && proctor[0].includes('Ann Lee') && proctor[0].includes('Extended time') && proctor[0].includes('Bo Ray') && proctor[1].includes('Gym') && proctor[1].includes('Cy Day'), 'Testing day: each room lists its own students and their accommodations');
    ok(!proctor.join('').includes('Library') && !proctor.join('').includes('SECRET NOTE'), 'Testing day: no unproctored room, no student note');
    ok((await page.$eval('#live', e => e.textContent)).includes('Amy Ng') && (await page.$eval('#live', e => e.textContent)).indexOf('Amy Ng') < (await page.$eval('#live', e => e.textContent)).indexOf('Zed Wu'), 'Testing day: key contacts are sorted by name');
    // the other new pages, once each
    await page.selectOption('#presetSelect', 'b:PE sub day');
    await page.click('#applyPresetBtn');
    const pe = await page.$eval('#live', e => e.textContent);
    const trip = await page.$eval('#live [data-section="trip-today"]', e => e.textContent);
    ok(pe.includes('Wednesday') && pe.includes('Hallway') && pe.includes('Amy') && trip.includes('City Zoo') && trip.includes('Ann Lee') && !trip.includes('Bo Ray') && !/paid/.test(trip), 'PE sub day: today\'s duties and the trip, the returned slip only, no payment');
    await page.selectOption('#presetSelect', 'b:Music sub day');
    await page.click('#applyPresetBtn');
    ok(/Line leader/.test(await page.$eval('#live [data-section="class-jobs-week"]', e => e.textContent)), 'Music sub day: the class jobs page shows this week\'s job');
    // nothing a source tool saved was written by this page
    const before = await page.evaluate(() => localStorage.getItem('tacg_cards_v1') + localStorage.getItem('cjc_v1') + localStorage.getItem('drb_roster_v1') + localStorage.getItem('sdb_directory_v1'));
    ok(before === JSON.stringify(seed.tacg_cards_v1) + JSON.stringify(seed.cjc_v1) + JSON.stringify(seed.drb_roster_v1) + JSON.stringify(seed.sdb_directory_v1), 'the four source keys are exactly as seeded');
    // 360 px: the wide attendance table must not make the page scroll sideways
    await page.setViewportSize({ width: 360, height: 740 });
    await page.selectOption('#presetSelect', 'b:Testing day');
    await page.click('#applyPresetBtn');
    await settle(page, 200);
    ok(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth), 'WG10: at 360 px the page does not scroll sideways');
    await page.setViewportSize({ width: 1100, height: 900 });
    const bad = await a11yScan(page);
    ok(bad.length === 0, 'WG10: axe finds nothing serious ' + JSON.stringify(bad));
    await page.close();
  }

  // ---- the presets that were there are unchanged; empty sources leave the new ones greyed ----
  {
    const page = await open(browser, { seed: { [STANDING]: FULL } });
    const opts = await page.$$eval('#presetSelect option', o => o.map(x => x.value));
    ok(opts.slice(0, 5).join() === 'b:Sub day,b:Emergency binder,b:PE sub day,b:Music sub day,b:Testing day', 'the first two presets keep their names and place');
    await page.selectOption('#presetSelect', 'b:Testing day');
    await page.click('#applyPresetBtn');
    eq((await livePages(page)).join(), 'emergency-info', 'Testing day with only standing details: just the sections that have something');
    await page.close();
  }

  // ---- text, never markup ----
  {
    const evil = '<img src=x onerror="window.__x=1">';
    const page = await open(browser, { seed: { [STANDING]: { ...FULL, teacherName: evil, whoToAsk: '<b>Pat</b>' } } });
    await page.check('#secList .sec:nth-child(1) input');
    await page.click('#printBtn');
    await settle(page, 200);
    eq(await page.evaluate(() => document.querySelectorAll('#live img, #printArea img, #live b, #printArea b').length), 0, 'markup in a saved field makes no element');
    eq(await page.evaluate(() => window.__x === 1), false, 'markup in a saved field runs nothing');
    ok((await page.$eval('#live', e => e.textContent)).includes(evil), 'the markup is shown as the text it is');
    await page.close();
  }

  // ---- a broken source key ----
  {
    const page = await prepPage(browser, BASE, { width: 1100, height: 900 });
    await page.addInitScript(([k]) => { localStorage.setItem(k, '{not json'); localStorage.setItem('gvb-packet:layout.v1', '["x"'); }, [STANDING]);
    const errors = [];
    page.on('pageerror', e => errors.push(String(e)));
    await page.goto(`${BASE}/Tools/${FILE}`, { waitUntil: 'load' });
    await settle(page, 300);
    ok((await secs(page)).every(x => x.off), 'a broken source key reads as nothing saved');
    eq(errors.length, 0, 'a broken key throws nothing at the page: ' + errors.join('; '));
    await page.close();
  }

  // ---- presets ----
  {
    const page = await open(browser, { seed: { [STANDING]: FULL, 'gvb-packet:layout.v1': { v: 1, ids: ['ghost', 'sub-plan'] } } });
    ok(/ghost/.test(await page.$eval('#layoutMsg', e => e.textContent)), 'an id no section answers to is named and dropped');
    eq((await livePages(page)).join(), 'sub-plan', 'the rest of the saved layout stands');
    await page.selectOption('#presetSelect', 'b:Emergency binder');
    await page.click('#applyPresetBtn');
    eq((await livePages(page)).join(), 'emergency-info,sub-plan', 'the built-in preset sets the pages and their order');
    await page.fill('#presetName', 'My packet');
    await page.click('#savePresetBtn');
    const rec = await page.evaluate(() => JSON.parse(localStorage.getItem('gvb-packet:presets.v1')));
    ok(rec.v === 1 && rec.presets.length === 1 && rec.presets[0].name === 'My packet' && rec.presets[0].ids.join() === 'emergency-info,sub-plan', 'a saved preset stores its name and section ids');
    ok(!JSON.stringify(rec).includes('Ms. Example'), 'a saved preset holds no content');
    await page.click('#secList .sec:nth-child(1) input');
    eq((await livePages(page)).length, 1, 'unticking removes a page');
    await page.selectOption('#presetSelect', 's:My packet');
    await page.click('#applyPresetBtn');
    eq((await livePages(page)).length, 2, 'applying the saved preset brings both back');
    eq(await page.$eval('#deletePresetBtn', b => b.disabled), false, 'a saved preset can be deleted');
    page.once('dialog', d => d.dismiss());
    await page.click('#deletePresetBtn');
    eq(await page.evaluate(() => JSON.parse(localStorage.getItem('gvb-packet:presets.v1')).presets.length), 1, 'a delete that is refused keeps the preset');
    page.once('dialog', d => d.accept());
    await page.click('#deletePresetBtn');
    eq(await page.evaluate(() => JSON.parse(localStorage.getItem('gvb-packet:presets.v1')).presets.length), 0, 'an accepted delete removes it');
    await page.selectOption('#presetSelect', 'b:Sub day');
    eq(await page.$eval('#deletePresetBtn', b => b.disabled), true, 'a built-in preset cannot be deleted');
    await page.close();
  }
} finally {
  await browser.close();
  server.close();
}
console.log(`${passed} passed, ${failed} failed`);
if (failed) process.exit(1);
console.log('PASS 090');
