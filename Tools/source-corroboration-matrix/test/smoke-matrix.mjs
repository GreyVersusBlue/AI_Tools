// smoke-matrix.mjs — the page of 093 Source Corroboration Matrix (H22), driven in Chromium.
//
//   node Tools/source-corroboration-matrix/test/smoke-matrix.mjs   (npm run test:source-matrix)
//
// Pins: a first visit (no sources, no key, the blank grid prints); the Boston Massacre example loads beside
// what is saved, never over it, and shows its key; sources are added, edited and kept after a reload, in
// the scm: keys only; the three levels print different headers (Academic's starters, Honors plain, Honors
// GT's closing questions); the blank sheet is six empty rows, the filled-in sheet names the sources and
// ticks no reliability box, the key ticks one per row; Chromium's PDF of the blank and of six filled-in
// sources is ONE landscape Letter page at every level; Ctrl+P with no button pressed prints the student
// sheet; a ?matrix= link round-trips (sources, level, key) as a new matrix, never over one, and its text
// stays text; a junk link is refused; axe finds nothing serious, light and dark. print() is stubbed.
// WH23 (AI-401): the worked-example menu lists the four examples, Boston first and chosen; each loads
// through the menu and Load as its own matrix with its sources lettered and its teacher key showing (one
// key row per source, "has a point of view", never "biased"), and its filled-in student sheet is one PDF
// page; the menu and Load sit side by side inside the card with the longest label not cut off at 1280x720
// and 1024x768, and at 360 px both stay inside the card and the page does not scroll sideways. Run it
// under other fonts with FONTCONFIG_FILE.
//
// Port 8806. Exits 1 on any failure.
import { serve, launch, prepPage, settle, a11yScan } from '../../board-check/harness.mjs';

const PORT = 8806;
const BASE = `http://127.0.0.1:${PORT}`;
const URL = `${BASE}/Tools/093-source-corroboration-matrix.html`;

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
const text = (page, sel) => page.$eval(sel, e => e.textContent.trim());
const sheet = page => page.evaluate(() => {
  const a = document.getElementById('printArea');
  const rows = [...a.querySelectorAll('.scm-sheet tbody tr')].map(tr => [...tr.children].map(td => td.textContent.trim()));
  return {
    title: (a.querySelector('.scm-sheet h3') || {}).textContent || '',
    dir: (a.querySelector('.scm-dir') || {}).textContent || '',
    heads: [...a.querySelectorAll('.scm-sheet thead th')].map(th => th.firstChild ? th.firstChild.textContent : ''),
    starters: a.querySelectorAll('.scm-starter').length,
    closing: [...a.querySelectorAll('.scm-closing p')].map(p => p.textContent),
    rows, boxes: a.querySelectorAll('.scm-box').length,
    ticks: [...a.querySelectorAll('.scm-box .b')].filter(b => b.textContent).length,
  };
});
async function press(page, id) { await page.click('#' + id); await settle(page, 100); }
const pdfOf = async page => { await page.emulateMedia({ media: null }); return page.pdf({ preferCSSPageSize: true, printBackground: false }); };
const six = level => ({ name: 'Six', level, prefill: 'sources', title: 'A made-up question that runs on and on for a while to wrap',
  intro: 'Made-up background. '.repeat(14).trim(),
  rows: Array.from({ length: 6 }, (_, i) => ({ title: `Made-up source ${i + 1} with a long title that wraps over more than one line`, creator: 'An invented writer', date: String(1800 + i), type: 'letter', note: '' })) });
const store = doc => [['scm:list', JSON.stringify([doc.name])], ['scm:current', doc.name], ['scm:data:' + doc.name, JSON.stringify(doc)]];

try {
  console.log('093 Source Corroboration Matrix: first visit, example, sources, levels, prints, one landscape page, share, a11y');

  // ---- a first visit ----
  {
    const page = await open();
    eq(await page.$$eval('#srcList fieldset', f => f.length), 0, 'a first visit has no sources');
    ok(await page.$eval('#keyCard', c => c.hidden), 'and no key card');
    ok(await page.$eval('#printKeyBtn', b => b.disabled) && await page.$eval('#previewKeyBtn', b => b.disabled), 'and the key cannot be printed');
    eq(await page.$$eval('#levelSelect option', o => o.map(x => x.textContent)), ['Academic', 'Honors', 'Honors GT'], 'the three levels, from Levels');
    await press(page, 'printSheetBtn');
    const s = await sheet(page);
    eq([s.rows.length, s.title, await page.evaluate(() => window.__printCalls)], [6, 'Source corroboration matrix', 1], 'with no sources the student sheet is the blank grid of six rows, and it prints');

    // ---- the example, beside what is saved ----
    await page.fill('#titleInput', 'My own question'); await page.press('#titleInput', 'Tab'); await settle(page, 50);
    await press(page, 'exampleBtn');
    eq(await page.$eval('#projName', i => i.value), 'Boston Massacre (example)', 'the example loads as its own matrix');
    eq(await page.$$eval('#projSwitch option', o => o.map(x => x.value)), ['New matrix', 'Boston Massacre (example)'], 'beside the one already here');
    eq(await page.$$eval('#srcList fieldset legend', l => l.map(x => x.textContent)), ['Source A', 'Source B', 'Source C', 'Source D', 'Source E'], 'with five sources, lettered');
    ok(!(await page.$eval('#keyCard', c => c.hidden)), 'its key card shows');
    eq(await page.$$eval('#keyWrap tbody tr', r => r.length), 5, 'a sample judgment for each source');
    ok(/Has a Patriot point of view/.test(await text(page, '#keyWrap')) && !/\bbiased\b/i.test(await text(page, '#keyWrap')), 'the key says "has a point of view", never "biased"');
    await press(page, 'exampleBtn');
    eq(await page.$eval('#projName', i => i.value), 'Boston Massacre (example) (2)', 'loading it again adds a second copy, never over the first');
    await page.selectOption('#projSwitch', 'New matrix'); await settle(page, 100);
    eq(await page.$eval('#titleInput', i => i.value), 'My own question', 'and the teacher\'s own matrix is untouched');

    // ---- add and edit a source; it comes back after a reload ----
    await press(page, 'addBtn');
    await page.fill('#src0-title', 'A made-up diary'); await page.fill('#src0-creator', 'An invented sailor');
    await page.fill('#src0-date', '1771'); await page.fill('#src0-type', 'diary'); await page.press('#src0-type', 'Tab');
    await page.fill('#src0-note', 'Only for me.'); await page.press('#src0-note', 'Tab');
    await page.selectOption('#levelSelect', 'honors');
    await settle(page, 50);
    await page.reload({ waitUntil: 'load' }); await settle(page, 200);
    eq([await page.$eval('#src0-title', i => i.value), await page.$eval('#src0-date', i => i.value), await page.$eval('#levelSelect', s => s.value)],
      ['A made-up diary', '1771', 'honors'], 'a source and the level come back after a reload');
    const keys = await page.evaluate(() => Object.keys(localStorage).filter(k => k !== 'gvb-a11y-prefs').sort());
    ok(keys.length && keys.every(k => /^scm:(list|current|data:.+)$/.test(k)), 'the page stores only scm: keys (' + keys.join(', ') + ')');
    await press(page, 'printSheetBtn');
    const one = await sheet(page);
    eq(one.rows.map(r => r.slice(0, 3)), [['A', 'A made-up diary (diary)', 'An invented sailor, 1771']], 'the filled-in sheet names the source, its maker and date');
    ok(!JSON.stringify(one).includes('Only for me'), 'the teacher\'s notes are not printed');
    // removing it
    await press(page, 'addBtn');
    eq(await page.$$eval('#srcList fieldset', f => f.length), 2, 'a second source is added');
    await page.click('#srcList fieldset:nth-of-type(1) button.danger'); await settle(page, 100);
    eq([await page.$$eval('#srcList fieldset', f => f.length), await page.$eval('#src0-title', i => i.value)], [1, ''], 'removing A moves B up to A');
    eq(page.__errs, [], 'no page errors');
    eq(page.__blocked, [], 'no offsite requests');
    await page.context().close();
  }

  // ---- three levels print three different headers; blank / filled / key ----
  {
    const page = await open();
    await press(page, 'exampleBtn');
    const got = {};
    for (const lv of ['academic', 'honors', 'gt']) {
      await page.selectOption('#levelSelect', lv); await settle(page, 50);
      await press(page, 'printSheetBtn');
      got[lv] = await sheet(page);
    }
    eq([got.academic.starters, got.honors.starters, got.gt.starters], [6, 0, 0], 'Academic prints a starter under each judgment heading; Honors and GT do not');
    eq([got.academic.closing.length, got.honors.closing.length, got.gt.closing], [0, 0, ['Which claim do two or more sources support?', 'Which claim stands alone?']], 'only Honors GT ends with the two closing questions');
    eq(new Set([got.academic.dir, got.honors.dir, got.gt.dir]).size, 3, 'each level has its own directions line');
    eq(got.honors.heads.slice(1), ['Source', 'Who made it and when', 'Why they made it (purpose)', 'Point of view or bias', 'How reliable? (1 Low to 4 High)', 'What it adds that the others do not', 'Agrees or disagrees with (letters)'], 'the seven fixed column heads');
    const f = got.honors;
    eq([f.rows.length, f.title, f.boxes, f.ticks], [5, 'Why did the Boston Massacre have two stories?', 20, 0], 'the filled-in sheet: five sources, four reliability boxes each, none ticked');
    ok(f.rows.every(r => r[1] && r[2] && !r[3] && !r[4] && !r[6] && !r[7]), 'source and maker filled in; purpose, point of view, adds and agrees left empty');
    ok(!/agree|disagree/i.test(f.rows.map(r => r.slice(3).join('')).join('')), 'no comparison answers on the student sheet');
    await page.check('#fillBlank'); await settle(page, 50);
    await press(page, 'printSheetBtn');
    const b = await sheet(page);
    eq([b.rows.length, b.rows.every(r => r.slice(1).every((c, i) => i === 4 ? c === '1234LowHigh' : c === '')), b.ticks], [6, true, 0], 'the blank sheet is six empty rows (only the reliability scale printed), A to F, scoring nothing');
    eq(b.rows.map(r => r[0]).join(''), 'ABCDEF', 'lettered A to F');
    await press(page, 'printKeyBtn');
    const k = await sheet(page);
    eq([k.rows.length, k.ticks, k.starters, k.closing.length], [5, 5, 0, 0], 'the key: five rows, one box ticked in each, no starters or closing lines');
    ok(/teacher key/.test(k.title) && k.rows.every(r => r[3] && r[4] && r[6] && r[7]), 'and every judgment filled in');
    // Ctrl+P with no button: the student sheet, as chosen
    await page.evaluate(() => { window.dispatchEvent(new Event('afterprint')); document.getElementById('printArea').textContent = ''; window.dispatchEvent(new Event('beforeprint')); });
    eq((await sheet(page)).rows.length, 6, 'Ctrl+P with no button pressed prints the student sheet (blank, as chosen)');
    await page.context().close();
  }

  // ---- ONE landscape page: blank and six filled-in sources, every level ----
  for (const lv of ['academic', 'honors', 'gt']) {
    for (const prefill of ['blank', 'sources']) {
      const page = await open({ store: store({ ...six(lv), prefill }) });
      await press(page, 'printSheetBtn');
      eq((await sheet(page)).rows.length, 6, `${lv}, ${prefill}: six rows`);
      const pdf = await pdfOf(page);
      eq(pdfPages(pdf), 1, `${lv}, ${prefill}: Chromium's PDF is one page`);
      eq(mediaBoxes(pdf), ['/MediaBox [0 0 792 612]'], `${lv}, ${prefill}: landscape Letter`);
      await page.context().close();
    }
  }

  // ---- share: a ?matrix= link round-trips as a new matrix ----
  {
    const page = await open();
    await press(page, 'exampleBtn');
    await page.selectOption('#levelSelect', 'gt'); await settle(page, 50);
    const link = await page.evaluate(() => {
      const d = JSON.parse(localStorage.getItem('scm:data:' + localStorage.getItem('scm:current')));
      d.title = '<img src=x onerror="window.__xss=1">Shared';
      return StateLink.buildShareUrl('matrix', d, { base: location.href.split('?')[0] });
    });
    await page.context().close();
    const p2 = await open({ url: link, store: store({ name: 'Boston Massacre (example)', level: 'honors', prefill: 'blank', title: 'Mine', intro: '', rows: [] }) });
    eq(await p2.$eval('#projName', i => i.value), 'Boston Massacre (example) (2)', 'an arrival is saved under a free name, never over a matrix with its name');
    eq(await p2.$$eval('#projSwitch option', o => o.length), 2, 'beside the one already here');
    eq([await p2.$eval('#levelSelect', s => s.value), await p2.$$eval('#srcList fieldset', f => f.length), await p2.$$eval('#keyWrap tbody tr', r => r.length)],
      ['gt', 5, 5], 'the level, the five sources and the key all came through');
    eq(await p2.$eval('#titleInput', i => i.value), '<img src=x onerror="window.__xss=1">Shared', 'a title from a link is text');
    await press(p2, 'printSheetBtn');
    eq([await p2.evaluate(() => window.__xss || 0), await p2.$$eval('#printArea img', i => i.length)], [0, 0], 'and stays text on the sheet');
    ok(!/[?&]matrix=/.test(p2.url()), 'the link parameter is taken off the address');
    await p2.selectOption('#projSwitch', 'Boston Massacre (example)'); await settle(p2, 100);
    eq(await p2.$eval('#titleInput', i => i.value), 'Mine', 'the matrix already here is unchanged');
    await p2.context().close();
    const p3 = await open({ url: URL + '?matrix=not-a-real-link' });
    ok((await text(p3, '#note')).length > 0 && await p3.$eval('#note', n => n.classList.contains('error')), 'a junk link is refused with a message');
    eq(await p3.evaluate(() => Object.keys(localStorage).filter(k => k.startsWith('scm:data:')).length), 0, 'and saves nothing');
    await p3.context().close();
  }

  // ---- WH23: each worked example through the menu and Load ----
  {
    const page = await open();
    const opts = await page.$$eval('#exampleSelect option', o => o.map(x => [x.value, x.textContent]));
    eq(opts.map(o => o[0]), ['boston', 'lexington', 'tonkin', 'alamo'], 'the menu lists the four examples, Boston first');
    eq(await page.$eval('#exampleSelect', s => s.value), 'boston', 'Boston is chosen on arrival');
    ok(await page.$eval('label[for="exampleSelect"]', l => l.textContent.trim().length > 0), 'the menu has a visible label');
    const want = await page.evaluate(() => window.ScmExample.list().map(e => { const d = window.ScmExample.doc(e.key); return [e.key, d.name, d.title, d.rows.length]; }));
    const seen = [];
    for (const [k, name, title, n] of want) {
      await page.selectOption('#exampleSelect', k);
      await press(page, 'exampleBtn');
      seen.push(name);
      eq([await page.$eval('#projName', i => i.value), await page.$eval('#titleInput', i => i.value)], [name, title], `${k}: loads as its own matrix, with its question`);
      eq(await page.$$eval('#srcList fieldset legend', l => l.length), n, `${k}: its ${n} sources`);
      ok(!(await page.$eval('#keyCard', c => c.hidden)) && !(await page.$eval('#printKeyBtn', b => b.disabled)), `${k}: its teacher key shows and can be printed`);
      eq(await page.$$eval('#keyWrap tbody tr', r => r.length), n, `${k}: one sample judgment per source`);
      const kt = await text(page, '#keyWrap');
      ok(/Has .*point of view/.test(kt) && !/\bbiased\b/i.test(kt), `${k}: the key says "has a point of view", never "biased"`);
      await press(page, 'printSheetBtn');
      eq(pdfPages(await pdfOf(page)), 1, `${k}: the filled-in student sheet is one landscape page`);
      await page.emulateMedia({ media: 'screen' });
      await press(page, 'printKeyBtn');
      eq((await sheet(page)).ticks, n, `${k}: the printed key ticks one reliability box per source`);
    }
    eq(await page.$$eval('#projSwitch option', o => o.map(x => x.value)), seen, 'the four examples sit side by side; none replaced another');
    eq(page.__errs, [], 'no page errors');
    await page.context().close();
  }

  // ---- WH23: the menu's layout at projector sizes, and no sideways scroll on a phone ----
  for (const [w, h] of [[1280, 720], [1024, 768], [360, 740]]) {
    const page = await prepPage(browser, BASE, { width: w, height: h });
    await page.goto(URL, { waitUntil: 'load' }); await settle(page, 200);
    const g = await page.evaluate(() => {
      const r = id => document.getElementById(id).getBoundingClientRect();
      const s = document.getElementById('exampleSelect'), sel = r('exampleSelect'), btn = r('exampleBtn');
      const card = s.closest('.card').getBoundingClientRect();
      const c = document.createElement('canvas').getContext('2d');
      c.font = getComputedStyle(s).font;
      const widest = Math.max(...[...s.options].map(o => c.measureText(o.textContent).width));
      return { sel, btn, card, widest, room: s.clientWidth, sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth };
    });
    const inCard = b => b.left >= g.card.left - 0.5 && b.right <= g.card.right + 0.5;
    ok(inCard(g.sel) && inCard(g.btn), `${w}x${h}: the menu and Load are inside the card`);
    if (w > 360) ok(Math.abs(g.sel.top - g.btn.top) < 6 && g.sel.right <= g.btn.left, `${w}x${h}: the menu and Load sit side by side`);
    ok(g.room >= g.widest + 24 || w === 360, `${w}x${h}: the longest example name fits in the menu (${Math.round(g.widest)} px of text, ${g.room} px of box)`);
    ok(g.sw <= g.cw, `${w}x${h}: no sideways scroll (${g.sw} > ${g.cw})`);
    await page.context().close();
  }

  // ---- axe, light and dark, with the example loaded ----
  for (const dark of [false, true]) {
    const page = await open({ dark });
    await press(page, 'exampleBtn');
    const v = await a11yScan(page, { impact: 'serious' });
    eq(v.map(x => x.id), [], `axe finds nothing serious (${dark ? 'dark' : 'light'})`);
    await page.context().close();
  }
  // ---- AI-458: saved work is never written over (New, a share link, Rename, a damaged save, Delete) and Ctrl+P after a closed preview ----
  {
    const T = { file: '093-source-corroboration-matrix.html', p: 'scm:', def: 'New matrix', nu: '#newBtn', del: '#delBtn', share: 'matrix', edit: '#introInput', preview: '#previewSheetBtn',
      rec: n => (({ name: n, level: 'academic', title: 'REALMARK', intro: '', prefill: 'sources', rows: [] })) };
    const N80 = 'N'.repeat(80), N81 = N80 + 'X';
    const seedOf = (saves, current) => {
      const o = [[T.p + 'list', JSON.stringify(saves.map(s => s.name))]];
      saves.forEach(s => o.push([T.p + 'data:' + s.name, s.raw != null ? s.raw : JSON.stringify(T.rec(s.name))]));
      o.push([T.p + 'current', current || saves[0].name]);
      return o;
    };
    const swOpen = async (pairs, url, answer) => {
      const pg = await prepPage(browser, BASE, { width: 1280, height: 900 });
      pg.on('dialog', d => d.accept(answer));
      await pg.addInitScript(ps => { if (!sessionStorage.getItem('seeded')) { sessionStorage.setItem('seeded', '1'); ps.forEach(([k, v]) => localStorage.setItem(k, v)); } window.print = () => {}; }, pairs);
      await pg.goto(url || `${BASE}/Tools/${T.file}`, { waitUntil: 'load' }); await settle(pg, 200);
      return pg;
    };
    const real = (pg, name) => pg.evaluate(k => (localStorage.getItem(k) || '').includes('REALMARK'), T.p + 'data:' + name);
    const stored = (pg, name) => pg.evaluate(k => localStorage.getItem(k), T.p + 'data:' + name);
    const edit = async pg => { if (T.edit) { await pg.fill(T.edit, 'EDITED'); await pg.dispatchEvent(T.edit, 'change'); await settle(pg, 200); } };
    let pg = await swOpen(seedOf([{ name: 'Mine' }]), null, 'Mine');
    await pg.click(T.nu); await settle(pg, 150);
    ok(await real(pg, 'Mine'), 'saved work: New typed with a name that is saved does not write over it');
    await pg.context().close();
    pg = await swOpen(seedOf([{ name: N80 }]), null, N80);
    await pg.click(T.nu); await settle(pg, 150);
    ok(await real(pg, N80), 'saved work: New typed with an 80-character saved name does not write over it');
    ok(await pg.evaluate(p => JSON.parse(localStorage.getItem(p + 'list')).length, T.p) === 2, 'saved work: and it is a second save');
    await pg.context().close();
    pg = await swOpen(seedOf([{ name: 'Other' }]));
    const link = await pg.evaluate(([p, param, n]) => { const d = JSON.parse(localStorage.getItem(p + 'data:Other').replace(/REALMARK/g, 'ARRIVAL')); d.name = n; return StateLink.buildShareUrl(param, d, { base: location.href.split('?')[0] }); }, [T.p, T.share, N80]);
    await pg.context().close();
    pg = await swOpen(seedOf([{ name: N80 }]), link);
    ok(await real(pg, N80), 'saved work: a share link named like an 80-character saved name does not write over it');
    ok((await pg.$eval('#projName', i => i.value)) !== N80, 'saved work: the arrival opens under another name');
    await pg.context().close();
    for (const [label, saves, current] of [
      ['a damaged current save', [{ name: 'Bad', raw: '{{{' }, { name: T.def }], 'Bad'],
      ['a damaged first save and no current one', [{ name: 'Bad', raw: '{{{' }, { name: T.def }], 'Gone'] ]) {
      pg = await swOpen(seedOf(saves, current));
      await edit(pg);
      ok(await real(pg, T.def), `saved work: ${label} does not open a blank over the real "${T.def}"`);
      eq(await stored(pg, 'Bad'), '{{{', `saved work: ${label} stays stored as it was`);
      await pg.context().close();
    }
    pg = await swOpen(seedOf([{ name: T.def, raw: '{{{' }], T.def));
    await edit(pg);
    eq(await stored(pg, T.def), '{{{', 'saved work: a damaged save is not written over by the blank that opens');
    ok(await pg.evaluate(p => JSON.parse(localStorage.getItem(p + 'list')).length, T.p) === 2, 'saved work: the blank has its own name');
    await pg.context().close();
    pg = await swOpen(seedOf([{ name: 'A' }, { name: 'Bad', raw: '{{{' }, { name: T.def }], 'A'));
    await pg.click(T.del); await settle(pg, 150);
    ok(await real(pg, T.def), `saved work: Delete, with a damaged save first, does not open a blank over the real "${T.def}"`);
    await pg.context().close();
    pg = await swOpen(seedOf([{ name: N80 }, { name: 'Z' }], 'Z'));
    await pg.fill('#projName', N81); await pg.dispatchEvent('#projName', 'change'); await settle(pg, 150);
    await pg.reload({ waitUntil: 'load' }); await settle(pg, 200); await edit(pg);
    ok(await real(pg, N80), 'saved work: Rename to a name whose first 80 characters are a saved name does not write over it');
    await pg.context().close();
    // a save that cannot be read is not opened from the menu, and says so
    const LONG = 'W'.repeat(80);
    pg = await swOpen(seedOf([{ name: 'A' }, { name: LONG, raw: '{{{' }], 'A'));
    await pg.selectOption('#projSwitch', LONG); await settle(pg, 150);
    eq(await stored(pg, LONG), '{{{', 'saved work: choosing a damaged save leaves it stored');
    eq(await pg.$eval('#projName', i => i.value), 'A', 'saved work: and the page stays on the save that was open');
    for (const [vw, vh] of [[360, 740], [1024, 768], [1280, 720], [1920, 1080]]) {
      await pg.setViewportSize({ width: vw, height: vh }); await settle(pg, 150);
      const sw = await pg.evaluate(() => [document.documentElement.scrollWidth, document.documentElement.clientWidth]);
      ok(sw[0] <= sw[1], `saved work: the note naming an 80-character damaged save stays inside the page at ${vw} wide (scrollWidth ${sw[0]}, clientWidth ${sw[1]})`);
    }
    await pg.context().close();
    // Ctrl+P after a closed preview prints the current sheet, not the one the preview built
    pg = await swOpen(seedOf([{ name: 'Mine' }]));
    await pg.click(T.preview); await settle(pg, 300);
    await pg.keyboard.press('Escape'); await settle(pg, 300);
    await pg.evaluate(() => { document.getElementById('printArea').textContent = 'STALE SHEET'; window.dispatchEvent(new Event('beforeprint')); });
    ok(!(await pg.$eval('#printArea', a => a.textContent)).includes('STALE SHEET'), 'saved work: Ctrl+P after a closed preview builds the current sheet');
    await pg.context().close();
  }
  // ---- AI-458 fix pass: a junk list key never stops the page, the menu is rebuilt from the records, Rename never loses the old record ----
  {
    const T = { note: '#note', file: '093-source-corroboration-matrix.html', p: 'scm:', edit: '#introInput', rec: n => (({ name: n, level: 'academic', title: 'REALMARK', intro: '', prefill: 'sources', rows: [] })) };
    const raw0 = n => JSON.stringify(T.rec(n));
    const open2 = async (pairs, init, url) => {
      const pg = await prepPage(browser, BASE, { width: 1280, height: 900 });
      const errs = []; pg.on('pageerror', e => errs.push(String(e))); pg.__errs = errs;
      pg.on('dialog', d => d.accept());
      await pg.addInitScript(([ps, init]) => { if (!sessionStorage.getItem('seeded')) { sessionStorage.setItem('seeded', '1'); ps.forEach(([k, v]) => localStorage.setItem(k, v)); } window.print = () => {}; if (init) (0, eval)(init); }, [pairs, init || null]);
      await pg.goto(url || `${BASE}/Tools/${T.file}`, { waitUntil: 'load' }); await settle(pg, 200);
      return pg;
    };
    const edit2 = async pg => { if (T.edit) { await pg.fill(T.edit, 'EDITED'); await pg.dispatchEvent(T.edit, 'change'); await settle(pg, 200); } };
    const listOf = pg => pg.evaluate(p => { try { return JSON.parse(localStorage.getItem(p + 'list')); } catch (e) { return 'unreadable'; } }, T.p);
    const get2 = (pg, k) => pg.evaluate(k => localStorage.getItem(k), k);
    for (const junk of ['{"a":1}', 'null', '"text"', '[1,2', '7', '[null]', '[["A"]]', '[1,null,{},"A"]', '[]', 'MISSING']) {
      const pg = await open2([...(junk === 'MISSING' ? [] : [[T.p + 'list', junk]]), [T.p + 'data:A', raw0('A')], [T.p + 'data:B', raw0('B')], [T.p + 'current', 'A']]);
      ok(!pg.__errs.length, `fix pass: a list key holding ${junk} does not stop the page (${pg.__errs[0] || ''})`);
      eq(await pg.$eval('#projName', i => i.value), 'A', `fix pass: with ${junk} as the list, the current save still opens`);
      await edit2(pg);
      const l = await listOf(pg);
      ok(Array.isArray(l) && l.indexOf('A') > -1 && l.indexOf('B') > -1, `fix pass: with ${junk} as the list, the next save rebuilds the menu from the records (got ${JSON.stringify(l)})`);
      eq(await get2(pg, T.p + 'data:B'), raw0('B'), `fix pass: with ${junk} as the list, a record that was not open is byte-identical`);
      await pg.context().close();
    }
    {
      const pg = await open2([[T.p + 'list', JSON.stringify(['B', 'A'])], [T.p + 'data:A', raw0('A')], [T.p + 'data:B', raw0('B')], [T.p + 'current', 'A']]);
      await edit2(pg);
      eq(await listOf(pg), ['B', 'A'], 'fix pass: a readable list keeps its order');
      await pg.context().close();
    }
    {
      // storage that refuses a key it has not stored before (full): the old record survives a Rename byte for byte
      const full = "const _s = Storage.prototype.setItem; window.__full = false; Storage.prototype.setItem = function (k, v) { if (window.__full && this.getItem(k) === null) throw new DOMException('full', 'QuotaExceededError'); return _s.call(this, k, v); };";
      const pg = await open2([[T.p + 'list', JSON.stringify(['A', 'Z'])], [T.p + 'data:A', raw0('A')], [T.p + 'data:Z', raw0('Z')], [T.p + 'current', 'A']], full);
      await pg.evaluate(() => { window.__full = true; });
      await pg.fill('#projName', 'Renamed'); await pg.dispatchEvent('#projName', 'change'); await settle(pg, 200);
      eq(await get2(pg, T.p + 'data:A'), raw0('A'), 'fix pass: Rename with storage full leaves the old record byte-identical');
      eq(await get2(pg, T.p + 'data:Renamed'), null, 'fix pass: and writes nothing under the new name');
      eq(await pg.$eval('#projName', i => i.value), 'A', 'fix pass: and the name is put back in the box');
      eq(await listOf(pg), ['A', 'Z'], 'fix pass: and the list is as it was');
      ok(/could not rename/i.test(await pg.evaluate(sel => document.querySelector(sel).textContent, T.note)), 'fix pass: and the page says so');
      await pg.evaluate(() => { window.__full = false; });
      await pg.fill('#projName', 'Renamed'); await pg.dispatchEvent('#projName', 'change'); await settle(pg, 200);
      eq([await get2(pg, T.p + 'data:A'), (await get2(pg, T.p + 'data:Renamed')) !== null, await listOf(pg)], [null, true, ['Renamed', 'Z']], 'fix pass: with room, Rename moves the record (old gone, new there, the new name takes the old one in the list)');
      await pg.context().close();
    }
    // AI-460: fail each setItem of a Rename in turn; whenever it cannot finish everything is as it was
    for (let k = 1; k <= 5; k++) {
      const stub = "const _s = Storage.prototype.setItem; window.__failN = 0; window.__cnt = 0; Storage.prototype.setItem = function (kk, v) { if (window.__failN && ++window.__cnt === window.__failN) throw new DOMException('full', 'QuotaExceededError'); return _s.call(this, kk, v); };";
      const pg = await open2([[T.p + 'list', JSON.stringify(['A', 'Z'])], [T.p + 'data:A', raw0('A')], [T.p + 'data:Z', raw0('Z')], [T.p + 'current', 'A']], stub);
      const before = await pg.evaluate(([l, c, d]) => [localStorage.getItem(l), localStorage.getItem(c), localStorage.getItem(d)], [T.p + 'list', T.p + 'current', T.p + 'data:A']);
      await pg.evaluate(n => { window.__cnt = 0; window.__failN = n; }, k);
      await pg.fill('#projName', 'Renamed'); await pg.dispatchEvent('#projName', 'change'); await settle(pg, 300);
      await pg.evaluate(() => { window.__failN = 0; });
      const nt = await pg.evaluate(sel => document.querySelector(sel).textContent, T.note);
      const keys = await pg.evaluate(d => Object.keys(localStorage).filter(x => x.indexOf(d) === 0).sort(), T.p + 'data:');
      const after = await pg.evaluate(([l, c]) => [localStorage.getItem(l), localStorage.getItem(c)], [T.p + 'list', T.p + 'current']);
      if (/could not rename/i.test(nt)) {
        eq(await get2(pg, T.p + 'data:A'), before[2], `fix pass 2: rename write ${k} refused: the old record is byte-identical`);
        eq(await get2(pg, T.p + 'data:Renamed'), null, `fix pass 2: rename write ${k} refused: no second copy`);
        eq(after, [before[0], before[1]], `fix pass 2: rename write ${k} refused: the list and the pointer are as they were`);
        eq(await pg.$eval('#projName', i => i.value), 'A', `fix pass 2: rename write ${k} refused: the name is back in the box`);
      } else {
        eq(keys, [T.p + 'data:Renamed', T.p + 'data:Z'], `fix pass 2: rename write ${k}: finished with one record under the new name and none under the old`);
        eq(JSON.parse(after[0]), ['Renamed', 'Z'], `fix pass 2: rename write ${k}: the new name takes the old name's place in the list`);
        eq(after[1], 'Renamed', `fix pass 2: rename write ${k}: the pointer follows`);
      }
      await pg.context().close();
    }
    // AI-460: a shared link that cannot be saved is not reported as loaded
    {
      let pg = await open2([[T.p + 'list', JSON.stringify(['Other'])], [T.p + 'data:Other', raw0('Other')], [T.p + 'current', 'Other']]);
      const link = await pg.evaluate(([prm, rec]) => { const d = JSON.parse(rec); d.name = 'Fresh arrival'; return StateLink.buildShareUrl(prm, d, { base: location.href.split('?')[0] }); }, ['matrix', raw0('Other')]);
      await pg.context().close();
      const full = "const _s = Storage.prototype.setItem; Storage.prototype.setItem = function (k, v) { if (this.getItem(k) === null) throw new DOMException('full', 'QuotaExceededError'); return _s.call(this, k, v); };";
      pg = await open2([[T.p + 'list', JSON.stringify(['Other'])], [T.p + 'data:Other', raw0('Other')], [T.p + 'current', 'Other']], full, link);
      const nt = (await pg.evaluate(sel => document.querySelector(sel).textContent, T.note)).trim();
      ok(/could not save/i.test(nt) && !/^Loaded/.test(nt), `fix pass 2: a share link with storage full is not reported as loaded (note: ${JSON.stringify(nt)})`);
      await pg.context().close();
    }
  }
} catch (e) {
  failed++; console.log('  FAIL threw: ' + (e && e.stack || e));
} finally {
  await browser.close();
  server.close();
}
console.log(`${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
