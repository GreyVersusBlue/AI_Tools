// smoke-genres.mjs — the writing prompt page's four E05 genres (Response to
// Reading, Literary Analysis, Poetry, CER) and its Grade and Purpose menus, on
// the real page.
//
//   node Tools/writing-prompt-generator/test/smoke-genres.mjs
//
// What has to hold: each new genre draws from its own list in both bands, with
// and without a grade and a purpose; Grade 7 never draws a grade 6 or 8 prompt
// (200 draws); choosing a grade turns High School off with a note, and turning
// High School back on sets the grade back to Any; grade and purpose are saved
// only when they are not Any, so a blob from before E05 saves as it was; a
// teacher's own prompt may carry a purpose, and a share link and a prompt set
// carry it only when it is there; old history and sets load. The page draws
// from a seeded Math.random. golden-old-sheets.json, in smoke-scaffolds.mjs,
// is what proves an old saved state draws, prints and stores byte for byte
// what the page before E05 did.
/* global WritingPrompts, WpgTags -- page globals read inside page.evaluate() */
import { serve, launch, prepPage, settle, a11yScan } from '../../board-check/harness.mjs';
import { seedScript } from './_capture.mjs';

const PORT = 8961;
const BASE = `http://127.0.0.1:${PORT}`;
const URL_PAGE = BASE + '/Tools/025-writing-prompt-generator.html';
const K = 'gvb-writing-prompts:';
const NEW = ['response', 'analysis', 'poetry', 'cer'];

let passed = 0, failed = 0;
const fails = [];
const ok = (cond, label) => {
  if (cond) { passed++; return true; }
  failed++; fails.push(label); console.log('  FAIL ' + label); return false;
};
const eq = (a, b, label) => ok(JSON.stringify(a) === JSON.stringify(b), `${label} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);

const server = await serve(PORT);
const browser = await launch();
console.log('Writing prompt — new genres, grade and purpose');

async function openPage(store, { seed = 5, url = URL_PAGE, width = 1400, height = 1000 } = {}) {
  const page = await prepPage(browser, BASE, { width, height });
  await page.addInitScript(seedScript(seed, store || {}));
  await page.goto(url, { waitUntil: 'networkidle' });
  await settle(page, 200);
  return page;
}
const stored = (page, key) => page.evaluate(k => localStorage.getItem(k), K + key);
const stageText = page => page.evaluate(() => document.getElementById('stagePrompt').textContent.trim());
/** Press Generate n times and return the n prompts drawn, oldest first. */
async function draw(page, n) {
  return page.evaluate(n => {
    const btn = document.getElementById('generateBtn');
    for (let i = 0; i < n; i++) btn.click();
    const h = JSON.parse(localStorage.getItem('gvb-writing-prompts:history') || '[]');
    return h.slice(0, n).reverse();
  }, n);
}

/* ── 1. the controls ─────────────────────────────────────────────────── */
{
  console.log(' 1. the controls');
  const page = await openPage({});
  const genres = await page.evaluate(() => Array.from(document.querySelectorAll('#genreSelect option')).map(o => o.value));
  eq(genres, ['all', 'narrative', 'persuasive', 'descriptive', 'expository', 'creative', 'response', 'analysis', 'poetry', 'cer'], 'the genre menu: All, the five, then the four new');
  const groups = await page.evaluate(() => Array.from(document.querySelectorAll('#genreSelect optgroup')).map(g => g.label + ':' + g.children.length));
  eq(groups, ['Writing genres:5', 'Reading and poetry:4'], 'the genre menu is in two groups');
  eq(await page.evaluate(() => Array.from(document.querySelectorAll('#gradeSelect option')).map(o => o.value)), ['any', '6', '7', '8'], 'the grade menu');
  eq(await page.evaluate(() => Array.from(document.querySelectorAll('#purposeSelect option')).map(o => o.textContent)),
    ['Any purpose', 'Quick write', 'Journal', 'On-demand assessment', 'Creative'], 'the purpose menu');
  eq(await page.evaluate(() => Array.from(document.querySelectorAll('#customPromptGenre option')).length), 9, 'my-prompt genre menu has all nine');
  eq(await page.evaluate(() => Array.from(document.querySelectorAll('#setItemGenre option')).length), 9, 'set-item genre menu has all nine');
  ok(await page.evaluate(() => document.getElementById('filterNote').hidden), 'the filter note is hidden at rest');
  // "All genres" still mixes the old five only
  const mixed = await draw(page, 120);
  ok(mixed.every(h => ['narrative', 'persuasive', 'descriptive', 'expository', 'creative'].includes(h.genre)), '"All writing genres" draws only the five old genres (120 draws)');
  await page.context().close();
}

/* ── 2. each new genre, both bands, with and without filters ─────────── */
{
  console.log(' 2. each new genre draws from its own list');
  for (const g of NEW) for (const band of ['ms', 'hs']) {
    const page = await openPage({ settings: { bands: [band], genre: g, includeCustom: true, mode: 'draw' } });
    const list = await page.evaluate(([b, g]) => WritingPrompts.PROMPTS[b][g], [band, g]);
    const got = await draw(page, 12);
    ok(got.length === 12 && got.every(h => h.band === band && h.genre === g && list.includes(h.text)), `${band}/${g}: twelve draws, all from ${band}/${g}`);
    ok(list.includes(await stageText(page)), `${band}/${g}: the stage shows a ${g} prompt`);
    // with a purpose that list has
    const purposes = await page.evaluate(([b, g]) => WritingPrompts.PROMPTS[b][g].map(t => WpgTags.purposesOf({ band: b, genre: g, text: t })), [band, g]);
    const p = purposes[0][0];
    await page.selectOption('#purposeSelect', p);
    const withP = await draw(page, 10);
    ok(withP.every(h => h.genre === g && list.includes(h.text) && purposes[list.indexOf(h.text)].includes(p)), `${band}/${g}: purpose ${p} draws only ${p} prompts`);
    if (band === 'ms') {
      for (const n of [6, 7, 8]) {
        await page.selectOption('#purposeSelect', 'any');
        await page.selectOption('#gradeSelect', String(n));
        const withG = await draw(page, 10);
        const grades = await page.evaluate(texts => texts.map(t => WpgTags.TAGS[t].grades), withG.map(h => h.text));
        ok(withG.length === 10 && grades.every(gr => gr.length === 1 && gr[0] === n), `ms/${g}: grade ${n} draws only grade ${n} prompts`);
      }
      // grade and purpose together
      const both = await page.evaluate(g => {
        const list = WritingPrompts.PROMPTS.ms[g];
        const t = list[0];
        return { grade: WpgTags.TAGS[t].grades[0], purpose: WpgTags.TAGS[t].purposes[0] };
      }, g);
      await page.selectOption('#gradeSelect', String(both.grade));
      await page.selectOption('#purposeSelect', both.purpose);
      const gp = await draw(page, 8);
      const ok2 = await page.evaluate(([texts, f]) => texts.every(t => WpgTags.matches({ band: 'ms', genre: 'x', text: t }, f)), [gp.map(h => h.text), both]);
      ok(gp.length === 8 && ok2, `ms/${g}: grade ${both.grade} with ${both.purpose} draws only prompts with both`);
    }
    await page.context().close();
  }
}

/* ── 3. Grade 7, 200 draws, never another grade ──────────────────────── */
{
  console.log(' 3. Grade 7 never draws a grade 6 or 8 prompt');
  for (const genre of ['all', 'response', 'cer']) {
    const page = await openPage({ settings: { bands: ['ms'], genre, includeCustom: true, mode: 'draw' } }, { seed: 99 });
    await page.selectOption('#gradeSelect', '7');
    const got = await draw(page, 200);
    const grades = await page.evaluate(items => items.map(h => WpgTags.gradesOf(h)), got);
    eq(got.length, 200, `${genre}: 200 draws`);
    ok(got.every(h => h.band === 'ms') && grades.every(g => g.includes(7)), `${genre}: every one of 200 draws is a grade 7 middle school prompt`);
    if (genre !== 'all') ok(grades.every(g => g.length === 1), `${genre}: none is tagged 6 or 8`);
    await page.context().close();
  }
}

/* ── 4. grade and High School ────────────────────────────────────────── */
{
  console.log(' 4. a grade turns High School off');
  const page = await openPage({});
  await page.selectOption('#gradeSelect', '6');
  eq(await page.evaluate(() => Array.from(document.querySelectorAll('#bandTabs .pill.active')).map(p => p.dataset.band)), ['ms'], 'grade 6 leaves only Middle School on');
  ok(await page.evaluate(() => !document.getElementById('filterNote').hidden && /High School is off/.test(document.getElementById('filterNote').textContent)), 'a one-line note says why');
  const scan = await a11yScan(page);
  eq(scan.map(v => v.id), [], 'axe: no serious or critical violation with the note showing');
  let s = JSON.parse(await stored(page, 'settings'));
  ok(s.grade === 6 && s.bands.join() === 'ms', 'grade 6 is saved with the band');
  await page.click('#bandTabs .pill[data-band="hs"]');
  s = JSON.parse(await stored(page, 'settings'));
  ok(!('grade' in s) && s.bands.join() === 'ms,hs', 'turning High School back on sets the grade back to Any');
  eq(await page.inputValue('#gradeSelect'), 'any', 'the grade menu reads Any');
  ok(/Grade is back to Any/.test(await page.textContent('#filterNote')), 'and the note says so');
  // a filter that matches nothing says so
  await page.selectOption('#genreSelect', 'poetry');
  await page.selectOption('#gradeSelect', '6');
  await page.selectOption('#purposeSelect', 'assessment');
  await page.click('#generateBtn');
  ok(/No prompt matches/.test(await stageText(page)), 'a grade and purpose that match nothing say so on the stage');
  await page.context().close();
}

/* ── 5. saved only when not Any ──────────────────────────────────────── */
{
  console.log(' 5. settings: grade and purpose saved only when not Any');
  const old = { bands: ['ms'], genre: 'all', includeCustom: true, mode: 'draw', anonView: 'one', timerMinutes: 5, wordGoal: null, handoutSpacing: 'normal', handoutNameLine: true };
  const page = await openPage({ settings: old });
  await draw(page, 3);
  eq(await stored(page, 'settings'), JSON.stringify(old), 'pressing Generate leaves an old blob byte-identical');
  await page.click('#bandTabs .pill[data-band="hs"]'); await page.click('#bandTabs .pill[data-band="hs"]');
  const resaved = await stored(page, 'settings');
  eq(resaved, JSON.stringify(old), 'a re-save of an old blob writes it unchanged (no grade, no purpose)');
  await page.selectOption('#gradeSelect', '8');
  await page.selectOption('#purposeSelect', 'journal');
  const withBoth = JSON.parse(await stored(page, 'settings'));
  ok(withBoth.grade === 8 && withBoth.purpose === 'journal', 'grade 8 and journal are saved');
  await page.reload({ waitUntil: 'networkidle' });
  eq([await page.inputValue('#gradeSelect'), await page.inputValue('#purposeSelect')], ['8', 'journal'], 'they come back after a reload');
  await page.selectOption('#gradeSelect', 'any');
  await page.selectOption('#purposeSelect', 'any');
  eq(await stored(page, 'settings'), JSON.stringify(old), 'setting both back to Any writes the old blob again, byte for byte');
  await page.context().close();
  // junk in the blob is ignored
  const junk = await openPage({ settings: Object.assign({}, old, { grade: 9, purpose: 'Journal' }) });
  eq([await junk.inputValue('#gradeSelect'), await junk.inputValue('#purposeSelect')], ['any', 'any'], 'a grade or purpose the page does not know loads as Any');
  await junk.context().close();
}

/* ── 6. my prompts, sets, share links, old data ──────────────────────── */
{
  console.log(' 6. my prompts carry a purpose only when given');
  const oldHistory = [
    { band: 'ms', genre: 'narrative', text: 'Tell the story of the best day you\'ve had this year.', date: '2026-09-01', rubricName: null },
    { band: 'hs', genre: 'persuasive', text: 'Should voting be mandatory for all eligible citizens?', date: '2026-08-31', rubricName: null }];
  const oldSet = { id: 'setOld', name: 'Unit one', startDate: null, cursor: 0, items: [
    { id: 'q1', band: 'ms', genre: 'narrative', text: 'Tell the story of the best day you\'ve had this year.', rubricName: null },
    { id: 'q2', band: 'ms', genre: 'cer', text: 'A shared CER item.', rubricName: null, purpose: 'assessment' },
    { id: 'q3', band: 'ms', genre: 'poetry', text: 'A bad purpose.', rubricName: null, purpose: 'nonsense' }] };
  const page = await openPage({ history: oldHistory, sets: [oldSet], activeSet: 'setOld',
    custom: [{ id: 'cpOld', text: 'An old prompt of mine.', band: 'both', genre: 'narrative' }] });
  eq(await page.evaluate(() => document.querySelectorAll('#historyList li').length), 2, 'old history loads');
  ok(await page.evaluate(() => Array.from(document.querySelectorAll('#setSelect option')).some(o => o.textContent.includes('Unit one'))), 'an old prompt set loads');
  await page.click('#togglePromptsBtn');
  await page.fill('#customPromptText', 'A journal prompt of mine.');
  await page.selectOption('#customPromptGenre', 'response');
  await page.selectOption('#customPromptPurpose', 'journal');
  await page.click('#addCustomPromptBtn');
  await page.fill('#customPromptText', 'A prompt with no purpose.');
  await page.selectOption('#customPromptPurpose', '');
  await page.click('#addCustomPromptBtn');
  const custom = JSON.parse(await stored(page, 'custom'));
  eq(custom.map(c => c.purpose === undefined ? '-' : c.purpose), ['-', 'journal', '-'], 'only the prompt given a purpose stores one');
  ok(!('purpose' in custom[0]) && !('purpose' in custom[2]), 'no empty purpose key is written');
  ok(await page.evaluate(() => /Journal/.test(document.querySelector('#customPromptsList li:nth-child(2) .cp-tags').textContent)), 'the purpose shows as a tag in the list');
  // the old stored sets are not rewritten by loading
  const sets = JSON.parse(await stored(page, 'sets'));
  eq(sets[0].items.map(i => i.purpose), [undefined, 'assessment', 'nonsense'], 'loading does not rewrite the stored sets');
  // with the journal purpose and the response genre, a draw can reach my prompt
  await page.selectOption('#genreSelect', 'response');
  await page.selectOption('#purposeSelect', 'journal');
  const got = await draw(page, 40);
  ok(got.some(h => h.text === 'A journal prompt of mine.'), 'my journal prompt is in the journal draw');
  ok(got.some(h => h.text === 'A prompt with no purpose.'), 'my response prompt with no purpose takes the genre defaults (quick write, journal), so journal reaches it too');
  await page.selectOption('#purposeSelect', 'assessment');
  const got2 = await draw(page, 30);
  ok(!got2.some(h => h.text === 'A journal prompt of mine.' || h.text === 'A prompt with no purpose.'), 'neither is drawn for assessment');
  await page.context().close();

  console.log(' 7. share links');
  const payload = { custom: [
    { text: 'Shared with a purpose.', band: 'ms', genre: 'cer', purpose: 'assessment' },
    { text: 'Shared with a junk purpose.', band: 'ms', genre: 'poetry', purpose: 'x' },
    { text: 'Shared the old way.', band: 'both', genre: 'narrative' }],
  sets: [{ name: 'Shared set', items: [
    { band: 'ms', genre: 'cer', text: 'Set item with a purpose.', rubricName: null, purpose: 'quick-write' },
    { band: 'ms', genre: 'narrative', text: 'Set item the old way.', rubricName: null }] }] };
  const p0 = await openPage({});
  const link = await p0.evaluate(p => StateLink.buildShareUrl('prompts', p, { base: location.href.split('?')[0] }), payload);
  await p0.context().close();
  const p1 = await openPage({}, { url: link });
  const c1 = JSON.parse(await stored(p1, 'custom'));
  eq(c1.map(c => [c.text, c.purpose]), [['Shared with a purpose.', 'assessment'], ['Shared with a junk purpose.', undefined], ['Shared the old way.', undefined]], 'a link\'s purpose arrives when valid, and only then');
  ok(c1.every(c => c.purpose !== undefined || !('purpose' in c)), 'no purpose key on a prompt that came without one');
  const s1 = JSON.parse(await stored(p1, 'sets'));
  eq(s1[0].items.map(i => [i.text, i.purpose]), [['Set item with a purpose.', 'quick-write'], ['Set item the old way.', undefined]], 'a set item keeps its purpose, and an old one gets none');
  ok(!('purpose' in s1[0].items[1]), 'no purpose key on an old set item');
  // and the page shares them back out the same way
  const out = await p1.evaluate(() => {
    const custom = JSON.parse(localStorage.getItem('gvb-writing-prompts:custom'));
    return custom.map(c => Object.keys(c).sort().join(','));
  });
  eq(out, ['band,genre,id,purpose,text', 'band,genre,id,text', 'band,genre,id,text'], 'stored prompts carry purpose only where it was given');
  await p1.context().close();
}

await browser.close();
server.close();
console.log(`\n${passed} passed, ${failed} failed`);
if (failed) { console.log('\nFailures:\n  ' + fails.join('\n  ')); process.exit(1); }
