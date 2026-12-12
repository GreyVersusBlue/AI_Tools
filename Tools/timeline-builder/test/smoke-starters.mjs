// smoke-starters.mjs — Timeline Builder (015) starter menu in the browser (improvement list H05).
//
//   node Tools/timeline-builder/test/smoke-starters.mjs            (npm run test:timeline-starters-smoke)
//   SHOTS=<dir> node Tools/timeline-builder/test/smoke-starters.mjs   also saves screenshots
//
// For every entry in the Starter menu (the American Revolution example and each starter), at 1280x720,
// 1920x1080 and 1024x768:
//   - "Load starter" opens it as a new saved timeline with its events and eras, and the screen shows one
//     era band and one era label per era;
//   - every text element stays inside its container: each event label's date and title (measured with a
//     Range over the text, never a guessed width) inside the label box, each era label inside the canvas
//     and inside its own band, every event label inside the timeline's scroll area;
//   - nothing overlaps: no two event labels, no two era labels, no era label over an event label;
//   - the page itself never scrolls sideways (a long canvas scrolls inside .timeline-scroll), and at
//     360 px wide neither (every entry loaded);
// Then, once per entry, "Map + timeline print" builds its page: one pin badge on the strip per placed
// event, every map pin inside the map box, one era band per era on the strip, and, in print media, every
// key item and legend item inside the page with its text inside its box, no two map badges overlapping,
// and no badge shared by two different places (one badge for two events is only for one place).
// The menu itself: the example is first and selected, so "Load starter" untouched is the old "Load
// example"; the confirm names the starter. Run it under DejaVu too
// (FONTCONFIG_FILE=~/.cache/selector-scratch/op/dejavu-fonts.conf), since CI renders with DejaVu only.
//
// window.print is stubbed: headless print() never fires afterprint, so the built DOM is what is checked.
// Exits 1 on any failure.
/* global TimelineExample -- 015's page global (tlb-example.js), read inside page.evaluate() */
import fs from 'node:fs';
import path from 'node:path';
import { serve, launch, prepPage, settle } from '../../board-check/harness.mjs';

const PORT = 9161;
const BASE = `http://127.0.0.1:${PORT}`;
const URL_PAGE = BASE + '/Tools/015-timeline-builder.html';
const SHOTS = process.env.SHOTS || '';
const SIZES = [[1280, 720], [1920, 1080], [1024, 768]];
// The smallest a starter's strip titles may print, in CSS px (8 px is the smallest print a student can read at arm's
// length). History: Egypt's 3,000 years printed at about 1.9px before the map print capped its width; AI-300 kept the
// poster width that prints largest and trimmed the white above and below, and the smallest starter went from about
// 6.1px to about 7.0px (6.4px under DejaVu Sans); AI-308 moved 42 px from the map to the strip (map 372 -> 290, strip
// 218 -> 300), tried three narrower poster widths and cut the pin cluster distance from 6 to 3 px (Memphis and Giza
// shared a badge on the shorter map); the smallest is now about 8.1px under DejaVu Sans, 8.9px under the default.
const MIN_TITLE_PX = 8.0;

let passed = 0, failed = 0;
const ok = (cond, label) => {
  if (cond) { passed++; return true; }
  failed++; console.log('  FAIL ' + label); return false;
};
const eq = (a, b, label) => ok(a === b, `${label} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);

const server = await serve(PORT);
const browser = await launch();
if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });

console.log('Timeline Builder: starter menu, layout and map print' + (process.env.FONTCONFIG_FILE ? ' (FONTCONFIG_FILE set)' : ''));

const currentTimeline = page => page.evaluate(() => {
  const name = localStorage.getItem('gvb-timeline:current');
  const raw = localStorage.getItem('gvb-timeline:data:' + name);
  return raw ? JSON.parse(raw) : null;
});

// Measures the screen timeline. Returns a list of problems, each a sentence.
const measureScreen = page => page.evaluate(() => {
  const T = 0.75;
  const problems = [];
  const r = el => el.getBoundingClientRect();
  const textRect = el => { const g = document.createRange(); g.selectNodeContents(el); return g.getBoundingClientRect(); };
  const inside = (a, b) => a.left >= b.left - T && a.right <= b.right + T && a.top >= b.top - T && a.bottom <= b.bottom + T;
  const overlap = (a, b) => a.left < b.right - T && b.left < a.right - T && a.top < b.bottom - T && b.top < a.bottom - T;
  const canvas = document.getElementById('timelineCanvas');
  const scroll = canvas.closest('.timeline-scroll');
  const cr = r(canvas);
  const sr = r(scroll);
  const area = { left: cr.left - (cr.left - sr.left), right: cr.right + 16, top: cr.top, bottom: cr.bottom };
  const labels = [...canvas.querySelectorAll('.event-label')];
  const lrs = labels.map(r);
  labels.forEach((l, i) => {
    const name = l.textContent.trim().slice(0, 40);
    for (const part of l.querySelectorAll('.lbl-date, .lbl-title')) {
      if (!part.textContent.trim()) continue;
      if (!inside(textRect(part), lrs[i])) problems.push(`text "${part.textContent.trim()}" spills out of its label`);
      if (part.scrollWidth > part.clientWidth + 1) problems.push(`text "${part.textContent.trim()}" overflows its line`);
    }
    if (!inside(lrs[i], area)) problems.push(`label "${name}" is outside the timeline area`);
  });
  for (let i = 0; i < labels.length; i++) for (let j = i + 1; j < labels.length; j++) {
    if (overlap(lrs[i], lrs[j])) problems.push(`labels overlap: "${labels[i].textContent.trim().slice(0, 30)}" / "${labels[j].textContent.trim().slice(0, 30)}"`);
  }
  const bands = [...canvas.querySelectorAll('.era-band')];
  const eraLabels = [...canvas.querySelectorAll('.era-label')];
  const ers = eraLabels.map(r);
  eraLabels.forEach((e, i) => {
    const tr = textRect(e);
    const br = bands[i] ? r(bands[i]) : null;
    if (!inside(ers[i], { left: cr.left, right: cr.right, top: cr.top, bottom: cr.bottom })) problems.push(`era label "${e.textContent}" is outside the canvas`);
    if (br && !(tr.left >= br.left - T && tr.right <= br.right + T)) problems.push(`era label "${e.textContent}" runs past its band`);
    for (let j = i + 1; j < eraLabels.length; j++) if (overlap(ers[i], ers[j])) problems.push(`era labels overlap: "${e.textContent}" / "${eraLabels[j].textContent}"`);
    lrs.forEach((lr, k) => { if (overlap(ers[i], lr)) problems.push(`era label "${e.textContent}" covers event label "${labels[k].textContent.trim().slice(0, 30)}"`); });
  });
  return { problems, bands: bands.length, eraLabels: eraLabels.map(e => e.textContent), labels: labels.length };
});

const page = await prepPage(browser, BASE, { width: 1920, height: 1080 });
await page.goto(URL_PAGE, { waitUntil: 'networkidle' });
await settle(page, 400);
await page.evaluate(() => { window.__printCalls = 0; window.print = () => { window.__printCalls++; }; });

/* ── the menu ─────────────────────────────────────────────────────────── */
const menu = await page.evaluate(() => [...document.querySelectorAll('#starterSelect option')].map(o => ({ key: o.value, title: o.textContent })));
const listed = await page.evaluate(() => TimelineExample.list().map(s => s.key));
eq(menu.map(m => m.key).join(','), listed.join(','), 'the Starter menu lists TimelineExample.list() in order');
ok(menu.length >= 6, 'the menu has the example and the starters: ' + menu.length);
eq(await page.inputValue('#starterSelect'), 'americanRevolution', 'the menu opens on the American Revolution example');
eq((await page.textContent('#loadExampleBtn')).trim(), 'Load starter', 'the button says Load starter');
eq(await page.evaluate(() => document.querySelector('label[for="starterSelect"]')?.textContent.trim()), 'Starter:', 'the menu has a visible label');

// Untouched, it is the old Load example: same timeline, same note.
await page.click('#loadExampleBtn');
await settle(page, 400);
const ex = await currentTimeline(page);
eq(ex.name, 'American Revolution', 'Load starter untouched opens the American Revolution example');
ok(/Opened the example timeline/.test(await page.textContent('#shareNote')), 'with the example\'s own note');

// Over a timeline with events, the confirm names the starter, and Cancel changes nothing.
let asked = '';
page.once('dialog', d => { asked = d.message(); d.dismiss(); });
await page.selectOption('#starterSelect', 'ancientRome');
await page.click('#loadExampleBtn');
await settle(page, 300);
ok(/starter timeline “Ancient Rome”/.test(asked) && /stays saved/.test(asked), 'the confirm names the starter: ' + JSON.stringify(asked));
eq((await currentTimeline(page)).name, 'American Revolution', 'Cancel leaves the open timeline alone');
await page.close();

/* ── every entry at every size ────────────────────────────────────────── */
for (const [w, h] of SIZES) {
  const pg = await prepPage(browser, BASE, { width: w, height: h });
  await pg.goto(URL_PAGE, { waitUntil: 'networkidle' });
  await settle(pg, 300);
  pg.on('dialog', d => d.accept());
  for (const m of menu) {
    await pg.selectOption('#starterSelect', m.key);
    await pg.click('#loadExampleBtn');
    await settle(pg, 350);
    const tl = await currentTimeline(pg);
    const L = `${w}x${h} ${m.key}:`;
    const expected = await pg.evaluate(k => TimelineExample.buildKey(k), m.key);
    eq(tl.events.length, expected.events.length, `${L} all events saved`);
    eq(tl.eras.length, expected.eras.length, `${L} all eras saved`);
    const meas = await measureScreen(pg);
    eq(meas.bands, expected.eras.length, `${L} one era band per era on screen`);
    eq(meas.eraLabels.join('|'), expected.eras.map(e => e.label).join('|'), `${L} era labels named`);
    eq(meas.labels, expected.events.length, `${L} one label per event`);
    const widths = await pg.evaluate(() => ({ doc: document.documentElement.scrollWidth, win: window.innerWidth }));
    ok(widths.doc <= widths.win, `${L} the page does not scroll sideways; the timeline scrolls in its own box (${widths.doc} > ${widths.win})`);
    ok(meas.problems.length === 0, `${L} text inside its containers, nothing overlapping: ${meas.problems.slice(0, 6).join('; ')}`);
    if (m.key !== 'americanRevolution') {
      ok(new RegExp('Opened the starter timeline as “' + expected.name).test(await pg.textContent('#shareNote')), `${L} the note names it`);
    }
    if (SHOTS && w === 1920 && m.key !== 'americanRevolution') {
      await pg.evaluate(() => {
        const sc = document.querySelector('.timeline-scroll');
        sc.scrollLeft = 0;
        window.scrollTo(0, Math.max(0, sc.getBoundingClientRect().top + window.scrollY - 420));
      });
      await pg.screenshot({ path: path.join(SHOTS, `screen-${m.key}-1920x1080.png`) });
    }
  }
  await pg.close();
}

/* ── a 360 px phone: the page never scrolls sideways ──────────────────── */
{
  const ph = await prepPage(browser, BASE, { width: 360, height: 740 });
  await ph.goto(URL_PAGE, { waitUntil: 'networkidle' });
  await settle(ph, 300);
  ph.on('dialog', d => d.accept());
  for (const m of menu) {
    await ph.selectOption('#starterSelect', m.key);
    await ph.click('#loadExampleBtn');
    await settle(ph, 300);
    const wd = await ph.evaluate(() => ({ s: document.documentElement.scrollWidth, c: document.documentElement.clientWidth }));
    ok(wd.s <= wd.c, `360px ${m.key}: the page does not scroll sideways (${wd.s} > ${wd.c})`);
  }
  await ph.close();
}

/* ── the map + timeline print, once per entry ─────────────────────────── */
const pp = await prepPage(browser, BASE, { width: 1920, height: 1080 });
await pp.goto(URL_PAGE, { waitUntil: 'networkidle' });
await settle(pp, 300);
pp.on('dialog', d => d.accept());
await pp.evaluate(() => { window.__printCalls = 0; window.print = () => { window.__printCalls++; }; });
for (const m of menu) {
  const L = `print ${m.key}:`;
  await pp.selectOption('#starterSelect', m.key);
  await pp.click('#loadExampleBtn');
  await settle(pp, 300);
  const expected = await pp.evaluate(k => TimelineExample.buildKey(k), m.key);
  const placed = expected.events.filter(e => e.place && Number.isFinite(e.place.lat)).length;
  await pp.click('#mapPrintToggleBtn');
  await settle(pp, 150);
  await pp.evaluate(() => { window.__printCalls = 0; });
  await pp.click('#btnMapPrintGo');
  await pp.waitForFunction(() => window.__printCalls > 0, null, { timeout: 60000 });
  await settle(pp, 300);
  const built = await pp.evaluate(() => {
    const box = document.querySelector('#mapPrintPages .mapBox');
    return {
      pages: document.querySelectorAll('#mapPrintPages .mapPage').length,
      w: parseFloat(box.style.width), h: parseFloat(box.style.height),
      pins: [...document.querySelectorAll('#mapPrintPages .mapDot')].map(d => ({ left: parseFloat(d.style.left), top: parseFloat(d.style.top) })),
      badges: document.querySelectorAll('#mapPrintPages .mapStrip .pin-num').length,
      markers: document.querySelectorAll('#mapPrintPages .mapStrip .marker').length,
      stripBands: document.querySelectorAll('#mapPrintPages .mapStrip .era-band').length,
      // The strip is the screen timeline scaled to fit; this is how big its .78rem titles print.
      titlePx: (() => {
        const inner = document.querySelector('#mapPrintPages .mapStrip > div');
        const m = inner && /scale\(([\d.]+)\)/.exec(inner.style.transform);
        return m ? +(parseFloat(m[1]) * 0.78 * parseFloat(getComputedStyle(document.documentElement).fontSize)).toFixed(2) : 0;
      })(),
    };
  });
  eq(built.pages, 1, `${L} one page`);
  eq(built.badges, placed, `${L} one pin badge on the strip per placed event`);
  eq(built.markers, expected.events.length, `${L} every event on the strip`);
  eq(built.stripBands, expected.eras.length, `${L} its era bands on the strip`);
  console.log(`  ${m.key}: strip titles print at ${built.titlePx}px`);
  ok(built.titlePx >= MIN_TITLE_PX, `${L} strip titles print at least ${MIN_TITLE_PX}px (got ${built.titlePx})`);
  ok(built.pins.length >= 1 && built.pins.every(p => p.left > 0 && p.left < built.w && p.top > 0 && p.top < built.h),
    `${L} every map pin inside the map box (${built.pins.length} pins)`);

  await pp.emulateMedia({ media: 'print' });
  await settle(pp, 200);
  const printProblems = await pp.evaluate(() => {
    const T = 0.75, out = [];
    const r = el => el.getBoundingClientRect();
    const textRect = el => { const g = document.createRange(); g.selectNodeContents(el); return g.getBoundingClientRect(); };
    const inside = (a, b) => a.left >= b.left - T && a.right <= b.right + T && a.top >= b.top - T && a.bottom <= b.bottom + T;
    const overlap = (a, b) => a.left < b.right - T && b.left < a.right - T && a.top < b.bottom - T && b.top < a.bottom - T;
    const pg = document.querySelector('#mapPrintPages .mapPage');
    const pr = r(pg);
    if (pr.width === 0) return ['the page is not shown in print media'];
    const items = [...pg.querySelectorAll('.mapKeyItem, .legend-item')];
    items.forEach(it => {
      if (!inside(textRect(it), pr)) out.push(`"${it.textContent.trim()}" runs off the page`);
      if (!inside(textRect(it), r(it))) out.push(`"${it.textContent.trim()}" spills out of its box`);
    });
    const strip = pg.querySelector('.mapStrip');
    const sr = r(strip);
    const labels = [...strip.querySelectorAll('.event-label')];
    const lrs = labels.map(r);
    labels.forEach((l, i) => {
      if (!inside(lrs[i], sr)) out.push(`strip label "${l.textContent.trim().slice(0, 30)}" is cut off by the strip`);
      for (let j = i + 1; j < labels.length; j++) if (overlap(lrs[i], lrs[j])) out.push(`strip labels overlap: "${l.textContent.trim().slice(0, 25)}" / "${labels[j].textContent.trim().slice(0, 25)}"`);
    });
    const pins = [...pg.querySelectorAll('.mapPin')];
    const box = r(pg.querySelector('.mapBox'));
    pins.forEach(p => { if (!inside(textRect(p), box)) out.push(`map pin "${p.textContent}" runs off the map`); });
    // A badge shared by two events is only for one place (Paris twice); two different places under one
    // badge ("Thebes / Deir el-Bahri") read as one blob on the map, and two badges must not overlap.
    for (let i = 0; i < pins.length; i++) for (let j = i + 1; j < pins.length; j++) {
      if (overlap(r(pins[i]), r(pins[j]))) out.push(`map pins overlap: "${pins[i].textContent}" / "${pins[j].textContent}"`);
    }
    items.filter(it => it.classList.contains('mapKeyItem') && / \/ /.test(it.textContent))
      .forEach(it => out.push(`one badge joins two places: "${it.textContent.trim()}"`));
    return out;
  });
  ok(printProblems.length === 0, `${L} printed text inside the page and its boxes, no strip overlaps: ${printProblems.slice(0, 6).join('; ')}`);
  if (SHOTS && m.key !== 'americanRevolution') {
    await pp.locator('#mapPrintPages .mapPage').screenshot({ path: path.join(SHOTS, `print-${m.key}.png`) });
  }
  // AI-308: the strip's larger titles still leave the sheet one page in Chromium's own PDF (it fires afterprint, so this is last)
  const pdf = (await pp.pdf({ preferCSSPageSize: true })).toString('latin1');
  eq((pdf.match(/\/Type\s*\/Page[^s]/g) || []).length, 1, `${L} the map + timeline sheet is one page in the PDF`);
  await pp.emulateMedia({ media: 'screen' });
  await pp.evaluate(() => window.dispatchEvent(new Event('afterprint')));
  await settle(pp, 150);
}
await pp.close();

await browser.close();
server.close();
console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
