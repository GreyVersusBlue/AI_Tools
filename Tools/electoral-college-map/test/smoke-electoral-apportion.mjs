// smoke-electoral-apportion.mjs — 115 Electoral College Map's House apportionment lab in a real browser (WH14, AI-487).
//
//   node Tools/electoral-college-map/test/smoke-electoral-apportion.mjs   (npm run test:electoral-apportion)
//
// Holds: with the lab unopened the page is the page it was (map shown, no `lab` field stored, the lab hidden); the
// Apportionment button swaps the map for the lab and hides the map-only toolbar controls; at 435 the totals read 538 and
// 270 and no state is shaded; 385, 535, 573 and 700 give 488/245, 638/320, 676/339 and 803/402 and the line never says 270
// at another size; the table has 50 states and the District, sorts by every column (aria-sort), and its seats add to the
// size; the map shades gain with lines and loss with dots (and changes with the size and the census); a state picked by
// name, in the table or on the map is marked in all three; the step-through hands out seats 431 to 440 one at a time, names
// the state and its priority value, and says New York missed seat 435 by 89 people; the choices are stored in
// `ecm_state_v1` as the optional `lab` field and survive a reload; an old record without it opens the map; Map and Tiles
// close the lab. Fullscreen (Stage): at 1280x720 and 1024x768, both censuses, sizes 385, 435, 535, 573 and 700, the table
// (every page) and the map keep everything inside the window, every text at least 24 px. Nothing in the lab's text
// overflows its box at 1920x1080, 1280x720 and 1024x768; nothing scrolls sideways at 360; axe is clean in both themes.
// Run it also with FONTCONFIG_FILE=~/.cache/selector-scratch/op/dejavu-fonts.conf (GitHub CI renders with DejaVu only).
import { serve, launch, prepPage, settle, a11yScan } from '../../board-check/harness.mjs';

const PORT = 11397;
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
  const text = sel => page.evaluate(s => document.querySelector(s).textContent, sel);
  const setSize = async n => { await page.fill('#labSize', String(n)); await page.press('#labSize', 'Tab'); await settle(page, 80); };
  const totals = () => page.evaluate(() => { const b = [...document.querySelectorAll('#labTotals b')].map(x => x.textContent); return b; });

  /* ── unopened: the page it was ── */
  eq(await page.evaluate(() => [document.getElementById('lab').hidden, document.getElementById('layout').hidden, document.getElementById('viewMap').getAttribute('aria-pressed'), document.getElementById('census').hidden]), [true, false, 'true', false], 'the lab is closed and the map shows');
  eq(await page.evaluate(() => 'lab' in (JSON.parse(localStorage.getItem('ecm_state_v1') || '{"data":{}}').data || {})), false, 'nothing about the lab is stored before it is opened');
  eq(await page.evaluate(() => document.getElementById('numOpen').textContent), '538', 'the map still has 538 votes');
  eq(await page.evaluate(() => document.querySelectorAll('#states .st').length), 51, 'the map still draws 51 places');

  /* ── open it: 435 ── */
  await page.click('#viewLab'); await settle(page, 150);
  eq(await page.evaluate(() => [document.getElementById('lab').hidden, document.getElementById('layout').hidden, document.getElementById('viewLab').getAttribute('aria-pressed'), document.getElementById('viewMap').getAttribute('aria-pressed'), document.getElementById('census').hidden, document.getElementById('clearMap').hidden]), [false, true, 'true', 'false', true, true], 'the lab replaces the map and the map-only controls hide');
  eq(await totals(), ['538', '270'], '435: 538 votes, 270 to win');
  eq(await page.evaluate(() => document.querySelectorAll('#labBody tr').length), 51, 'the table has 50 states and the District');
  eq(await page.evaluate(() => document.querySelectorAll('#labMap .st.gain, #labMap .st.loss').length), 0, '435: no state is shaded as a gain or a loss');
  eq(await page.evaluate(() => document.querySelectorAll('#labMap .st').length), 51, 'the lab map has 51 places');
  eq(await text('#labMost'), 'Delaware: 990,837', '2020 at 435: most people for each seat');
  eq(await text('#labFewest'), 'Montana: 542,704', '2020 at 435: fewest');
  eq((await stored()).lab, { open: true, census: '2020', size: 435, sort: 'name', desc: false }, 'the lab choices are stored');
  const stateRows = () => page.evaluate(() => [...document.querySelectorAll('#labBody tr:not(.dcrow)')].map(tr => tr.dataset.abbr));
  eq((await stateRows())[0], 'AL', 'sorted by name: Alabama first');
  eq(await page.evaluate(() => document.querySelector('#labBody tr.dcrow td:nth-of-type(2)').textContent), '3', 'the District has 3 electoral votes');
  ok(/That is the House today/.test(await text('#labTotals')), '435 says it is the House today');

  /* ── sizes ── */
  const want = { 385: ['488', '245'], 535: ['638', '320'], 573: ['676', '339'], 700: ['803', '402'], 435: ['538', '270'] };
  for (const [size, tot] of Object.entries(want)) {
    await setSize(size);
    eq(await totals(), tot, size + ': totals and majority');
    if (size !== '435') ok(!/\b270\b/.test(await text('#labTotals')), size + ': the line never says 270');
    eq(await page.evaluate(() => [...document.querySelectorAll('#labBody tr:not(.dcrow) td:nth-of-type(2)')].reduce((s, td) => s + Number(td.textContent), 0)), Number(size), size + ': the seats in the table add to the size');
    eq(await page.evaluate(() => document.getElementById('labSize').value), size, size + ': the box shows it');
  }
  await setSize(385);
  ok(await page.evaluate(() => document.querySelectorAll('#labMap .st.loss').length) > 10, '385: many states lose seats (dots)');
  eq(await page.evaluate(() => document.querySelectorAll('#labMap .st.gain').length), 0, '385: none gains');
  await setSize(535);
  ok(await page.evaluate(() => document.querySelectorAll('#labMap .st.gain').length) > 10, '535: many states gain seats (lines)');
  eq(await page.evaluate(() => document.querySelectorAll('#labMap .st.loss').length), 0, '535: none loses');
  await page.click('#labWy'); await settle(page, 80);
  eq(await page.evaluate(() => document.getElementById('labSize').value), '573', 'the Wyoming rule button sets 573 for the 2020 census');
  await page.selectOption('#labCensus', '2010'); await settle(page, 80);
  eq(await page.evaluate(() => document.getElementById('labWy').textContent), 'Wyoming rule: 544', 'for 2010 the Wyoming rule is 544');
  await page.click('#labWy'); await settle(page, 80);
  eq(await totals(), ['647', '324'], '2010 at 544: 647 votes, 324 to win');
  await page.selectOption('#labCensus', '2020');
  await setSize(100); eq(await page.evaluate(() => document.getElementById('labSize').value), '385', 'a size under 385 becomes 385');
  await setSize(9999); eq(await page.evaluate(() => document.getElementById('labSize').value), '700', 'a size over 700 becomes 700');
  await page.fill('#labSize', '500'); await settle(page, 80);
  eq((await stored()).lab.size, 500, 'three typed digits apply at once and are stored');
  await page.click('#labUp'); eq(await page.evaluate(() => document.getElementById('labSize').value), '501', 'plus adds a seat');
  await page.click('#labDown'); await page.click('#labDown'); eq(await page.evaluate(() => document.getElementById('labSize').value), '499', 'minus takes one away');

  /* ── sorting ── */
  await setSize(435);
  await page.selectOption('#labCensus', '2010'); await settle(page, 80);
  eq(await page.evaluate(() => [...document.querySelectorAll('#labBody tr')].find(tr => tr.dataset.abbr === 'TX').children[2].textContent), '36', '2010: Texas has 36 seats');
  await page.selectOption('#labCensus', '2020'); await settle(page, 80);
  const sortBy = async col => { await page.click(`#labTable thead button[data-sort="${col}"]`); await settle(page, 60); };
  const sortState = () => page.evaluate(() => [...document.querySelectorAll('#labTable thead th[aria-sort]')].map(th => th.getAttribute('aria-sort')));
  await sortBy('pop'); eq((await stateRows())[0], 'CA', 'by population: California first');
  eq(await sortState(), ['none', 'descending', 'none', 'none', 'none'], 'aria-sort says population, descending');
  await sortBy('pop'); eq((await stateRows())[0], 'WY', 'again: Wyoming first (ascending)');
  await sortBy('per'); eq((await stateRows())[0], 'DE', 'by people for each seat: Delaware first (largest)');
  await sortBy('per'); eq((await stateRows())[0], 'MT', 'again: Montana first (fewest)');
  await sortBy('seats'); eq((await stateRows())[0], 'CA', 'by seats: California first');
  await sortBy('name'); eq((await stateRows())[0], 'AL', 'by state: Alabama first');
  await setSize(535); await sortBy('change');
  eq((await stateRows()).slice(0, 2), ['CA', 'TX'], '535 by change: California, Texas');
  eq((await stored()).lab.sort, 'change', 'the sort is stored');
  eq(await page.evaluate(() => document.activeElement.dataset.sort), 'change', 'focus stays on the heading');
  ok(await page.evaluate(() => document.querySelector('#labBody tr td.chg.gain') !== null), 'a gain is marked with a triangle class as well as colour');


  /* ── the size box says what is used (Enter with the focus in the box) ── */
  await setSize(435);
  for (const [typed, want, word] of [['384', '385', true], ['701', '700', true], ['500.7', '500', false], ['1e3', '700', true], ['', '700', true]]) {
    await page.fill('#labSize', typed);
    await page.press('#labSize', 'Enter'); await settle(page, 80);
    eq(await page.evaluate(() => [document.getElementById('labSize').value, document.activeElement.id]), [want, 'labSize'], `typed "${typed}" then Enter: the box shows ${want} and keeps the focus`);
    eq((await stored()).lab.size, Number(want), `typed "${typed}": the page uses ${want}`);
    eq(/Sizes run from 385 to 700/.test(await text('#labSizeMsg')), word, `typed "${typed}": the range is said ${word ? 'in a short word' : 'not at all'}`);
  }
  await page.fill('#labSize', '535'); await page.press('#labSize', 'Enter'); await settle(page, 60);
  eq(await text('#labSizeMsg'), '', 'a good size clears the word');
  await page.fill('#labSize', ''); await page.press('#labSize', 'Enter'); await settle(page, 60);
  eq(await page.evaluate(() => document.getElementById('labSize').value), '535', 'empty keeps the size in use (535), not 385');
  await setSize(435);
  eq(await page.evaluate(() => { const r = JSON.parse(localStorage.getItem('ecm_state_v1')); r.data.lab.size = null; localStorage.setItem('ecm_state_v1', JSON.stringify(r)); return true; }), true, 'a saved null size');
  await page.reload(); await page.waitForSelector('#labBody tr'); await settle(page, 150);
  eq(await page.evaluate(() => document.getElementById('labSize').value), '435', 'a saved null size opens at 435, not 385');

  /* ── leaving the box with a real click: the click lands, one announcement, the word of the range stays until another size ── */
  const slowClick = async sel => {
    await page.locator(sel).first().scrollIntoViewIfNeeded();
    const b = await page.locator(sel).first().boundingBox();
    await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2); await page.mouse.down(); await page.waitForTimeout(60); await page.mouse.up(); await settle(page, 80);
  };
  const typeSize = async (v, enter) => { await page.click('#labSize'); await page.keyboard.press('Control+A'); await page.keyboard.type(v); if (enter) await page.keyboard.press('Enter'); };
  for (const width of [1920, 1280, 1024]) {
    await page.setViewportSize({ width, height: 1080 });
    for (const enter of [false, true]) for (const typed of ['384', '701', '500']) {
      const tag = `${width} px, typed ${typed}${enter ? ' and Enter' : ''}`;
      await setSize(573); await typeSize(typed, enter); await slowClick('[data-size="435"]');
      eq((await stored()).lab.size, 435, tag + ': a click on 435 lands');
      await setSize(573); await page.selectOption('#labPickSel', ''); await typeSize(typed, enter); await slowClick('#labBody tr[data-abbr="AR"] th');
      eq(await page.evaluate(() => document.getElementById('labPickSel').value), 'AR', tag + ': a click on Arkansas picks it');
      eq((await stored()).lab.size, { 384: 385, 701: 700, 500: 500 }[typed], tag + ': and the size typed is used');
    }
    await setSize(573); await typeSize('384', false); await slowClick('#labUp');
    eq((await stored()).lab.size, 386, width + ' px: 384 then + is 386');
    await setSize(573); await typeSize('701', false); await slowClick('#labHead');
    eq([(await stored()).lab.size, await page.evaluate(() => document.getElementById('labSize').value)], [700, '700'], width + ' px: a click on nothing settles the box');
  }
  await page.setViewportSize({ width: 1920, height: 1080 });
  await setSize(573);
  await page.evaluate(() => { window.__said = 0; new MutationObserver(() => window.__said++).observe(document.getElementById('announce'), { childList: true, characterData: true, subtree: true }); });
  await typeSize('384', true); await page.keyboard.press('Tab'); await settle(page, 60);
  eq([await page.evaluate(() => window.__said), /Sizes run from 385 to 700/.test(await text('#labSizeMsg'))], [1, true], '384, Enter, Tab: said once, and the range is still there to read');
  await setSize(573); await typeSize('701', false); await page.keyboard.press('Tab'); await settle(page, 60);
  eq(await page.evaluate(() => document.activeElement.dataset.size), '385', '701 and Tab: the focus passes the greyed + and reaches 385');
  await setSize(435);

  /* ── 2010 at 435 is not 'the House today' ── */
  eq(/House today/.test(await text('#labTotals')), true, '2020 at 435 is the House today');
  await page.selectOption('#labCensus', '2010'); await settle(page, 60);
  ok(!/House today/.test(await text('#labTotals')) && /House chosen in the 2012 to 2020 elections/.test(await text('#labTotals')), '2010 at 435: ' + await text('#labTotals'));
  eq(await text('#labPresets button[data-size="435"]'), '435', '2010: the 435 button does not say (now)');
  await page.selectOption('#labCensus', '2020'); await settle(page, 60);
  eq(await text('#labPresets button[data-size="435"]'), '435 (now)', '2020: the 435 button says (now)');

  /* ── the lab says the Map and Tiles keep the real House ── */
  eq(await text('#labNote'), 'The Map and Tiles always use the real House of 435. Past results there do not change with the size you try here.', 'the note on the lab');
  await setSize(535);
  await page.click('#viewMap'); await settle(page, 80);
  eq(await page.evaluate(() => [document.getElementById('sizeNote').hidden, document.getElementById('sizeNote').textContent.startsWith('The Map and Tiles always use the real House of 435. Past results there do not change')]), [false, true], 'beside Map and Tiles after a size was tried');
  eq(await page.evaluate(() => document.getElementById('numOpen').textContent), '538', 'the map still has 538 at a tried size of 535');
  await page.click('#viewLab'); await setSize(435); await page.click('#viewMap'); await settle(page, 60);
  eq(await page.evaluate(() => document.getElementById('sizeNote').hidden), true, 'at 435 the note beside Map and Tiles is gone');
  await page.click('#viewLab'); await settle(page, 60);

  /* ── one announcement per action; a live region is written only when its text changes ── */
  await page.evaluate(() => {
    window.__live = [];
    const regions = [...document.querySelectorAll('[aria-live], [role="status"], [role="alert"]')];
    window.__liveRegions = regions.map(r => r.id);
    const mo = new MutationObserver(recs => { for (const r of recs) { const el = r.target.nodeType === 1 ? r.target : r.target.parentElement; const reg = el.closest('[aria-live], [role="status"], [role="alert"]'); if (reg) window.__live.push(reg.id + ':' + reg.textContent.slice(0, 40)); } });
    for (const r of regions) mo.observe(r, { childList: true, characterData: true, subtree: true });
  });
  const spoken = async (label, act) => {
    await page.evaluate(() => { window.__live = []; });
    await act(); await settle(page, 120);
    const l = await page.evaluate(() => window.__live);
    const ids = [...new Set(l.map(x => x.split(':')[0]))];
    eq(ids.length <= 1 && l.length <= 2, true, label + ': one region speaks, once (' + JSON.stringify(l) + ')');
    ok(l.length >= 1, label + ': it does speak');
  };
  await spoken('plus', () => page.click('#labUp'));
  await spoken('sorting', () => page.click('#labTable thead button[data-sort="pop"]'));
  await spoken('picking a state', () => page.selectOption('#labPickSel', 'OH'));
  await spoken('hand out the next seat', () => page.click('#labStepNext'));
  await spoken('show all ten', () => page.click('#labStepAll'));
  await spoken('a preset', () => page.click('#labPresets button[data-size="535"]'));
  await page.evaluate(() => { window.__live = []; });
  await page.click('#labPresets button[data-size="535"]'); await settle(page, 100);
  eq(await page.evaluate(() => window.__live.length), 0, 'the same size again writes no live region');
  await setSize(435);

  /* ── focus stays somewhere sensible when a button disables itself ── */
  await setSize(699);
  await page.click('#labUp'); await settle(page, 60);
  eq(await page.evaluate(() => [document.getElementById('labUp').disabled, document.activeElement.id]), [true, 'labDown'], "'+' at 700 hands the focus to '-'");
  await setSize(386);
  await page.click('#labDown'); await settle(page, 60);
  eq(await page.evaluate(() => [document.getElementById('labDown').disabled, document.activeElement.id]), [true, 'labUp'], "'-' at 385 hands the focus to '+'");
  await setSize(435);
  await page.click('#labStepAll'); await settle(page, 60);
  eq(await page.evaluate(() => [document.getElementById('labStepAll').disabled, document.activeElement.id]), [true, 'labStepBack'], "'Show all ten' hands the focus to 'Back one seat'");
  await page.click('#labStepBack');
  for (let i = 0; i < 9; i++) await page.click('#labStepBack');
  eq(await page.evaluate(() => [document.getElementById('labStepBack').disabled, document.activeElement.id]), [true, 'labStepNext'], "'Back one seat' at the start hands the focus to 'Hand out the next seat'");
  for (let i = 0; i < 10; i++) await page.click('#labStepNext');
  eq(await page.evaluate(() => [document.getElementById('labStepNext').disabled, document.activeElement.id]), [true, 'labStepBack'], "the last 'Hand out the next seat' hands the focus on");

  /* ── a loss is painted with the loss pattern, a gain with the gain pattern ── */
  await setSize(385); await page.waitForSelector('#labMap .st.loss');
  const paint = await page.evaluate(() => {
    const f = sel => { const p = document.querySelector(sel); return p ? getComputedStyle(p).fill : ''; };
    const pat = id => { const e = document.getElementById(id); return e ? [e.localName, e.querySelectorAll('circle').length, e.querySelectorAll('path').length] : null; };
    return { loss: f('#labMap .st.loss'), same: f('#labMap .st.same'), loss1: pat('labLoss'), gain1: pat('labGain') };
  });
  ok(/#labLoss/.test(paint.loss), 'a loss is filled with the loss pattern: ' + paint.loss);
  ok(!/#lab(Loss|Gain)/.test(paint.same), 'a state with no change is not patterned: ' + paint.same);
  eq(paint.loss1, ['pattern', 1, 0], 'the loss pattern is dots');
  eq(paint.gain1, ['pattern', 0, 1], 'the gain pattern is lines');
  await setSize(535); await page.waitForSelector('#labMap .st.gain');
  ok(/#labGain/.test(await page.evaluate(() => getComputedStyle(document.querySelector('#labMap .st.gain')).fill)), 'a gain is filled with the gain pattern');
  await setSize(435);

  /* ── the tie sentence ── */
  ok(/538 is an even number, so each side could get 269 and tie\. Then the House of Representatives chooses, with one vote for each state\S+ delegation/.test(await text('#labWords')), 'the plain words say 269 to 269 is possible and what then');
  await setSize(436);
  ok(!/is an even number/.test(await text('#labWords')), 'at an odd total (539) there is no tie sentence');
  await setSize(435);

  /* ── a state by name ── */
  await page.selectOption('#labPickSel', 'MT'); await settle(page, 60);
  ok(/Montana: 1,085,407 people counted, 2 seats/.test(await text('#labPicked')), 'Montana by name: ' + await text('#labPicked'));
  eq(await page.evaluate(() => [document.querySelector('#labBody tr.pick').dataset.abbr, document.querySelector('#labMap .st.pick').dataset.id]), ['MT', 'MT'], 'the table row and the map shape are marked');
  await page.click('#labBody tr[data-abbr="RI"]'); await settle(page, 60);
  eq(await page.evaluate(() => document.getElementById('labPickSel').value), 'RI', 'a small state picked in the table (Rhode Island)');
  const pt = await page.evaluate(() => { const t = document.querySelector('#labLabels text[data-id="TX"]'); const svg = document.getElementById('labMap'); const p = svg.createSVGPoint(); p.x = +t.getAttribute('x'); p.y = +t.getAttribute('y') - 6; const s = p.matrixTransform(svg.getScreenCTM()); return { x: s.x, y: s.y }; });
  await page.mouse.click(pt.x, pt.y); await settle(page, 60);
  eq(await page.evaluate(() => document.getElementById('labPickSel').value), 'TX', 'a click on the map picks Texas');

  /* ── the step-through ── */
  await setSize(435);
  eq(await page.evaluate(() => [document.querySelectorAll('#labSeats li').length, document.querySelectorAll('#labSeats li.todo').length, document.getElementById('labStepBack').disabled]), [10, 10, true], 'ten seats, none handed out yet');
  eq(await page.evaluate(() => [...document.querySelectorAll('#labSeats .no')].map(x => x.textContent.replace(/\s*\(out\)/, ''))), Array.from({ length: 10 }, (_, i) => 'Seat ' + (431 + i)), 'seats 431 to 440');
  await page.click('#labStepNext'); await settle(page, 50);
  eq(await page.evaluate(() => [...document.querySelector('#labSeats li').children].map(x => x.textContent)), ['Seat 431', 'Oregon', 'its 6th seat', 'priority 774,388.4'], 'the first seat: Oregon, its 6th, 774,388.4');
  ok(/Seat 431 goes to Oregon/.test(await text('#labStepMsg')), 'the step is announced');
  for (let i = 0; i < 4; i++) await page.click('#labStepNext');
  eq(await page.evaluate(() => [...document.querySelectorAll('#labSeats li')[4].children].map(x => x.textContent.replace(/\s*\(out\)/, ''))), ['Seat 435', 'Minnesota', 'its 8th seat', 'priority 762,997.7'], 'seat 435: Minnesota, its 8th');
  eq(await text('#labMiss'), '', 'nothing about the miss before seat 436');
  await page.click('#labStepNext'); await settle(page, 50);
  ok(/Seat 436 would have gone to New York/.test(await text('#labMiss')) && /needed 89 more people/.test(await text('#labMiss')), 'seat 436: New York would have needed 89 more people: ' + await text('#labMiss'));
  await page.click('#labStepBack'); await settle(page, 50);
  eq(await text('#labMiss'), '', 'one step back hides it');
  await page.click('#labStepAll'); await settle(page, 50);
  eq(await page.evaluate(() => document.querySelectorAll('#labSeats li.todo').length), 0, 'Show all ten shows all');
  eq(await page.evaluate(() => document.querySelector('#labSeats li.cut .no').textContent), 'Seat 435', 'the line is under seat 435');
  await page.selectOption('#labCensus', '2010'); await page.click('#labStepAll'); await settle(page, 50);
  ok(/Seat 436 would have gone to North Carolina/.test(await text('#labMiss')), '2010: seat 436 would have gone to North Carolina');
  await page.selectOption('#labCensus', '2020');

  /* ── stored, reload, old record, the other views ── */
  await page.reload(); await page.waitForSelector('#labBody tr'); await settle(page, 200);
  eq(await page.evaluate(() => [document.getElementById('lab').hidden, document.getElementById('labSize').value, document.getElementById('labCensus').value]), [false, '435', '2020'], 'the lab survives a reload');
  await page.click('#viewTiles'); await settle(page, 100);
  eq(await page.evaluate(() => [document.getElementById('lab').hidden, document.getElementById('layout').hidden, document.getElementById('tiles').hasAttribute('hidden'), document.getElementById('census').hidden]), [true, false, false, false], 'Tiles closes the lab and shows the tiles');
  await page.click('#viewMap'); await settle(page, 100);
  eq((await stored()).lab.open, false, 'closing is stored');
  await page.evaluate(() => { const r = JSON.parse(localStorage.getItem('ecm_state_v1')); delete r.data.lab; r.data.assign = { CA: 'A', TX: 'B' }; r.data.apportionment = '2010'; localStorage.setItem('ecm_state_v1', JSON.stringify(r)); });
  await page.reload(); await page.waitForSelector('#states path'); await settle(page, 150);
  eq(await page.evaluate(() => [document.getElementById('lab').hidden, document.getElementById('numA').textContent, document.getElementById('numB').textContent, document.getElementById('census').value]), [true, '55', '38', '2010'], 'an old record opens the same map (2010: California 55, Texas 38)');
  await page.click('#viewLab'); await settle(page, 100);
  eq((await stored()).lab.census, '2010', 'the lab first opens on the map’s census');
  eq(await page.evaluate(() => document.querySelector('#labBody tr[data-abbr="TX"]').children[2].textContent), '36', '2010 table: Texas 36');
  await page.click('#viewMap');
  eq(await page.evaluate(() => [document.getElementById('numA').textContent, document.getElementById('numB').textContent]), ['55', '38'], 'the map is as it was after the lab');

  /* ── axe, both themes, in the lab ── */
  await page.click('#viewLab'); await page.click('#labStepAll'); await settle(page, 100);
  eq((await a11yScan(page)).map(v => v.id + ': ' + v.nodes.join(', ')), [], 'axe is clean in the lab (light)');
  await page.evaluate(() => localStorage.setItem('gvb-a11y-prefs', JSON.stringify({ theme: 'dark' })));
  await page.reload(); await page.waitForSelector('#labBody tr'); await settle(page, 250);
  eq((await a11yScan(page)).map(v => v.id + ': ' + v.nodes.join(', ')), [], 'axe is clean in the lab (dark)');
  eq(page.__errs, [], 'no page or console errors');
  eq(page.__blocked, [], 'no offsite request');
  await page.close();

  /* ── text inside its box, no sideways scroll ── */
  for (const [w, h] of [[1920, 1080], [1280, 720], [1024, 768], [360, 740]]) {
    const pg = await prepPage(browser, BASE, { width: w, height: h });
    await pg.goto(URL_PAGE);
    await pg.waitForSelector('#states path');
    await pg.evaluate(() => localStorage.setItem('ecm_state_v1', JSON.stringify({ v: 1, data: { lab: { open: true, census: '2010', size: 700, sort: 'per', desc: true } } })));
    await pg.reload(); await pg.waitForSelector('#labBody tr'); await settle(pg, 200);
    await pg.click('#labStepAll'); await settle(pg, 80);
    const m = await pg.evaluate(() => {
      const bad = [];
      for (const el of document.querySelectorAll('#lab *')) {
        if (el.closest('svg') || el.closest('.lab-proj') || el.closest('.lab-tablewrap')) continue;
        if (!el.childNodes.length || ![...el.childNodes].some(n => n.nodeType === 3 && n.textContent.trim())) continue;
        const cs = getComputedStyle(el);
        if (cs.display === 'inline') continue;
        if (el.scrollWidth > el.clientWidth + 1) bad.push(el.tagName + '.' + el.className + ' ' + el.textContent.trim().slice(0, 30));
      }
      const wrap = document.querySelector('.lab-tablewrap');
      for (const c of wrap.querySelectorAll('th, td')) if (c.scrollWidth > c.clientWidth + 1) bad.push('cell ' + c.textContent.slice(0, 30));
      if (window.innerWidth >= 1024) {
        if (wrap.scrollWidth > wrap.clientWidth + 1) bad.push('the table scrolls sideways: ' + wrap.scrollWidth + ' > ' + wrap.clientWidth);
        const last = wrap.querySelector('thead th:last-child').getBoundingClientRect();
        if (last.right > wrap.getBoundingClientRect().right + 0.5) bad.push('the last column is cut off');
      }
      return { bad, doc: document.documentElement.scrollWidth - document.documentElement.clientWidth, cols: getComputedStyle(document.getElementById('labWords')).columnCount };
    });
    const tag = `Lab at ${w}x${h}`;
    eq(m.bad, [], tag + ': every text stays inside its box');
    if (w >= 1280) eq(m.cols, '2', tag + ': the plain words stand in two columns'); else eq(m.cols, 'auto', tag + ': the plain words are one column');
    ok(m.doc <= 0, tag + ': the page does not scroll sideways (' + m.doc + 'px)');
    eq(pg.__errs, [], tag + ': no errors');
    if (w === 360) {
      await pg.click('#viewMap'); await settle(pg, 100);
      ok(await pg.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth), 'Map at 360: no sideways scroll');
    }
    await pg.close();
  }

  /* ── fullscreen: the whole picture inside the window, every text 24 px or more ── */
  for (const [w, h] of [[1280, 720], [1024, 768]]) {
    const pg = await prepPage(browser, BASE, { width: w, height: h });
    await pg.goto(URL_PAGE);
    await pg.waitForSelector('#states path');
    await pg.evaluate(() => localStorage.setItem('ecm_state_v1', JSON.stringify({ v: 1, data: { lab: { open: true, census: '2020', size: 435, sort: 'name', desc: false } } })));
    await pg.reload(); await pg.waitForSelector('#labBody tr'); await settle(pg, 200);
    const probe = () => pg.evaluate(() => {
      const iw = window.innerWidth, ih = window.innerHeight;
      const lab = document.getElementById('lab');
      const out = [];
      const root = document.getElementById('labProj');
      const all = [root, ...root.querySelectorAll('*')];
      let minFont = 99;
      for (const el of all) {
        if (el.hidden || getComputedStyle(el).display === 'none') continue;
        if (el.closest('svg') && el.localName !== 'svg') continue;   // clipped shapes (Alaska's islands) reach past the picture; the svg box is what shows
        const r = el.getBoundingClientRect();
        if (!r.width && !r.height) continue;
        if (r.left < -0.5 || r.top < -0.5 || r.right > iw + 0.5 || r.bottom > ih + 0.5) out.push('outside ' + el.tagName + '.' + el.className + ' ' + Math.round(r.left) + ',' + Math.round(r.top) + ',' + Math.round(r.right) + ',' + Math.round(r.bottom));
        if (!el.closest('svg') && [...el.childNodes].some(n => n.nodeType === 3 && n.textContent.trim())) {
          minFont = Math.min(minFont, parseFloat(getComputedStyle(el).fontSize));
          if (el.scrollWidth > el.clientWidth + 1) out.push('clipped ' + el.tagName + ' ' + el.textContent.slice(0, 24));
        }
      }
      const svg = root.querySelector('svg');
      if (svg) {
        const sb = svg.getBoundingClientRect(), k = svg.getScreenCTM().a;
        let labels = 0;
        for (const t of svg.querySelectorAll('text')) {
          labels++;
          const b = t.getBoundingClientRect();
          minFont = Math.min(minFont, parseFloat(getComputedStyle(t).fontSize) * k);
          if (b.left < sb.left - 0.5 || b.right > sb.right + 0.5 || b.top < sb.top - 0.5 || b.bottom > sb.bottom + 0.5) out.push('label outside the map ' + t.textContent);
        }
        for (const g of svg.querySelectorAll('[clip-path]')) {
          const id = (/url\(#([^)]+)\)/.exec(g.getAttribute('clip-path')) || [])[1];
          if (!id || !svg.querySelector('#' + id)) out.push('clip-path points at nothing: ' + g.getAttribute('clip-path'));
        }
        if (!svg.querySelector('clipPath')) out.push('the map has no clip paths');
        // islands of Alaska and Hawaii stay in their boxes: the clipped group's drawn size is its box, checked by the id existing and the box rects
        void labels;
        const tb = [...svg.querySelectorAll('text')].map(t => ({ t: t.textContent, b: t.getBoundingClientRect() }));
        for (let i = 0; i < tb.length; i++) for (let k = 0; k < i; k++) {
          const a = tb[i].b, b = tb[k].b;
          if (a.left < b.right + 2 && b.left < a.right + 2 && a.top < b.bottom - 1 && b.top < a.bottom - 1) out.push('labels touch: ' + tb[i].t + ' and ' + tb[k].t);
        }
      }
      // siblings in the grid must not overlap each other
      const kids = [...root.children].filter(c => !c.hidden && c.getBoundingClientRect().height);
      for (let i = 1; i < kids.length; i++) if (kids[i].getBoundingClientRect().top < kids[i - 1].getBoundingClientRect().bottom - 0.5) out.push('overlap ' + kids[i].id + kids[i].className);
      if (lab.scrollHeight > lab.clientHeight + 1 || lab.scrollWidth > lab.clientWidth + 1) out.push('lab scrolls ' + lab.scrollHeight + '>' + lab.clientHeight);
      return { out, minFont, active: lab.classList.contains('is-fullscreen') };
    });
    for (const census of ['2020', '2010']) for (const size of [385, 435, 535, 573, 700]) {
      await pg.selectOption('#labCensus', census);
      await pg.fill('#labSize', String(size)); await pg.press('#labSize', 'Tab'); await settle(pg, 60);
      await pg.click('#labEnter'); await settle(pg, 150);
      let pgs = 0;
      const tag = `Fullscreen ${w}x${h} ${census} ${size}`;
      await pg.click('#lpTable');
      for (let i = 0; i < 12; i++) {
        const r = await probe();
        if (i === 0) ok(r.active, tag + ': the lab is on stage');
        eq(r.out, [], tag + ' table page ' + (i + 1) + ': inside the window');
        if (census === '2010') ok(!/House today/.test(await pg.evaluate(() => [...document.querySelectorAll('#lab [id^="lp"], #lab .lab-proj')].map(e => e.textContent).join(' '))), tag + ': 2010 is never called the House today on stage');
        ok(r.minFont >= 23.5, tag + ' table page ' + (i + 1) + ': text is 24 px or more (' + r.minFont + ')');
        pgs++;
        if (await pg.evaluate(() => document.getElementById('lpMore').hidden || document.getElementById('lpMore').disabled)) break;
        await pg.click('#lpMore'); await settle(pg, 40);
      }
      await pg.click('#lpMapBtn'); await settle(pg, 80);
      const nLabels = await pg.evaluate(() => document.querySelectorAll('#lpMain svg text').length);
      if (size !== 435) ok(nLabels >= 8, tag + ': the map names the states that have room (' + nLabels + ')');
      const r = await probe();
      eq(r.out, [], tag + ' map: inside the window');
      ok(r.minFont >= 23.5, tag + ' map: text is 24 px or more (' + r.minFont + ')');
      ok(await pg.evaluate(() => { const b = document.querySelector('#lpMain svg').getBoundingClientRect(); return b.height > 150 && b.width > 300; }), tag + ': the map is big enough to read (' + pgs + ' table pages)');
      await pg.click('#labExit'); await settle(pg, 100);
      ok(await pg.evaluate(() => !document.getElementById('lab').classList.contains('is-fullscreen')), tag + ': Exit leaves the stage');
    }
    // the biggest changes first, a page at a time, and the last seat in the window
    await pg.selectOption('#labCensus', '2020'); await pg.fill('#labSize', '535'); await pg.press('#labSize', 'Tab');
    await pg.click('#labEnter'); await settle(pg, 150);
    await pg.click('#lpTable'); await settle(pg, 60);
    const firstRows = await pg.evaluate(() => [...document.querySelectorAll('.lp-table tbody tr th')].map(x => x.textContent));
    eq(firstRows.slice(0, 5), ['California', 'Texas', 'Florida', 'New York', 'Illinois'], tag0(w, h) + ': page 1 starts with the five biggest changes');
    ok(firstRows.length >= 8, tag0(w, h) + ': the page shows as many rows as fit (' + firstRows.length + ')');
    const fill = await pg.evaluate(() => { const m = document.getElementById('lpMain').getBoundingClientRect(); let bottom = 0; for (const c of document.getElementById('lpMain').children) bottom = Math.max(bottom, c.getBoundingClientRect().bottom); return { gap: m.bottom - bottom, row: document.querySelector('.lp-table tbody tr').getBoundingClientRect().height }; });
    ok(fill.gap <= fill.row * 2, tag0(w, h) + ': the table fills the window (gap ' + Math.round(fill.gap) + ' px, a row is ' + Math.round(fill.row) + ')');
    await pg.keyboard.press('ArrowRight'); await settle(pg, 60);
    eq(await pg.evaluate(() => document.getElementById('lpPage').textContent), 'Page 2 of ' + Math.ceil(39 / firstRows.length), tag0(w, h) + ': the right arrow pages on');
    ok(/Last seat, 535:/.test(await pg.evaluate(() => document.getElementById('lpLast').textContent)), tag0(w, h) + ': the last seat is in the window');
    await pg.click('#labExit');
    // Escape leaves the stage where the browser did not grant real fullscreen (the helper's own fallback); real fullscreen's Escape is the browser's
    await pg.click('#labEnter'); await settle(pg, 150);
    const fb = await pg.evaluate(() => document.getElementById('lab').classList.contains('stage-fallback'));
    await pg.keyboard.press('Escape'); await settle(pg, 150);
    if (fb) ok(await pg.evaluate(() => !document.getElementById('lab').classList.contains('is-fullscreen')), tag0(w, h) + ': Escape leaves the stage');
    else { await pg.evaluate(() => document.exitFullscreen && document.fullscreenElement && document.exitFullscreen()); await settle(pg, 150); ok(await pg.evaluate(() => !document.getElementById('lab').classList.contains('is-fullscreen')), tag0(w, h) + ': leaving real fullscreen (the browser\u2019s Escape) leaves the stage'); }
    eq(pg.__errs, [], `Fullscreen ${w}x${h}: no errors`);
    await pg.close();
  }
} finally {
  await browser.close();
  server.close();
}

function tag0(w, h) { return `Fullscreen ${w}x${h}`; }
console.log(failed ? `smoke-electoral-apportion: ${passed} passed, ${failed} FAILED` : `smoke-electoral-apportion: ${passed} passed`);
process.exit(failed ? 1 : 0);
