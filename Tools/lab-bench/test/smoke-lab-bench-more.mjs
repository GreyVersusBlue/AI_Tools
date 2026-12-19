// smoke-lab-bench-more.mjs — 147 Virtual Lab Bench, the five instruments of WS12 (AI-426): the spring scale, the
// stopwatch, the beaker beside a cylinder, the displacement pair and the pH strip.
//
//   node Tools/lab-bench/test/smoke-lab-bench-more.mjs   (npm run test:lab-bench-more)
//
// Run it again with FONTCONFIG_FILE pointing at a DejaVu-only fonts.conf (as CI renders): every layout assertion holds there too.
//
//   - Each is a preset and an Instrument choice and a worksheet tick box; opens hidden, named by its instrument alone.
//   - BEFORE REVEAL the reading is in no text: not the readouts, not the picture's aria-label, not a <title>, not the live
//     region, not a drawn text (the printed scales' own numbers are the one thing a picture says, and the digital face reads
//     "--.--"); AFTER Reveal the value, its accepted range and (for the displacement pair) the working are shown, the digital
//     face shows the time, and the tip is the model's. Checked for 12 readings of each, hidden and revealed.
//   - The page's picture is the model's (the pH pad is the colour of its number, the stopwatch hand is the model's angle).
//   - THE LAYOUT, every reading hidden and revealed with guide lines, at 1280x720, 1920x1080 and 1024x768: every picture text
//     inside the picture and (the digital face) inside its box, none overlapping, 24 px and up as drawn at 1280x720; the side
//     column's text inside the column; the stage whole on screen. At 360 px wide the page does not scroll sideways.
//   - The worksheet: the five ticked, 20 items, every item the stage's drawing of its key's value, the key's rows the model's
//     (displacement rows say the working, the beaker and pH rows their own range words), the preview (items before the key,
//     the key on a page of its own) and Chromium's PDF page count; every printed text inside its box at Letter size.
//   - Share: the new kinds ride in ?sim= and open hidden; an old link (a cylinder, a ruler) opens as before.
//   - Axe clean in both themes; nothing stored; nothing offsite.
// Exits 1 on any failure.
//
// Port 10450.
/* global BenchModel, BenchDraw -- the page's globals, read inside page.evaluate() */
import { serve, launch, prepPage, settle, a11yScan } from '../../board-check/harness.mjs';

const PORT = 10450;
const BASE = `http://127.0.0.1:${PORT}`;
const URL_PAGE = BASE + '/Tools/147-virtual-lab-bench.html';

let passed = 0, failed = 0;
const ok = (cond, label) => {
  if (cond) { passed++; return true; }
  failed++; console.log('  FAIL ' + label); return false;
};
const eq = (a, b, label) => ok(JSON.stringify(a) === JSON.stringify(b), `${label} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);
const pdfPageCount = buf => (buf.toString('latin1').match(/\/Type\s*\/Page[^s]/g) || []).length;

const KINDS = ['spring', 'stopwatch', 'beaker', 'displace', 'ph'];
const NAMES = { spring: 'Spring scale', stopwatch: 'Stopwatch', beaker: 'Beaker and cylinder', displace: 'Stone in a cylinder', ph: 'pH strip' };
const ARIA = {
  spring: 'Spring scale, 0 to 10 newton',
  stopwatch: 'Stopwatch with a 30 second dial and a digital face',
  beaker: 'Beaker beside a graduated cylinder holding the same water',
  displace: 'Two 50 millilitre graduated cylinders, before and after a stone is put in',
  ph: 'pH test strip beside a printed scale from 1 to 14'
};
const READINGS = [];
for (const kind of KINDS) for (let n = 1; n <= 12; n++) READINGS.push({ kind, no: n });
const VIEWS = [[1280, 720], [1920, 1080], [1024, 768]];

const SET = `(function (r, revealed, guides) {
  var S = window.lb.state;
  S.kind = r.kind; S.no = r.no; S.practice = null; S.revealed = !!revealed; S.guides = !!guides; S.setRiders = false; S.eye = false;
  window.lb.refresh();
  return window.lb.current();
})`;

const server = await serve(PORT);
const browser = await launch();
try {
  const page = await prepPage(browser, BASE, { width: 1920, height: 1080 });
  await page.addInitScript(() => { window.__printCalls = 0; window.print = () => { window.__printCalls++; }; });
  await page.goto(URL_PAGE);
  await settle(page, 300);
  const readout = id => page.textContent(`[data-sim-readout="${id}"] [data-sim-part="value"]`);

  /* ── the presets, the choice and the tick boxes ── */
  const presetOpts = await page.evaluate(() => [...document.querySelectorAll('#preset option')].map(o => o.value));
  ok(KINDS.every(k => presetOpts.includes(k)), 'every new instrument is a preset: ' + presetOpts.join(','));
  eq(await page.evaluate(() => [...document.querySelectorAll('#wsKinds input')].map(b => b.value)),
    ['cyl10', 'cyl25', 'cyl50', 'cyl100', 'balance', 'thermo', 'ruler', ...KINDS], 'the worksheet offers the old seven, then the five');
  for (const k of KINDS) {
    await page.selectOption('#preset', k);
    await settle(page, 80);
    const st = await page.evaluate(() => [window.lb.state.kind, window.lb.state.no, window.lb.state.revealed]);
    eq(st, [k, 1, false], `${k}: the preset opens it, Reading #1, hidden`);
    eq([await readout('reading'), await readout('value'), await readout('range'), await readout('division')], ['Reading #1', 'Hidden until Reveal', 'Hidden until Reveal', 'Hidden until Reveal'], `${k}: opens with the reading hidden`);
    eq(await page.evaluate(() => { const s = document.getElementById('svg'); return [s.getAttribute('aria-label'), s.getAttribute('role'), document.querySelectorAll('#svg title, #svg desc').length]; }), [ARIA[k], 'img', 0], `${k}: the picture is named by its instrument alone, one image, no <title>`);
    eq(await page.evaluate(() => document.getElementById('tip').hidden), true, `${k}: no tip before Reveal`);
    eq(await page.evaluate(() => document.querySelector('#ctl input[type="radio"]:checked').parentElement.textContent.trim()), NAMES[k], `${k}: the Instrument choice shows it`);
    eq(await page.evaluate(() => [window.panel.control('size').hidden, window.panel.control('eye').hidden, window.panel.control('setRiders').hidden, window.panel.control('rulerStart').hidden]), [true, true, true, true], `${k}: the cylinder, eye, rider and ruler controls are hidden`);
    await page.click('#reveal');
    const v = await readout('value'), rg = await readout('range'), want = await page.evaluate(() => { const r = window.lb.current(); return [r.text, r.rangeText, BenchModel.divisionText(r.instrument), BenchModel.tip(r.instrument)]; });
    eq([v, rg, await readout('division'), await page.textContent('#tip')], want, `${k}: Reveal shows the true value, the accepted range, the smallest division and the tip`);
    if (k === 'displace') ok(/^\d+(\.\d)? mL − \d+(\.\d)? mL = \d+(\.\d) mL$/.test(await readout('work')), 'displacement: Worked out is after minus before: ' + await readout('work'));
    else eq(await page.evaluate(() => document.querySelector('[data-sim-readout="work"]').hidden), true, `${k}: no Worked out row`);
    eq(await page.evaluate(() => document.getElementById('rule').textContent), await page.evaluate(() => BenchModel.ruleFor(window.lb.current().instrument)), `${k}: the rule line under the stage says what counts`);
    await page.click('#next');
    eq([await readout('reading'), await readout('value')], ['Reading #2', 'Hidden until Reveal'], `${k}: New reading hides it again`);
  }
  eq(await page.evaluate(() => document.getElementById('rule').textContent), await page.evaluate(() => BenchModel.ruleFor('ph')), 'the rule line is the pH strip\'s now');
  await page.selectOption('#preset', 'cyl100');
  eq(await page.evaluate(() => document.getElementById('rule').textContent), await page.evaluate(() => BenchModel.RULE + ' The accepted range is the true value plus or minus half the smallest division.'), 'back on a cylinder the rule line is the old text');
  /* the Instrument choice (a radio group) reaches each */
  for (const k of KINDS) {
    await page.click(`#ctl label:has-text("${NAMES[k]}")`);
    eq(await page.evaluate(() => window.lb.state.kind), k, `choosing "${NAMES[k]}" in the Instrument group shows it`);
  }
  /* the stopwatch's digital face: blank until Reveal, then the time */
  await page.selectOption('#preset', 'stopwatch');
  eq(await page.textContent('#svg [data-part="digital"]'), '--.--', 'stopwatch: the digital face reads --.-- before Reveal');
  await page.click('#reveal');
  eq([await page.textContent('#svg [data-part="digital"]'), await page.evaluate(() => window.lb.current().value.toFixed(2))].reduce((a, b) => a === b), true, 'stopwatch: after Reveal the digital face shows the time to 0.01 s');
  await page.click('#next');
  eq(await page.textContent('#svg [data-part="digital"]'), '--.--', 'stopwatch: a new reading blanks it again');

  /* ── before Reveal the reading is nowhere in text; after it, it is ── */
  const leaks = await page.evaluate(({ READINGS, SET }) => {
    const set = eval(SET), bad = [], M = BenchModel;
    window.live.announce('Nothing is shown.', { throttleMs: 0 });          /* the live region still holds an earlier Reveal's words */
    const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const has = (hay, s) => new RegExp('(^|[^0-9.])' + esc(s) + '(?![0-9])').test(hay);
    function allText() {
      /* the beaker's rule line says its marks are 50 mL apart: the scale's own spacing, not a reading */
      const parts = [document.getElementById('outs').innerText, document.getElementById('tip').textContent, document.getElementById('rule').textContent.replace('50 mL apart', 'far apart'), document.getElementById('shareNote').textContent];
      /* the picture's drawn texts: the printed scales' numbers are its own; everything else is a caption or the digital face */
      document.querySelectorAll('#svg text').forEach(t => { if (!['scale', 'cyl-scale'].includes(t.getAttribute('data-part'))) parts.push(t.textContent); });
      document.querySelectorAll('*').forEach(n => ['aria-label', 'aria-valuetext', 'title', 'alt', 'aria-description', 'data-value'].forEach(a => { if (n.hasAttribute(a)) parts.push(n.getAttribute(a)); }));
      parts.push(window.live.last() || '');
      return parts.join(' | ');
    }
    for (const r of READINGS) {
      const cur = set(r, false), rg = M.accepted(cur.instrument, cur.value);
      const forms = cur.instrument === 'ph' ? [cur.text, cur.rangeText] : [M.fmt(cur.instrument, cur.value), M.fmt(cur.instrument, rg.lo), M.fmt(cur.instrument, rg.hi)];
      if (cur.instrument === 'displace') forms.push(M.fmt('displace', cur.before), M.fmt('displace', cur.after));
      if (cur.instrument === 'stopwatch') forms.push(cur.value.toFixed(2));
      const tag = cur.instrument + ' #' + r.no + ' (' + cur.text + ')';
      const t = allText();
      forms.forEach(f => { if (has(t, f)) bad.push(tag + ': "' + f + '" is in the text before Reveal'); });
      set(r, true);
      const t2 = allText();
      [cur.text, cur.rangeText].forEach(f => { if (!t2.includes(f)) bad.push(tag + ': "' + f + '" is not shown after Reveal'); });
      if (cur.instrument === 'stopwatch' && !t2.includes(cur.value.toFixed(2))) bad.push(tag + ': the digital face does not show the time after Reveal');
      if (cur.instrument === 'displace' && !t2.includes(M.fmt('displace', cur.after) + ' mL − ' + M.fmt('displace', cur.before) + ' mL')) bad.push(tag + ': the working is not shown after Reveal');
    }
    set(READINGS[0], false);
    return bad;
  }, { READINGS, SET });
  eq(leaks.slice(0, 10), [], `before Reveal neither the value, its range, the levels nor the digital time is in any text, aria-label, title or the live region; after Reveal they are (${READINGS.length} readings, ${leaks.length} problems)`);

  /* ── the page's picture is the model's ── */
  const drawn = await page.evaluate(({ READINGS, SET }) => {
    const set = eval(SET), bad = [], M = BenchModel;
    for (const r of READINGS) {
      const cur = set(r, false), tag = cur.instrument + ' #' + r.no;
      const fresh = document.createElementNS('http://www.w3.org/2000/svg', 'g');
      BenchDraw.drawInstrument(fresh, cur.instrument, cur.value, { before: cur.before, prefix: 'stage', digital: false });
      const shown = document.querySelector('#svg .lb-pic');
      if (shown.innerHTML !== fresh.innerHTML) bad.push(tag + ': the stage is not the model\'s drawing');
      if (cur.instrument === 'ph') {
        const pad = shown.querySelector('[data-part="pad"]').getAttribute('fill');
        if (pad !== M.PH_COLORS[cur.value - 1]) bad.push(tag + ': the pad is not pH ' + cur.value + '\'s colour');
      }
      if (cur.instrument === 'stopwatch') {
        const h = shown.querySelector('[data-part="hand"]'), hub = shown.querySelector('.lb-hub');
        const dx = Number(h.getAttribute('x2')) - Number(hub.getAttribute('cx')), dy = Number(hub.getAttribute('cy')) - Number(h.getAttribute('y2'));
        const a = (Math.atan2(dx, dy) * 180 / Math.PI + 360) % 360;
        if (Math.abs(a - cur.value * 12) > 0.05) bad.push(tag + ': the hand is at ' + a + ' degrees, not ' + cur.value * 12);
      }
    }
    set(READINGS[0], false);
    return bad;
  }, { READINGS, SET });
  eq(drawn.slice(0, 8), [], `the stage draws the model's picture for ${READINGS.length} readings (the pH pad is its number's colour; the hand is 12 degrees a second) (${drawn.length} problems)`);

  /* ── the layout, every reading hidden and revealed with guides, three sizes ── */
  for (const [w, h] of VIEWS) {
    await page.setViewportSize({ width: w, height: h });
    await settle(page, 200);
    const res = await page.evaluate(({ READINGS, SET, w }) => {
      const set = eval(SET), svg = document.getElementById('svg'), side = document.getElementById('panel'), bad = [];
      const inside = (a, b, pad) => a.left >= b.left - pad && a.right <= b.right + pad && a.top >= b.top - pad && a.bottom <= b.bottom + pad;
      const hit = (a, b) => a.left < b.right - 0.5 && a.right > b.left + 0.5 && a.top < b.bottom - 0.5 && a.bottom > b.top + 0.5;
      for (const r of READINGS) for (const revealed of [false, true]) {
        const cur = set(r, revealed, revealed);
        const tag = cur.instrument + ' #' + r.no + (revealed ? ' revealed' : '');
        const sr = svg.getBoundingClientRect(), k = sr.width / 900;
        const texts = [...svg.querySelectorAll('text')].filter(t => t.textContent.trim()).map(t => ({ t, s: t.textContent, r: t.getBoundingClientRect(), px: parseFloat(getComputedStyle(t).fontSize) * k }));
        texts.forEach(x => {
          if (!inside(x.r, sr, 0.5)) bad.push(tag + ': outside the picture: ' + x.s);
          if (w === 1280 && x.px < 24) bad.push(tag + `: "${x.s}" is ${x.px.toFixed(1)} px as drawn`);
          const part = x.t.getAttribute('data-part');
          if (part === 'digital' && !inside(x.r, svg.querySelector('.lb-lcd').getBoundingClientRect(), 0.5)) bad.push(tag + ': the digital time outside its box: ' + x.s);
          if (part === 'scale' && cur.instrument === 'spring' && !inside(x.r, svg.querySelector('.lb-frame').getBoundingClientRect(), 0.5)) bad.push(tag + ': a scale number outside the window: ' + x.s);
          if (part === 'scale' && cur.instrument === 'stopwatch' && !inside(x.r, svg.querySelector('.lb-dialface').getBoundingClientRect(), 0.5)) bad.push(tag + ': a dial number outside the dial: ' + x.s);
          if (part === 'scale' && cur.instrument === 'ph') {
            const sw = [...svg.querySelectorAll('[data-part="swatch"]')].map(e => e.getBoundingClientRect()).filter(b => x.r.left >= b.left - 0.5 && x.r.right <= b.right + 0.5);
            if (sw.length !== 1) bad.push(tag + ': a pH number is not under its own swatch: ' + x.s);
          }
          if (part === 'scale' && cur.instrument === 'displace' && !inside(x.r, x.t.closest('.lb-dtube').getBoundingClientRect(), 0.5)) bad.push(tag + ': a level number outside its cylinder\'s group: ' + x.s);
        });
        for (let i = 0; i < texts.length; i++) for (let j = i + 1; j < texts.length; j++) if (hit(texts[i].r, texts[j].r)) bad.push(tag + ': overlap: ' + texts[i].s + ' / ' + texts[j].s);
        /* the side column */
        if (side.scrollWidth > side.clientWidth + 1) bad.push(tag + ': the side column scrolls sideways');
        const pr = side.getBoundingClientRect();
        const walker = document.createTreeWalker(side, NodeFilter.SHOW_TEXT);
        for (let nd; (nd = walker.nextNode());) {
          const pe = nd.parentElement;
          if (!nd.textContent.trim() || pe.closest('[hidden]') || pe.closest('.sim-sr')) continue;
          const range = document.createRange(); range.selectNodeContents(nd);
          for (const rr of range.getClientRects()) if (rr.width && !inside(rr, pr, 0.5)) { bad.push(tag + ': side text outside the column: ' + nd.textContent.trim().slice(0, 30)); break; }
        }
        document.querySelectorAll('#outs [data-sim-readout]').forEach(row => {
          if (row.hidden) return;
          const dt = row.querySelector('dt').getBoundingClientRect(), dd = row.querySelector('dd').getBoundingClientRect();
          if (hit(dt, dd)) bad.push(tag + ': a readout overlaps its label: ' + row.getAttribute('data-sim-readout'));
        });
        if (w === 1280) [...document.querySelectorAll('#outs dt, #outs dd, #tip')].forEach(e2 => { const px = parseFloat(getComputedStyle(e2).fontSize); if (px < 24) bad.push(tag + ': a readout is ' + px + ' px'); });
        if (bad.length > 40) break;
      }
      set(READINGS[0], false, false);
      return bad;
    }, { READINGS, SET, w });
    eq(res.slice(0, 12), [], `${w}x${h}: every text inside its box, none overlapping, 24 px or more at 1280x720, for ${READINGS.length} readings hidden and revealed with guides (${res.length} problems)`);
    const bottom = await page.evaluate(() => document.getElementById('stage').getBoundingClientRect().bottom);
    ok(bottom <= h + 1, `${w}x${h}: the stage is whole on screen (bottom ${Math.round(bottom)})`);
  }

  /* ── 360 px wide: no sideways scroll ── */
  await page.setViewportSize({ width: 360, height: 740 });
  await settle(page, 200);
  for (const k of KINDS) {
    await page.evaluate(k => { window.lb.preset(k); window.lb.reveal(); window.lb.setGuides(true); }, k);
    const sw = await page.evaluate(() => [document.documentElement.scrollWidth, document.documentElement.clientWidth]);
    ok(sw[0] <= sw[1], `360 px wide, ${k} revealed: the page does not scroll sideways (${sw[0]} <= ${sw[1]})`);
  }
  await page.setViewportSize({ width: 1920, height: 1080 });

  /* ── the worksheet: the five ticked ── */
  const ST = { count: 20, seed: 333, instruments: KINDS };
  const res = await page.evaluate(st => {
    window.lb.writeSheetForm(st);
    window.lb.build('sheet');
    const M = BenchModel, area = document.getElementById('printArea'), bad = [], sh = M.sheet(st.seed, st);
    const items = [...area.querySelectorAll('.lb-ws-item')];
    if (items.length !== st.count) bad.push('items ' + items.length);
    items.forEach((it, k) => {
      const r = sh.items[k], svg = it.querySelector('svg.lb-sheet-svg');
      const fresh = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      BenchDraw.drawInstrument(fresh, r.instrument, r.value, { start: r.start, before: r.before, prefix: 'ws' + (k + 1) });
      if (svg.innerHTML !== fresh.innerHTML) bad.push('item ' + (k + 1) + ' is not the drawing of its key\'s value');
      if (it.querySelector('.lb-ws-q').textContent !== (k + 1) + '. ' + window.lb.itemName(r)) bad.push('item ' + (k + 1) + ' title ' + it.querySelector('.lb-ws-q').textContent);
      const ans = [...it.querySelectorAll('.lb-ws-ans, .lb-ws-ans-2')].map(p => p.textContent);
      const want = r.instrument === 'displace' ? ['Level before: ________ mL', 'Level after: ________ mL', 'Volume of the stone: ________ mL'] : ['Reading: ____________ ' + M.inst(r.instrument).unit];
      if (JSON.stringify(ans) !== JSON.stringify(want)) bad.push('item ' + (k + 1) + ' answer lines ' + JSON.stringify(ans));
      /* nothing on paper writes the reading */
      const words = [svg.getAttribute('aria-label'), ...[...svg.querySelectorAll('text')].filter(t => !['scale', 'cyl-scale'].includes(t.getAttribute('data-part'))).map(t => t.textContent), it.textContent];
      [r.text, r.rangeText, M.fmtUnit(r.instrument, r.value)].forEach(f => { if (words.join('|').includes(f)) bad.push('item ' + (k + 1) + ' prints its answer: ' + f); });
      if (r.instrument === 'stopwatch' && svg.querySelector('[data-part="digital"]').textContent !== '--.--') bad.push('item ' + (k + 1) + ' prints the digital time');
    });
    const rows = [...area.querySelectorAll('.lb-key-table tbody tr')].map(tr => [...tr.cells].map(c => c.textContent));
    const want = sh.items.map((r, k) => [String(k + 1), window.lb.keyName(r), r.text, r.rangeText, window.lb.workText(r)]);
    if (JSON.stringify(rows) !== JSON.stringify(want)) bad.push('the key is not the sheet\'s readings: ' + JSON.stringify(rows.slice(0, 5)));
    sh.items.forEach((r, k) => {
      if (r.instrument === 'displace' && !/^\d+(\.\d)? mL − \d+(\.\d)? mL = \d+\.\d mL$/.test(want[k][4])) bad.push('displacement working ' + want[k][4]);
      if (r.instrument === 'ph' && want[k][3] !== 'pH ' + r.value + ' only') bad.push('pH range ' + want[k][3]);
      if (r.instrument === 'beaker' && want[k][3] !== (r.value - 5) + ' to ' + (r.value + 5) + ' mL') bad.push('beaker range ' + want[k][3]);
    });
    const notes = [...area.querySelectorAll('.lb-key > p')].map(p => p.textContent);
    if (!notes.some(t => /^Beaker: .*plus or minus 5 mL/.test(t)) || !notes.some(t => /^Stone in a cylinder: /.test(t)) || !notes.some(t => /^pH strip: only the whole number/.test(t))) bad.push('the key lacks its notes: ' + notes.length);
    if (new Set(sh.items.map(r => window.lb.keyName(r))).size !== 5) bad.push('key names ' + [...new Set(sh.items.map(r => window.lb.keyName(r)))]);
    const html = area.innerHTML;
    window.lb.build('sheet');
    if (area.innerHTML !== html) bad.push('the same settings made a different sheet');
    return bad;
  }, ST);
  eq(res, [], 'worksheet of the five (20 items): each item is the stage\'s drawing of its key\'s value with its own answer lines, prints no answer, and the key is the model\'s with the beaker, displacement and pH notes');
  /* the old three-instrument sheet is untouched: same default form, same first item */
  eq(await page.evaluate(() => { window.lb.writeSheetForm({ count: 10, seed: 1, instruments: ['cyl10', 'cyl100', 'ruler'] }); return window.lb.readSheetForm(); }), { count: 10, instruments: ['cyl10', 'cyl100', 'ruler'], seed: 1 }, 'a sheet of the old instruments reads back as it did');
  /* the preview and the PDF */
  await page.evaluate(st => window.lb.writeSheetForm(st), ST);
  await page.click('#previewSheet');
  await page.waitForSelector('dialog.pk-preview[data-pk-pages]', { timeout: 30000 });
  await settle(page, 100);
  const pv = await page.evaluate(() => {
    const dialog = document.querySelector('dialog.pk-preview'), d = dialog.querySelector('iframe').contentDocument, body = d.body;
    const keep = body.style.transform; body.style.transform = 'none';
    const pitch = body.getBoundingClientRect().width + 400;
    const pageOf = el => { const rs = el.getClientRects(); return rs.length ? Math.floor((rs[0].left + 0.5) / pitch) : -1; };
    const out = { pages: Number(dialog.getAttribute('data-pk-pages')), items: [...d.querySelectorAll('.lb-ws-item')].map(pageOf), key: [...d.querySelectorAll('.lb-key-table tbody tr, .lb-key h1')].map(pageOf) };
    body.style.transform = keep;
    return out;
  });
  ok(pv.items.length === 20 && pv.items.every(n => n >= 0 && n < pv.pages - 1), 'preview: every item is on a page before the last (' + JSON.stringify(pv.items) + ')');
  ok(pv.key.length === 21 && pv.key.every(n => n === pv.pages - 1), 'preview: the key is all on the last page, a page of its own (' + JSON.stringify(pv.key) + ')');
  ok(pv.pages >= 3 && pv.pages <= 8, 'preview: a sensible number of pages: ' + pv.pages);
  await page.click('.pk-preview-print');
  await page.waitForFunction(() => window.__printCalls > 0, null, { timeout: 15000 });
  eq(pdfPageCount(await page.pdf({ preferCSSPageSize: true })), pv.pages, 'Chromium\'s PDF has the preview\'s page count');
  await page.evaluate(() => { window.__printCalls = 0; });

  /* printed texts inside their boxes at Letter size */
  await page.setViewportSize({ width: 816, height: 1056 });
  await page.emulateMedia({ media: 'print' });
  for (const which of ['sheet', 'key']) {
    const out = await page.evaluate(([which, st]) => {
      window.lb.writeSheetForm(st);
      window.lb.build(which);
      const area = document.getElementById('printArea'), ar = area.getBoundingClientRect(), bad = [];
      const inside = (a, b, pad) => a.left >= b.left - pad && a.right <= b.right + pad && a.top >= b.top - pad && a.bottom <= b.bottom + pad;
      const hit = (a, b) => a.left < b.right - 0.5 && a.right > b.left + 0.5 && a.top < b.bottom - 0.5 && a.bottom > b.top + 0.5;
      const boxes = [...area.querySelectorAll('.lb-ws-item')];
      boxes.forEach(b => {
        const br = b.getBoundingClientRect();
        if (!inside(br, ar, 0.5)) bad.push('a box outside the sheet');
        const walker = document.createTreeWalker(b, NodeFilter.SHOW_TEXT);
        for (let nd; (nd = walker.nextNode());) {
          if (!nd.textContent.trim() || nd.parentElement.closest('svg')) continue;
          const range = document.createRange(); range.selectNodeContents(nd);
          for (const rr of range.getClientRects()) if (rr.width && !inside(rr, br, 0.5)) { bad.push('text outside its box: ' + nd.textContent.slice(0, 30)); break; }
        }
        const sv = b.querySelector('svg');
        if (sv && !inside(sv.getBoundingClientRect(), br, 0.5)) bad.push('a picture outside its box');
        if (sv) {
          const texts = [...sv.querySelectorAll('text')];
          texts.forEach(t => { if (!inside(t.getBoundingClientRect(), sv.getBoundingClientRect(), 0.5)) bad.push('picture text outside its picture: ' + t.textContent); });
          for (let i = 0; i < texts.length; i++) for (let j = i + 1; j < texts.length; j++) if (hit(texts[i].getBoundingClientRect(), texts[j].getBoundingClientRect())) bad.push('picture texts overlap: ' + texts[i].textContent + ' / ' + texts[j].textContent);
        }
      });
      for (let i = 0; i < boxes.length; i++) for (let j = i + 1; j < boxes.length; j++) if (hit(boxes[i].getBoundingClientRect(), boxes[j].getBoundingClientRect())) bad.push('two boxes overlap');
      area.querySelectorAll('td, th, h1, h2, p, li').forEach(c => { if (c.scrollWidth > c.clientWidth + 1) bad.push('text overflows: ' + c.textContent.slice(0, 30)); });
      const hs = [...area.querySelectorAll('.lb-key-table tbody tr')].map(tr => Math.round(tr.getBoundingClientRect().height));
      if (hs.length && Math.max(...hs) > Math.min(...hs) + 1) bad.push('a key row wraps: ' + hs.join(','));
      return bad;
    }, [which, ST]);
    eq(out.slice(0, 8), [], `printed ${which} (20 items of the five): every text inside its item, picture or cell, nothing overlapping (${out.length} problems)`);
  }
  await page.emulateMedia({ media: null });
  await page.setViewportSize({ width: 1920, height: 1080 });

  /* ── share ── */
  await page.evaluate(() => { window.lb.preset('ph'); window.lb.setGuides(false); window.lb.newReading(); window.lb.newReading(); });
  await page.evaluate(() => window.lb.writeSheetForm({ count: 8, seed: 99, instruments: ['spring', 'ph', 'displace'] }));
  const pay = await page.evaluate(() => window.simState.payload());
  eq(pay, { schema: 1, values: { i: 'ph', z: 'cyl100', o: 'zero', n: 3, p: -1, g: false, e: false, c: 8, k: 99, w: 'spring,displace,ph' } }, 'the link carries a new instrument, the reading\'s number and the worksheet\'s settings, never the reading');
  const linkFor = p => page.evaluate(p => location.pathname + '?sim=' + StateLink.encodeState(p), p);
  const sp = await prepPage(browser, BASE, { width: 1280, height: 720 });
  await sp.goto(BASE + await linkFor(pay));
  await settle(sp, 300);
  eq(await sp.evaluate(() => [window.lb.state.kind, window.lb.state.no, window.lb.state.revealed, window.lb.readSheetForm()]), ['ph', 3, false, { count: 8, instruments: ['spring', 'displace', 'ph'], seed: 99 }], 'a shared link opens the pH strip, Reading #3, hidden, with the worksheet\'s settings');
  eq(await sp.evaluate(() => window.lb.current().value), await page.evaluate(() => window.lb.current().value), 'the very same reading');
  eq(await sp.textContent('[data-sim-readout="value"] [data-sim-part="value"]'), 'Hidden until Reveal', 'and it is still hidden');
  for (const k of KINDS) {
    await sp.goto(BASE + await linkFor({ schema: 1, values: { i: k, n: 5 } }));
    await settle(sp, 200);
    eq(await sp.evaluate(() => [window.lb.state.kind, window.lb.state.no]), [k, 5], `a link opens ${k}`);
  }
  await sp.goto(BASE + await linkFor({ schema: 1, values: { i: 'cylinder', z: 'cyl10', o: 'zero', n: 7, p: -1, g: false, e: false, c: 10, k: 1, w: 'cyl10,cyl100,ruler' } }));
  await settle(sp, 300);
  eq(await sp.evaluate(() => { const S = window.lb.state; return [S.kind, S.size, S.no, window.lb.current().text]; }), ['cylinder', 'cyl10', 7, await page.evaluate(() => BenchModel.randomReading('cyl10', 7).text)], 'an old link (the 10 mL cylinder, Reading #7) opens exactly the reading it always did');
  await sp.goto(BASE + await linkFor({ schema: 1, values: { i: 'ruler', o: 'off', n: 4, w: 'ruler' } }));
  await settle(sp, 300);
  eq(await sp.evaluate(() => { const S = window.lb.state; return [S.kind, S.rulerStart, S.no, window.lb.current().text]; }), ['ruler', 'off', 4, await page.evaluate(() => BenchModel.randomReading('ruler', 4, { rulerStart: 'off' }).text)], 'an old ruler link opens the same reading');
  eq(sp.__errs, [], 'no page or console errors on the shared pages');
  await sp.close();

  /* ── axe both themes; nothing stored; nothing offsite ── */
  for (const k of KINDS) {
    await page.evaluate(k => { window.lb.preset(k); window.lb.setGuides(true); window.lb.reveal(); }, k);
    eq((await a11yScan(page)).map(v => v.id + ': ' + v.nodes.join(', ')), [], `axe is clean (light, ${k})`);
  }
  eq(await page.evaluate(() => Object.keys(localStorage)), [], 'the page has stored nothing');
  eq(page.__errs, [], 'no page or console errors');
  eq(page.__blocked, [], 'no offsite request');
  await page.evaluate(() => localStorage.setItem('gvb-a11y-prefs', JSON.stringify({ theme: 'dark' })));
  await page.reload();
  await settle(page, 300);
  eq(await page.evaluate(() => document.documentElement.getAttribute('data-theme')), 'dark', 'the page is in the dark theme');
  for (const k of KINDS) {
    await page.evaluate(k => { window.lb.preset(k); window.lb.setGuides(true); window.lb.reveal(); }, k);
    eq((await a11yScan(page)).map(v => v.id + ': ' + v.nodes.join(', ')), [], `axe is clean (dark, ${k})`);
  }
  /* dark: the LCD and the dial keep their own contrast */
  await page.evaluate(() => { window.lb.preset('stopwatch'); window.lb.reveal(); });
  const lcd = await page.evaluate(() => { const t = document.querySelector('#svg .lb-lcd-text'), r = document.querySelector('#svg .lb-lcd'); return [getComputedStyle(t).fill, getComputedStyle(r).fill]; });
  const lum = c => { const m = c.match(/\d+/g).map(Number).map(v => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }); return 0.2126 * m[0] + 0.7152 * m[1] + 0.0722 * m[2]; };
  const ratio = (a, b) => (Math.max(lum(a), lum(b)) + 0.05) / (Math.min(lum(a), lum(b)) + 0.05);
  ok(ratio(lcd[0], lcd[1]) >= 7, 'dark theme: the digital face\'s text on its background has a contrast ratio of 7 or more: ' + ratio(lcd[0], lcd[1]).toFixed(1));
  eq(page.__errs, [], 'no page or console errors in the dark theme');
  await page.evaluate(() => localStorage.removeItem('gvb-a11y-prefs'));
} finally {
  await browser.close();
  server.close();
}

console.log(failed ? `smoke-lab-bench-more: ${passed} passed, ${failed} FAILED` : `smoke-lab-bench-more: ${passed} passed`);
process.exit(failed ? 1 : 0);
