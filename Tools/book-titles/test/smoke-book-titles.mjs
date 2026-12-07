// smoke-book-titles.mjs — the shared book titles across 027, 033 and 049 on the running pages (improvement E08, step 3).
//
//   node Tools/book-titles/test/smoke-book-titles.mjs   (npm run test:book-titles-smoke, port 9265)
//
// _shared/book-titles.js keeps one list of { title, author, genre } in `gvb-book-titles`. Held here:
//   - OLD SAVES: each page loaded on data saved before the list existed (027's project with a book title, 033's class
//     with logs and genres, 049's named menu and its older single stack) shows that data as before, and loading writes
//     no shared list; 033's and 049's keys are byte for byte as they were (049's one-time move of its old stack as
//     before), and 027's keeps every saved field (it has always added its newer fields on load);
//   - a title committed in 027 is offered in 033 and 049; a book logged in 033 and one added in 049 (by hand, and from
//     a pasted list) are offered in the other two; 033's bulk grid adds its books too;
//   - 033 and 049 fill the genre (049 the author too) from a known title, only into an empty field, and 033's own genre
//     for a book the class has tagged wins over the shared one;
//   - TITLES ONLY: after logging and adding, the stored list holds no student name, project or menu name, page count,
//     date or blurb;
//   - an open page's suggestions follow a title added in another tab;
//   - a corrupt stored value: every page loads without an error, offers only its own titles, and the next add replaces it;
//   - SIZE, measured: on each page at 1280x720, 1920x1080 and 1024x768 the title field, its label and a filled-in genre
//     stay inside their card and do not overlap, and at 360x640 the page does not scroll sideways; run it again under
//     DejaVu Sans (FONTCONFIG_FILE) for CI's font;
//   - no console error, nothing offsite.
// Every student name is invented; the books are real and correctly attributed.
// Exits 1 on any failure.

import { serve, launch, prepPage, settle } from '../../board-check/harness.mjs';

const PORT = 9265;
const BASE = `http://127.0.0.1:${PORT}`;
const P027 = BASE + '/Tools/027-novel-study-circles-manager.html';
const P033 = BASE + '/Tools/033-ssr-log-tracker.html';
const P049 = BASE + '/Tools/049-book-tasting-menu-generator.html';
const KEY = 'gvb-book-titles';

let passed = 0, failed = 0;
const ok = (cond, label) => {
  if (cond) { passed++; return true; }
  failed++; console.log('  FAIL ' + label); return false;
};
const eq = (a, b, label) => ok(JSON.stringify(a) === JSON.stringify(b), `${label} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);

const server = await serve(PORT);
const browser = await launch();
const pages = [];

/* ── the saves, in the shapes each page wrote before the shared list ─────── */
const SAVE_027 = {
  'novel-study-circles': JSON.stringify({
    'Period 3 — Esperanza': {
      name: 'Period 3 — Esperanza', students: 'Mira Pell\nOto Vance\nJuno Hart\nTess Alder', bookTitle: 'Esperanza Rising',
      mode: 'count', splitValue: 2, groups: [], roles: [{ name: 'Discussion Director', prompts: '' }], together: true,
      history: {}, meetings: [], schedule: null
    }
  }),
  'novel-study-circles-current': 'Period 3 — Esperanza',
};
const SAVE_033 = {
  sslt_sections_v1: JSON.stringify({
    'Period 2': {
      roster: ['Ada Okonkwo', 'Ben Marsh'],
      logs: {
        'Ada Okonkwo': [{ id: 'e1', date: '2026-11-02', book: 'Hatchet', pagesTo: 40, minutes: 20 }],
        'Ben Marsh': [{ id: 'e2', date: '2026-11-02', book: 'Holes', pagesTo: 31, minutes: 15 }],
      },
      finished: {}, genres: { hatchet: 'Adventure', holes: 'Realistic fiction' }, weeklyGoalPages: 0, weeklyGoalMinutes: 0,
      rosterName: '', idNames: {}
    }
  }),
  sslt_current_v1: 'Period 2',
};
const SAVE_049 = {
  btmg_menus_list_v1: JSON.stringify(['Fall tasting']),
  'btmg_menu_v1:Fall tasting': JSON.stringify({ books: [
    { id: 'b1', title: 'Bud, Not Buddy', author: 'Christopher Paul Curtis', genre: 'Historical fiction', blurb: 'A boy sets out to find his father.', cover: null },
    { id: 'b2', title: 'The Wild Robot', author: 'Peter Brown', genre: 'Science fiction', blurb: 'A robot wakes up on an island.', cover: null },
  ] }),
  btmg_menu_current_v1: 'Fall tasting',
};
const LEGACY_049 = {
  btmg_books_v1: JSON.stringify([{ id: 'b9', title: 'Number the Stars', author: 'Lois Lowry', genre: 'Historical fiction', blurb: '', cover: null }]),
};

async function newContext(size = { width: 1280, height: 720 }) {
  const page = await prepPage(browser, BASE, size);
  page.on('pageerror', e => page.__errs.push(String(e)));
  page.on('console', m => { if (m.type() === 'error') page.__errs.push(m.text()); });
  pages.push(page);
  return page;
}
async function sibling(page) {
  const p = await page.context().newPage();
  p.__errs = [];
  p.on('pageerror', e => p.__errs.push(String(e)));
  p.on('console', m => { if (m.type() === 'error') p.__errs.push(m.text()); });
  pages.push(p);
  return p;
}
const allStorage = page => page.evaluate(() => { const o = {}; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); o[k] = localStorage.getItem(k); } return o; });
const shared = page => page.evaluate(k => { const r = localStorage.getItem(k); return r === null ? null : JSON.parse(r); }, KEY);
const sharedTitles = async page => ((await shared(page)) || { data: [] }).data.map(r => r.title);
const options = (page, id) => page.$$eval(`#${id} option`, os => os.map(o => o.value));
async function seed(page, url, values) {
  await page.goto(url, { waitUntil: 'networkidle' });
  await page.evaluate(v => { localStorage.clear(); for (const [k, val] of Object.entries(v)) localStorage.setItem(k, val); }, values);
  await page.reload({ waitUntil: 'networkidle' });
  await settle(page, 300);
}
async function commit(page, sel, value) {
  await page.fill(sel, value);
  await page.dispatchEvent(sel, 'change');
  await settle(page, 150);
}

console.log('Shared book titles — 027, 033, 049');

/* ── 1. old saves load as before and write no shared list ─────────────────── */
{
  const page = await newContext();
  await seed(page, P027, SAVE_027);
  eq(await page.inputValue('#bookTitle'), 'Esperanza Rising', '027 old save: the book title is shown');
  eq(await page.inputValue('#projectName'), 'Period 3 — Esperanza', '027 old save: the project is shown');
  const after027 = await allStorage(page);
  eq(after027[KEY], undefined, '027 old save: loading writes no shared list');
  // 027 has always filled in its own newer fields (groupHistory, rosterName, idNames) on load; every field the save
  // had is kept with its value, and the current-project key is untouched.
  const saved027 = JSON.parse(SAVE_027['novel-study-circles'])['Period 3 — Esperanza'];
  const loaded027 = JSON.parse(after027['novel-study-circles'])['Period 3 — Esperanza'];
  ok(Object.keys(saved027).every(k => JSON.stringify(loaded027[k]) === JSON.stringify(saved027[k])), '027 old save: every saved field keeps its value');
  eq(after027['novel-study-circles-current'], SAVE_027['novel-study-circles-current'], '027 old save: the current project is unchanged');
  eq(await options(page, 'bookTitleList'), [], '027 old save: no shared titles yet, no suggestions');

  await seed(page, P033, SAVE_033);
  eq(await options(page, 'bookDatalist'), ['Hatchet', 'Holes'], '033 old save: the class titles are offered as before');
  await page.click('#studentList button:has-text("Ada Okonkwo")');
  await settle(page, 250);
  ok((await page.textContent('#logTableBody')).includes('Hatchet'), '033 old save: the log shows');
  const after033 = await allStorage(page);
  eq(after033[KEY], undefined, '033 old save: loading and picking a student write no shared list');
  for (const k of Object.keys(SAVE_033)) eq(after033[k], SAVE_033[k], `033 old save: ${k} unchanged`);

  await seed(page, P049, SAVE_049);
  eq(await page.textContent('#bookCount'), '2', '049 old save: the menu\'s two books are listed');
  ok((await page.textContent('#booksWrap')).includes('Bud, Not Buddy'), '049 old save: the books are shown');
  const after049 = await allStorage(page);
  eq(after049[KEY], undefined, '049 old save: loading writes no shared list');
  for (const k of Object.keys(SAVE_049)) eq(after049[k], SAVE_049[k], `049 old save: ${k} unchanged`);

  await seed(page, P049, LEGACY_049);
  ok((await page.textContent('#booksWrap')).includes('Number the Stars'), '049 older single stack: moved in as before');
  const afterLegacy = await allStorage(page);
  eq(afterLegacy.btmg_books_v1, LEGACY_049.btmg_books_v1, '049 older single stack: the old key is left as it was');
  eq(JSON.parse(afterLegacy['btmg_menu_v1:My menu']).books.map(b => b.title), ['Number the Stars'], '049 older single stack: "My menu" holds it');
  eq(afterLegacy[KEY], undefined, '049 older single stack: the move writes no shared list');
  ok(!page.__errs.length, 'old saves: no console error ' + page.__errs.join(' | '));
}

/* ── 2. across the three tools ────────────────────────────────────────────── */
{
  const page = await newContext();
  await seed(page, P027, SAVE_027);
  await commit(page, '#bookTitle', 'The Giver');
  eq(await shared(page), { v: 1, data: [{ title: 'The Giver', author: '', genre: '' }] }, '027: a committed title is stored, title only');
  eq(await options(page, 'bookTitleList'), ['The Giver'], '027: and offered back on its own field');
  await page.fill('#bookTitle', 'The Gi');   // typing (input) does not add; only the commit does
  await settle(page, 100);
  eq(await sharedTitles(page), ['The Giver'], '027: typing alone adds nothing');
  await commit(page, '#bookTitle', 'The Giver');

  // 033 in a second tab of the same browser, with 027 left open
  const p33 = await sibling(page);
  await p33.goto(P033, { waitUntil: 'networkidle' });
  await p33.evaluate(v => { for (const [k, val] of Object.entries(v)) localStorage.setItem(k, val); }, SAVE_033);
  await p33.reload({ waitUntil: 'networkidle' });
  await settle(p33, 300);
  eq(await options(p33, 'bookDatalist'), ['Hatchet', 'Holes', 'The Giver'], '033: the title typed in 027 is offered beside the class\'s');
  await p33.click('#studentList button:has-text("Ben Marsh")');
  await settle(p33, 250);
  await p33.fill('#entryDate', '2026-12-07');
  await p33.fill('#entryBook', 'Wonder');
  await p33.fill('#entryPages', '57');
  await p33.fill('#entryMinutes', '25');
  await p33.fill('#entryGenre', 'Realistic fiction');
  await p33.click('#addEntryBtn');
  await settle(p33, 300);
  eq((await shared(p33)).data.find(r => r.title === 'Wonder'), { title: 'Wonder', author: '', genre: 'Realistic fiction' }, '033: a logged book goes in with its genre');
  await settle(page, 200);
  ok((await options(page, 'bookTitleList')).includes('Wonder'), '027, still open in the other tab: Wonder is offered without a reload');

  // 033's bulk grid
  await p33.click('#bulkDetails summary');
  await settle(p33, 250);
  const adaRow = '#bulkTableBody tr[data-student="Ada Okonkwo"]';
  await p33.fill(`${adaRow} [data-f="book"]`, 'Hatchet');
  await p33.fill(`${adaRow} [data-f="pages"]`, '80');
  await p33.click('#bulkSaveBtn');
  await settle(p33, 300);
  eq((await shared(p33)).data.find(r => r.title === 'Hatchet'), { title: 'Hatchet', author: '', genre: 'Adventure' }, '033 bulk grid: its books go in with the class genre');

  // 049
  const p49 = await sibling(page);
  await p49.goto(P049, { waitUntil: 'networkidle' });
  await settle(p49, 300);
  eq(await options(p49, 'bookTitleList'), ['Hatchet', 'The Giver', 'Wonder'], '049: titles from 027 and 033 are offered');
  await commit(p49, '#newTitle', 'wonder');
  eq(await p49.inputValue('#newGenre'), 'Realistic fiction', '049: a known title fills its genre');
  eq(await p49.inputValue('#newAuthor'), '', '049: and no author it does not have');
  await p49.fill('#newGenre', 'Fantasy');
  await commit(p49, '#newTitle', 'Hatchet');
  eq(await p49.inputValue('#newGenre'), 'Fantasy', '049: a genre already typed is never replaced');
  await p49.fill('#newTitle', ''); await p49.fill('#newGenre', '');
  await p49.fill('#newTitle', 'Esperanza Rising');
  await p49.fill('#newAuthor', 'Pam Muñoz Ryan');
  await p49.fill('#newGenre', 'Historical fiction');
  await p49.fill('#newBlurb', 'A girl leaves her ranch in Mexico for a farm camp in California.');
  await p49.click('#addBookBtn');
  await settle(p49, 300);
  eq((await shared(p49)).data.find(r => r.title === 'Esperanza Rising'), { title: 'Esperanza Rising', author: 'Pam Muñoz Ryan', genre: 'Historical fiction' }, '049: an added book goes in with author and genre');
  await p49.fill('#newTitle', 'Holes');
  await p49.fill('#newAuthor', 'Louis Sachar');
  await p49.fill('#newGenre', 'Adventure');
  await p49.click('#addBookBtn');
  await settle(p49, 300);
  // a pasted list
  await p49.fill('#importText', 'Bud, Not Buddy\tChristopher Paul Curtis\tHistorical fiction\tA boy looks for his father.\nThe Crossover\tKwame Alexander\tPoetry\tTwin brothers and basketball.');
  await p49.click('#importPasteBtn');
  await settle(p49, 300);
  await p49.click('#importAddBtn');
  await settle(p49, 300);
  const titles = await sharedTitles(p49);
  ok(titles.includes('Bud, Not Buddy') && titles.includes('The Crossover'), '049: books added from a pasted list go in ' + JSON.stringify(titles));

  // back in 033: genre from the shared list for an untagged book; the class's own wins for a tagged one
  await settle(p33, 200);
  ok((await options(p33, 'bookDatalist')).includes('Esperanza Rising'), '033, still open: 049\'s book is offered without a reload');
  await p33.fill('#entryGenre', '');
  await commit(p33, '#entryBook', 'esperanza rising');
  eq(await p33.inputValue('#entryGenre'), 'Historical fiction', '033: an untagged book known from 049 fills its genre');
  await p33.fill('#entryGenre', '');
  await commit(p33, '#entryBook', 'Holes');
  eq(await p33.inputValue('#entryGenre'), 'Realistic fiction', '033: the class\'s own genre for a tagged book wins over the shared one');
  await p33.fill('#entryGenre', 'Mystery');
  await commit(p33, '#entryBook', 'The Crossover');
  eq(await p33.inputValue('#entryGenre'), 'Mystery', '033: a genre already typed is never replaced by the shared one');

  // 027 sees them all; nothing but titles was stored
  await page.reload({ waitUntil: 'networkidle' });
  await settle(page, 300);
  eq(await options(page, 'bookTitleList'), ['Bud, Not Buddy', 'Esperanza Rising', 'Hatchet', 'Holes', 'The Crossover', 'The Giver', 'Wonder'], '027: every title from all three is offered');
  const raw = JSON.stringify(await shared(page));
  for (const bad of ['Ada', 'Ben Marsh', 'Mira', 'Period', 'Fall tasting', 'My menu', '57', '80', '2026', 'ranch', 'basketball'])
    ok(!raw.includes(bad), `the stored list holds no ${JSON.stringify(bad)}`);
  ok((await shared(page)).data.every(r => JSON.stringify(Object.keys(r).sort()) === '["author","genre","title"]'), 'every stored record is { title, author, genre } and nothing else');
  eq((await shared(page)).data.find(r => r.title === 'Holes').genre, 'Adventure', 'the first genre stored for a book (049\'s) is kept, though 033\'s class tags it otherwise');
  for (const p of [page, p33, p49]) ok(!p.__errs.length, 'across tools: no console error ' + p.__errs.join(' | '));
  ok(!page.__blocked.length, 'nothing offsite: ' + page.__blocked.join(' '));
}

/* ── 3. a corrupt stored value ─────────────────────────────────────────────── */
{
  const page = await newContext();
  for (const [url, save, list, own] of [[P027, SAVE_027, 'bookTitleList', []], [P033, SAVE_033, 'bookDatalist', ['Hatchet', 'Holes']], [P049, SAVE_049, 'bookTitleList', []]]) {
    await seed(page, url, { ...save, [KEY]: 'not json {' });
    eq(await options(page, list), own, `corrupt list: ${url.split('/').pop()} loads and offers only its own titles`);
    eq(await page.evaluate(k => localStorage.getItem(k), KEY), 'not json {', `corrupt list: ${url.split('/').pop()} leaves it on disk`);
  }
  await seed(page, P027, { ...SAVE_027, [KEY]: JSON.stringify({ v: 1, data: { nope: 1 } }) });
  await commit(page, '#bookTitle', 'Number the Stars');
  eq(await sharedTitles(page), ['Number the Stars'], 'corrupt list: the next add replaces it');
  ok(!page.__errs.length, 'corrupt list: no console error ' + page.__errs.join(' | '));
}

/* ── 4. size: the title field, its label and a filled genre stay inside the card ── */
async function boxesInside(page, url, sels, size) {
  const r = await page.evaluate(({ sels }) => {
    const out = [];
    const rect = el => { const b = el.getBoundingClientRect(); return { l: b.left, t: b.top, r: b.right, b: b.bottom, w: b.width, h: b.height }; };
    const boxes = sels.map(s => { const el = document.querySelector(s); return { s, el, b: el ? rect(el) : null, card: el ? rect(el.closest('.card')) : null }; });
    for (const x of boxes) {
      if (!x.b) { out.push(x.s + ' missing'); continue; }
      if (x.b.w <= 0 || x.b.h <= 0) out.push(x.s + ' has no size');
      const c = x.card;
      if (x.b.l < c.l - 0.5 || x.b.r > c.r + 0.5 || x.b.t < c.t - 0.5 || x.b.b > c.b + 0.5) out.push(`${x.s} outside its card ${JSON.stringify(x.b)} vs ${JSON.stringify(c)}`);
    }
    for (let i = 0; i < boxes.length; i++) for (let j = i + 1; j < boxes.length; j++) {
      const a = boxes[i].b, b = boxes[j].b;
      if (!a || !b) continue;
      if (a.l < b.r - 0.5 && b.l < a.r - 0.5 && a.t < b.b - 0.5 && b.t < a.b - 0.5) out.push(`${boxes[i].s} overlaps ${boxes[j].s}`);
    }
    // a text field's own text: the label's text fits in the label's box
    for (const x of boxes) if (x.el && x.el.tagName === 'LABEL' && x.el.scrollWidth > x.el.clientWidth + 1) out.push(x.s + ' text wider than its box');
    return out;
  }, { sels });
  ok(!r.length, `${url.split('/').pop()} at ${size.width}x${size.height}: ${r.join('; ') || 'inside, no overlap'}`);
}
{
  for (const size of [{ width: 1280, height: 720 }, { width: 1920, height: 1080 }, { width: 1024, height: 768 }]) {
    const page = await newContext(size);
    await seed(page, P027, { ...SAVE_027, [KEY]: JSON.stringify({ v: 1, data: [{ title: 'The Watsons Go to Birmingham—1963', author: 'Christopher Paul Curtis', genre: 'Historical fiction' }] }) });
    await boxesInside(page, P027, ['label[for="bookTitle"]', '#bookTitle', 'label[for="projectName"]', '#projectName'], size);
    await seed(page, P033, { ...SAVE_033, [KEY]: JSON.stringify({ v: 1, data: [{ title: 'The Watsons Go to Birmingham—1963', author: 'Christopher Paul Curtis', genre: 'Historical fiction' }] }) });
    await page.click('#studentList button:has-text("Ada Okonkwo")');
    await settle(page, 250);
    await commit(page, '#entryBook', 'The Watsons Go to Birmingham—1963');
    eq(await page.inputValue('#entryGenre'), 'Historical fiction', `033 at ${size.width}: the long title fills its genre`);
    await boxesInside(page, P033, ['label[for="entryBook"]', '#entryBook', 'label[for="entryGenre"]', '#entryGenre', 'label[for="entryPages"]', '#entryPages'], size);
    await seed(page, P049, { ...SAVE_049, [KEY]: JSON.stringify({ v: 1, data: [{ title: 'The Watsons Go to Birmingham—1963', author: 'Christopher Paul Curtis', genre: 'Historical fiction' }] }) });
    await commit(page, '#newTitle', 'The Watsons Go to Birmingham—1963');
    eq(await page.inputValue('#newAuthor'), 'Christopher Paul Curtis', `049 at ${size.width}: the long title fills its author`);
    await boxesInside(page, P049, ['label[for="newTitle"]', '#newTitle', 'label[for="newAuthor"]', '#newAuthor', 'label[for="newGenre"]', '#newGenre'], size);
    ok(!page.__errs.length, `size ${size.width}: no console error ` + page.__errs.join(' | '));
  }
  const phone = await newContext({ width: 360, height: 640 });
  for (const [url, save] of [[P027, SAVE_027], [P033, SAVE_033], [P049, SAVE_049]]) {
    await seed(phone, url, { ...save, [KEY]: JSON.stringify({ v: 1, data: [{ title: 'The Watsons Go to Birmingham—1963', author: 'Christopher Paul Curtis', genre: 'Historical fiction' }] }) });
    const w = await phone.evaluate(() => ({ sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth }));
    ok(w.sw <= w.cw, `${url.split('/').pop()} at 360 px: no sideways scroll (${w.sw} <= ${w.cw})`);
  }
}

for (const p of pages) { try { await p.context().close(); } catch { /* already closed */ } }
await browser.close();
server.close();
console.log(`book-titles-smoke: ${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
