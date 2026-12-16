// smoke-sim-words.mjs — the "Flashcards" button on all nine sims with a word box (WS22: 126, 140, 114 in part 1;
// 095, 102, 103, 104, 127, 142 in part 2) -> 040 Vocabulary Flashcards, in a real browser.
//
//   node Tools/sim-vocab/test/smoke-sim-words.mjs   (npm run test:sim-words-smoke)
//
// What it holds: each page has the button, mounted by SimKit.mountWords under its own slug; it sends the page's
// word box (6 to 14 words) with a definition from SimVocab (095 and 104 from their own data files) to 040's page with ?deck= (window.open stubbed; the
// payload is only a name and "term: definition" lines); opening that link in a fresh page makes 040 save a list
// named "<sim title> words (shared)" (040 marks an arrival) with the right count (every word with its definition) and shows it, and no
// existing list is touched; a real (unstubbed) new tab opens 040 the same way for 126 with no "blocked" note; the
// kit's say-so (note + live region) names the count; the sheet's word box and the sent words are the same
// words; the page stores nothing itself. Layout at 1280x720, 1920x1080, 1024x768 and 360x740: the toolbar's
// buttons do not overlap, no button's text spills out of it, nothing scrolls sideways at 360 px, and with the button
// hidden the toolbar's height and the stage's size are the same (it wrapped 140's and 114's toolbar under DejaVu once). Axe is clean
// (light and dark). Nothing offsite, no errors. Run it again with FONTCONFIG_FILE pointing at a DejaVu-only
// fonts.conf (as CI renders).
//
// Port 10100. Exits 1 on any failure.
import { serve, launch, prepPage, settle, a11yScan } from '../../board-check/harness.mjs';

const PORT = 10100;
const BASE = `http://127.0.0.1:${PORT}`;
const PAGES = [
  { slug: 'density-buoyancy', file: '126-density-buoyancy', title: 'Density and Buoyancy', words: ['density', 'mass', 'volume', 'displace', 'buoyant force', 'average density'] },
  { slug: 'forces-and-motion', file: '140-forces-and-motion', title: 'Forces & Motion', words: ['force', 'net force', 'friction', 'mass', 'acceleration', 'velocity'] },
  { slug: 'wave-explorer', file: '114-wave-explorer', title: 'Wave Explorer', words: ['medium', 'amplitude', 'wavelength', 'frequency', 'compression', 'rarefaction'] },
  /* part 2. 095's word bank is its stops and process names, alphabetical (each with a sentence from the cycle's own text, up to 300 characters);
     104's is the parts of the animal cell on show, in diagram order, each with its job */
  { slug: 'cycle-stepper', file: '095-cycle-stepper', title: 'Cycle Stepper', max: 300, wrap1024: true,
    words: ['Clouds', 'Condensation', 'Evaporation', 'Groundwater', 'Groundwater flow', 'Infiltration', 'Land and plants', 'Mountain snow', 'Ocean', 'Precipitation', 'Runoff', 'Snowmelt', 'Transpiration', 'Water vapor in the air'] },
  { slug: 'moon-phases', file: '102-moon-phases', title: 'Moon Phases & Eclipses', words: ['new moon', 'waxing', 'crescent', 'first quarter', 'gibbous', 'full moon', 'waning', 'third quarter', 'orbit', 'node', 'eclipse'] },
  { slug: 'punnett-square', file: '103-punnett-square-lab', title: 'Punnett Square Lab', words: ['genotype', 'phenotype', 'allele', 'dominant', 'recessive', 'gamete'] },
  { slug: 'cell-explorer', file: '104-cell-explorer', title: 'Cell Explorer',
    words: ['Cell membrane', 'Cytoplasm', 'Mitochondrion', 'Vacuole', 'Lysosome', 'Golgi apparatus', 'Ribosomes', 'Endoplasmic reticulum', 'Nucleus'] },
  { slug: 'plate-boundaries', file: '127-plate-boundaries', title: 'Plate Boundaries', words: ['trench', 'volcanic arc', 'island arc', 'mountains', 'mid-ocean ridge', 'rift valley', 'sinking plate', 'new crust', 'earthquakes', 'offset'] },
  { slug: 'seasons-and-tilt', file: '142-seasons-and-tilt', title: 'Seasons & Tilt', words: ['tilt', 'axis', 'solstice', 'equinox', 'latitude', 'daylight', 'noon Sun height'] }
];

let passed = 0, failed = 0;
const ok = (cond, label) => {
  if (cond) { passed++; return true; }
  failed++; console.log('  FAIL ' + label); return false;
};
const eq = (a, b, label) => ok(JSON.stringify(a) === JSON.stringify(b), `${label} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);

const server = await serve(PORT);
const browser = await launch();
try {
  const layout = page => page.evaluate(() => {
    const out = [];
    const hit = (a, b) => a.left < b.right - 0.5 && a.right > b.left + 0.5 && a.top < b.bottom - 0.5 && a.bottom > b.top + 0.5;
    const btns = [...document.querySelectorAll('#bar > *, #words')].filter(b => !b.hidden && b.getClientRects().length);
    const rects = btns.map(b => b.getBoundingClientRect());
    for (let i = 0; i < btns.length; i++) for (let j = i + 1; j < btns.length; j++) if (hit(rects[i], rects[j])) out.push('toolbar overlap: ' + btns[i].textContent + ' / ' + btns[j].textContent);
    for (const b of btns) {
      if (b.scrollWidth > b.clientWidth + 1) out.push('button text clipped: ' + b.textContent);
      const r = b.getBoundingClientRect(), range = document.createRange(); range.selectNodeContents(b);
      for (const t of range.getClientRects()) if (t.left < r.left - 0.5 || t.right > r.right + 0.5) out.push('text outside its button: ' + b.textContent);
    }
    const w = document.getElementById('words');
    if (!w || w.hidden) out.push('no flashcards button');
    const sw = [document.documentElement.scrollWidth, document.documentElement.clientWidth];
    if (sw[0] > sw[1]) out.push('sideways scroll ' + sw);
    return out;
  });
  const listsOf = p => p.evaluate(() => WordList.names().map(n => ({ name: n, words: WordList.get(n).words })));

  for (const P of PAGES) {
    const tag = P.file.slice(0, 3);
    const page = await prepPage(browser, BASE, { width: 1280, height: 720 });
    await page.goto(`${BASE}/Tools/${P.file}.html`);
    await settle(page, 300);

    /* the button, and what it sends */
    eq(await page.evaluate(() => { const b = document.getElementById('words'); return [b.textContent, b.hidden, b.disabled, b.getAttribute('data-sim-part')]; }),
      ['Flashcards', false, false, 'words'], `${tag}: the button reads "Flashcards", shown and enabled`);
    eq(await page.evaluate(() => window.simWords.entry.to), 'vocab-flashcard-generator', `${tag}: its entry is the one to 040`);
    const words = await page.evaluate(() => window.simWords.words());
    eq(words.map(w => w.term), P.words, `${tag}: the word box, in the page's order`);
    ok(words.every(w => w.definition.length > 10 && w.definition.length <= (P.max || 120)), `${tag}: every word has a definition of 11-${P.max || 120} characters`);
    await page.evaluate(() => { window.__opened = []; window.open = u => { window.__opened.push(u); return {}; }; });
    await page.click('#words');
    const opened = await page.evaluate(() => window.__opened);
    eq(opened.length, 1, `${tag}: one tab`);
    ok(opened[0] && opened[0].startsWith(BASE + '/Tools/040-vocab-flashcard-generator.html?deck='), `${tag}: at 040's page with ?deck=: ` + (opened[0] || '').slice(0, 90));
    const payload = await page.evaluate(u => StateLink.decodeState(new URL(u).searchParams.get('deck')), opened[0]);
    eq(Object.keys(payload).sort(), ['name', 'words'], `${tag}: only a name and the words travel`);
    eq(payload.name, P.title + ' words', `${tag}: the list is named after the sim`);
    const lines = payload.words.split('\n');
    eq(lines.map(l => l.split(': ')[0]), P.words, `${tag}: one line a word, in order`);
    ok(lines.every(l => /^[^:]+: .{11,}$/.test(l)), `${tag}: each line is "term: definition"`);
    const say = await page.textContent('#shareNote');
    ok(new RegExp('Opened these words in Vocabulary Flashcards in a new tab\\. .* ' + P.words.length + ' words went with it\\.').test(say), `${tag}: the note says so and how many: ` + say);
    eq(await page.evaluate(() => Object.keys(localStorage).filter(k => !/a11y/.test(k))), [], `${tag}: the sim stores nothing`);

    /* 040 saves it as a list of its own */
    const sp = await prepPage(browser, BASE, { width: 1280, height: 720 });
    await sp.goto(`${BASE}/Tools/040-vocab-flashcard-generator.html`);
    await settle(sp, 300);
    await sp.evaluate(() => WordList.putText('My own list', 'cat: a pet\ndog: another pet'));
    await sp.goto(opened[0]);
    await settle(sp, 700);
    const lists = await listsOf(sp);
    const made = lists.find(l => l.name === P.title + ' words (shared)');
    ok(made, `${tag}: 040 saved a list named "${P.title} words (shared)" (040 marks an arrival): ` + lists.map(l => l.name).join(' | '));
    eq(made && made.words.length, P.words.length, `${tag}: with the right count (${P.words.length} words)`);
    eq(made && made.words.map(w => w.term), P.words, `${tag}: the same words`);
    ok(made && made.words.every(w => w.definition.length > 10), `${tag}: each with its definition`);
    eq(lists.find(l => l.name === 'My own list').words.length, 2, `${tag}: the teacher's own list is untouched`);
    eq(sp.__errs, [], `${tag}: no errors on 040`);
    await sp.close();

    /* one real new tab (126), not a stub */
    if (P.slug === 'density-buoyancy') {
      const real = await prepPage(browser, BASE, { width: 1280, height: 720 });
      await real.goto(`${BASE}/Tools/${P.file}.html`); await settle(real, 300);
      const [tab] = await Promise.all([real.context().waitForEvent('page'), real.click('#words')]);
      await tab.waitForLoadState('domcontentloaded'); await settle(tab, 700);
      const rl = await listsOf(tab);
      eq(rl.map(l => [l.name, l.words.length]), [['Density and Buoyancy words (shared)', 6]], `${tag}: a real new tab opens 040 with the list saved, 6 words`);
      ok(!/blocked/i.test(await real.textContent('#shareNote')), `${tag}: and no "blocked" sentence`);
      await tab.close(); await real.close();
    }

    /* layout */
    for (const [w, h] of [[1280, 720], [1920, 1080], [1024, 768], [360, 740]]) {
      await page.setViewportSize({ width: w, height: h });
      await settle(page, 150);
      eq((await layout(page)).slice(0, 6), [], `${tag} ${w}x${h}: the toolbar's buttons do not overlap or spill, no sideways scroll`);
      /* the button must not cost the stage anything: the toolbar's height and the stage's size are what they are without it */
      const box = () => page.evaluate(() => { const r = document.getElementById('stage').getBoundingClientRect(), t = document.getElementById('bar').getBoundingClientRect();
        return [Math.round(t.height), Math.round(r.width), Math.round(r.height)]; });
      const withIt = await box();
      await page.evaluate(() => { document.getElementById('words').style.display = 'none'; });
      await settle(page, 150);
      const without = await box();
      await page.evaluate(() => { document.getElementById('words').style.display = ''; });
      await settle(page, 150);
      /* on a phone the toolbar wraps anyway and a row more is expected; the stage must still be the same size */
      /* 095's toolbar is already two rows at 1024 under DejaVu (nine buttons, two selects and the speed) and the button makes it three:
         the toolbar grows by one row (44 px) and the stage, which is sized to what is left, shrinks about 14% in width and 8% in height
         (698x555 -> 598x512), nothing spilling. That one case is held to those bounds, not to "unchanged"; the words stay 24 px or more
         at 1280x720, which smoke-cycle-stepper asserts with the button in place. */
      if (P.wrap1024 && w === 1024) {
        ok(withIt[0] - without[0] <= 56, `${tag} ${w}x${h}: the button adds at most one toolbar row (${without[0]} -> ${withIt[0]} px)`);
        ok(withIt[1] >= without[1] * 0.85 && withIt[2] >= without[2] * 0.9, `${tag} ${w}x${h}: the stage keeps 85% of its width and 90% of its height (${without.slice(1)} -> ${withIt.slice(1)})`);
      } else {
        eq(w >= 1024 ? withIt : withIt.slice(1), w >= 1024 ? without : without.slice(1), `${tag} ${w}x${h}: the flashcards button adds no toolbar row (phone width: none expected) and does not shrink the stage`);
      }
    }
    await page.setViewportSize({ width: 1280, height: 720 });
    await settle(page, 150);

    /* seen without scrolling at 1280x720, and clear of every other control */
    const spot = await page.evaluate(() => {
      const b = document.getElementById('words'), r = b.getBoundingClientRect();
      const hit = (a, c) => a.left < c.right - 0.5 && a.right > c.left + 0.5 && a.top < c.bottom - 0.5 && a.bottom > c.top + 0.5;
      const over = [...document.querySelectorAll('button, select, input, output, label, p, h2, dl, svg')]
        .filter(e => e !== b && !b.contains(e) && !e.contains(b) && e.getClientRects().length && !e.closest('[hidden]') && !e.closest('svg') && hit(r, e.getBoundingClientRect()))
        .map(e => e.tagName + '#' + e.id + '.' + e.className);
      return { top: Math.round(r.top), bottom: Math.round(r.bottom), left: Math.round(r.left), right: Math.round(r.right), over, h: innerHeight, w: innerWidth, scrolled: scrollY };
    });
    console.log(`  ${tag} at 1280x720: button at y ${spot.top}-${spot.bottom}, x ${spot.left}-${spot.right}`);
    if (P.fold !== false) ok(spot.top >= 0 && spot.bottom <= spot.h && spot.right <= spot.w, `${tag}: the button is on screen at 1280x720 without scrolling (y ${spot.top}-${spot.bottom} of ${spot.h})`);
    eq(spot.over, [], `${tag}: the button overlaps no other control or text at 1280x720`);

    /* axe, both themes */
    for (const theme of ['light', 'dark']) {
      await page.evaluate(t => document.documentElement.setAttribute('data-theme', t), theme);
      eq((await a11yScan(page)).map(v => v.id + ': ' + v.nodes.join(', ')), [], `${tag}: axe is clean (${theme})`);
    }
    eq(page.__errs, [], `${tag}: no page or console errors`);
    eq(page.__blocked, [], `${tag}: no offsite request`);
    await page.close();
  }
} catch (e) {
  failed++; console.log('  CRASH ' + (e && e.stack || e));
} finally {
  await browser.close();
  server.close();
}
console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
