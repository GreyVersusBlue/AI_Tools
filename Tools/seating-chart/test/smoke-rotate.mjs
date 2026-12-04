// smoke-rotate.mjs — "Rotate seats" on the page (improvement list G15, AI-141).
//
//   node Tools/seating-chart/test/smoke-rotate.mjs
//
// 20 students in a 6 x 5 room, one recorded unit, two keep-apart pairs and one pinned seat.
// Rotate seats records today's chart once as "Before rotation", reseats everyone with no Must
// rule broken, the pinned student where they were and nobody else in a seat they have had; one
// Ctrl+Z takes back the record and the chart together; a second rotation the same day records
// nothing. On a phone the button folds behind More. The pure half is rotate.test.mjs.
import { gridDesks, checkConstraints, checkHistoryConstraints } from '../seating.mjs';
import { rng, solve } from '../seating-solve.mjs';
import { serve, launch, prepPage, settle, a11yScan } from '../../board-check/harness.mjs';

const PORT = 8829;
const BASE = `http://127.0.0.1:${PORT}`;
const URL_PAGE = BASE + '/Tools/005-Seating%20Chart%20Generator.html';
const KEY = 'seating-chart-v1';

let passed = 0, failed = 0;
const fails = [];
const ok = (c, l) => { if (c) { passed++; return true; } failed++; fails.push(l); console.log('  FAIL ' + l); return false; };
const eq = (a, b, l) => ok(JSON.stringify(a) === JSON.stringify(b), `${l} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);

/* ---- the fixture (invented names) ---- */
const NAMES = ['Avery Lund', 'Bao Tran', 'Cleo Marsh', 'Dev Okafor', 'Emil Sandoval', 'Fern Ito', 'Gus Halvorsen',
  'Hana Price', 'Ines Varga', 'Jude Abara', 'Kit Moreau', 'Lena Osei', 'Milo Brandt', 'Nia Castell', 'Otto Reyes',
  'Pia Lindqvist', 'Quinn Adler', 'Rosa Ferrante', 'Sami Kowal', 'Tess Ward'];
const students = NAMES.map((name, i) => ({ id: 's' + i, name, note: '', flag: false, photo: '' }));
const desks = gridDesks(6, 5, rng(7)).map((d, i) => ({ ...d, id: 'd' + i, rot: 0, locked: false }));
const base = { id: 'p1', name: 'Period 1', students, desks, assign: {}, apart: [['s1', 's2'], ['s3', 's4']], together: [], layouts: [], history: [] };
const unit1 = solve(base, { seed: 99 }).assign;
const today = solve(base, { seed: 11 }).assign;
const pinDesk = Object.keys(today).find(d => today[d] === 's0');
desks.find(d => d.id === pinDesk).locked = true;
const snap = assign => ({ desks: desks.map(d => ({ id: d.id, x: d.x, y: d.y })), assign, students: students.map(s => ({ id: s.id, name: s.name })) });
const FIXTURE = {
  __v: 1, active: 'p1', theme: 'light', zoom: 'fit', lastFirst: false, numbered: false, mirror: false,
  printNames: true, printPhotos: true, printViolations: true, currentQuarter: 'Q2',
  sections: [{ ...base, desks, assign: today, history: [{ id: 'h-unit1', date: '2026-11-02', label: 'Unit 1', quarter: 'Q2', ...snap(unit1) }] }],
};

const server = await serve(PORT);
const browser = await launch();
const page = await prepPage(browser, BASE, { width: 1280, height: 900 });
console.log('Seating Chart Generator — Rotate seats');

const saved = async () => { await settle(page, 1300); return JSON.parse(await page.evaluate(k => localStorage.getItem(k), KEY)).sections[0]; };
const status = () => page.locator('#status').innerText();
async function load(fixture) {
  await page.goto(URL_PAGE, { waitUntil: 'load' });
  await settle(page, 300);
  await page.evaluate(([k, f]) => { localStorage.clear(); if (f) localStorage.setItem(k, JSON.stringify(f)); }, [KEY, fixture]);
  await page.reload({ waitUntil: 'load' });
  await settle(page, 500);
}
const check = (sec, assign, label) => {
  const full = { ...sec, assign };
  const c = checkConstraints(full);
  ok(c.apartOK, `${label}: both keep-apart pairs are apart`);
  eq(Object.keys(assign).length, 20, `${label}: all 20 students have a desk`);
  eq(assign[pinDesk], 's0', `${label}: the pinned student (Avery) has not moved`);
  const reps = checkHistoryConstraints(full, '').repeats.filter(r => r.studentId !== 's0');
  eq(reps.map(r => r.studentId), [], `${label}: nobody else sits in a seat they have had (Unit 1 or today's)`);
};

try {
  /* ---- refusals ---- */
  await load(null);
  await page.evaluate(() => window.rotateSeats());
  ok(/Add some students first/.test(await status()), 'an empty section: Rotate seats says to add students');
  const unseated = { ...FIXTURE, sections: [{ ...FIXTURE.sections[0], assign: {}, history: [] }] };
  await load(unseated);
  await page.click('#rotateBtn');
  await settle(page, 200);
  ok(/Seat the class first/.test(await status()), 'nobody seated and no history: Rotate seats says to seat the class first');
  eq((await saved()).history.length, 0, 'and records nothing');

  /* ---- the rotation ---- */
  await load(FIXTURE);
  const btn = page.locator('#rotateBtn');
  ok(await btn.isVisible(), 'Rotate seats is in the toolbar at 1280px');
  const order = await page.$$eval('#toolbar .tb-primary button', bs => bs.map(b => b.textContent.trim()));
  eq(order.slice(0, 2), ['Auto-assign', 'Rotate seats'], 'it sits right after Auto-assign');
  await btn.click();
  await settle(page, 300);
  let sec = await saved();
  eq(sec.history.length, 2, 'the chart on the floor was recorded first');
  const rec = sec.history[1];
  eq(rec.label, 'Before rotation', 'as "Before rotation"');
  eq(rec.assign, today, 'and the record is the chart that was on the floor');
  eq(rec.date, await page.evaluate(() => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }), 'dated today');
  check(sec, sec.assign, 'first rotation');
  ok(/Rotated; the old chart is in Seating history/.test(await status()), 'the status line says what happened');
  eq(sec.prefs, undefined, 'the section\'s preferences are not stored or changed by a rotation');

  /* ---- one Ctrl+Z takes back the record and the chart ---- */
  await page.locator('#floor').click({ position: { x: 5, y: 5 } }).catch(() => {});
  await page.evaluate(() => document.activeElement && document.activeElement.blur());
  await page.keyboard.press('Control+z');
  await settle(page, 200);
  sec = await saved();
  eq(sec.assign, today, 'one Ctrl+Z puts the old chart back');
  eq(sec.history.length, 1, 'and takes the "Before rotation" record away with it');

  /* ---- twice the same day: one record ---- */
  await btn.click();
  await settle(page, 300);
  const first = (await saved()).assign;
  await btn.click();
  await settle(page, 300);
  sec = await saved();
  eq(sec.history.length, 2, 'a second rotation the same day adds no record');
  eq(sec.history.filter(h => h.label === 'Before rotation').length, 1, 'there is one "Before rotation" entry');
  ok(JSON.stringify(sec.assign) !== JSON.stringify(first), 'the second rotation still gives a new chart');
  ok(/Rotated\./.test(await status()) && !/Seating history/.test(await status()), 'and the status line does not claim a new record');
  const c2 = checkConstraints(sec);
  ok(c2.apartOK, 'second rotation: both keep-apart pairs are apart');
  eq(sec.assign[pinDesk], 's0', 'second rotation: the pinned student has not moved');

  /* ---- a11y of the toolbar with the Why? button showing ---- */
  const v = await a11yScan(page, { include: '#toolbar' });
  eq(v.map(x => x.id), [], 'the toolbar has no serious or critical axe violation');

  /* ---- phone: behind More ---- */
  await page.setViewportSize({ width: 375, height: 812 });
  await settle(page, 300);
  ok(!(await btn.isVisible()), 'at 375px Rotate seats is folded behind More');
  await page.click('#moreBtn');
  await settle(page, 200);
  ok(await btn.isVisible(), 'and More shows it');
  await page.click('#moreBtn');
} finally {
  await browser.close();
  server.close();
}

console.log(`\n${passed} passed, ${failed} failed`);
if (failed) { console.log(fails.map(f => '  - ' + f).join('\n')); process.exit(1); }
