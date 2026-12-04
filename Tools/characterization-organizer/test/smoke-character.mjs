// smoke-character.mjs — the page of 105 Characterization Organizer (E21), driven in Chromium.
//
//   node Tools/characterization-organizer/test/smoke-character.mjs   (npm run test:characterization)
//
// Pins: a first visit (one empty character, the sample bar); the sample loads and clears; the STEAL chart, a
// trait clicked in from the bank (and off again), an own trait and the change tracker all survive a reload,
// in the chz: keys only; six characters and no seventh, with arrow keys on the tabs; Present shows one
// character at a time and steps with the arrows; the blank chart and the blank tracker are each ONE portrait
// Letter page in Chromium's PDF; the filled charts print one sheet per character; Ctrl+P with no button
// prints the filled charts; a ?character= link round-trips as a new organizer, never over one, and its text
// stays text; a junk link is refused; axe finds nothing serious, light and dark. print() is stubbed.
//
// Port 8821. Exits 1 on any failure.
import { serve, launch, prepPage, settle, a11yScan } from '../../board-check/harness.mjs';

const PORT = 8821;
const BASE = `http://127.0.0.1:${PORT}`;
const URL = `${BASE}/Tools/105-characterization-organizer.html`;

let passed = 0, failed = 0;
const ok = (c, m) => { if (c) { passed++; return true; } failed++; console.log('  FAIL ' + m); return false; };
const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), `${m} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);
const pdfPages = buf => (buf.toString('latin1').match(/\/Type\s*\/Page[^s]/g) || []).length;
const mediaBoxes = buf => [...new Set((buf.toString('latin1').match(/\/MediaBox\s*\[[^\]]*\]/g) || []).map(s => s.replace(/\s+/g, ' ')))];

const server = await serve(PORT);
const browser = await launch();

async function open(opts = {}) {
  const page = await prepPage(browser, BASE, { width: 1280, height: 900 });
  page.on('dialog', d => d.accept());
  await page.addInitScript(([dark, pairs]) => {
    window.__printCalls = 0; window.print = () => { window.__printCalls++; };
    if (dark) localStorage.setItem('gvb-a11y-prefs', JSON.stringify({ theme: 'dark' }));
    (pairs || []).forEach(([k, v]) => { if (localStorage.getItem(k) === null) localStorage.setItem(k, v); });
  }, [!!opts.dark, opts.store || null]);
  await page.goto(opts.url || URL, { waitUntil: 'load' });
  await settle(page, 200);
  return page;
}
async function press(page, sel) { await page.click(sel.startsWith('#') || sel.startsWith('[') || sel.includes(' ') ? sel : '#' + sel); await settle(page, 100); }
const sheets = page => page.evaluate(() => [...document.querySelectorAll('#printArea .chz-sheet')].map(s => ({
  title: (s.querySelector('h3') || {}).textContent || '',
  rows: [...s.querySelectorAll('tbody tr')].map(tr => [...tr.children].map(td => td.textContent.trim())),
  text: s.textContent,
})));
const pdfOf = async page => { await page.emulateMedia({ media: null }); return page.pdf({ preferCSSPageSize: true, printBackground: false }); };
const tabs = page => page.$$eval('[role="tab"]', t => t.map(x => [x.textContent, x.getAttribute('aria-selected')]));
const store = doc => [['chz:list', JSON.stringify([doc.name])], ['chz:current', doc.name], ['chz:data:' + doc.name, JSON.stringify(doc)]];

try {
  console.log('105 Characterization Organizer: first visit, sample, STEAL, traits, tracker, six characters, Present, prints, share, a11y');

  // ---- a first visit, the sample ----
  {
    const page = await open();
    eq(await tabs(page), [['Character 1', 'true']], 'a first visit has one empty character');
    ok(await page.isVisible('[data-sample-bar] button:has-text("Load a sample character")'), 'the sample bar offers the sample');
    eq(await page.$$eval('#traitBank li', l => l.length), 60, 'the bank shows sixty traits');
    eq(await page.$$eval('#traitBank h3', h => h.map(x => x.textContent)), ['Positive', 'Negative', 'Mixed (can help or hurt)'], 'in three tones');
    await press(page, '[data-sample-bar] button:has-text("Load a sample character")');
    eq(await tabs(page), [['Odessa', 'true'], ['Mr. Pell', 'false']], 'the sample brings two invented characters');
    ok((await page.$eval('#steal-actions', t => t.value)).includes('flint'), 'with a STEAL chart filled in');
    eq(await page.$$eval('#trackRows tr', r => r.length), 3, 'and three change rows');
    eq(await page.$$eval('#traitBank button[aria-pressed="true"]', b => b.map(x => x.dataset.word).sort()), ['courageous', 'determined', 'reserved', 'responsible'], 'its traits are pressed in the bank');
    await press(page, '[data-sample-bar] button:has-text("Clear sample")');
    eq([await tabs(page), await page.$eval('#steal-actions', t => t.value), await page.$eval('#titleInput', i => i.value)], [[['Character 1', 'true']], '', ''], 'Clear sample empties it again');
    eq(page.__errs, [], 'no page errors');
    await page.context().close();
  }

  // ---- STEAL, traits, tracker survive a reload, in chz: keys only ----
  {
    const page = await open();
    await page.fill('#titleInput', 'A made-up novel');
    await page.fill('#charName', 'Rafe');
    await page.fill('#steal-speech', 'He says little.');
    await page.fill('#steal-looks', 'A green scarf.');
    await press(page, '#traitBank button[data-word="loyal"]');
    await press(page, '#traitBank button[data-word="stubborn"]');
    await press(page, '#traitBank button[data-word="stubborn"]');
    await page.fill('#ownTrait', 'Witty'); await page.press('#ownTrait', 'Enter'); await settle(page, 50);
    await page.fill('#startText', 'Quiet at first.');
    await press(page, 'addChangeBtn');
    await page.fill('#chg0-label', 'Ch. 1 to 3'); await page.fill('#chg0-note', 'Speaks up.'); await page.fill('#chg0-evidence', '"No," he said.'); await page.fill('#chg0-page', '12');
    await page.fill('#endText', 'Brave by the end.');
    await settle(page, 50);
    await page.reload({ waitUntil: 'load' }); await settle(page, 200);
    eq([await page.$eval('#titleInput', i => i.value), await page.$eval('#charName', i => i.value), await page.$eval('#steal-speech', i => i.value), await page.$eval('#steal-looks', i => i.value)],
      ['A made-up novel', 'Rafe', 'He says little.', 'A green scarf.'], 'the book, the name and the STEAL chart come back after a reload');
    eq(await page.$$eval('#chosenTraits button', b => b.map(x => x.textContent)), ['loyal ×', 'Witty ×'], 'a bank trait (clicked twice is off again) and an own trait come back');
    eq([await page.$eval('#chg0-label', i => i.value), await page.$eval('#chg0-page', i => i.value), await page.$eval('#startText', i => i.value), await page.$eval('#endText', i => i.value)],
      ['Ch. 1 to 3', '12', 'Quiet at first.', 'Brave by the end.'], 'the tracker and its two summaries come back');
    await press(page, '#chosenTraits button[aria-label="Remove loyal"]');
    eq(await page.$eval('#traitBank button[data-word="loyal"]', b => b.getAttribute('aria-pressed')), 'false', 'removing a chosen trait unpresses it in the bank');
    const keys = await page.evaluate(() => Object.keys(localStorage).filter(k => k !== 'gvb-a11y-prefs').sort());
    ok(keys.length && keys.every(k => /^chz:(list|current|data:.+)$/.test(k)), 'the page stores only chz: keys (' + keys.join(', ') + ')');

    // ---- six characters, no seventh, arrow keys on the tabs ----
    for (let i = 2; i <= 6; i++) { await press(page, 'addCharBtn'); await page.fill('#charName', 'Person ' + i); }
    await settle(page, 50);
    eq((await tabs(page)).map(t => t[0]), ['Rafe', 'Person 2', 'Person 3', 'Person 4', 'Person 5', 'Person 6'], 'six characters on six tabs');
    ok(await page.$eval('#addCharBtn', b => b.disabled), 'and no seventh');
    eq(await page.$eval('#countHint', h => h.textContent), '(6 of 6)', 'the count says so');
    await page.focus('#tab5'); await page.keyboard.press('ArrowRight'); await settle(page, 50);
    eq([await page.evaluate(() => document.activeElement.id), await page.$eval('#charName', i => i.value)], ['tab0', 'Rafe'], 'ArrowRight wraps from the last tab to the first');
    await page.keyboard.press('ArrowLeft'); await settle(page, 50);
    await page.fill('#steal-actions', 'Runs.');
    await press(page, 'tab0');
    eq(await page.$eval('#steal-actions', i => i.value), '', 'each character keeps its own chart');
    await page.reload({ waitUntil: 'load' }); await settle(page, 200);
    eq((await tabs(page)).length, 6, 'six characters survive a reload');

    // ---- Present: one character at a time ----
    await press(page, 'tab2');
    await press(page, 'presentBtn');
    ok(await page.$eval('#presentStage', s => s.classList.contains('active')), 'Present opens');
    eq([await page.$eval('.present-title', h => h.textContent), await page.$$eval('.present-title', h => h.length), await page.$$eval('.present-letter', l => l.length)], ['Person 3', 1, 5], 'it shows one character, the one on screen, with its five STEAL rows');
    await page.keyboard.press('ArrowRight'); await settle(page, 50);
    eq(await page.$eval('.present-title', h => h.textContent), 'Person 4', 'ArrowRight steps to the next character');
    await press(page, 'presentPrevBtn'); await press(page, 'presentPrevBtn'); await press(page, 'presentPrevBtn');
    eq([await page.$eval('.present-title', h => h.textContent), await page.$eval('#presentPrevBtn', b => b.disabled)], ['Rafe', true], 'Previous stops at the first');
    ok(/Speaks|He says little/.test(await page.$eval('#presentContent', c => c.textContent)), 'with its own chart');
    await press(page, 'presentExitBtn');
    ok(!(await page.$eval('#presentStage', s => s.classList.contains('active'))), 'Exit closes it');

    // ---- prints: filled = a sheet per character; tracker ----
    await press(page, 'printFilledBtn');
    const f = await sheets(page);
    eq([f.length, f[0].title, f[5].title, await page.evaluate(() => window.__printCalls)], [6, 'Rafe', 'Person 6', 1], 'the filled charts: one sheet per character, and it prints');
    ok(f[0].text.includes('He says little.') && f[0].text.includes('Witty') && f[0].text.includes('Brave by the end.'), 'the filled chart carries the STEAL text, traits and summaries');
    await press(page, 'tab0');
    await press(page, 'printTrackBtn');
    const t = await sheets(page);
    eq([t.length, t[0].rows], [1, [['Ch. 1 to 3', 'Speaks up.', '"No," he said.', '12']]], 'the tracker prints this character\'s rows');
    await page.evaluate(() => { window.dispatchEvent(new Event('afterprint')); document.getElementById('printArea').textContent = ''; window.dispatchEvent(new Event('beforeprint')); });
    eq((await sheets(page)).length, 6, 'Ctrl+P with no button pressed prints the filled charts');
    eq(page.__errs, [], 'no page errors');
    eq(page.__blocked, [], 'no offsite requests');
    await page.context().close();
  }

  // ---- blanks are one portrait Letter page each ----
  {
    const page = await open({ store: store({ name: 'Long', title: 'A made-up book with a very long title that runs on and on for a while to wrap', characters: [{ name: 'Someone' }] }) });
    await press(page, 'printBlankBtn');
    const b = await sheets(page);
    eq([b.length, b[0].rows.length, b[0].rows.map(r => r[0]).join(' ')], [1, 5, 'SSpeech TThoughts EEffect on others AActions LLooks'], 'the blank chart: one sheet, the five STEAL rows');
    ok(b[0].rows.every(r => r[2] === '' && r[3] === ''), 'with the evidence and meaning columns empty');
    let pdf = await pdfOf(page);
    eq([pdfPages(pdf), mediaBoxes(pdf)], [1, ['/MediaBox [0 0 612 792]']], 'Chromium\'s PDF of the blank chart is one portrait Letter page');
    await page.emulateMedia({ media: 'screen' });
    await press(page, 'printTrackBtn');
    const tr = await sheets(page);
    eq([tr[0].rows.length, tr[0].rows.every(r => r.every(c => c === ''))], [8, true], 'with no rows, the tracker is eight empty rows');
    pdf = await pdfOf(page);
    eq(pdfPages(pdf), 1, 'and one page');
    await page.context().close();
  }

  // ---- share: a ?character= link round-trips as a new organizer ----
  {
    const page = await open();
    await press(page, '[data-sample-bar] button:has-text("Load a sample character")');
    const link = await page.evaluate(() => {
      const d = JSON.parse(localStorage.getItem('chz:data:' + localStorage.getItem('chz:current')));
      d.characters[0].name = '<img src=x onerror="window.__xss=1">Odessa';
      return StateLink.buildShareUrl('character', d, { base: location.href.split('?')[0] });
    });
    await page.context().close();
    const p2 = await open({ url: link, store: store({ name: 'New organizer', title: 'Mine', characters: [{ name: 'Mine' }] }) });
    eq(await p2.$eval('#projName', i => i.value), 'New organizer (2)', 'an arrival is saved under a free name, never over an organizer with its name');
    eq((await tabs(p2)).map(t => t[0]), ['<img src=x onerror="window.__xss=1">Odessa', 'Mr. Pell'], 'both characters came through, and a name from a link is text');
    eq(await p2.$$eval('#trackRows tr', r => r.length), 3, 'with the tracker');
    await press(p2, 'printFilledBtn');
    await press(p2, 'presentBtn');
    eq([await p2.evaluate(() => window.__xss || 0), await p2.$$eval('#printArea img, #presentContent img, [role="tab"] img', i => i.length)], [0, 0], 'and stays text on the sheet, on Present and on the tab');
    await press(p2, 'presentExitBtn');
    ok(!/[?&]character=/.test(p2.url()), 'the link parameter is taken off the address');
    await p2.selectOption('#projSwitch', 'New organizer'); await settle(p2, 100);
    eq(await p2.$eval('#titleInput', i => i.value), 'Mine', 'the organizer already here is unchanged');
    await p2.context().close();
    const p3 = await open({ url: URL + '?character=not-a-real-link' });
    ok((await p3.$eval('#note', n => n.textContent)).length > 0 && await p3.$eval('#note', n => n.classList.contains('error')), 'a junk link is refused with a message');
    eq(await p3.evaluate(() => Object.keys(localStorage).filter(k => k.startsWith('chz:data:')).length), 0, 'and saves nothing');
    await p3.context().close();
  }

  // ---- axe, light and dark, with the sample and meanings shown; and on Present ----
  for (const dark of [false, true]) {
    const page = await open({ dark });
    await press(page, '[data-sample-bar] button:has-text("Load a sample character")');
    await page.check('#showMeanings');
    let v = await a11yScan(page, { impact: 'serious' });
    eq(v.map(x => x.id), [], `axe finds nothing serious (${dark ? 'dark' : 'light'})`);
    await press(page, 'presentBtn');
    v = await a11yScan(page, { impact: 'serious' });
    eq(v.map(x => x.id), [], `nor on Present (${dark ? 'dark' : 'light'})`);
    await page.context().close();
  }
} catch (e) {
  failed++; console.log('  FAIL threw: ' + (e && e.stack || e));
} finally {
  await browser.close();
  server.close();
}
console.log(`${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
