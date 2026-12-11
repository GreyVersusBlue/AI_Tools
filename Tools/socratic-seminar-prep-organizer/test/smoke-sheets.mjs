// smoke-sheets.mjs — 084's four printables in a real browser (G21 part B, AI-268).
//
//   node Tools/socratic-seminar-prep-organizer/test/smoke-sheets.mjs   (npm run test:seminar-sheets)
//
// What it holds, with a fishbowl, a plain class of 30, a class with long names and no roster, in the page's
// own font and with the dyslexia font on: each Print button fills #printArea, calls print() once and Chromium's
// PDF has the expected pages (poster 1; observer one an outer-circle student, else 1; reflection two to a
// page; participation 1 for 28 students) on the expected paper; the participation table is the stored tallies,
// today's date on it; in print media at the printable width every text is inside its box and its sheet, no two
// texts overlap and no box is clipped; the prep sheet still prints on its own paper afterwards; nothing is
// stored; a name with markup in it is text; at 360 px the page does not scroll sideways; axe clean.
// Run it again with FONTCONFIG_FILE pointing at a DejaVu-only fonts.conf (as CI renders). SHOTS=<dir> saves
// screenshots of the sheets. Exits 1 on any failure.
//
// Port 9346.
import { serve, launch, prepPage, settle, a11yScan } from '../../board-check/harness.mjs';

const PORT = 9346;
const BASE = `http://127.0.0.1:${PORT}`;
const URL_PAGE = BASE + '/Tools/084-socratic-seminar-prep-organizer.html';

let passed = 0, failed = 0;
const ok = (cond, label) => {
  if (cond) { passed++; return true; }
  failed++; console.log('  FAIL ' + label); return false;
};
const eq = (a, b, label) => ok(JSON.stringify(a) === JSON.stringify(b), `${label} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);

const QUESTION = 'Who should decide how a river that crosses three states is shared in a drought year, and what should they weigh first?';
const POOL = ['Aiden Smith', 'Priya Natarajan', 'Bella Cruz', 'Guadalupe Villanueva', 'Marcus Lee', 'Konstantinos Papadimitrakopoulos'];
const people = n => Array.from({ length: n }, (_, i) => POOL[i % POOL.length] + (i >= POOL.length ? ' ' + (i + 1) : ''));
const LONG = ['Maximiliana Featherstonehaugh-Villanueva de la Cruz', 'Wwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwww', '<img src=x onerror=alert(1)> M',
  'Bartholomew Oyelaran-Whitfield', 'Al', 'Zoë Ñúñez'];

function seminar(names, over = {}) {
  const roster = names.map((name, i) => ({ id: 's' + (i + 1), name }));
  return Object.assign({
    name: 'Rivers', question: QUESTION, sourceTitle: 'Water in the West, chapter 4', date: 'Friday, period 3', roster,
    order: roster.map(r => r.id).reverse(), fishbowl: false,
    groups: Object.fromEntries(roster.map((r, i) => [r.id, i % 2 ? 'outer' : 'inner'])),
    tallies: Object.fromEntries(roster.map((r, i) => [r.id, { c: i % 7, b: i % 3, e: (i * 5) % 4 }]))
  }, over);
}

const STATES = [
  // pages: [poster, observer, reflection, participation]
  { name: 'a fishbowl of 10', doc: seminar(people(10), { fishbowl: true }), pages: [1, 5, 5, 1] },
  { name: 'a plain class of 28', doc: seminar(people(28)), pages: [1, 1, 14, 1] },
  { name: 'long names, a fishbowl', doc: seminar(LONG, { fishbowl: true }), pages: [1, 3, 3, 1] },
  { name: 'a fishbowl of 36', doc: seminar(people(36), { fishbowl: true }), pages: [1, 18, 18, 2] },
  { name: 'no roster', doc: seminar([], { question: '', date: '' }), pages: [1, 1, 1, 0] }
];
const KINDS = [
  { btn: 'Stems', paper: 'landscape' }, { btn: 'Observer', paper: 'portrait' },
  { btn: 'Reflect', paper: 'portrait' }, { btn: 'Part', paper: 'portrait' }
];
// the printable box of each kind in CSS px (11x8.5in less the margins setPage writes)
const AREA = { Stems: [979, 739], Observer: [720, 960], Reflect: [739, 979], Part: [720, 960] };

const server = await serve(PORT);
const browser = await launch();

async function open(doc, dyslexic, viewport) {
  const page = await prepPage(browser, BASE, viewport || { width: 1100, height: 900 });
  page.__dialogs = [];
  page.on('dialog', d => { page.__dialogs.push(d.message()); d.dismiss(); });
  await page.addInitScript(() => { window.__printCalls = 0; window.print = () => { window.__printCalls++; }; });
  await page.addInitScript(([d, dys]) => {
    if (sessionStorage.getItem('seeded')) return;
    sessionStorage.setItem('seeded', '1');
    localStorage.setItem('socsem:list', JSON.stringify([d.name]));
    localStorage.setItem('socsem:current', d.name);
    localStorage.setItem('socsem:data:' + d.name, JSON.stringify(d));
    if (dys) localStorage.setItem('gvb-a11y-prefs', JSON.stringify({ dyslexic: true }));
  }, [doc, dyslexic]);
  await page.clock.setFixedTime(new Date('2026-10-06T10:00:00'));
  await page.goto(URL_PAGE, { waitUntil: 'load' });
  await settle(page, 250);
  return page;
}

const pdfOf = async page => {
  const text = (await page.pdf({ preferCSSPageSize: true })).toString('latin1');
  const box = text.match(/\/MediaBox\s*\[\s*0 0 ([\d.]+) ([\d.]+)/);
  return { pages: (text.match(/\/Type\s*\/Page[^s]/g) || []).length, paper: box && +box[1] > +box[2] ? 'landscape' : 'portrait' };
};

/* in print media, at the printable width: every text inside its box and its sheet, none over another */
const measure = page => page.evaluate(() => {
  const area = document.getElementById('printArea');
  const bad = [];
  const texts = [];
  for (const sheet of area.children) {
    const s = sheet.getBoundingClientRect();
    if (s.right > innerWidth + 0.5 || s.left < -0.5) bad.push(`sheet wider than the paper (${Math.round(s.right)} of ${innerWidth})`);
    for (const el of [sheet, ...sheet.querySelectorAll('*')]) {
      const style = getComputedStyle(el);
      if (/hidden|clip|scroll|auto/.test(style.overflow) && (el.scrollHeight > el.clientHeight + 1 || el.scrollWidth > el.clientWidth + 1)) bad.push(`clipped ${el.tagName}.${el.className}`);
      const r = el.getBoundingClientRect();
      if (r.left < s.left - 0.5 || r.right > s.right + 0.5 || r.top < s.top - 0.5 || r.bottom > s.bottom + 0.5) bad.push(`${el.tagName}.${el.className} outside its sheet`);
      for (const node of el.childNodes) {
        if (node.nodeType !== 3 || !node.textContent.trim()) continue;
        const range = document.createRange(); range.selectNodeContents(node);
        const holder = (el.closest('li, td, th, p, h1, h2, .ss-rating > span') || el).getBoundingClientRect();
        for (const q of range.getClientRects()) {
          if (!q.width) continue;
          if (q.left < holder.left - 1 || q.right > holder.right + 1 || q.top < holder.top - 2 || q.bottom > holder.bottom + 2) bad.push(`text outside its box: ${node.textContent.slice(0, 30)}`);
          texts.push({ node, q, t: node.textContent.slice(0, 20) });
        }
        if (parseFloat(style.fontSize) < 12) bad.push(`under 9pt: ${node.textContent.slice(0, 20)}`);
      }
    }
  }
  for (let i = 0; i < texts.length; i++) for (let j = i + 1; j < texts.length; j++) {
    const a = texts[i], b = texts[j];
    if (a.node === b.node) continue;
    // a line box is taller than its glyphs: only a real overlap of more than 3px counts
    if (Math.min(a.q.right, b.q.right) - Math.max(a.q.left, b.q.left) > 1 && Math.min(a.q.bottom, b.q.bottom) - Math.max(a.q.top, b.q.top) > 3) bad.push(`"${a.t}" over "${b.t}"`);
  }
  // a heading, label or stem breaks between words, never inside one (a typed name may have to)
  for (const el of area.querySelectorAll('h1, h2, thead th, li, .ss-lbl, .ss-how, .ss-rating span')) {
    const node = el.firstChild;
    if (!node || node.nodeType !== 3) continue;
    for (const m of node.textContent.matchAll(/[^\s-]+/g)) {
      const range = document.createRange();
      range.setStart(node, m.index); range.setEnd(node, m.index + m[0].length);
      if (new Set([...range.getClientRects()].map(q => Math.round(q.top))).size > 1) bad.push(`word broken in two: ${m[0]}`);
    }
  }
  return { bad: [...new Set(bad)].slice(0, 6), texts: texts.length };
});

try {
  for (const dyslexic of [false, true]) {
    for (const s of STATES) {
      const page = await open(s.doc, dyslexic);
      const before = await page.evaluate(() => JSON.stringify(Object.entries(localStorage).sort()));
      for (const [i, k] of KINDS.entries()) {
        const what = `${s.name}${dyslexic ? ', dyslexia font' : ''}, ${k.btn}`;
        await page.setViewportSize({ width: 1100, height: 900 });
        const calls = await page.evaluate(() => window.__printCalls);
        await page.click(`#print${k.btn}Btn`);
        const called = (await page.evaluate(() => window.__printCalls)) - calls;
        if (!s.pages[i]) {
          eq([called, (await page.textContent('#shareNote')).includes('Load a roster first')], [0, true], `${what}: says to load a roster and prints nothing`);
          continue;
        }
        eq(called, 1, `${what}: prints once`);
        eq(await pdfOf(page), { pages: s.pages[i], paper: k.paper }, `${what}: Chromium's pages and paper`);
        await page.emulateMedia({ media: 'print' });
        await page.setViewportSize({ width: AREA[k.btn][0], height: AREA[k.btn][1] });
        const m = await measure(page);
        ok(m.bad.length === 0 && m.texts >= 5, `${what}: ${m.bad.join('; ') || 'only ' + m.texts + ' texts'}`);
        if (k.btn === 'Stems') {
          eq(await page.evaluate(() => [document.querySelectorAll('#printArea .ss-card').length, document.querySelectorAll('#printArea .ss-card li').length]), [5, 20], `${what}: five groups, twenty stems`);
          const h = await page.evaluate(() => document.querySelector('#printArea .ss-poster').getBoundingClientRect().height);
          ok(h <= AREA.Stems[1], `${what}: the poster fits its page (${Math.round(h)} px)`);
        }
        if (k.btn === 'Part') {
          const got = await page.evaluate(() => [...document.querySelectorAll('#printArea tbody tr')].map(tr => [...tr.cells].map(c => c.textContent)));
          const by = Object.fromEntries(s.doc.roster.map(r => [r.id, r.name]));
          const want = s.doc.order.map(id => [by[id]]
            .concat(s.doc.fishbowl ? [s.doc.groups[id] === 'outer' ? 'Outer' : 'Inner'] : [])
            .concat([s.doc.tallies[id].c, s.doc.tallies[id].b, s.doc.tallies[id].e].map(String), ''));
          eq(got, want, `${what}: the table is the stored tallies`);
          ok((await page.textContent('#printArea')).includes('Tuesday, October 6, 2026'), `${what}: today's date`);
        }
        await page.emulateMedia({ media: null });
        // the sheet as paper: the kit's preview at projector size and at 720p
        if (process.env.SHOTS && !dyslexic && s === STATES[1]) {
          for (const [w, h] of [[1920, 1080], [1280, 720]]) {
            await page.setViewportSize({ width: w, height: h });
            await page.click(`#preview${k.btn}Btn`);
            await page.waitForSelector('dialog.pk-preview[data-pk-pages]');
            await settle(page, 200);
            await page.screenshot({ path: `${process.env.SHOTS}/084-preview-${k.btn.toLowerCase()}-${w}x${h}.png` });
            await page.click('.pk-preview-close');
          }
        }
      }
      eq(await page.evaluate(() => JSON.stringify(Object.entries(localStorage).sort())), before, `${s.name}: printing stored nothing`);
      // the prep sheet after a landscape poster: its own paper again
      await page.setViewportSize({ width: 1100, height: 900 });
      await page.click('#printStemsBtn');
      await page.fill('#blankCount', '2');
      await page.click('#printBlankBtn');
      eq(await pdfOf(page), { pages: 2, paper: 'portrait' }, `${s.name}: the prep sheet still prints portrait after the poster`);
      eq([page.__dialogs, page.__errs, page.__blocked], [[], [], []], `${s.name}: no dialog, no error, nothing offsite`);
      await page.context().close();
    }
  }

  /* the live tallies: a press in the tracker is on the next participation print */
  const live = await open(seminar(people(3)), false);
  await live.click('#orderWrap .orow button[data-act="tally+"][data-field="e"]');
  await live.click('#printPartBtn');
  eq(await live.evaluate(() => [...document.querySelector('#printArea tbody tr').cells].map(c => c.textContent)), ['Bella Cruz', '2', '2', '3', ''], 'a tally pressed just before printing is on the sheet');
  eq(await live.evaluate(() => document.querySelectorAll('#printArea img, #printArea script').length), 0, 'no element was made from typed text');
  const v = await a11yScan(live, { impact: 'serious' });
  eq(v.map(x => x.id), [], 'axe: the page with the new buttons');
  if (process.env.SHOTS) {
    await live.setViewportSize({ width: 1280, height: 720 });
    await live.locator('#printPartBtn').scrollIntoViewIfNeeded();
    await live.screenshot({ path: `${process.env.SHOTS}/084-print-card-1280x720.png` });
  }
  await live.context().close();

  /* a roster of entries with no name prints no empty table */
  const none = seminar(people(2));
  none.roster.forEach(r => { r.name = ' '; });
  const blank = await open(none, false);
  await blank.click('#printPartBtn');
  eq([await blank.evaluate(() => window.__printCalls), (await blank.textContent('#shareNote')).includes('Load a roster first')], [0, true], 'nobody with a name: participation says so');
  await blank.context().close();

  /* the card with the new buttons, on screen: every text inside the card, none over another */
  for (const dyslexic of [false, true]) {
    const page = await open(seminar(LONG, { fishbowl: true }), dyslexic);
    for (const [w, h] of [[1280, 720], [1920, 1080], [1024, 768]]) {
      await page.setViewportSize({ width: w, height: h });
      const bad = await page.evaluate(() => {
        const card = document.getElementById('printStemsBtn').closest('.card');
        const c = card.getBoundingClientRect();
        const items = [...card.querySelectorAll('h2, h3, p, button, input')];
        const out = [];
        items.forEach((el, i) => {
          const r = el.getBoundingClientRect();
          if (r.left < c.left - 0.5 || r.right > c.right + 0.5 || r.top < c.top - 0.5 || r.bottom > c.bottom + 0.5) out.push('outside the card: ' + el.textContent.slice(0, 30));
          if (el.scrollWidth > el.clientWidth + 1 && el.tagName !== 'INPUT') out.push('clipped: ' + el.textContent.slice(0, 30));
          for (const other of items.slice(i + 1)) {
            const q = other.getBoundingClientRect();
            if (Math.min(r.right, q.right) - Math.max(r.left, q.left) > 1 && Math.min(r.bottom, q.bottom) - Math.max(r.top, q.top) > 1) out.push(`${el.textContent.slice(0, 20)} over ${other.textContent.slice(0, 20)}`);
          }
        });
        return out.slice(0, 4);
      });
      eq(bad, [], `${w}x${h}${dyslexic ? ', dyslexia font' : ''}: the print card`);
    }
    await page.context().close();
  }

  /* a phone */
  for (const dyslexic of [false, true]) {
    const phone = await open(seminar(LONG, { fishbowl: true }), dyslexic, { width: 360, height: 740 });
    const [sw, cw] = await phone.evaluate(() => [document.documentElement.scrollWidth, document.documentElement.clientWidth]);
    ok(sw <= cw, `360 px${dyslexic ? ', dyslexia font' : ''}: the page does not scroll sideways (${sw} > ${cw})`);
    const off = await phone.evaluate(() => [...document.querySelectorAll('button[id^="preview"], button[id^="print"]')]
      .filter(b => { const r = b.getBoundingClientRect(); return r.left < 0 || r.right > 360 || b.scrollWidth > b.clientWidth + 1; }).map(b => b.id));
    eq(off, [], '360 px: every print button is on the screen and holds its label');
    await phone.context().close();
  }
} finally {
  await browser.close();
  server.close();
}

console.log(`smoke-sheets: ${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
