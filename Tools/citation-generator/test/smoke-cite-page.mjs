// smoke-cite-page.mjs: 082 Citation Generator in a real browser (Improvement list E14, session 1).
//
//   node Tools/citation-generator/test/smoke-cite-page.mjs   (npm run test:citation-page)
//
// What it holds: with every fixture in _fixtures.mjs saved as one list, each entry on the page,
// in MLA, APA and Chicago, is exactly CgFormat.format() (format.test.mjs holds that to the
// golden) and its in-text line is exactly CgFormat.intext(), with APA's narrative line under it
// and Chicago's "see the bibliography entry" for the types that have no note; THE PAGE FIELD
// ("Page for the in-text citation") is on the types with pages and not on the others, a page
// typed there reaches the in-text line and the stored source as fields.intextPage, and a source
// saved without one stores no intextPage key; AN OLD LIST is stored byte for byte as it was
// after the page loads it, and an old source edited and saved keeps exactly its fields; Copy
// in-text puts the plain citation on the clipboard and Copy puts the entry there with & as &;
// markup typed into a year, a date or a publisher shows as text and runs nothing; THE LAYOUT:
// at 1920x1080, 1280x720 and 1024x768 no entry's text runs outside its box and the page does not
// scroll sideways, and at 360 px wide it does not scroll sideways either; axe is clean with the
// list in each style.
// Session 2 adds: the three new types render like the rest; THE ANNOTATION box is on every type,
// stored as fields.annotation only when typed, shown under its entry as text, and an old source
// edited without one gets no key; THE ANNOTATED toggle changes the heading to "Annotated
// Bibliography", is stored as annotated: true only while on, and Print and Copy full list put each
// annotation (its paragraphs) under its entry; a ?citations= link carrying markup in an annotation
// and an annotated flag runs nothing and keeps only a true flag; the title hint shows for the new
// types only (since session 3, for every type); the printed sheet (print media, Letter width) keeps every line inside the sheet.
// Run it again with FONTCONFIG_FILE pointing at a DejaVu-only fonts.conf
// (as CI). Exits 1 on any failure.
//
// Port 9255.
/* global CgFormat -- the page's formatting global, read inside page.evaluate() (StateLink is a site global already) */
import { serve, launch, prepPage, settle, a11yScan } from '../../board-check/harness.mjs';
import { FIXTURES, NEW_FIXTURES, STYLES } from './_fixtures.mjs';

const PORT = 9255;
const BASE = `http://127.0.0.1:${PORT}`;
const URL_PAGE = BASE + '/Tools/082-citation-generator.html';

let passed = 0, failed = 0;
const ok = (cond, label) => {
  if (cond) { passed++; return true; }
  failed++; console.log('  FAIL ' + label); return false;
};
const eq = (a, b, label) => ok(JSON.stringify(a) === JSON.stringify(b), `${label} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);

const listOf = (style, sources) => ({ name: 'Fixture List', style, sources });
const EVERY = FIXTURES.concat(NEW_FIXTURES);
const ALL = EVERY.map((f, i) => ({ id: 'f' + i, type: f.type, fields: f.fields }));

async function seed(page, doc) {
  await page.goto(URL_PAGE);
  await page.evaluate(d => {
    localStorage.clear();
    localStorage.setItem('citegen:list', JSON.stringify([d.name]));
    localStorage.setItem('citegen:data:' + d.name, JSON.stringify(d));
    localStorage.setItem('citegen:current', d.name);
  }, doc);
  await page.reload();
  await settle(page, 150);
}

/* Every text box inside the list stays inside its entry, and the page is no wider than the
   window. Measured, not assumed: a range around each text node gives the box the text takes. */
const layout = page => page.evaluate(() => {
  const out = { sideways: document.documentElement.scrollWidth - document.documentElement.clientWidth, spill: [] };
  document.querySelectorAll('#listWrap .entry').forEach(entry => {
    const box = entry.getBoundingClientRect();
    const walker = document.createTreeWalker(entry, NodeFilter.SHOW_TEXT);
    let n;
    while ((n = walker.nextNode())) {
      if (!n.textContent.trim()) continue;
      const rg = document.createRange(); rg.selectNodeContents(n);
      for (const r of rg.getClientRects()) {
        if (r.left < box.left - 0.5 || r.right > box.right + 0.5) {
          out.spill.push(entry.getAttribute('data-id') + ': ' + n.textContent.slice(0, 40));
          break;
        }
      }
    }
    entry.querySelectorAll('.cite, .intext, .row-btns button').forEach(el => {
      if (el.scrollWidth > el.clientWidth + 1) out.spill.push(entry.getAttribute('data-id') + ' scrolls: ' + el.className);
    });
  });
  return out;
});

const server = await serve(PORT);
const browser = await launch();
try {
  const page = await prepPage(browser, BASE, { width: 1280, height: 800, permissions: ['clipboard-read', 'clipboard-write'] });

  /* ── every entry and every in-text line, in each style ── */
  for (const style of STYLES) {
    await seed(page, listOf(style, ALL));
    const res = await page.evaluate(({ fx, style }) => {
      const norm = html => { const d = document.createElement('div'); d.innerHTML = html; return d.innerHTML; };
      return fx.map((f, i) => {
        const entry = document.querySelector('.entry[data-id="f' + i + '"]');
        if (!entry) return { name: f.name, missing: true };
        const want = CgFormat.intext(style, f.type, f.fields);
        const narr = entry.querySelector('.it-narr');
        return {
          name: f.name,
          ref: entry.querySelector('.ref').innerHTML === norm(CgFormat.format(style, f.type, f.fields)),
          main: entry.querySelector('.it-main').innerHTML === norm(want.html),
          label: entry.querySelector('.intext .lbl').textContent === want.label + ':',
          narr: want.narrative ? !!narr && narr.innerHTML === norm(want.narrative) : !narr,
          copyOff: entry.querySelector('[data-act="copy-intext"]').disabled === !!(want.empty || want.seeBib),
          seeBib: !!want.seeBib, empty: !!want.empty, text: entry.querySelector('.it-main').textContent
        };
      });
    }, { fx: EVERY, style });
    for (const r of res) {
      if (r.missing) { ok(false, `${style} ${r.name}: no entry on the page`); continue; }
      ok(r.ref, `${style} ${r.name}: the entry is CgFormat.format()`);
      ok(r.main, `${style} ${r.name}: the in-text line is CgFormat.intext()`);
      ok(r.label, `${style} ${r.name}: the in-text line's label`);
      ok(r.narr, `${style} ${r.name}: the narrative line is there exactly when APA has one`);
      ok(r.copyOff, `${style} ${r.name}: Copy in-text is off exactly when there is nothing to copy`);
    }
    const bib = res.filter(r => r.seeBib).map(r => r.name.split('-')[0]);
    if (style === 'chicago') {
      eq([...new Set(bib)].sort(), ['bookChapter', 'encyclopedia', 'govdoc', 'image', 'interview', 'podcast', 'poem', 'speech', 'video', 'wikipedia'], 'chicago: the types that point to the bibliography');
    } else ok(!bib.length, `${style}: no entry points to the bibliography`);
    ok(res.filter(r => r.empty).map(r => r.name).join() === (style === 'chicago' ? 'book-empty' : 'book-empty,interview-empty'),
      `${style}: only the empty fixtures say there is nothing to cite (${res.filter(r => r.empty).map(r => r.name).join()})`);
    ok(!page.__errs.length, `${style}: no page errors ${page.__errs.join(' | ')}`);
  }

  /* ── named in-text examples on the page itself ── */
  await seed(page, listOf('apa', ALL));
  const t = async id => (await page.innerText(`.entry[data-id="${id}"] .intext`)).replace(/\s+/g, ' ').trim();
  eq(await t('f1'), 'In text: (National Park Service, 2020) Narrative: National Park Service (2020)', 'APA organization');
  eq(await t('f20'), 'In text: (“Tide Pool,” n.d.) Narrative: “Tide Pool” (n.d.)', 'APA n.d., no author, title case in the text');
  eq(await t('f' + EVERY.findIndex(f => f.name === 'podcast-full')), 'In text: (Rivera, 2022) Narrative: Rivera (2022)', 'APA podcast in text');

  /* ── the page field ── */
  await seed(page, listOf('mla', []));
  const hasField = async type => { await page.selectOption('#typeSelect', type); return page.locator('#fieldsWrap input[data-k="intextPage"]').count(); };
  for (const type of ['book', 'bookChapter', 'magazine', 'newspaper', 'journal', 'encyclopedia', 'govdoc']) eq(await hasField(type), 1, `${type} has the page field`);
  for (const type of ['website', 'wikipedia', 'video', 'interview', 'image', 'podcast', 'speech']) eq(await hasField(type), 0, `${type} has no page field`);
  eq(await hasField('poem'), 1, 'poem has the page field');
  /* the annotation box and the title hint, on every type */
  for (const type of await page.$$eval('#typeSelect option', os => os.map(o => o.value))) {
    await page.selectOption('#typeSelect', type);
    eq(await page.evaluate(() => { const a = document.querySelector('#fieldsWrap textarea[data-k="annotation"]'); return a && a.labels.length ? a.labels[0].textContent : null; }), 'Annotation, optional', `${type} has a labelled annotation box`);
    eq(await page.isVisible('#titleHint'), true, `${type}: the title hint shows (session 3: every type)`);
    /* AI-315: the interview, alone, names MLA's other interview form (Interview. Conducted by …) */
    const th = await page.evaluate(() => { const h = document.getElementById('typeHint'); return h.hidden ? null : h.textContent; });
    if (type === 'interview') ok(/Interview\. Conducted by Sam Lee, 3 Sept\. 2024\./.test(th || ''), `interview: the form names the other MLA interview form (${th})`);
    else eq(th, null, `${type}: no type note`);
  }
  eq((await page.$$eval('#typeSelect option', os => os.map(o => o.textContent))).slice(-3), ['Podcast Episode', 'Speech or Address', 'Poem'], 'the new types are in the menu');
  await page.selectOption('#typeSelect', 'book');
  const lbl = await page.evaluate(() => { const i = document.querySelector('#fieldsWrap input[data-k="intextPage"]'); return i.labels && i.labels.length ? i.labels[0].textContent : ''; });
  eq(lbl, 'Page for the in-text citation, optional', 'the page field is labelled');
  await page.fill('#fieldsWrap input[data-k="author"]', 'Rivera, Maya');
  await page.fill('#fieldsWrap input[data-k="title"]', 'The Long Road');
  await page.fill('#fieldsWrap input[data-k="publisher"]', 'Harbor Press');
  await page.fill('#fieldsWrap input[data-k="city"]', 'Boston');
  await page.fill('#fieldsWrap input[data-k="year"]', '2019');
  await page.fill('#fieldsWrap input[data-k="intextPage"]', '45');
  await page.click('#addBtn');
  await page.fill('#fieldsWrap input[data-k="author"]', 'Lee, Sam');
  await page.fill('#fieldsWrap input[data-k="title"]', 'Rivers');
  await page.click('#addBtn');
  const stored = await page.evaluate(() => JSON.parse(localStorage.getItem('citegen:data:Fixture List')).sources.map(s => s.fields));
  eq(stored[0].intextPage, '45', 'a typed page is stored as fields.intextPage');
  ok(!('intextPage' in stored[1]), 'a source saved with no page stores no intextPage key');
  const mlaLines = await page.$$eval('.entry .it-main', els => els.map(e => e.textContent));
  eq(mlaLines, ['(Lee)', '(Rivera 45)'], 'MLA in-text lines, with the page');
  await page.selectOption('#styleSelect', 'chicago');
  eq(await page.$$eval('.entry .it-main', els => els.map(e => e.textContent)), ['1. Sam Lee, Rivers (n.d.).', '1. Maya Rivera, The Long Road (Boston: Harbor Press, 2019), 45.'], 'Chicago first notes');
  eq(await page.$$eval('.entry .it-main i', els => els.map(e => e.textContent)), ['Rivers', 'The Long Road'], 'Chicago note titles in italics');
  await page.selectOption('#styleSelect', 'apa');
  eq(await page.$$eval('.entry .it-main', els => els.map(e => e.textContent)), ['(Lee, n.d.)', '(Rivera, 2019, p. 45)'], 'APA in-text lines');
  eq(await page.$$eval('.entry .it-narr', els => els.map(e => e.textContent)), ['Lee (n.d.)', 'Rivera (2019) … (p. 45)'], 'APA narrative lines');

  /* ── copy ── */
  await page.click('.entry:nth-child(2) [data-act="copy-intext"]');
  await settle(page, 100);
  eq(await page.evaluate(() => navigator.clipboard.readText()), '(Rivera, 2019, p. 45)', 'Copy in-text copies the plain citation');
  await seed(page, listOf('mla', [{ id: 'amp', type: 'book', fields: { author: 'Smith, Jo', title: 'Salt & Pepper', publisher: 'Smith & Sons', year: '2011' } }]));
  await page.click('.entry [data-act="copy"]');
  await settle(page, 100);
  eq(await page.evaluate(() => navigator.clipboard.readText()), 'Smith, Jo. Salt & Pepper. Smith & Sons, 2011.', 'Copy puts & on the clipboard, not &amp;');

  /* ── the annotation and the Annotated toggle ── */
  await seed(page, listOf('mla', []));
  await page.selectOption('#typeSelect', 'speech');
  await page.fill('#fieldsWrap input[data-k="author"]', 'Park, Lena');
  await page.fill('#fieldsWrap input[data-k="title"]', 'Why maps matter');
  await page.fill('#fieldsWrap input[data-k="container"]', 'Annual Geography Fair');
  await page.fill('#fieldsWrap input[data-k="city"]', 'Springfield');
  await page.fill('#fieldsWrap input[data-k="pubYear"]', '2023');
  await page.fill('#fieldsWrap textarea[data-k="annotation"]', 'Park argues that maps shape <b>what</b> we notice.\n\nI use her second point in my introduction.');
  await page.click('#addBtn');
  await page.selectOption('#typeSelect', 'book');
  await page.fill('#fieldsWrap input[data-k="author"]', 'Lee, Sam');
  await page.fill('#fieldsWrap input[data-k="title"]', 'Rivers');
  await page.click('#addBtn');
  let st = await page.evaluate(() => JSON.parse(localStorage.getItem('citegen:data:Fixture List')));
  eq(st.sources[0].fields.annotation, 'Park argues that maps shape <b>what</b> we notice.\n\nI use her second point in my introduction.', 'a typed annotation is stored as fields.annotation');
  ok(!('annotation' in st.sources[1].fields), 'a source saved with no annotation stores no annotation key');
  ok(!('annotated' in st), 'the list stores no annotated flag until the toggle is on');
  eq(await page.$$eval('.entry .annot p', ps => ps.map(p => p.textContent)), ['Park argues that maps shape <b>what</b> we notice.', 'I use her second point in my introduction.'], 'the annotation shows under its entry, as text, a paragraph each');
  eq(await page.locator('#listWrap b').count(), 0, 'markup in an annotation stays text');
  eq(await page.textContent('#listHeading'), 'Works Cited (2)', 'heading before the toggle');
  await page.check('#annotatedToggle');
  eq(await page.textContent('#listHeading'), 'Annotated Bibliography (2)', 'heading with the toggle on');
  st = await page.evaluate(() => JSON.parse(localStorage.getItem('citegen:data:Fixture List')));
  eq(st.annotated, true, 'the toggle is stored as annotated: true');
  await page.click('#copyBtn');
  await settle(page, 100);
  eq(await page.evaluate(() => navigator.clipboard.readText()),
    'Annotated Bibliography\n\nLee, Sam. <i>Rivers</i>.'.replace(/<\/?i>/g, '') + '\n\nPark, Lena. "Why Maps Matter." Annual Geography Fair, 2023, Springfield.\nPark argues that maps shape <b>what</b> we notice.\nI use her second point in my introduction.',
    'Copy full list puts each annotation under its entry');
  await page.evaluate(() => { window.print = () => { window.__printed = (window.__printed || 0) + 1; }; });
  await page.click('#printBtn');
  const sheet = await page.evaluate(() => ({
    h1: document.querySelector('#printArea h1').textContent,
    rows: [...document.querySelectorAll('#printArea .print-sheet > p')].map(p => p.className + ': ' + p.textContent),
    b: document.querySelectorAll('#printArea b').length, printed: window.__printed
  }));
  eq(sheet.h1, 'Annotated Bibliography', 'the printed heading');
  eq(sheet.rows, ['wc-entry: Lee, Sam. Rivers.', 'wc-entry: Park, Lena. “Why Maps Matter.” Annual Geography Fair, 2023, Springfield.',
    'wc-annot: Park argues that maps shape <b>what</b> we notice.', 'wc-annot: I use her second point in my introduction.'], 'the printed sheet: each annotation an indented paragraph under its entry');
  eq([sheet.b, sheet.printed], [0, 1], 'print ran once and the annotation printed as text');
  /* the printed sheet at Letter width in print media: nothing outside the sheet */
  await page.emulateMedia({ media: 'print' });
  await page.setViewportSize({ width: 816, height: 1056 });
  const pr = await page.evaluate(() => {
    const sh = document.querySelector('#printArea .print-sheet').getBoundingClientRect(), bad = [];
    document.querySelectorAll('#printArea p, #printArea h1').forEach(p => {
      const rg = document.createRange(); rg.selectNodeContents(p);
      for (const r of rg.getClientRects()) if (r.left < sh.left - 0.5 || r.right > sh.right + 0.5) { bad.push(p.textContent.slice(0, 40)); break; }
    });
    // Where each paragraph's first line of text starts: the entry's hangs out, the annotation's is indented.
    const firstLeft = el => { const rg = document.createRange(); rg.selectNodeContents(el); return rg.getClientRects()[0].left; };
    return { bad, annotLeft: firstLeft(document.querySelector('#printArea .wc-annot')), entryLeft: firstLeft(document.querySelector('#printArea .wc-entry')),
      wide: document.documentElement.scrollWidth - document.documentElement.clientWidth };
  });
  ok(!pr.bad.length && pr.wide <= 0, `print: every line stays inside the sheet ${pr.bad.join(' | ')} (${pr.wide}px)`);
  ok(pr.annotLeft > pr.entryLeft + 10, `print: the annotation is indented (${pr.annotLeft} vs ${pr.entryLeft})`);
  await page.emulateMedia({ media: 'screen' });
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.uncheck('#annotatedToggle');
  st = await page.evaluate(() => JSON.parse(localStorage.getItem('citegen:data:Fixture List')));
  ok(!('annotated' in st), 'turning the toggle off removes the flag');
  await page.click('.entry:nth-child(1) [data-act="edit"]');
  await page.click('#addBtn');
  st = await page.evaluate(() => JSON.parse(localStorage.getItem('citegen:data:Fixture List')));
  ok(!('annotation' in st.sources.find(x => x.fields.title === 'Rivers').fields), 'a source edited and saved with no annotation still has no annotation key');

  /* ── a shared link with an annotation ── */
  const shared = { name: 'Shared', style: 'apa', annotated: true, sources: [
    { id: 'z', type: 'poem', fields: { author: 'Okafor, Chidi', title: 'Salt on the window', year: '2017', annotation: '<img src=x onerror="window.__ran=1">A poem.' } },
    { id: 'y', type: 'nonsense', fields: { title: 'dropped' } }] };
  const link = await page.evaluate(d => StateLink.buildShareUrl('citations', d, { base: location.href.split('?')[0] }), shared);
  await page.goto(link);
  await settle(page, 200);
  eq(await page.evaluate(() => [document.querySelectorAll('#listWrap img').length, window.__ran || 0, document.querySelectorAll('#listWrap .entry').length]), [0, 0, 1], 'a link with markup in an annotation runs nothing; an unknown type is dropped');
  eq(await page.textContent('#listHeading'), 'Annotated Bibliography (1)', 'a shared annotated list arrives annotated');
  const notTrue = { ...shared, name: 'Shared 2', annotated: 'yes' };
  await page.goto(await page.evaluate(d => StateLink.buildShareUrl('citations', d, { base: location.href.split('?')[0] }), notTrue));
  await settle(page, 200);
  ok(!('annotated' in await page.evaluate(() => JSON.parse(localStorage.getItem('citegen:data:Shared 2')))), 'an annotated flag that is not true is not kept');

  /* ── an old list ── */
  const OLD = listOf('apa', [
    { id: 'o1', type: 'book', fields: { author: 'Rivera, Maya', title: 'The Long Road', publisher: 'Harbor Press', city: 'Boston', year: '2019' } },
    { id: 'o2', type: 'website', fields: { author: '', title: 'How Bridges Carry Weight', container: 'Example Engineering Library', publisher: '', pubMonth: 'March', pubDay: '4', pubYear: '2021', url: 'https://example.org/bridges', accessMonth: 'October', accessDay: '30', accessYear: '2026' } }
  ]);
  await seed(page, OLD);
  eq(await page.evaluate(() => localStorage.getItem('citegen:data:Fixture List')), JSON.stringify(OLD), 'an old list is stored exactly as it was after the page loads it');
  await page.click('.entry[data-id="o1"] [data-act="edit"]');
  await page.click('#addBtn');
  eq(await page.evaluate(() => JSON.parse(localStorage.getItem('citegen:data:Fixture List')).sources.find(s => s.id === 'o1').fields), OLD.sources[0].fields, 'an old source edited and saved keeps exactly its fields');

  /* ── markup in a field is text ── */
  const BAD = '<img src=x onerror="window.__ran=1">';
  await seed(page, listOf('mla', [
    { id: 'x1', type: 'book', fields: { author: 'Rivera, Maya', title: 'T', publisher: BAD, year: BAD, intextPage: BAD } },
    { id: 'x2', type: 'magazine', fields: { author: 'Lee, Sam', title: 'T', container: 'M', pubMonth: BAD, pubDay: BAD, pubYear: BAD } },
    { id: 'x3', type: 'website', fields: { author: '', title: 'T', container: 'W', pubYear: BAD, url: 'u', accessDay: BAD, accessYear: BAD } }
  ]));
  for (const style of STYLES) {
    await page.selectOption('#styleSelect', style);
    await settle(page, 100);
    eq(await page.evaluate(() => [document.querySelectorAll('#listWrap img').length, window.__ran || 0]), [0, 0], `${style}: markup typed in a year, a date or a publisher runs nothing`);
  }

  /* ── layout ── */
  const LONG = listOf('apa', ALL.concat([{ id: 'long', type: 'website', fields: {
    author: 'Example Geological Society Education and Outreach Office', title: 'How Sedimentary Layers Record Ten Thousand Years of Floods, Droughts and Volcanic Ash in a Single River Valley',
    container: 'Example Earth Science Learning Portal', pubYear: '2021', url: 'https://www.example.org/earth-science/learning-portal/sedimentary-layers/floods-droughts-and-volcanic-ash/a-single-river-valley-over-ten-thousand-years',
    accessMonth: 'October', accessDay: '30', accessYear: '2026',
    annotation: 'A long annotation that names the Example Geological Society Education and Outreach Office and https://www.example.org/earth-science/learning-portal/sedimentary-layers/annotations-without-spaces-to-test-wrapping, so its words must wrap inside the entry.\n\nA second paragraph.' } }]));
  for (const style of STYLES) {
    LONG.style = style;
    for (const [w, h] of [[1920, 1080], [1280, 720], [1024, 768], [360, 800]]) {
      await page.setViewportSize({ width: w, height: h });
      await seed(page, LONG);
      const L = await layout(page);
      ok(L.sideways <= 0, `${style} ${w}x${h}: the page does not scroll sideways (${L.sideways}px)`);
      ok(!L.spill.length, `${style} ${w}x${h}: every entry's text stays inside its box ${L.spill.slice(0, 4).join(' | ')}`);
    }
  }
  await page.setViewportSize({ width: 1280, height: 800 });
  const sizes = await page.evaluate(() => [...document.querySelectorAll('.intext')].map(e => parseFloat(getComputedStyle(e).fontSize)));
  ok(sizes.length && Math.min(...sizes) >= 14, `the in-text lines are 14 px or more (${Math.min(...sizes)})`);

  /* ── axe ── */
  for (const style of STYLES) {
    LONG.style = style;
    await seed(page, LONG);
    const v = await a11yScan(page);
    ok(!v.length, `${style}: axe clean ${v.map(x => x.id).join(', ')}`);
  }
  ok(!page.__errs.length, 'no page errors: ' + page.__errs.join(' | '));
  ok(!page.__blocked.length, 'nothing offsite: ' + page.__blocked.join(' | '));
  // ---- AI-458: saved work is never written over (New, a share link, Rename, a damaged save, Delete) and Ctrl+P after a closed preview ----
  {
    const T = { file: '082-citation-generator.html', p: 'citegen:', def: 'My Citations', nu: '#newListBtn', del: '#delListBtn', share: 'citations', edit: null, preview: '#previewListBtn',
      rec: n => (({ name: n, style: 'mla', marker: 'REALMARK', sources: [{ id: 's1', type: 'book', fields: { author: 'Ada Smith', title: 'A Book' } }] })) };
    const N80 = 'N'.repeat(80), N81 = N80 + 'X';
    const seedOf = (saves, current) => {
      const o = [[T.p + 'list', JSON.stringify(saves.map(s => s.name))]];
      saves.forEach(s => o.push([T.p + 'data:' + s.name, s.raw != null ? s.raw : JSON.stringify(T.rec(s.name))]));
      o.push([T.p + 'current', current || saves[0].name]);
      return o;
    };
    const swOpen = async (pairs, url, answer) => {
      const pg = await prepPage(browser, BASE, { width: 1280, height: 900 });
      pg.on('dialog', d => d.accept(answer));
      await pg.addInitScript(ps => { if (!sessionStorage.getItem('seeded')) { sessionStorage.setItem('seeded', '1'); ps.forEach(([k, v]) => localStorage.setItem(k, v)); } window.print = () => {}; }, pairs);
      await pg.goto(url || `${BASE}/Tools/${T.file}`, { waitUntil: 'load' }); await settle(pg, 200);
      return pg;
    };
    const real = (pg, name) => pg.evaluate(k => (localStorage.getItem(k) || '').includes('REALMARK'), T.p + 'data:' + name);
    const stored = (pg, name) => pg.evaluate(k => localStorage.getItem(k), T.p + 'data:' + name);
    const edit = async pg => { if (T.edit) { await pg.fill(T.edit, 'EDITED'); await pg.dispatchEvent(T.edit, 'change'); await settle(pg, 200); } };
    let pg = await swOpen(seedOf([{ name: 'Mine' }]), null, 'Mine');
    await pg.click(T.nu); await settle(pg, 150);
    ok(await real(pg, 'Mine'), 'saved work: New typed with a name that is saved does not write over it');
    await pg.context().close();
    pg = await swOpen(seedOf([{ name: N80 }]), null, N80);
    await pg.click(T.nu); await settle(pg, 150);
    ok(await real(pg, N80), 'saved work: New typed with an 80-character saved name does not write over it');
    ok(await pg.evaluate(p => JSON.parse(localStorage.getItem(p + 'list')).length, T.p) === 2, 'saved work: and it is a second save');
    await pg.context().close();
    pg = await swOpen(seedOf([{ name: 'Other' }]));
    const link = await pg.evaluate(([p, param, n]) => { const d = JSON.parse(localStorage.getItem(p + 'data:Other').replace(/REALMARK/g, 'ARRIVAL')); d.name = n; return StateLink.buildShareUrl(param, d, { base: location.href.split('?')[0] }); }, [T.p, T.share, N80]);
    await pg.context().close();
    pg = await swOpen(seedOf([{ name: N80 }]), link);
    ok(await real(pg, N80), 'saved work: a share link named like an 80-character saved name does not write over it');
    ok((await pg.$eval('#projName', i => i.value)) !== N80, 'saved work: the arrival opens under another name');
    await pg.context().close();
    for (const [label, saves, current] of [
      ['a damaged current save', [{ name: 'Bad', raw: '{{{' }, { name: T.def }], 'Bad'],
      ['a damaged first save and no current one', [{ name: 'Bad', raw: '{{{' }, { name: T.def }], 'Gone'] ]) {
      pg = await swOpen(seedOf(saves, current));
      await edit(pg);
      ok(await real(pg, T.def), `saved work: ${label} does not open a blank over the real "${T.def}"`);
      eq(await stored(pg, 'Bad'), '{{{', `saved work: ${label} stays stored as it was`);
      await pg.context().close();
    }
    pg = await swOpen(seedOf([{ name: T.def, raw: '{{{' }], T.def));
    await edit(pg);
    eq(await stored(pg, T.def), '{{{', 'saved work: a damaged save is not written over by the blank that opens');
    ok(await pg.evaluate(p => JSON.parse(localStorage.getItem(p + 'list')).length, T.p) === 2, 'saved work: the blank has its own name');
    await pg.context().close();
    pg = await swOpen(seedOf([{ name: 'A' }, { name: 'Bad', raw: '{{{' }, { name: T.def }], 'A'));
    await pg.click(T.del); await settle(pg, 150);
    ok(await real(pg, T.def), `saved work: Delete, with a damaged save first, does not open a blank over the real "${T.def}"`);
    await pg.context().close();
    pg = await swOpen(seedOf([{ name: N80 }, { name: 'Z' }], 'Z'));
    await pg.fill('#projName', N81); await pg.dispatchEvent('#projName', 'change'); await settle(pg, 150);
    await pg.reload({ waitUntil: 'load' }); await settle(pg, 200); await edit(pg);
    ok(await real(pg, N80), 'saved work: Rename to a name whose first 80 characters are a saved name does not write over it');
    await pg.context().close();
    // a save that cannot be read is not opened from the menu, and says so
    const LONG = 'W'.repeat(80);
    pg = await swOpen(seedOf([{ name: 'A' }, { name: LONG, raw: '{{{' }], 'A'));
    await pg.selectOption('#projSwitch', LONG); await settle(pg, 150);
    eq(await stored(pg, LONG), '{{{', 'saved work: choosing a damaged save leaves it stored');
    eq(await pg.$eval('#projName', i => i.value), 'A', 'saved work: and the page stays on the save that was open');
    for (const [vw, vh] of [[360, 740], [1024, 768], [1280, 720], [1920, 1080]]) {
      await pg.setViewportSize({ width: vw, height: vh }); await settle(pg, 150);
      const sw = await pg.evaluate(() => [document.documentElement.scrollWidth, document.documentElement.clientWidth]);
      ok(sw[0] <= sw[1], `saved work: the note naming an 80-character damaged save stays inside the page at ${vw} wide (scrollWidth ${sw[0]}, clientWidth ${sw[1]})`);
    }
    await pg.context().close();
    // Ctrl+P after a closed preview prints the current sheet, not the one the preview built
    pg = await swOpen(seedOf([{ name: 'Mine' }]));
    await pg.click(T.preview); await settle(pg, 300);
    await pg.keyboard.press('Escape'); await settle(pg, 300);
    await pg.evaluate(() => { document.getElementById('printArea').textContent = 'STALE SHEET'; window.dispatchEvent(new Event('beforeprint')); });
    ok(!(await pg.$eval('#printArea', a => a.textContent)).includes('STALE SHEET'), 'saved work: Ctrl+P after a closed preview builds the current sheet');
    await pg.context().close();
  }
  // ---- AI-458 fix pass: a junk list key never stops the page, the menu is rebuilt from the records, Rename never loses the old record ----
  {
    const T = { note: '#shareNote', file: '082-citation-generator.html', p: 'citegen:', edit: null, rec: n => (({ name: n, style: 'mla', marker: 'REALMARK', sources: [] })) };
    const raw0 = n => JSON.stringify(T.rec(n));
    const open2 = async (pairs, init, url) => {
      const pg = await prepPage(browser, BASE, { width: 1280, height: 900 });
      const errs = []; pg.on('pageerror', e => errs.push(String(e))); pg.__errs = errs;
      pg.on('dialog', d => d.accept());
      await pg.addInitScript(([ps, init]) => { if (!sessionStorage.getItem('seeded')) { sessionStorage.setItem('seeded', '1'); ps.forEach(([k, v]) => localStorage.setItem(k, v)); } window.print = () => {}; if (init) (0, eval)(init); }, [pairs, init || null]);
      await pg.goto(url || `${BASE}/Tools/${T.file}`, { waitUntil: 'load' }); await settle(pg, 200);
      return pg;
    };
    const edit2 = async pg => { if (T.edit) { await pg.fill(T.edit, 'EDITED'); await pg.dispatchEvent(T.edit, 'change'); await settle(pg, 200); } };
    const listOf = pg => pg.evaluate(p => { try { return JSON.parse(localStorage.getItem(p + 'list')); } catch (e) { return 'unreadable'; } }, T.p);
    const get2 = (pg, k) => pg.evaluate(k => localStorage.getItem(k), k);
    for (const junk of ['{"a":1}', 'null', '"text"', '[1,2', '7', '[null]', '[["A"]]', '[1,null,{},"A"]', '[]', 'MISSING']) {
      const pg = await open2([...(junk === 'MISSING' ? [] : [[T.p + 'list', junk]]), [T.p + 'data:A', raw0('A')], [T.p + 'data:B', raw0('B')], [T.p + 'current', 'A']]);
      ok(!pg.__errs.length, `fix pass: a list key holding ${junk} does not stop the page (${pg.__errs[0] || ''})`);
      eq(await pg.$eval('#projName', i => i.value), 'A', `fix pass: with ${junk} as the list, the current save still opens`);
      await edit2(pg);
      const l = await listOf(pg);
      ok(Array.isArray(l) && l.indexOf('A') > -1 && l.indexOf('B') > -1, `fix pass: with ${junk} as the list, the next save rebuilds the menu from the records (got ${JSON.stringify(l)})`);
      eq(await get2(pg, T.p + 'data:B'), raw0('B'), `fix pass: with ${junk} as the list, a record that was not open is byte-identical`);
      await pg.context().close();
    }
    {
      const pg = await open2([[T.p + 'list', JSON.stringify(['B', 'A'])], [T.p + 'data:A', raw0('A')], [T.p + 'data:B', raw0('B')], [T.p + 'current', 'A']]);
      await edit2(pg);
      eq(await listOf(pg), ['B', 'A'], 'fix pass: a readable list keeps its order');
      await pg.context().close();
    }
    {
      // storage that refuses a key it has not stored before (full): the old record survives a Rename byte for byte
      const full = "const _s = Storage.prototype.setItem; window.__full = false; Storage.prototype.setItem = function (k, v) { if (window.__full && this.getItem(k) === null) throw new DOMException('full', 'QuotaExceededError'); return _s.call(this, k, v); };";
      const pg = await open2([[T.p + 'list', JSON.stringify(['A', 'Z'])], [T.p + 'data:A', raw0('A')], [T.p + 'data:Z', raw0('Z')], [T.p + 'current', 'A']], full);
      await pg.evaluate(() => { window.__full = true; });
      await pg.fill('#projName', 'Renamed'); await pg.dispatchEvent('#projName', 'change'); await settle(pg, 200);
      eq(await get2(pg, T.p + 'data:A'), raw0('A'), 'fix pass: Rename with storage full leaves the old record byte-identical');
      eq(await get2(pg, T.p + 'data:Renamed'), null, 'fix pass: and writes nothing under the new name');
      eq(await pg.$eval('#projName', i => i.value), 'A', 'fix pass: and the name is put back in the box');
      eq(await listOf(pg), ['A', 'Z'], 'fix pass: and the list is as it was');
      ok(/could not rename/i.test(await pg.evaluate(sel => document.querySelector(sel).textContent, T.note)), 'fix pass: and the page says so');
      await pg.evaluate(() => { window.__full = false; });
      await pg.fill('#projName', 'Renamed'); await pg.dispatchEvent('#projName', 'change'); await settle(pg, 200);
      eq([await get2(pg, T.p + 'data:A'), (await get2(pg, T.p + 'data:Renamed')) !== null, await listOf(pg)], [null, true, ['Renamed', 'Z']], 'fix pass: with room, Rename moves the record (old gone, new there, the new name takes the old one in the list)');
      await pg.context().close();
    }
    // AI-460: fail each setItem of a Rename in turn; whenever it cannot finish everything is as it was
    for (let k = 1; k <= 5; k++) {
      const stub = "const _s = Storage.prototype.setItem; window.__failN = 0; window.__cnt = 0; Storage.prototype.setItem = function (kk, v) { if (window.__failN && ++window.__cnt === window.__failN) throw new DOMException('full', 'QuotaExceededError'); return _s.call(this, kk, v); };";
      const pg = await open2([[T.p + 'list', JSON.stringify(['A', 'Z'])], [T.p + 'data:A', raw0('A')], [T.p + 'data:Z', raw0('Z')], [T.p + 'current', 'A']], stub);
      const before = await pg.evaluate(([l, c, d]) => [localStorage.getItem(l), localStorage.getItem(c), localStorage.getItem(d)], [T.p + 'list', T.p + 'current', T.p + 'data:A']);
      await pg.evaluate(n => { window.__cnt = 0; window.__failN = n; }, k);
      await pg.fill('#projName', 'Renamed'); await pg.dispatchEvent('#projName', 'change'); await settle(pg, 300);
      await pg.evaluate(() => { window.__failN = 0; });
      const nt = await pg.evaluate(sel => document.querySelector(sel).textContent, T.note);
      const keys = await pg.evaluate(d => Object.keys(localStorage).filter(x => x.indexOf(d) === 0).sort(), T.p + 'data:');
      const after = await pg.evaluate(([l, c]) => [localStorage.getItem(l), localStorage.getItem(c)], [T.p + 'list', T.p + 'current']);
      if (/could not rename/i.test(nt)) {
        eq(await get2(pg, T.p + 'data:A'), before[2], `fix pass 2: rename write ${k} refused: the old record is byte-identical`);
        eq(await get2(pg, T.p + 'data:Renamed'), null, `fix pass 2: rename write ${k} refused: no second copy`);
        eq(after, [before[0], before[1]], `fix pass 2: rename write ${k} refused: the list and the pointer are as they were`);
        eq(await pg.$eval('#projName', i => i.value), 'A', `fix pass 2: rename write ${k} refused: the name is back in the box`);
      } else {
        eq(keys, [T.p + 'data:Renamed', T.p + 'data:Z'], `fix pass 2: rename write ${k}: finished with one record under the new name and none under the old`);
        eq(JSON.parse(after[0]), ['Renamed', 'Z'], `fix pass 2: rename write ${k}: the new name takes the old name's place in the list`);
        eq(after[1], 'Renamed', `fix pass 2: rename write ${k}: the pointer follows`);
      }
      await pg.context().close();
    }
    // AI-460: a shared link that cannot be saved is not reported as loaded
    {
      let pg = await open2([[T.p + 'list', JSON.stringify(['Other'])], [T.p + 'data:Other', raw0('Other')], [T.p + 'current', 'Other']]);
      const link = await pg.evaluate(([prm, rec]) => { const d = JSON.parse(rec); d.name = 'Fresh arrival'; return StateLink.buildShareUrl(prm, d, { base: location.href.split('?')[0] }); }, ['citations', raw0('Other')]);
      await pg.context().close();
      const full = "const _s = Storage.prototype.setItem; Storage.prototype.setItem = function (k, v) { if (this.getItem(k) === null) throw new DOMException('full', 'QuotaExceededError'); return _s.call(this, k, v); };";
      pg = await open2([[T.p + 'list', JSON.stringify(['Other'])], [T.p + 'data:Other', raw0('Other')], [T.p + 'current', 'Other']], full, link);
      const nt = (await pg.evaluate(sel => document.querySelector(sel).textContent, T.note)).trim();
      ok(/could not save/i.test(nt) && !/^Loaded/.test(nt), `fix pass 2: a share link with storage full is not reported as loaded (note: ${JSON.stringify(nt)})`);
      await pg.context().close();
    }
  }
} catch (e) {
  failed++; console.log('  FAIL threw: ' + (e && e.stack || e));
} finally {
  await browser.close();
  server.close();
}
console.log(`${failed ? 'FAIL' : 'PASS'} citation-page: ${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
