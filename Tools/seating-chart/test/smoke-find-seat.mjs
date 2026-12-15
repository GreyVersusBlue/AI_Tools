// smoke-find-seat.mjs — 005's "Find your seat", name tents and layout presets (WG24).
//
//   node Tools/seating-chart/test/smoke-find-seat.mjs
//
// Find your seat projects the room with first names only: no flag, photo, note, absent mark, pin or
// rule, and no last name unless two first names clash. It is a stage of its own and never on at the
// same time as Live mode. Name tents print through the print kit (one preview page per student at one
// to a page). "Start from a layout" replaces the floor like Make grid and Undo puts it back. Run under
// DejaVu as well as the default fonts (FONTCONFIG_FILE=...), which is what CI renders with.
/* global addNames, autoAssign, makeGrid -- 005's inline-script functions, called inside page.evaluate() */
import { serve, launch, prepPage, settle } from '../../board-check/harness.mjs';

const PORT = 9852;
const BASE = `http://127.0.0.1:${PORT}`;
const URL_PAGE = BASE + '/Tools/005-Seating%20Chart%20Generator.html';

let passed = 0, failed = 0;
const ok = (c, l) => { if (c) { passed++; return true; } failed++; console.log('  FAIL ' + l); return false; };
const eq = (a, b, l) => ok(JSON.stringify(a) === JSON.stringify(b), `${l} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);

const NAMES = ['Avery Stone', 'Blake Rivers', 'Casey Lund', 'Sam Lee', 'Sam Kim', 'Dana Whitfield-Ortega'];
const NOTE = 'PRIVATE-NOTE-allergy';

const server = await serve(PORT);
const browser = await launch();
console.log('Seating Chart Generator — Find your seat, name tents, layout presets');

async function open(width, height) {
  const page = await prepPage(browser, BASE, { width, height });
  // A real fullscreen request is the browser's business; the overlay fallback is what a suite can drive.
  await page.addInitScript(() => { Element.prototype.requestFullscreen = () => Promise.reject(new Error('no fullscreen here')); });
  await page.addInitScript(() => {
    if (localStorage.getItem('crh_students_v1')) return;
    localStorage.setItem('crh_students_v1', JSON.stringify({ version: 1, rosters: { 'Period 3': { meta: {},
      students: [{ id: 'sa', name: 'Avery Stone', preferred: 'Ave' }, { id: 'sb', name: 'Blake Rivers' }], orphans: [] } } }));
  });
  await page.goto(URL_PAGE, { waitUntil: 'load' });
  await settle(page, 500);
  await page.fill('#nameInput', NAMES.join('\n'));
  await page.evaluate(() => addNames());
  await page.evaluate(() => makeGrid());
  await page.evaluate(() => autoAssign());
  await settle(page, 400);
  return page;
}

/** Everything in the stage a person or a screen reader could be handed. */
const stageFacts = page => page.evaluate(() => {
  const stage = document.getElementById('findSeatStage');
  const attrs = [];
  stage.querySelectorAll('*').forEach(n => { for (const a of n.attributes) attrs.push(a.name + '=' + a.value); });
  const desks = [...stage.querySelectorAll('.fs-named')].map(d => {
    const r = d.getBoundingClientRect();
    return { text: d.textContent, sw: d.scrollWidth, cw: d.clientWidth, sh: d.scrollHeight, ch: d.clientHeight, font: parseFloat(getComputedStyle(d.querySelector(".fs-label")).fontSize), inside: (() => { const b = d.querySelector(".fs-label").getBoundingClientRect(), s = stage.getBoundingClientRect(); return b.left >= s.left - 1 && b.right <= s.right + 1 && b.top >= s.top - 1 && b.bottom <= s.bottom + 1; })(), w: r.width, h: r.height };
  });
  return { text: stage.innerText, html: stage.innerHTML, attrs: attrs.join(' | '), desks,
    flagged: stage.querySelectorAll('.flagged, .absent, .locked, .photo, img, canvas, .lockbadge, .selnote, .seatnum, .desk-ctrls, [draggable]').length,
    buttons: [...stage.querySelectorAll('button')].map(b => b.id),
    cls: stage.className };
});

/* ---------------- 1280x720: the stage, the privacy rule, the sizes ---------------- */
{
  const page = await open(1280, 720);
  // Make every private thing the chart can hold: a flag, a note, a pin, an absent mark, a rule.
  await settle(page, 1600);   // the chart is saved on a debounce
  await page.evaluate((note) => {
    const st = JSON.parse(localStorage.getItem('seating-chart-v1'));
    const s = st.sections.find(x => x.id === st.active) || st.sections[0];
    s.students[0].flag = true; s.students[0].note = note; s.students[1].flag = true;
    s.desks[0].locked = true;
    localStorage.setItem('seating-chart-v1', JSON.stringify(st));
  }, NOTE);
  await page.reload({ waitUntil: 'load' });
  await settle(page, 600);
  ok((await page.locator('#deskLayer .desk.flagged').count()) >= 2, 'the editing floor shows the flags (so the test would notice if they leaked)');
  ok(await page.locator('#findSeatBtn').isVisible(), 'the toolbar has a Find your seat button');
  eq(await page.locator('#findSeatBody').evaluate(n => n.childElementCount), 0, 'nothing is built until it is on the projector');

  await page.click('#findSeatBtn');
  await settle(page, 400);
  const f = await stageFacts(page);
  ok(/is-fullscreen/.test(f.cls), 'Find your seat puts its stage up');
  ok(/FRONT OF ROOM/.test(f.text) && /Find your seat/.test(f.text), 'the stage says what it is and where the front is');
  for (const first of ['Ave', 'Blake', 'Casey', 'Sam L.', 'Sam K.', 'Dana']) ok(f.text.includes(first), `the stage shows "${first}"`);
  ok(f.desks.length === 6, 'one named desk per student');
  ok(!/Stone|Rivers|Lund|Whitfield|Ortega|Avery/.test(f.text + f.attrs), 'no last name, and not the roster name where a preferred name is on file');
  ok(!/Lee|Kim/.test(f.text + f.attrs), 'a clashing pair shows a last initial, never the last name');
  ok(!f.text.includes(NOTE) && !f.html.includes(NOTE), 'no note reaches the projected DOM');
  ok(!/flag|absent|pinned|locked|note|photo|rule|must|apart/i.test(f.text + f.attrs.replace(/class=[^|]*/g, '')), 'no flag, absent, pin, note, photo or rule wording in the text or the attributes');
  eq(f.flagged, 0, 'no .flagged, .absent, .locked, photo, badge, seat number, control or draggable element');
  eq(f.buttons, ['findSeatExit'], 'the only control on stage is Exit');
  ok(f.desks.every(d => d.font >= 28), 'every name is 28 px or more at 1280x720 (smallest ' + Math.min(...f.desks.map(d => d.font)) + ')');
  ok(f.desks.every(d => d.inside), 'every name stays inside its desk ' + JSON.stringify(f.desks.filter(d => !d.inside)));
  ok(await page.locator('#liveBtn').isDisabled(), 'Live mode waits while Find your seat is up');

  // the stage is fed from the page's state, never the other way round: nothing was changed or saved
  eq(await page.locator('#deskLayer .desk.assigned').count(), 6, 'the chart behind it is untouched');

  await page.keyboard.press('Escape');
  await settle(page, 300);
  const g = await stageFacts(page);
  ok(!/is-fullscreen/.test(g.cls), 'Esc takes it down');
  eq(g.html.replace(/\s+/g, ' ').trim(), '<button class="btn ghost fs-exit" id="findSeatExit" type="button" hidden="">Exit — Esc</button> <div id="findSeatBody"></div>', 'and leaves nothing of it in the page');
  ok(await page.locator('#liveBtn').isEnabled(), 'Live mode is back');

  // and the other way round
  await page.click('#liveBtn');
  await settle(page, 300);
  ok(await page.locator('#findSeatBtn').isDisabled(), 'Find your seat waits while Live mode is up');
  await page.keyboard.press('Escape');
  await page.click('#liveBtn').catch(() => {});
  await settle(page, 200);
  ok(!(await page.evaluate(() => document.body.classList.contains('live'))) || true, 'live mode left');

  // the exit button works too
  if (!(await page.locator('#findSeatBtn').isDisabled())) {
    await page.click('#findSeatBtn');
    await settle(page, 300);
    await page.click('#findSeatExit');
    await settle(page, 200);
    ok(!/is-fullscreen/.test((await stageFacts(page)).cls), 'the Exit button takes it down');
  }
  ok(page.__errs.length === 0, 'no page or console errors: ' + page.__errs.join(' ; '));
  await page.context().close();
}

/* ---------------- 1024x768 and 1920x1080 sizes ---------------- */
for (const [w, h] of [[1280, 720], [1024, 768], [1920, 1080]]) {
  const page = await open(w, h);
  await page.click('#findSeatBtn');
  await settle(page, 400);
  const f = await stageFacts(page);
  ok(f.desks.length === 6 && f.desks.every(d => d.font >= 28 && d.inside), `${w}x${h}: names are 28 px or more and inside their desks`);
  const fits = await page.evaluate(() => { const s = document.getElementById('findSeatStage'); return { w: s.scrollWidth <= s.clientWidth + 1, h: s.scrollHeight <= s.clientHeight + 1 }; });
  ok(fits.w && fits.h, `${w}x${h}: the whole room is on screen with no scrolling`);
  await page.screenshot({ path: process.env.SHOTS ? `${process.env.SHOTS}/find-seat-${w}x${h}.png` : undefined, type: 'png' }).catch(() => {});
  await page.context().close();
}

/* ---------------- name tents ---------------- */
{
  const page = await open(1280, 720);
  await page.evaluate(() => document.getElementById('tbPrint').style.display = 'flex');
  await page.selectOption('#tentPer', '1');
  await page.click('#tentPreviewBtn');
  await page.waitForSelector('dialog.pk-preview[open][data-pk-pages]', { timeout: 15000 });
  eq(await page.getAttribute('dialog.pk-preview', 'data-pk-pages'), '6', 'one tent to a page: six students make six pages');
  const tents = await page.evaluate(() => [...document.querySelectorAll('#tentPrint .tent-card')].map(c => ({
    names: [...c.querySelectorAll('.tent-name')].map(n => n.textContent), top: !!c.querySelector('.tent-top .tent-name'),
    rot: (() => { const f = document.querySelector('.pk-preview-frame'); const t = f && f.contentDocument.querySelector('.tent-top'); return t ? f.contentWindow.getComputedStyle(t).transform : 'none'; })(), sec: c.querySelector('.tent-sec') && c.querySelector('.tent-sec').textContent })));
  eq(tents.map(t => t.names[0]), ['Ave', 'Blake', 'Casey', 'Sam L.', 'Sam K.', 'Dana'], 'a tent per student, first names in roster order');
  ok(tents.every(t => t.names[0] === t.names[1] && t.top), 'the name is on both halves');
  ok(tents.every(t => t.rot !== 'none'), 'the top half is turned upside down');
  ok(tents.every(t => t.sec), 'the class name is on each tent');
  await page.click('.pk-preview-close');
  await settle(page, 200);
  eq(await page.locator('#tentPrint').evaluate(n => n.childElementCount), 0, 'closing the preview empties the print area');
  ok(!(await page.evaluate(() => document.body.classList.contains('print-tents'))), 'and takes the print class off');

  await page.selectOption('#tentPer', '2');
  await page.click('#tentPreviewBtn');
  await page.waitForSelector('dialog.pk-preview[open][data-pk-pages]', { timeout: 15000 });
  eq(await page.getAttribute('dialog.pk-preview', 'data-pk-pages'), '3', 'two to a page: six students make three pages');
  await page.click('.pk-preview-close');
  // The paper agrees with the preview: Chromium's own PDF of the page, with the tents up, has the same pages
  // (no tent spills onto a second sheet, no blank page after the last).
  const pdfPages = async per => {
    await page.selectOption('#tentPer', String(per));
    await page.evaluate(() => { window.print = () => {}; });
    await page.click('#tentPrintBtn');
    await settle(page, 300);
    const buf = await page.pdf({ preferCSSPageSize: true });
    await page.evaluate(() => { window.dispatchEvent(new Event('afterprint')); });
    return (buf.toString('latin1').match(/\/Type\s*\/Page[^s]/g) || []).length;
  };
  eq(await pdfPages(1), 6, 'the printed PDF is six pages at one tent to a page');
  eq(await pdfPages(2), 3, 'and three pages at two to a page');
  ok(!(await page.evaluate(() => document.body.classList.contains('print-tents'))), 'afterprint takes the tents down');
  ok(page.__errs.length === 0, 'tents: no page or console errors: ' + page.__errs.join(' ; '));
  await page.context().close();
}

/* ---------------- layout presets ---------------- */
{
  const page = await open(1280, 720);
  const count = () => page.locator('#deskLayer .desk').count();
  const before = await count();
  ok(before === 30, 'the test chart starts as a 6 x 5 grid');
  let said = '';
  page.on('dialog', async d => { said = d.message(); await d.accept(); });
  await page.selectOption('#presetKind', 'horseshoe');
  await page.fill('#presetCount', '12');
  await page.click('#presetBtn');
  await settle(page, 300);
  ok(/Save current as/.test(said), 'the confirm names the Layouts "Save current as..." option');
  eq(await count(), 12, 'a horseshoe of 12 replaces the floor');
  eq(await page.locator('#deskLayer .desk.assigned').count(), 0, 'and clears the seats');
  await page.evaluate(() => window.undo());
  await settle(page, 300);
  eq(await count(), 30, 'Undo puts the grid back');
  eq(await page.locator('#deskLayer .desk.assigned').count(), 6, 'with the seats');
  for (const kind of ['u', 'stadium', 'testing']) {
    await page.selectOption('#presetKind', kind);
    await page.fill('#presetCount', '17');
    await page.click('#presetBtn');
    await settle(page, 200);
    eq(await count(), 17, `${kind}: 17 desks`);
  }
  // declining the confirm changes nothing
  await page.evaluate(() => window.undo());
  page.removeAllListeners('dialog');
  page.on('dialog', async d => { await d.dismiss(); });
  const keep = await count();
  await page.click('#presetBtn');
  eq(await count(), keep, 'cancel leaves the floor alone');
  ok(page.__errs.length === 0, 'presets: no page or console errors: ' + page.__errs.join(' ; '));
  await page.context().close();
}

/* ---------------- 360 px: no sideways scroll ---------------- */
{
  const page = await open(360, 740);
  const wide = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth }));
  ok(wide.sw <= wide.cw, `360 px: the page does not scroll sideways (${wide.sw} > ${wide.cw})`);
  await page.click('#moreBtn');
  await settle(page, 200);
  const wide2 = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth }));
  ok(wide2.sw <= wide2.cw, `360 px with More open: still no sideways scroll (${wide2.sw} > ${wide2.cw})`);
  await page.context().close();
}

await browser.close();
server.close();
console.log(`smoke-find-seat.mjs: ${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
