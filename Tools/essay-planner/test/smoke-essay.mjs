// smoke-essay.mjs — the page of 157 Essay Planner (WE03), driven in Chromium.
//
//   node Tools/essay-planner/test/smoke-essay.mjs   (npm run test:essay-planner)
//   FONTCONFIG_FILE=~/.cache/selector-scratch/op/dejavu-fonts.conf node ...   (CI renders with DejaVu Sans only: run it both ways)
//
// Pins: a first visit (three bodies, five-family legend, sample bar, empty outline); the sample loads and clears; typing a
// topic, position and reasons builds the thesis and the outline follows it, a hand-written thesis wins; a hook, a transition
// and a quote frame reach the outline; bodies add and remove between 2 and 5, evidence between 1 and 3; everything survives a
// reload in ep: keys only; 111 import: a fixture paragraph becomes a body paragraph (claim, evidence and source, reasoning),
// 111's keys are byte-for-byte unchanged, and an empty 111 says so; each family has its own border style and the label word
// always; Present: every text 24 px or more at 1280x720 and 1024x768, a five-paragraph plan with three long pieces of
// evidence each is paged (nothing runs past the screen, nothing is lost, Back and Next and the arrow keys move); the blank
// organizer is 1 page for two bodies and at most 2 for five, the reference page adds a page, each family keeps its border
// style on paper; the filled outline prints marked and Ctrl+P prints it; a ?essay= link round-trips as a new plan and its
// text stays text, a junk link is refused; at 360 px nothing scrolls sideways; text stays inside its box in the outline,
// the boxes and Present at 1280x720, 1920x1080 and 1024x768; axe is clean light, dark and on Present. print() and the
// clipboard are stubbed.
//
// Port 10642. Exits 1 on any failure.
import { serve, launch, prepPage, settle, a11yScan } from '../../board-check/harness.mjs';

const PORT = 10642;
const BASE = `http://127.0.0.1:${PORT}`;
const URL = `${BASE}/Tools/157-essay-planner.html`;

let passed = 0, failed = 0;
const ok = (c, m) => { if (c) { passed++; return true; } failed++; console.log('  FAIL ' + m); return false; };
const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), `${m} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);
const pdfPages = buf => (buf.toString('latin1').match(/\/Type\s*\/Page[^s]/g) || []).length;

const server = await serve(PORT);
const browser = await launch();

async function open(opts = {}) {
  const page = await prepPage(browser, BASE, { width: opts.width || 1280, height: opts.height || 900 });
  page.on('dialog', d => d.accept());
  await page.addInitScript(([dark, pairs]) => {
    window.__printCalls = 0; window.print = () => { window.__printCalls++; };
    window.__copied = null;
    try { Object.defineProperty(navigator, 'clipboard', { value: { writeText: t => { window.__copied = t; return Promise.resolve(); } } }); } catch (e) { /* keep the real one */ }
    if (dark) localStorage.setItem('gvb-a11y-prefs', JSON.stringify({ theme: 'dark' }));
    (pairs || []).forEach(([k, v]) => { if (localStorage.getItem(k) === null) localStorage.setItem(k, v); });
  }, [!!opts.dark, opts.store || null]);
  await page.goto(opts.url || URL, { waitUntil: 'load' });
  await settle(page, 200);
  return page;
}
async function press(page, sel) { await page.click(sel.startsWith('#') || sel.startsWith('[') || sel.includes(' ') ? sel : '#' + sel); await settle(page, 100); }
const SAMPLE_BTN = '[data-sample-bar] button:has-text("Load a sample plan")';
const labels = (page, root = '#outline') => page.$$eval(root + ' .oline', ps => ps.map(p => p.querySelector('.chip').textContent));
const sentences = (page, root = '#outline') => page.$$eval(root + ' .oline', ps => ps.map(p => p.querySelector('p').textContent));
const sheetInfo = page => page.evaluate(() => {
  const s = document.querySelector('#printArea .ep-sheet');
  return s ? { chips: [...s.querySelectorAll('.chip')].map(c => c.textContent), text: s.textContent, lines: s.querySelectorAll('.oline').length } : null;
});
const pdfOf = async page => { await page.emulateMedia({ media: null }); return page.pdf({ preferCSSPageSize: true, printBackground: false }); };
const store = doc => [['ep:list', JSON.stringify([doc.name])], ['ep:current', doc.name], ['ep:data:' + doc.name, JSON.stringify(doc)]];
const CER = { name: 'Gym paragraph', question: 'Q?', claim: 'Our school needs a gym.', evidence: [{ text: 'Students had no place to play when it rained.', source: 'a made-up survey' }, { text: 'Gym class was held in the hall.', source: '' }],
  reasoning: 'A gym would keep students active all year.', counterclaim: 'A gym costs money.', rebuttal: 'Grants could pay.', stems: {} };
const cerStore = [['cer:list', JSON.stringify(['Gym paragraph'])], ['cer:data:Gym paragraph', JSON.stringify(CER)]];

// a long plan: five bodies, three long pieces of evidence each
const LONG = (() => {
  const w = 'The made-up committee wrote a long report about how students move through the halls at lunch and after school, with many details. ';
  return {
    name: 'Long plan', topic: 'longer recess', position: 'would help every student at our school', reasonForm: 'because',
    reasons: ['students need time to move around outside', 'students need time to rest their minds', 'students learn better after a real break'], thesis: '',
    hook: { type: 'story', text: w },
    bodies: Array.from({ length: 5 }, (_, i) => ({ transition: 'In addition,', claim: 'Claim number ' + (i + 1) + ': ' + w, frame: 'writes',
      evidence: [0, 1, 2].map(j => ({ text: w + 'Piece ' + (j + 1) + '.', source: 'made-up source ' + (j + 1) })), explanation: w })),
    conclusion: { move: 'summarize', text: w }
  };
})();

// every visible text element sits inside its box: no horizontal overflow of an element past its parent chain, no clipped text
const inside = (page, rootSel) => page.evaluate(sel => {
  const root = document.querySelector(sel); const bad = [];
  const rr = root.getBoundingClientRect();
  for (const e of root.querySelectorAll('*')) {
    if (!e.offsetParent && getComputedStyle(e).position !== 'fixed') continue;
    if (!e.childNodes.length || ![...e.childNodes].some(n => n.nodeType === 3 && n.textContent.trim())) continue;
    const r = e.getBoundingClientRect();
    if (r.width === 0) continue;
    if (r.right > rr.right + 1 || r.left < rr.left - 1) bad.push((e.id || e.className || e.tagName) + ' x ' + Math.round(r.left) + '-' + Math.round(r.right) + ' vs ' + Math.round(rr.left) + '-' + Math.round(rr.right));
    if (e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).overflowX === 'visible' && e.clientWidth > 0 && !['SELECT', 'OPTION', 'TEXTAREA', 'INPUT'].includes(e.tagName) && e.scrollWidth - e.clientWidth > 2 && getComputedStyle(e).display !== 'inline') bad.push('wide ' + (e.id || e.className || e.tagName));
  }
  return bad.slice(0, 6);
}, rootSel);

try {
  console.log('157 Essay Planner: first visit, sample, thesis, bodies, import from 111, borders, storage, Present, prints, share, 360 px, fit, a11y');

  // ---- a first visit, the sample ----
  {
    const page = await open();
    eq(await page.$$eval('#boxes > section', b => b.map(x => x.id)), ['box-plan', 'box-hook', 'box-bodies', 'box-conclusion'], 'four boxes in order');
    eq(await page.$$eval('#boxes .body-card', b => b.length), 3, 'three body paragraphs to start');
    eq(await page.$$eval('#legend .chip', c => c.map(x => x.textContent)), ['Hook and thesis', 'Body claim', 'Evidence', 'Explanation', 'Conclusion'], 'the legend names the five families');
    ok((await page.$eval('#outline', p => p.textContent)).includes('appears here'), 'the outline says where it will appear');
    eq(await page.$$eval('#f-hooktype option', o => o.length), 6, 'six hook types');
    ok((await page.$eval('#hookExample', p => p.textContent)).startsWith('Example: '), 'each hook type shows an example');
    eq(await page.$$eval('#tr-0 optgroup', g => g.length), 6, 'the transition menu has six purposes');
    eq(await page.$$eval('#tr-0 option', o => o.length), 49, 'and 48 phrases plus none');
    eq(await page.$$eval('#bank li', l => l.length), 48, 'the bank lists all 48');
    eq(await page.$$eval('#f-move option', o => o.length), 5, 'five conclusion moves');
    ok(await page.isVisible(SAMPLE_BTN), 'the sample bar offers the sample');
    await press(page, SAMPLE_BTN);
    eq((await labels(page)).length, 12, 'the sample: twelve marked lines');
    eq((await labels(page)).slice(0, 4), ['Hook', 'Thesis', 'Body 1 claim', 'Body 1 evidence'], 'in order');
    ok((await page.$eval('#projName', i => i.value)) === 'New plan', 'the sample does not rename the plan');
    await press(page, '[data-sample-bar] button:has-text("Clear sample")');
    eq([await labels(page), await page.$eval('#f-topic', t => t.value), await page.$$eval('.body-card', t => t.length)], [[], '', 3], 'Clear sample empties it again');
    eq(page.__errs, [], 'no page errors');
    await page.context().close();
  }

  // ---- building a plan; storage ----
  {
    const page = await open();
    await page.fill('#f-topic', 'school uniforms'); await page.fill('#f-position', 'should be optional.');
    await page.fill('#f-reason0', 'students feel free'); await page.fill('#f-reason1', 'families save money');
    await settle(page, 50);
    ok((await page.$eval('#thesisBuilt', b => b.textContent)).includes('School uniforms should be optional because students feel free and families save money.'), 'the built sentence shows under the boxes');
    eq(await labels(page), ['Thesis'], 'the outline uses the built thesis');
    await page.selectOption('#f-form', 'list'); await settle(page, 50);
    eq((await sentences(page))[0], 'School uniforms should be optional for two reasons: students feel free and families save money.', 'the list form');
    await press(page, 'useBuilt');
    eq(await page.$eval('#f-thesis', t => t.value), 'School uniforms should be optional for two reasons: students feel free and families save money.', 'Copy puts the sentence in the thesis box');
    await page.fill('#f-thesis', 'My own thesis'); await settle(page, 50);
    eq((await sentences(page))[0], 'My own thesis.', 'a hand-written thesis wins');
    await page.selectOption('#f-hooktype', 'fact'); await settle(page, 50);
    ok((await page.$eval('#hookExample', p => p.textContent)).includes('Venus'), 'the example follows the type');
    await page.fill('#f-hook', 'A day on Venus is long'); await page.selectOption('#tr-0', 'First,');
    await page.fill('#claim-0', 'Kids like choices.'); await page.fill('#ev-0-0', 'They said so'); await page.fill('#src-0-0', 'the poll');
    await page.selectOption('#frame-0', 'writes'); await page.fill('#expl-0', 'The choice builds ownership');
    await page.selectOption('#f-move', 'sowhat'); await page.fill('#f-conclusion', 'Kids learn best when happy');
    await settle(page, 50);
    eq(await sentences(page), ['A day on Venus is long.', 'My own thesis.', 'First, kids like choices.', 'The author writes, "They said so" (the poll).', 'This shows that the choice builds ownership.', 'This matters because kids learn best when happy.'],
      'hook, thesis, transition, quote frame and stems reach the outline');
    // bodies and evidence
    await press(page, 'addBody'); await press(page, 'addBody');
    eq(await page.$$eval('.body-card', b => b.length), 5, 'five bodies');
    ok(await page.$eval('#addBody', b => b.disabled), 'and no sixth');
    await press(page, 'rmBody4'); await press(page, 'rmBody3'); await press(page, 'rmBody2');
    eq(await page.$$eval('.body-card', b => b.length), 2, 'down to two');
    ok(await page.$eval('#rmBody0', b => b.disabled), 'and not one');
    await press(page, 'addEv-0'); await press(page, 'addEv-0');
    ok(await page.$eval('#addEv-0', b => b.disabled), 'three pieces of evidence at most');
    await page.fill('#ev-0-1', 'Second'); await page.fill('#ev-0-2', 'Third'); await settle(page, 50);
    eq((await labels(page)).filter(l => /Body 1 evidence/.test(l)), ['Body 1 evidence 1', 'Body 1 evidence 2', 'Body 1 evidence 3'], 'three pieces are numbered');
    await press(page, 'evRemove-0-1');
    eq((await labels(page)).filter(l => /Body 1 evidence/.test(l)), ['Body 1 evidence 1', 'Body 1 evidence 2'], 'removing one renumbers');
    await press(page, 'copyBtn');
    ok((await page.evaluate(() => window.__copied)).startsWith('Hook: A day on Venus is long.\nThesis: My own thesis.'), 'Copy gives the labelled plain outline');
    await page.reload({ waitUntil: 'load' }); await settle(page, 200);
    eq([await page.$eval('#f-topic', t => t.value), await page.$eval('#f-form', s => s.value), await page.$eval('#f-hooktype', s => s.value), await page.$eval('#tr-0', s => s.value), await page.$eval('#frame-0', s => s.value), await page.$eval('#f-move', s => s.value), await page.$$eval('.body-card', b => b.length)],
      ['school uniforms', 'list', 'fact', 'First,', 'writes', 'sowhat', 2], 'everything comes back after a reload');
    const keys = await page.evaluate(() => Object.keys(localStorage).filter(k => k !== 'gvb-a11y-prefs').sort());
    ok(keys.length && keys.every(k => /^ep:(list|current|data:.+)$/.test(k)), 'the page stores only ep: keys (' + keys.join(', ') + ')');
    // rename and a second plan
    await page.fill('#projName', 'Uniforms'); await page.dispatchEvent('#projName', 'change'); await settle(page, 100);
    eq(await page.evaluate(() => JSON.parse(localStorage.getItem('ep:list'))), ['Uniforms'], 'rename keeps one plan');
    // borders on screen
    const bs = await page.$$eval('#outline .oline', ps => ps.map(p => getComputedStyle(p).borderLeftStyle));
    eq([...new Set(bs)].sort(), ['dashed', 'dotted', 'double', 'groove', 'solid'], 'five families, five border styles on screen');
    eq(page.__errs, [], 'no page errors'); eq(page.__blocked, [], 'no offsite requests');
    await page.context().close();
  }

  // ---- import from 111, read only ----
  {
    const page = await open({ store: cerStore });
    eq(await page.$$eval('#importSel option', o => o.map(x => x.value)), ['Gym paragraph'], 'the import menu lists 111\'s saved paragraphs');
    const before = await page.evaluate(() => [localStorage.getItem('cer:list'), localStorage.getItem('cer:data:Gym paragraph')]);
    await press(page, 'importBtn');
    eq(await page.$$eval('.body-card', b => b.length), 4, 'it added a fourth body paragraph');
    eq([await page.$eval('#claim-3', t => t.value), await page.$eval('#ev-3-0', t => t.value), await page.$eval('#src-3-0', t => t.value), await page.$eval('#ev-3-1', t => t.value), await page.$eval('#expl-3', t => t.value)],
      ['Our school needs a gym.', 'Students had no place to play when it rained.', 'a made-up survey', 'Gym class was held in the hall.', 'A gym would keep students active all year.'], 'claim, evidence with its source, reasoning as explanation');
    ok(!(await page.evaluate(() => document.body.innerText)).includes('A gym costs money'), 'the counterclaim is not carried');
    eq(await page.evaluate(() => [localStorage.getItem('cer:list'), localStorage.getItem('cer:data:Gym paragraph')]), before, '111\'s keys are unchanged');
    await press(page, 'importBtn');
    ok(await page.$eval('#importBtn', b => b.disabled), 'at five bodies the import button is off');
    const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('ep:data:' + localStorage.getItem('ep:current'))).bodies.length);
    eq(saved, 5, 'the import is saved');
    await page.reload({ waitUntil: 'load' }); await settle(page, 200);
    eq(await page.$eval('#claim-4', t => t.value), 'Our school needs a gym.', 'and survives a reload');
    await page.context().close();
    const none = await open();
    ok(await none.$eval('#importBtn', b => b.disabled) && (await none.$eval('#importHint', h => h.textContent)).includes('No paragraphs'), 'with no 111 paragraphs it says so and the button is off');
    await none.context().close();
    const junk = await open({ store: [['cer:list', '{not json'], ['cer:data:x', 'zzz']] });
    ok(await junk.$eval('#importBtn', b => b.disabled), 'a damaged 111 list is treated as empty');
    eq(junk.__errs, [], 'with no page error');
    await junk.context().close();
  }

  // ---- Present: size, paging ----
  for (const [w, h] of [[1280, 720], [1024, 768]]) {
    const page = await open({ width: w, height: h, store: store(LONG) });
    await press(page, 'presentBtn'); await settle(page, 300);
    const small = await page.$$eval('#presentStage *', es => es.filter(e => [...e.childNodes].some(n => n.nodeType === 3 && n.textContent.trim()) && e.offsetParent !== null).map(e => [e.tagName, parseFloat(getComputedStyle(e).fontSize)]).filter(x => x[1] < 24));
    eq(small, [], `Present at ${w}x${h}: every visible text is 24 px or more`);
    const pages = await page.$eval('#presentPage', p => p.textContent);
    const n = Number((/of (\d+)/.exec(pages) || [])[1]);
    ok(n > 2, `a long plan is paged (${pages})`);
    const seen = new Set(); let spill = 0;
    for (let i = 0; i < n; i++) {
      const r = await page.evaluate(() => {
        const box = document.getElementById('presentContent');
        const vis = [...box.querySelectorAll('.prow')].filter(r => !r.hidden);
        const last = vis[vis.length - 1].getBoundingClientRect();
        return { n: vis.length, over: box.scrollHeight - box.clientHeight, bottom: last.bottom, boxBottom: box.getBoundingClientRect().bottom, texts: vis.map(r => r.textContent) };
      });
      r.texts.forEach(t => seen.add(t));
      const clash = await page.evaluate(() => [...document.querySelectorAll('#presentContent .prow')].filter(r => !r.hidden).filter(r => {
        const chip = r.querySelector('.chip'); const rg = document.createRange(); rg.selectNodeContents(chip);
        return Math.max(chip.getBoundingClientRect().right, rg.getBoundingClientRect().right) > r.querySelector('p').getBoundingClientRect().left + 0.5;
      }).map(r => r.querySelector('.chip').textContent));
      if (clash.length) { spill++; console.log('  chip covers its sentence: ' + clash.join(', ')); }
      if (r.over > 1 || r.bottom > r.boxBottom + 1) spill++;
      if (i < n - 1) await page.keyboard.press('ArrowRight');
      await settle(page, 50);
    }
    eq(spill, 0, `no page runs past the screen at ${w}x${h}`);
    eq(seen.size, 28, 'every line of the outline shows on some page (hook, thesis, 5 x (claim, 3 evidence, explanation), conclusion = 28)');
    await page.keyboard.press('ArrowLeft'); await settle(page, 50);
    ok((await page.$eval('#presentPage', p => p.textContent)).startsWith('Page ' + (n - 1)), 'the left arrow goes back');
    await press(page, 'presentPrev');
    ok((await page.$eval('#presentPage', p => p.textContent)).startsWith('Page ' + (n - 2)), 'Back goes back');
    eq(await inside(page, '#presentStage'), [], `text stays inside Present at ${w}x${h}`);
    await press(page, 'presentExitBtn');
    ok(!(await page.$eval('#presentStage', s => s.classList.contains('active'))), 'Exit closes it');
    await page.context().close();
  }
  for (const [w, h] of [[1280, 720], [1024, 768]]) {
    const page = await open({ width: w, height: h });
    await press(page, SAMPLE_BTN); await press(page, 'presentBtn'); await settle(page, 300);
    const n = Number((/of (\d+)/.exec(await page.$eval('#presentPage', p => p.textContent)) || [])[1]) || 1;
    let bad = [];
    for (let i = 0; i < n; i++) {
      bad = bad.concat(await page.evaluate(() => [...document.querySelectorAll('#presentContent .prow')].filter(r => !r.hidden).filter(r => {
        const chip = r.querySelector('.chip'); const rg = document.createRange(); rg.selectNodeContents(chip);
        return Math.max(chip.getBoundingClientRect().right, rg.getBoundingClientRect().right) > r.querySelector('p').getBoundingClientRect().left + 0.5;
      }).map(r => r.querySelector('.chip').textContent)));
      if (i < n - 1) await page.keyboard.press('ArrowRight');
    }
    eq(bad, [], `the sample on Present at ${w}x${h}: no label runs into its sentence`);
    await page.context().close();
  }
  {
    const page = await open({ width: 1280, height: 720 });
    await press(page, 'presentBtn');
    ok((await page.$eval('#presentContent', c => c.textContent)).includes('Nothing written yet'), 'an empty plan says so on Present');
    await page.context().close();
  }

  // ---- prints ----
  {
    const page = await open();
    await page.selectOption('#blankBodies', '2');
    await press(page, 'printBlankBtn');
    let b = await sheetInfo(page);
    eq(b.chips.filter(c => /^Body/.test(c)), ['Body 1 claim', 'Body 1 evidence', 'Body 1 explanation', 'Body 2 claim', 'Body 2 evidence', 'Body 2 explanation'], 'the blank organizer: labelled boxes for two bodies');
    ok(b.chips.includes('Thesis') && b.chips.includes('Hook') && b.chips.includes('Conclusion'), 'with thesis, hook and conclusion');
    let pdf = await pdfOf(page);
    eq(pdfPages(pdf), 1, 'two bodies: one page');
    const print = await page.$$eval('#printArea .sbox', bs => bs.map(x => getComputedStyle(x).borderLeftStyle));
    eq([...new Set(print)].sort(), ['dashed', 'dotted', 'double', 'groove', 'solid'], 'on paper each family keeps its border style');
    await page.emulateMedia({ media: 'screen' });
    await page.selectOption('#blankBodies', '5'); await press(page, 'printBlankBtn');
    pdf = await pdfOf(page);
    eq(pdfPages(pdf), 2, 'five bodies: two pages');
    await page.emulateMedia({ media: 'screen' });
    await page.selectOption('#blankBodies', '2'); await page.check('#printRef'); await press(page, 'printBlankBtn');
    ok((await sheetInfo(page)).text.includes('Transitions') && (await sheetInfo(page)).text.includes('Quote frames'), 'the reference page carries the banks');
    pdf = await pdfOf(page);
    eq(pdfPages(pdf), 2, 'two bodies plus the reference page: two pages');
    await page.context().close();
    const f = await open({ store: store(LONG) });
    await press(f, 'printFilledBtn');
    const fi = await sheetInfo(f);
    eq([fi.lines, await f.evaluate(() => window.__printCalls)], [28, 1], 'the filled outline: every line labelled, and it prints');
    await f.evaluate(() => { window.dispatchEvent(new Event('afterprint')); document.getElementById('printArea').textContent = ''; window.dispatchEvent(new Event('beforeprint')); });
    eq((await sheetInfo(f)).lines, 28, 'Ctrl+P with no button pressed prints the outline');
    eq(await inside(f, '#printArea .ep-sheet'), [], 'printed text stays inside the sheet');
    await f.context().close();
  }

  // ---- share ----
  {
    const page = await open();
    await press(page, SAMPLE_BTN);
    const link = await page.evaluate(() => {
      const d = JSON.parse(localStorage.getItem('ep:data:' + localStorage.getItem('ep:current')));
      d.bodies[0].claim = '<img src=x onerror="window.__xss=1">Kids need choices.';
      return StateLink.buildShareUrl('essay', d, { base: location.href.split('?')[0] });
    });
    await page.context().close();
    const p2 = await open({ url: link, store: store({ name: 'New plan', topic: 'Mine', position: 'is mine', bodies: [{}, {}], hook: { type: 'question', text: '' }, conclusion: {} }) });
    eq(await p2.$eval('#projName', i => i.value), 'New plan (2)', 'an arrival is saved under a free name, never over a plan');
    eq((await labels(p2)).length, 12, 'every part came through');
    ok((await p2.$eval('#outline', p => p.textContent)).includes('<img src=x'), 'a claim from a link is text');
    await press(p2, 'presentBtn');
    eq([await p2.evaluate(() => window.__xss || 0), await p2.$$eval('#presentContent img, #outline img, #boxes img', i => i.length)], [0, 0], 'it stays text in Present, the outline and the boxes');
    await press(p2, 'presentExitBtn');
    ok(!/[?&]essay=/.test(p2.url()), 'the link parameter is taken off the address');
    await p2.selectOption('#projSwitch', 'New plan'); await settle(p2, 100);
    eq(await p2.$eval('#f-topic', t => t.value), 'Mine', 'the plan already here is unchanged');
    await p2.context().close();
    const p3 = await open({ url: URL + '?essay=not-a-real-link' });
    ok(await p3.$eval('#note', n => n.classList.contains('error') && n.textContent.length > 0), 'a junk link is refused with a message');
    eq(await p3.evaluate(() => Object.keys(localStorage).filter(k => k.startsWith('ep:data:')).length), 0, 'and saves nothing');
    await p3.context().close();
  }

  // ---- Ctrl+P after a closed preview prints what is on the page now (both orders) ----
  for (const [btn, kind] of [['previewBlankBtn', 'blank'], ['previewFilledBtn', 'filled']]) {
    const page = await open({ store: store({ name: 'P', topic: 'first topic', position: 'is fine', hook: { type: 'question', text: 'a hook' }, bodies: [{}, {}], conclusion: {} }) });
    await press(page, btn);
    await page.keyboard.press('Escape'); await settle(page, 200);
    await page.fill('#f-topic', 'CHANGED TOPIC'); await page.fill('#f-hook', 'CHANGED HOOK'); await settle(page, 50);
    await page.evaluate(() => window.dispatchEvent(new Event('beforeprint')));
    const t = await page.$eval('#printArea', a => a.textContent);
    ok(t.includes('CHANGED HOOK') && !t.includes('a hook.'), `Ctrl+P after closing the ${kind} preview prints the plan as it is now`);
    await page.context().close();
  }

  // ---- names: nothing is written over a saved plan ----
  {
    const N80 = 'A'.repeat(80);
    const mine = { name: N80, topic: 'MY OWN WORK', position: 'is mine', bodies: [{}, {}], hook: { type: 'question', text: '' }, conclusion: {} };
    const page = await open({ store: store(mine) });
    const link = await page.evaluate(d => StateLink.buildShareUrl('essay', d, { base: location.href.split('?')[0] }), { ...mine, topic: 'ARRIVED' });
    await page.goto(link, { waitUntil: 'load' }); await settle(page, 200);
    const nm = await page.$eval('#projName', i => i.value);
    eq([nm.length <= 80, nm !== N80, nm.endsWith(' (2)')], [true, true, true], 'a shared plan with an 80-character name that is taken lands under a free name of at most 80');
    eq(await page.evaluate(n => JSON.parse(localStorage.getItem('ep:data:' + n)).topic, N80), 'MY OWN WORK', 'and the saved plan is untouched');
    await page.context().close();
    const p2 = await open({ store: store(mine) });
    p2.removeAllListeners('dialog'); p2.on('dialog', d => d.accept(N80 + 'zz'));
    await press(p2, 'newBtn');
    const n2 = await p2.$eval('#projName', i => i.value);
    eq([n2.length <= 80, n2 !== N80, await p2.evaluate(n => JSON.parse(localStorage.getItem('ep:data:' + n)).topic, N80)], [true, true, 'MY OWN WORK'], 'New plan with a long taken name never lands on the saved plan');
    await p2.context().close();
    const p3 = await open({ store: [...store({ ...mine, name: 'Other' }), ['ep:list', JSON.stringify(['Other', N80])], ['ep:data:' + N80, JSON.stringify(mine)]] });
    await p3.fill('#projName', N80 + 'zz'); await p3.dispatchEvent('#projName', 'change'); await settle(p3, 100);
    eq([await p3.$eval('#note', n => n.classList.contains('error')), await p3.evaluate(n => JSON.parse(localStorage.getItem('ep:data:' + n)).topic, N80)], [true, 'MY OWN WORK'], 'renaming onto the cut name of a saved plan is refused');
    await p3.context().close();
    // nothing readable, and a damaged record named "New plan": the blank plan takes another name
    const p4 = await open({ store: [['ep:list', JSON.stringify(['Bad', 'New plan'])], ['ep:current', 'Bad'], ['ep:data:Bad', '{"topic":"half'], ['ep:data:New plan', '{"topic":"MY OWN WORK']] });
    await p4.fill('#f-topic', 'typed');
    eq([await p4.$eval('#projName', i => i.value), await p4.evaluate(() => localStorage.getItem('ep:data:New plan')), await p4.evaluate(() => localStorage.getItem('ep:data:Bad'))], ['New plan (2)', '{"topic":"MY OWN WORK', '{"topic":"half'], 'with nothing readable, the blank plan does not take the name of a stored one');
    await p4.context().close();
    const p5 = await open({ store: [['ep:list', '{oops'], ['ep:data:New plan', JSON.stringify({ ...mine, name: 'New plan' })]] });
    // (AI-458 fix pass) the menu is rebuilt from the stored records, so the stored plan itself opens and nothing blank is made
    eq([await p5.$eval('#projName', i => i.value), await p5.$eval('#f-topic', t => t.value)], ['New plan', 'MY OWN WORK'], 'a damaged list does not let a blank plan take a stored name: the stored plan opens');
    await p5.context().close();
    // choosing a damaged plan says so
    const p6 = await open({ store: [['ep:list', JSON.stringify(['C', 'Bad'])], ['ep:current', 'C'], ['ep:data:C', JSON.stringify({ ...mine, name: 'C' })], ['ep:data:Bad', '{"topic":"half']] });
    await p6.selectOption('#projSwitch', 'Bad'); await settle(p6, 100);
    ok(await p6.$eval('#note', n => n.classList.contains('error') && /could not be read/.test(n.textContent)), 'choosing a damaged plan says it could not be read');
    eq(await p6.$eval('#projSwitch', s => s.value), 'C', 'and the menu goes back to the open plan');
    eq(await p6.evaluate(() => localStorage.getItem('ep:data:Bad')), '{"topic":"half', 'the damaged record is kept as it was');
    await p6.context().close();
    // the save error clears when saving works again
    const p7 = await open({ store: store({ ...mine, name: 'Q' }) });
    await p7.evaluate(() => { const o = Storage.prototype.setItem; window.__o = o; Storage.prototype.setItem = function (k, v) { if (window.__q && String(k).startsWith('ep:')) throw new DOMException('full', 'QuotaExceededError'); return o.call(this, k, v); }; window.__q = true; });
    await p7.fill('#f-topic', 'unsaved');
    ok(await p7.$eval('#note', n => n.classList.contains('error')), 'a failed save shows the error');
    await p7.evaluate(() => { window.__q = false; });
    await p7.fill('#f-topic', 'saved now');
    eq(await p7.$eval('#note', n => n.textContent), '', 'the error clears once saving works again');
    await p7.context().close();
    // removing a paragraph that holds only a source or a transition asks first
    const asked = [];
    const p8 = await open({ store: store({ name: 'R', bodies: [{ transition: 'First,' }, { evidence: [{ text: '', source: 'only a source' }] }, {}], hook: { type: 'question', text: '' }, conclusion: {} }) });
    p8.removeAllListeners('dialog'); p8.on('dialog', d => { asked.push(d.type()); d.dismiss(); });
    await press(p8, 'rmBody0'); await press(p8, 'rmBody1');
    eq([asked.length, await p8.$$eval('.body-card', b => b.length)], [2, 3], 'a transition alone and a source alone are asked about, and dismissing keeps them');
    await press(p8, 'rmBody2');
    eq(asked.length, 2, 'a really empty paragraph goes without a question');
    await p8.context().close();
  }

  // ---- 360 px, and text inside its box at three sizes ----
  {
    const page = await open({ width: 360, height: 740, store: store(LONG) });
    eq(await page.evaluate(() => [document.documentElement.scrollWidth <= document.documentElement.clientWidth, document.documentElement.scrollWidth, document.documentElement.clientWidth]).then(r => r[0]), true, 'at 360 px the page does not scroll sideways');
    await page.context().close();
  }
  for (const [w, h] of [[1280, 720], [1920, 1080], [1024, 768]]) {
    const page = await open({ width: w, height: h, store: store(LONG) });
    eq(await inside(page, '#outline'), [], `the outline's text stays inside at ${w}x${h}`);
    eq(await inside(page, '#boxes'), [], `the boxes' text stays inside at ${w}x${h}`);
    ok(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth), `no sideways scroll at ${w}x${h}`);
    await page.context().close();
  }

  // ---- axe, light and dark, and on Present ----
  for (const dark of [false, true]) {
    const page = await open({ dark });
    await press(page, SAMPLE_BTN);
    let v = await a11yScan(page, { impact: 'serious' });
    eq(v.map(x => x.id), [], `axe finds nothing serious (${dark ? 'dark' : 'light'})`);
    await press(page, 'presentBtn');
    v = await a11yScan(page, { impact: 'serious' });
    eq(v.map(x => x.id), [], `nor on Present (${dark ? 'dark' : 'light'})`);
    await page.context().close();
  }
  // ---- AI-458 fix pass: a junk list key never stops the page, the menu is rebuilt from the records, Rename never loses the old record ----
  {
    const T = { note: '#note', file: '157-essay-planner.html', p: 'ep:', edit: '#f-position', rec: n => (({ name: n, topic: 'REALMARK' })) };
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
      const link = await pg.evaluate(([prm, rec]) => { const d = JSON.parse(rec); d.name = 'Fresh arrival'; d.bodies = []; d.hook = {}; return StateLink.buildShareUrl(prm, d, { base: location.href.split('?')[0] }); }, ['essay', raw0('Other')]);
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
