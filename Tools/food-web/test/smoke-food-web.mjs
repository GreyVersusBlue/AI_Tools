// smoke-food-web.mjs — 141 Food Web in a real browser (S09 part 1, AI-235).
//
//   node Tools/food-web/test/smoke-food-web.mjs   (npm run test:food-web-smoke)
//
// What it holds, in the spec's words for part 1 (the model, the Ocean web, remove and ripple): removing krill by keyboard
// only produces the ripple sentences; no markup string carries a species name. And beyond them: the page opens with the
// nine Ocean species in rows by level, producers at the bottom, with one arrow per feeding link pointing from the food up
// to the eater; Tab goes through the species in level order; Enter and a press take a species out and put it back; a drag
// or the arrow keys (20 px) slide a tag along its row without taking it out; Step shows one round at a time and the
// readouts and badges follow the model; Play at 1x plays the rounds about 1.2 s apart and stops when the ripple settles;
// under reduced motion the page opens paused and Play shows every round at once, Step one at a time; the Ocean predict
// question veils the picture and the readouts and its reveal takes krill out; the snapshot is the whole stage;
// fullscreen. THE LAYOUT, FOR EVERY STATE THE PAGE CAN SHOW (each species taken out alone, at every round, and every
// status painted on every tag, so the longest badge is measured on every tag): at 1280x720, 1920x1080 and 1024x768, every
// SVG text is inside the picture and none overlap; each tag's name and badge are inside its box; tags stay inside their
// row and clear of the "Level N" labels and of each other; no arrow crosses a tag it does not join; the side column's
// text is inside the column; at 1280x720 the side readouts and ripple list are 24 px or more and every stage text is 18
// logical px or more. At 360 px wide the page does not scroll sideways. Run it once more with FONTCONFIG_FILE pointing at
// a DejaVu-only fonts.conf (as CI renders). Axe clean in both themes; nothing stored; nothing offsite. Exits 1 on failure.
//
// Part 2 (AI-263): the Web picker opens the Pond and Forest webs with their species in level order and every link drawn food
// to eater; an arrow that skips a row is routed through the gaps and crosses no tag; "Producers" names level 1; the species
// names are 24 px or more as drawn at 1280x720 (they were 20.8); the Energy pyramid tab (a real tablist, arrow keys between
// the tabs) draws a bar per level whose text is WebModel.kcal(WebModel.pyramid()) at every efficiency and at many energies,
// read off the page; the Forest hawk and the 10,000 kcal predict questions; and the whole layout sweep is run for all three
// webs and the pyramid.
//
// Part 3 (AI-286) changed two things this suite held: the Web picker has a fourth choice, Build my own, and the Pond web
// asks a question of its own (the energy question is asked from the Energy pyramid tab). The rest of part 3 is held by
// smoke-food-web-build.mjs.
//
// Port 9194.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { serve, launch, prepPage, settle, a11yScan } from '../../board-check/harness.mjs';

const PORT = 9194;
const BASE = `http://127.0.0.1:${PORT}`;
const URL_PAGE = BASE + '/Tools/141-food-web.html';
const site = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');

let passed = 0, failed = 0;
const ok = (cond, label) => {
  if (cond) { passed++; return true; }
  failed++; console.log('  FAIL ' + label); return false;
};
const eq = (a, b, label) => ok(JSON.stringify(a) === JSON.stringify(b), `${label} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);

const VIEWS = [[1280, 720], [1920, 1080], [1024, 768]];
const OCEAN = ['phytoplankton', 'zooplankton', 'krill', 'herring', 'squid', 'blue-whale', 'tuna', 'seal', 'orca'];
const POND = ['algae', 'pondweed', 'water-flea', 'snail', 'tadpole', 'minnow', 'dragonfly-nymph', 'frog', 'bass', 'heron'];
const FOREST = ['oak', 'grass', 'berry-bush', 'caterpillar', 'rabbit', 'deer', 'mouse', 'songbird', 'snake', 'fox', 'hawk'];
const WEBS = { ocean: OCEAN, pond: POND, forest: FOREST };

/* no markup string anywhere in the page's own script or its files */
{
  const files = ['Tools/141-food-web.html', 'Tools/food-web/fw-model.js', 'Tools/food-web/fw-webs.js', 'Tools/food-web/fw-icons.js'];
  const hits = files.filter(f => /innerHTML|outerHTML|insertAdjacentHTML|document\.write|srcdoc/.test(fs.readFileSync(path.join(site, f), 'utf8')));
  eq(hits, [], 'no innerHTML, insertAdjacentHTML or document.write in the page or its files (names go in by textContent)');
}

/* measured layout of whatever the page shows now */
function measure() {
  const svg = document.getElementById('svg'), sr = svg.getBoundingClientRect(), k = sr.width / 900;
  const out = [];
  const inside = (a, b, pad) => a.left >= b.left - pad && a.right <= b.right + pad && a.top >= b.top - pad && a.bottom <= b.bottom + pad;
  const hit = (a, b) => a.left < b.right - 0.5 && a.right > b.left + 0.5 && a.top < b.bottom - 0.5 && a.bottom > b.top + 0.5;
  const texts = [...svg.querySelectorAll('text')].filter(t => t.getBoundingClientRect().width > 0).map(t => ({ s: t.textContent, r: t.getBoundingClientRect(), px: parseFloat(getComputedStyle(t).fontSize), drawn: parseFloat(getComputedStyle(t).fontSize) * k, tag: t.closest('.fw-tag') }));
  texts.forEach(t => { if (!inside(t.r, sr, 0.5)) out.push('outside the picture: ' + t.s); });
  for (let i = 0; i < texts.length; i++) for (let j = i + 1; j < texts.length; j++) if (hit(texts[i].r, texts[j].r)) out.push('overlap: ' + texts[i].s + ' / ' + texts[j].s);
  const tags = [...svg.querySelectorAll('.fw-tag')].map(g => ({ id: g.dataset.id, g, r: g.querySelector('.fw-box').getBoundingClientRect() }));
  tags.forEach(t => {
    t.g.querySelectorAll('text').forEach(x => { if (!inside(x.getBoundingClientRect(), t.r, -1)) out.push('text outside its tag: ' + t.id + ' "' + x.textContent + '"'); });
    const b = t.g.querySelector('.fw-badge-box');
    if (b && !inside(b.getBoundingClientRect(), t.r, -1)) out.push('badge outside its tag: ' + t.id);
    const ic = t.g.querySelector('.fw-art').getBoundingClientRect();
    if (!inside(ic, t.r, -1)) out.push('drawing outside its tag: ' + t.id);
    const nm = t.g.querySelector('.fw-name').getBoundingClientRect();
    if (hit(ic, nm)) out.push('drawing on the name: ' + t.id);
  });
  for (let i = 0; i < tags.length; i++) for (let j = i + 1; j < tags.length; j++) if (hit(tags[i].r, tags[j].r)) out.push('tags overlap: ' + tags[i].id + ' / ' + tags[j].id);
  const lanes = [...svg.querySelectorAll('.fw-lane')].map(t => t.getBoundingClientRect());
  tags.forEach(t => lanes.forEach(l => { if (hit(t.r, l)) out.push('tag on a Level label: ' + t.id); }));
  const bands = window.fw.geometry;
  tags.forEach(t => {
    const lvl = window.WebModel.levels(window.fw.web())[t.id], rows = window.WebModel.byLevel(window.fw.web()).length;
    const h = (bands.Y1 - bands.Y0) / rows, top = sr.top + (bands.Y0 + (rows - lvl) * h) * k, bot = top + h * k;
    if (t.r.top < top - 0.5 || t.r.bottom > bot + 0.5) out.push('tag outside its row: ' + t.id);
    if (t.r.right > sr.left + 860 * k) out.push('tag past the right margin: ' + t.id);
  });
  /* every arrow: from the food's top edge to the eater's bottom edge, crossing no other tag on any of its segments */
  const lines = [...svg.querySelectorAll('polypolyline.fw-arrow[data-from]')].filter(l => { const r = l.getBoundingClientRect(); return r.width > 0 || r.height > 0; });
  lines.forEach(l => {
    const P = (x, y) => ({ x: sr.left + x * k, y: sr.top + y * k });   /* the arrows' group has no transform */
    const pts = l.getAttribute('points').trim().split(/\s+/).map(p => P(...p.split(',').map(Number)));
    const a = pts[0], b = pts[pts.length - 1];
    const from = tags.find(t => t.id === l.dataset.from), to = tags.find(t => t.id === l.dataset.to);
    if (Math.abs(a.y - from.r.top) > 1.5 || a.x < from.r.left - 1 || a.x > from.r.right + 1) out.push('arrow does not leave the top of its food: ' + l.dataset.from + ' > ' + l.dataset.to);
    if (b.y < to.r.bottom - 1 || b.y > to.r.bottom + 16 * k || b.x < to.r.left - 12 || b.x > to.r.right + 12) out.push('arrow does not reach the bottom of its eater: ' + l.dataset.from + ' > ' + l.dataset.to);
    for (let i = 0; i + 1 < pts.length; i++) {
      for (let s = 0; s <= 1.0001; s += 0.02) {
        const x = pts[i].x + (pts[i + 1].x - pts[i].x) * s, y = pts[i].y + (pts[i + 1].y - pts[i].y) * s;
        const end = (i === 0 && s < 0.04) || (i === pts.length - 2 && s > 0.96);
        tags.forEach(t => {
          const own = t === from || t === to;
          if (own && end) return;
          const m = own ? 1 : 0;   /* another tag: not even its edge; its own two: only at the ends */
          if (x > t.r.left + m && x < t.r.right - m && y > t.r.top + m && y < t.r.bottom - m) out.push('arrow ' + l.dataset.from + ' > ' + l.dataset.to + (own ? ' runs through ' : ' crosses ') + t.id);
        });
      }
    }
  });
  /* the side column */
  const side = document.getElementById('panel'), pr = side.getBoundingClientRect();
  if (side.scrollWidth > side.clientWidth + 1) out.push('the side column scrolls sideways');
  const walker = document.createTreeWalker(side, NodeFilter.SHOW_TEXT);
  for (let n; (n = walker.nextNode());) {
    const e = n.parentElement;
    if (!n.textContent.trim() || e.closest('[hidden]') || e.closest('.sim-sr')) continue;
    const range = document.createRange(); range.selectNodeContents(n);
    for (const r of range.getClientRects()) if (r.width && !inside(r, pr, 0.5)) { out.push('side text outside the column: ' + n.textContent.trim().slice(0, 30)); break; }
  }
  const sideBig = [...document.querySelectorAll('#outs dt, #outs dd, #rounds li, #roundsEmpty, #roundsTitle')].filter(e => !e.closest('[hidden]')).map(e => parseFloat(getComputedStyle(e).fontSize));
  return { out: [...new Set(out)], sizes: texts.map(t => ({ s: t.s, px: t.px, drawn: t.drawn })), sideBig, k };
}

const server = await serve(PORT);
const browser = await launch();
try {
  const page = await prepPage(browser, BASE, { width: 1920, height: 1080 });
  await page.goto(URL_PAGE);
  await settle(page, 300);
  const readout = id => page.textContent(`[data-sim-readout="${id}"] [data-sim-part="value"]`);
  const fwS = () => page.evaluate(() => JSON.parse(JSON.stringify(window.fw.state)));
  const badges = () => page.evaluate(() => Object.fromEntries([...document.querySelectorAll('.fw-tag')].map(g => [g.dataset.id, g.querySelector('.fw-badge-text') ? g.querySelector('.fw-badge-text').textContent : ''])));
  const roundsText = () => page.evaluate(() => [...document.querySelectorAll('#rounds > li')].map(li => [li.querySelector('.fw-round-head').textContent, ...[...li.querySelectorAll('ul li')].map(x => x.textContent)]));

  /* ── opens: the Ocean web, rows by level, arrows food to eater ── */
  eq(await page.evaluate(() => window.loop.running), false, 'opens paused');
  eq(await page.evaluate(() => [...document.querySelectorAll('.fw-tag')].map(g => g.dataset.id)), OCEAN, 'nine Ocean species, in level order (the Tab order)');
  eq(await page.evaluate(() => [...document.querySelectorAll('.fw-tag .fw-name')].map(t => t.textContent)), ['Phytoplankton', 'Zooplankton', 'Krill', 'Herring', 'Squid', 'Blue whale', 'Tuna', 'Seal', 'Orca'], 'their names');
  eq(await page.evaluate(() => [...document.querySelectorAll('.fw-lane')].map(t => t.textContent)), ['Level 1', 'Producers', 'Level 2', 'Level 3', 'Level 4', 'Level 5'], 'five rows, labelled by level, level 1 named Producers');
  const rowsY = await page.evaluate(() => Object.fromEntries([...document.querySelectorAll('.fw-tag')].map(g => [g.dataset.id, Math.round(g.getBoundingClientRect().top)])));
  ok(rowsY.phytoplankton > rowsY.krill && rowsY.krill > rowsY['blue-whale'] && rowsY['blue-whale'] > rowsY.seal && rowsY.seal > rowsY.orca, 'producers at the bottom, the orca at the top: ' + JSON.stringify(rowsY));
  eq(rowsY.zooplankton, rowsY.krill, 'zooplankton and krill share level 2');
  const arrows = await page.evaluate(() => [...document.querySelectorAll('polyline.fw-arrow[data-from]')].map(l => l.dataset.from + '>' + l.dataset.to).sort());
  eq(arrows, ['herring>seal', 'herring>tuna', 'krill>blue-whale', 'krill>herring', 'krill>squid', 'phytoplankton>krill', 'phytoplankton>zooplankton', 'seal>orca', 'squid>seal', 'squid>tuna', 'tuna>orca', 'zooplankton>herring', 'zooplankton>squid'], 'one arrow per feeding link, from the food to the eater');
  ok(await page.evaluate(() => [...document.querySelectorAll('path.fw-head[data-from]')].every(h => {
    const line = document.querySelector(`polyline.fw-arrow[data-from="${h.dataset.from}"][data-to="${h.dataset.to}"]`);
    const tip = h.getAttribute('d').match(/^M([\d.]+) ([\d.]+)/).map(Number);
    return tip[2] < +line.getAttribute('points').split(/[ ,]/)[1];    /* the head is up at the eater, not down at the food */
  })), 'every arrowhead is at the eater\'s end (energy moves up to the eater)');
  eq(await page.textContent('#legendText'), 'Arrows show energy moving to the eater', 'the legend says which way the arrows go');
  ok(/Decomposers/.test(await page.textContent('#decompText')), 'the decomposers bar is under the web');
  eq([await readout('count'), await readout('selected'), await readout('removed'), await readout('round')], ['9', 'none', 'none', 'Nothing taken out'], 'the readouts at the start');
  eq(await page.evaluate(() => document.getElementById('svg').getAttribute('aria-label')), 'Ocean food web, 9 species. Nothing has been taken out.', 'the picture describes itself');

  /* ── keyboard only: Tab through the species in level order, take krill out, Step the ripple ── */
  await page.focus('#full');
  const order = [];
  for (let i = 0; i < 9; i++) { await page.keyboard.press('Tab'); order.push(await page.evaluate(() => document.activeElement.dataset.id || document.activeElement.id)); }
  eq(order, OCEAN, 'Tab goes through the species in level order, producers first');
  eq(await page.getAttribute('[data-id="krill"]', 'role'), 'slider', 'a tag is a slider along its row');
  ok(/Krill, level 2\. eats phytoplankton\. Enter takes it out or puts it back\./.test(await page.getAttribute('[data-id="krill"]', 'aria-valuetext')), 'and says its level, what it eats and that Enter takes it out: ' + await page.getAttribute('[data-id="krill"]', 'aria-valuetext'));
  for (let i = 0; i < 6; i++) await page.keyboard.press('Shift+Tab');
  eq(await page.evaluate(() => document.activeElement.dataset.id), 'krill', 'back to krill');
  eq(await readout('selected'), 'Krill, level 2', 'focusing a species selects it: its level shows');
  await page.keyboard.press('Enter');
  eq((await fwS()).removed, ['krill'], 'Enter takes krill out');
  ok(/Krill taken out of the web/.test(await page.evaluate(() => window.live.last())), 'and says so');
  eq((await badges()).krill, 'Removed', 'krill\'s badge says Removed');
  ok(await page.evaluate(() => document.querySelector('[data-id="krill"]').classList.contains('fw-removed') && !!document.querySelector('[data-id="krill"] .fw-glyph')), 'with an X, not colour alone');
  eq(await page.evaluate(() => [...document.querySelectorAll('polyline.fw-arrow-off')].map(l => l.dataset.from + '>' + l.dataset.to).sort()), ['krill>blue-whale', 'krill>herring', 'krill>squid', 'phytoplankton>krill'], 'krill\'s arrows fade to dashes');
  eq(await readout('removed'), 'Krill', 'the readout names it');
  eq(await readout('round'), 'Round 0 of 3', 'a ripple of 3 rounds is waiting');
  const want = await page.evaluate(() => window.WebModel.sentences(window.fw.web(), window.WebModel.ripple(window.fw.web(), ['krill'])));
  /* to the Step button and press it, keys only */
  for (let i = 0; i < 20 && (await page.evaluate(() => document.activeElement.id)) !== 'step'; i++) await page.keyboard.press('Shift+Tab');
  eq(await page.evaluate(() => document.activeElement.id), 'step', 'Shift+Tab reaches Step');
  await page.keyboard.press('Enter');
  eq(await roundsText(), [['Round 1', ...want[0]]], 'Step 1: round 1\'s sentences');
  ok(await page.evaluate(() => window.live.last()).then(t => t.startsWith('Round 1 of 3. Phytoplankton may increase')), 'and they are read out');
  eq(await badges(), { phytoplankton: 'may increase', zooplankton: '', krill: 'Removed', herring: 'may decrease', squid: 'may decrease', 'blue-whale': 'may disappear', tuna: '', seal: '', orca: '' }, 'round 1 badges');
  await page.keyboard.press('Enter');
  await page.keyboard.press('Enter');
  eq(await roundsText(), [['Round 1', ...want[0]], ['Round 2', ...want[1]], ['Round 3', ...want[2]]], 'Step 3: all three rounds');
  ok(want.flat().includes('Blue whale may disappear: its only food, krill, is gone.'), 'blue whale may disappear: its only food is gone');
  eq(await badges(), { phytoplankton: 'may increase', zooplankton: 'may increase', krill: 'Removed', herring: 'may decrease', squid: 'may decrease', 'blue-whale': 'may disappear', tuna: 'may decrease', seal: 'may decrease', orca: 'may decrease' }, 'the final badges are the model\'s');
  ok(/The ripple has settled/.test(await page.evaluate(() => window.live.last())), 'the last round says the ripple has settled');
  eq(await readout('round'), 'Round 3 of 3', 'round 3 of 3');
  await page.keyboard.press('Enter');
  eq((await fwS()).shown, 3, 'Step past the end stays at round 3');
  ok(/settled after 3 rounds/.test(await page.evaluate(() => window.live.last())), 'and says it has settled');
  ok(/Blue whale may disappear\./.test(await page.evaluate(() => document.getElementById('svg').getAttribute('aria-label'))), 'the picture\'s description follows');

  /* Enter again on krill puts it back */
  await page.focus('[data-id="krill"]');
  await page.keyboard.press('Enter');
  eq([(await fwS()).removed, (await fwS()).shown, await readout('removed')], [[], 0, 'none'], 'Enter again puts krill back and clears the ripple');
  ok(await page.evaluate(() => document.getElementById('rounds').hidden), 'the ripple list empties');

  /* ── the arrow keys slide a tag 20 px; a press takes it out; a drag slides it without taking it out ── */
  const cx = () => page.evaluate(() => window.fw.state.cx['blue-whale']);
  const x0 = await cx();
  await page.focus('[data-id="blue-whale"]');
  await page.keyboard.press('ArrowLeft');
  eq(Math.round((x0 - await cx()) * 10) / 10, 20, 'Left slides the blue whale 20 px along its row');
  eq((await fwS()).removed, [], 'and takes nothing out');
  await page.keyboard.press('ArrowUp');
  eq(Math.round((await cx() - x0) * 10) / 10, 0, 'Up slides it back (the slider convention)');
  for (let i = 0; i < 30; i++) await page.keyboard.press('ArrowRight');
  const right = await page.evaluate(() => { const r = document.querySelector('[data-id="blue-whale"] .fw-box').getBoundingClientRect(), s = document.getElementById('svg').getBoundingClientRect(); return (r.right - s.left) / (s.width / 900); });
  ok(right <= 857, 'it stops at the end of its row: ' + right.toFixed(1));
  const sq = await page.evaluate(() => { const r = document.querySelector('[data-id="squid"] .fw-box').getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; });
  await page.mouse.click(sq.x, sq.y);
  eq((await fwS()).removed, ['squid'], 'a press on squid takes it out');
  await page.mouse.click(sq.x, sq.y);
  eq((await fwS()).removed, [], 'a second press puts it back');
  const s0 = await page.evaluate(() => window.fw.state.cx.squid);
  await page.mouse.move(sq.x, sq.y);
  await page.mouse.down();
  await page.mouse.move(sq.x - 40, sq.y + 30, { steps: 5 });
  await page.mouse.up();
  const s1 = await page.evaluate(() => window.fw.state.cx.squid);
  ok(s1 < s0 - 20, 'dragging squid left slides it along its row: ' + s0.toFixed(1) + ' to ' + s1.toFixed(1));
  eq((await fwS()).removed, [], 'and takes nothing out');
  /* part 3 (AI-286): the tags are taller (84), so this compares the tag's centre with where it was, not its top */
  ok(Math.abs(await page.evaluate(() => { const r = document.querySelector('[data-id="squid"] .fw-box').getBoundingClientRect(); return r.top + r.height / 2; }) - sq.y) < 2, 'it stays in its row (the drag is sideways only)');

  /* ── Play at 1x: a round each 1.2 s, then it stops ── */
  await page.evaluate(() => window.fw.setRemoved(['krill']));
  const t0 = Date.now();
  await page.click('#play');
  eq(await page.textContent('#play'), 'Pause', 'Play becomes Pause');
  await page.waitForFunction(() => window.fw.state.shown >= 1, null, { timeout: 5000 });
  const first = Date.now() - t0;
  await page.waitForFunction(() => !window.loop.running, null, { timeout: 10000 });
  const all = Date.now() - t0;
  eq((await fwS()).shown, 3, 'Play shows all three rounds and stops');
  ok(first >= 1000 && first < 2400 && all >= 3300 && all < 6000, `about 1.2 s a round (first ${first} ms, all three ${all} ms)`);
  eq(await page.textContent('#play'), 'Play ripple', 'and the button says Play ripple again');
  ok(/Round 3 of 3\..*The ripple has settled/.test(await page.evaluate(() => window.live.last())), 'the end is read out');
  await page.click('#reset');
  eq([(await fwS()).removed, (await fwS()).shown], [[], 0], 'Reset web puts every species back');
  await page.click('#play');
  eq(await page.evaluate(() => window.loop.running), false, 'Play with nothing taken out starts nothing');
  ok(/Take a species out first/.test(await page.evaluate(() => window.live.last())), 'and says what to do');

  /* ── the prediction ── */
  await page.click('#ask');
  ok(await page.evaluate(() => ['svg', 'outs', 'roundsWrap'].every(id => (id === 'outs' ? window.outs.el : document.getElementById(id)).classList.contains('sim-veiled'))), 'the question veils the picture, the readouts and the ripple list');
  ok(/Krill disappear/.test(await page.evaluate(() => window.gate.el.textContent)), 'and asks the krill question');
  await page.evaluate(() => { window.gate.choose('blue-whale'); window.gate.reveal(); });
  eq([(await fwS()).removed, (await fwS()).shown], [['krill'], 3], 'the reveal takes krill out and shows the whole ripple');
  eq((await badges())['blue-whale'], 'may disappear', 'the blue whale may disappear');
  ok(/only food/.test(await page.evaluate(() => window.gate.el.textContent)), 'with the explanation');
  await page.evaluate(() => window.gate.close());

  /* ── part 2: the Web picker, the Pond and Forest webs ── */
  /* part 3 (AI-286) added a fourth choice, Build my own, held by smoke-food-web-build.mjs */
  eq(await page.evaluate(() => [...document.querySelectorAll('#webSel option')].map(o => o.value + ':' + o.textContent)), ['ocean:Ocean', 'pond:Pond', 'forest:Forest', 'custom:Build my own'], 'the Web picker lists the three webs, then Build my own');
  eq(await page.evaluate(() => document.querySelector('label[for="webSel"]').textContent), 'Web', 'and is labelled');
  for (const [id, ids] of Object.entries(WEBS)) {
    await page.selectOption('#webSel', id);
    await settle(page, 100);
    eq(await page.evaluate(() => [...document.querySelectorAll('.fw-tag')].map(g => g.dataset.id)), ids, `${id}: the species, in level order (the Tab order)`);
    const want = await page.evaluate(() => window.fw.web().species.flatMap(s => s.eats.map(f => f + '>' + s.id)).sort());
    eq(await page.evaluate(() => [...document.querySelectorAll('polyline.fw-arrow[data-from]')].map(l => l.dataset.from + '>' + l.dataset.to).sort()), want, `${id}: one arrow per feeding link`);
    ok(await page.evaluate(() => [...document.querySelectorAll('path.fw-head[data-from]')].every(h => {
      const line = document.querySelector(`polyline.fw-arrow[data-from="${h.dataset.from}"][data-to="${h.dataset.to}"]`);
      return +h.getAttribute('d').match(/^M([\d.]+) ([\d.]+)/)[2] < +line.getAttribute('points').split(/[ ,]/)[1];
    })), `${id}: every arrowhead is at the eater's end`);
    eq(await page.textContent('#producersLabel'), 'Producers', `${id}: level 1 is labelled Producers`);
    eq([await readout('count'), await readout('removed')], [String(ids.length), 'none'], `${id}: the readouts`);
    ok(new RegExp('^' + (id[0].toUpperCase() + id.slice(1)) + ' food web, ' + ids.length + ' species\\.').test(await page.evaluate(() => document.getElementById('svg').getAttribute('aria-label'))), `${id}: the picture says which web`);
  }
  {
    /* a link that skips rows is drawn through the gaps: the fox eats the berry bush, two rows down */
    await page.selectOption('#webSel', 'forest');
    const pts = await page.evaluate(() => document.querySelector('polyline.fw-arrow[data-from="berry-bush"][data-to="fox"]').getAttribute('points').split(' ').length);
    ok(pts >= 6, 'the berry bush to fox arrow bends through the two rows between (' + pts + ' points)');
    const m = await page.evaluate(measure);
    eq(m.out, [], 'Forest at 1920x1080: no arrow crosses a tag, nothing overlaps');
    await page.focus('[data-id="hawk"]');
    await page.keyboard.press('Enter');
    for (let i = 0; i < 20 && (await page.evaluate(() => document.activeElement.id)) !== 'step'; i++) await page.keyboard.press('Shift+Tab');
    await page.keyboard.press('Enter');
    ok((await roundsText())[0].includes('Snake may increase: hawk, which ate it, is gone.'), 'Forest, hawk out by keyboard: "Snake may increase: hawk, which ate it, is gone."');
    eq((await badges()).snake, 'may increase', 'the snake\'s badge');
    await page.selectOption('#webSel', 'pond');
    eq([(await fwS()).removed, (await fwS()).shown], [[], 0], 'changing the web clears what was taken out');
    ok(/^Pond food web, 10 species/.test(await page.evaluate(() => window.live.last())), 'and says which web is showing');
  }

  /* ── part 2: the Energy pyramid tab ── */
  eq(await page.evaluate(() => [document.querySelector('[role="tablist"]').getAttribute('aria-label'), ...[...document.querySelectorAll('[role="tab"]')].map(t => t.textContent + ':' + t.getAttribute('aria-selected'))]), ['View', 'Web:true', 'Energy pyramid:false'], 'two tabs, Web selected');
  await page.focus('#tabWeb');
  await page.keyboard.press('ArrowRight');
  eq(await page.evaluate(() => [window.fw.state.view, document.activeElement.id, document.getElementById('tabPyr').getAttribute('aria-selected')]), ['pyramid', 'tabPyr', 'true'], 'Right arrow moves to the Energy pyramid tab and shows it');
  ok(await page.evaluate(() => document.getElementById('webView').getAttribute('display') === 'none' && !document.getElementById('pyrControls').hidden && document.getElementById('roundsWrap').hidden), 'the web is hidden, the sliders shown, the ripple list hidden');
  eq(await page.evaluate(() => [document.getElementById('play').disabled, document.getElementById('step').disabled]), [true, true], 'Play and Step are off on the pyramid');
  const pyrText = () => page.evaluate(() => [...document.querySelectorAll('.fw-pyr-kcal')].map(t => t.textContent));
  eq(await pyrText(), ['10,000 kcal', '1,000 kcal', '100 kcal', '10 kcal', '1 kcal'], 'at 10 percent from 10,000 kcal: 10,000 / 1,000 / 100 / 10 / 1');
  eq(await page.evaluate(() => [...document.querySelectorAll('.fw-pyr-level')].map(t => t.textContent)), ['Level 1 · producers', 'Level 2', 'Level 3', 'Level 4', 'Level 5'], 'a bar per level, producers at the bottom');
  const barY = await page.evaluate(() => [...document.querySelectorAll('.fw-bar')].map(b => [+b.getAttribute('y'), +b.getAttribute('width')]));
  ok(barY.every((b, i) => !i || (b[0] < barY[i - 1][0] && b[1] < barY[i - 1][1])), 'each level\'s bar is above and narrower than the one below');
  eq([await page.textContent('#heat1'), await page.textContent('#heat2')], ['Most energy is lost as heat at each step;', 'that is why food chains are short.'], 'the heat sentence');
  ok(/Energy pyramid for the pond food web at 10 percent a step: Level 1, producers 10,000 kcal; Level 2 1,000 kcal/.test(await page.evaluate(() => document.getElementById('svg').getAttribute('aria-label'))), 'the picture describes the pyramid');
  /* every efficiency, and a spread of energies, read off the page against the model */
  const wrongPyr = await page.evaluate(() => {
    const bad = [];
    for (const e1 of [1000, 2000, 7000, 10000, 33000, 50000, 99000, 100000]) for (let eff = 5; eff <= 20; eff++) {
      window.pyrPanel.set('e1', e1); window.pyrPanel.set('eff', eff);
      const got = [...document.querySelectorAll('.fw-pyr-kcal')].map(t => t.textContent);
      const want = window.WebModel.pyramid(e1, eff, 5).map(v => window.WebModel.kcal(v) + ' kcal');
      if (JSON.stringify(got) !== JSON.stringify(want)) bad.push(e1 + '@' + eff + ': ' + got.join('/'));
      if (document.getElementById('pyrRule').textContent !== 'Each level gets ' + eff + '% of the level below') bad.push('rule at ' + eff);
    }
    return bad;
  });
  eq(wrongPyr.slice(0, 4), [], 'the bars\' numbers are the model\'s at every efficiency 5 to 20 and eight energies');
  await page.evaluate(() => { window.pyrPanel.set('e1', 1000); window.pyrPanel.set('eff', 5); });
  eq(await pyrText(), ['1,000 kcal', '50 kcal', '2.5 kcal', '0.125 kcal', '0.00625 kcal'], 'the smallest setting, written exactly');
  /* the sliders by keyboard */
  await page.focus('[data-sim-control="eff"] input');
  await page.keyboard.press('ArrowRight');
  eq(await page.evaluate(() => window.fw.state.eff), 6, 'the efficiency slider moves by 1 with the arrow keys');
  eq(await page.evaluate(() => document.querySelector('[data-sim-control="e1"] input').getAttribute('aria-valuetext')), '1,000 kcal', 'the energy slider says its value with grouping');
  await page.evaluate(() => { window.pyrPanel.set('e1', 10000); window.pyrPanel.set('eff', 10); });
  await page.keyboard.press('Home');
  await page.focus('#tabPyr');
  await page.keyboard.press('ArrowLeft');
  eq(await page.evaluate(() => [window.fw.state.view, document.activeElement.id]), ['web', 'tabWeb'], 'Left arrow goes back to the Web tab');
  ok(await page.evaluate(() => !document.getElementById('webView').getAttribute('display') && document.getElementById('pyrControls').hidden), 'the web is back');

  /* ── part 2: the Forest and energy predict questions ── */
  /* part 3 (AI-286): the Pond web has a question of its own now (smoke-food-web-build.mjs), so the energy question is
     reached from the Energy pyramid tab, which asks it on any web */
  await page.evaluate(() => window.fw.setView('pyramid'));
  await page.click('#ask');
  ok(/Pond/.test(await page.evaluate(() => window.fw.web().name)) && /How much reaches the third level/.test(await page.evaluate(() => window.gate.el.textContent)), 'on the Energy pyramid tab Predict asks the energy question');
  eq(await page.evaluate(() => window.fw.state.view), 'pyramid', 'with the pyramid behind the veil');
  ok(await page.evaluate(() => document.getElementById('svg').classList.contains('sim-veiled')), 'which hides it');
  await page.evaluate(() => { window.gate.choose('100'); window.gate.reveal(); });
  eq(await pyrText(), ['10,000 kcal', '1,000 kcal', '100 kcal', '10 kcal', '1 kcal'], 'the reveal shows 100 kcal at level 3');
  ok(/100 kcal\. The second level gets 10 percent of 10,000/.test(await page.evaluate(() => window.gate.el.textContent)), 'with the working');
  await page.evaluate(() => window.gate.close());
  await page.evaluate(() => window.fw.setView('web'));
  await page.selectOption('#webSel', 'forest');
  await page.click('#ask');
  ok(/Hawks are removed/.test(await page.evaluate(() => window.gate.el.textContent)), 'on the Forest web Predict asks the hawk question');
  await page.evaluate(() => { window.gate.choose('increase'); window.gate.reveal(); });
  eq([(await fwS()).removed, (await badges()).snake], [['hawk'], 'may increase'], 'the reveal takes the hawk out: the snake may increase');
  await page.evaluate(() => window.gate.close());
  await page.selectOption('#webSel', 'ocean');
  await page.evaluate(() => window.fw.setRemoved([]));

  /* ── the snapshot is the whole stage; fullscreen ── */
  const shot = await page.evaluate(() => SimKit.snapshot.stage(document.getElementById('stage'), { width: 900 }).then(b => createImageBitmap(b)).then(i => [i.width, i.height]));
  ok(shot[0] === 1800 && shot[1] >= 1190 && shot[1] <= 1210, 'the snapshot is the whole stage, 1800 by about 1200: ' + shot);
  await page.click('#full');
  await settle(page, 300);
  ok(await page.evaluate(() => document.getElementById('simApp').classList.contains('is-fullscreen')), 'Fullscreen puts the stage and its side column full screen');
  await page.keyboard.press('Escape');
  await page.evaluate(() => { if (document.fullscreenElement) return document.exitFullscreen(); if (window.mounted.stage.exit) window.mounted.stage.exit(); });
  await settle(page, 200);

  /* ── the layout, for every state, at three sizes ── */
  const STATES = [];
  for (const [web, ids] of Object.entries(WEBS)) {
    STATES.push({ web, label: `${web}: nothing out`, removed: [], shown: 0 });
    for (const id of ids) {
      const n = await page.evaluate(([w, id]) => { window.fw.setWeb(w, true); return window.WebModel.ripple(window.fw.web(), [id]).rounds.length; }, [web, id]);
      for (let r = 0; r <= n; r++) STATES.push({ web, label: `${web}: ${id} out, round ${r}`, removed: [id], shown: r });
    }
    for (const st of ['removed', 'collapse', 'decrease', 'slight', 'increase']) STATES.push({ web, label: `${web}: every tag ${st}`, removed: [ids[0]], shown: 0, force: st });
  }
  const PYRS = [];
  for (const web of Object.keys(WEBS)) for (const [e1, eff] of [[10000, 10], [100000, 20], [1000, 5], [100000, 5], [1000, 20], [99000, 13]]) PYRS.push({ web, e1, eff });
  function measurePyr() {
    const svg = document.getElementById('svg'), sr = svg.getBoundingClientRect(), k = sr.width / 900, out = [];
    const hit = (a, b) => a.left < b.right - 0.5 && a.right > b.left + 0.5 && a.top < b.bottom - 0.5 && a.bottom > b.top + 0.5;
    const texts = [...svg.querySelectorAll('#pyrView text')].map(t => ({ s: t.textContent, r: t.getBoundingClientRect(), drawn: parseFloat(getComputedStyle(t).fontSize) * k }));
    const bars = [...svg.querySelectorAll('#pyrView .fw-bar')].map(b => b.getBoundingClientRect());
    texts.forEach(t => {
      if (!(t.r.left >= sr.left && t.r.right <= sr.right && t.r.top >= sr.top && t.r.bottom <= sr.bottom)) out.push('outside the picture: ' + t.s);
      bars.forEach((b, i) => { if (hit(t.r, b)) out.push('on bar ' + (i + 1) + ': ' + t.s); });
    });
    for (let i = 0; i < texts.length; i++) for (let j = i + 1; j < texts.length; j++) if (hit(texts[i].r, texts[j].r)) out.push('overlap: ' + texts[i].s + ' / ' + texts[j].s);
    for (let i = 0; i < bars.length; i++) for (let j = i + 1; j < bars.length; j++) if (hit(bars[i], bars[j])) out.push('bars overlap');
    return { out, drawn: texts.map(t => [t.s, t.drawn]) };
  }
  for (const [w, h] of VIEWS) {
    await page.setViewportSize({ width: w, height: h });
    await settle(page, 200);
    const bad = [];
    for (const st of STATES) {
      await page.evaluate(st => { window.fw.force(null); if (window.fw.web().name.toLowerCase() !== st.web) window.fw.setWeb(st.web, true); window.fw.setRemoved(st.removed); window.fw.state.shown = st.shown; window.fw.refresh(); if (st.force) window.fw.force(st.force); }, st);
      const m = await page.evaluate(measure);
      m.out.forEach(o => bad.push(`${w}x${h} ${st.label}: ${o}`));
      const shrunk = await page.evaluate(() => [...document.querySelectorAll('.fw-tag')].filter(g => window.fw.tag(g.dataset.id).scale < 1).map(g => g.dataset.id));
      /* a state the web can reach is drawn at full size. The painted "every tag <status>" states are a measuring device for
         the longest badge: under DejaVu a row of three "may decrease a little" badges is drawn smaller there, which no preset
         can reach (a producer is never "slight", and the Ocean's blue whale and krill eat one food each), and its text is
         still held inside its tag above */
      if (shrunk.length && !st.force) bad.push(`${w}x${h} ${st.label}: a preset row is drawn smaller (${shrunk.join(', ')})`);
      if (w === 1280) {
        m.sizes.filter(s => s.px < 18).forEach(s => bad.push(`${st.label}: "${s.s}" is ${s.px} logical px`));
        m.sizes.filter(s => s.px >= 28 && s.drawn < 24).forEach(s => bad.push(`${st.label}: "${s.s}" is ${s.drawn.toFixed(1)} px as drawn`));
        m.sideBig.filter(px => px < 24).forEach(px => bad.push(`${st.label}: a side readout or ripple line is ${px} px`));
      }
    }
    await page.evaluate(() => window.fw.force(null));
    eq(bad.slice(0, 12), [], `${w}x${h}: every text inside its container, no overlaps, no arrow across a tag, for all ${STATES.length} states of the three webs`);
    const badP = [];
    for (const st of PYRS) {
      await page.evaluate(st => { if (window.fw.web().name.toLowerCase() !== st.web) window.fw.setWeb(st.web, true); window.fw.setView('pyramid', true); window.pyrPanel.set('e1', st.e1); window.pyrPanel.set('eff', st.eff); }, st);
      const m = await page.evaluate(measurePyr);
      m.out.forEach(o => badP.push(`${w}x${h} pyramid ${st.web} ${st.e1}@${st.eff}: ${o}`));
      if (w === 1280) m.drawn.filter(d => d[1] < 24).forEach(d => badP.push(`pyramid: "${d[0]}" is ${d[1].toFixed(1)} px as drawn`));
      const side = await page.evaluate(measure);
      side.out.filter(o => /^side text|the side column/.test(o)).forEach(o => badP.push(`${w}x${h} pyramid: ${o}`));
    }
    eq(badP.slice(0, 12), [], `${w}x${h}: the pyramid's text is inside the picture, off the bars, and apart, for ${PYRS.length} settings`);
    await page.evaluate(() => { window.pyrPanel.set('e1', 10000); window.pyrPanel.set('eff', 10); window.fw.setView('web', true); window.fw.setWeb('ocean', true); });
    const bottom = await page.evaluate(() => document.getElementById('stage').getBoundingClientRect().bottom);
    ok(bottom <= h + 1, `${w}x${h}: the stage is whole on screen (bottom ${Math.round(bottom)})`);
  }
  {
    await page.setViewportSize({ width: 1280, height: 720 });
    for (const web of Object.keys(WEBS)) {
      await page.evaluate(w => { window.fw.setWeb(w, true); window.fw.setRemoved([window.fw.web().species[2].id]); window.fw.state.shown = 1; window.fw.refresh(); }, web);
      const m = await page.evaluate(measure);
      const minDrawn = Math.min(...m.sizes.map(s => s.drawn));
      ok(minDrawn >= 15, `1280x720 ${web}: the smallest stage text (a badge) is ${minDrawn.toFixed(1)} px as drawn`);
      const names = await page.evaluate(() => { const k = document.getElementById('svg').getBoundingClientRect().width / 900; return [...document.querySelectorAll('.fw-name')].map(t => parseFloat(getComputedStyle(t).fontSize) * k); });
      ok(names.length === WEBS[web].length && Math.min(...names) >= 24, `1280x720 ${web}: the species names are 24 px or more as drawn: ` + Math.min(...names).toFixed(1));
      const big = m.sizes.filter(s => s.px >= 28).map(s => s.drawn);
      ok(Math.min(...big) >= 24, `1280x720 ${web}: the names, level labels, Producers, title, legend and decomposers line are 24 px or more as drawn: ` + Math.min(...big).toFixed(1));
    }
    await page.evaluate(() => { window.fw.setWeb('ocean', true); });
  }

  /* ── 360 px: no sideways scroll ── */
  await page.setViewportSize({ width: 360, height: 740 });
  await settle(page, 200);
  const sw = await page.evaluate(() => [document.documentElement.scrollWidth, document.documentElement.clientWidth]);
  ok(sw[0] <= sw[1], `360 px wide: the page does not scroll sideways (${sw[0]} <= ${sw[1]})`);
  await page.evaluate(() => window.fw.setView('pyramid', true));
  const swp = await page.evaluate(() => [document.documentElement.scrollWidth, document.documentElement.clientWidth]);
  ok(swp[0] <= swp[1], `360 px wide, Energy pyramid tab: no sideways scroll (${swp[0]} <= ${swp[1]})`);
  await page.evaluate(() => window.fw.setView('web', true));
  await page.setViewportSize({ width: 1920, height: 1080 });

  /* ── axe both themes; nothing stored; nothing offsite ── */
  await page.evaluate(() => { window.fw.setRemoved(['krill']); window.fw.state.shown = 2; window.fw.refresh(); });
  const scanLight = await a11yScan(page);
  eq(scanLight.map(v => v.id + ': ' + v.nodes.join(', ')), [], 'axe is clean (light)');
  eq(await page.evaluate(() => Object.keys(localStorage)), [], 'the page has stored nothing');
  eq(page.__errs, [], 'no page or console errors');
  eq(page.__blocked, [], 'no offsite request');
  await page.evaluate(() => localStorage.setItem('gvb-a11y-prefs', JSON.stringify({ theme: 'dark' })));
  await page.reload();
  await settle(page, 300);
  eq(await page.evaluate(() => document.documentElement.getAttribute('data-theme')), 'dark', 'the page is in the dark theme');
  await page.evaluate(() => { window.fw.setRemoved(['krill']); window.fw.state.shown = 3; window.fw.refresh(); });
  const scanDark = await a11yScan(page);
  eq(scanDark.map(v => v.id + ': ' + v.nodes.join(', ')), [], 'axe is clean (dark)');
  eq(page.__errs, [], 'no page or console errors in the dark theme');
  await page.evaluate(() => localStorage.removeItem('gvb-a11y-prefs'));

  /* ── reduced motion: opens paused; Play shows every round at once; Step one at a time ── */
  const rp = await prepPage(browser, BASE, { width: 1280, height: 720 });
  await rp.emulateMedia({ reducedMotion: 'reduce' });
  await rp.goto(URL_PAGE);
  await settle(rp, 300);
  eq(await rp.evaluate(() => window.loop.running), false, 'under reduced motion the page opens paused');
  await rp.evaluate(() => window.fw.setRemoved(['krill']));
  await rp.click('#play');
  eq(await rp.evaluate(() => [window.loop.running, window.fw.state.shown, document.querySelectorAll('#rounds > li').length]), [false, 3, 3], 'Play shows all three rounds at once, as the numbered list, with nothing moving');
  await rp.click('#reset');
  await rp.evaluate(() => window.fw.setRemoved(['krill']));
  const seen = [];
  for (let i = 0; i < 3; i++) { await rp.click('#step'); seen.push(await rp.evaluate(() => document.querySelectorAll('#rounds > li').length)); }
  eq(seen, [1, 2, 3], 'Step reveals one round at a time');
  eq(rp.__errs, [], 'no page or console errors under reduced motion');
  await rp.close();
} finally {
  await browser.close();
  server.close();
}

console.log(failed ? `smoke-food-web: ${passed} passed, ${failed} FAILED` : `smoke-food-web: ${passed} passed`);
process.exit(failed ? 1 : 0);
