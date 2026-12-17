// smoke-attention.mjs — WG04 part a: 010's "Needs attention" panel.
//
//   node Tools/command-center/test/smoke-attention.mjs   (npm run test:command-center-attention)
//
// Pins: with no data the panel says "Nothing needs attention."; seeded keys give the counts with the right
// words (one/many), each a link to its tool (006, 124, 068, 001); a zero among non-zero rows reads "None";
// the follow-ups row is absent while no contact-log entry has a follow-up date and appears once one does;
// projector mode hides the panel; an old saved layout gets the panel appended with its order kept; the Home
// layout leaves it off; NO STUDENT NAME in the panel's DOM or in the phone remote's state, and no count in
// the remote state; nothing is written to any key; a storage event redraws it; the panel stays inside its
// card at 1280x720, 1920x1080 and 1024x768 and the page does not scroll sideways at 360px.
// Every name here is invented.
import { serve, launch, prepPage, settle } from '../../board-check/harness.mjs';

const PORT = 10285;
const BASE = `http://127.0.0.1:${PORT}`;
const URL_PAGE = BASE + '/Tools/010-command-center-dashboard.html';
const SETTINGS_KEY = 'gvb-command-center:settings';
let passed = 0, failed = 0;
const ok = (c, l) => { if (c) passed++; else { failed++; console.log('  FAIL ' + l); } return !!c; };
const eq = (a, b, l) => ok(a === b, `${l} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);

const server = await serve(PORT);
const browser = await launch();
const page = await prepPage(browser, BASE, { width: 1280, height: 720 });
const NOW = new Date(2026, 11, 15, 10, 0, 0);
await page.clock.setFixedTime(NOW);
const TODAY = '2026-12-15';
const at = (h, m = 0) => new Date(2026, 11, 15, h, m, 0).getTime();
const NAMES = ['Zed Quillfeather', 'Mara Pennywhistle', 'Oro Vanterpool', 'Ilsa Brackenridge', 'Tobin Hartsfield'];

const FLAGS = { version: 1, flags: { s1: { absent: TODAY }, s2: { absent: TODAY }, s3: { absent: '2026-12-14' } } };
const MWT = { v: 1, data: { v: 1, current: 'Period 1', sections: { 'Period 1': { rosterName: '',
  students: [{ id: 'a', name: NAMES[0] }, { id: 'b', name: NAMES[1] }, { id: 'c', name: NAMES[2] }],
  assignments: [{ id: 'x1', title: 'One', due: '' }, { id: 'x2', title: 'Two', due: '' }],
  cells: { x1: { a: 'M', b: 'M', c: 'M' }, x2: { a: 'M', b: 'L', c: 'M' } } } } } };            // a and c have 2 M
const HALL = { sets: { 'Period 1': { destinations: [{ id: 'd1', label: 'Restroom', overtimeMin: 5 }],
  log: [{ destId: 'd1', name: NAMES[3], outMs: at(9), durationMin: 9 }],
  outNow: [{ id: 'o1', name: NAMES[4], destId: 'd1', destLabel: 'Restroom', outMs: at(10) - 8 * 60000 }] } } };   // one in the log, one still out: 2
const PCL_NODATES = [{ student: NAMES[0], date: TODAY, method: 'Email', reason: 'Other' }];
const PCL = [{ student: NAMES[0], followUp: '2026-12-14' }, { student: NAMES[1], followUp: TODAY }, { student: NAMES[2], followUp: '2026-12-20' }];

const seed = async (o = {}) => {
  await page.evaluate(([o, K]) => {
    localStorage.clear();
    if (o.flags) localStorage.setItem('crh_flags_v1', JSON.stringify(o.flags));
    if (o.mwt) localStorage.setItem('mwt_v1', JSON.stringify(o.mwt));
    if (o.pcl) localStorage.setItem('pcl_entries_v1', JSON.stringify(o.pcl));
    if (o.hall) localStorage.setItem('hall-pass-log-sections', JSON.stringify(o.hall));
    if (o.settings) localStorage.setItem(K, JSON.stringify(o.settings));
  }, [o, SETTINGS_KEY]);
  await page.reload({ waitUntil: 'networkidle' });
  await settle(page, 250);
};
const panel = () => page.evaluate(() => {
  const card = document.querySelector('[data-panel="attention"]');
  if (!card) return null;
  const rows = [...card.querySelectorAll('a.attn-item')].map(a => ({
    key: a.getAttribute('data-attn'), text: a.innerText.replace(/\s+/g, ' ').trim(), href: a.getAttribute('href'),
    n: a.querySelector('.attn-count').textContent }));
  return { rows, text: card.innerText.replace(/\s+/g, ' ').trim(), html: card.innerHTML, shown: getComputedStyle(card).display !== 'none',
    nothing: !!card.querySelector('#attnNothing'), title: card.querySelector('.card-title').innerText.trim() };
});
const keysDump = () => page.evaluate(() => JSON.stringify(Object.keys(localStorage).sort().map(k => [k, localStorage.getItem(k)])));

await page.goto(URL_PAGE, { waitUntil: 'networkidle' });
console.log('Command Center: Needs attention panel');

/* nothing stored */
await seed();
let p = await panel();
ok(p, 'the panel is on a fresh board');
eq(p.title.toLowerCase(), 'needs attention', 'the panel is titled Needs attention');
ok(p.nothing && /Nothing needs attention\./.test(p.text), 'no data: "Nothing needs attention."');
eq(p.rows.length, 0, 'no data: no rows');

/* seeded, no follow-up dates anywhere */
await seed({ flags: FLAGS, mwt: MWT, pcl: PCL_NODATES, hall: HALL });
p = await panel();
const by = k => p.rows.find(r => r.key === k);
eq(p.rows.length, 3, 'three rows while no entry has a follow-up date');
ok(!by('followUpsDue'), 'the follow-ups row is not drawn');
eq(by('absentToday').text, '2 absent today', 'absent today: 2');
eq(by('missing2plus').text, '2 with 2+ missing', 'missing: 2 students with 2+ M');
eq(by('passesOver').text, '2 passes ran over today', 'passes: the logged one and the one still out');
ok(/006-class-roster-hub\.html$/.test(by('absentToday').href), 'absent links to 006');
ok(/124-missing-work-tracker\.html$/.test(by('missing2plus').href), 'missing links to 124');
ok(/001-hall-pass-log\.html$/.test(by('passesOver').href), 'passes link to 001');
ok(p.shown, 'the panel shows in normal mode');

/* follow-ups on, and a zero among others */
await seed({ pcl: PCL, mwt: MWT });
p = await panel();
eq(p.rows.length, 4, 'with follow-up dates all four rows are drawn');
eq(by('followUpsDue').text, '2 follow-ups due', 'follow-ups: 2 due');
ok(/068-parent-contact-log\.html$/.test(by('followUpsDue').href), 'follow-ups link to 068');
eq(by('absentToday').text, 'None absent today', 'a zero reads None');
eq(by('passesOver').n, 'None', 'a zero count is the word None');
await seed({ pcl: [{ student: NAMES[0], followUp: TODAY }] });
p = await panel();
eq(by('followUpsDue').text, '1 follow-up due', 'one follow-up reads in the singular');
await seed({ hall: { sets: { P: { destinations: [{ id: 'd', overtimeMin: 2 }], log: [{ destId: 'd', outMs: at(9), durationMin: 3 }], outNow: [] } } } });
p = await panel();
eq(by('passesOver').text, '1 pass ran over today', 'one pass reads in the singular');

/* privacy: no name in the panel or the remote state; counts not on the remote; nothing written */
await seed({ flags: FLAGS, mwt: MWT, pcl: PCL, hall: HALL });
p = await panel();
const dump0 = await keysDump();
await settle(page, 1200);
const remote = await page.evaluate(() => JSON.stringify(window.__ccRemoteSnapshot()));
for (const n of NAMES) {
  ok(!p.html.includes(n) && !p.text.includes(n) && !p.html.includes(n.split(' ')[0]) && !p.html.includes(n.split(' ')[1]), `no name in the panel DOM: ${n.split(' ')[0]}`);
}
/* The existing Hall Pass panel's remote list already carries who is out; only the other names must be absent. */
for (const n of NAMES.slice(0, 4)) ok(!remote.includes(n), `no name in the remote state: ${n.split(' ')[0]}`);
ok(!/attention|absentToday|missing2plus|followUpsDue|passesOver/i.test(remote), 'nothing about the panel is on the remote');
eq(await keysDump(), dump0, 'the panel writes no key');
ok(!/class|period/i.test(p.text.replace(/passes ran over today/, '')), 'no class name beside a count');

/* projector mode */
await page.click('#projectorBtn');
await settle(page, 150);
p = await panel();
ok(p && !p.shown, 'projector mode hides the panel');
await page.click('#exitProjectorBtn');
await settle(page, 150);
ok((await panel()).shown, 'leaving projector mode shows it again');

/* layouts: an old saved layout gets the panel appended, order kept; the Home layout leaves it off */
const OLD = ['hallpass', 'timer', 'motd'].map(id => ({ id, on: true }));
await seed({ settings: { panels: OLD }, flags: FLAGS });
const order = await page.evaluate(() => [...document.querySelectorAll('#board .card')].map(c => c.dataset.panel));
eq(JSON.stringify(order.slice(0, 3)), JSON.stringify(['hallpass', 'timer', 'motd']), 'an old layout keeps its saved panel order');
eq(order[order.length - 1], 'attention', 'the new panel is appended after the saved ones');
await page.click('#panelConfigBtn');
await page.click('#homeLayoutBtn');
await settle(page, 200);
ok(await page.evaluate(() => !document.querySelector('[data-panel="attention"]')), 'the Home layout does not include the panel');

/* a storage event redraws it */
await seed({ flags: FLAGS });
p = await panel();
eq(p.rows.find(r => r.key === 'missing2plus').n, 'None', 'missing reads None before the change');
await page.evaluate(() => { localStorage.setItem('mwt_v1', JSON.stringify({ v: 1, data: { sections: { P: { students: [{ id: 'a' }], assignments: [{ id: 'x' }, { id: 'y' }], cells: { x: { a: 'M' }, y: { a: 'M' } } } } } })); window.dispatchEvent(new StorageEvent('storage', { key: 'mwt_v1' })); });
await settle(page, 150);
p = await panel();
eq(p.rows.find(r => r.key === 'missing2plus').text, '1 with 2+ missing', 'a storage event for mwt_v1 redraws the panel');

/* layout */
const measure = () => page.evaluate(() => {
  const card = document.querySelector('[data-panel="attention"]'), cr = card.getBoundingClientRect(), bad = [];
  card.querySelectorAll('li, a, span, p').forEach(el => {
    const r = el.getBoundingClientRect();
    if (!r.width) return;
    if (r.left < cr.left - 1 || r.right > cr.right + 1) bad.push('outside card: ' + el.className + ' ' + el.textContent.slice(0, 20));
    if (el.scrollWidth > el.clientWidth + 1) bad.push('overflows: ' + el.className + ' ' + el.textContent.slice(0, 20));
  });
  card.querySelectorAll('a.attn-item').forEach(a => { const [c, t] = a.children; if (c.getBoundingClientRect().right > t.getBoundingClientRect().left + 1) bad.push('overlap: ' + a.textContent.slice(0, 20)); });
  return { bad, sx: document.documentElement.scrollWidth <= document.documentElement.clientWidth };
});
const BIG = { flags: { version: 1, flags: Object.fromEntries(Array.from({ length: 400 }, (_, i) => ['s' + i, { absent: TODAY }])) }, pcl: PCL, mwt: MWT, hall: HALL };
for (const [w, h] of [[1280, 720], [1920, 1080], [1024, 768], [360, 740]]) {
  await page.setViewportSize({ width: w, height: h });
  await seed(BIG);
  await page.setViewportSize({ width: w, height: h });
  await settle(page, 150);
  const m = await measure();
  eq(JSON.stringify(m.bad), '[]', `${w}x${h}: every text stays inside the card with no overlap`);
  ok(m.sx, `${w}x${h}: the page does not scroll sideways`);
}

await browser.close(); server.close && server.close();
console.log(`${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
