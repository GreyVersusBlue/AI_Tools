// smoke-donow-plan.mjs — WG03: 010's "Do Now / Agenda" panel shows today's plan from 107 Daily Agenda
// (else 119's week plan) when no Classroom Timer agenda is running.
//
//   node Tools/command-center/test/smoke-donow-plan.mjs   (npm run test:command-center-donow-plan)
//
// Pins: a seeded 107 day shows its Do Now, "I can" and agenda and the link reads "Open Daily Agenda"; a running
// ct_running_v1 agenda still wins; 119 alone gives the week fallback; 004's saved segments are the third
// fallback and the empty hint the fourth; the panel redraws on a Store write; markup in a plan is text; nothing
// is written to 107, 119 or ct_prefs; every text element stays inside its card at 1280x720, 1920x1080 and
// 1024x768 and, in projector mode, plan text is at least 24px at 1280x720; the page does not scroll sideways at 360px.
// Every name here is invented.
import { serve, launch, prepPage, settle } from '../../board-check/harness.mjs';

const PORT = 9780;
const BASE = `http://127.0.0.1:${PORT}`;
const URL_PAGE = BASE + '/Tools/010-command-center-dashboard.html';
const SETTINGS_KEY = 'gvb-command-center:settings';
let passed = 0, failed = 0;
const ok = (c, l) => { if (c) passed++; else { failed++; console.log('  FAIL ' + l); } return !!c; };
const eq = (a, b, l) => ok(a === b, `${l} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);

const server = await serve(PORT);
const browser = await launch();
const page = await prepPage(browser, BASE, { width: 1280, height: 720 });
const NOW = new Date(2026, 11, 15, 10, 0, 0);          // Tuesday 2026-12-15, 10:00 local
await page.clock.setFixedTime(NOW);
const TUE = '2026-12-15';
const wrap = data => JSON.stringify({ v: 1, data });
const AGENDA = { current: TUE, defaults: { className: 'Period 3' }, days: { [TUE]: {
  doNow: 'Solve two warm-up problems on the board.', objective: 'I can add fractions with unlike denominators.', standard: '5.NF.1',
  agenda: [{ t: 'Warm-up', min: 5 }, { t: 'Mini lesson', min: 15 }, { t: 'Practice' }] } } };
const WEEK = { rows: [{ id: 'r1', name: 'Period 3', course: '' }], weeks: { '2026-12-14': { cells: { r1: { 2: {
  topic: 'Ratios', objective: 'Describe a ratio relationship.', doNow: 'Ratio warm-up', activities: 'Notes (10 min)\nPractice', homework: '', materials: '', standard: '' } } } } } };
const RUN = { mode: 'agenda', phase: { status: 'running', segIndex: 0, segments: [{ name: 'Silent Reading' }, { name: 'Notes' }],
  endAt: NOW.getTime() + 240000, totalMs: 300000, agendaTotalMs: 600000 } };

const seed = async (o = {}) => {
  await page.evaluate(([o, K]) => {
    localStorage.clear();
    if (o.agenda) localStorage.setItem('daily-agenda', JSON.stringify({ v: 1, data: o.agenda }));
    if (o.week) localStorage.setItem('lesson-week-grid', JSON.stringify({ v: 1, data: o.week }));
    if (o.run) localStorage.setItem('ct_running_v1', JSON.stringify(o.run));
    if (o.prefs) localStorage.setItem('ct_prefs', JSON.stringify(o.prefs));
    if (o.settings) localStorage.setItem(K, JSON.stringify(o.settings));
  }, [o, SETTINGS_KEY]);
  await page.reload({ waitUntil: 'networkidle' });
  await settle(page, 250);
};
const panel = () => page.evaluate(() => {
  const body = document.querySelector('[data-panel="donow"] .panel-body');
  const a = document.querySelector('[data-panel="donow"] .card-title a');
  return { text: body ? body.innerText : null, html: body ? body.innerHTML : '', link: a ? a.textContent : null, href: a ? a.getAttribute('href') : null, plan: !!(body && body.querySelector('.donow-plan-today')) };
});

await page.goto(URL_PAGE, { waitUntil: 'networkidle' });
console.log('Command Center — Do Now panel from Daily Agenda');

/* a 107 day */
await seed({ agenda: AGENDA });
let p = await panel();
ok(p.plan, '107 day: the plan view is drawn');
ok(/Solve two warm-up problems on the board\./.test(p.text), '107 day: the Do Now is shown');
ok(/I can add fractions with unlike denominators\./.test(p.text), '107 day: the "I can" is shown');
ok(/Warm-up[\s\S]*5m/.test(p.text) && /Mini lesson[\s\S]*15m/.test(p.text) && /Practice/.test(p.text), '107 day: the agenda items and minutes are shown');
eq(p.link, 'Open Daily Agenda', '107 day: the link reads Open Daily Agenda');
ok(/107-daily-agenda/.test(p.href || ''), '107 day: the link goes to Daily Agenda');

/* a running timer wins */
await seed({ agenda: AGENDA, run: RUN });
p = await panel();
ok(!p.plan && /Silent Reading/.test(p.text), 'a running ct_running_v1 agenda still wins over the plan');
eq(p.link, 'Open Classroom Timer', 'running: the link is Classroom Timer');

/* 119 only */
await seed({ week: WEEK });
p = await panel();
ok(p.plan && /Ratio warm-up/.test(p.text) && /Describe a ratio relationship\./.test(p.text), '119 only: the week plan is the fallback');
ok(/Notes[\s\S]*10m/.test(p.text) && /Practice/.test(p.text), '119 only: activities become the agenda');
eq(p.link, 'Open Week Grid', '119 only: the link reads Open Week Grid');
ok(/week plan/.test(p.text), '119 only: it says the plan is from the week plan');

/* 004's saved segments, then the empty hint */
await seed({ prefs: { agenda: { segments: [{ name: 'Do Now', minutes: 5 }, { name: 'Notes', minutes: 15 }] } } });
p = await panel();
ok(!p.plan && /Do Now/.test(p.text) && /2 segments/.test(p.text), 'no plan: 004\'s saved segments are the third fallback');
eq(p.link, 'Open Classroom Timer', 'saved segments: the link is Classroom Timer');
await seed({});
p = await panel();
ok(!p.plan && /No agenda set up yet/.test(p.text), 'nothing at all: the empty hint');

/* a weekend has no plan */
await page.clock.setFixedTime(new Date(2026, 11, 19, 10, 0, 0));
await seed({ agenda: AGENDA, week: WEEK });
p = await panel();
ok(!p.plan, 'a Saturday: no plan is shown');
await page.clock.setFixedTime(NOW);

/* a write redraws the panel */
await seed({});
await page.evaluate(([d]) => { Store.set('daily-agenda', d, { version: 1 }); }, [AGENDA]);
await settle(page, 150);
p = await panel();
ok(p.plan && /Solve two warm-up/.test(p.text), 'a Store write to daily-agenda redraws the panel');
await page.evaluate(() => { const d = Store.get('daily-agenda'); d.days['2026-12-15'].doNow = 'Changed it'; Store.set('daily-agenda', d, { version: 1 }); });
await settle(page, 150);
p = await panel();
ok(/Changed it/.test(p.text), 'a second write shows the new Do Now');

/* markup is text; nothing is written back */
const EVIL = JSON.parse(JSON.stringify(AGENDA));
EVIL.days[TUE].doNow = '<img src=x onerror="window.__pwn=1"> <b>bold</b>';
EVIL.days[TUE].agenda = [{ t: '<script>window.__pwn=2</script>', min: 3 }];
await seed({ agenda: EVIL, prefs: { agenda: { segments: [] } } });
const before = await page.evaluate(() => ['daily-agenda', 'lesson-week-grid', 'ct_prefs'].map(k => localStorage.getItem(k)));
p = await panel();
ok(/<img src=x/.test(p.text) && !(await page.evaluate(() => window.__pwn)), 'markup in a plan is shown as text and never runs');
ok(!/<img/.test(p.html.replace(/&lt;img/g, '')), 'markup in a plan is escaped in the DOM');
await page.evaluate(() => 0); await settle(page, 1200);
const after = await page.evaluate(() => ['daily-agenda', 'lesson-week-grid', 'ct_prefs'].map(k => localStorage.getItem(k)));
eq(JSON.stringify(after), JSON.stringify(before), 'the panel writes nothing to daily-agenda, lesson-week-grid or ct_prefs');

/* layout: the longest plan the caps allow */
const LONG = { days: { [TUE]: { doNow: 'D'.repeat(60) + ' ' + 'warm-up '.repeat(30), objective: 'I can ' + 'explain the very long idea '.repeat(6), standard: '', agenda: Array.from({ length: 8 }, (_, i) => ({ t: `Item ${i + 1} ` + 'Wordwordword '.repeat(10), min: 45 })) } } };
const measure = () => page.evaluate(() => {
  const card = document.querySelector('[data-panel="donow"]'), body = card.querySelector('.donow-plan-today');
  if (!body) return { bad: ['no plan drawn'] };
  const cr = card.getBoundingClientRect(), bad = [];
  body.querySelectorAll('p, li, span, div').forEach(el => {
    const r = el.getBoundingClientRect();
    if (!r.width) return;
    if (r.left < cr.left - 1 || r.right > cr.right + 1) bad.push('outside card: ' + el.className + ' ' + el.textContent.slice(0, 20));
    if (el.scrollWidth > el.clientWidth + 1) bad.push('overflows: ' + el.className + ' ' + el.textContent.slice(0, 20));
  });
  const lis = [...body.querySelectorAll('li')];
  lis.forEach(li => { const [a, b] = li.children; if (a && b && a.getBoundingClientRect().right > b.getBoundingClientRect().left + 1) bad.push('overlap in li: ' + li.textContent.slice(0, 20)); });
  const big = body.querySelector('.dnp-big'), li = body.querySelector('li span');
  return { bad, bigPx: parseFloat(getComputedStyle(big).fontSize), liPx: parseFloat(getComputedStyle(li).fontSize), sx: document.documentElement.scrollWidth <= document.documentElement.clientWidth };
});
for (const [w, h] of [[1280, 720], [1920, 1080], [1024, 768]]) {
  await page.setViewportSize({ width: w, height: h });
  for (const projector of [false, true]) {
    await seed({ agenda: LONG, settings: { projector } });
    await page.setViewportSize({ width: w, height: h });
    await settle(page, 150);
    const m = await measure();
    eq(JSON.stringify(m.bad), '[]', `${w}x${h}${projector ? ' projector' : ''}: every plan text stays inside the card with no overlap`);
    if (projector) ok(m.bigPx >= 24 && m.liPx >= 24, `${w}x${h} projector: plan text is at least 24px (big ${m.bigPx}, item ${m.liPx})`);
  }
}
await page.setViewportSize({ width: 360, height: 740 });
await seed({ agenda: LONG });
await page.setViewportSize({ width: 360, height: 740 });
await settle(page, 150);
const m360 = await measure();
ok(m360.sx, '360px: the page does not scroll sideways');
eq(JSON.stringify(m360.bad), '[]', '360px: plan text stays inside the card');

await browser.close(); server.close && server.close();
console.log(`${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
