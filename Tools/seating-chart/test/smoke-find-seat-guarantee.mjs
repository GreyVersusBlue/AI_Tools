// smoke-find-seat-guarantee.mjs — Find your seat is legible for every layout, every class size and every
// projector size (AI-370, fix 3 for WG24).
//
//   node Tools/seating-chart/test/smoke-find-seat-guarantee.mjs [--only horseshoe] [--sizes 1024x768]
//
// A property test over the real renderer, the real CSS and the real stage: every layout the page can
// make (Grid, Horseshoe, U, Stadium, Testing rows) and three saved custom layouts (pods, long rows, a
// scatter of desks turned every way), for 12, 24, 30, 36 and 40 students with long first names, two
// seat shuffles each (fixed seeds, so a failure is the same failure every run), at 1280x720, 1024x768
// and 1920x1080. For each one it asserts, from the DOM:
//   - every student is on the screen: by name on their desk, or (when the room is too crowded for
//     that) by a number on their desk and their name beside the same number in the list;
//   - no text box overlaps another (names, desk numbers, list entries, the heading, the front bar);
//   - no text is clipped or ellipsized, none is broken inside a word, all of it is 24 px or more;
//   - nothing is off the stage and the stage does not scroll;
//   - each name (or number) is attached to its own desk: its centre is on that desk and it covers no
//     other desk's centre.
// Run it under the default fonts and under CI's (FONTCONFIG_FILE=...ci-fonts.conf / dejavu-fonts.conf).
// Seats are dealt by a seeded shuffle, not the solver, and the layouts are built by the page's own
// builders (seating.mjs), so the matrix is the same on every machine.
import { serve, launch, prepPage, settle, a11yScan } from '../../board-check/harness.mjs';

const PORT = 9920;
const BASE = `http://127.0.0.1:${PORT}`;
const URL_PAGE = BASE + '/Tools/005-Seating%20Chart%20Generator.html';

const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const LAYOUTS = arg('--only', 'grid,horseshoe,u,stadium,testing,pods,rows,scatter').split(',');
const SIZES = arg('--sizes', '1280x720,1024x768,1920x1080').split(',').map(s => s.split('x').map(Number));
const COUNTS = arg('--counts', '12,24,30,36,40').split(',').map(Number);
const SEEDS = [11, 29];

let passed = 0, failed = 0;
const fails = [];
const ok = (c, l) => { if (c) { passed++; return true; } failed++; fails.push(l); console.log('  FAIL ' + l); return false; };

// Long first names on purpose: the widest a class is likely to have, every one different.
const FIRST = ['Christopher', 'Alexandria', 'Maximilian', 'Bartholomew', 'Anastasia', 'Jonathan', 'Daniel', 'Emma', 'James', 'Katherine',
  'Elizabeth', 'William', 'Jennifer', 'Michael', 'Jessica', 'Brandon', 'Stephanie', 'Nathaniel', 'Gabriella', 'Zachary', 'Madeline',
  'Benjamin', 'Penelope', 'Frederick', 'Savannah', 'Alexander', 'Jacqueline', 'Dominic', 'Rebecca', 'Theodore', 'Ashley', 'Tyler',
  'Olivia', 'Joshua', 'Victoria', 'Kimberly', 'Sebastian', 'Josephine', 'Harrison', 'Cassandra'];
const LAST = ['Adams', 'Brown', 'Clark', 'Davis', 'Evans', 'Ford'];

const server = await serve(PORT);
const browser = await launch();
console.log('Seating Chart Generator — Find your seat: legible for every layout, size and class');

/** One case, in the page: build the section, render it on the stage, and measure everything. */
const runCase = (page, c) => page.evaluate(async ({ kind, n, seed, first, last }) => {
  const S = await import('/Tools/seating-chart/seating.mjs');
  const F = await import('/Tools/seating-chart/scg-find-seat.js');
  let t = seed >>> 0;
  const rng = () => { t = (t + 0x6D2B79F5) >>> 0; let r = Math.imul(t ^ (t >>> 15), 1 | t); r ^= r + Math.imul(r ^ (r >>> 7), 61 | r); return ((r ^ (r >>> 14)) >>> 0) / 4294967296; };
  const W = S.ROOM.deskW, H = S.ROOM.deskH;
  let desks;
  if (kind === 'grid') desks = S.gridDesks(6, Math.ceil(n / 6), rng);
  else if (kind === 'pods') {
    // Pods of four (two facing two), five across, as + Pod of 4 makes them.
    desks = [];
    for (let p = 0; desks.length < n; p++) {
      const px = 40 + (p % 5) * 248, py = 110 + Math.floor(p / 5) * 186;
      for (let k = 0; k < 4 && desks.length < n; k++) desks.push({ id: 'p' + p + k, x: px + (k % 2) * W, y: py + Math.floor(k / 2) * H, rot: 0 });
    }
  } else if (kind === 'rows') {
    // Long rows of ten touching desks, as + Row of makes them.
    desks = [];
    for (let i = 0; i < n; i++) desks.push({ id: 'r' + i, x: 50 + (i % 10) * (W + 4), y: 110 + Math.floor(i / 10) * (H + 44), rot: 0 });
  } else if (kind === 'scatter') {
    // A room arranged by hand: desks dropped anywhere on the floor, turned every way, never overlapping.
    desks = [];
    for (let tries = 0; desks.length < n && tries < 20000; tries++) {
      const d = { id: 's' + desks.length, x: Math.round(rng() * (S.ROOM.width - W)), y: 110 + Math.round(rng() * (S.ROOM.height - 110 - H)), rot: [0, 90, 180, 270][Math.floor(rng() * 4)] };
      if (desks.every(o => { const A = S.deskBox(d), B = S.deskBox(o); return A.x1 + 8 < B.x0 || B.x1 + 8 < A.x0 || A.y1 + 8 < B.y0 || B.y1 + 8 < A.y0; })) desks.push(d);
    }
  } else desks = S.presetDesks(kind, n, rng);
  const students = Array.from({ length: n }, (_, i) => ({ id: 'st' + i, name: `${first[i]} ${last[i % last.length]}` }));
  // Deal the students onto the desks in a seeded order; a grid may have spare desks, which stay empty.
  const order = desks.map((d, i) => i);
  for (let i = order.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
  const assign = {};
  students.forEach((st, i) => { if (i < order.length) assign[desks[order[i]].id] = st.id; });
  const section = { name: 'Period 1', students, desks, assign };
  const model = F.findSeatModel(section, {});
  const stage = document.getElementById('findSeatStage'), body = document.getElementById('findSeatBody');
  const t0 = performance.now();
  const res = F.renderFindSeat(body, model, { width: stage.clientWidth, height: stage.clientHeight });
  const ms = performance.now() - t0;
  const vw = innerWidth, vh = innerHeight;
  const R = r => ({ l: r.left, t: r.top, r: r.right, b: r.bottom });
  const textBox = el => {
    const rg = document.createRange(); rg.selectNodeContents(el);
    const rs = [...rg.getClientRects()].filter(b => b.width);
    return rs.reduce((a, b) => ({ l: Math.min(a.l, b.left), t: Math.min(a.t, b.top), r: Math.max(a.r, b.right), b: Math.max(a.b, b.bottom) }), { l: 1e9, t: 1e9, r: -1e9, b: -1e9 });
  };
  const linesOf = el => {
    const by = [], rg = document.createRange();
    const walk = n => { if (n.nodeType === 3) { for (let i = 0; i < n.length; i++) { rg.setStart(n, i); rg.setEnd(n, i + 1); const b = rg.getBoundingClientRect(); if (!b.width) continue;
      const row = by.find(l => Math.abs(l.top - b.top) < 4) || (by.push({ top: b.top, s: '' }), by[by.length - 1]); row.s += n.data[i]; } } else n.childNodes.forEach(walk); };
    walk(el);
    return by.sort((a, b) => a.top - b.top).map(l => l.s.trim());
  };
  const clipped = el => {
    const cs = getComputedStyle(el);
    if (cs.textOverflow === 'ellipsis' && el.scrollWidth > el.clientWidth + 1) return true;
    const tb = textBox(el);
    for (let a = el; a && a !== stage; a = a.parentElement) {
      const s = getComputedStyle(a);
      if (s.overflowX !== 'visible' || s.overflowY !== 'visible') { const b = a.getBoundingClientRect(); if (tb.l < b.left - 1 || tb.r > b.right + 1 || tb.t < b.top - 1 || tb.b > b.bottom + 1) return true; }
    }
    return false;
  };
  const deskEls = [...stage.querySelectorAll('.fs-desk')];
  const deskRects = deskEls.map(d => R(d.getBoundingClientRect()));
  const texts = [];
  const add = (el, kindOf, extra = {}) => {
    const box = R(el.getBoundingClientRect()), tb = textBox(el);
    texts.push({ kind: kindOf, text: el.textContent.replace(/\s+/g, ' ').trim(), box, tb, font: parseFloat(getComputedStyle(el).fontSize),
      clipped: clipped(el), ellipsis: el.textContent.includes('…'), lines: linesOf(el), ...extra });
  };
  deskEls.forEach((d, i) => { const lab = d.querySelector('.fs-label'); if (lab) add(lab, 'desk', { desk: i }); });
  // a list entry is two text boxes, the name and the number beside it, checked as two
  stage.querySelectorAll('.fs-entry').forEach(e => {
    const name = e.querySelector('.fs-entry-name'), num = e.querySelector('.fs-entry-num');
    add(name, 'entry', { name: name.textContent.trim(), num: num.textContent.trim() });
    add(num, 'entry-num');
  });
  stage.querySelectorAll('.fs-title, .fs-sub, .fs-hint:not([hidden]), .fs-front').forEach(e => add(e, 'chrome'));
  const exit = stage.querySelector('.fs-exit:not([hidden])');
  if (exit) add(exit, 'control');
  const expected = desks.map(d => { const id = assign[d.id]; const st = students.find(s => s.id === id); return st ? st.name.split(' ')[0] : ''; });
  return { texts, deskRects, expected, vw, vh, ms, mode: res.mode || 'names',
    scroll: { sw: stage.scrollWidth, cw: stage.clientWidth, sh: stage.scrollHeight, ch: stage.clientHeight },
    doc: { sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth } };
}, c);

const inter = (a, b) => a.l < b.r - 0.5 && b.l < a.r - 0.5 && a.t < b.b - 0.5 && b.t < a.b - 0.5;
const inside = (p, r) => p.x >= r.l - 0.5 && p.x <= r.r + 0.5 && p.y >= r.t - 0.5 && p.y <= r.b + 0.5;
const ctr = r => ({ x: (r.l + r.r) / 2, y: (r.t + r.b) / 2 });

const summary = {};
const scanned = new Set();
let slowest = 0;
for (const [w, h] of SIZES) {
  const page = await prepPage(browser, BASE, { width: w, height: h });
  await page.addInitScript(() => { Element.prototype.requestFullscreen = () => Promise.reject(new Error('no fullscreen here')); });
  await page.goto(URL_PAGE, { waitUntil: 'load' });
  await settle(page, 500);
  await page.fill('#nameInput', 'Placeholder Student');
  await page.evaluate(() => addNames()); // eslint-disable-line no-undef -- 005's inline-script function
  await page.click('#findSeatBtn');
  await settle(page, 400);
  await page.evaluate(() => document.fonts.ready);
  for (const kind of LAYOUTS) for (const n of COUNTS) for (const seed of SEEDS) {
    const tag = `${kind} ${n} seed ${seed} ${w}x${h}`;
    const m = await runCase(page, { kind, n, seed, first: FIRST, last: LAST });
    slowest = Math.max(slowest, m.ms);
    summary[m.mode] = (summary[m.mode] || 0) + 1;
    const desks = m.texts.filter(t => t.kind === 'desk'), entries = m.texts.filter(t => t.kind === 'entry');
    const before = failed;
    // Everyone is findable, and by the right desk.
    const want = m.expected.map((name, i) => ({ name, i })).filter(x => x.name);
    if (m.mode === 'numbers') {
      ok(entries.length === want.length, `${tag}: the list has every student (${entries.length} of ${want.length})`);
      const byName = new Map(entries.map(e => [e.name, e.num]));
      const wrong = want.filter(x => { const num = byName.get(x.name); const lab = desks.find(d => d.desk === x.i); return !num || !lab || lab.text !== num; });
      ok(!wrong.length, `${tag}: each student's number in the list is the number on their own desk (${wrong.slice(0, 4).map(x => x.name).join(', ')})`);
    } else {
      const wrong = want.filter(x => { const lab = desks.find(d => d.desk === x.i); return !lab || lab.text !== x.name; });
      ok(!wrong.length && desks.length === want.length, `${tag}: every student's first name is on their own desk (${wrong.slice(0, 4).map(x => x.name).join(', ')})`);
    }
    // Legible: big enough, whole, unbroken.
    const all = m.texts;
    const small = all.filter(t => t.kind !== 'control' && t.font < 24);   // the teacher's Exit button is not for reading across a room
    ok(!small.length, `${tag}: all text is 24 px or more (${small.slice(0, 3).map(t => t.text + ' ' + t.font).join(', ')})`);
    const cut = all.filter(t => t.clipped || t.ellipsis);
    ok(!cut.length, `${tag}: no text is clipped or ellipsized (${cut.slice(0, 4).map(t => t.text).join(', ')})`);
    const split = all.filter(t => t.kind !== 'chrome' && t.kind !== 'control' && t.lines.join(' ') !== t.text);
    ok(!split.length, `${tag}: nothing is broken inside a word (${split.slice(0, 3).map(t => t.lines.join('/')).join(', ')})`);
    // No overlaps, between any two text boxes on the stage.
    const laps = [];
    for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) {
      if (inter(all[i].box, all[j].box)) laps.push(`${all[i].text}/${all[j].text}`);
    }
    ok(!laps.length, `${tag}: no two text boxes overlap (${laps.length}: ${laps.slice(0, 4).join(', ')})`);
    // On the stage, nothing to scroll.
    const off = all.filter(t => t.box.l < -0.5 || t.box.t < -0.5 || t.box.r > m.vw + 0.5 || t.box.b > m.vh + 0.5);
    ok(!off.length, `${tag}: nothing is off the stage (${off.slice(0, 4).map(t => t.text).join(', ')})`);
    const offDesk = m.deskRects.filter(r => r.l < -0.5 || r.t < -0.5 || r.r > m.vw + 0.5 || r.b > m.vh + 0.5);
    ok(!offDesk.length, `${tag}: every desk is on the stage (${offDesk.length} off)`);
    ok(m.scroll.sw <= m.scroll.cw + 1 && m.scroll.sh <= m.scroll.ch + 1, `${tag}: the stage does not scroll (${m.scroll.sw}x${m.scroll.sh} in ${m.scroll.cw}x${m.scroll.ch})`);
    // Each label belongs to its own desk: its centre is on that desk, and it covers no other desk's centre.
    const loose = desks.filter(d => !inside(ctr(d.box), m.deskRects[d.desk]));
    ok(!loose.length, `${tag}: every name sits on its own desk (${loose.slice(0, 4).map(t => t.text).join(', ')})`);
    const covers = desks.filter(d => m.deskRects.some((r, k) => k !== d.desk && inside(ctr(r), d.box)));
    if (process.env.DEBUG_COVER) covers.forEach(d => console.log('COVER', d.text, JSON.stringify(d.box), JSON.stringify(m.deskRects.filter((r, k) => k !== d.desk && inside(ctr(r), d.box))), JSON.stringify(m.deskRects[d.desk])));
    ok(!covers.length, `${tag}: no name covers another desk's centre (${covers.slice(0, 4).map(t => t.text).join(', ')})`);
    // A list entry never lies on the plan.
    const onPlan = m.texts.filter(t => t.kind.startsWith('entry') && m.deskRects.some(r => inter(t.box, r)));
    ok(!onPlan.length, `${tag}: the list is clear of the desks (${onPlan.slice(0, 3).map(t => t.text).join(', ')})`);
    // axe on the stage, once for each mode (the list in numbers mode is a real list with a label)
    if (!scanned.has(m.mode)) {
      scanned.add(m.mode);
      const v = await a11yScan(page, { include: '#findSeatStage' });
      ok(!v.length, `${tag}: axe finds nothing serious on the stage in ${m.mode} mode (${v.map(x => x.id).join(', ')})`);
    }
    if (failed > before && process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/${process.env.SHOT_PREFIX || 'g'}-${kind}${n}-s${seed}-${w}x${h}.png` });
    if (process.env.SHOTS && process.env.SHOT_ALL) await page.screenshot({ path: `${process.env.SHOTS}/${process.env.SHOT_PREFIX || 'g'}-${kind}${n}-s${seed}-${w}x${h}.png` });
  }
  console.log(`  ${w}x${h}: done (${failed} failures so far)`);
  await page.context().close();
}
console.log(`  modes: ${JSON.stringify(summary)}; slowest layout ${Math.round(slowest)} ms`);
ok(slowest < 4000, `a layout takes under 4 s even for 40 desks (slowest ${Math.round(slowest)} ms)`);

await browser.close();
server.close();
console.log(`smoke-find-seat-guarantee.mjs: ${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
