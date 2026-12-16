// smoke-find-seat-fit.mjs — every name on Find your seat is shown in full, for a class of 36 in every layout the
// page makes (AI-369, fix 2 for WG24; every layout and fixed seats since AI-370, fix 3).
//
//   node Tools/seating-chart/test/smoke-find-seat-fit.mjs
//
// A realistic class of 36 first names, long ones among them (Christopher, Alexandria, Maximilian,
// Bartholomew, Anastasia, Jonathan). At 1280x720, 1024x768 and 1920x1080, under whatever fonts the machine has
// (also run with FONTCONFIG_FILE=~/.cache/selector-scratch/op/dejavu-fonts.conf, which is what CI
// renders with): every name is on the stage in full, with no ellipsis; it is 24 px or more; no two
// names overlap; and the whole room is on the stage (the page does not scroll). Desks turned a quarter
// are only 70 px wide, so a name there is NOT bounded by its desk: it takes the room around it.
// Where a room is too crowded for that, the desks carry numbers and the names are in a list beside
// them (scg-find-seat.js, mode 'numbers'); the same rules hold for every number and list entry.
// This suite goes through the page itself (the toolbar, the saved chart, the Stage). Seats are dealt
// by a seeded shuffle written into the saved chart, not by the solver, so a run is the same every time;
// smoke-find-seat-guarantee.mjs is the wider property test over the renderer.
/* global addNames, makeGrid, startFromLayout -- 005's inline-script functions, called inside page.evaluate() */
import { serve, launch, prepPage, settle } from '../../board-check/harness.mjs';

const PORT = 9910;
const BASE = `http://127.0.0.1:${PORT}`;
const URL_PAGE = BASE + '/Tools/005-Seating%20Chart%20Generator.html';

let passed = 0, failed = 0;
const ok = (c, l) => { if (c) { passed++; return true; } failed++; console.log('  FAIL ' + l); return false; };

const FIRST = ['Daniel', 'Emma', 'James', 'Christopher', 'Alexandria', 'Maximilian', 'Bartholomew', 'Anastasia', 'Jonathan', 'Olivia', 'Liam', 'Noah',
  'Ava', 'Mason', 'Sophia', 'Ethan', 'Isabella', 'Logan', 'Mia', 'Lucas', 'Charlotte', 'Amelia', 'Harper', 'Elijah', 'Benjamin', 'Abigail', 'Michael',
  'Madison', 'Matthew', 'Samantha', 'Gabriel', 'Natalie', 'Nicholas', 'Victoria', 'Sebastian', 'Evelyn'];
const NAMES = FIRST.map((f, i) => `${f} ${['Lee', 'Kim', 'Stone', 'Rivers', 'Lund', 'Ortega'][i % 6]}`);

const server = await serve(PORT);
const browser = await launch();
console.log('Seating Chart Generator — Find your seat: every name in full');

async function open(width, height, how) {
  const page = await prepPage(browser, BASE, { width, height });
  await page.addInitScript(() => { Element.prototype.requestFullscreen = () => Promise.reject(new Error('no fullscreen here')); });
  await page.goto(URL_PAGE, { waitUntil: 'load' });
  await settle(page, 500);
  await page.fill('#nameInput', NAMES.join('\n'));
  await page.evaluate(() => addNames());
  if (how === 'grid') {
    await page.fill('#gridCols', '6'); await page.fill('#gridRows', '6');
    await page.evaluate(() => makeGrid());
  } else if (width < 600) {   // a phone folds the desk-building controls away; drive the page's own function
    page.on('dialog', d => d.accept());
    await page.evaluate(() => { document.getElementById('presetKind').value = 'horseshoe'; document.getElementById('presetCount').value = '36'; startFromLayout(); });
  } else {
    page.on('dialog', d => d.accept());
    await page.selectOption('#presetKind', how);
    await page.fill('#presetCount', '36');
    await page.click('#presetBtn');
  }
  // Seat everyone by a seeded shuffle (not Auto-assign, whose solver is random): write the seats into the
  // saved chart and load it again.
  await settle(page, 1600);   // the chart is saved on a debounce
  await page.evaluate(() => {
    const st = JSON.parse(localStorage.getItem('seating-chart-v1'));
    const s = st.sections.find(x => x.id === st.active) || st.sections[0];
    let t = 20261214;
    const rng = () => { t = (t * 1103515245 + 12345) % 2147483648; return t / 2147483648; };
    const desks = s.desks.map(d => d.id);
    for (let i = desks.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [desks[i], desks[j]] = [desks[j], desks[i]]; }
    s.assign = {};
    s.students.forEach((x, i) => { if (i < desks.length) s.assign[desks[i]] = x.id; });
    localStorage.setItem('seating-chart-v1', JSON.stringify(st));
  });
  await page.reload({ waitUntil: 'load' });
  await settle(page, 500);
  return page;
}

/** For each named desk: where its text really is (a range over the text), its size and whether anything clips it. */
const measure = page => page.evaluate(() => {
  const stage = document.getElementById('findSeatStage'), sr = stage.getBoundingClientRect();
  // every text a student reads: the name (or number) on each desk and, in numbers mode, each list entry's two halves
  const els = [...stage.querySelectorAll('.fs-named .fs-label, .fs-entry-name, .fs-entry-num')];
  const names = els.map(d => {
    const r = document.createRange(); r.selectNodeContents(d);
    const rects = [...r.getClientRects()].filter(b => b.width);
    const box = rects.reduce((a, b) => ({ l: Math.min(a.l, b.left), t: Math.min(a.t, b.top), r: Math.max(a.r, b.right), b: Math.max(a.b, b.bottom) }), { l: 1e9, t: 1e9, r: -1e9, b: -1e9 });
    // the text is cut if it, or any ancestor up to the stage, clips (overflow other than visible) and the text pokes out of that ancestor
    let cut = false;
    for (let n = d; n && n !== stage; n = n.parentElement) {
      const cs = getComputedStyle(n);
      if (cs.textOverflow === 'ellipsis' && n.scrollWidth > n.clientWidth + 1) cut = true;
      if (cs.overflow !== 'visible' && cs.overflowX !== 'visible') {
        const b = n.getBoundingClientRect();
        if (box.l < b.left - 1 || box.r > b.right + 1 || box.t < b.top - 1 || box.b > b.bottom + 1) cut = true;
      }
    }
    const er = d.getBoundingClientRect();
    return { text: d.textContent, box, el: { l: er.left, t: er.top, r: er.right, b: er.bottom }, cut, entry: !d.classList.contains('fs-label'),
      font: parseFloat(getComputedStyle(d).fontSize), ellipsis: getComputedStyle(d).textOverflow === 'ellipsis' || d.textContent.includes('…') };
  });
  return { names, named: stage.querySelectorAll('.fs-named').length, mode: stage.querySelector('.fs-numbers') ? 'numbers' : 'names',
    listed: stage.querySelectorAll('.fs-entry').length, stage: { sw: stage.scrollWidth, cw: stage.clientWidth, sh: stage.scrollHeight, ch: stage.clientHeight, l: sr.left, t: sr.top, r: sr.right, b: sr.bottom } };
});

for (const how of ['grid', 'horseshoe', 'u', 'stadium', 'testing']) {
  for (const [w, h] of [[1280, 720], [1024, 768], [1920, 1080]]) {
    const tag = `${how} ${w}x${h}`;
    const page = await open(w, h, how);
    ok(await page.locator('#deskLayer .desk').count() === 36, `${tag}: 36 desks`);
    await page.click('#findSeatBtn');
    await settle(page, 400);
    const m = await measure(page);
    ok(m.named === 36 && (m.mode === 'names' || m.listed === 36), `${tag}: all 36 students are on the stage (${m.named} desks, ${m.listed} listed, ${m.mode})`);
    const cut = m.names.filter(n => n.cut || n.ellipsis);
    ok(!cut.length, `${tag}: every name is shown in full, no ellipsis (${cut.length} cut: ${cut.map(n => n.text).slice(0, 8).join(', ')})`);
    ok(m.names.every(n => n.font >= 24), `${tag}: names are 24 px or more (smallest ${Math.min(...m.names.map(n => n.font))})`);
    const lap = [];
    for (let i = 0; i < m.names.length; i++) for (let j = i + 1; j < m.names.length; j++) {
      const a = m.names[i].el, b = m.names[j].el;
      if (a.l < b.r && b.l < a.r && a.t < b.b && b.t < a.b) lap.push(`${m.names[i].text}/${m.names[j].text}`);
    }
    ok(!lap.length, `${tag}: no two names overlap (${lap.slice(0, 6).join(', ')})`);
    ok(m.names.every(n => n.el.l >= m.stage.l - 1 && n.el.r <= m.stage.r + 1 && n.el.t >= m.stage.t - 1 && n.el.b <= m.stage.b + 1), `${tag}: every name is inside the screen`);
    ok(m.stage.sh <= m.stage.ch + 1 && m.stage.sw <= m.stage.cw + 1, `${tag}: the whole room is on the stage, nothing to scroll (${m.stage.sw}x${m.stage.sh} in ${m.stage.cw}x${m.stage.ch})`);
    console.log(`  ${tag}: ${m.mode}, smallest text ${Math.min(...m.names.map(n => n.font))}px, ${cut.length} cut`);
    if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/${process.env.SHOT_PREFIX || 'fit'}-${how}-${w}x${h}.png`, type: 'png' }).catch(() => {});
    await page.context().close();
  }
}

// A phone: the page itself never scrolls sideways at 360 px, with Find your seat up or not.
{
  const page = await open(360, 640, 'horseshoe');
  const side = () => page.evaluate(() => ({ sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth }));
  let d = await side();
  ok(d.sw <= d.cw, `360 px: the page does not scroll sideways (${d.sw} in ${d.cw})`);
  await page.click('#findSeatBtn');
  await settle(page, 400);
  d = await side();
  ok(d.sw <= d.cw, `360 px: nor with Find your seat up (${d.sw} in ${d.cw})`);
  await page.context().close();
}

await browser.close();
server.close();
console.log(`smoke-find-seat-fit.mjs: ${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
