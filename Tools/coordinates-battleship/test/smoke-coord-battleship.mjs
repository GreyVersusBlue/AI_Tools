// smoke-coord-battleship.mjs — 116 Coordinates Battleship in a real browser (H16, AI-173).
//
//   node Tools/coordinates-battleship/test/smoke-coord-battleship.mjs   (npm run test:coord-battleship-smoke)
//
// What it holds, in the spec's words: a shot at 30° N, 90° W is plotted on the crossing the
// grid draws there; Hit and Miss set the last shot's marker (a filled dot or a ring, each with a
// text label); the per-team tally; Undo; the game survives a reload (cb_game_v1); the country at
// a hit when that is switched on; the map and step choices (at most 13 by 13); the call sheet of
// 20, seeded; the fleet check; full screen; the print preview is one page per team board and one
// for the call sheet, on every map, and Chromium's PDF agrees; it works offline once opened
// (service worker allowed, then the network cut); axe clean in both themes; nothing offsite.
// Exits 1 on any failure.
import { serve, launch, prepPage, settle, a11yScan } from '../../board-check/harness.mjs';

const PORT = 8959;
const BASE = `http://127.0.0.1:${PORT}`;
const URL_PAGE = BASE + '/Tools/116-coordinates-battleship.html';

let passed = 0, failed = 0;
const ok = (cond, label) => {
  if (cond) { passed++; return true; }
  failed++; console.log('  FAIL ' + label); return false;
};
const eq = (a, b, label) => ok(JSON.stringify(a) === JSON.stringify(b), `${label} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);
const pdfPages = buf => (buf.toString('latin1').match(/\/Type\s*\/Page[^s]/g) || []).length;

const server = await serve(PORT);
const browser = await launch();
try {
  const page = await prepPage(browser, BASE, { width: 1920, height: 1080 });
  page.on('dialog', d => d.accept());
  await page.goto(URL_PAGE);
  await page.waitForSelector('#board .cb-land');
  await settle(page, 200);

  const stored = () => page.evaluate(() => { const r = localStorage.getItem('cb_game_v1'); return r ? JSON.parse(r).data : null; });
  const msg = () => page.textContent('#msg');
  const fire = async text => { await page.fill('#coord', text); await page.click('#fireBtn'); await settle(page, 50); };
  const shots = () => page.evaluate(() => [...document.querySelectorAll('#shots [data-shot]')].map(g => ({
    i: +g.dataset.shot, result: g.dataset.result,
    mark: g.querySelector('circle:not(.cb-last)').getAttribute('class'),
    x: +g.querySelector('circle:not(.cb-last)').getAttribute('cx'), y: +g.querySelector('circle:not(.cb-last)').getAttribute('cy'),
    tag: g.querySelector('text').textContent,
  })));
  const tallyText = () => page.evaluate(() => [...document.querySelectorAll('#tally .cb-team')].map(d => d.textContent));

  /* ── the board ── */
  eq(await page.evaluate(() => [document.getElementById('mapSel').value, document.getElementById('stepSel').value]), ['north-america', '10'], 'opens on North America, grid every 10°');
  eq(await page.evaluate(() => [...document.querySelectorAll('#stepSel option')].map(o => o.value)), ['10', '15'], 'North America offers 10° and 15°');
  eq(await page.evaluate(() => [document.querySelectorAll('#board .cb-grid').length, document.querySelectorAll('#board .cb-node').length]), [20, 91], '7 parallels and 13 meridians, 91 crossings');
  const axis = await page.evaluate(() => [...document.querySelectorAll('#board .cb-axis')].map(t => t.textContent));
  ok(axis.includes('30° N') && axis.includes('90° W') && axis.includes('170° W') && axis.includes('10° N'), 'axis labels name the lines');
  eq(axis.filter(t => t === '90° W').length, 2, 'longitude labelled above and below');
  ok(await page.evaluate(() => document.querySelector('#board .cb-land').getAttribute('d').length > 5000), 'the land is drawn from the shipped data');
  eq(await page.evaluate(() => document.getElementById('mapLoading').hidden), true, 'the loading line is gone');
  eq(await stored(), null, 'nothing stored on open');
  ok(await page.evaluate(() => document.getElementById('board').getBoundingClientRect().width) > 1100, 'the board is projector-wide at 1920');

  /* ── 30 N 90 W lands on the crossing the grid draws ── */
  await fire('30° N, 90° W');
  const lines = await page.evaluate(() => {
    const ls = [...document.querySelectorAll('#board .cb-grid')];
    const ax = [...document.querySelectorAll('#board .cb-axis')];
    const at = label => ax.find(t => t.textContent === label);
    return { x: +at('90° W').getAttribute('x'), y: +at('30° N').getAttribute('y') - 5,
      vx: ls.filter(l => l.getAttribute('x1') === l.getAttribute('x2')).map(l => +l.getAttribute('x1')),
      hy: ls.filter(l => l.getAttribute('y1') === l.getAttribute('y2')).map(l => +l.getAttribute('y1')) };
  });
  let s = await shots();
  eq(s.length, 1, 'one shot plotted');
  eq([s[0].x, s[0].y], [lines.x, lines.y], 'at the 90° W label\'s line and the 30° N label\'s line');
  ok(lines.vx.includes(s[0].x) && lines.hy.includes(s[0].y), 'on a drawn crossing');
  eq([s[0].result, s[0].mark, s[0].tag], ['wait', 'cb-wait', '1 ?'], 'not marked yet: a dashed ring, "1 ?"');
  ok(/Team 1 fired at Team 2: 30° N, 90° W\. Is it a hit or a miss\?/.test(await msg()), 'the shot is announced');
  eq(await page.evaluate(() => document.getElementById('bySel').value), '1', 'Team 2 fires next');

  await page.click('#missBtn');
  s = await shots();
  eq([s[0].result, s[0].mark, s[0].tag], ['miss', 'cb-miss', '1 miss'], 'Miss: an open ring labelled "1 miss"');
  await page.click('#hitBtn');
  s = await shots();
  eq([s[0].result, s[0].mark, s[0].tag], ['hit', 'cb-hit', '1 hit'], 'Hit changes it: a filled dot labelled "1 hit"');
  eq(await page.evaluate(() => getComputedStyle(document.querySelector('#shots .cb-hit')).fill === 'none'), false, 'a hit is filled');
  eq(await page.evaluate(() => getComputedStyle(document.querySelector('#board .cb-node')).fill !== 'none'), true, 'crossings are dots');

  /* ── the forms, the refusals, snapping ── */
  await fire('40 north 100');
  ok(/Add E or W to 100/.test(await msg()), 'a bare longitude beside a lettered latitude: asks which way');
  await fire('40 north 100 west');
  await page.click('#missBtn');
  await fire('-30, -90');
  ok(/30° S, 90° W is outside this grid\. Its grid runs 70° N to 10° N and 170° W to 50° W\./.test(await msg()), 'off the map: refused, the grid named');
  eq(await page.evaluate(() => document.getElementById('msg').classList.contains('err')), true, 'shown as an error');
  await fire('banana');
  ok(/I could not read "banana"/.test(await msg()), 'junk: refused');
  eq(await page.inputValue('#coord'), 'banana', 'a refused coordinate stays in the box to fix');
  await fire('-30N 90W');
  ok(/minus sign or a direction letter/.test(await msg()), 'a minus and a letter: refused');
  await fire('52N 68W');
  ok(/52° N, 68° W is between grid lines: plotted at the nearest crossing, 50° N, 70° W\./.test(await msg()), 'between lines: moved to the nearest crossing, and said');
  eq((await shots()).length, 3, 'three shots plotted, none for the refusals');
  eq(await tallyText(), ['1. Team 12 shots, 1 hit', '2. Team 2 (firing)1 shot, 0 hits'], 'tally by team, the firing team marked');

  /* ── Undo ── */
  await page.click('#undoBtn');
  eq((await shots()).length, 2, 'Undo takes back the last shot');
  eq(await page.evaluate(() => document.getElementById('bySel').value), '0', 'and the turn');
  await page.click('#undoBtn');
  s = await shots();
  eq(s[1].result, 'wait', 'Undo again takes back the Miss');

  /* ── names, the target, the stored record, reload ── */
  await page.fill('#teamNames input[data-team="0"]', 'Red Fleet');
  eq(await page.evaluate(() => document.querySelector('#tally .cb-team').textContent.startsWith('1. Red Fleet')), true, 'a typed team name reaches the tally');
  const rec = await stored();
  eq(Object.keys(rec).sort(), ['map', 'nameAtHit', 'seed', 'shots', 'step', 'teams', 'turn'], 'the stored record\'s fields');
  eq(rec.shots[0], { lat: 30, lon: -90, by: 0, at: 1, result: 'hit' }, 'a stored shot');
  eq(await page.evaluate(() => Object.keys(localStorage).filter(k => !/^gvb-a11y/.test(k))), ['cb_game_v1'], 'one key');
  await page.reload();
  await page.waitForSelector('#shots [data-shot]');
  eq((await shots()).map(x => x.result), ['hit', 'wait'], 'a reload keeps the game');
  eq(await page.inputValue('#teamNames input[data-team="0"]'), 'Red Fleet', 'and the names');

  /* ── the country at a hit ── */
  await page.check('#nameAtHit');
  await page.click('#hitBtn');
  ok(/Team 2 at 40° N, 100° W: Hit, in United States of America\./.test(await msg()), 'the country at a hit, named for the team that fired: ' + await msg());
  await fire('20N 160W');
  await page.click('#hitBtn');
  ok(/Hit, in the open sea\./.test(await msg()), 'a hit at sea says so');
  eq(await page.evaluate(() => [...document.querySelectorAll('#logBody tr')].map(r => r.lastChild.textContent)), ['Hit (the open sea)', 'Hit (United States of America)', 'Hit'], 'the shot log, newest first');

  /* ── the call sheet ── */
  const calls = () => page.evaluate(() => [...document.querySelectorAll('#calls li')].map(l => l.textContent));
  const c1 = await calls();
  eq(c1.length, 20, 'a call sheet of 20');
  ok(c1.every(c => /^\d+° [NS], \d+° W$/.test(c)), 'every call is a North America crossing');
  await page.click('#newSheet');
  const seed = await page.inputValue('#seed');
  const c2 = await calls();
  ok(JSON.stringify(c1) !== JSON.stringify(c2), 'New call sheet gives another list');
  await page.reload();
  await page.waitForSelector('#calls li');
  eq([await page.inputValue('#seed'), await calls()], [seed, c2], 'the sheet number and its list come back after a reload');
  await page.fill('#seed', '1');
  await page.press('#seed', 'Enter');
  await page.dispatchEvent('#seed', 'change');
  eq(await calls(), c1, 'typing sheet number 1 brings the first list back');

  /* ── the fleet check ── */
  await page.click('details:has(#fleetText) summary');
  await page.fill('#fleetText', '70N 170W to 70N 130W\n50N 120W to 20N 120W\n40N 90W to 40N 70W\n20N 60W to 20N 80W\n10N 100W to 10N 90W');
  await page.click('#fleetBtn');
  ok(/follows the rules/.test(await page.textContent('#fleetOut')), 'a legal fleet');
  await page.fill('#fleetText', '70N 170W to 70N 130W\n50N 120W to 20N 120W\n40N 90W to 40N 70W\n20N 60W to 20N 80W\n70N 150W to 60N 150W');
  await page.click('#fleetBtn');
  ok(/overlaps Ship 1 at 70° N, 150° W/.test(await page.textContent('#fleetOut')), 'an overlap is named');
  eq(await page.evaluate(() => Object.keys(localStorage).filter(k => !/^gvb-a11y/.test(k))), ['cb_game_v1'], 'the fleet is not stored');

  /* ── full screen ── */
  await page.click('#fsBtn');
  await settle(page, 300);
  eq(await page.evaluate(() => document.getElementById('playStage').classList.contains('is-fullscreen')), true, 'Full screen puts the play view on stage');
  {
    const m = await page.evaluate(() => {
      const svg = document.getElementById('board'), r = svg.getBoundingClientRect(), vb = svg.viewBox.baseVal;
      const scale = Math.min(r.width / vb.width, r.height / vb.height);
      const px = el => parseFloat(getComputedStyle(el).fontSize) * scale;
      const axis = [...svg.querySelectorAll('.cb-axis')].filter(t => t.getAttribute('display') !== 'none');
      const tags = [...svg.querySelectorAll('.cb-tag')].map(t => t.getBoundingClientRect());
      let tagTouch = 0;
      tags.forEach((a, i) => tags.forEach((b, j) => { if (j > i && a.left < b.right && b.left < a.right && a.top < b.bottom - 1 && b.top < a.bottom - 1) tagTouch++; }));
      let axisTouch = 0;
      const box = axis.map(t => t.getBoundingClientRect());
      box.forEach((a, i) => box.forEach((b, j) => { if (j > i && a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1) axisTouch++; }));
      return { w: r.width, minAxis: Math.min(...axis.map(px)), minTag: tags.length ? Math.min(...[...svg.querySelectorAll('.cb-tag')].map(px)) : 99, tagTouch, axisTouch, shown: axis.length };
    });
    ok(m.w > 1128 * 1.2, 'full screen scales the board to the screen, not the fixed 1128 px (' + Math.round(m.w) + ')');
    ok(m.minAxis >= 23.9, 'axis labels are at least 24 px on stage (' + m.minAxis.toFixed(1) + ')');
    ok(m.minTag >= 23.9, 'shot tags are at least 24 px on stage (' + m.minTag.toFixed(1) + ')');
    eq(m.tagTouch, 0, 'no two shot tags touch, two shots at one crossing included');
    eq(m.axisTouch, 0, 'no two axis labels touch (a label that would is left off; ' + m.shown + ' shown)');
  }
  await page.click('#fsBtn');
  await settle(page, 300);
  eq(await page.evaluate(() => document.getElementById('playStage').classList.contains('is-fullscreen')), false, 'and back');
  eq(await page.evaluate(() => parseFloat(getComputedStyle(document.querySelector('#board .cb-axis')).fontSize)), 15, 'off stage the labels go back to 15 units');

  /* ── the print preview: one page a board, on every map ── */
  const previewPages = async btn => {
    await page.click('#' + btn);
    await page.waitForSelector('dialog.pk-preview[data-pk-pages]', { timeout: 30000 });
    await settle(page, 100);
    const n = await page.evaluate(() => Number(document.querySelector('dialog.pk-preview').getAttribute('data-pk-pages')));
    await page.keyboard.press('Escape');
    await settle(page, 150);
    return n;
  };
  const maps = await page.evaluate(() => [...document.querySelectorAll('#mapSel option')].map(o => o.value));
  eq(maps, ['world', 'north-america', 'south-america', 'europe', 'asia', 'africa', 'oceania'], 'the seven maps');
  await page.selectOption('#teamCount', '4');
  await settle(page, 300);
  eq(await page.evaluate(() => document.querySelectorAll('#teamNames input').length), 4, 'four teams');
  eq(await page.evaluate(() => [...document.querySelectorAll('#atSel option')].map(o => o.value)), ['1', '2', '3'], 'Team 1 can fire at any of the other three');
  for (const m of maps) {
    await page.selectOption('#mapSel', m);
    await page.waitForFunction(k => document.querySelector('#board .cb-land') && document.getElementById('mapSel').value === k, m);
    await settle(page, 200);
    const steps = await page.evaluate(() => [...document.querySelectorAll('#stepSel option')].map(o => +o.value));
    for (const st of steps) {
      await page.selectOption('#stepSel', String(st));
      await settle(page, 250);
      const n = await page.evaluate(() => [document.querySelectorAll('#board .cb-grid').length, document.querySelectorAll('#board .cb-node').length]);
      ok(n[1] <= 169, `${m} ${st}°: at most 13 by 13 crossings (${n[1]})`);
      eq(await previewPages('previewBoardsBtn'), 4, `${m} ${st}°: four team boards, one page each`);
      const pdf = await page.pdf({ preferCSSPageSize: true });
      eq(pdfPages(pdf), 4, `${m} ${st}°: Chromium's PDF of the boards is four pages`);
      eq(await previewPages('previewCallsBtn'), 1, `${m} ${st}°: the call sheet is one page`);
    }
  }
  eq(await page.evaluate(() => document.querySelectorAll('#printArea .cb-sheet.board').length), 0, 'the call sheet replaced the boards in #printArea');
  await page.click('#previewBoardsBtn');
  await page.waitForSelector('dialog.pk-preview[data-pk-pages]');
  const sheet = await page.evaluate(() => {
    const b = document.querySelector('#printArea .cb-sheet.board');
    return { h: b.querySelector('h3').textContent, rows: b.querySelectorAll('.cols > div:last-child tbody tr').length,
      fleet: [...b.querySelectorAll('.cols > div:first-child tbody tr')].map(r => r.lastChild.textContent.length), grid: b.querySelectorAll('.cb-grid').length,
      shots: b.querySelectorAll('[data-shot]').length };
  });
  eq([sheet.h, sheet.rows, sheet.fleet, sheet.shots], ['Coordinates Battleship: Red Fleet', 10, [5, 4, 3, 3, 2], 0], 'a team board: its name, ten log lines, the fleet checklist, no shots');
  ok(sheet.grid > 10, 'the board carries the grid');
  eq((await a11yScan(page)).length, 0, 'axe: nothing serious with the preview open');
  await page.keyboard.press('Escape');

  /* ── a11y in both themes ── */
  eq((await a11yScan(page)).length, 0, 'axe clean, light');
  await page.evaluate(() => localStorage.setItem('gvb-a11y-prefs', JSON.stringify({ theme: 'dark' })));
  await page.reload();
  await page.waitForSelector('#board .cb-land');
  eq(await page.evaluate(() => document.documentElement.getAttribute('data-theme')), 'dark', 'dark theme on');
  eq((await a11yScan(page)).length, 0, 'axe clean, dark');
  eq(page.__blocked, [], 'nothing offsite requested');
  eq(page.__errs, [], 'no page errors');
  await page.context().close();

  /* ── offline once opened ── */
  const off = await prepPage(browser, BASE, { width: 1280, height: 720, serviceWorkers: 'allow' });
  await off.goto(URL_PAGE);
  await off.waitForSelector('#board .cb-land');
  await off.waitForFunction(() => navigator.serviceWorker && navigator.serviceWorker.controller, null, { timeout: 30000 }).catch(() => {});
  // The first load installs the worker; opening the page with the worker in place is the "open"
  // that fetches its OPEN_ONCE list (as from the landing page, on the site).
  await off.reload();
  await off.waitForSelector('#board .cb-land');
  const cached = () => off.evaluate(async () => {
    const want = ['Tools/116-coordinates-battleship.html', 'Tools/coordinates-battleship/cb-logic.js', 'Tools/coordinates-battleship/cb-map.js',
      'Tools/blank-map-generator/data/world-countries-110m.json', 'Tools/blank-map-generator/bmg-vector.js', '_shared/geo-project.js'];
    const out = [];
    for (const w of want) out.push(!!(await caches.match(new URL('../' + w, location.href).href)));
    return out;
  });
  const deadline = Date.now() + 60000;
  let have = await cached();
  while (have.includes(false) && Date.now() < deadline) { await settle(off, 500); have = await cached(); }
  eq(have, [true, true, true, true, true, true], 'the page, its modules, the map data and 046\'s presets are cached after one visit');
  await off.context().setOffline(true);
  await off.reload();
  await off.waitForSelector('#board .cb-land', { timeout: 20000 }).catch(() => {});
  eq(await off.evaluate(() => [!!document.querySelector('#board .cb-land'), document.getElementById('mapLoading').hidden]), [true, true], 'offline, the map still draws');
  await off.fill('#coord', '30N 90W');
  await off.click('#fireBtn');
  eq(await off.evaluate(() => document.querySelectorAll('#shots [data-shot]').length), 1, 'offline, a shot plots');
  await off.context().close();

  /* ── 360 px: no sideways scroll, in the page and on stage, empty and crowded ── */
  const narrow = await prepPage(browser, BASE, { width: 360, height: 740 });
  await narrow.goto(URL_PAGE);
  await narrow.waitForSelector('#board .cb-land');
  await settle(narrow, 300);
  const over = () => narrow.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  ok((await over()) <= 0, 'no sideways scroll at 360 px (' + await over() + ')');
  await narrow.click('#fsBtn');
  await settle(narrow, 400);
  ok((await over()) <= 0, 'nor on stage at 360 px (' + await over() + ')');
  await narrow.click('#fsBtn');
  await settle(narrow, 300);
  // a crowded board (AI-325): crossings go to the notes box, which must not widen the page either
  await narrow.fill('#coord', '40N 100W');
  await narrow.click('#fireBtn');   // the first shot stores the game, which the crowd is written into
  await settle(narrow, 100);
  await narrow.evaluate(() => {
    const g = window.Store.get('cb_game_v1', { default: null }), shots = [];
    for (const lat of [40, 50, 60]) for (const lon of [-100, -110, -120]) for (let by = 0; by < 2; by++) shots.push({ lat, lon, by, at: 1 - by, result: by ? 'miss' : 'hit' });
    g.shots = shots; g.turn = 0; window.Store.set('cb_game_v1', g);
  });
  await narrow.reload();
  await narrow.waitForSelector('#board .cb-land');
  await settle(narrow, 300);
  const listed = () => narrow.evaluate(() => document.getElementById('cbNotes').hidden ? 0 : document.querySelectorAll('#cbNotesList li:not(.cb-none)').length);
  ok((await over()) <= 0, 'a crowded board: still no sideways scroll at 360 px (' + await over() + ')');
  await narrow.click('#fsBtn');
  await settle(narrow, 400);
  ok((await listed()) > 0, 'on stage at 360 px the crowded board lists crossings in the notes (' + await listed() + ')');
  ok((await over()) <= 0, 'nor on stage with the notes at 360 px (' + await over() + ')');
  await narrow.context().close();

  /* ── full screen at three projector sizes (AI-313: the AI-305 verifier found the map SHRANK on
     stage at 1280 x 720 and 1024 x 768, corner labels over each other, and tags at neighbouring
     crossings colliding). The verifier's game: three shots stacked on 30° N, 90° W, one on each
     side of 40° N, 90° W and one on the map's west edge; then a crowded 3 x 3 block. ── */
  for (const [w, h] of [[1920, 1080], [1280, 720], [1024, 768]]) {
    const p = await prepPage(browser, BASE, { width: w, height: h });
    p.on('dialog', d => d.accept());
    await p.goto(URL_PAGE);
    await p.waitForSelector('#board .cb-land');
    await settle(p, 200);
    await p.selectOption('#teamCount', '3');
    await settle(p, 300);
    const shoot = async (by, c, res) => {
      await p.selectOption('#bySel', { index: by }); await p.fill('#coord', c); await p.click('#fireBtn'); await settle(p, 40);
      if (res) { await p.click(res === 'hit' ? '#hitBtn' : '#missBtn'); await settle(p, 30); }
    };
    await shoot(0, '30N 90W', 'hit'); await shoot(1, '30N 90W', 'miss'); await shoot(2, '30N 90W', 'miss');
    await shoot(0, '40N 100W', 'miss'); await shoot(1, '40N 90W', 'hit'); await shoot(2, '50N 170W', 'miss');
    const frameOf = () => p.evaluate(() => { const r = document.querySelector('#board .cb-frame').getBoundingClientRect(); return { w: r.width, h: r.height }; });
    const measure = () => p.evaluate(() => {
      const svg = document.getElementById('board'), r = svg.getBoundingClientRect(), vb = svg.viewBox.baseVal;
      const scale = Math.min(r.width / vb.width, r.height / vb.height);
      const px = el => parseFloat(getComputedStyle(el).fontSize) * scale;
      const ov = (a, b) => a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1;
      const axis = [...svg.querySelectorAll('.cb-axis')].filter(t => t.getAttribute('display') !== 'none');
      const tags = [...svg.querySelectorAll('.cb-tag')];
      const all = axis.concat(tags), box = all.map(t => t.getBoundingClientRect());
      const touching = [];
      box.forEach((a, i) => box.forEach((b, j) => { if (j > i && ov(a, b)) touching.push(all[i].textContent + ' | ' + all[j].textContent); }));
      // a tag over another crossing's marker
      const marks = [...svg.querySelectorAll('#shots circle:not(.cb-last)')].map(c => ({ at: c.parentNode.dataset.at, r: c.getBoundingClientRect() }));
      const overMark = [];
      tags.forEach((t, i) => marks.forEach(m => { if (m.at !== t.parentNode.dataset.at && ov(box[axis.length + i], m.r)) overMark.push(t.textContent + ' @ ' + m.at); }));
      const out = box.filter(b => b.left < 0 || b.top < 0 || b.right > innerWidth || b.bottom > innerHeight).length;
      const lon = axis.filter(t => t.dataset.edge === 't').length, lonAll = svg.querySelectorAll('.cb-axis[data-edge="t"]').length;
      return { minAxis: Math.min(...axis.map(px)), minTag: tags.length ? Math.min(...tags.map(px)) : 99, touching, overMark, out, lon, lonAll,
        sideways: document.documentElement.scrollWidth - document.documentElement.clientWidth };
    });
    const before = await frameOf();
    await p.click('#fsBtn');
    await settle(p, 400);
    const tag = w + 'x' + h + ' on stage';
    eq(await p.evaluate(() => document.getElementById('playStage').classList.contains('is-fullscreen')), true, tag + ': full screen is on');
    const after = await frameOf();
    ok(after.w >= before.w - 0.5 && after.h >= before.h - 0.5, `${tag}: the map is at least as large as off stage (${Math.round(before.w)}x${Math.round(before.h)} -> ${Math.round(after.w)}x${Math.round(after.h)})`);
    ok(after.h >= (h - 260) * 0.95 || after.w >= (w - 200) * 0.9, `${tag}: the map fills the screen (${Math.round(after.w)}x${Math.round(after.h)})`);
    let m = await measure();
    ok(m.minAxis >= 23.9, `${tag}: axis labels at least 24 px (${m.minAxis.toFixed(1)})`);
    ok(m.minTag >= 23.9, `${tag}: shot tags at least 24 px (${m.minTag.toFixed(1)})`);
    eq(m.touching, [], `${tag}: no two labels or tags touch, corners included`);
    eq(m.overMark, [], `${tag}: no tag covers another crossing's shot`);
    eq(m.out, 0, `${tag}: every label and tag is on the screen`);
    ok(m.lon >= Math.ceil(m.lonAll / 3), `${tag}: longitude labels thinned no further than every third line (${m.lon} of ${m.lonAll})`);
    // a crowded block: every crossing of 40-60° N by 100-120° W hit or missed
    let k = 0;
    for (const lat of [40, 50, 60]) for (const lon of [100, 110, 120]) await shoot(k++ % 3, lat + 'N ' + lon + 'W', k % 2 ? 'hit' : 'miss');
    await settle(p, 200);
    m = await measure();
    eq(m.touching, [], `${tag}, a crowded 3 x 3 block: no two labels or tags touch`);
    eq(m.overMark, [], `${tag}, a crowded 3 x 3 block: no tag covers another crossing's shot`);
    ok(m.minTag >= 23.9, `${tag}, crowded: tags still 24 px (${m.minTag.toFixed(1)})`);
    eq(m.sideways, 0, `${tag}: no sideways scroll`);
    eq(p.__errs, [], `${tag}: no page errors`);
    await p.context().close();
  }
} catch (err) {
  failed++;
  console.log('  FAIL threw: ' + (err && err.stack || err));
} finally {
  await browser.close();
  server.close();
}
console.log(`smoke-coord-battleship: ${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
