// smoke-meter.mjs — 112 Poetry Toolkit, WE14 (AI-484): the Meter card, the Present meter view, the marked print and the six new forms.
//
//   node Tools/poetry-toolkit/test/smoke-meter.mjs
//   FONTCONFIG_FILE=~/.cache/selector-scratch/op/dejavu-fonts.conf node ...   (CI renders with DejaVu Sans only: run it both ways)
//
// Pins: a first visit has no Meter chips, no Undo, no Clear, no marked-poem print and no Meter view in Present (a control
// is shown only when there is something for it); a line is marked by keyboard (S, U, arrows, Backspace) and by click, each
// chip is a button named "word 3, syllable 2: stressed" with its state as a mark (/ or ∪) as well as colour, 44 px square;
// Longfellow's "Tell me not in mournful numbers" (public domain, 1838) marked / x / x / x / x is named trochaic tetrameter
// and "Life is but an empty dream" / x / x / x / is too (the short last foot is allowed); a line with unmarked syllables
// has no name, only how many are left; Undo, Clear all, Clear this line; the marks survive a reload, a poem with none saves
// with no `stresses` key; editing one line keeps the others' marks, editing a word drops only that word's, changing a
// word's count unmarks only that word and putting it back brings its marks back; Present: a Meter view shows one line, its
// marks above its syllables and its name, every visible piece of text 24 px or more and the whole view inside the window
// at 1280x720 and 1024x768 with a 16-syllable line; the poem view of a 19-line villanelle fits the same windows; the marked
// poem and the filled sheet print the marks and are one page; the six new forms (tanka, diamante by words, villanelle with
// its refrain check, ballad stanza, ode, blank verse) say what they are, count what they should, and a changed refrain is
// named but never called wrong; nothing scrolls sideways at 360 px; every added piece of text stays inside its box at
// 1280x720, 1920x1080, 1024x768 and 360 px; axe finds nothing serious. print() is stubbed.
// Port 11330. Exits 1 on any failure.
import { serve, launch, prepPage, settle, a11yScan } from '../../board-check/harness.mjs';

const PORT = 11330;
const BASE = `http://127.0.0.1:${PORT}`;
const URL = `${BASE}/Tools/112-poetry-toolkit.html`;

let passed = 0, failed = 0;
const ok = (c, m) => { if (c) { passed++; return true; } failed++; console.log('  FAIL ' + m); return false; };
const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), `${m} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);
const pdfPages = buf => (buf.toString('latin1').match(/\/Type\s*\/Page[^s]/g) || []).length;

const server = await serve(PORT);
const browser = await launch();

async function open(opts = {}) {
  const page = await prepPage(browser, BASE, opts.viewport || { width: 1280, height: 900 });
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
async function setPoem(page, form, title, lines) {
  await page.selectOption('#formSelect', form);
  await page.fill('#titleInput', title);
  await page.fill('#linesInput', lines.join('\n'));
  await settle(page, 80);
}
const names = page => page.$$eval('#meterList .mt-line', ls => ls.map(l => l.querySelector('.mt-name').textContent));
const pdfOf = async page => { await page.emulateMedia({ media: null }); const b = await page.pdf({ preferCSSPageSize: true, printBackground: false }); await page.emulateMedia({ media: 'screen' }); return b; };
async function keys(page, s) { for (const k of s) { await page.keyboard.press(k); } await settle(page, 60); }
const LONGFELLOW = ['Tell me not in mournful numbers', 'Life is but an empty dream'];   // "A Psalm of Life", 1838, public domain
const SIXTEEN = 'Seventeen wanderers carried yellow lanterns slowly through the evening';  // 18 or 19 syllables: longer than the 16 the spec asks for
/* The smallest font among the visible pieces of text under `sel`, and any piece or box that leaves the window. */
const fontsIn = (page, sel) => page.evaluate(s => {
  const root = document.querySelector(s), out = { min: 999, small: [], outside: [] };
  const vw = innerWidth, vh = innerHeight;
  root.querySelectorAll('*').forEach(e => {
    const own = [...e.childNodes].some(n => n.nodeType === 3 && n.textContent.trim());
    const r = e.getBoundingClientRect();
    if (!own || !r.width || !r.height) return;
    const fs = parseFloat(getComputedStyle(e).fontSize);
    out.min = Math.min(out.min, fs);
    if (fs < 23.99) out.small.push(e.className + ':' + fs);
    if (r.right > vw + 1 || r.bottom > vh + 1 || r.left < -1 || r.top < -1) out.outside.push(e.className + ' ' + [r.left, r.top, r.right, r.bottom].map(Math.round));
  });
  const st = root.closest('#presentStage') || root;
  out.fits = st.scrollHeight <= st.clientHeight + 1 && st.scrollWidth <= st.clientWidth + 1;
  out.wide = [...st.querySelectorAll('*')].filter(e => e.getBoundingClientRect().right > st.clientWidth + 1).slice(0, 3).map(e => e.className + ' ' + Math.round(e.getBoundingClientRect().right));
  out.dims = [st.scrollHeight, st.clientHeight, st.scrollWidth, st.clientWidth];
  return out;
}, sel);
/* Every text-bearing descendant of each `box` stays inside it. */
const containedIn = (page, boxSel) => page.evaluate(s => {
  const bad = [];
  document.querySelectorAll(s).forEach(b => {
    const br = b.getBoundingClientRect();
    b.querySelectorAll('*').forEach(e => {
      const r = e.getBoundingClientRect();
      if (r.width && (r.right > br.right + 1 || r.left < br.left - 1)) bad.push((e.className || e.tagName) + ' ' + Math.round(r.right) + '>' + Math.round(br.right));
    });
  });
  return bad.slice(0, 5);
}, boxSel);

try {
  console.log('112 Poetry Toolkit: Meter card, Present meter view, marked print, six new forms');

  // ---- a first visit: nothing to mark, so no control for marks ----
  {
    const page = await open();
    eq([await page.$$eval('.mt-chip', c => c.length), await page.isVisible('#meterEmpty')], [0, true], 'a first visit has no chips and says to type a poem');
    eq([await page.isHidden('#undoMarksBtn'), await page.isHidden('#clearMarksBtn'), await page.$eval('#printMarks', c => c.disabled),
      await page.$eval('#printMarkedBtn', b => b.disabled), await page.$eval('#previewMarkedBtn', b => b.disabled)], [true, true, true, true, true], 'no Undo, no Clear, the marked print and its checkbox are off');
    ok(/Mark some syllables/.test(await page.$eval('#markedHint', p => p.textContent)), 'and the marked print says why');
    await page.click('#presentBtn'); await settle(page, 100);
    ok(await page.isHidden('#presentViewBtn'), 'Present offers no Meter view with nothing marked');
    await page.click('#presentExitBtn');
    eq(page.__errs, [], 'no page errors');
    await page.context().close();
  }

  // ---- marking: the keyboard, the click, the names ----
  {
    const page = await open();
    await setPoem(page, 'free', 'A Psalm of Life', LONGFELLOW);
    eq(await page.$$eval('#meterList .mt-line:first-child .mt-chip', c => c.length), 8, 'line 1 has a chip per syllable (8)');
    eq(await page.$$eval('.mt-chip[tabindex="0"]', c => c.length), 1, 'the chips share one tab stop');
    eq(await page.$eval('.mt-chip', c => c.getAttribute('aria-label')), 'word 1, syllable 1: not marked yet', 'a chip is named by its word and syllable and its state');
    eq((await names(page)), ['8 syllables left to mark (nothing marked yet)', '7 syllables left to mark (nothing marked yet)'], 'with nothing marked a line has no name, only how many are left');
    await page.focus('.mt-chip[tabindex="0"]');
    await keys(page, 'sus');
    eq(await names(page), ['5 syllables left to mark', '7 syllables left to mark (nothing marked yet)'], 'three marked: five left, still no name');
    eq(await page.$eval('#meterList .mt-line:first-child .mt-chip:nth-of-type(1)', c => [c.textContent, c.dataset.mark]), ['/', '/'], 'a stressed chip shows /');
    const sizes = await page.$$eval('.mt-chip', cs => cs.map(c => { const r = c.getBoundingClientRect(); return Math.min(r.width, r.height); }));
    ok(Math.min(...sizes) >= 43.9, 'every chip is at least 44 px square (' + Math.min(...sizes) + ')');
    await keys(page, 'ususu');   // the rest of line 1: / x / x / x / x
    eq((await names(page))[0], 'trochaic tetrameter', 'Longfellow line 1 marked / x / x / x / x is trochaic tetrameter');
    ok((await page.$eval('#meterList .mt-line:first-child .mt-feet', p => p.textContent)).includes('/ ∪'.replace(' ', '')) , 'with its feet shown in marks');
    // line 2 by arrow keys: ArrowDown from line 1 chip 1 lands on line 2 chip 1
    await page.focus('#meterList .mt-line:first-child .mt-chip');
    await page.keyboard.press('ArrowDown'); await settle(page, 40);
    eq(await page.evaluate(() => document.activeElement.getAttribute('aria-label')), 'word 1, syllable 1: not marked yet', 'ArrowDown moves to the same place on the next line');
    await keys(page, 'susususs'.slice(0, 7).replace(/s$/, 's'));   // s u s u s u s -> / x / x / x /
    eq((await names(page))[1], 'trochaic tetrameter', '"Life is but an empty dream" marked / x / x / x / is trochaic tetrameter: the short last foot is allowed');
    ok(/catalexis/.test(await page.$eval('#meterList .mt-line:nth-child(2) .mt-notes', p => p.textContent)), 'and says why');
    ok(/All 2 lines are trochaic tetrameter/.test(await page.$eval('#meterSummary', p => p.textContent)), 'the summary names the poem');
    // arrows, Home, End, Backspace
    await page.focus('#meterList .mt-line:first-child .mt-chip');
    await page.keyboard.press('End'); await settle(page, 30);
    eq(await page.evaluate(() => document.activeElement.getAttribute('aria-label')), 'word 6, syllable 2: unstressed', 'End goes to the last chip of the line, named with its state');
    await page.keyboard.press('Backspace'); await settle(page, 60);
    eq((await names(page))[0], '1 syllable left to mark', 'Backspace clears a mark; one is left; no name');
    await page.keyboard.press('ArrowLeft'); await page.keyboard.press('Home'); await settle(page, 30);
    eq(await page.evaluate(() => document.activeElement.getAttribute('aria-label')), 'word 1, syllable 1: stressed', 'Home goes to the first chip');
    // a click steps unmarked -> stressed -> unstressed -> unmarked
    const lastChip = '#meterList .mt-line:first-child .mt-word:last-child .mt-chip:last-child';
    await page.click(lastChip); await page.click(lastChip);
    await settle(page, 40);
    eq((await names(page))[0], 'trochaic tetrameter', 'two clicks on the last chip (unmarked, stressed, unstressed) set it unstressed');
    // undo / clear
    ok(await page.isVisible('#undoMarksBtn') && await page.isVisible('#clearMarksBtn'), 'Undo and Clear appear once something is marked');
    await page.click('#undoMarksBtn'); await page.click('#undoMarksBtn'); await settle(page, 60);
    eq((await names(page))[0], '1 syllable left to mark', 'Undo takes the last changes back, one at a time');
    await page.click('#meterList .mt-line:first-child .mt-clear'); await settle(page, 60);
    eq((await names(page))[0], '8 syllables left to mark (nothing marked yet)', 'Clear marks on this line empties only that line');
    eq((await names(page))[1], 'trochaic tetrameter', 'and leaves the other');
    await page.click('#undoMarksBtn'); await settle(page, 60);
    eq((await names(page))[0], '1 syllable left to mark', 'Undo brings the line back');
    await page.click('#clearMarksBtn'); await settle(page, 60);
    eq([(await names(page))[1], await page.isHidden('#clearMarksBtn')], ['7 syllables left to mark (nothing marked yet)', true], 'Clear all marks empties the poem and the button goes');
    await page.click('#undoMarksBtn'); await settle(page, 60);
    eq((await names(page))[1], 'trochaic tetrameter', 'and even that can be undone');
    eq(page.__errs, [], 'no page errors');
    await page.context().close();
  }

  // ---- saving, editing, counts ----
  {
    const page = await open();
    await setPoem(page, 'free', 'A Psalm of Life', LONGFELLOW);
    const rec0 = await page.evaluate(() => JSON.parse(localStorage.getItem('pt:data:New poem')));
    eq('stresses' in rec0, false, 'a poem with no marks is saved with no `stresses` key');
    await page.focus('.mt-chip[tabindex="0"]');
    await keys(page, 'susususu');
    const rec = await page.evaluate(() => JSON.parse(localStorage.getItem('pt:data:New poem')));
    eq([rec.lines, Object.keys(rec).sort()], [LONGFELLOW, ['analysis', 'form', 'lines', 'overrides', 'stresses', 'title']], 'with marks the record gains `stresses` only; the lines are as typed');
    await page.reload({ waitUntil: 'load' }); await settle(page, 200);
    eq((await names(page))[0], 'trochaic tetrameter', 'the marks survive a reload');
    // edit line 2: line 1 keeps its marks
    await page.fill('#linesInput', LONGFELLOW[0] + '\nLife is not an empty dream');
    await settle(page, 80);
    eq((await names(page))[0], 'trochaic tetrameter', 'editing one line keeps the marks of the other');
    // edit one WORD of line 1: only that word's marks go
    await page.fill('#linesInput', 'Tell me not in mournful NUMBER\nLife is not an empty dream');
    await settle(page, 80);
    eq(await page.$$eval('#meterList .mt-line:first-child .mt-chip', cs => cs.map(c => c.dataset.mark).join('')), '/x/x/x..', 'editing a word drops only its marks (' + '/x/x/x..' + ')');
    ok(/syllables? left to mark/.test((await names(page))[0]), 'so the line has no name until it is marked again');
    await page.fill('#linesInput', LONGFELLOW.join('\n'));
    await settle(page, 80);
    eq((await names(page))[0].startsWith('2 syllables left'), true, 'typing the word back does not bring a dropped mark back (the words that stayed kept theirs)');
    await page.focus('#meterList .mt-line:first-child .mt-chip[aria-label="word 6, syllable 1: not marked yet"]');
    await keys(page, 'su');
    eq((await names(page))[0], 'trochaic tetrameter', 'mark the two again and the line is named');
    // a word's count changed beside its chips
    await page.click('#meterList .mt-wordbtn[data-key="mournful"]'); await settle(page, 100);
    ok(await page.$eval('#countDialog', d => d.open), 'a click on the word opens its count dialog');
    await page.click('#countChoices button:has-text("3")'); await settle(page, 100);
    eq(await page.$$eval('#meterList .mt-line:first-child .mt-chip', cs => cs.map(c => c.dataset.mark).join('')), '/x/x...' + '/x', 'the changed word shows unmarked (3 chips); the marks on the other words stay');
    ok(await page.evaluate(() => document.activeElement.classList.contains('mt-wordbtn')), 'and focus is back on that word');
    eq((await names(page))[0], '3 syllables left to mark', 'the line has no name, only what is left');
    await page.click('#meterList .mt-wordbtn[data-key="mournful"]'); await settle(page, 80);
    await page.click('#countResetBtn'); await settle(page, 100);
    eq((await names(page))[0], 'trochaic tetrameter', 'putting the count back brings the marks back');
    eq(page.__errs, [], 'no page errors');
    await page.context().close();
  }

  // ---- Present: the Meter view, one line at a time ----
  for (const vp of [{ width: 1280, height: 720 }, { width: 1024, height: 768 }]) {
    const tag = vp.width + 'x' + vp.height;
    const lines = [SIXTEEN, 'The harbour lights came on', 'and one by one the boats'];
    const page = await open({ viewport: vp });
    await setPoem(page, 'free', 'Lanterns', lines);
    // mark the long line fully (every syllable stressed/unstressed alternately x/) and the second line partly
    const n1 = await page.$$eval('#meterList .mt-line:first-child .mt-chip', c => c.length);
    await page.focus('.mt-chip[tabindex="0"]');
    await keys(page, 'us'.repeat(Math.ceil(n1 / 2)).slice(0, n1));
    await page.click('#meterList .mt-line:nth-child(2) .mt-chip'); await settle(page, 40);
    await page.click('#presentBtn'); await settle(page, 200);
    ok(await page.isVisible('#presentViewBtn'), `[${tag}] Present offers the Meter view once something is marked`);
    ok((await page.$eval('#presentViewBtn', b => b.textContent)) === 'Meter view', `[${tag}] named for what it switches to`);
    let f = await fontsIn(page, '#presentStage');
    ok(f.small.length === 0 && f.outside.length === 0, `[${tag}] poem view: all text 24 px or more and inside the window (${f.small.slice(0, 3)} ${f.outside.slice(0, 2)})`);
    await page.click('#presentViewBtn'); await settle(page, 150);
    eq(await page.$$eval('.pm-line', l => l.length), 1, `[${tag}] the Meter view shows one line`);
    ok((await page.$eval('.pm-count, .present-sub', p => p.textContent)).includes('line 1 of 3'), `[${tag}] and says which`);
    eq(await page.$$eval('.pm-line .pm-m', m => m.length), 9, `[${tag}] with the marks above each word`);
    f = await fontsIn(page, '#presentStage');
    ok(f.small.length === 0, `[${tag}] Meter view: the line, its marks and its name are all 24 px or more (${f.small.slice(0, 3)}; min ${f.min})`);
    ok(f.fits && f.outside.length === 0, `[${tag}] and the whole view is inside the window with no scrolling (${JSON.stringify(f.dims)} ${f.outside.slice(0, 2)} ${f.wide})`);
    const nm = await page.$eval('.pm-name', p => [p.textContent, parseFloat(getComputedStyle(p).fontSize)]);
    ok(nm[1] >= 24 && nm[0].length > 3, `[${tag}] the name is large (${nm[1]}px: "${nm[0]}")`);
    await page.keyboard.press('ArrowRight'); await settle(page, 100);
    ok((await page.$eval('.present-sub', p => p.textContent)).includes('line 2 of 3'), `[${tag}] the right arrow shows the next line`);
    ok(/left to mark/.test(await page.$eval('.pm-name', p => p.textContent)), `[${tag}] a line not fully marked shows how many are left, no name`);
    await page.click('#presentNextBtn'); await settle(page, 100);
    ok(await page.$eval('#presentNextBtn', b => b.disabled), `[${tag}] Next line is off on the last line`);
    f = await fontsIn(page, '#presentStage');
    ok(f.small.length === 0 && f.fits, `[${tag}] the last line fits too`);
    await page.click('#presentExitBtn'); await settle(page, 100);
    eq(page.__errs, [], `[${tag}] no page errors`);
    await page.context().close();
  }

  // ---- the marked poem on paper ----
  {
    const page = await open();
    await setPoem(page, 'free', 'A Psalm of Life', LONGFELLOW);
    await page.focus('.mt-chip[tabindex="0"]');
    await keys(page, 'susususu');
    ok(await page.$eval('#printMarkedBtn', b => !b.disabled) && await page.$eval('#printMarks', c => !c.disabled), 'with marks the marked print and its checkbox come on');
    await page.click('#printMarkedBtn'); await settle(page, 100);
    let t = await page.evaluate(() => { const s = document.querySelector('#printArea .pt-sheet.marked'); return s ? { h: s.querySelector('h3').textContent, marks: [...s.querySelectorAll('.pwm')].map(x => x.textContent).join('|'), names: [...s.querySelectorAll('.pn')].map(x => x.textContent) } : null; });
    eq([t.h, t.names], ['A Psalm of Life: marked', ['trochaic tetrameter', '']], 'the marked poem names the finished line and says nothing for the half-marked one');
    ok(t.marks.startsWith('/|∪|/|∪|/ ∪|/ ∪'), 'with the marks above the words (' + t.marks.slice(0, 30) + ')');
    eq(pdfPages(await pdfOf(page)), 1, 'on one page');
    await page.check('#printMarks');
    await page.click('#printFilledBtn'); await settle(page, 100);
    ok(await page.$eval('#printArea .pt-poem.pt-marked', e => e.querySelectorAll('.pwm').length > 3), 'the filled sheet carries the marks when the box is ticked');
    eq(pdfPages(await pdfOf(page)), 1, 'and is still one page');
    await page.uncheck('#printMarks');
    await page.click('#printFilledBtn'); await settle(page, 100);
    ok(await page.$eval('#printArea .pt-poem', e => !e.classList.contains('pt-marked')), 'and plain when it is not');
    await page.context().close();
  }

  // ---- the six new forms ----
  {
    const page = await open();
    const forms = await page.$$eval('#formSelect option', o => o.map(x => x.value));
    eq(forms, ['haiku', 'limerick', 'sonnet', 'cinquain', 'acrostic', 'free', 'tanka', 'diamante', 'villanelle', 'ballad', 'ode', 'blank'], 'the menu has the six old forms and the six new ones');
    // tanka
    await setPoem(page, 'tanka', '', ['An old silent pond', 'a frog jumps into the water', 'a sound of water', 'and the evening settles in', 'over the quiet garden']);
    eq(await page.$$eval('#countedList .pt-rhyme', r => r.length), 5, 'the tanka has five lines');
    ok((await page.$$eval('#countedList .pt-total', t => t.map(x => x.textContent.replace(/.*target (\d+)\).*/, '$1')))).join('') === '57577', 'targeting 5-7-5-7-7');
    ok(/5, 7, 5, 7 and 7 syllables/.test(await page.$eval('#formAbout', p => p.textContent)), 'and says so');
    // diamante: counts words
    await setPoem(page, 'diamante', 'Day', ['Day', 'bright warm', 'rising shining waking', 'sun light dark moon', 'sleeping dreaming resting', 'quiet cold', 'Night']);
    eq(await page.$$eval('#countedList .pt-total', t => t.map(x => x.textContent)), ['✓ 1 word (target 1)', '✓ 2 words (target 2)', '✓ 3 words (target 3)', '✓ 4 words (target 4)', '✓ 3 words (target 3)', '✓ 2 words (target 2)', '✓ 1 word (target 1)'], 'the diamante counts words, 1-2-3-4-3-2-1');
    eq(await page.$$eval('#countedList .pt-note', n => n.length), 7, 'each line says what it holds');
    ok((await page.$eval('#countedList li:nth-child(4) .pt-note', n => n.textContent)).includes('four nouns'), 'line 4 holds four nouns');
    ok(/words, not syllables/.test(await page.$eval('#formAbout', p => p.textContent)), 'and the form says words, not syllables');
    // villanelle
    const R1 = 'The lamp still burns beside the sea', R2 = 'We keep the watch and wait for light';
    const vil = n => { const L = []; for (let i = 0; i < 19; i++) L.push(i === 0 || i === 5 || i === 11 || i === 17 ? R1 : i === 2 || i === 8 || i === 14 || i === 18 ? R2 : 'An invented line number ' + (i + 1) + ' of the poem'); return L; };
    await setPoem(page, 'villanelle', 'Watch', vil().slice(0, 7));
    eq([await page.$$eval('#countedList .pt-rhyme', r => r.map(x => x.textContent).join('')), await page.$eval('#moreNote', p => p.textContent)], ['ABAABAA', '12 more lines to go (19 in all).'], 'a half-written villanelle: ABA ABA A, 12 lines to go');
    eq(await page.$eval('#refrainNote', p => p.textContent), '', 'and nothing is said to be wrong');
    ok(/Refrain: this line comes back as lines 6, 12 and 18/.test(await page.$eval('#countedList li:nth-child(1) .pt-note', n => n.textContent)), 'line 1 says where it returns');
    ok(/Refrain: this line comes back as lines 9, 15 and 19/.test(await page.$eval('#countedList li:nth-child(3) .pt-note', n => n.textContent)), 'and line 3 too');
    let L = vil(); L[5] = 'the lamp still burns beside the sea.'; L[11] = R1 + '!'; L[14] = 'We keep the watch and wait for night'; L[17] = 'The lamp burns beside the sea';
    await setPoem(page, 'villanelle', 'Watch', L);
    eq(await page.$$eval('#countedList .pt-rhyme', r => r.map(x => x.textContent).join('')), 'ABAABAABAABAABAABAA', 'a whole villanelle is ABAABAABAABAABAABAA');
    eq(await page.$$eval('#countedList .pt-note.differs', n => n.map(x => x.textContent.replace(/\. Small.*/, ''))), ['Refrain: line 15 differs from line 3', 'Refrain: line 18 differs from line 1'], 'case, a full stop and a "!" are forgiven; the two changed lines are named, each with the line it differs from');
    ok(/small changes in a refrain are often made on purpose/i.test(await page.$eval('#refrainNote', p => p.textContent)), 'and the page says small changes are often made on purpose');
    ok(!/wrong|error|mistake\b(?!,)/i.test((await page.$eval('#refrainNote', p => p.textContent)).replace(/not a mistake/, '')), 'without calling anything wrong');
    // the template: 19 lines on one page, refrains marked
    await page.click('#printTemplateBtn'); await settle(page, 100);
    const tpl = await page.evaluate(() => [...document.querySelectorAll('#printArea .pt-sheet tr')].filter(r => r.children.length === 4).map(r => [r.children[2].textContent, r.children[3].textContent]));
    eq([tpl.length, tpl.map(r => r[1]).join('')], [19, 'ABAABAABAABAABAABAA'], 'the villanelle template has 19 lines with their rhyme letters');
    ok(tpl[0][0].includes('refrain 1') && tpl[5][0].includes('repeat line 1') && tpl[2][0].includes('refrain 2') && tpl[18][0].includes('repeat line 3'), 'and marks the refrains and where they return');
    eq(pdfPages(await pdfOf(page)), 1, 'on one page');
    // diamante template
    await setPoem(page, 'diamante', '', []);
    await page.click('#printTemplateBtn'); await settle(page, 100);
    ok((await page.$eval('#printArea .pt-sheet', s => s.textContent)).includes('1 word') && (await page.$eval('#printArea .pt-sheet', s => s.textContent)).includes('four nouns'), 'the diamante template counts words and says what each line holds');
    eq(pdfPages(await pdfOf(page)), 1, 'on one page');
    // ballad
    await setPoem(page, 'ballad', '', ['The wind was high upon the hill', 'and cold across the sea', 'the ships came home at morning light', 'as quiet as can be']);
    eq(await page.$$eval('#countedList .pt-rhyme', r => r.map(x => x.textContent).join('')), 'ABCB', 'the ballad stanza is ABCB');
    ok((await page.$$eval('#countedList .pt-total', t => t.map(x => /target (\d+)/.exec(x.textContent)[1]).join(''))) === '8686', 'with lines of 8, 6, 8 and 6');
    ok(/iambic tetrameter on lines 1 and 3/.test(await page.$eval('#meterForm', p => p.textContent)), 'and the Meter card says what a ballad is written in');
    // ode and blank verse
    await setPoem(page, 'ode', 'Ode to the Kettle', ['O kettle, small and loud', 'you sing before the morning']);
    eq(await page.$$eval('#countedList .pt-total', t => t.map(x => /target/.test(x.textContent))), [false, false], 'an ode checks nothing but counts each line');
    await setPoem(page, 'blank', '', ['The quiet river runs beneath the bridge', 'and carries all the evening to the sea', 'a line that is far too long to be a line of this form']);
    eq(await page.$$eval('#countedList .pt-line', l => l.map(x => x.className.replace('pt-line ', ''))), ['st-match', 'st-match', 'st-off'], 'blank verse: 10 (or 11) syllables a line, any number of lines');
    eq(await page.$$eval('#countedList .pt-rhyme', r => r.map(x => getComputedStyle(x).visibility)), ['hidden', 'hidden', 'hidden'], 'and no rhyme letters');
    eq(page.__errs, [], 'no page errors');
    await page.context().close();
  }

  // ---- the poem view of the longest form fits the window ----
  for (const vp of [{ width: 1280, height: 720 }, { width: 1024, height: 768 }]) {
    const page = await open({ viewport: vp });
    const L = []; for (let i = 0; i < 19; i++) L.push(i === 0 || i === 5 || i === 11 || i === 17 ? 'The lamp still burns beside the sea' : i === 2 || i === 8 || i === 14 || i === 18 ? 'We keep the watch and wait for light' : 'An invented line number ' + (i + 1) + ' of the poem');
    L[14] = 'We keep the watch and wait for night';
    await setPoem(page, 'villanelle', 'Watch', L);
    await page.click('#presentBtn'); await settle(page, 250);
    const f = await fontsIn(page, '#presentStage');
    ok(f.small.length === 0 && f.fits && f.outside.length === 0, `[${vp.width}x${vp.height}] a 19-line villanelle in Present: text 24 px or more, no scrolling (${f.small.slice(0, 3)} ${JSON.stringify(f.dims)} ${f.outside.slice(0, 2)})`);
    await page.click('#presentExitBtn');
    await page.context().close();
  }

  // ---- text stays in its box, at four window sizes ----
  for (const vp of [{ width: 1280, height: 720 }, { width: 1920, height: 1080 }, { width: 1024, height: 768 }, { width: 360, height: 780 }]) {
    const page = await open({ viewport: vp });
    const L = ['Seventeen wanderers carried lanterns through the evening', 'Tell me not in mournful numbers'];
    await setPoem(page, 'villanelle', 'Watch', [...L, ...L, ...L]);
    await page.focus('.mt-chip[tabindex="0"]');
    await keys(page, 'usus'.repeat(4));
    const bad = [...await containedIn(page, '.mt-line'), ...await containedIn(page, '.pt-line')];
    eq(bad, [], `[${vp.width}] every piece of text stays inside its line box`);
    const w = await page.evaluate(() => [document.documentElement.scrollWidth, document.documentElement.clientWidth]);
    ok(w[0] <= w[1], `[${vp.width}] nothing scrolls sideways (${w[0]} in ${w[1]})`);
    const sz = await page.$$eval('.mt-chip', cs => Math.min(...cs.map(c => Math.min(c.getBoundingClientRect().width, c.getBoundingClientRect().height))));
    ok(sz >= 43.9, `[${vp.width}] chips are 44 px (${sz})`);
    await page.context().close();
  }

  // ---- axe ----
  for (const dark of [false, true]) {
    const page = await open({ dark });
    await setPoem(page, 'villanelle', 'Watch', ['Tell me not in mournful numbers', 'Life is but an empty dream', 'tell me not in mournful numbers!', 'x']);
    await page.focus('.mt-chip[tabindex="0"]'); await keys(page, 'sususus');
    let v = await a11yScan(page, { impact: 'serious' });
    eq(v.map(x => x.id), [], `axe finds nothing serious with marks and a refrain note (${dark ? 'dark' : 'light'})`);
    await page.click('#presentBtn'); await settle(page, 100);
    await page.click('#presentViewBtn'); await settle(page, 100);
    v = await a11yScan(page, { impact: 'serious' });
    eq(v.map(x => x.id), [], `nor in the Meter view (${dark ? 'dark' : 'light'})`);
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
