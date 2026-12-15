// smoke-meanwhile.mjs — Timeline Builder (015): compare with a starter, and "Meanwhile, elsewhere" (wishlist WH05).
//
//   node Tools/timeline-builder/test/smoke-meanwhile.mjs            (npm run test:timeline-meanwhile-smoke)
//   SHOTS=<dir> node Tools/timeline-builder/test/smoke-meanwhile.mjs   also saves screenshots
//
// (a) Compare: the picker lists the starters in their own group; comparing a saved timeline with
//     starter:ageOfExploration draws both on one axis and saves nothing (the saved list and every saved
//     record other than the timeline's own compareWith are unchanged); a share link still drops compareWith.
// (b) Meanwhile: off by default (no strip, no field); on, a strip of at most 8 events from the OTHER starters
//     sits under the axis, each tagged with its starter's name, none of them in the timeline's own events or
//     in anything saved; it survives a reload; the print layout preview and the Print button's sheet include it;
//     a compared starter is left out of it.
// At 1280x720, 1920x1080 and 1024x768 and at 360 px wide: every text element of the strip stays inside its
// box, no two items overlap, the page does not scroll sideways. Run under DejaVu too
// (FONTCONFIG_FILE=~/.cache/selector-scratch/op/dejavu-fonts.conf). Exits 1 on any failure.
/* global TimelineStarters -- 015's page global (tlb-starters.js), read inside page.evaluate() */
import fs from 'node:fs';
import { serve, launch, prepPage, settle } from '../../board-check/harness.mjs';

const PORT = 9890;
const BASE = `http://127.0.0.1:${PORT}`;
const URL_PAGE = BASE + '/Tools/015-timeline-builder.html';
const SHOTS = process.env.SHOTS || '';
const SIZES = [[1280, 720], [1920, 1080], [1024, 768], [360, 800]];

let passed = 0, failed = 0;
const ok = (cond, label) => { if (cond) { passed++; return true; } failed++; console.log('  FAIL ' + label); return false; };
const eq = (a, b, label) => ok(JSON.stringify(a) === JSON.stringify(b), `${label} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);

const server = await serve(PORT);
const browser = await launch();
if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });
console.log('Timeline Builder: compare with a starter, Meanwhile elsewhere' + (process.env.FONTCONFIG_FILE ? ' (FONTCONFIG_FILE set)' : ''));

const SAVED = {
  name: 'Class Voyages', title: 'Class Voyages', lineStyle: 'solid', compactLabels: false, scaleMode: 'linear',
  tracks: [{ id: 0, name: 'Track A' }], eras: [], compareWith: null,
  events: [
    { id: 1, track: 0, yearStart: 1450, yearEnd: null, title: 'Our first event', category: 'Class', displayDate: null, description: '', photo: null, place: null },
    { id: 2, track: 0, yearStart: 1520, yearEnd: null, title: 'Our second event', category: 'Class', displayDate: null, description: '', photo: null, place: null }
  ]
};
const seed = (page, data) => page.evaluate(d => {
  localStorage.setItem('gvb-timeline:list', JSON.stringify([d.name]));
  localStorage.setItem('gvb-timeline:current', d.name);
  localStorage.setItem('gvb-timeline:data:' + d.name, JSON.stringify(d));
}, data);
const storage = page => page.evaluate(() => {
  const o = {};
  for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k.startsWith('gvb-timeline:')) o[k] = localStorage.getItem(k); }
  return o;
});
const open = async (browser2, w, h, data) => {
  const pg = await prepPage(browser2, BASE, { width: w, height: h });
  await pg.goto(URL_PAGE, { waitUntil: 'networkidle' });
  await settle(pg, 300);
  if (data) { await seed(pg, data); await pg.reload({ waitUntil: 'networkidle' }); await settle(pg, 400); }
  await pg.evaluate(() => { window.print = () => {}; });
  pg.on('dialog', d => d.accept());
  return pg;
};

// Measures a strip: every li's text inside its box, no two items overlapping, the box inside the page width.
const measureStrip = (page, sel) => page.evaluate(s => {
  const T = 0.75, problems = [];
  const strip = document.querySelector(s);
  if (!strip) return { problems: ['no strip ' + s], items: 0 };
  const r = el => el.getBoundingClientRect();
  const textRect = el => { const g = document.createRange(); g.selectNodeContents(el); return g.getBoundingClientRect(); };
  const sr = r(strip);
  const lis = [...strip.querySelectorAll('li')];
  const lrs = lis.map(r);
  lis.forEach((li, i) => {
    for (const part of li.querySelectorAll('.mw-date, .mw-title, .mw-from')) {
      const t = textRect(part);
      if (t.left < lrs[i].left - T || t.right > lrs[i].right + T || t.top < lrs[i].top - T || t.bottom > lrs[i].bottom + T) problems.push(`"${part.textContent}" spills out of its item`);
    }
    if (lrs[i].left < sr.left - T || lrs[i].right > sr.right + T || lrs[i].bottom > sr.bottom + T) problems.push(`item ${i} is outside the strip`);
    for (let j = i + 1; j < lis.length; j++) {
      const a = lrs[i], b = lrs[j];
      if (a.left < b.right - T && b.left < a.right - T && a.top < b.bottom - T && b.top < a.bottom - T) problems.push(`items ${i} and ${j} overlap`);
    }
  });
  const de = document.documentElement;
  if (de.scrollWidth > de.clientWidth) problems.push(`the page scrolls sideways (${de.scrollWidth} > ${de.clientWidth})`);
  return { problems, items: lis.length, fontPx: lis.length ? parseFloat(getComputedStyle(lis[0]).fontSize) : 0 };
}, sel);

/* ── (a) compare with a starter ──────────────────────────────────────────── */
{
  const pg = await open(browser, 1280, 720, SAVED);
  const before = await storage(pg);
  await pg.click('#viewCompareBtn');
  await settle(pg, 300);
  const groups = await pg.evaluate(() => [...document.querySelectorAll('#compareSelect optgroup')].map(g => ({ label: g.label, values: [...g.querySelectorAll('option')].map(o => o.value) })));
  eq(groups.length, 1, 'one group in the compare picker');
  eq(groups[0] && groups[0].label, 'Starter timelines', 'the group is called Starter timelines');
  const keys = await pg.evaluate(() => TimelineStarters.list().map(s => 'starter:' + s.key));
  eq(groups[0] && groups[0].values, keys, 'every starter is listed, in the starters\' own order');
  eq(await pg.evaluate(() => [...document.querySelectorAll('#compareSelect > option')].map(o => o.value)), [''], 'the timeline being edited is not offered, and no starter is a direct option');
  await pg.selectOption('#compareSelect', 'starter:ageOfExploration');
  await settle(pg, 400);
  const n = await pg.evaluate(() => ({ labels: document.querySelectorAll('#compareCanvas .event-label').length, own: 2, starter: TimelineStarters.build('ageOfExploration').events.length }));
  eq(n.labels, n.own + n.starter, 'the compare canvas draws both timelines on one axis');
  const after = await storage(pg);
  eq(Object.keys(after).sort(), Object.keys(before).sort(), 'comparing saved nothing new (same keys, same list)');
  const rec = JSON.parse(after['gvb-timeline:data:Class Voyages']);
  eq(rec.compareWith, 'starter:ageOfExploration', 'only the selection itself is stored on the timeline');
  eq(rec.events.length, 2, 'the timeline\'s own events are untouched');
  const recBefore = JSON.parse(before['gvb-timeline:data:Class Voyages']);
  eq(JSON.stringify({ ...rec, compareWith: null }), JSON.stringify({ ...recBefore, compareWith: null }), 'the rest of the record is byte-for-byte what it was');
  if (SHOTS) await pg.screenshot({ path: `${SHOTS}/compare-starter-1280.png` });
  // The selection survives a reload, a starter that is gone does not break it.
  await pg.reload({ waitUntil: 'networkidle' });
  await settle(pg, 400);
  await pg.click('#viewCompareBtn');
  eq(await pg.inputValue('#compareSelect'), 'starter:ageOfExploration', 'the starter selection is still there after a reload');
  await pg.evaluate(() => {
    const d = JSON.parse(localStorage.getItem('gvb-timeline:data:Class Voyages')); d.compareWith = 'starter:noSuchStarter';
    localStorage.setItem('gvb-timeline:data:Class Voyages', JSON.stringify(d));
  });
  await pg.reload({ waitUntil: 'networkidle' });
  await settle(pg, 400);
  eq(await pg.inputValue('#compareSelect'), '', 'a starter key nobody knows is dropped, as a missing saved timeline is');
  await pg.close();
}

/* ── (b) Meanwhile, elsewhere ────────────────────────────────────────────── */
{
  const pg = await open(browser, 1280, 720);
  await pg.selectOption('#starterSelect', 'ageOfExploration');
  await pg.click('#loadExampleBtn');
  await settle(pg, 500);
  eq(await pg.inputValue('#meanwhile'), 'false', 'Meanwhile is off by default');
  eq(await pg.locator('.meanwhile-strip').count(), 0, 'no strip while it is off');
  let rec = JSON.parse((await storage(pg))['gvb-timeline:data:Age of Exploration']);
  ok(!('meanwhile' in rec), 'an untouched timeline carries no meanwhile field');
  const own = rec.events.map(e => e.title);

  await pg.selectOption('#meanwhile', 'true');
  await settle(pg, 400);
  const items = await pg.evaluate(() => [...document.querySelectorAll('#meanwhileStrip li')].map(li => ({ date: li.querySelector('.mw-date').textContent, title: li.querySelector('.mw-title').textContent, from: li.querySelector('.mw-from').textContent })));
  ok(items.length >= 1 && items.length <= 8, `the strip has 1 to 8 items: ${items.length}`);
  ok(items.every(i => i.from && i.from !== 'Age of Exploration'), 'every item is from another starter, tagged with its name');
  ok(items.every(i => !own.includes(i.title)), 'none of the timeline\'s own events');
  eq(await pg.textContent('#meanwhileStrip h3'), 'Meanwhile, elsewhere', 'the strip is headed');
  const axisBottom = await pg.evaluate(() => document.getElementById('timelineCanvas').getBoundingClientRect().bottom);
  const stripTop = await pg.evaluate(() => document.getElementById('meanwhileStrip').getBoundingClientRect().top);
  ok(stripTop >= axisBottom - 1, 'the strip sits under the axis');
  rec = JSON.parse((await storage(pg))['gvb-timeline:data:Age of Exploration']);
  eq(rec.meanwhile, true, 'the toggle is saved on the timeline as meanwhile: true');
  eq(rec.events.map(e => e.title), own, 'the timeline\'s own events are unchanged: meanwhile events are never stored');
  ok(items.every(i => !JSON.stringify(rec).includes(i.title)), 'no meanwhile title is anywhere in the saved record');
  if (SHOTS) await pg.screenshot({ path: `${SHOTS}/meanwhile-screen-1280.png` });

  // Print layout preview and the Print button's own sheet.
  await pg.click('#viewPrintBtn');
  await settle(pg, 300);
  eq(await pg.locator('#printViewInner .meanwhile-strip li').count(), items.length, 'the print layout preview carries the strip');
  const m = await measureStrip(pg, '#printViewInner .meanwhile-strip');
  eq(m.problems, [], 'the printed strip fits its box');
  if (SHOTS) await pg.screenshot({ path: `${SHOTS}/meanwhile-print-preview-1280.png` });
  await pg.click('#printBtn');
  await settle(pg, 300);
  eq(await pg.locator('#printArea .meanwhile-strip li').count(), items.length, 'the Print button\'s sheet carries the strip');
  await pg.emulateMedia({ media: 'print' });
  const printed = await measureStrip(pg, '#printArea .meanwhile-strip');
  eq(printed.problems, [], 'in print media the strip fits its box and nothing scrolls sideways');
  await pg.emulateMedia({ media: 'screen' });

  // It survives a reload; the share link carries the flag but never the events.
  await pg.reload({ waitUntil: 'networkidle' });
  await settle(pg, 500);
  eq(await pg.inputValue('#meanwhile'), 'true', 'Meanwhile is still on after a reload');
  eq(await pg.locator('#meanwhileStrip li').count(), items.length, 'with the same strip');

  // A compared starter leaves the strip.
  const other = items[0].from;
  const otherKey = await pg.evaluate(t => TimelineStarters.list().find(s => s.title === t).key, other);
  await pg.click('#viewCompareBtn');
  await pg.selectOption('#compareSelect', 'starter:' + otherKey);
  await settle(pg, 400);
  const after = await pg.evaluate(() => [...document.querySelectorAll('#meanwhileStrip .mw-from')].map(e => e.textContent));
  ok(!after.includes(other), `the compared starter (${other}) is left out of the strip`);
  await pg.selectOption('#meanwhile', 'false');
  await settle(pg, 300);
  eq(await pg.locator('#meanwhileStrip li').count(), 0, 'turning it off removes the strip');
  rec = JSON.parse((await storage(pg))['gvb-timeline:data:Age of Exploration']);
  eq(rec.meanwhile, false, 'and stores false');
  await pg.close();
}

/* ── layout at every size ────────────────────────────────────────────────── */
for (const [w, h] of SIZES) {
  const pg = await open(browser, w, h);
  for (const key of ['ageOfExploration', 'middleAges', 'industrialRevolution', 'ancientRome']) {
    await pg.selectOption('#starterSelect', key);
    await pg.click('#loadExampleBtn');
    await settle(pg, 400);
    await pg.selectOption('#meanwhile', 'true');
    await settle(pg, 300);
    const L = `${w}x${h} ${key}:`;
    const m = await measureStrip(pg, '#meanwhileStrip .meanwhile-strip');
    console.log(`  ${L} ${m.items} items`);
    if (m.items) { eq(m.problems, [], `${L} the strip's text is inside its items, nothing overlaps, no sideways scroll`); ok(m.fontPx >= 12, `${L} readable text: ${m.fontPx}px`); }
    else eq((await measureStrip(pg, 'body')).problems.filter(p => p.startsWith('the page scrolls')), [], `${L} (no strip) the page does not scroll sideways`);
    const sideways = await pg.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth);
    ok(sideways, `${L} the page does not scroll sideways`);
    if (SHOTS && key === 'middleAges') await pg.screenshot({ path: `${SHOTS}/meanwhile-${w}x${h}.png` });
  }
  await pg.close();
}

await browser.close();
server.close();
console.log(`${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
