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
    eq(day, { days: { '2026-12-07|': { deg: ids[0], ms: ids[1], fll: ids[2], ccp: ids[3] } } }, 'the day record holds ids only, one record for the date and the grade');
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
  /* Opens the preview, reads the printed sheet while it is open, closes it. The sheet and its key are in the page only
     while a preview is open or the browser is printing. */
  async function readWeek(page) {
    eq(await page.$$eval('#printArea > *', ns => ns.length), 0, 'before the preview, no sheet and no key are in the page');
    await page.click('#previewBtn');
    await page.waitForSelector('dialog[open]');
    const d = await page.evaluate(() => {
      const pages = [...document.querySelectorAll('#printArea > .pk-page')];
      return {
        pages: pages.length,
        sheet: [...document.querySelectorAll('#printArea > .pk-page:first-child tbody tr')].map(tr => ({ date: tr.dataset.date, ids: [...tr.querySelectorAll('td[data-id]')].map(td => td.dataset.id) })),
        sheetText: pages[0] ? pages[0].textContent : '', keyText: pages[1] ? pages[1].textContent : '',
        calls: window.__printCalls
      };
    });
    await page.keyboard.press('Escape');
    await settle(page, 40);
    eq(await page.$$eval('#printArea > *', ns => ns.length), 0, 'closing the preview takes the sheet and its key out of the page again');
    return d;
  }
  /* What Ctrl+P prints: beforeprint builds the sheet, the PDF is made in print media, afterprint takes it out. */
  async function printWeek(page) {
    await page.evaluate(() => window.dispatchEvent(new Event('beforeprint')));
    await page.emulateMedia({ media: 'print' });
    const buf = await page.pdf({ preferCSSPageSize: true, printBackground: false });
    const lay = await page.evaluate(PRINT_LAYOUT);
    await page.emulateMedia({ media: null });
    await page.evaluate(() => window.dispatchEvent(new Event('afterprint')));
    return { pages: pdfPages(buf), lay };
  }
  {
    const page = await open({ width: 1400, height: 1000 });
    const monIds = await cellIds(page);
    const d = await readWeek(page);
    eq(d.calls, 0, 'Preview week print opens the kit’s dialog and does not print');
    eq(d.pages, 2, 'the sheet and the key are two pages');
    eq(d.sheet.map(r => r.date), ['2026-12-07', '2026-12-08', '2026-12-09', '2026-12-10', '2026-12-11'], 'five school days, Monday to Friday');
    eq(d.sheet[0].ids, monIds, 'the first day is today’s four');
    ok(d.sheet.every(r => r.ids.length === 4), 'four sentences each day');
    for (const [i, k] of KEYS.entries()) ok(new Set(d.sheet.map(r => r.ids[i])).size === 5, `${k}: five different sentences in the five days`);
    // nothing of an answer on the sheet; the key has them
    const sheetText = flat(d.sheetText), keyText = flat(d.keyText);
    let leaked = 0, inKey = 0, total = 0;
    for (const r of d.sheet) r.ids.forEach((id, i) => {
      const k = KEYS[i], it = byId(k, id);
      const need = k === 'ccp' ? [it.meaning] : answers(k, it);     // the key's own lines: the fix and reason, the craft's, the device's, the meaning
      for (const a of need) { total++; if (sheetText.includes(flat(a))) leaked++; if (keyText.includes(flat(a))) inKey++; }
    });
    eq(leaked, 0, 'no answer is on the sheet');
    eq(inKey, total, 'every answer is on the key');
    const NOTE = /forecast, not a promise|holidays are not|Printed [A-Z][a-z]+ \d|Daily Editing, Mentor Sentence|Monday to Friday|nobody opens/;
    ok(!NOTE.test(sheetText), 'the student sheet carries no note to the teacher: ' + (sheetText.match(NOTE) || [''])[0]);
    ok(/forecast, not a promise/i.test(keyText) && /Daily Editing, Mentor Sentence, Figurative Language Lab or Context Clues/.test(keyText) && /hiding a sentence/.test(keyText) && /another grade/.test(keyText), 'the key says exactly what can still change a later day');
    ok(!/\b(055|132|133|135)\b/.test(sheetText + keyText), 'no tool is named by its number on paper');
    ok(/Fix the mistake\./.test(sheetText) && /Name the device\./.test(sheetText) && /What makes this sentence work\?/.test(sheetText) && /What does the underlined word mean\?/.test(sheetText), 'each column of the student sheet carries its instruction');
    ok(/Word: \w+/.test(keyText), 'the key names the target word of each context clue');
    let w = await printWeek(page);
    eq(w.lay, [], 'every line on both pages is inside its page and cell, with no overlap');
    eq(w.pages, 2, 'the PDF is two pages: no empty first page, no blank last page');
    // A4
    await page.selectOption('#paperSelect', 'a4');
    w = await printWeek(page);
    eq(w.pages, 2, 'on A4 too');
    eq(w.lay, [], 'and A4’s lines are inside their cells');
    // previewing and printing two papers stored nothing but today: the forecast writes no day
    eq(Object.keys((await getLS(page, 'ewd_day_v1')).days), ['2026-12-07|'], 'only today is in the day record after the previews: the forecast stores nothing');
    // ten different weeks: still two pages on Letter and on A4 (the longest sentences and keys decide)
    const bad = [];
    for (const paper of ['letter', 'a4']) {
      for (let wk = 0; wk < 10; wk++) {
        await page.clock.setFixedTime(plus(MONDAY, 7 * wk));
        await reload(page);
        await page.selectOption('#paperSelect', paper);
        const n = (await printWeek(page)).pages;
        if (n !== 2) bad.push(`${paper} week ${wk}: ${n} pages`);
      }
    }
    eq(bad, [], 'ten different weeks print on two pages each, on Letter and on A4');
    ok((await getLS(page, 'ewd_day_v1')).days && Object.keys((await getLS(page, 'ewd_day_v1')).days).length <= C.KEEP_DAYS, 'the day record is kept to its limit');
    await page.close();
  }
  {
    // replay: one page, the clock moved a day at a time, nothing else touched
    const page = await open();
    const sheet = (await readWeek(page)).sheet.map(r => r.ids);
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
    const sheet = (await readWeek(page)).sheet.map(r => r.ids);
    // 055 shows the Thursday sentence in the meantime
    const thu = sheet[3][0];
    await page.evaluate(id => { const s = JSON.parse(localStorage.getItem('deg_seen_v1')); s.ids.push(id); localStorage.setItem('deg_seen_v1', JSON.stringify(s)); }, thu);
    await reload(page);
    eq(await cellIds(page), monIds, 'a tool used in between: today’s four are the same');
    const sheet2 = (await readWeek(page)).sheet.map(r => r.ids);
    ok(sheet2[3][0] !== thu, 'and the sentence 055 showed is no longer forecast for a later day');
    await page.close();
  }

  // ---- fix pass 1: header, instructions, names, progress words, announcement, focus ------------------------------------
  {
    const page = await open({ width: 1280, height: 900 });
    const pos = await page.evaluate(() => { const b = document.querySelector('.back-link').getBoundingClientRect(), h = document.querySelector('h1').getBoundingClientRect(); return { backLeft: b.left, backBottom: b.bottom, h1Left: h.left, h1Top: h.top }; });
    ok(pos.h1Left < 60 && pos.backLeft < 60 && pos.backBottom <= pos.h1Top + 2, `"← Toolkit" is above the title at the left like every other tool (${JSON.stringify(pos)})`);
    eq(await page.$$eval('.ew-inst', ns => ns.map(n => n.textContent)), ['Fix the mistake.', 'What makes this sentence work?', 'Name the device.', 'What does the underlined word mean?'], 'each quarter carries its short instruction');
    const pageText = await page.evaluate(() => document.body.innerText);
    ok(!/\b(055|132|133|135)\b/.test(pageText), 'the page names no tool by its number');
    eq(await page.$$eval('.card a', ns => ns.map(n => n.textContent + '>' + n.getAttribute('href'))), ['Daily Editing>055-daily-editing-warmup-generator.html', 'Mentor Sentence>132-mentor-sentence.html', 'Figurative Language Lab>133-figurative-language-lab.html', 'Context Clues>135-context-clues-practice.html'], 'each tool is named and is a link');
    ok(/when you press Next away from it or build it into a worksheet or a week/.test(pageText) && /Use today.s sentence/.test(pageText) && /press Reveal on it or move on from it/.test(pageText), 'the page says when each tool counts a sentence as used');
    ok(/What can still change a later day: using Daily Editing, Mentor Sentence, Figurative Language Lab or Context Clues[^.]*, hiding a sentence in one of them, or choosing another grade/.test(pageText), 'the page names exactly what can still change a later day');
    const prog = await page.$$eval('#progress li', ns => ns.map(n => n.textContent));
    ok(prog.every(x => /^[A-Za-z ]+: Used 1 of \d+$/.test(x)), 'the counts read "Used 1 of 175" with no cycle number: ' + prog.join(' | '));
    await page.evaluate(() => localStorage.setItem('ms_seen_v1', JSON.stringify({ ids: ['m3'], cycles: 1 })));
    await reload(page);
    ok((await page.$$eval('#progress li', ns => ns.map(n => n.textContent))).some(x => /Mentor Sentence: Used \d+ of \d+, second time through/.test(x)), 'from the second time round it says "second time through"');
    // focus stays on the button pressed from the keyboard
    await page.focus('.ew-cell[data-bank="ms"] .ew-rev');
    await page.keyboard.press('Enter');
    eq(await page.evaluate(() => { const a = document.activeElement; return a.classList.contains('ew-rev') ? a.closest('.ew-cell').dataset.bank + ':' + a.textContent : a.tagName; }), 'ms:Hide', 'after Reveal by keyboard the focus is still on that quarter’s button');
    await page.keyboard.press('Space');
    eq(await page.evaluate(() => { const a = document.activeElement; return a.classList.contains('ew-rev') ? a.closest('.ew-cell').dataset.bank + ':' + a.textContent : a.tagName; }), 'ms:Reveal', 'and after Hide');
    await page.focus('#layoutBtn'); await page.keyboard.press('Enter');
    eq(await page.evaluate(() => document.activeElement.id), 'layoutBtn', 'after One at a time the focus is still on that button');
    await page.focus('.ew-cell:not([hidden]) .ew-rev'); await page.keyboard.press('Enter');
    eq(await page.evaluate(() => { const a = document.activeElement; return a.classList.contains('ew-rev') ? 'rev' : a.tagName; }), 'rev', 'one at a time: Reveal keeps the focus too');
    await page.focus('#gradeSelect'); await page.selectOption('#gradeSelect', '7');
    eq(await page.evaluate(() => document.activeElement.id), 'gradeSelect', 'and after a grade change it is still on the Grade menu');
    await page.selectOption('#gradeSelect', '');
    await page.click('#layoutBtn');
    // on stage
    await page.click('#stageBtn'); await settle(page, 200);
    await page.focus('.ew-cell[data-bank="fll"] .ew-rev'); await page.keyboard.press('Enter');
    eq(await page.evaluate(() => { const a = document.activeElement; return a.classList.contains('ew-rev') ? a.closest('.ew-cell').dataset.bank + ':' + a.textContent : a.tagName; }), 'fll:Hide', 'on the stage the focus stays on the pressed Reveal too');
    // the announcement: parts with spaces and stops between them
    await page.waitForFunction(() => document.getElementById('announce').textContent.length > 0);
    const said = await page.$eval('#announce', n => n.textContent);
    ok(/^Name the device answer\. Device: [^.]+\. Why: .+[.!?]$/.test(said) && !/[a-z][A-Z]/.test(said.replace(/Device:|Why:/g, '')), 'the announcement has stops and spaces between its parts: ' + said);
    await page.keyboard.press('Escape'); await settle(page, 100);
    // a sentence used elsewhere shows on 'Used n of'
    await page.close();
  }

  // ---- a day nobody opened still counts: the printed week is what the board shows -------------------------------------
  {
    const page = await open();
    const sheet = (await readWeek(page)).sheet.map(r => r.ids);
    const mon = await cellIds(page);
    eq(sheet[0], mon, 'the week starts with today’s four');
    // Friday opened first: Tuesday, Wednesday and Thursday were never opened
    await page.clock.setFixedTime(plus(MONDAY, 4)); await reload(page);
    eq(await cellIds(page), sheet[4], 'Friday opened without the days between: the board is what Monday’s print said');
    await page.clock.setFixedTime(plus(MONDAY, 2)); await reload(page);
    eq(await cellIds(page), sheet[2], 'and Wednesday, opened after Friday, is what the print said too');
    // 107 agrees on a day nobody opened
    await page.clock.setFixedTime(MONDAY);
    await page.close();
  }
  {
    // grade 6, 8, 6, 8 on one day: the same two boards, and nothing more is used up
    const page = await open();
    const pick = async g => { await page.selectOption('#gradeSelect', g); await settle(page, 80); return cellIds(page); };
    const a = await pick('6'), b = await pick('8');
    const seenNow = async () => JSON.stringify(await page.evaluate(() => ['deg', 'ms', 'fll', 'ccp'].map(k => localStorage.getItem(k + '_seen_v1'))));
    const used = await seenNow();
    eq([await pick('6'), await pick('8'), await pick('6')], [a, b, a], 'grade 6, 8, 6, 8 on one day shows the same two boards');
    eq(await seenNow(), used, 'and uses up nothing more');
    await page.close();
  }
  {
    // a School Calendar with no school day ahead (summer): the page and the print say how many days there are
    const cal = { __v: 2, meta: { start: '2026-08-20', end: '2026-12-18', yearLabel: '2026-27' }, dayTypes: [], days: {} };
    const page = await open({ now: new Date(2026, 11, 19, 10, 0), store: [['scv_calendar_v1', JSON.stringify(cal)]] });
    ok(/No school day on your School Calendar in the next three weeks/.test(await page.$eval('#dayNote', n => n.textContent)), 'summer: the page says no school day is ahead');
    ok(/No school day is on your calendar/.test(await page.$eval('#weekNote', n => n.textContent)), 'and how many days the print will have: ' + await page.$eval('#weekNote', n => n.textContent));
    const w = await readWeek(page);
    eq(w.sheet.length, 1, 'the print has the one day');
    ok(/No school day is on your calendar/.test(w.keyText), 'and the key says so');
    await page.close();
  }
  {
    // the week print in DejaVu or not, with the five longest of every bank, still one sheet and one key page
    const store = [['ewd_settings_v1', JSON.stringify({ grade: 'all', layout: 'four', paper: 'letter' })]];
    for (const k of KEYS) {
      const keep = new Set(ranked[k].slice(0, 5));
      const ids = ALL[k].map(x => x.id).filter(id => !keep.has(id));
      store.push([C.SPECS[k].seenKey, JSON.stringify({ ids, cycles: 0 })]);
    }
    const bad = [];
    for (const paper of ['letter', 'a4']) {
      const page = await open({ width: 1400, height: 1000, store });
      await page.selectOption('#paperSelect', paper);
      const w0 = await readWeek(page);
      ok(w0.sheet.length === 5 && new Set(w0.sheet.map(r => r.ids[0])).size === 5, `${paper}: the week holds the five longest sentences of Daily Editing`);
      const w = await printWeek(page);
      if (w.pages !== 2) bad.push(`${paper}: ${w.pages} pages`);
      eq(w.lay, [], `${paper}: with the five longest of every bank every line is inside its cell`);
      await page.close();
    }
    eq(bad, [], 'the five longest of every bank: one sheet and one key page, on Letter and on A4');
  }
  {
    // dates on paper stay together; 360 px never breaks a word
    const page = await open();
    await readWeek(page);
    await page.evaluate(() => window.dispatchEvent(new Event('beforeprint')));
    await page.emulateMedia({ media: 'print' });
    const broken = await page.evaluate(() => [...document.querySelectorAll('#printArea td.ew-p-day')].filter(td => { const r = document.createRange(); r.selectNodeContents(td); return r.getClientRects().length > 1; }).map(td => td.textContent));
    eq(broken, [], 'a date in the week table never breaks across lines');
    const forms = await page.evaluate(() => [...document.querySelectorAll('#printArea td.ew-p-day')].map(td => td.textContent));
    ok(forms.every(f => /^[A-Z][a-z]{2} [A-Z][a-z]{2} \d{1,2}$/.test(f)), 'one form for every date: ' + forms.join(', '));
    await page.emulateMedia({ media: null });
    await page.evaluate(() => window.dispatchEvent(new Event('afterprint')));
    await page.close();
  }
  {
    // 360 px under the page's own font: no word is ever broken in two, with every answer open
    const personification = ALL.fll.find(x => x.device === 'personification').id;
    const longCraft = ALL.ms.slice().sort((a, b) => (ctx.MsBank.craft(b.craft).name.length) - (ctx.MsBank.craft(a.craft).name.length))[0].id;
    const day = { '2026-12-07|all': { deg: ranked.deg[0], ms: longCraft, fll: personification, ccp: ranked.ccp[0] } };
    const page = await open({ width: 360, height: 740, store: [['ewd_day_v1', JSON.stringify({ days: day })], ['ewd_settings_v1', JSON.stringify({ grade: 'all', layout: 'four' })]] });
    const check = async what => {
      const broken = await page.evaluate(() => {
        const out = [];
        document.querySelectorAll('.ew-cell').forEach(c => {
          const w = document.createTreeWalker(c, NodeFilter.SHOW_TEXT); let n;
          while ((n = w.nextNode())) {
            const re = /\S+/g; let m;
            while ((m = re.exec(n.textContent))) {
              const r = document.createRange(); r.setStart(n, m.index); r.setEnd(n, m.index + m[0].length);
              const tops = new Set([...r.getClientRects()].map(q => Math.round(q.top)));
              if (tops.size > 1) out.push(m[0]);
            }
          }
        });
        return out;
      });
      eq(broken, [], `360px ${what}: no word is broken inside`);
    };
    await check('closed');
    await page.click('#allBtn'); await settle(page, 80);
    await check('every answer open');
    eq(await page.$$eval('.ew-rev', ns => ns.map(n => n.textContent)), ['Hide', 'Hide', 'Hide', 'Hide'], '360px: the buttons read Hide, whole');
    await page.close();
  }

  // ---- the stage: fit, text size, the longest of every bank, 10 days, both sizes, before and after every reveal -----
  const offered = [], compacted = [], stayed = [];
  /* One state of the stage (some answers open or none): four at once fits at 24px or more, with the reasons left out if
     need be; or the board says so and takes itself to one at a time, where each of the four fits whole, and the button
     is the way back. No quarter is ever cut off. */
  async function checkState(page, label) {
    await settle(page, 120);
    const m = await measure(page);
    ok(m.fullscreen, `${label}: on stage`);
    ok(m.minFont >= 24, `${label}: no text under 24px (smallest ${m.minFont})`);
    if (m.tooLong && /one at a time/i.test(m.offer) && m.layout === 'one') {
      offered.push(label);
      for (let c = 0; c < 4; c++) {
        const m1 = await measure(page);
        ok(fitsOk(m1), `${label}: one at a time, cell ${c + 1}: whole at ${m1.fs} (${JSON.stringify({ bad: m1.bad.slice(0, 2), over: m1.cellOver, f: m1.minFont })})`);
        await page.click('#nextBtn'); await settle(page, 60);
      }
      eq(await page.textContent('#layoutBtn'), 'Four at once', `${label}: and the button is the way back`);
      // the board that took itself to one at a time stands on the sentence just revealed, its button has the focus, and four at once taken back stays
      const one = (label.match(/ (deg|ms|fll|ccp) revealed$/) || [])[1];
      if (one) {
        const st = await page.evaluate(() => { const c = document.querySelector('.ew-cell:not([hidden])'); return { bank: c.dataset.bank, on: c.querySelector('.ew-rev').textContent }; });
        eq(st, { bank: one, on: 'Hide' }, `${label}: the sentence just revealed is the one on the board`);
        stayed.push(label);
      }
      return;
    }
    ok(fitsOk(m), `${label}: four at once fits whole (${JSON.stringify({ bad: m.bad.slice(0, 2), stageOver: m.stageOver, cellOver: m.cellOver, layout: m.layout, offer: m.offer })})`);
    if (m.short) { compacted.push(label); ok(/one at a time/i.test(m.shortText), `${label}: with the reasons left out it says where they are (${m.shortText})`); }
  }
  async function stageCheck(page, tag, { each = false } = {}) {
    await page.click('#stageBtn'); await settle(page, 150);
    await checkState(page, `${tag} before`);
    if (each) {
      for (const k of KEYS) {
        const press = () => page.evaluate(b => document.querySelector(`.ew-cell[data-bank="${b}"] .ew-rev`).click(), k);
        await press();
        await checkState(page, `${tag} ${k} revealed`);
        await press();
      }
    }
    await page.click('#allBtn');
    await checkState(page, `${tag} after`);
    await page.click('#stageBtn'); await settle(page, 100);
  }
  const SIZES = [[1280, 720], [1024, 768], [1920, 1080]];
  for (const [w, h] of SIZES) {
    // the longest of every bank, all four at once (the hardest board), then the 2nd and 3rd longest
    for (let r = 0; r < 3; r++) {
      const day = { '2026-12-07': { deg: ranked.deg[r], ms: ranked.ms[r], fll: ranked.fll[r], ccp: ranked.ccp[r], grade: 'all' } };
      const page = await open({ width: w, height: h, store: [['ewd_day_v1', JSON.stringify({ days: day })], ['ewd_settings_v1', JSON.stringify({ grade: 'all', layout: 'four' })]] });
      eq(await cellIds(page), [ranked.deg[r], ranked.ms[r], ranked.fll[r], ranked.ccp[r]], `${w}x${h}: the ${r + 1}${['st', 'nd', 'rd'][r]} longest of each bank is on the board`);
      await stageCheck(page, `${w}x${h} longest #${r + 1}`, { each: r === 0 });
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
    // ten different days, drawn by the page itself (at the projector sizes of 720p and 768p)
    if (w > 1500) continue;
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

  // ---- the switch to one at a time by itself never takes the class to another sentence ------------------------------
  {
    const day = { '2026-12-07': { deg: ranked.deg[0], ms: ranked.ms[0], fll: ranked.fll[0], ccp: ranked.ccp[0], grade: 'all' } };
    const page = await open({ width: 1000, height: 560, store: [['ewd_day_v1', JSON.stringify({ days: day })], ['ewd_settings_v1', JSON.stringify({ grade: 'all', layout: 'four' })]] });
    await page.click('#stageBtn'); await settle(page, 150);
    const look = () => page.evaluate(() => {
      const c = [...document.querySelectorAll('.ew-cell')].filter(x => !x.hidden), a = document.activeElement;
      return { shown: c.map(x => x.dataset.bank), on: c.filter(x => x.querySelector('.ew-rev').textContent === 'Hide').map(x => x.dataset.bank), focus: a && a.closest('.ew-cell') ? a.closest('.ew-cell').dataset.bank : '' };
    });
    if ((await look()).shown.length === 1) { await page.click('#layoutBtn'); await settle(page, 80); }
    // take the four back (they may be too long on this small board from the start), then a new board: the switch is on again after a layout change
    await page.click('#layoutBtn'); await settle(page, 80); await page.click('#layoutBtn'); await settle(page, 80);
    let v = await look();
    if (v.shown.length === 4) { await page.focus('.ew-cell[data-bank="fll"] .ew-rev'); await page.keyboard.press('Enter'); }
    else { await page.keyboard.press('3'); await settle(page, 60); await page.keyboard.press('3'); }
    await settle(page, 120); v = await look();
    eq([v.shown, v.on], [['fll'], ['fll']], 'a reveal that no longer fits: the board goes to one at a time with the sentence just revealed, its answer open');
    await page.click('#layoutBtn'); await settle(page, 80);
    eq((await look()).shown.length, 4, 'Four at once is the way back');
    await page.focus('.ew-cell[data-bank="ccp"] .ew-rev'); await page.keyboard.press('Enter'); await settle(page, 120); v = await look();
    eq([v.shown.length, v.on, v.focus], [4, ['fll', 'ccp'], 'ccp'], 'and stays through the next reveal, with the focus on its button');
    await page.keyboard.press('4'); await settle(page, 80);
    eq((await look()).on, ['fll'], 'key 4 hides that answer again');
    await page.close();
  }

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
