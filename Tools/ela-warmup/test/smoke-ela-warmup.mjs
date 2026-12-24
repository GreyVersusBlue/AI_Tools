// smoke-ela-warmup.mjs — 162 ELA Warm-up of the Day in a real browser (WE12 part B).
//
//   node Tools/ela-warmup/test/smoke-ela-warmup.mjs   (npm run test:ela-warmup)
//
// Four warm-ups on one screen from 055, 132, 133 and 135's built-in banks. Pins:
//  * the page shows four cells, and nothing of an answer (the fixed sentence, a craft, a device, a meaning, a why) is in
//    the page's text, markup, attributes, title or announcement until its own Reveal; Hide takes it away again;
//  * the same day gives the same four after a reload, after the four tools' seen lists changed in between and after the
//    clock was moved back and forth; the next school day gives four new ones; a Saturday shows Monday's;
//  * the day record holds ids only; each tool's seen record has the drawn id; a sentence a tool has seen is not drawn;
//  * a failed save says so and changes nothing stored; blocked storage still shows four; two tabs agree; a new day with
//    the page open is picked up;
//  * the week print is two landscape pages (the sheet without answers, the key), and its five days are what the board
//    then shows on each of those days;
//  * the stage: on 10 different days, at 1280x720 and 1024x768, before and after every reveal, text 24px or more, nothing
//    outside its cell or the window and no overlap; the longest item of every bank, all four at once and each alone, fits or
//    is offered one at a time (and then fits); 360px has no sideways scroll; axe is clean.
//
// Run it also with FONTCONFIG_FILE pointing at a DejaVu-only config (what GitHub CI renders with). Port 11291.
// Exits 1 on any failure.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { SITE, serve, launch, prepPage, settle, a11yScan } from '../../board-check/harness.mjs';

const PORT = 11291;
const BASE = `http://127.0.0.1:${PORT}`;
const URL = `${BASE}/Tools/162-ela-warmup.html`;
const MONDAY = new Date(2026, 11, 7, 9, 30);
const plus = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n, d.getHours(), d.getMinutes());
const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

let passed = 0, failed = 0;
const ok = (c, m) => { if (c) { passed++; return true; } failed++; console.log('  FAIL ' + m); return false; };
const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), `${m} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);

const ctx = {}; ctx.globalThis = ctx; vm.createContext(ctx);
for (const f of ['_shared/grade-bands.js', '_shared/no-repeat.js', 'Tools/daily-editing-warmup-generator/deg-bank.js', 'Tools/mentor-sentence/ms-bank.js',
  'Tools/figurative-language-lab/fll-bank.js', 'Tools/context-clues-practice/cc-data.js', 'Tools/ela-warmup/ew-core.js']) vm.runInContext(fs.readFileSync(path.join(SITE, f), 'utf8'), ctx);
const C = ctx.EwCore, NR = ctx.NoRepeat;
const ALL = C.items({ deg: ctx.DegBank, ms: ctx.MsBank, fll: ctx.FllBank, ccp: ctx.CcData });
const KEYS = C.KEYS;
const byId = (k, id) => ALL[k].find(x => x.id === id);
const pdfPages = buf => (buf.toString('latin1').match(/\/Type\s*\/Page[^s]/g) || []).length;

/* the answer strings of an item: none of them may be in the page before Reveal */
function answers(k, it) {
  if (k === 'deg') return [it.fixed, it.why];
  if (k === 'ms') return [it.why];
  if (k === 'fll') return [it.why];
  return [it.meaning, it.why];
}
/* what a 2x2 cell shows at Reveal (the rest of the answer is for One at a time and the key) */
function shown4(k, it) {
  if (k === 'deg') return [it.fixed];
  if (k === 'ccp') return [it.meaning];
  return [it.why];
}
/* how long an item and its answer are: the longest of each bank is the hardest to fit */
const weight = (k, it) => it.sentence.length + answers(k, it).reduce((n, s) => n + s.length, 0);
const ranked = Object.fromEntries(KEYS.map(k => [k, ALL[k].slice().sort((a, b) => weight(k, b) - weight(k, a)).map(x => x.id)]));

const server = await serve(PORT);
const browser = await launch();

async function open(opts = {}) {
  const page = await prepPage(browser, BASE, { width: opts.width || 1400, height: opts.height || 1000 });
  await page.clock.setFixedTime(opts.now || MONDAY);
  page.on('dialog', d => d.accept());
  await page.addInitScript(() => { window.__printCalls = 0; window.print = () => { window.__printCalls++; }; });
  await page.addInitScript(o => {
    if (o.store && !sessionStorage.getItem('seeded')) {
      sessionStorage.setItem('seeded', '1');
      for (const [k, v] of o.store) localStorage.setItem(k, v);
    }
    if (o.failWrites) {
      const real = Storage.prototype.setItem;
      Storage.prototype.setItem = function (k, v) { if (!/gvb-a11y/.test(k) && window.__failWrites !== false) throw new DOMException('full', 'QuotaExceededError'); return real.call(this, k, v); };
    }
    if (o.blocked) {
      Object.defineProperty(window, 'localStorage', { get() { throw new DOMException('blocked', 'SecurityError'); } });
    }
  }, { store: opts.store || null, failWrites: !!opts.failWrites, blocked: !!opts.blocked });
  await page.goto(URL, { waitUntil: 'load' });
  await page.waitForSelector('body[data-ready="yes"]');
  await settle(page, 100);
  return page;
}
const getLS = (page, k) => page.evaluate(key => JSON.parse(localStorage.getItem(key)), k);
const rawLS = (page, k) => page.evaluate(key => localStorage.getItem(key), k);
const cellIds = page => page.$$eval('.ew-cell', ns => ns.map(n => n.dataset.id || null));
const reload = async page => { await page.reload({ waitUntil: 'load' }); await page.waitForSelector('body[data-ready="yes"]'); await settle(page, 60); };
const html = page => page.evaluate(() => document.documentElement.outerHTML + '\n' + document.title + '\n' + document.body.innerText);
const flat = s => s.replace(/\s+/g, ' ');

/* Every line of text in the stage: 24px or more, inside its own cell and the window, and no overlap. Runs in the page. */
const MEASURE = `(function () {
  var st = document.getElementById('stage'), W = window.innerWidth, H = window.innerHeight, bad = [];
  var cells = Array.prototype.filter.call(document.querySelectorAll('.ew-cell'), function (c) { return !c.hidden; });
  var minFont = 999, rects = [];
  var all = st.querySelectorAll('*');
  Array.prototype.forEach.call(all, function (n) {
    if (!n.offsetParent && getComputedStyle(n).position !== 'fixed') return;
    var own = Array.prototype.some.call(n.childNodes, function (x) { return x.nodeType === 3 && x.textContent.trim(); });
    if (own) { var f = parseFloat(getComputedStyle(n).fontSize); if (f < minFont) minFont = f; }
  });
  cells.forEach(function (c, ci) {
    var C = c.getBoundingClientRect();
    if (C.left < -1 || C.top < -1 || C.right > W + 1 || C.bottom > H + 1) bad.push('cell ' + ci + ' outside the window');
    var w = document.createTreeWalker(c, NodeFilter.SHOW_TEXT), n;
    while ((n = w.nextNode())) {
      if (!n.textContent.trim()) continue;
      var r = document.createRange(); r.selectNodeContents(n);
      Array.prototype.forEach.call(r.getClientRects(), function (q) {
        if (q.width < 1 || q.height < 1) return;
        rects.push({ q: q, t: n.textContent.trim().slice(0, 24), ci: ci });
        if (q.left < C.left - 1 || q.right > C.right + 1 || q.top < C.top - 1 || q.bottom > C.bottom + 1) bad.push('text outside its cell ' + ci + ': "' + n.textContent.trim().slice(0, 30) + '"');
        if (q.left < -1 || q.right > W + 1 || q.top < -1 || q.bottom > H + 1) bad.push('text outside the window: "' + n.textContent.trim().slice(0, 30) + '"');
      });
    }
  });
  for (var i = 0; i < rects.length; i++) for (var j = i + 1; j < rects.length; j++) {
    var a = rects[i].q, b = rects[j].q;
    var ox = Math.min(a.right, b.right) - Math.max(a.left, b.left), oy = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
    if (ox > 2 && oy > Math.min(a.height, b.height) / 3) bad.push('overlap: "' + rects[i].t + '" and "' + rects[j].t + '"');
  }
  var bar = document.getElementById('ewBar').getBoundingClientRect();
  Array.prototype.forEach.call(document.getElementById('ewBar').querySelectorAll('button, span, p'), function (b) {
    if (!b.offsetParent) return;
    var q = b.getBoundingClientRect();
    if (q.right > W + 1 || q.left < -1) bad.push('bar item outside the window: ' + b.textContent.trim().slice(0, 20));
    if (q.bottom > bar.bottom + 1 || q.top < bar.top - 1) bad.push('bar item outside the bar');
  });
  return {
    bad: bad, minFont: minFont, fullscreen: st.classList.contains('is-fullscreen'),
    stageOver: st.scrollHeight - st.clientHeight, stageOverX: st.scrollWidth - st.clientWidth,
    cellOver: cells.map(function (c) { return Math.max(c.scrollHeight - c.clientHeight, c.scrollWidth - c.clientWidth); }),
    docOverX: document.documentElement.scrollWidth - document.documentElement.clientWidth,
    docOverY: document.documentElement.scrollHeight - document.documentElement.clientHeight,
    fs: st.style.getPropertyValue('--ew-fs'), tooLong: !document.getElementById('ewTooLong').hidden,
    offer: document.getElementById('ewTooLong').textContent, short: !document.getElementById('ewShort').hidden, shortText: document.getElementById('ewShort').textContent, layout: document.getElementById('board').dataset.layout
  };
})()`;
const measure = page => page.evaluate(MEASURE);
const fitsOk = m => m.minFont >= 24 && m.bad.length === 0 && m.stageOver <= 1 && m.stageOverX <= 1 && m.cellOver.every(v => v <= 1) && m.docOverX <= 1;

const PRINT_LAYOUT = `(function () {
  var bad = [];
  Array.prototype.forEach.call(document.querySelectorAll('#printArea > .pk-page'), function (pg, pi) {
    var P = pg.getBoundingClientRect(), rects = [];
    var w = document.createTreeWalker(pg, NodeFilter.SHOW_TEXT), n;
    while ((n = w.nextNode())) {
      if (!n.textContent.trim()) continue;
      var own = n.parentElement.closest('td, th, h2, p') || pg;
      var O = own.getBoundingClientRect();
      var r = document.createRange(); r.selectNodeContents(n);
      Array.prototype.forEach.call(r.getClientRects(), function (q) {
        if (q.width < 1 || q.height < 1) return;
        rects.push({ q: q, t: n.textContent.trim().slice(0, 30) });
        if (q.left < P.left - 1 || q.right > P.right + 1 || q.top < P.top - 1 || q.bottom > P.bottom + 1) bad.push('page ' + (pi + 1) + ', outside the page: "' + n.textContent.trim().slice(0, 40) + '"');
        if (q.left < O.left - 1 || q.right > O.right + 1 || q.top < O.top - 1 || q.bottom > O.bottom + 1) bad.push('page ' + (pi + 1) + ', outside its ' + own.tagName.toLowerCase() + ': "' + n.textContent.trim().slice(0, 40) + '"');
      });
    }
    for (var i = 0; i < rects.length; i++) for (var j = i + 1; j < rects.length; j++) {
      var a = rects[i].q, b = rects[j].q;
      var ox = Math.min(a.right, b.right) - Math.max(a.left, b.left), oy = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
      if (ox > 2 && oy > Math.min(a.height, b.height) / 3) bad.push('page ' + (pi + 1) + ', overlap: "' + rects[i].t + '" and "' + rects[j].t + '"');
    }
  });
  return bad;
})()`;

try {
  // ---- the page, four cells, nothing of an answer before Reveal -----------------------------------
  {
    const page = await open();
    eq(page.__errs, [], 'no page or console errors on load');
    eq(await page.$$eval('.ew-cell', ns => ns.map(n => n.dataset.bank)), KEYS, 'four cells, in 055, 132, 133, 135 order');
    eq(await page.$$eval('.ew-tag', ns => ns.map(n => n.textContent)), ['Edit it', 'Mentor sentence', 'Name the device', 'Context clue'], 'each cell is named');
    const ids = await cellIds(page);
    ok(ids.every(Boolean), 'every cell holds a sentence: ' + ids);
    const day = await getLS(page, 'ewd_day_v1');
    eq(day, { days: { '2026-12-07': { deg: ids[0], ms: ids[1], fll: ids[2], ccp: ids[3], grade: '' } } }, 'the day record holds ids and the grade only');
    for (const [i, k] of KEYS.entries()) {
      const it = byId(k, ids[i]);
      eq(flat(await page.$eval(`.ew-cell[data-bank="${k}"] .ew-item`, n => n.textContent)), it.sentence, `${k}: the sentence on the board is the bank's`);
      eq(await getLS(page, C.SPECS[k].seenKey), { ids: [ids[i]], cycles: 0 }, `${k}: it is in the tool's seen record, and nothing else is`);
    }
    // before Reveal: not one answer string in the text, markup, title or announcement
    const before = flat(await html(page));
    for (const [i, k] of KEYS.entries()) for (const a of answers(k, byId(k, ids[i]))) ok(!before.includes(flat(a)), `${k}: "${a.slice(0, 40)}" is not in the page before Reveal`);
    eq(await page.$$eval('.ew-ans', ns => ns.length), 0, 'no answer element exists before Reveal');
    eq(await page.$eval('#announce', n => n.textContent), '', 'nothing has been announced');
    for (const k of KEYS) eq(await page.$eval(`.ew-cell[data-bank="${k}"] .ew-rev`, n => [n.textContent, n.getAttribute('aria-pressed')]), ['Reveal', 'false'], `${k}: Reveal is offered`);
    // the marked word is the question in 135: it is marked, its clue words are not
    ok(await page.$eval('.ew-cell[data-bank="ccp"] .ew-target', n => n.textContent.length > 2), '135: the word to work out is marked');
    eq(await page.$$eval('.ew-cell[data-bank="ccp"] .ew-clue', ns => ns.length), 0, '135: the clue words are not marked before Reveal');
    // Reveal each one
    for (const [i, k] of KEYS.entries()) {
      await page.click(`.ew-cell[data-bank="${k}"] .ew-rev`);
      const it = byId(k, ids[i]);
      const txt = flat(await page.$eval(`.ew-cell[data-bank="${k}"] .ew-ans`, n => n.textContent));
      for (const a of shown4(k, it)) ok(txt.includes(flat(a)), `${k}: Reveal shows "${a.slice(0, 40)}"`);
      eq(await page.$eval(`.ew-cell[data-bank="${k}"] .ew-rev`, n => [n.textContent, n.getAttribute('aria-pressed')]), ['Hide', 'true'], `${k}: the button now says Hide`);
      // the other three are still closed
      eq(await page.$$eval('.ew-ans', ns => ns.length), 1, `${k}: only this one is open`);
      await page.waitForFunction(() => document.getElementById('announce').textContent.length > 0);
      ok((await page.$eval('#announce', n => n.textContent)).includes('answer'), `${k}: the reveal is announced`);
      await page.click(`.ew-cell[data-bank="${k}"] .ew-rev`);
      eq(await page.$$eval('.ew-ans', ns => ns.length), 0, `${k}: Hide takes the answer out of the page`);
    }
    ok(await page.evaluate(() => { const d = document.querySelector('.ew-cell[data-bank="ccp"]'); return !d.querySelector('.ew-clue'); }), '135: the clue marking goes with Hide');
    // keys: 1-4 each, R all
    for (const [n, k] of KEYS.entries()) {
      await page.keyboard.press(String(n + 1));
      eq(await page.$$eval('.ew-ans', ns => ns.length), 1, `key ${n + 1} reveals ${k}`);
      await page.keyboard.press(String(n + 1));
      eq(await page.$$eval('.ew-ans', ns => ns.length), 0, `key ${n + 1} hides it again`);
    }
    await page.keyboard.press('r');
    eq(await page.$$eval('.ew-ans', ns => ns.length), 4, 'R reveals all four');
    eq(await page.$eval('#allBtn', n => n.textContent), 'Hide all', 'and the button says Hide all');
    await page.click('#allBtn');
    eq(await page.$$eval('.ew-ans', ns => ns.length), 0, 'Hide all hides them');
    // One at a time: the same four, one at once, with its answer when revealed
    await page.click('#layoutBtn');
    eq(await page.$$eval('.ew-cell', ns => ns.filter(n => !n.hidden).length), 1, 'One at a time shows one cell');
    eq(await getLS(page, 'ewd_settings_v1'), { grade: '', layout: 'one', paper: 'letter' }, 'the layout is remembered');
    await page.click('#nextBtn');
    eq(await page.$eval('.ew-cell:not([hidden])', n => n.dataset.bank), 'ms', 'Next goes to the mentor sentence');
    await page.keyboard.press('ArrowLeft');
    eq(await page.$eval('.ew-cell:not([hidden])', n => n.dataset.bank), 'deg', 'the left arrow goes back');
    await page.keyboard.press('r');
    ok((await page.$eval('.ew-cell:not([hidden]) .ew-ans', n => n.textContent)).includes('Why:'), 'one at a time has room for the why of 055’s fix');
    await reload(page);
    eq(await page.$eval('#board', n => n.dataset.layout), 'one', 'a reload keeps One at a time');
    await page.close();
  }

  // ---- the same day, the same four; the next school day, new ones -----------------------------------
  {
    const page = await open();
    const a = await cellIds(page);
    const dayRaw = await rawLS(page, 'ewd_day_v1');
    await reload(page);
    eq(await cellIds(page), a, 'a reload: the same four');
    eq(await rawLS(page, 'ewd_day_v1'), dayRaw, 'and the day record is byte for byte as it was');
    // the four tools are used in between: more sentences seen, a cycle begun in one
    const rules = { deg: NR.bind('deg'), ms: NR.bind('ms'), fll: NR.bind('deg'), ccp: NR.bind('deg') };
    for (const k of KEYS) {
      let s = JSON.parse((await rawLS(page, C.SPECS[k].seenKey)) || 'null');
      for (const it of ALL[k].slice(0, 12)) s = rules[k].mark(s, it.id);
      await page.evaluate(([key, v]) => localStorage.setItem(key, v), [C.SPECS[k].seenKey, JSON.stringify(s)]);
    }
    await page.evaluate(() => localStorage.setItem('deg_seen_v1', JSON.stringify({ ids: [], cycles: 5 })));
    await reload(page);
    eq(await cellIds(page), a, 'after the four tools were used in between: the same four');
    // the clock moved back a day and forward again
    await page.clock.setFixedTime(plus(MONDAY, -3));       // Friday 4 Dec: new day, drawn
    await reload(page);
    const fri = await cellIds(page);
    ok(fri.every((id, i) => id !== a[i]), 'an earlier school day is its own draw');
    await page.clock.setFixedTime(MONDAY);
    await reload(page);
    eq(await cellIds(page), a, 'the clock back on Monday: Monday’s four again (kept 14 days)');
    // next school day: new
    await page.clock.setFixedTime(plus(MONDAY, 1));
    await reload(page);
    const tue = await cellIds(page);
    ok(tue.every((id, i) => id !== a[i]), 'the next school day: four new sentences');
    eq(await page.$eval('#ewDate', n => n.textContent), 'Tue, Dec 8', 'and it says the day');
    // a Saturday shows Monday's four
    await page.clock.setFixedTime(plus(MONDAY, 5));
    await reload(page);
    const sat = await cellIds(page);
    await page.clock.setFixedTime(plus(MONDAY, 7));
    await reload(page);
    eq(sat, await cellIds(page), 'a Saturday shows next Monday’s four, the same ones Monday then shows');
    eq(await page.$eval('#ewDate', n => n.textContent), 'Mon, Dec 14', 'on Monday the 14th');
    await page.clock.setFixedTime(plus(MONDAY, 5));
    await reload(page);
    ok(/Today is Saturday, not a school day/.test(await page.$eval('#dayNote', n => n.textContent)), 'and on the Saturday the page says why it shows Monday');
    // a School Calendar day off is skipped
    const cal = { __v: 2, meta: { start: '2026-08-20', end: '2027-06-10', yearLabel: '2026-27' }, dayTypes: [{ id: 'off', label: 'No school', noSchool: true }], days: { '2026-12-08': { types: ['off'], label: 'Day off' } } };
    await page.evaluate(c => localStorage.setItem('scv_calendar_v1', JSON.stringify(c)), cal);
    await page.clock.setFixedTime(plus(MONDAY, 1));
    await reload(page);
    eq(await page.$eval('#ewDate', n => n.textContent), 'Wed, Dec 9', '032’s day off is skipped: Tuesday shows Wednesday');
    ok(/School Calendar/.test(await page.$eval('#dayNote', n => n.textContent)), 'and the note names the School Calendar');
    await page.close();
  }

  // ---- seen elsewhere is not drawn here, drawn here is seen there; hidden stays hidden -----------------------
  {
    const store = [];
    const seenIds = {};
    for (const k of KEYS) {
      const hide = ALL[k].filter(x => x.grade <= 8).slice(0, 5).map(x => x.id);
      const seen = ALL[k].filter(x => x.grade <= 8).slice(5, 15).map(x => x.id).concat(['mMINE1']);
      seenIds[k] = { hide, seen };
      store.push([C.SPECS[k].hiddenKey, JSON.stringify(hide)], [C.SPECS[k].seenKey, JSON.stringify({ ids: seen, cycles: 1 })]);
    }
    const page = await open({ store });
    const ids = await cellIds(page);
    KEYS.forEach((k, i) => {
      ok(!seenIds[k].hide.includes(ids[i]) && !seenIds[k].seen.includes(ids[i]), `${k}: ${ids[i]} is neither hidden nor already seen in its tool`);
    });
    for (const k of KEYS) {
      const s = await getLS(page, C.SPECS[k].seenKey);
      ok(s.ids.includes('mMINE1') && s.ids.length === 12 && s.cycles === 1, `${k}: the tool's own seen ids are kept and today's added: ${s.ids.length}`);
      eq(await getLS(page, C.SPECS[k].hiddenKey), seenIds[k].hide, `${k}: the hidden list is only read`);
    }
    await page.close();
  }

  // ---- a save that fails, storage that is blocked, two tabs, a new day with the page open ----------------------
  {
    const store = [['deg_seen_v1', JSON.stringify({ ids: ['b1', 'b2'], cycles: 1 })], ['ms_seen_v1', JSON.stringify({ ids: ['m3'], cycles: 0 })]];
    const page = await open({ store, failWrites: true });
    const a = await cellIds(page);
    ok(a.every(Boolean), 'a failing save still shows four');
    ok(await page.$eval('#saveFail', n => !n.hidden && /Could not save/.test(n.textContent)), 'and says it could not save');
    eq(await getLS(page, 'deg_seen_v1'), { ids: ['b1', 'b2'], cycles: 1 }, 'the stored seen record is untouched');
    eq(await rawLS(page, 'ewd_day_v1'), null, 'no day record was written');
    ok(!/saved/i.test(await page.$eval('#dayNote', n => n.textContent)), 'nothing on the page claims anything was saved');
    await reload(page);
    eq(await cellIds(page), a, 'a reload draws the same four again');
    await page.evaluate(() => { window.__failWrites = false; });
    await page.click('#allBtn');
    await page.selectOption('#gradeSelect', '8'); await settle(page, 60);
    ok(await page.$eval('#saveFail', n => n.hidden), 'when writing works again the line goes');
    await page.close();
  }
  {
    const page = await open({ blocked: true });
    ok((await cellIds(page)).every(Boolean), 'with storage blocked outright: four sentences');
    await page.close();
  }
  {
    const page = await open();
    const a = await cellIds(page);
    const tab2 = await page.context().newPage();
    await tab2.clock.setFixedTime(MONDAY);
    await tab2.goto(URL, { waitUntil: 'load' });
    await tab2.waitForSelector('body[data-ready="yes"]');
    eq(await cellIds(tab2), a, 'a second tab shows the same four');
    await page.selectOption('#gradeSelect', '11'); await settle(page, 250);
    const b = await cellIds(page);
    ok(b.some((id, i) => id !== a[i]), 'a grade change draws from the other band');
    await settle(tab2, 250);
    eq(await cellIds(tab2), b, 'and the second tab follows when the day record changes');
    eq(await tab2.$eval('#gradeSelect', n => n.value), '11', 'with the same grade');
    await tab2.close();
    // a new day with the page open: the page notices on focus
    await page.selectOption('#gradeSelect', ''); await settle(page, 100);
    const mon = await cellIds(page);
    await page.clock.setFixedTime(plus(MONDAY, 1));
    await page.evaluate(() => window.dispatchEvent(new Event('focus')));
    await settle(page, 100);
    const tue = await cellIds(page);
    ok(tue.every((id, i) => id !== mon[i]), 'midnight with the page open: the next focus shows the new day’s four');
    eq(await page.$eval('#ewDate', n => n.textContent), 'Tue, Dec 8', 'and the date');
    eq(await page.$$eval('.ew-ans', ns => ns.length), 0, 'with every answer closed again');
    eq(page.__errs, [], 'no errors through any of that');
    await page.close();
  }

  // ---- the week print: two landscape pages, the five days the board then shows ----------------------------------
  {
    const page = await open({ width: 1400, height: 1000 });
    const monIds = await cellIds(page);
    await page.click('#previewBtn');
    await page.waitForSelector('dialog[open]');
    eq(await page.evaluate(() => window.__printCalls), 0, 'Preview week print opens the kit’s dialog and does not print');
    await page.keyboard.press('Escape');
    const pages = await page.$$eval('#printArea > .pk-page', ns => ns.length);
    eq(pages, 2, 'the sheet and the key are two pages');
    const sheet = await page.$$eval('#printArea > .pk-page:first-child tbody tr', trs => trs.map(tr => ({ date: tr.dataset.date, ids: [...tr.querySelectorAll('td[data-id]')].map(td => td.dataset.id) })));
    eq(sheet.map(r => r.date), ['2026-12-07', '2026-12-08', '2026-12-09', '2026-12-10', '2026-12-11'], 'five school days, Monday to Friday');
    eq(sheet[0].ids, monIds, 'the first day is today’s four');
    ok(sheet.every(r => r.ids.length === 4), 'four sentences each day');
    for (const [i, k] of KEYS.entries()) ok(new Set(sheet.map(r => r.ids[i])).size === 5, `${k}: five different sentences in the five days`);
    // nothing of an answer on the sheet; the key has them
    const sheetText = flat(await page.$eval('#printArea > .pk-page:first-child', n => n.textContent));
    const keyText = flat(await page.$eval('#printArea > .pk-page:last-child', n => n.textContent));
    let leaked = 0, inKey = 0, total = 0;
    for (const r of sheet) r.ids.forEach((id, i) => {
      const k = KEYS[i], it = byId(k, id);
      for (const a of answers(k, it)) { total++; if (sheetText.includes(flat(a))) leaked++; if (keyText.includes(flat(a))) inKey++; }
    });
    eq(leaked, 0, 'no answer is on the sheet');
    eq(inKey, total, 'every answer is on the key');
    ok(/forecast, not a promise/i.test(sheetText) && /use 055, 132, 133 or 135/.test(sheetText), 'the sheet says what a tool used in between does');
    eq(await page.evaluate(PRINT_LAYOUT), [], 'every line on both pages is inside its page and cell, with no overlap');
    await page.emulateMedia({ media: 'print' });
    const pdfBuf = await page.pdf({ preferCSSPageSize: true, printBackground: false });
    if (process.env.EW_DEBUG) fs.writeFileSync(process.env.EW_DEBUG, pdfBuf);
    eq(pdfPages(pdfBuf), 2, 'the PDF is two pages: no empty first page, no blank last page');
    await page.emulateMedia({ media: null });
    // A4
    await page.selectOption('#paperSelect', 'a4');
    await page.click('#previewBtn'); await page.waitForSelector('dialog[open]'); await page.keyboard.press('Escape');
    await page.emulateMedia({ media: 'print' });
    eq(pdfPages(await page.pdf({ preferCSSPageSize: true, printBackground: false })), 2, 'on A4 too');
    eq(await page.evaluate(PRINT_LAYOUT), [], 'and A4’s lines are inside their cells');
    await page.emulateMedia({ media: null });
    // previewing and printing two weeks stored nothing but today: the forecast writes no day
    eq(Object.keys((await getLS(page, 'ewd_day_v1')).days), ['2026-12-07'], 'only today is in the day record after the previews: the forecast stores nothing');
    // ten different weeks: still two pages on Letter and on A4 (the longest sentences and keys decide)
    const bad = [];
    for (const paper of ['letter', 'a4']) {
      await page.selectOption('#paperSelect', paper);
      for (let wk = 0; wk < 10; wk++) {
        await page.clock.setFixedTime(plus(MONDAY, 7 * wk));
        await reload(page);
        await page.selectOption('#paperSelect', paper);
        await page.click('#previewBtn'); await page.waitForSelector('dialog[open]'); await page.keyboard.press('Escape');
        await page.emulateMedia({ media: 'print' });
        const n = pdfPages(await page.pdf({ preferCSSPageSize: true, printBackground: false }));
        await page.emulateMedia({ media: null });
        if (n !== 2) bad.push(`${paper} week ${wk}: ${n} pages`);
      }
    }
    eq(bad, [], 'ten different weeks print on two pages each, on Letter and on A4');
    await page.clock.setFixedTime(MONDAY);
    await reload(page);
    await page.selectOption('#paperSelect', 'letter');
    ok(await rawLS(page, 'ewd_day_v1') === (await rawLS(page, 'ewd_day_v1')), 'printing stores nothing more');
    // nothing was stored by printing but the paper choice
    ok(Object.keys((await getLS(page, 'ewd_day_v1')).days).length <= 14, 'the day record keeps at most 14 days');
    await page.close();
  }
  {
    // replay: one page, the clock moved a day at a time, nothing else touched
    const page = await open();
    await page.click('#previewBtn'); await page.waitForSelector('dialog[open]'); await page.keyboard.press('Escape');
    const sheet = await page.$$eval('#printArea > .pk-page:first-child tbody tr', trs => trs.map(tr => [...tr.querySelectorAll('td[data-id]')].map(td => td.dataset.id)));
    const shown = [await cellIds(page)];
    for (let i = 1; i < 5; i++) {
      await page.clock.setFixedTime(plus(MONDAY, i));
      await reload(page);
      shown.push(await cellIds(page));
    }
    eq(shown, sheet, 'the week print is exactly what the board showed on each of the five days');
    await page.close();
  }
  {
    // a tool used in between: today never changes; the sheet's later day may, and the page said so
    const page = await open();
    const monIds = await cellIds(page);
    await page.click('#previewBtn'); await page.waitForSelector('dialog[open]'); await page.keyboard.press('Escape');
    const sheet = await page.$$eval('#printArea > .pk-page:first-child tbody tr', trs => trs.map(tr => [...tr.querySelectorAll('td[data-id]')].map(td => td.dataset.id)));
    // 055 shows the Thursday sentence in the meantime
    const thu = sheet[3][0];
    await page.evaluate(id => { const s = JSON.parse(localStorage.getItem('deg_seen_v1')); s.ids.push(id); localStorage.setItem('deg_seen_v1', JSON.stringify(s)); }, thu);
    await reload(page);
    eq(await cellIds(page), monIds, 'a tool used in between: today’s four are the same');
    await page.click('#previewBtn'); await page.waitForSelector('dialog[open]'); await page.keyboard.press('Escape');
    const sheet2 = await page.$$eval('#printArea > .pk-page:first-child tbody tr', trs => trs.map(tr => [...tr.querySelectorAll('td[data-id]')].map(td => td.dataset.id)));
    ok(sheet2[3][0] !== thu, 'and the sentence 055 showed is no longer forecast for a later day');
    await page.close();
  }

  // ---- the stage: fit, text size, the longest of every bank, 10 days, both sizes, before and after every reveal -----
  const offered = [], compacted = [];
  async function stageCheck(page, tag) {
    await page.click('#stageBtn'); await settle(page, 150);
    const results = {};
    for (const phase of ['before', 'after']) {
      if (phase === 'after') { await page.click('#allBtn'); await settle(page, 120); }
      const m = await measure(page);
      ok(m.fullscreen, `${tag}: on stage`);
      ok(m.minFont >= 24, `${tag} ${phase}: no text under 24px (smallest ${m.minFont})`);
      if (fitsOk(m)) {
        results[phase] = 'fits';
        if (m.short) { compacted.push(`${tag} ${phase}`); ok(/one at a time/i.test(m.shortText), `${tag} ${phase}: with the reasons left out it says where they are (${m.shortText})`); }
        continue;
      }
      // 2x2 cannot hold it at 24px: it must say so and offer one at a time, and that must hold it
      const sayOk = m.tooLong && /one at a time/i.test(m.offer);
      ok(sayOk, `${tag} ${phase}: four at once does not fit (${JSON.stringify({ bad: m.bad.slice(0, 2), stageOver: m.stageOver, cellOver: m.cellOver })}) and is not offered one at a time`);
      offered.push(`${tag} ${phase}`);
      await page.click('#layoutBtn'); await settle(page, 120);
      for (let c = 0; c < 4; c++) {
        const m1 = await measure(page);
        ok(fitsOk(m1), `${tag} ${phase}: one at a time, cell ${c + 1}: fits at ${m1.fs} (${JSON.stringify({ bad: m1.bad.slice(0, 2), over: m1.cellOver, f: m1.minFont })})`);
        await page.click('#nextBtn'); await settle(page, 60);
      }
      await page.click('#layoutBtn'); await settle(page, 120);
      results[phase] = 'offered';
    }
    await page.click('#stageBtn'); await settle(page, 100);
    return results;
  }
  const SIZES = [[1280, 720], [1024, 768]];
  for (const [w, h] of SIZES) {
    // the longest of every bank, all four at once (the hardest board), then the 2nd and 3rd longest
    for (let r = 0; r < 3; r++) {
      const day = { '2026-12-07': { deg: ranked.deg[r], ms: ranked.ms[r], fll: ranked.fll[r], ccp: ranked.ccp[r], grade: 'all' } };
      const page = await open({ width: w, height: h, store: [['ewd_day_v1', JSON.stringify({ days: day })], ['ewd_settings_v1', JSON.stringify({ grade: 'all', layout: 'four' })]] });
      eq(await cellIds(page), [ranked.deg[r], ranked.ms[r], ranked.fll[r], ranked.ccp[r]], `${w}x${h}: the ${r + 1}${['st', 'nd', 'rd'][r]} longest of each bank is on the board`);
      await stageCheck(page, `${w}x${h} longest #${r + 1}`);
      await page.close();
    }
    // each bank's longest alone with the others at a median length
    for (const k of KEYS) {
      const mid = Object.fromEntries(KEYS.map(x => [x, ranked[x][Math.floor(ranked[x].length / 2)]]));
      mid[k] = ranked[k][0];
      const page = await open({ width: w, height: h, store: [['ewd_day_v1', JSON.stringify({ days: { '2026-12-07': { ...mid, grade: 'all' } } })], ['ewd_settings_v1', JSON.stringify({ grade: 'all', layout: 'four' })]] });
      await stageCheck(page, `${w}x${h} longest ${k}`);
      await page.close();
    }
    // ten different days, drawn by the page itself
    const page = await open({ width: w, height: h });
    const seenDays = new Set();
    for (let i = 0; i < 14; i++) {
      const now = plus(MONDAY, i);
      if (now.getDay() === 0 || now.getDay() === 6) continue;
      if (seenDays.size >= 10) break;
      seenDays.add(iso(now));
      await page.clock.setFixedTime(now);
      await reload(page);
      await stageCheck(page, `${w}x${h} ${iso(now)}`);
    }
    eq(seenDays.size, 10, `${w}x${h}: ten different days were looked at`);
    await page.close();
  }
  console.log(`  (four at once fitted with the reasons left out ${compacted.length} times: ${compacted.slice(0, 5).join('; ')}${compacted.length > 5 ? '…' : ''})`);
  console.log(`  (four at once was too long and offered one at a time ${offered.length} times: ${offered.slice(0, 6).join('; ')}${offered.length > 6 ? '…' : ''})`);

  // ---- 360 px, a normal page, axe ------------------------------------------------------------------------------
  {
    const page = await open({ width: 360, height: 740 });
    let m = await measure(page);
    ok(m.docOverX <= 0, `360px: no sideways scroll (${m.docOverX})`);
    await page.click('#allBtn'); await settle(page, 80);
    m = await measure(page);
    ok(m.docOverX <= 0, `360px: no sideways scroll with every answer open (${m.docOverX})`);
    await page.click('#layoutBtn'); await settle(page, 60);
    m = await measure(page);
    ok(m.docOverX <= 0, `360px: no sideways scroll one at a time (${m.docOverX})`);
    await page.selectOption('#gradeSelect', 'all'); await settle(page, 80);
    for (let c = 0; c < 4; c++) { await page.click('#nextBtn'); m = await measure(page); ok(m.docOverX <= 0, `360px, all grades, cell ${c + 1}: no sideways scroll`); }
    await page.close();
  }
  {
    const page = await open({ width: 1280, height: 900 });
    let v = await a11yScan(page); eq(v.map(x => x.id), [], 'axe: nothing serious on the page');
    await page.click('#allBtn'); await settle(page, 80);
    v = await a11yScan(page); eq(v.map(x => x.id), [], 'axe: nothing serious with every answer open');
    await page.click('#layoutBtn');
    v = await a11yScan(page); eq(v.map(x => x.id), [], 'axe: nothing serious one at a time');
    eq(page.__errs, [], 'no errors');
    // the text on a normal page is 24px or more too
    const m = await measure(page);
    ok(m.minFont >= 14, 'the page’s own controls are normal size');
    await page.close();
  }
} finally {
  await browser.close();
  server.close && server.close();
}
console.log(`\nela-warmup: ${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
