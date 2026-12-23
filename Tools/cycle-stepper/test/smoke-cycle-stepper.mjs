// smoke-cycle-stepper.mjs — 095 Cycle Stepper in a real browser (S16, AI-118).
//
//   node Tools/cycle-stepper/test/smoke-cycle-stepper.mjs   (npm run test:cycle-stepper-smoke)
//
// What it holds, in the spec's words: Next walks every step of every cycle and the caption
// changes each time; Show all highlights none; the blank print shows as many numbered labels
// as the cycle has nodes; reduced motion opens paused. And beyond them: Play advances one step
// per 4 s of loop time and the kit's speed buttons change that; Previous and the arrow keys
// walk back and forth; "Fast and slow carbon" draws the slow processes dotted; the prediction
// veils the process names and the caption and reveals on the step it asked about; a shared
// diagram opens as sent (clamped when it is not); the sheet has its word bank and an answer key
// on a second page and Chromium's PDF agrees with the preview; axe is clean in both themes; the
// page stores nothing and asks for nothing offsite. Exits 1 on any failure.
//
// WS03 (AI-344) adds nitrogen, oxygen–carbon, the cell cycle and the three life rings: each is walked
// to its end, asked its prediction (which reveals on its own step), printed (two pages: the sheet and its
// key, as the old three) and given a share link; the life choice shows only for life; every node of every
// cycle has an icon; and on the projector (fullscreen, 1280x720, 1024x768 and 1920x1080) every word of a
// new cycle is at least 24 px as drawn, inside its box and the picture, and under no other word. Run it
// again under FONTCONFIG_FILE=~/.cache/selector-scratch/op/dejavu-fonts.conf (what CI renders with):
// the widths differ and the same checks must hold. At 360 px wide no cycle scrolls the page sideways.
//
// WH21 (AI-428) adds the circular flow of the economy, the business cycle and the dynastic cycle (a Social studies
// group in the Show menu): each goes through every check above (walked, predicted, blank-labelled, printed on two
// pages, shared, 24 px on the projector at three sizes, whole in the page at 1280x720 and 1024x768, no sideways
// scroll at 360 px wide).

/* global CycleData -- 095's data file (Tools/cycle-stepper/cy-data.js), read inside page.evaluate() */
import { serve, launch, prepPage, settle, a11yScan } from '../../board-check/harness.mjs';

const PORT = 8808;
const BASE = `http://127.0.0.1:${PORT}`;
const URL_PAGE = BASE + '/Tools/095-cycle-stepper.html';

let passed = 0, failed = 0;
const ok = (cond, label) => {
  if (cond) { passed++; return true; }
  failed++; console.log('  FAIL ' + label); return false;
};
const eq = (a, b, label) => ok(JSON.stringify(a) === JSON.stringify(b), `${label} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);
const pdfPageCount = buf => (buf.toString('latin1').match(/\/Type\s*\/Page[^s]/g) || []).length;

const server = await serve(PORT);
const browser = await launch();
try {
  const page = await prepPage(browser, BASE, { width: 1920, height: 1080 });
  await page.goto(URL_PAGE);
  await settle(page, 300);

  /* the toolbar is one row at 1920x1080 even with 040's Flashcards button in it (AI-439: three cycles made it wrap; smoke-sim-words holds the same) */
  const bar = await page.evaluate(() => { const b = document.getElementById('bar'); return { h: Math.round(b.getBoundingClientRect().height), n: [...b.children].filter(e => e.getClientRects().length).length };
  });
  ok(bar.h <= 50, `the toolbar is one row at 1920x1080 (${bar.n} controls, ${bar.h} px high)`);
  eq(await page.evaluate(() => [document.getElementById('preview').getAttribute('aria-label'), document.getElementById('preset').getAttribute('aria-label')]), ['Preview pages', 'Show'], 'the shortened Preview button and the label-less Show menu keep their names');

  const readout = id => page.textContent(`[data-sim-readout="${id}"] [data-sim-part="value"]`);
  const caption = () => page.textContent('#caption');
  const current = () => page.evaluate(() => [...document.querySelectorAll('#svg .cy-edge.is-current')].map(g => g.getAttribute('data-edge')));
  const liveText = () => page.evaluate(() => window.live.el.textContent.trim());

  /* ── the standard layout, and it opens paused on step 1 of the water cycle ── */
  eq(await page.evaluate(() => document.getElementById('printArea').parentNode === document.body), true, '#printArea is a direct child of <body>');
  const st = await page.evaluate(() => { const r = document.getElementById('stage').getBoundingClientRect(); return { bottom: r.bottom, w: r.width }; });
  ok(st.bottom <= 1080, 'the diagram and its caption are whole on a 1920 by 1080 screen (bottom ' + Math.round(st.bottom) + ')');
  ok(await page.evaluate(() => [...document.querySelectorAll('#svg text')].every(t => parseFloat(getComputedStyle(t).fontSize) >= 18)), 'diagram text is at least 18 logical px');
  eq(await page.evaluate(() => [window.loop.running, window.cy.state.cycle, window.cy.state.index]), [false, 'water', 0], 'opens paused on step 1 of the water cycle');
  eq(await current(), ['evaporation'], 'step 1 is evaporation, highlighted');
  ok(/^Evaporation: the Sun/.test(await caption()), 'its caption names the Sun: ' + (await caption()).slice(0, 60));
  eq(await readout('step'), '1 of 8', 'the step readout');
  eq(await readout('driver'), 'The Sun’s energy', 'the driver readout');
  await page.evaluate(() => { window.cy.setCycle('carbon', 'quiet'); window.cy.go(3, 'quiet'); });
  ok(await page.evaluate(() => { const s = document.getElementById('side').getBoundingClientRect(); return [...document.querySelectorAll('#side .sim-readout dd')].every(d => d.getBoundingClientRect().right <= s.right + 1); }),
    'the long readouts wrap inside the side column');
  await page.evaluate(() => { window.cy.setCycle('water', 'quiet'); window.cy.go(0, 'quiet'); });
  eq(await readout('route'), 'Ocean to Water vapor in the air', 'the from-and-to readout');
  eq(await page.evaluate(() => getComputedStyle(document.querySelector('#svg .cy-edge.is-current path')).strokeDasharray !== 'none'), true,
    'the current arrow is dashed, not only coloured');

  /* ── Next walks every step of every cycle, and the caption changes each time ── */
  const ALL = [['water', '', 8], ['carbon', '', 14], ['rock', '', 10], ['nitrogen', '', 8], ['oxygen', '', 5], ['mitosis', '', 6],
    ['life', 'butterfly', 4], ['life', 'grasshopper', 3], ['life', 'plant', 5],
    ['circular-flow', '', 11], ['business-cycle', '', 4], ['dynastic-cycle', '', 6]];
  const choose = async (cycle, kind) => {
    await page.check(`[data-sim-control="cycle"] input[value="${cycle}"]`);
    if (kind) await page.check(`[data-sim-control="lifeKind"] input[value="${kind}"]`);
    await settle(page, 50);
  };
  for (const [cycle, kind, n] of ALL) {
    await choose(cycle, kind);
    const order = await page.evaluate(() => window.cy.cycle().order);
    eq(order.length, n, `${cycle}${kind ? ':' + kind : ''}: ${n} steps`);
    const seen = [], caps = new Set();
    for (let i = 0; i < n; i++) {
      seen.push((await current())[0]);
      caps.add(await caption());
      if (i === 2) eq(await readout('step'), `3 of ${n}`, `${cycle}: the readout says 3 of ${n} on the third step`);
      await page.click('#next');
    }
    eq(seen, order, `${cycle}: Next walks every step in order`);
    eq(caps.size, n, `${cycle}: the caption is different on every step`);
    eq(await current(), [order[0]], `${cycle}: Next after the last step goes round to the first`);
    await page.click('#prev');
    eq(await current(), [order[n - 1]], `${cycle}: Previous from the first goes to the last`);
    await page.evaluate(() => window.cy.go(0, 'quiet'));
    eq(await page.evaluate(() => document.querySelectorAll('#svg .cy-edge.is-dim').length), await page.evaluate(() => window.cy.cycle().edges.length - 1),
      `${cycle}: every other arrow is dimmed`);
  }
  // the keys
  await page.check('[data-sim-control="cycle"] input[value="water"]');
  await page.locator('h1').click();
  await page.keyboard.press('ArrowRight');
  eq(await current(), ['condensation'], 'Right arrow steps forward');
  ok(/^Step 2 of 8: Condensation/.test(await liveText()), 'and the step is announced: ' + (await liveText()).slice(0, 40));
  await page.keyboard.press('ArrowLeft');
  eq(await current(), ['evaporation'], 'Left arrow steps back');

  /* ── Show all highlights none ── */
  await page.click('#showAll');
  eq(await current(), [], 'Show all highlights no arrow');
  eq(await page.evaluate(() => document.querySelectorAll('#svg .cy-edge.is-dim').length), 0, 'and dims none');
  eq(await readout('step'), 'All 8 shown', 'the step readout says all are shown');
  eq(await page.getAttribute('#showAll', 'aria-pressed'), 'true', 'Show all is pressed');
  await page.click('#next');
  eq(await current(), ['evaporation'], 'Next from Show all starts at step 1');

  /* ── Play: one step per 4 s of loop time; the kit's speed changes that ── */
  await page.evaluate(() => window.loop.step(79));
  eq(await current(), ['evaporation'], '3.95 s of loop time: still step 1');
  await page.evaluate(() => window.loop.step(1));
  eq(await current(), ['condensation'], 'at 4 s the next step');
  await page.click('#play');
  eq(await page.evaluate(() => [window.loop.running, document.getElementById('play').textContent]), [true, 'Pause'], 'Play runs and the button says Pause');
  await page.click('#faster'); await page.click('#faster');
  eq(await page.textContent('#speed'), '4x', 'faster twice is 4x');
  await page.waitForFunction(() => window.cy.state.index >= 2, null, { timeout: 4000 }).catch(() => {});
  ok(await page.evaluate(() => window.cy.state.index >= 2), 'at 4x a step comes about every second');
  await page.click('#play');
  eq(await page.evaluate(() => window.loop.running), false, 'Pause stops it');
  await page.click('#slower'); await page.click('#slower');

  /* ── Fast and slow carbon ── */
  await page.selectOption('#preset', 'pace');
  await settle(page, 50);
  eq(await page.evaluate(() => window.cy.state), { cycle: 'carbon', kind: await page.evaluate(() => window.cy.state.kind), view: 'pace', index: await page.evaluate(() => window.cy.state.index), labels: true, blank: false }, 'the preset shows the carbon cycle');
  const pace = await page.evaluate(() => ({
    slow: [...document.querySelectorAll('#svg .cy-edge.is-slow')].map(g => g.getAttribute('data-edge')).sort(),
    want: CycleData.get('carbon').edges.filter(e => e.pace === 'slow').map(e => e.id).sort(),
    fast: document.querySelectorAll('#svg .cy-edge.is-fast').length,
    dots: getComputedStyle(document.querySelector('#svg .cy-edge.is-slow path')).strokeDasharray,
    solid: getComputedStyle(document.querySelector('#svg .cy-edge.is-fast path')).strokeDasharray
  }));
  eq(pace.slow, pace.want, 'the slow processes are drawn slow');
  eq(pace.fast + pace.slow.length, 14, 'every carbon arrow is fast or slow');
  ok(pace.dots !== 'none' && pace.solid === 'none', 'slow is dotted and fast is solid, so colour is not the only signal');
  eq(await current(), [], 'and no single step is highlighted');
  ok(/Dotted arrows are slow/.test(await caption()), 'the caption says which is which');

  /* ── the prediction veils the names and the caption, and reveals on its step ── */
  await page.selectOption('#preset', 'rock');
  await page.click('#ask');
  await page.waitForSelector('.sim-predict-q', { timeout: 3000 });
  eq(await page.textContent('.sim-predict-q'), 'Can a metamorphic rock become a sedimentary rock?', 'Predict asks the rock question on the rock cycle');
  eq(await page.evaluate(() => ['caption', 'edgeLabels'].map(id => document.getElementById(id).classList.contains('sim-veiled'))), [true, true],
    'the caption and the process names are veiled');
  const scanAsk = await a11yScan(page);
  eq(scanAsk.map(v => v.id + ': ' + v.nodes.join(', ')), [], 'axe is clean with a question up');
  await page.click('.sim-predict-choice >> text=Yes');
  await page.click('.sim-predict-actions button >> text=Reveal');
  await settle(page, 50);
  eq(await current(), ['weathering-metamorphic'], 'the reveal shows metamorphic rock weathering into sediment');
  ok(!(await page.evaluate(() => document.getElementById('caption').classList.contains('sim-veiled'))), 'and the caption is back');
  const closeBtn = page.locator('.sim-predict-actions button', { hasText: /Close|Done/ });
  if (await closeBtn.count()) await closeBtn.first().click();

  /* ── the choice of cycles is built from the data; the life choice shows only for life; every node has an icon ── */
  await page.selectOption('#preset', 'water');
  eq(await page.evaluate(() => [...document.querySelectorAll('#preset option')].map(o => o.value)),
    ['water', 'carbon', 'rock', 'nitrogen', 'oxygen', 'mitosis', 'life', 'circular-flow', 'business-cycle', 'dynastic-cycle', 'all', 'pace'], 'the Show menu lists every cycle, then Show all and Fast and slow carbon');
  eq(await page.evaluate(() => [...document.querySelectorAll('#preset > optgroup')].map(g => [g.label, [...g.querySelectorAll('option')].map(o => o.value).join()])),
    [['Science', 'water,carbon,rock,nitrogen,oxygen,mitosis,life'], ['Social studies', 'circular-flow,business-cycle,dynastic-cycle']], 'the cycles are in a Science group and a Social studies group (WH21)');
  eq(await page.evaluate(() => [...document.querySelectorAll('#preset > option')].map(o => o.value)), ['all', 'pace'], 'and the two views stay after them');
  eq(await page.evaluate(() => [...document.querySelectorAll('[data-sim-control="cycle"] input')].map(i => i.value)),
    ['water', 'carbon', 'rock', 'nitrogen', 'oxygen', 'mitosis', 'life', 'circular-flow', 'business-cycle', 'dynastic-cycle'], 'the Cycle choice lists the same ten');
  eq(await page.evaluate(() => document.querySelector('[data-sim-control="lifeKind"]').hidden), true, 'the life-cycle choice is hidden for the water cycle');
  await page.selectOption('#preset', 'life');
  eq(await page.evaluate(() => document.querySelector('[data-sim-control="lifeKind"]').hidden), false, 'and shown for life cycles');
  eq(await page.evaluate(() => [...document.querySelectorAll('[data-sim-control="lifeKind"] input')].map(i => i.value)), ['butterfly', 'grasshopper', 'plant'], 'with the three rings');
  for (const [kind, nodes] of [['grasshopper', 'egg,nymph,adult'], ['plant', 'seed,seedling,adultplant,flower,fruit'], ['butterfly', 'egg,larva,pupa,adult']]) {
    await page.check(`[data-sim-control="lifeKind"] input[value="${kind}"]`);
    eq(await page.evaluate(() => [...document.querySelectorAll('#svg [data-node]')].map(g => g.getAttribute('data-node')).sort().join()), nodes.split(',').sort().join(),
      `life: the ${kind} ring is drawn`);
    eq(await page.evaluate(() => [window.cy.state.cycle, window.cy.state.index]), ['life', 0], `life: choosing the ${kind} ring starts at step 1`);
  }
  await page.selectOption('#preset', 'rock');
  eq(await page.evaluate(() => document.querySelector('[data-sim-control="lifeKind"]').hidden), true, 'the life-cycle choice goes away again');
  for (const [cycle, kind] of ALL) {
    await choose(cycle, kind);
    eq(await page.evaluate(() => {
      const c = window.cy.cycle();
      const icons = [...document.querySelectorAll('#svg .cy-node')].map(g => (g.querySelector('.cy-icon') || { getAttribute: () => '' }).getAttribute('d'));
      return [icons.length === c.nodes.length, icons.every(d => d && d.length > 10)];
    }), [true, true], `${cycle}${kind ? ':' + kind : ''}: every store is drawn with an icon`);
  }

  /* ── each new cycle's prediction: asked, veiled, answered, and revealed on its own step ── */
  for (const [cycle, kind] of ALL.slice(3)) {
    const tag = `${cycle}${kind ? ':' + kind : ''}`;
    await choose(cycle, kind);
    const want = await page.evaluate(() => {
      const c = window.cy.cycle(), P = CycleData.PROMPTS[CycleData.promptId(c.id, c.kind)];
      return { q: P.question, step: P.step, answer: P.choices.find(x => x.id === P.answer).label, n: P.choices.length };
    });
    await page.click('#ask');
    await page.waitForSelector('.sim-predict-q', { timeout: 3000 });
    eq(await page.textContent('.sim-predict-q'), want.q, `${tag}: Predict asks its own question`);
    eq(await page.locator('.sim-predict-choice').count(), want.n, `${tag}: with ${want.n} choices`);
    eq(await page.evaluate(() => ['caption', 'edgeLabels'].map(id => document.getElementById(id).classList.contains('sim-veiled'))), [true, true], `${tag}: the caption and the process names are veiled`);
    await page.locator('.sim-predict-choice', { hasText: want.answer }).first().click();
    await page.click('.sim-predict-actions button >> text=Reveal');
    await settle(page, 50);
    eq(await current(), [want.step], `${tag}: the reveal shows the step the question is about`);
    const closeNew = page.locator('.sim-predict-actions button', { hasText: /Close|Done/ });
    if (await closeNew.count()) await closeNew.first().click();
  }
  /* asked from another cycle, a question takes the page to the cycle it is about */
  await choose('water', '');
  await page.evaluate(() => window.gate.show('life-plant'));
  await page.waitForSelector('.sim-predict-q', { timeout: 3000 });
  eq(await page.evaluate(() => [window.cy.state.cycle, window.cy.state.kind]), ['life', 'plant'], 'a question for the flowering plant opens that ring');
  await page.click('.sim-predict-actions button >> text=Reveal').catch(() => {});
  const closeLife = page.locator('.sim-predict-actions button', { hasText: /Close|Done/ });
  if (await closeLife.count()) await closeLife.first().click();

  /* ── blank labels: numbers for the stores, letters for the processes, a word bank ── */
  for (const [cycle, kind] of ALL) {
    await page.selectOption('#preset', cycle);
    if (kind) await page.check(`[data-sim-control="lifeKind"] input[value="${kind}"]`);
    await page.check('[data-sim-control="blank"] [data-sim-part="input"]');
    await settle(page, 50);
    const b = await page.evaluate(() => {
      const c = window.cy.cycle();
      /* the words drawn on the diagram (its <title> names the cycle, which may hold a process's name) */
      const svgText = [...document.querySelectorAll('#svg text')].map(t => t.textContent).join(' ');
      return {
        nodes: c.nodes.length, edges: c.edges.length,
        nodeTags: [...document.querySelectorAll('#svg [data-node-tag]')].map(t => t.textContent).sort((a, b) => a - b).join(),
        edgeTags: document.querySelectorAll('#svg [data-edge-tag]').length,
        named: c.nodes.filter(n => svgText.includes(n.label)).length + c.edges.filter(e => svgText.includes(e.label)).length,
        bank: !document.getElementById('bank').hidden,
        words: document.querySelectorAll('#bankList li').length,
        wordsWant: c.nodes.length + CycleData.processNames(c).length
      };
    });
    eq(b.nodeTags, Array.from({ length: b.nodes }, (_, i) => i + 1).join(), `${cycle}${kind ? ':' + kind : ''}: one numbered label per store`);
    eq(b.edgeTags, b.edges, `${cycle}: one lettered label per arrow`);
    eq(b.named, 0, `${cycle}: no name is left on the diagram`);
    eq([b.bank, b.words], [true, b.wordsWant], `${cycle}: the word bank lists every store and every process once`);
    eq(await readout('process'), '–', `${cycle}: the readouts give no name away`);
    await page.uncheck('[data-sim-control="blank"] [data-sim-part="input"]');
  }

  /* ── the print: the blank-label sheet for the chosen cycle ── */
  await page.selectOption('#preset', 'water');
  await page.evaluate(() => window.sheet.render());
  const sheet = await page.evaluate(() => {
    const a = document.getElementById('printArea');
    const pic = a.querySelector('.sim-sheet-picture svg');
    return {
      title: a.querySelector('.sim-sheet-title').textContent,
      nodeTags: pic ? pic.querySelectorAll('[data-node-tag]').length : -1,
      edgeTags: pic ? pic.querySelectorAll('[data-edge-tag]').length : -1,
      words: a.querySelectorAll('.sim-sheet-words li').length,
      frames: [...a.querySelectorAll('.sim-sheet-prompt .sim-sheet-h')].map(h => h.textContent.slice(0, 20)),
      keyRows: [...a.querySelectorAll('.cy-key tbody')].map(tb => tb.rows.length),
      /* every printed arrow's marker-end names a marker inside the printed copy (SimKit renames
         the ids of the copy and, since AI-132, the url(#id)s that point at them) */
      heads: pic ? [...pic.querySelectorAll('[data-edge] path')].filter(p => {
        const m = /url\("?#([^")]+)"?\)/.exec(getComputedStyle(p).markerEnd);
        const mk = m && document.getElementById(m[1]);
        return !!mk && pic.contains(mk) && mk.tagName.toLowerCase() === 'marker';
      }).length : -1,
      ink: pic ? getComputedStyle(pic.querySelector('rect')).stroke : ''
    };
  });
  eq(sheet.title, 'Water cycle: label the diagram', 'the sheet is the water cycle');
  eq([sheet.nodeTags, sheet.edgeTags], [6, 8], 'its diagram has 6 numbered stores and 8 lettered processes');
  eq(sheet.words, 14, 'its word bank has the 14 names');
  eq(sheet.heads, 10, 'every printed arrow has its head (8 processes, precipitation with three)');
  eq(sheet.frames, ['The Sun’s energy cau', 'Gravity causes _____', 'Together, the Sun’s '], 'the three sentence frames about the Sun and gravity');
  eq(sheet.keyRows, [6, 8], 'the answer key lists every store and every process');
  await page.click('#preview');
  await page.waitForSelector('.pk-preview-status', { timeout: 5000 });
  await page.waitForFunction(() => /^Page 1 of \d+$/.test(document.querySelector('.pk-preview-status').textContent), null, { timeout: 5000 });
  const previewSays = await page.textContent('.pk-preview-status');
  eq(previewSays, 'Page 1 of 2', 'the preview shows the sheet and the answer key: two pages');
  await page.click('.pk-preview-close');
  await page.emulateMedia({ media: 'print' });
  const onPaper = await page.evaluate(() => ({
    area: getComputedStyle(document.getElementById('printArea')).display,
    app: getComputedStyle(document.querySelector('main')).display,
    ink: getComputedStyle(document.querySelector('#printArea .sim-sheet-title')).color
  }));
  eq(onPaper, { area: 'block', app: 'none', ink: 'rgb(0, 0, 0)' }, 'on paper: the sheet alone, in black');
  eq(pdfPageCount(await page.pdf({ format: 'Letter' })), 2, 'Chromium prints two pages, as the preview said');
  /* a plain Ctrl+P builds the sheet on beforeprint, with print-area.css already hiding the page:
     the diagram must still be drawn (it printed blank until AI-132's kit fix) */
  await page.evaluate(() => window.dispatchEvent(new Event('beforeprint')));
  eq(await page.evaluate(() => {
    const s = document.querySelector('#printArea .sim-sheet-picture svg');
    const shapes = [...s.querySelectorAll('path, rect, text')].filter(n => !n.closest('marker'));
    return [shapes.length > 0, shapes.filter(n => getComputedStyle(n).visibility !== 'visible').length];
  }), [true, 0], 'Ctrl+P: the diagram on the sheet is drawn, none of it hidden');
  await page.emulateMedia({ media: 'screen' });
  for (const [cycle, kind, nodes, titleWant] of [['carbon', '', 7, 'Carbon cycle'], ['rock', '', 5, 'Rock cycle'], ['nitrogen', '', 6, 'Nitrogen cycle'],
    ['oxygen', '', 4, 'Photosynthesis and respiration'], ['mitosis', '', 6, 'Cell cycle'], ['life', 'butterfly', 4, 'Life cycle of a butterfly'],
    ['life', 'grasshopper', 3, 'Life cycle of a grasshopper'], ['life', 'plant', 5, 'Life cycle of a flowering plant'],
    ['circular-flow', '', 5, 'Circular flow of the economy'], ['business-cycle', '', 4, 'Business cycle'], ['dynastic-cycle', '', 6, 'Dynastic cycle']]) {
    await page.selectOption('#preset', cycle);
    if (kind) await page.check(`[data-sim-control="lifeKind"] input[value="${kind}"]`);
    await page.evaluate(() => window.sheet.render());
    const tag = `${cycle}${kind ? ':' + kind : ''}`;
    eq(await page.evaluate(() => document.querySelectorAll('#printArea .sim-sheet-picture svg [data-node-tag]').length), nodes,
      `${tag}: the printed diagram has ${nodes} numbered labels`);
    eq(await page.evaluate(() => document.querySelector('#printArea .sim-sheet-title').textContent), titleWant + ': label the diagram', `${tag}: the sheet's title`);
    eq(await page.evaluate(() => {
      const c = window.cy.cycle(), words = c.nodes.length + CycleData.processNames(c).length;
      return { words: document.querySelectorAll('#printArea .sim-sheet-words li').length === words,
        key: JSON.stringify([...document.querySelectorAll('#printArea .cy-key tbody')].map(tb => tb.rows.length)) === JSON.stringify([c.nodes.length, c.edges.length]) };
    }), { words: true, key: true }, `${tag}: the word bank and the answer key list every store and process`);
    {
      /* the preview names the same two pages Chromium prints: the sheet, which fits on one, and its key */
      await page.click('#preview');
      await page.waitForFunction(() => /^Page 1 of \d+$/.test((document.querySelector('.pk-preview-status') || {}).textContent || ''), null, { timeout: 5000 });
      eq(await page.textContent('.pk-preview-status'), 'Page 1 of 2', `${tag}: the preview shows two pages (the sheet and its key)`);
      await page.click('.pk-preview-close');
    }
    await page.emulateMedia({ media: 'print' });
    eq(pdfPageCount(await page.pdf({ format: 'Letter' })), 2, `${tag}: two pages, the sheet and its key`);
    await page.emulateMedia({ media: 'screen' });
  }
  await page.evaluate(() => { window.printed = 0; window.print = () => { window.printed++; }; });
  await page.selectOption('#preset', 'rock');
  await page.click('#print');
  eq(await page.evaluate(() => [window.printed, document.querySelector('#printArea .sim-sheet-title').textContent]), [1, 'Rock cycle: label the diagram'],
    'Print builds the sheet for the cycle on screen and prints once');

  /* ── axe both themes; nothing stored; nothing offsite ── */
  const scanLight = await a11yScan(page);
  eq(scanLight.map(v => v.id + ': ' + v.nodes.join(', ')), [], 'axe is clean (light)');
  eq(await page.evaluate(() => Object.keys(localStorage)), [], 'the page has stored nothing');
  eq(page.__errs, [], 'no page or console errors');
  eq(page.__blocked, [], 'no offsite request');
  await page.evaluate(() => localStorage.setItem('gvb-a11y-prefs', JSON.stringify({ theme: 'dark' })));
  await page.reload();
  await settle(page, 300);
  eq(await page.evaluate(() => document.documentElement.getAttribute('data-theme')), 'dark', 'the page is in the dark theme');
  const scanDark = await a11yScan(page);
  eq(scanDark.map(v => v.id + ': ' + v.nodes.join(', ')), [], 'axe is clean (dark)');
  eq(page.__errs, [], 'no page or console errors in the dark theme');

  /* ── a shared diagram: ?sim= ── */
  const link = async payload => URL_PAGE + '?sim=' + await page.evaluate(p => StateLink.encodeState(p), payload);
  const sp = await prepPage(browser, BASE, { width: 1280, height: 720 });
  await sp.goto(await link({ schema: 1, values: { cycle: 'carbon', view: 'step', index: 3, labels: false, blank: false } }));
  await settle(sp, 300);
  eq(await sp.evaluate(() => [window.cy.state.cycle, window.cy.state.index, window.cy.state.labels, window.loop.running]), ['carbon', 3, false, false],
    'a shared diagram opens on its cycle and step, paused');
  eq(await sp.evaluate(() => document.querySelectorAll('#svg [data-edge-label]').length), 0, 'with the process names hidden as sent');
  await sp.goto(await link({ schema: 1, values: { cycle: 'rock', view: 'pace', index: 99, labels: true, blank: true } }));
  await settle(sp, 300);
  eq(await sp.evaluate(() => [window.cy.state.view, window.cy.state.index, window.cy.state.blank]), ['all', 9, true], 'out-of-range values arrive clamped');
  await sp.goto(await link({ schema: 1, values: { cycle: 'phosphorus', view: 'step', index: 0, labels: true, blank: false } }));
  await settle(sp, 300);
  eq(await sp.evaluate(() => [window.cy.state.cycle, document.getElementById('shareNote').hidden]), ['water', false], 'a cycle that does not exist is refused, and the page says so');
  /* the new cycles open as sent; a link made before them (no `kind`) opens as it always did */
  for (const [values, want, say] of [
    [{ cycle: 'nitrogen', view: 'step', index: 4, labels: true, blank: false }, ['nitrogen', 'butterfly', 4, 'step'], 'a nitrogen link'],
    [{ cycle: 'oxygen', view: 'all', index: 0, labels: false, blank: false }, ['oxygen', 'butterfly', 0, 'all'], 'an oxygen link'],
    [{ cycle: 'mitosis', view: 'pace', index: 99, labels: true, blank: true }, ['mitosis', 'butterfly', 5, 'all'], 'a cell-cycle link (pace is carbon only, the index is clamped)'],
    [{ cycle: 'life', kind: 'grasshopper', view: 'step', index: 2, labels: true, blank: false }, ['life', 'grasshopper', 2, 'step'], 'a grasshopper link'],
    [{ cycle: 'life', kind: 'plant', view: 'step', index: 99, labels: true, blank: false }, ['life', 'plant', 4, 'step'], 'a flowering-plant link (clamped to its five steps)'],
    [{ cycle: 'life', kind: 'dragonfly', view: 'step', index: 3, labels: true, blank: false }, ['life', 'butterfly', 3, 'step'], 'a link naming a life cycle that does not exist (the butterfly)'],
    [{ cycle: 'life', view: 'step', index: 1, labels: true, blank: false }, ['life', 'butterfly', 1, 'step'], 'a life link with no kind (the butterfly)'],
    [{ cycle: 'water', view: 'step', index: 2, labels: true, blank: false }, ['water', 'butterfly', 2, 'step'], 'a water link made before the new cycles'],
    [{ cycle: 'rock', view: 'pace', index: 3, labels: true, blank: false }, ['rock', 'butterfly', 3, 'all'], 'a rock link made before the new cycles'],
  ]) {
    await sp.goto(await link({ schema: 1, values }));
    await settle(sp, 300);
    eq(await sp.evaluate(() => [window.cy.state.cycle, window.cy.state.kind, window.cy.state.index, window.cy.state.view]), want, `${say} opens as sent`);
    eq(await sp.evaluate(() => document.getElementById('shareNote').hidden), true, `${say} is not refused`);
  }
  await sp.goto(URL_PAGE);
  await settle(sp, 300);
  await sp.evaluate(() => { window.cy.setCycle('life', 'quiet', 'plant'); window.cy.go(2, 'quiet'); });
  eq(await sp.evaluate(() => window.simState.payload().values.kind + ':' + window.simState.payload().values.cycle + ':' + window.simState.payload().values.index), 'plant:life:2',
    'the life ring travels in the link the page makes');
  eq(await sp.evaluate(() => Object.keys(localStorage)), [], 'sharing stores nothing');
  eq(sp.__errs, [], 'no page or console errors on the shared page');
  await sp.close();

  /* ── on the projector: every word of a new cycle is 24 px or more, inside its box and the picture, under no other word ── */
  const BIG = await page.evaluate(() => CycleData.all().filter(c => c.big).map(c => [c.id, c.kind || '', c.order.length]));
  eq(BIG.length, 9, 'nine drawings are big: nitrogen, oxygen, the cell cycle, three life rings and the three social studies cycles');
  for (const [w, h] of [[1280, 720], [1024, 768], [1920, 1080]]) {
    const fp = await prepPage(browser, BASE, { width: w, height: h });
    await fp.goto(URL_PAGE);
    await settle(fp, 300);
    await fp.click('#full');
    await settle(fp, 400);
    for (const [c, k, n] of BIG) {
      const problems = new Set();
      let smallest = 999, bottom = 0, side = 0, scroll = 0, gap = 9999;
      for (let i = 0; i < n; i++) {
        await fp.evaluate(([c, k, i]) => { window.cy.setCycle(c, 'quiet', k || undefined); window.cy.go(i, 'quiet'); }, [c, k, i]);
        await settle(fp, 120);
        const r = await fp.evaluate(() => {
          const svg = document.getElementById('svg'), sb = svg.getBoundingClientRect(), sc = sb.width / 900;
          const rect = e => { const b = e.getBoundingClientRect(); return { l: (b.left - sb.left) / sc, r: (b.right - sb.left) / sc, t: (b.top - sb.top) / sc, b: (b.bottom - sb.top) / sc }; };
          const hit = (a, b) => a.l < b.r - 1 && a.r > b.l + 1 && a.t < b.b - 1 && a.b > b.t + 1;
          const out = [];
          const nodes = [...svg.querySelectorAll('.cy-node')].map(g => ({ id: g.dataset.node, box: rect(g.querySelector('rect')), txt: rect(g.querySelector('text')), ic: rect(g.querySelector('.cy-icon')) }));
          const labels = [...svg.querySelectorAll('[data-edge-label]')].map(t => ({ id: t.getAttribute('data-edge-label'), box: rect(t) }));
          nodes.forEach(n => {
            if (n.box.l < 0 || n.box.r > 900 || n.box.t < 0 || n.box.b > 600) out.push('node ' + n.id + ' is outside the picture');
            if (n.txt.l < n.box.l + 4 || n.txt.r > n.box.r - 4 || n.txt.t < n.box.t + 2 || n.txt.b > n.box.b - 2) out.push('the text of node ' + n.id + ' is not inside its box');
            if (n.txt.l < n.ic.r + 4) out.push('the text of node ' + n.id + ' touches its icon');
          });
          labels.forEach(l => {
            if (l.box.l < 0 || l.box.r > 900 || l.box.t < 0 || l.box.b > 600) out.push('label ' + l.id + ' is outside the picture');
            nodes.forEach(n => { if (hit(l.box, n.box)) out.push('label ' + l.id + ' is on node ' + n.id); });
          });
          /* each process name sits next to its own arrow (AI-349: nitrification's name was a long way from its arrow) */
          labels.forEach(l => {
            let near = Infinity;
            svg.querySelectorAll('.cy-edge[data-edge="' + l.id + '"] path').forEach(p => {
              const len = p.getTotalLength();
              for (let k = 0; k <= 40; k++) {
                const q = p.getPointAtLength(len * k / 40);
                near = Math.min(near, Math.hypot(Math.max(l.box.l - q.x, 0, q.x - l.box.r), Math.max(l.box.t - q.y, 0, q.y - l.box.b)));
              }
            });
            if (near > 42) out.push('the name of ' + l.id + ' is ' + Math.round(near) + ' units from its arrow');
          });
          for (let a = 0; a < labels.length; a++) for (let b = a + 1; b < labels.length; b++) if (hit(labels[a].box, labels[b].box)) out.push('labels ' + labels[a].id + ' and ' + labels[b].id + ' overlap');
          for (let a = 0; a < nodes.length; a++) for (let b = a + 1; b < nodes.length; b++) if (hit(nodes[a].box, nodes[b].box)) out.push('nodes ' + nodes[a].id + ' and ' + nodes[b].id + ' overlap');
          const small = Math.min(...[...svg.querySelectorAll('text')].map(t => parseFloat(getComputedStyle(t).fontSize) * sc));
          const app = document.getElementById('simApp');
          return { out, small, bottom: document.getElementById('stage').getBoundingClientRect().bottom, side: document.getElementById('side').getBoundingClientRect().bottom, gap: document.getElementById('side').getBoundingClientRect().top - document.getElementById('stage').getBoundingClientRect().bottom, scroll: app.scrollHeight - app.clientHeight };
        });
        r.out.forEach(x => problems.add(x));
        smallest = Math.min(smallest, r.small); bottom = Math.max(bottom, r.bottom); side = Math.max(side, r.side); scroll = Math.max(scroll, r.scroll); gap = Math.min(gap, r.gap);
      }
      const tag = `${c}${k ? ':' + k : ''} at ${w}x${h}`;
      eq([...problems], [], `${tag}: every word is inside its box and the picture, under no other word`);
      ok(smallest >= 24, `${tag}: the smallest word is ${smallest.toFixed(1)} px as drawn, at least 24`);
      ok(bottom <= h, `${tag}: the stage and its caption are whole on the screen (bottom ${Math.round(bottom)})`);
      // Under 1100 px the page is one column (sim-kit.css): the controls start under the picture and the projector scrolls to
      // them. Until AI-458 this check passed there because the picture was drawn OVER the controls.
      if (w <= 1100) ok(gap >= 0 && side - scroll <= h + 0.5, `${tag}: the side column starts under the stage and can be scrolled to its end (gap ${Math.round(gap)}, bottom ${Math.round(side)}, scroll ${Math.round(scroll)})`);
      else ok(side <= h + 0.5 && scroll <= 1, `${tag}: the side column ends on the screen and the projector does not scroll (bottom ${Math.round(side)}, scroll ${Math.round(scroll)})`);
    }
    eq(fp.__errs, [], `no page or console errors on the projector at ${w}x${h}`);
    await fp.close();
  }

  /* ── in the page (not fullscreen): every cycle, every step and Show all keep the stage on the screen ── */
  for (const [w, h] of [[1280, 720], [1024, 768]]) {
    const vp = await prepPage(browser, BASE, { width: w, height: h });
    await vp.goto(URL_PAGE);
    await settle(vp, 300);
    for (const [cycle, kind] of ALL) {
      let worst = -999, seen = 0;
      const n = await vp.evaluate(([c, k]) => { window.cy.setCycle(c, 'quiet', k || undefined); return window.cy.cycle().order.length; }, [cycle, kind]);
      for (let i = -1; i < n; i++) {
        await vp.evaluate(i => { if (i < 0) window.cy.showAll('all', 'quiet'); else window.cy.go(i, 'quiet'); }, i);
        await settle(vp, 90);
        const m = await vp.evaluate(() => ({ b: document.getElementById('stage').getBoundingClientRect().bottom, ih: innerHeight }));
        worst = Math.max(worst, m.b - m.ih); seen++;
      }
      ok(worst <= 0.5 && seen === n + 1, `${cycle}${kind ? ':' + kind : ''} at ${w}x${h}: Show all and all ${n} steps keep the stage on the screen (worst ${worst.toFixed(1)} px past)`);
    }
    await vp.close();
  }

  /* ── on a phone, 360 px wide, no cycle scrolls the page sideways ── */
  const pp = await prepPage(browser, BASE, { width: 360, height: 740 });
  await pp.goto(URL_PAGE);
  await settle(pp, 300);
  for (const [cycle, kind] of ALL) {
    await pp.evaluate(([c, k]) => window.cy.setCycle(c, 'quiet', k || undefined), [cycle, kind]);
    await settle(pp, 60);
    eq(await pp.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth), true, `${cycle}${kind ? ':' + kind : ''}: no sideways scroll at 360 px wide`);
  }
  await pp.close();

  /* ── reduced motion opens paused, whatever asked for a run ── */
  const ap = await prepPage(browser, BASE, { width: 1280, height: 720 });
  await ap.goto(URL_PAGE + '?autoplay=1');
  await settle(ap, 300);
  eq(await ap.evaluate(() => window.loop.running), true, 'with ?autoplay=1 it starts playing');
  await ap.close();
  const rp = await prepPage(browser, BASE, { width: 1280, height: 720 });
  await rp.emulateMedia({ reducedMotion: 'reduce' });
  await rp.goto(URL_PAGE + '?autoplay=1');
  await settle(rp, 300);
  eq(await rp.evaluate(() => [SimKit.motion.reduced(), window.loop.running, window.cy.state.index]), [true, false, 0], 'under reduced motion the same address opens paused on step 1');
  await rp.click('#play');
  await rp.evaluate(() => window.loop.step(80));
  eq(await rp.evaluate(() => window.cy.state.index), 1, 'Play is still allowed, and a step still advances');
  await rp.click('#play');
  await rp.evaluate(() => window.loop.play());
  await rp.waitForTimeout(300);
  eq(await rp.evaluate(() => document.querySelector('#svg .cy-edge.is-current path').style.strokeDashoffset), '', 'with no flow along the arrow');
  eq(rp.__errs, [], 'no page or console errors under reduced motion');
} finally {
  await browser.close();
  server.close();
}

console.log(failed ? `smoke-cycle-stepper: ${passed} passed, ${failed} FAILED` : `smoke-cycle-stepper: ${passed} passed`);
process.exit(failed ? 1 : 0);
