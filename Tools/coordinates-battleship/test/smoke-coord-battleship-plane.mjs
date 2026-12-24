// smoke-coord-battleship-plane.mjs — 116 Coordinates Battleship's coordinate-plane board in a real
// browser (WM23, AI-478).
//
//   node Tools/coordinates-battleship/test/smoke-coord-battleship-plane.mjs   (npm run test:coord-battleship-plane)
//   FONTCONFIG_FILE=~/.cache/selector-scratch/op/dejavu-fonts.conf node ...   (CI renders with DejaVu Sans only: run it both ways)
//
// What it holds: the Board choice (a map game opens as a map game, a plane game as a plane game, a
// damaged record falls back, and switching boards with shots on the board asks first); ordered pairs
// typed in every form land on the grid point they name, positive y up, and (3, -4) is not (-4, 3);
// refusals name the range; a point on an axis is said to be in no quadrant; a hit and a miss differ
// by shape; the last shot has a ring and guides; the tally, Undo (across a board change too), the
// stored record and a reload; the call sheet and the fleet check by points; the printed team boards
// and call sheet (preview = Chromium's PDF, Letter and A4 at 0.4 in margins, no empty or extra page,
// numbers apart from each other and from the axes); no map word in the plane game and no plane word in
// the map game; at 1280 x 720 and 1024 x 768, both sizes, light and dark, in the page and on stage:
// labels 24 px on stage, nothing touching, everything inside the window without scrolling; no sideways
// scroll at 360 px; axe clean; nothing offsite. Exits 1 on any failure.
import { serve, launch, prepPage, settle, a11yScan } from '../../board-check/harness.mjs';

const PORT = 11190;
const BASE = `http://127.0.0.1:${PORT}`;
const URL_PAGE = BASE + '/Tools/116-coordinates-battleship.html';
const FONT = process.env.FONTCONFIG_FILE ? 'dejavu' : 'default';

let passed = 0, failed = 0;
const ok = (cond, label) => {
  if (cond) { passed++; return true; }
  failed++; console.log('  FAIL ' + label); return false;
};
const eq = (a, b, label) => ok(JSON.stringify(a) === JSON.stringify(b), `${label} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);
const pdfPages = buf => (buf.toString('latin1').match(/\/Type\s*\/Page[^s]/g) || []).length;
const MINUS = '−';

const server = await serve(PORT);
const browser = await launch();

/** Everything a person could read on the page: text, plus the words in attributes. The Board choice (the chooser) is left out. */
const readable = () => {
  const skip = e => e.closest('#boardSel');
  const words = [];
  const walk = node => {
    if (node.nodeType === 3) { if (node.parentElement && !skip(node.parentElement) && !['SCRIPT', 'STYLE'].includes(node.parentElement.tagName)) words.push(node.textContent); return; }
    if (node.nodeType !== 1 || skip(node) || ['SCRIPT', 'STYLE', 'NOSCRIPT'].includes(node.tagName)) return;
    for (const a of ['aria-label', 'title', 'placeholder', 'alt']) if (node.getAttribute(a)) words.push(node.getAttribute(a));
    node.childNodes.forEach(walk);
  };
  walk(document.body);
  return words.join(' \n ');
};
const MAP_WORDS = /\b(maps?|countr(?:y|ies)|latitude|longitude|north|south|east|west|degrees?|continents?|hemisphere|equator|meridian|parallel|world|europe|asia|africa|oceania|america)\b|°/i;
const PLANE_WORDS = /\b(planes?|quadrants?|x-axis|y-axis|ordered pairs?|axes|axis)\b/i;

/** A game record for the page, written to storage before it loads. */
async function open(page, record, size) {
  if (size) await page.setViewportSize(size);
  await page.goto(URL_PAGE);
  await page.evaluate(r => { if (r) window.Store.set('cb_game_v1', r); else localStorage.removeItem('cb_game_v1'); }, record);
  await page.reload();
  await page.waitForSelector('#board .cb-frame');
  await settle(page, 250);
}

/** 40 shots on a board of size n: five ships' worth of hits (a line each: 5, 4, 3, 3, 2) and misses between, some points shot twice. */
function crowd(n, teams = 3) {
  const ships = [[[-n, n], [1, 0], 5], [[-n, n - 2], [1, 0], 4], [[0, 0], [0, -1], 3], [[2, 3], [1, 0], 3], [[n, -n], [0, 1], 2]];
  const shots = [];
  let by = 0;
  const add = (x, y, result) => { shots.push({ x, y, by: by % teams, at: (by + 1) % teams, result }); by++; };
  for (const [[x0, y0], [dx, dy], len] of ships) for (let i = 0; i < len; i++) add(x0 + dx * i, y0 + dy * i, 'hit');
  let seed = 7;
  const next = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
  while (shots.length < 38) { const x = Math.round((next() * 2 - 1) * n), y = Math.round((next() * 2 - 1) * n); add(x, y, next() < 0.3 ? 'hit' : 'miss'); }
  add(0, 0, 'miss'); add(0, 0, null);   // the origin shot twice, the last not marked yet
  return { board: 'plane', size: n, map: 'north-america', step: null, teams: Array.from({ length: teams }, (_, i) => 'Team ' + (i + 1)), nameAtHit: false, shots, turn: 0, seed: 1 };
}

/** The measurements of the board's drawing as it stands: labels, tags, marks, axes. */
const measureBoard = () => {
  const svg = document.getElementById('board'), r = svg.getBoundingClientRect(), vb = svg.viewBox.baseVal;
  const scale = Math.min(r.width / vb.width, r.height / vb.height);
  const px = el => parseFloat(getComputedStyle(el).fontSize) * scale;
  const ov = (a, b, pad = 0) => a.left < b.right - pad && b.left < a.right - pad && a.top < b.bottom - pad && b.top < a.bottom - pad;
  const labels = [...svg.querySelectorAll('.cb-axis')].filter(t => t.getAttribute('display') !== 'none');
  const nums = labels.filter(t => t.dataset.edge === 'b' || t.dataset.edge === 'l');
  const tags = [...svg.querySelectorAll('.cb-tag')].filter(t => t.getAttribute('display') !== 'none');
  const all = labels.concat(tags), box = all.map(t => t.getBoundingClientRect());
  const touching = [];
  box.forEach((a, i) => box.forEach((b, j) => { if (j > i && ov(a, b, 1)) touching.push(all[i].textContent + ' | ' + all[j].textContent); }));
  const bars = [...svg.querySelectorAll('.cb-axisline')].map(l => { const b = l.getBoundingClientRect(); const w = 2.4 * scale; return { left: b.left - w, right: b.right + w, top: b.top - w, bottom: b.bottom + w }; })
    .concat([...svg.querySelectorAll('.cb-arrow')].map(l => l.getBoundingClientRect()));
  const onAxis = [];
  labels.forEach(t => { const b = t.getBoundingClientRect(); bars.forEach(a => { if (ov(b, a, 0)) onAxis.push(t.textContent); }); });
  const marks = [...svg.querySelectorAll('#shots circle, #shots .cb-lead')].map(c => c.getBoundingClientRect());
  const overMark = [];
  nums.forEach(t => { const b = t.getBoundingClientRect(); marks.forEach(m => { if (ov(b, m, 0)) overMark.push(t.textContent); }); });
  const frame = svg.querySelector('.cb-frame').getBoundingClientRect();
  // a number sits outside the frame, a tag inside it
  const numsInside = nums.filter(t => ov(t.getBoundingClientRect(), frame, 1)).map(t => t.textContent);
  const tagsOutside = tags.filter(t => { const b = t.getBoundingClientRect(); return b.left < frame.left - 1 || b.right > frame.right + 1 || b.top < frame.top - 1 || b.bottom > frame.bottom + 1; }).map(t => t.textContent);
  const offscreen = box.filter(b => b.left < -0.5 || b.top < -0.5 || b.right > innerWidth + 0.5 || b.bottom > innerHeight + 0.5).length;
  const clipped = box.filter(b => b.left < r.left - 0.5 || b.right > r.right + 0.5 || b.top < r.top - 0.5 || b.bottom > r.bottom + 0.5).length;
  return { svg: { w: r.width, h: r.height }, frame: { w: frame.width, h: frame.height }, minNum: nums.length ? Math.min(...nums.map(px)) : 99,
    minLabel: Math.min(...labels.map(px)), minTag: tags.length ? Math.min(...tags.map(px)) : 99, touching, onAxis, overMark, numsInside, tagsOutside, offscreen, clipped,
    shownX: nums.filter(t => t.dataset.edge === 'b').map(t => t.textContent), shownY: nums.filter(t => t.dataset.edge === 'l').map(t => t.textContent),
    sideways: document.documentElement.scrollWidth - document.documentElement.clientWidth };
};

/** Everything in the stage is inside the window and nothing scrolls. */
const stageFits = () => {
  const st = document.getElementById('playStage');
  const outside = [];
  for (const e of st.querySelectorAll('*')) {
    if (e.closest('svg') && e.tagName !== 'svg') continue;
    if (e.tagName === 'OPTION' || e.closest('.sr-only') || e.matches('label[for="coord"]')) continue;
    const b = e.getBoundingClientRect();
    if (!b.width && !b.height) continue;
    if (e.closest('[hidden]')) continue;
    if (b.left < -0.5 || b.top < -0.5 || b.right > innerWidth + 0.5 || b.bottom > innerHeight + 0.5) outside.push(e.tagName + '#' + e.id + '.' + e.className + ' ' + Math.round(b.left) + ',' + Math.round(b.top) + ',' + Math.round(b.right) + ',' + Math.round(b.bottom));
  }
  const svg = document.getElementById('board').getBoundingClientRect();
  const texts = [];
  for (const e of st.querySelectorAll('button, label, .cb-team, .cb-team > *, .cb-msg')) {
    if (e.matches('label[for="coord"]') || e.closest('[hidden]')) continue;
    if (e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).display !== 'inline') texts.push(e.tagName + ' ' + (e.id || e.className) + ' ' + e.scrollWidth + '>' + e.clientWidth);
  }
  return { outside, texts, scrollH: st.scrollHeight - st.clientHeight, scrollW: st.scrollWidth - st.clientWidth, cover: (r => [Math.round(r.left), Math.round(r.top), Math.round(r.right), Math.round(r.bottom)])(st.getBoundingClientRect()), svg: { w: svg.width, h: svg.height }, fs: window.getComputedStyle(st).position };
};

/** The page itself (not on stage): the boxes of the controls and the tally stay inside their containers and the page does not scroll sideways. */
const pageFits = () => {
  const bad = [];
  for (const e of document.querySelectorAll('#playStage button, #playStage .cb-team, #playStage .cb-team > *, .cb-panel select, .cb-panel button, .cb-panel label, .cb-notes, .cb-msg')) {
    if (e.closest('[hidden]') || e.matches('.sr-only')) continue;
    if (e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).display !== 'inline') bad.push(e.tagName + ' ' + (e.id || e.className) + ' ' + e.scrollWidth + '>' + e.clientWidth);
    const p = e.parentElement.getBoundingClientRect(), b = e.getBoundingClientRect();
    if (getComputedStyle(e.parentElement).display === 'contents') continue;
    if (b.width && (b.right > p.right + 1 || b.left < p.left - 1) && !e.closest('select')) bad.push('out of parent: ' + e.tagName + ' ' + (e.id || e.className));
  }
  return { bad, sideways: document.documentElement.scrollWidth - document.documentElement.clientWidth };
};

try {
  const page = await prepPage(browser, BASE, { width: 1920, height: 1080 });
  page.on('dialog', d => { page.__dialogs.push(d.message()); d.accept(); });
  page.__dialogs = [];
  await page.goto(URL_PAGE);
  await page.waitForSelector('#board .cb-land');
  await settle(page, 200);
  const stored = () => page.evaluate(() => { const r = localStorage.getItem('cb_game_v1'); return r ? JSON.parse(r).data : null; });
  const msg = () => page.textContent('#msg');
  const fire = async text => { await page.fill('#coord', text); await page.click('#fireBtn'); await settle(page, 50); };
  const marksOf = () => page.evaluate(() => [...document.querySelectorAll('#shots [data-shot]')].map(g => {
    const c = g.querySelector('circle:not(.cb-last)');
    return { i: +g.dataset.shot, result: g.dataset.result, mark: c.getAttribute('class'), x: +c.getAttribute('cx'), y: +c.getAttribute('cy'), tag: g.querySelector('text').textContent, at: g.dataset.at };
  }));

  /* ── a map game opens as a map game, and says nothing of planes ── */
  eq(await page.evaluate(() => document.getElementById('boardSel').value), 'map', 'a first visit opens on the map');
  eq(await page.evaluate(() => [...document.querySelectorAll('#boardSel option')].map(o => o.textContent)), ['Map', 'Coordinate plane'], 'the Board choice: Map or Coordinate plane');
  const mapText = await page.evaluate(readable);
  eq(mapText.match(PLANE_WORDS), null, 'the map game never says plane, quadrant, axis or ordered pair');
  eq(await page.evaluate(() => [document.getElementById('planeOnly').hidden, document.getElementById('sizeSel').options.length, document.getElementById('sizeLbl').textContent]), [true, 0, ''], 'the plane\'s size choice is hidden and empty on a map');
  eq(await stored(), null, 'nothing stored by looking');

  /* ── switching to the plane: asks nothing when no shot is on the board, and nothing is left of the map ── */
  await page.selectOption('#boardSel', 'plane');
  await settle(page, 300);
  eq(page.__dialogs, [], 'no question while no shot has been fired');
  eq(await page.evaluate(() => [document.getElementById('boardSel').value, document.getElementById('sizeSel').value, document.getElementById('mapOnly').hidden, document.getElementById('nameLbl').hidden]), ['plane', '5', true, true], 'the plane, -5 to 5, the map choices hidden');
  const planeText = await page.evaluate(readable);
  eq(planeText.match(MAP_WORDS), null, 'the plane game never says map, country, latitude, longitude, a direction or a degree');
  eq(await page.evaluate(() => [document.getElementById('mapSel').options.length, document.getElementById('stepSel').options.length, document.getElementById('mapLoading').textContent]), [0, 0, ''], 'the map\'s own choices and loading line are emptied');
  eq(await page.evaluate(() => [...document.querySelectorAll('#sizeSel option')].map(o => o.textContent)), [`${MINUS}5 to 5 (11 by 11 points)`, `${MINUS}10 to 10 (21 by 21 points)`], 'two sizes, in points');
  eq(await page.evaluate(() => document.getElementById('coord').placeholder), '(3, -4)', 'the box shows an ordered pair');
  eq(await page.evaluate(() => [document.querySelectorAll('#board .cb-grid').length, document.querySelectorAll('#board .cb-node').length, document.querySelectorAll('#board .cb-axisline').length, document.querySelectorAll('#board .cb-arrow').length]), [20, 121, 2, 4], '-5..5: ten grid lines each way besides the axes, 121 points, two axes with four arrowheads');
  eq(await page.evaluate(() => [...document.querySelectorAll('#board .cb-axis[data-edge="b"]')].map(t => t.textContent)), [-5, -4, -3, -2, -1, 0, 1, 2, 3, 4, 5].map(v => v < 0 ? MINUS + -v : String(v)), 'x numbers along the bottom, every line');
  eq(await page.evaluate(() => [...document.querySelectorAll('#board .cb-axis[data-edge="l"]')].map(t => t.textContent)), [-5, -4, -3, -2, -1, 0, 1, 2, 3, 4, 5].map(v => v < 0 ? MINUS + -v : String(v)), 'y numbers down the left, every line');
  // y: positive is UP. The label "5" is above the label "-5" on the screen.
  const ys = await page.evaluate(() => Object.fromEntries([...document.querySelectorAll('#board .cb-axis[data-edge="l"]')].map(t => [t.textContent, +t.getAttribute('y')])));
  ok(ys['5'] < ys['0'] && ys['0'] < ys[MINUS + '5'], 'positive y is UP: 5 is above 0 is above -5 on the screen');
  const xs = await page.evaluate(() => Object.fromEntries([...document.querySelectorAll('#board .cb-axis[data-edge="b"]')].map(t => [t.textContent, +t.getAttribute('x')])));
  ok(xs[MINUS + '5'] < xs['0'] && xs['0'] < xs['5'], 'positive x is to the right');
  eq(await page.evaluate(() => [...document.querySelectorAll('#board .cb-letter')].map(t => t.textContent)), ['x', 'y'], 'the axes are named x and y');
  eq((await stored()).shots, [], 'the switch is stored: a plane game with no shots');

  /* ── an ordered pair, typed every way, lands where its numbers say ── */
  const grid = () => page.evaluate(() => ({
    vx: [...document.querySelectorAll('#board .cb-grid, #board .cb-axisline')].filter(l => l.getAttribute('x1') === l.getAttribute('x2')).map(l => +l.getAttribute('x1')),
    hy: [...document.querySelectorAll('#board .cb-grid, #board .cb-axisline')].filter(l => l.getAttribute('y1') === l.getAttribute('y2')).map(l => +l.getAttribute('y1')),
  }));
  const at = async (x, y) => { // the drawing's own position of a point, from its labels
    return page.evaluate(([x, y]) => {
      const lab = v => (v < 0 ? '−' + -v : String(v));
      const lx = [...document.querySelectorAll('#board .cb-axis[data-edge="b"]')].find(t => t.textContent === lab(x));
      const ly = [...document.querySelectorAll('#board .cb-axis[data-edge="l"]')].find(t => t.textContent === lab(y));
      return { x: +lx.dataset.v, y: +ly.dataset.v };
    }, [x, y]);
  };
  const forms = ['(−3, 4)', '-3,4', '−3 4', '( -3 , 4 )', '(–3; 4)', '(-3, 4)'];
  for (const f of forms) {
    await fire(f);
    const s = await marksOf();
    const want = await at(-3, 4);
    const last = s[s.length - 1];
    ok(last && last.x === want.x && last.y === want.y, `${JSON.stringify(f)} is plotted at x = ${MINUS}3, y = 4 (${last && last.x},${last && last.y} vs ${want.x},${want.y})`);
    await page.click('#undoBtn');
    await settle(page, 30);
  }
  eq((await marksOf()).length, 0, 'Undo took every one of them back');
  const g = await grid();
  await fire('(3, -4)');
  await page.click('#missBtn');
  await fire('(-4, 3)');
  await page.click('#hitBtn');
  const sw = await marksOf();
  eq(sw.length, 2, 'two shots plotted');
  ok(sw[0].x !== sw[1].x && sw[0].y !== sw[1].y, '(3, -4) and (-4, 3) are two different points');
  const a34 = await at(3, -4), a43 = await at(-4, 3);
  eq([[sw[0].x, sw[0].y], [sw[1].x, sw[1].y]], [[a34.x, a34.y], [a43.x, a43.y]], 'each is where its own x and y put it, across first');
  ok(g.vx.includes(sw[0].x) && g.hy.includes(sw[0].y) && g.vx.includes(sw[1].x) && g.hy.includes(sw[1].y), 'both on drawn grid lines');
  ok(sw[1].y < sw[0].y, 'the shot with y = 3 is higher on the screen than the one with y = -4');
  eq([sw[0].mark, sw[0].tag, sw[1].mark, sw[1].tag], ['cb-miss', '1 miss', 'cb-hit', '2 hit'], 'a miss is an open ring, a hit a filled dot, each with its word');
  eq(await page.evaluate(() => [getComputedStyle(document.querySelector('#shots .cb-miss')).fill, getComputedStyle(document.querySelector('#shots .cb-hit')).fill !== 'none']), ['none', true], 'told apart by shape, not by colour');
  eq(await page.evaluate(() => document.querySelectorAll('#shots .cb-last').length + ' ' + document.querySelectorAll('#shots .cb-guide').length), '1 2', 'the last shot has one ring and two guides');
  ok(await page.evaluate(() => document.querySelector('#shots [data-shot="1"] .cb-last') !== null && parseFloat(document.querySelector('#shots .cb-last').getAttribute('r')) >= 20), 'the ring is on the last shot, and big');
  ok(/Team 2 at \(−4, 3\): Hit\./.test(await msg()), 'the message says who, where and the result');

  /* ── what is said about where a point is ── */
  await fire('(-3, 4)');
  ok(/^Team 1 fired at Team 2: \(−3, 4\), in Quadrant II\. Is it a hit or a miss\?$/.test(await msg()), 'a point in Quadrant II says so: ' + await msg());
  await fire('(0, 3)');
  ok(/\(0, 3\), on the y-axis, in no quadrant\./.test(await msg()), 'a point on the y-axis is in no quadrant: ' + await msg());
  await fire('(-2, 0)');
  ok(/\(−2, 0\), on the x-axis, in no quadrant\./.test(await msg()), 'a point on the x-axis is in no quadrant');
  await fire('0 0');
  ok(/\(0, 0\), at the origin, in no quadrant\./.test(await msg()), 'the origin is in no quadrant');
  await fire('(2, -2)');
  ok(/in Quadrant IV\./.test(await msg()), 'Quadrant IV');
  eq((await marksOf()).length, 7, 'every one of them played (0 and the axes are playable)');
  const origin = await marksOf();
  const o = await at(0, 0);
  ok(origin.some(m => m.x === o.x && m.y === o.y), 'the origin is plotted at the crossing of the axes');

  /* ── refusals ── */
  const n0 = (await marksOf()).length;
  const refused = [['(2.5, 1)', /Whole numbers only/], ['x=3, y=4', /numbers only/], ['(3)', /One number is not a point/], ['(1, 2, 3)', /just two numbers/],
    ['(7, 2)', /^x = 7 is off this board: x and y each run from −5 to 5\.$/], ['(2, -6)', /^y = −6 is off this board: x and y each run from −5 to 5\.$/],
    ['(-9, 9)', /^x = −9 and y = 9 are off this board: x and y each run from −5 to 5\.$/], ['', /Type an ordered pair/], ['3 - 4', /minus sign right against/]];
  for (const [t, re] of refused) {
    await fire(t);
    ok(re.test(await msg()), `${JSON.stringify(t)} is refused: ${await msg()}`);
    eq(await page.evaluate(() => document.getElementById('msg').classList.contains('err')), true, `${JSON.stringify(t)}: shown as an error`);
  }
  eq((await marksOf()).length, n0, 'no refusal plotted anything');
  eq(await page.inputValue('#coord'), '3 - 4', 'a refused pair stays in the box to fix');
  await page.fill('#coord', '');

  /* ── the tally, the stored record, a reload ── */
  const t = await page.evaluate(() => [...document.querySelectorAll('#tally .cb-team')].map(d => d.textContent));
  ok(/^1\. Team 1/.test(t[0]) && /^2\. Team 2/.test(t[1]), 'the tally by team');
  const rec = await stored();
  eq(Object.keys(rec).sort(), ['board', 'map', 'nameAtHit', 'seed', 'shots', 'size', 'step', 'teams', 'turn'], 'the stored record\'s fields');
  eq([rec.board, rec.size, rec.shots[0], rec.shots[1]], ['plane', 5, { x: 3, y: -4, by: 0, at: 1, result: 'miss' }, { x: -4, y: 3, by: 1, at: 0, result: 'hit' }], 'a stored plane shot: x and y');
  eq(await page.evaluate(() => Object.keys(localStorage).filter(k => !/^gvb-a11y/.test(k))), ['cb_game_v1'], 'one key');
  await page.reload();
  await page.waitForSelector('#shots [data-shot]');
  await settle(page, 300);
  eq([await page.evaluate(() => document.getElementById('boardSel').value), (await marksOf()).length], ['plane', 7], 'a reload brings the plane game back with its shots');
  eq(await page.evaluate(() => document.getElementById('mapLoading').textContent), '', 'and still no map line');

  /* ── switching boards with a game running asks first, and Undo brings the board back ── */
  page.__dialogs.length = 0;
  page.removeAllListeners('dialog');
  page.once('dialog', d => { page.__dialogs.push(d.message()); d.dismiss(); });
  await page.selectOption('#boardSel', 'map');
  await settle(page, 300);
  ok(page.__dialogs.length === 1 && /Switch to the map\?.*The 7 shots so far are cleared\./.test(page.__dialogs[0]), 'switching boards asks, naming the shots: ' + page.__dialogs[0]);
  eq([await page.evaluate(() => document.getElementById('boardSel').value), (await marksOf()).length], ['plane', 7], 'dismissed: the plane game is still running, all 7 shots');
  page.__dialogs.length = 0;
  page.once('dialog', d => { page.__dialogs.push(d.message()); d.dismiss(); });
  await page.selectOption('#sizeSel', '10');
  ok(page.__dialogs.length === 1 && /Start a new game on the −10 to 10 board\?/.test(page.__dialogs[0]), 'changing the size asks too');
  eq(await stored().then(r => [r.size, r.shots.length]), [5, 7], 'dismissed: nothing changed in storage');
  page.on('dialog', d => { page.__dialogs.push(d.message()); d.accept(); });
  await page.selectOption('#boardSel', 'map');
  await page.waitForSelector('#board .cb-land');
  await settle(page, 400);
  eq([await page.evaluate(() => document.getElementById('boardSel').value), (await marksOf()).length], ['map', 0], 'accepted: a map game, no shots');
  eq((await page.evaluate(readable)).match(PLANE_WORDS), null, 'and the map game says nothing of planes again');
  eq(await stored().then(r => Object.keys(r).sort()), ['map', 'nameAtHit', 'seed', 'shots', 'step', 'teams', 'turn'], 'its record is a map record again (no board field)');
  await page.click('#undoBtn');
  await page.waitForSelector('#board .cb-frame');
  await settle(page, 300);
  eq([await page.evaluate(() => document.getElementById('boardSel').value), (await marksOf()).length], ['plane', 7], 'Undo after the board change brings the plane game and its 7 shots back');
  eq(await page.evaluate(() => document.getElementById('mapLoading').textContent), '', 'with the plane\'s own screen');

  /* ── size 10, the stored record, and a call sheet ── */
  await page.selectOption('#sizeSel', '10');
  await settle(page, 300);
  eq(await page.evaluate(() => [document.querySelectorAll('#board .cb-node').length, document.getElementById('sizeSel').value]), [441, '10'], '-10..10: 441 points');
  await fire('(-10, 10)');
  await fire('(10, -10)');
  await fire('(11, 0)');
  ok(/^x = 11 is off this board: x and y each run from −10 to 10\.$/.test(await msg()), 'the 10 board names its own range');
  eq((await marksOf()).length, 2, 'the corners play');
  const corner = await page.evaluate(() => { const f = document.querySelector('#board .cb-frame'); const c = document.querySelector('#shots [data-shot="0"] circle:not(.cb-last)'); return [+c.getAttribute('cx') - +f.getAttribute('x'), +c.getAttribute('cy') - +f.getAttribute('y')]; });
  eq(corner, [40, 40], '(-10, 10) is the top left corner, a margin in from the frame');
  const calls = await page.evaluate(() => [...document.querySelectorAll('#calls li')].map(l => l.textContent));
  eq(calls.length, 20, 'the call sheet lists 20 points');
  ok(calls.every(c => /^\(−?\d+, −?\d+\)$/.test(c)), 'each is an ordered pair: ' + calls.slice(0, 4).join(' '));
  eq(new Set(calls).size, 20, 'all different');
  await page.fill('#seed', '77');
  await page.press('#seed', 'Tab');
  await settle(page, 100);
  const c77 = await page.evaluate(() => [...document.querySelectorAll('#calls li')].map(l => l.textContent));
  await page.fill('#seed', '78');
  await page.press('#seed', 'Tab');
  const c78 = await page.evaluate(() => [...document.querySelectorAll('#calls li')].map(l => l.textContent));
  await page.fill('#seed', '77');
  await page.press('#seed', 'Tab');
  eq(await page.evaluate(() => [...document.querySelectorAll('#calls li')].map(l => l.textContent)), c77, 'the same sheet number brings the same list');
  ok(JSON.stringify(c77) !== JSON.stringify(c78), 'another number, another list');
  ok(!MAP_WORDS.test(await page.textContent('#callNote')), 'the call sheet note says points, not a map');

  /* ── the fleet check, by points ── */
  await page.selectOption('#sizeSel', '5');
  await settle(page, 300);
  await page.click('summary:has-text("Check a team")');
  const eg = await page.textContent('#fleetEg');
  eq(eg, `(${MINUS}5, 2) to (${MINUS}1, 2)`, 'the example is a ship of 5 points');
  await page.fill('#fleetText', '(-5, 5) to (-1, 5)\n(-5, 3) to (-2, 3)\n(0, 0) to (0, -2)\n(2, 4) to (4, 4)\n(5, -5) to (5, -4)');
  await page.click('#fleetBtn');
  ok(/^This fleet follows the rules: ships of 5, 4, 3, 3 and 2 points, in straight rows or columns with no gaps, none sharing a point\.$/.test(await page.textContent('#fleetOut')), 'a good fleet: ' + await page.textContent('#fleetOut'));
  await page.fill('#fleetText', '(-5, 5) to (-1, 5)\n(-5, 3) to (-2, 3)\n(-1, 5) to (-1, 3)\n(2, 4) to (4, 4)\n(5, -5) to (5, -4)');
  await page.click('#fleetBtn');
  ok(/overlaps Ship 1 at \(−1, 5\)/.test(await page.textContent('#fleetOut')), 'an overlap is named by its point');
  await page.fill('#fleetText', '(-5, 5) to (-1, 9)');
  await page.click('#fleetBtn');
  ok(/Line 1: y = 9 is off this board/.test(await page.textContent('#fleetOut')), 'a ship off the board: refused with the range');
  eq((await page.textContent('#fleetOut')).match(MAP_WORDS), null, 'no map words in the fleet check');

  /* ── a damaged record, and an old map record ── */
  await open(page, { board: 'plane', size: 99, teams: 'nope', shots: [{ lat: 30, lon: -90, by: 0, at: 1 }, { x: 99, y: 0 }, { x: 1, y: 1, by: 0, at: 1, result: 'hit' }], turn: 'x' });
  eq(await page.evaluate(() => [document.getElementById('boardSel').value, document.getElementById('sizeSel').value, document.querySelectorAll('#shots [data-shot]').length]), ['plane', '5', 1], 'a damaged plane record: size back to -5..5, bad shots dropped, the good one kept');
  await open(page, { map: 'europe', step: 10, teams: ['A', 'B'], shots: [{ lat: 50, lon: 10, by: 0, at: 1, result: 'hit', place: 'Germany' }], turn: 1, seed: 5, nameAtHit: true });
  await page.waitForSelector('#board .cb-land');
  eq(await page.evaluate(() => [document.getElementById('boardSel').value, document.getElementById('mapSel').value, document.querySelectorAll('#shots [data-shot]').length, document.getElementById('nameAtHit').checked]), ['map', 'europe', 1, true], 'a saved map game opens as a map game');
  await open(page, { board: 'sphere', size: 10, map: 'asia', step: 15, teams: ['A', 'B'] });
  await page.waitForSelector('#board .cb-land');
  eq(await page.evaluate(() => [document.getElementById('boardSel').value, document.getElementById('mapSel').value]), ['map', 'asia'], 'an unknown board kind falls back to the map');
  await open(page, { board: 'plane', size: 10, map: 'africa', step: 10, teams: ['A', 'B'], shots: [{ x: 6, y: -7, by: 0, at: 1, result: 'miss' }] });
  await page.selectOption('#boardSel', 'map');
  await page.waitForSelector('#board .cb-land');
  eq(await page.evaluate(() => [document.getElementById('mapSel').value, document.getElementById('stepSel').value]), ['africa', '10'], 'switching a plane game back to the map keeps the map it had');

  /* ── print: the team boards and the call sheet, Letter and A4 at 0.4 in, one page each ── */
  await open(page, crowd(5, 3));
  const sheetText = [];
  for (const size of ['5', '10']) {
    await page.selectOption('#sizeSel', size);
    await settle(page, 300);
    for (const paper of ['letter', 'a4']) {
      await page.evaluate(([paper]) => window.PrintKit.setPage({ paper, orientation: 'portrait', margin: '0.4in' }), [paper]);
      for (const [btn, pages, label] of [['previewBoardsBtn', 3, 'team boards'], ['previewCallsBtn', 1, 'call sheet']]) {
        await page.click('#' + btn);
        await page.waitForSelector('dialog.pk-preview[data-pk-pages]', { timeout: 30000 });
        await settle(page, 150);
        const n = await page.evaluate(() => Number(document.querySelector('dialog.pk-preview').getAttribute('data-pk-pages')));
        eq(n, pages, `${size} ${paper}: the ${label} preview is ${pages} page${pages > 1 ? 's' : ''}`);
        const info = await page.evaluate(() => {
          // the preview lays the sheets out in its own frame
          const fdoc = document.querySelector('iframe.pk-preview-frame').contentDocument, fwin = fdoc.defaultView;
          const sheets = [...fdoc.querySelectorAll('.cb-sheet')];
          const ov = (a, b) => a.left < b.right - 0.5 && b.left < a.right - 0.5 && a.top < b.bottom - 0.5 && b.top < a.bottom - 0.5;
          const out = [];
          for (const sh of sheets) {
            const svg = sh.querySelector('svg.cb-plane');
            const labels = [...svg.querySelectorAll('.cb-axis')].filter(t => t.getAttribute('display') !== 'none');
            const boxes = labels.map(t => t.getBoundingClientRect());
            let touching = 0;
            boxes.forEach((a, i) => boxes.forEach((b, j) => { if (j > i && ov(a, b)) touching++; }));
            const bars = [...svg.querySelectorAll('.cb-axisline, .cb-arrow')].map(l => l.getBoundingClientRect());
            const onAxis = boxes.filter(b => bars.some(a => ov(b, a))).length;
            const svgBox = svg.getBoundingClientRect();
            const px = parseFloat(fwin.getComputedStyle(labels[0]).fontSize) * svgBox.width / svg.viewBox.baseVal.width;
            out.push({ touching, onAxis, shots: sh.querySelectorAll('[data-shot]').length, nums: labels.filter(t => /\d/.test(t.textContent)).length, text: sh.textContent, pt: px * 0.75,
              nodes: svg.querySelectorAll('.cb-node').length, w: Math.round(svgBox.width), h: Math.round(svgBox.height), rows: sh.querySelectorAll('tbody tr').length,
              inkColours: [...new Set([...sh.querySelectorAll('svg *')].flatMap(e => { const c = fwin.getComputedStyle(e); return [c.stroke, c.fill]; }))].filter(v => { const m = /^rgba?\((\d+), (\d+), (\d+)/.exec(v); return m && !(m[1] === m[2] && m[2] === m[3]); }).length });
          }
          return out;
        });
        for (const [i, s] of info.entries()) {
          eq([s.touching, s.onAxis, s.shots], [0, 0, 0], `${size} ${paper} ${label} sheet ${i + 1}: numbers apart from each other and the axes, no shots drawn`);
          ok(s.nums >= (size === '5' ? 22 : 15), `${size} ${paper} ${label}: the numbers are there (${s.nums})`);
          ok(s.pt >= 8, `${size} ${paper} ${label}: numbers at least 8 pt on paper (${s.pt.toFixed(1)})`);
          eq(s.nodes, size === '5' ? 121 : 441, `${size} ${paper} ${label}: every grid point is marked`);
          eq(s.inkColours, 0, `${size} ${paper} ${label}: the drawing is black, white and grey only`);
          ok(!MAP_WORDS.test(s.text), `${size} ${paper} ${label}: no map word on paper (${(s.text.match(MAP_WORDS) || [''])[0]})`);
          if (label === 'team boards') eq(s.rows, 15, `${size} ${paper} team board ${i + 1}: five ships and ten shot lines`);
          else eq(s.rows, 20, `${size} ${paper} call sheet: 20 lines`);
        }
        if (label === 'team boards') {
          ok(info[0].text.startsWith('Coordinates Battleship: Team 1') && /Team 2/.test(info[1].text) && /Team 3/.test(info[2].text), `${size} ${paper}: a page for each team, the first not empty`);
        }
        sheetText.push(info[0].text);
        await page.keyboard.press('Escape');
        await settle(page, 150);
        await page.emulateMedia({ media: 'print' });
        const pdf = await page.pdf({ preferCSSPageSize: true });
        await page.emulateMedia({ media: 'screen' });
        eq(pdfPages(pdf), pages, `${size} ${paper}: Chromium's PDF of the ${label} is ${pages} page${pages > 1 ? 's' : ''}`);
      }
    }
  }
  ok(/Put each ship on the grid points/.test(sheetText[0]) && /\(x, y\): across first/.test(sheetText[0]), 'the team board says what a point is');
  eq((await a11yScan(page)).length, 0, 'axe: nothing serious on the plane page after the previews');

  /* ── a11y and themes ── */
  await open(page, crowd(5));
  eq((await a11yScan(page)).length, 0, 'axe clean, light, 40 shots');
  await page.evaluate(() => localStorage.setItem('gvb-a11y-prefs', JSON.stringify({ theme: 'dark' })));
  await page.reload();
  await page.waitForSelector('#board .cb-frame');
  eq(await page.evaluate(() => document.documentElement.getAttribute('data-theme')), 'dark', 'dark theme on');
  eq((await a11yScan(page)).length, 0, 'axe clean, dark, 40 shots');
  eq(page.__blocked, [], 'nothing offsite requested');
  eq(page.__errs, [], 'no page errors');
  await page.context().close();

  /* ── 360 px: no sideways scroll, page and stage, both boards, under whatever font is in force ── */
  const narrow = await prepPage(browser, BASE, { width: 360, height: 740 });
  narrow.on('dialog', d => d.accept());
  for (const n of [5, 10]) {
    await open(narrow, crowd(n, 4));
    await settle(narrow, 300);
    const over = () => narrow.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    ok((await over()) <= 0, `${FONT}: ${n} board, no sideways scroll at 360 px (${await over()})`);
    await narrow.click('#fsBtn');
    await settle(narrow, 500);
    ok((await over()) <= 0, `${FONT}: ${n} board, nor on stage at 360 px (${await over()})`);
    await narrow.click('#fsBtn');
    await settle(narrow, 200);
  }
  await open(narrow, null);
  ok((await narrow.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)) <= 0, `${FONT}: the map game too, no sideways scroll at 360 px`);
  await narrow.context().close();

  /* ── the layout matrix: both sizes, 1280x720 and 1024x768, light and dark, the page and on stage; 40 shots with sunk ships ── */
  for (const [w, h] of [[1280, 720], [1024, 768]]) {
    for (const theme of ['light', 'dark']) {
      const p = await prepPage(browser, BASE, { width: w, height: h });
      p.on('dialog', d => d.accept());
      await p.goto(URL_PAGE);
      await p.evaluate(th => localStorage.setItem('gvb-a11y-prefs', JSON.stringify({ theme: th })), theme);
      for (const n of [5, 10]) {
        const rec = crowd(n, 4);
        rec.teams = ['The Blue Marlins of Room 204', 'Team Two', 'Fleet Three Has A Name That Is Long', 'The Fourth'];
        await open(p, rec);
        const tag = `${FONT} ${w}x${h} ${theme} ${n}`;
        // off stage: the page's own board
        let m = await p.evaluate(measureBoard);
        eq(m.touching, [], `${tag} page: no two labels or tags touch`);
        eq(m.onAxis, [], `${tag} page: no number or letter on an axis`);
        eq(m.overMark, [], `${tag} page: no number among the marks`);
        eq(m.numsInside, [], `${tag} page: the numbers stand outside the frame`);
        eq(m.clipped, 0, `${tag} page: nothing cut off by the drawing's edge`);
        ok(m.shownX.length >= (n === 5 ? 11 : 5) && m.shownY.length >= (n === 5 ? 11 : 5), `${tag} page: numbers shown (${m.shownX.length} x, ${m.shownY.length} y)`);
        if (n === 5) eq([m.shownX.length, m.shownY.length], [11, 11], `${tag} page: a number at every line on the -5..5 board`);
        let pf = await p.evaluate(pageFits);
        eq(pf.bad, [], `${tag} page: every control and card holds its text`);
        eq(pf.sideways, 0, `${tag} page: no sideways scroll`);
        eq(m.tagsOutside, [], `${tag} page: every tag inside the board`);
        // on stage
        await p.click('#fsBtn');
        await settle(p, 600);
        m = await p.evaluate(measureBoard);
        const fit = await p.evaluate(stageFits);
        eq(await p.evaluate(() => document.getElementById('playStage').classList.contains('is-fullscreen')), true, `${tag} stage: full screen on`);
        ok(m.minNum >= 23.9, `${tag} stage: numbers at least 24 px (${m.minNum.toFixed(1)})`);
        ok(m.minLabel >= 23.9, `${tag} stage: the axis letters at least 24 px (${m.minLabel.toFixed(1)})`);
        ok(m.minTag >= 23.9, `${tag} stage: shot tags at least 24 px (${m.minTag.toFixed(1)})`);
        eq(m.touching, [], `${tag} stage: no two labels or tags touch`);
        eq(m.onAxis, [], `${tag} stage: no number or letter on an axis`);
        eq(m.overMark, [], `${tag} stage: no number among the marks`);
        eq(m.numsInside, [], `${tag} stage: the numbers stand outside the frame`);
        eq(m.offscreen, 0, `${tag} stage: every label on the screen`);
        eq(m.clipped, 0, `${tag} stage: nothing cut off by the drawing's edge`);
        eq(m.tagsOutside, [], `${tag} stage: every tag inside the board`);
        ok(m.shownX.includes('0') && m.shownY.includes('0') && m.shownX.length >= 5 && m.shownY.length >= 5, `${tag} stage: 0 and at least five numbers on each edge (${m.shownX.join(' ')} / ${m.shownY.join(' ')})`);
        if (n === 5) ok(m.shownX.length >= 6 && m.shownY.length >= 6, `${tag} stage: the -5..5 numbers are every line or every second line (${m.shownX.length}, ${m.shownY.length})`);
        eq(fit.outside, [], `${tag} stage: every box is inside the window`);
        eq(fit.texts, [], `${tag} stage: every button, label and card holds its text`);
        ok(fit.scrollH <= 1 && fit.scrollW <= 1, `${tag} stage: the stage does not scroll (${fit.scrollW}, ${fit.scrollH})`);
        eq(fit.cover, [0, 0, w, h], `${tag} stage: the stage is the whole window`);
        ok(m.frame.w >= h * 0.6, `${tag} stage: the board is big (${Math.round(m.frame.w)} px wide, window ${h} high)`);
        // after a reveal: mark the last shot, fire one more, then the same checks
        await p.fill('#coord', '(1, 1)');
        await p.click('#fireBtn');
        await settle(p, 200);
        await p.click('#hitBtn');
        await settle(p, 300);
        m = await p.evaluate(measureBoard);
        const fit2 = await p.evaluate(stageFits);
        eq([m.touching, m.onAxis, m.overMark, m.offscreen, fit2.outside, fit2.texts], [[], [], [], 0, [], []], `${tag} stage, after another shot and its result: still all inside, nothing touching`);
        ok(fit2.scrollH <= 1 && fit2.scrollW <= 1, `${tag} stage, after another shot: no scrolling`);
        await p.click('#fsBtn');
        await settle(p, 300);
      }
      eq(p.__errs, [], `${FONT} ${w}x${h} ${theme}: no page errors`);
      await p.context().close();
    }
  }

  // the Operator's check (AI-478): small things after the board changes
  {
    const p = await prepPage(browser, BASE, { width: 1280, height: 720 });
    p.on('dialog', d => d.accept());
    await p.goto(URL_PAGE, { waitUntil: 'load' }); await settle(p, 900);
    await p.evaluate(() => { document.querySelectorAll('details').forEach(d => { d.open = true; }); });
    const val = id => p.evaluate(i => document.getElementById(i).textContent, id);
    const paper = () => p.evaluate(() => { window.dispatchEvent(new Event('beforeprint')); const t = document.getElementById('printArea').textContent; window.dispatchEvent(new Event('afterprint')); return t; });
    await p.check('#nameAtHit');
    await p.fill('#fleetText', '(5,-5)'); await p.click('#fleetBtn'); await settle(p, 100);
    ok((await val('fleetOut')).length > 0, 'the map judges the fleet text');
    await p.click('#previewBoardsBtn'); await settle(p, 400); await p.keyboard.press('Escape'); await settle(p, 300);
    await p.selectOption('#boardSel', 'plane'); await settle(p, 500);
    eq(await val('fleetOut'), '', 'a fleet verdict given for the map is gone on the plane');
    ok(/Coordinate plane/.test(await paper()), 'the browser\'s own print, after a preview of the map boards, prints the plane that is on the page now');
    await p.fill('#fleetText', '(5,-5)'); await p.click('#fleetBtn'); await settle(p, 100);
    ok(/one ship, of 1 point[;.]/.test(await val('fleetOut')), `a one-point ship is "1 point" (${await val('fleetOut')})`);
    await p.evaluate(() => { const b = [...document.querySelectorAll('button')].find(x => /full screen/i.test(x.textContent)); b.click(); }); await settle(p, 700);
    eq(await p.evaluate(() => getComputedStyle(document.getElementById('cbNotes')).visibility), 'hidden', 'on stage the box for crowded shots is not drawn while it is empty');
    await p.keyboard.press('Escape'); await settle(p, 400);
    await p.selectOption('#boardSel', 'map'); await settle(p, 900);
    ok(await p.isChecked('#nameAtHit'), '"Name the country at a hit" is as it was before the plane');
    await p.context().close();
  }
} catch (err) {
  failed++;
  console.log('  FAIL threw: ' + (err && err.stack || err));
} finally {
  await browser.close();
  server.close();
}
console.log(`smoke-coord-battleship-plane (${FONT}): ${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
