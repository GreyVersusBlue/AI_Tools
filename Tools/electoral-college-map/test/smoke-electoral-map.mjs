// smoke-electoral-map.mjs — 115 Electoral College Map in a real browser (H14, AI-171).
//
//   node Tools/electoral-college-map/test/smoke-electoral-map.mjs   (npm run test:electoral-map-smoke)
//
// What it holds, in the spec's words: clicking Texas on the map three times cycles A, B, clear;
// the 3-vote and 4-vote strip works by keyboard; the tally against 270, the win line and the
// 269-269 tie line ("a tie goes to the House of Representatives"); the past results reproduce
// their totals and 2016 carries its note; the class mock election gives each state to the larger
// count and leaves a tie unassigned and marked. And beyond them: the map draws all 51 places and
// nothing else; Maine's and Nebraska's chips are 2 statewide plus 1 per district; the third
// candidate joins the cycle; a typed name reaches the tally; the census switch changes Texas from
// 40 to 38; one key is stored, with counts and no names; axe clean in both themes; nothing offsite. AI-317: the strip, the
// candidates and the mock election are the column beside the map (above the fold at 1920x1080, stacked below under 900px),
// the mock table fits its panel and nothing scrolls sideways at 1920, 1280, 1024 and 360. Run it also under DejaVu.
// Exits 1 on any failure.
import { serve, launch, prepPage, settle, a11yScan } from '../../board-check/harness.mjs';

const PORT = 8957;
const BASE = `http://127.0.0.1:${PORT}`;
const URL_PAGE = BASE + '/Tools/115-electoral-college-map.html';

let passed = 0, failed = 0;
const ok = (cond, label) => {
  if (cond) { passed++; return true; }
  failed++; console.log('  FAIL ' + label); return false;
};
const eq = (a, b, label) => ok(JSON.stringify(a) === JSON.stringify(b), `${label} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);

const server = await serve(PORT);
const browser = await launch();
try {
  const page = await prepPage(browser, BASE, { width: 1920, height: 1080 });
  await page.goto(URL_PAGE);
  await page.waitForSelector('#states path');
  await settle(page, 200);

  const stored = () => page.evaluate(() => { const r = localStorage.getItem('ecm_state_v1'); return r ? JSON.parse(r).data : null; });
  const nums = () => page.evaluate(() => ['numA', 'numB', 'numOpen'].map(id => +document.getElementById(id).textContent));
  const owner = id => page.evaluate(i => { const p = document.querySelector(`#states path[data-id="${i}"]`); return ['A', 'B', 'C', 'open'].find(c => p.classList.contains(c)); }, id);
  /* a real mouse click on the map, at the state's label point (the label itself takes no pointer) */
  const clickState = async id => {
    const pt = await page.evaluate(i => {
      const svg = document.getElementById('map');
      const t = document.querySelector(`#labels text[data-id="${i}"]`);
      const p = svg.createSVGPoint(); p.x = +t.getAttribute('x'); p.y = +t.getAttribute('y') - 6;
      const s = p.matrixTransform(svg.getScreenCTM());
      return { x: s.x, y: s.y };
    }, id);
    await page.mouse.click(pt.x, pt.y);
  };

  /* ── the page and the map ── */
  eq(await page.evaluate(() => document.querySelectorAll('#states path').length), 51, 'the map draws 50 states and DC');
  eq(await page.evaluate(() => [...document.querySelectorAll('#states path')].some(p => /Guam|PR/.test(p.dataset.id))), false, 'no territory drawn');
  eq(await page.evaluate(() => document.getElementById('mapLoading').hidden), true, 'the loading line is gone');
  eq(await nums(), [0, 0, 538], 'opens empty: 538 not given out');
  eq(await stored(), null, 'nothing is stored on open');
  ok(await page.evaluate(() => document.getElementById('map').getBoundingClientRect().width) > 1100, 'the map is projector-wide at 1920');

  /* ── Texas three times: A, B, clear ── */
  await clickState('TX');
  eq([await owner('TX'), await nums()], ['A', [40, 0, 498]], 'Texas once: Candidate A, 40');
  await clickState('TX');
  eq([await owner('TX'), await nums()], ['B', [0, 40, 498]], 'Texas twice: Candidate B');
  await clickState('TX');
  eq([await owner('TX'), await nums()], ['open', [0, 0, 538]], 'Texas three times: clear');
  await clickState('CA');
  eq((await stored()).assign, { CA: 'A' }, 'a click is stored');
  ok(/California, 54 votes: Candidate A/.test(await page.textContent('#announce')), 'the click is announced');

  /* ── the strip by keyboard ── */
  const stripIds = await page.evaluate(() => [...document.querySelectorAll('#strip .ecm-chip')].map(c => c.dataset.id + ':' + c.querySelector('.ev').textContent));
  eq(stripIds, ['DC:3', 'RI:4', 'DE:3', 'CT:7', 'NJ:14', 'MD:10', 'MA:11', 'VT:3', 'NH:4', 'ME:2', 'ME-1:1', 'ME-2:1', 'NE:2', 'NE-1:1', 'NE-2:1', 'NE-3:1'], 'the small-and-split strip, Maine and Nebraska 2 statewide plus 1 a district');
  await page.focus('#strip .ecm-chip[data-id="DC"]');
  await page.keyboard.press('Tab');
  eq(await page.evaluate(() => document.activeElement.dataset.id), 'RI', 'Tab moves along the strip');
  await page.keyboard.press('Enter');
  eq(await owner('RI'), 'A', 'Enter on Rhode Island (4): A');
  ok(/Rhode Island, 4 votes: Candidate A/.test(await page.getAttribute('#strip .ecm-chip[data-id="RI"]', 'aria-label')), 'the chip says who has it');
  await page.keyboard.press('Space');
  eq(await owner('RI'), 'B', 'Space: B');
  await page.keyboard.press('Enter');
  eq(await owner('RI'), 'open', 'Enter again: clear');
  await page.focus('#strip .ecm-chip[data-id="VT"]');
  await page.keyboard.press('Enter');
  eq(await owner('VT'), 'A', 'Vermont (3) by keyboard');
  await page.focus('#strip .ecm-chip[data-id="NE-2"]');
  await page.keyboard.press('Enter');
  await page.keyboard.press('Enter');
  eq(await nums(), [57, 1, 480], 'California 54 + Vermont 3 to A, Nebraska district 2 to B');
  eq(await page.textContent('#labels text[data-id="NE"] tspan.ev'), '5 split', 'Nebraska on the map says it is split');

  /* ── names ── */
  await page.fill('#nameA', 'Ada');
  eq(await page.textContent('#nameOutA'), 'Ada', 'a typed name reaches the tally');
  eq((await stored()).names.A, 'Ada', 'and is stored');

  /* ── past results ── */
  page.once('dialog', d => d.accept());
  await page.selectOption('#year', '2020');
  await page.click('#loadYear');
  eq(await nums(), [306, 232, 0], '2020: 306 to 232');
  eq([await page.textContent('#nameOutA'), await page.textContent('#nameOutB')], ['Joe Biden', 'Donald Trump'], '2020 names');
  eq(await page.inputValue('#census'), '2010', '2020 uses the 2010 census');
  ok(/270 or more wins/.test(await page.textContent('#verdict')), 'a win line');
  eq([await owner('NE'), await owner('ME')], ['B', 'A'], '2020: Nebraska statewide and Maine statewide');
  const want = { 2024: [312, 226], 2016: [306, 232], 2012: [332, 206] };
  for (const y of ['2024', '2016', '2012']) {
    await page.selectOption('#year', y);
    await page.click('#loadYear');
    eq(await nums(), [...want[y], 0], y + ' totals');
  }
  await page.selectOption('#year', '2016');
  await page.click('#loadYear');
  ok(/304 to 227/.test(await page.textContent('#yearNote')), '2016 carries the faithless-elector note');
  ok(/Candidate A every year/.test(await page.textContent('#yearNote')), 'the note says the winner is A');
  await clickState('TX');
  eq(await page.evaluate(() => document.getElementById('yearNote').hidden), true, 'a change after loading drops the year note');

  /* ── census switch ── */
  let asked = '';
  page.once('dialog', d => { asked = d.message(); d.accept(); });
  await page.click('#clearMap');
  eq(await nums(), [0, 0, 538], 'cleared');
  ok(/Clear every state/.test(asked), 'a hand-changed map asks before it is cleared');
  eq(await page.textContent('#strip .ecm-chip[data-id="NJ"] .ev'), '14', 'NJ 14 in both');
  await page.selectOption('#census', '2020');
  await clickState('TX');
  eq((await nums())[0], 40, 'Texas is 40 under the 2020 census');
  await page.selectOption('#census', '2010');
  eq((await nums())[0], 38, 'and 38 under the 2010 one');

  /* ── 269 to 269 ── */
  const tieA = ['CA', 'TX', 'FL', 'NY', 'PA', 'IL', 'OH', 'GA', 'NC', 'MI', 'NJ', 'ME-1'];   // 269 under the 2020 census
  await page.evaluate(ids => {
    const all = ['AL','AK','AZ','AR','CA','CO','CT','DE','DC','FL','GA','HI','ID','IL','IN','IA','KS','KY','LA','ME','ME-1','ME-2','MD','MA','MI','MN','MS','MO','MT','NE','NE-1','NE-2','NE-3','NV','NH','NJ','NM','NY','NC','ND','OH','OK','OR','PA','RI','SC','SD','TN','TX','UT','VT','VA','WA','WV','WI','WY'];
    const assign = {}; for (const id of all) assign[id] = ids.includes(id) ? 'A' : 'B';
    localStorage.setItem('ecm_state_v1', JSON.stringify({ v: 1, data: { apportionment: '2020', assign, names: {}, counts: {} } }));
  }, tieA);
  await page.reload();
  await page.waitForSelector('#states path');
  eq(await nums(), [269, 269, 0], 'a 269-269 map');
  ok(/269 to 269: a tie goes to the House of Representatives/.test(await page.textContent('#verdict')), 'the tie line');
  ok(await page.evaluate(() => document.getElementById('verdict').classList.contains('tie')), 'the tie line is marked');

  /* ── third candidate ── */
  page.once('dialog', d => d.accept());
  await page.click('#clearMap');
  await page.check('#third');
  eq(await page.evaluate(() => document.getElementById('candC').hidden), false, 'the third candidate appears');
  const cyc = [];
  for (let i = 0; i < 4; i++) { await clickState('OH'); cyc.push(await owner('OH')); }
  eq(cyc, ['A', 'B', 'C', 'open'], 'with three candidates Ohio cycles A, B, C, clear');
  await page.uncheck('#third');

  /* ── the mock election ── */
  const row = id => `#mockBody tr[data-id="${id}"]`;
  eq(await page.evaluate(() => document.querySelectorAll('#mockBody tr').length), 56, 'a row for each of the 56 units');
  await page.fill(row('TX') + ' input[data-side="A"]', '12');
  await page.fill(row('TX') + ' input[data-side="B"]', '9');
  await page.fill(row('CA') + ' input[data-side="A"]', '5');
  await page.fill(row('CA') + ' input[data-side="B"]', '5');
  await page.fill(row('NE-2') + ' input[data-side="B"]', '3');
  eq(await page.textContent(row('CA') + ' .res'), 'Tie: left unassigned', 'a tie is marked in its row');
  ok(await page.evaluate(r => document.querySelector(r).classList.contains('tie'), row('CA')), 'the tied row is shaded');
  await page.click('#applyMock');
  eq([await owner('TX'), await owner('CA')], ['A', 'open'], 'the class result: Texas to A, the tie left open');
  eq(await nums(), [40, 1, 497], 'the mock tally');
  ok(/Tied, left unassigned: California/.test(await page.textContent('#mockMsg')), 'the tie is named');
  const s = await stored();
  eq(s.counts, { TX: { A: 12, B: 9 }, CA: { A: 5, B: 5 }, 'NE-2': { B: 3 } }, 'counts are stored, nothing else about the class');
  eq(Object.keys(s).sort(), ['apportionment', 'assign', 'counts', 'names', 'third', 'view', 'year'], 'the stored record has only its seven fields (WH15 added view)');
  ok(await page.evaluate(() => Object.keys(localStorage).filter(k => k !== 'gvb-a11y-prefs')).then(k => k.join() === 'ecm_state_v1'), 'one key is stored');

  /* ── axe, both themes; nothing offsite ── */
  await page.evaluate(() => { document.querySelector('details.ecm-all').open = true; });
  const scanLight = await a11yScan(page);
  eq(scanLight.map(v => v.id + ': ' + v.nodes.join(', ')), [], 'axe is clean (light)');
  eq(page.__errs, [], 'no page or console errors');
  eq(page.__blocked, [], 'no offsite request');
  await page.evaluate(() => localStorage.setItem('gvb-a11y-prefs', JSON.stringify({ theme: 'dark' })));
  await page.reload();
  await page.waitForSelector('#states path');
  await settle(page, 200);
  eq(await page.evaluate(() => document.documentElement.getAttribute('data-theme')), 'dark', 'the page is in the dark theme');
  const scanDark = await a11yScan(page);
  eq(scanDark.map(v => v.id + ': ' + v.nodes.join(', ')), [], 'axe is clean (dark)');
  eq(page.__errs, [], 'no page or console errors in the dark theme');
  await page.close();

  /* ── AI-317: the strip and the class mock election sit in the right column, above the fold at 1920x1080 ── */
  for (const [w, h] of [[1920, 1080], [1280, 720], [1024, 768], [360, 740]]) {
    const pg = await prepPage(browser, BASE, { width: w, height: h });
    await pg.goto(URL_PAGE);
    await pg.waitForSelector('#states path');
    // a long name and a tie, so the Result column has its longest text
    await pg.fill('#nameA', 'A candidate with a very long name indeed');
    await pg.fill('#mockBody tr[data-id="TX"] input[data-side="A"]', '7');
    await pg.fill('#mockBody tr[data-id="TX"] input[data-side="B"]', '7');
    await pg.fill('#mockBody tr[data-id="OH"] input[data-side="A"]', '9');
    await settle(pg, 150);
    const L = await pg.evaluate(() => {
      const r = s => { const b = document.querySelector(s).getBoundingClientRect(); return { l: b.left, t: b.top, r: b.right, b: b.bottom }; };
      const wrap = document.querySelector('.ecm-mock-wrap');
      return { map: r('.ecm-mapbox'), strip: r('#strip'), mock: r('.ecm-mock'), apply: r('#applyMock'), cand: r('aside.ecm-panel'),
        wrapScroll: wrap.scrollWidth - wrap.clientWidth, doc: document.documentElement.scrollWidth - document.documentElement.clientWidth, ih: innerHeight };
    });
    const where = `${w}x${h}`;
    ok(L.doc <= 0, `${where}: the page does not scroll sideways (${L.doc}px)`);
    ok(L.wrapScroll <= 1, `${where}: the mock election table fits its panel, with a long name and a tie in the Result column (${L.wrapScroll}px over)`);
    if (w >= 900) {
      ok(L.strip.l >= L.map.r - 1 && L.mock.l >= L.map.r - 1 && L.cand.l >= L.map.r - 1, `${where}: the strip, the candidates and the mock election are in the column beside the map`);
      ok(L.strip.t < L.mock.t && L.cand.b <= L.strip.t + 1, `${where}: the right column reads candidates, strip, mock election`);
    } else {
      ok(L.strip.t >= L.map.b - 1 && L.mock.t >= L.strip.b - 1, `${where}: stacked below the map: the strip, then the mock election`);
    }
    if (w === 1920) {
      ok(L.strip.b <= L.ih, `${where}: the whole strip is above the fold (bottom ${Math.round(L.strip.b)} of ${L.ih})`);
      ok(L.apply.b <= L.ih && L.apply.t >= 0, `${where}: Put the class result on the map is above the fold (${Math.round(L.apply.b)} of ${L.ih})`);
      ok(L.map.r - L.map.l > 1100, `${where}: the map stays projector-wide (${Math.round(L.map.r - L.map.l)}px)`);
    }
    if (w === 1280 || w === 1024) ok(L.strip.t < L.ih, `${where}: the strip starts on the first screen (${Math.round(L.strip.t)} of ${L.ih})`);
    eq(pg.__errs, [], `${where}: no errors`);
    await pg.close();
  }

  /* ── WH13, AI-425: Paths to 270 ── */
  const seedPaths = async (pg, openIds, extra) => {
    await pg.evaluate(async ([ids, ex]) => {
      const L = await import('./electoral-college-map/ecm-logic.js');
      const base = L.resultAssignment(L.findResult(2024));
      const assign = {};
      for (const id of Object.keys(base)) if (!ids.includes(id)) assign[id] = base[id];
      localStorage.setItem('ecm_state_v1', JSON.stringify({ v: 1, data: Object.assign({ apportionment: '2020', assign, names: {}, counts: {} }, ex) }));
    }, [openIds, extra || {}]);
    await pg.reload();
    await pg.waitForSelector('#states path');
    await settle(pg, 150);
  };
  const paths = pg => pg.evaluate(() => ({
    hidden: document.getElementById('paths').hidden,
    hint: !document.getElementById('pathsHint').hidden,
    body: !document.getElementById('pathsBody').hidden,
    rows: [...document.querySelectorAll('#pathsRows .ecm-paths-row')].map(r => [r.querySelector('.who').textContent, r.querySelector('.cnt').textContent, (r.querySelector('.pct') || {}).textContent || '']),
    lists: [...document.querySelectorAll('#pathsLists .ecm-paths-list')].map(l => l.textContent),
    intro: document.getElementById('pathsIntro').textContent,
  }));
  {
    const pg = await prepPage(browser, BASE, { width: 1920, height: 1080 });
    await pg.goto(URL_PAGE);
    await pg.waitForSelector('#states path');
    let d = await paths(pg);
    eq([d.hidden, d.hint, d.body], [false, true, false], 'Paths: with all 56 places open the panel only says to lock some states first');
    ok(/Lock some states first/.test(await pg.textContent('#pathsHint')), 'Paths: the hint says what to do');
    // reopen Pennsylvania, Michigan and Wisconsin on the 2024 map: Candidate A holds 268, B 226, 44 open
    await seedPaths(pg, ['PA', 'MI', 'WI']);
    d = await paths(pg);
    eq(d.rows, [['Candidate A wins', '7', '87.5% of the ways'], ['Candidate B wins', '1', '12.5% of the ways']], 'Paths: 268 to 226 with PA, MI, WI open: A wins 7 of 8 ways, B wins 1');
    ok(/3 places are open \(44 votes\): 8 ways/.test(d.intro), 'Paths: the intro counts the open places and the ways: ' + d.intro);
    ok(/Candidate A must win/.test(d.lists[0]) && /No single open place is a must-win/.test(d.lists[0]), 'Paths: A has no must-win place');
    ok(/Fewest open places that give Candidate A 270 \(1\)/.test(d.lists[1]) && /WI 10/.test(d.lists[1]), 'Paths: A needs one place, Wisconsin (10), the smallest that is enough');
    ok(/Candidate B must win/.test(d.lists[2]) && /MI 15/.test(d.lists[2]) && /PA 19/.test(d.lists[2]) && /WI 10/.test(d.lists[2]), 'Paths: B must win all three');
    ok(/Fewest open places that give Candidate B 270 \(3\)/.test(d.lists[3]), 'Paths: B needs all three');
    // a click on the map updates the panel at once: Pennsylvania to A puts A over 270
    const pt = await pg.evaluate(() => {
      const svg = document.getElementById('map'); const t = document.querySelector('#labels text[data-id="PA"]');
      const p = svg.createSVGPoint(); p.x = +t.getAttribute('x'); p.y = +t.getAttribute('y') - 6;
      const s = p.matrixTransform(svg.getScreenCTM()); return { x: s.x, y: s.y };
    });
    await pg.mouse.click(pt.x, pt.y);
    d = await paths(pg);
    ok(/Candidate A already has 270 or more/.test(d.lists[0]), 'Paths: a click on Pennsylvania updates the panel (A already has 270): ' + d.lists.join(' | '));
    eq(d.rows[0], ['Candidate A wins', '4', '100.0% of the ways'], 'Paths: two places left open, all four ways win for A');
    // typed names reach the panel; the third candidate holding votes removes the tie row, and a tie row shows when 269-269 is possible
    await pg.fill('#nameA', 'Ada');
    ok((await paths(pg)).rows[0][0] === 'Ada wins', 'Paths: a typed name reaches the panel');
    // 269-269 reachable: NM (5) and HI (4) open, A at 260 and B at 269 less the open votes: some way ends 269-269
    await pg.evaluate(async () => {
      const L = await import('./electoral-college-map/ecm-logic.js');
      const us = L.units('2020'); const openIds = ['NM', 'HI'];     // 5 and 4
      const assign = {}; let a = 0;
      for (const u of us) { if (openIds.includes(u.id)) continue; if (a + u.votes <= 260) { assign[u.id] = 'A'; a += u.votes; } else assign[u.id] = 'B'; }
      localStorage.setItem('ecm_state_v1', JSON.stringify({ v: 1, data: { apportionment: '2020', assign, names: {}, counts: {} } }));
    });
    await pg.reload();
    await pg.waitForSelector('#states path');
    d = await paths(pg);
    const tieRow = d.rows.find(r => /269 to 269/.test(r[0]));
    ok(!!tieRow, 'Paths: a 269-269 way shows its own row: ' + JSON.stringify(d.rows));
    // every place given out: the panel goes away
    await pg.evaluate(async () => {
      const L = await import('./electoral-college-map/ecm-logic.js');
      localStorage.setItem('ecm_state_v1', JSON.stringify({ v: 1, data: { apportionment: '2020', assign: L.resultAssignment(L.findResult(2024)), names: {}, counts: {} } }));
    });
    await pg.reload();
    await pg.waitForSelector('#states path');
    eq((await paths(pg)).hidden, true, 'Paths: nothing open, no panel');
    eq(pg.__errs, [], 'Paths: no errors');
    await pg.close();
  }
  // text stays inside the panel at every size: 40 open places (the biggest numbers) with a long name, and 3 open places
  for (const [w, h] of [[1920, 1080], [1280, 720], [1024, 768], [360, 740]]) {
    for (const [label, openIds, ex] of [
      ['40 open', null, { names: { A: 'A candidate with a very long name indeed', B: 'Another extremely long candidate name here' }, third: true }],
      ['3 open', ['PA', 'MI', 'WI'], {}],
    ]) {
      const pg = await prepPage(browser, BASE, { width: w, height: h });
      await pg.goto(URL_PAGE);
      await pg.waitForSelector('#states path');
      const ids = openIds || (await pg.evaluate(async () => {
        const L = await import('./electoral-college-map/ecm-logic.js');
        return L.units('2020').map(u => u.id).filter((id, i) => i < 40);
      }));
      await seedPaths(pg, ids, ex);
      const m = await pg.evaluate(() => {
        const panel = document.getElementById('paths'); const pr = panel.getBoundingClientRect();
        const bad = [];
        for (const el of panel.querySelectorAll('*')) {
          if (!el.getClientRects().length) continue;
          const r = el.getBoundingClientRect();
          if (r.right > pr.right + 0.5 || r.left < pr.left - 0.5) bad.push(el.className + ' ' + Math.round(r.left) + '-' + Math.round(r.right) + ' in ' + Math.round(pr.left) + '-' + Math.round(pr.right));
          if (el.scrollWidth > el.clientWidth + 1 && getComputedStyle(el).display !== 'inline') bad.push('scrolls: ' + el.className);
        }
        // siblings in the count rows must not overlap
        for (const r of panel.querySelectorAll('.ecm-paths-row')) {
          const w = r.querySelector('.who').getBoundingClientRect(), c = r.querySelector('.cnt').getBoundingClientRect();
          if (w.right > c.left + 0.5 && w.bottom > c.top + 1 && w.top < c.bottom - 1) bad.push('row overlap ' + r.textContent);
        }
        const cnt = document.querySelector('#pathsRows .cnt');
        return { bad, shown: !panel.hidden && !document.getElementById('pathsBody').hidden, fs: cnt ? parseFloat(getComputedStyle(cnt).fontSize) : 0,
          doc: document.documentElement.scrollWidth - document.documentElement.clientWidth, biggest: cnt ? cnt.textContent : '' };
      });
      const tag = `Paths ${label} at ${w}x${h}`;
      ok(m.shown, tag + ': the panel is showing');
      eq(m.bad, [], tag + ': every text element stays inside the panel');
      ok(m.doc <= 0, tag + ': the page does not scroll sideways (' + m.doc + 'px)');
      ok(m.fs >= 24, tag + ': counts are at least 24 px (' + m.fs + ')');
      if (label === '40 open') ok(/^[\d,]+$/.test(m.biggest) && m.biggest.length > 6, tag + ': a big count is formatted with commas (' + m.biggest + ')');
      eq(pg.__errs, [], tag + ': no errors');
      await pg.close();
    }
  }

  /* ── a phone: the strip chips are finger-sized ── */
  const ph = await prepPage(browser, BASE, { width: 390, height: 844, mobile: true });
  await ph.goto(URL_PAGE);
  await ph.waitForSelector('#states path');
  const sizes = await ph.evaluate(() => [...document.querySelectorAll('#strip .ecm-chip')].map(c => { const r = c.getBoundingClientRect(); return Math.min(r.width, r.height); }));
  ok(sizes.every(v => v >= 44), 'every strip chip is at least 44 px on a phone: ' + Math.min(...sizes));
  eq(ph.__errs, [], 'no errors on a phone');
  await ph.close();
} finally {
  await browser.close();
  server.close();
}

console.log(failed ? `smoke-electoral-map: ${passed} passed, ${failed} FAILED` : `smoke-electoral-map: ${passed} passed`);
process.exit(failed ? 1 : 0);
