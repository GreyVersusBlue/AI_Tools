// smoke-newsletter.mjs — the page of 108 Weekly Newsletter Builder (G29), driven in Chromium.
//
//   node Tools/weekly-newsletter-builder/test/smoke-newsletter.mjs   (npm run test:newsletter)
//
// Pins: a first visit (six sections, nothing stored until an edit); with no school calendar
// "Fill Coming up" says so and changes nothing; with a calendar holding a "Picture Day" and a
// closed Monday it writes those two lines, in order, and leaves 032's key byte for byte as it
// was; the pane on screen is the sheet in #printArea (same text, same type size); a typed issue
// is saved in wnb:issues only and reloads; a section switched off leaves the page and Up/Down
// reorder it; "Start next week" keeps the headings and the contact details and empties the rest;
// "Copy as text" copies the headings and the dates; a usual issue is ONE portrait Letter page in
// Chromium's PDF, and a long one says it runs past a page, prints on more than one, and clips
// nothing; axe finds nothing serious, light and dark. print() and the clipboard are stubbed.
//
// The one-page check is a layout assertion: run it under DejaVu too (FONTCONFIG_FILE), which is
// all GitHub's runner has. Port 8875. Exits 1 on any failure.
import { serve, launch, prepPage, settle, a11yScan } from '../../board-check/harness.mjs';

const PORT = 8875;
const BASE = `http://127.0.0.1:${PORT}`;
const URL = `${BASE}/Tools/108-weekly-newsletter.html`;
const KEY = 'wnb:issues';
const CAL_KEY = 'scv_calendar_v1';

let passed = 0, failed = 0;
const ok = (c, m) => { if (c) { passed++; return true; } failed++; console.log('  FAIL ' + m); return false; };
const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), `${m} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);
const pdfPages = buf => (buf.toString('latin1').match(/\/Type\s*\/Page[^s]/g) || []).length;
const mediaBoxes = buf => [...new Set((buf.toString('latin1').match(/\/MediaBox\s*\[[^\]]*\]/g) || []).map(s => s.replace(/\s+/g, ' ')))];

// A made-up calendar: Wednesday 16 Sep 2026 is Picture Day, Monday 21 Sep is closed.
const CAL = JSON.stringify({
  __v: 2,
  meta: { start: '2026-08-31', end: '2027-06-15', yearLabel: '2026-27' },
  dayTypes: [{ id: 'holiday', label: 'Holiday', noSchool: true }, { id: 'halfday', label: 'Half Day / Early Dismissal' }],
  days: { '2026-09-16': { types: [], label: 'Picture Day' }, '2026-09-21': { types: ['holiday'], label: '' } },
});
const SECTIONS = ['week', 'coming', 'reminders', 'homework', 'shoutouts', 'contact'];
const HEADS = ['This week', 'Coming up', 'Reminders', 'Homework', 'Shout-outs', 'Contact'];
const issue = (bodies, extra = {}) => ({
  week: '2026-09-14', title: 'Room 12 News', className: '7th Grade Science', teacher: 'Ms. Rivera',
  sections: SECTIONS.map((id, i) => ({ id, heading: HEADS[i], on: true, body: bodies[i] || '' })), ...extra,
});
const docOf = (...issues) => JSON.stringify({ v: 1, current: issues[issues.length - 1].week, issues: Object.fromEntries(issues.map(x => [x.week, x])), template: null });
const USUAL = issue([
  'We started our cell unit with onion-skin slides under the microscopes. Ask your child what a cell wall is for.',
  'Wed, Sep 16 — Picture Day\nMon, Sep 21 — No school: Holiday',
  '- Bring a signed lab safety contract\n- Library books are due Thursday',
  'Read pages 40-44 and answer questions 1-5.',
  'Thank you to every lab group for a clean bench this week.',
  'Email me at teacher@example.org or call the office at 555-0100.',
]);
const PARA = 'Students measured, recorded and compared their results, then wrote a short claim with evidence and reasoning about what they saw under the lens. ';
const LONG = issue(SECTIONS.map(() => PARA.repeat(9).slice(0, 1200)), {});
LONG.sections.push({ id: 's1', heading: 'Extra one', on: true, body: PARA.repeat(9).slice(0, 1200) });
LONG.sections.push({ id: 's2', heading: 'Extra two', on: true, body: PARA.repeat(9).slice(0, 1200) });

const server = await serve(PORT);
const browser = await launch();

async function open(opts = {}) {
  const page = await prepPage(browser, BASE, { width: 1280, height: 900 });
  page.on('dialog', d => d.accept());
  await page.addInitScript(([dark, pairs]) => {
    window.__printCalls = 0; window.print = () => { window.__printCalls++; };
    window.__copied = null;
    try { Object.defineProperty(navigator, 'clipboard', { value: { writeText: t => { window.__copied = t; return Promise.resolve(); } }, configurable: true }); } catch (e) { /* ignore */ }
    if (dark) localStorage.setItem('gvb-a11y-prefs', JSON.stringify({ theme: 'dark' }));
    (pairs || []).forEach(([k, v]) => { if (localStorage.getItem(k) === null) localStorage.setItem(k, v); });
  }, [!!opts.dark, opts.store || null]);
  await page.goto(URL, { waitUntil: 'load' });
  await settle(page, 250);
  return page;
}
const stored = page => page.evaluate(k => localStorage.getItem(k), KEY);
const body = (page, id) => page.$eval(`.sec[data-id="${id}"] textarea`, t => t.value);
const sheet = page => page.evaluate(() => {
  const pane = document.querySelector('#paper .nl-letter');
  const area = document.querySelector('#printArea .nl-letter');
  return {
    pane: pane ? pane.outerHTML : null, area: area ? area.outerHTML : null,
    heads: [...document.querySelectorAll('#printArea .nl-sec h3')].map(h => h.textContent),
    text: area ? area.textContent : '',
    over: document.getElementById('paper').dataset.over, scale: document.getElementById('paper').dataset.scale,
    msg: document.getElementById('fitMsg').textContent,
  };
});
const pdfOf = async page => { await page.emulateMedia({ media: null }); return page.pdf({ preferCSSPageSize: true, printBackground: false }); };
const keysWritten = page => page.evaluate(() => Object.keys(localStorage).filter(k => k !== 'gvb-a11y-prefs' && k !== 'scv_calendar_v1').sort());

try {
  console.log('108 Weekly Newsletter Builder: first visit, calendar fill, preview = print, saves, sections, next week, copy, one page, a11y');

  // ---- a first visit, no calendar ----
  {
    const page = await open();
    eq(await page.$$eval('.sec .sec-heading', h => h.map(x => x.value)), HEADS, 'a first visit has the six sections');
    eq(await stored(page), null, 'and stores nothing');
    ok((await page.textContent('#calMsg')).includes('no school calendar'), 'it says there is no school calendar');
    await page.click('#fillBtn'); await settle(page, 100);
    ok((await page.textContent('#calMsg')).includes('no school calendar'), 'Fill with no calendar says so');
    eq([await body(page, 'coming'), await stored(page)], ['', null], 'and does nothing: Coming up is empty and nothing is stored');
    eq((await sheet(page)).heads, [], 'the page shows no section yet');
    eq(page.__errs, [], 'no page errors');
    await page.context().close();
  }

  // ---- the calendar fills Coming up, and 032's key is untouched ----
  {
    const page = await open({ store: [[CAL_KEY, CAL], [KEY, docOf(issue([]))]] });
    ok(!(await page.textContent('#calMsg')).includes('no school calendar'), 'with a calendar the note does not say there is none');
    await page.selectOption('#spanSelect', '14');
    await page.click('#fillBtn'); await settle(page, 150);
    eq(await body(page, 'coming'), 'Wed, Sep 16 — Picture Day\nMon, Sep 21 — No school: Holiday', 'Fill writes Picture Day and the closed Monday, in order');
    ok((await page.textContent('#calMsg')).includes('2 dates'), 'and says how many');
    eq(await page.evaluate(k => localStorage.getItem(k), CAL_KEY), CAL, '032’s calendar is byte for byte as it was');
    eq((await sheet(page)).heads, ['Coming up'], 'the dates are on the page');
    eq(JSON.parse(await stored(page)).issues['2026-09-14'].sections[1].body.split('\n').length, 2, 'and saved');
    await page.selectOption('#spanSelect', '7');
    await page.click('#fillBtn'); await settle(page, 150);
    eq(await body(page, 'coming'), 'Wed, Sep 16 — Picture Day', '7 days asks first and replaces with Picture Day only');
    eq(page.__errs, [], 'no page errors');
    await page.context().close();
  }

  // ---- typing, the pane is the print, a reload ----
  {
    const page = await open();
    await page.fill('#titleInput', 'Room 12 News');
    await page.fill('#teacherInput', 'Ms. Rivera');
    await page.fill('.sec[data-id="week"] textarea', 'We started the cell unit.');
    await page.fill('.sec[data-id="homework"] textarea', '- Lab report due Friday\n- Read pages 40-44');
    await settle(page, 100);
    const s = await sheet(page);
    ok(s.pane && s.pane === s.area, 'the pane on screen is the sheet in #printArea, element for element');
    eq(s.heads, ['This week', 'Homework'], 'only sections with words are printed');
    eq(await page.$$eval('#printArea .nl-sec li', l => l.map(x => x.textContent)), ['Lab report due Friday', 'Read pages 40-44'], 'lines starting "- " are bullets');
    eq(await page.$eval('#paper', p => getComputedStyle(p).width), '816px', 'the pane’s sheet is Letter wide (8.5in), unscaled');
    eq(await page.evaluate(() => ['.nl-title', '.nl-sec h3', '.nl-sec p'].map(sel => {
      const f = el => { const c = getComputedStyle(el); return [c.fontSize, c.fontWeight, c.marginTop, c.marginBottom].join(' '); };
      return f(document.querySelector('#paper ' + sel)) === f(document.querySelector('#printArea ' + sel));
    })), [true, true, true], 'the pane’s title, headings and words are styled as on the sheet (no card rule leaks in)');
    ok(await page.evaluate(() => {
      const card = document.querySelector('.pane').getBoundingClientRect(), paper = document.getElementById('paper').getBoundingClientRect();
      return paper.left >= card.left && paper.right <= card.right && paper.width < 816;
    }), 'the scaled sheet sits inside its card');
    eq(await keysWritten(page), [KEY], 'one key is written, wnb:issues');
    const week = JSON.parse(await stored(page)).current;
    await page.reload({ waitUntil: 'load' }); await settle(page, 250);
    eq([await page.inputValue('#titleInput'), await page.inputValue('#teacherInput'), await body(page, 'week'), JSON.parse(await stored(page)).current],
      ['Room 12 News', 'Ms. Rivera', 'We started the cell unit.', week], 'a saved issue reloads');

    // a section off, then reorder
    await page.uncheck('.sec[data-id="homework"] input[type="checkbox"]'); await settle(page, 100);
    eq((await sheet(page)).heads, ['This week'], 'a section switched off leaves the page');
    await page.check('.sec[data-id="homework"] input[type="checkbox"]'); await settle(page, 100);
    await page.click('.sec[data-id="homework"] [data-act="up"]'); await settle(page, 50);
    await page.click('.sec[data-id="homework"] [data-act="up"]'); await settle(page, 50);
    await page.click('.sec[data-id="homework"] [data-act="up"]'); await settle(page, 100);
    eq(await page.$$eval('.sec', b => b.map(x => x.dataset.id)), ['homework', 'week', 'coming', 'reminders', 'shoutouts', 'contact'], 'Up moves a section to the top');
    eq((await sheet(page)).heads, ['Homework', 'This week'], 'and the page follows');
    ok(await page.$eval('.sec[data-id="homework"] [data-act="up"]', b => b.disabled), 'the top section’s Up is off');
    eq(page.__errs, [], 'no page errors');
    await page.context().close();
  }

  // ---- Start next week, Saved weeks ----
  {
    const page = await open({ store: [[KEY, docOf(USUAL)]] });
    await page.click('#nextWeekBtn'); await settle(page, 150);
    eq(await page.inputValue('#weekInput'), '2026-09-21', 'Start next week opens the next Monday');
    eq([await page.inputValue('#titleInput'), await page.inputValue('#classInput')], ['Room 12 News', '7th Grade Science'], 'with the same header');
    eq(await Promise.all(SECTIONS.map(id => body(page, id))), ['', '', '', '', '', USUAL.sections[5].body], 'every section empty but Contact');
    const d = JSON.parse(await stored(page));
    eq([Object.keys(d.issues).sort(), d.current], [['2026-09-14', '2026-09-21'], '2026-09-21'], 'both weeks are saved, the new one current');
    eq(await page.$$eval('#weekSelect option', o => o.map(x => x.value)), ['2026-09-21', '2026-09-14'], 'Saved weeks lists them, newest first');
    await page.selectOption('#weekSelect', '2026-09-14'); await settle(page, 150);
    eq(await body(page, 'week'), USUAL.sections[0].body, 'choosing last week opens it');
    eq(page.__errs, [], 'no page errors');
    await page.context().close();
  }

  // ---- Copy as text; a usual issue is one page ----
  {
    const page = await open({ store: [[KEY, docOf(USUAL)]] });
    await page.click('#copyBtn'); await settle(page, 100);
    const text = await page.evaluate(() => window.__copied);
    ok(text && text.startsWith('Room 12 News\n7th Grade Science · Ms. Rivera\nWeek of September 14, 2026\n'), 'Copy as text starts with the title, the class and the week');
    ok(text && text.includes('\nCOMING UP\nWed, Sep 16 — Picture Day\nMon, Sep 21 — No school: Holiday\n'), 'and has the headings and the dates');
    ok(text && text.includes('\n- Bring a signed lab safety contract\n'), 'and the bullets as "- " lines');
    ok((await page.textContent('#topMsg')).includes('Copied'), 'and says it copied');
    const s = await sheet(page);
    eq([s.over, s.scale], ['0', '1'], 'the usual issue fits one page at full size');
    ok(s.msg === 'Fits on one page.', 'and says so');
    await page.click('#printBtn'); await settle(page, 100);
    eq(await page.evaluate(() => window.__printCalls), 1, 'Print prints once');
    const pdf = await pdfOf(page);
    eq(pdfPages(pdf), 1, 'the usual issue is ONE page in Chromium’s PDF');
    eq(mediaBoxes(pdf), ['/MediaBox [0 0 612 792]'], 'on portrait Letter');
    for (const dark of [false, true]) {
      const p2 = dark ? await open({ store: [[KEY, docOf(USUAL)]], dark: true }) : page;
      const v = await a11yScan(p2, { impact: 'serious' });
      eq(v.map(x => x.id), [], `axe finds nothing serious (${dark ? 'dark' : 'light'})`);
      if (dark) {
        eq(await p2.$eval('#paper', p => [getComputedStyle(p).backgroundColor, getComputedStyle(p.querySelector('.nl-letter')).color]), ['rgb(255, 255, 255)', 'rgb(17, 17, 17)'], 'in dark the page is still white paper with black type');
        await p2.context().close();
      }
    }
    eq(page.__errs, [], 'no page errors');
    await page.context().close();
  }

  // ---- a long issue warns, prints on more than one page, clips nothing ----
  {
    const page = await open({ store: [[KEY, docOf(LONG)]] });
    const s = await sheet(page);
    eq([s.over, s.scale], ['1', '0.82'], 'a long issue steps the type down to 82% and still runs over');
    ok(/runs past one page: it will print on \d pages/.test(s.msg), 'and says it runs past one page (' + s.msg + ')');
    ok(await page.$eval('#fitMsg', m => m.classList.contains('over')), 'as a warning');
    ok(await page.isVisible('.nl-break'), 'the pane marks where page 2 starts');
    eq(s.heads.length, 8, 'every section is on the sheet');
    const pdf = await pdfOf(page);
    ok(pdfPages(pdf) >= 2, `it prints on ${pdfPages(pdf)} pages, not clipped to one`);
    eq(await page.evaluate(() => {
      const a = document.querySelector('#printArea .nl-letter');
      return [getComputedStyle(a).overflow, getComputedStyle(a).maxHeight, getComputedStyle(document.getElementById('printArea')).overflow];
    }), ['visible', 'none', 'visible'], 'no box of the sheet hides what runs over');
    // turning sections off brings it back to one page
    for (const id of ['s1', 's2', 'shoutouts', 'reminders', 'homework']) {
      await page.uncheck(`.sec[data-id="${id}"] input[type="checkbox"]`); await settle(page, 60);
    }
    const s2 = await sheet(page);
    eq(s2.over, '0', 'with five sections off it fits again');
    ok(/^Fits on one page/.test(s2.msg), 'and says so (' + s2.msg + ')');
    eq(pdfPages(await pdfOf(page)), 1, 'and prints on one page');
    eq(page.__errs, [], 'no page errors');
    await page.context().close();
  }
} catch (e) {
  failed++; console.log('  FAIL threw: ' + (e && e.stack || e));
} finally {
  await browser.close();
  server.close();
}
console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
