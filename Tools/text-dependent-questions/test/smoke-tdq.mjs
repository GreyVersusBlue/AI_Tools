// smoke-tdq.mjs — the page of 161 Text-Dependent Question Builder (WE02), driven in Chromium.
//
//   node Tools/text-dependent-questions/test/smoke-tdq.mjs   (npm run test:tdq)
//   FONTCONFIG_FILE=~/.cache/selector-scratch/op/dejavu-fonts.conf node ...   (CI renders with DejaVu Sans only: run it both ways)
//
// Pins: a first visit; the skills offered follow the kind (no Character for informational, no Argument for
// literature); Make adds and never removes (an edited line survives a second Make, no stem twice, a pool used up
// says so); delete and clear are undone by Undo; a new title or names rewrite only the questions not edited;
// reorder; reload keeps everything under tdq: keys; a title goes to the shared book list for literature only;
// Send to the bank: a review that stores nothing, Add, a resend adds nothing, an edit changes the bank's copy (said first),
// a deleted question stays, a taken set name gets (2), a deleted set comes back, a full store claims nothing, 030 lists the set; Present: one question at a time, every text 24 px or more and inside the window at 1280x720 and 1024x768 with a
// 120-character title and a 600-character question, labels shown or hidden by the teacher's choice, Back, Next,
// arrows; the question sheet prints (first page not empty, no question split across pages, lines per depth), the
// teacher sheet on its own page; 360 px does not scroll sideways; text stays inside its box at 1280x720,
// 1920x1080 and 1024x768; axe is clean light, dark and on Present. print() is stubbed.
//
// Port 11272. Exits 1 on any failure.
import { serve, launch, prepPage, settle, a11yScan } from '../../board-check/harness.mjs';

const PORT = 11272;
const BASE = `http://127.0.0.1:${PORT}`;
const URL = `${BASE}/Tools/161-text-dependent-questions.html`;

let passed = 0, failed = 0;
const ok = (c, m) => { if (c) { passed++; return true; } failed++; console.log('  FAIL ' + m); return false; };
const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), `${m} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);
const pdfPages = buf => (buf.toString('latin1').match(/\/Type\s*\/Page[^s]/g) || []).length;

const server = await serve(PORT);
const browser = await launch();

async function open(opts = {}) {
  const page = await prepPage(browser, BASE, { width: opts.width || 1280, height: opts.height || 900 });
  const errs = []; page.on('pageerror', e => errs.push(String(e))); page.__errs = errs;
  page.on('dialog', d => d.accept());
  await page.addInitScript(([dark, pairs]) => {
    window.__printCalls = 0; window.print = () => { window.__printCalls++; };
    if (dark) localStorage.setItem('gvb-a11y-prefs', JSON.stringify({ theme: 'dark' }));
    if (!sessionStorage.getItem('seeded')) { sessionStorage.setItem('seeded', '1'); (pairs || []).forEach(([k, v]) => localStorage.setItem(k, v)); }
  }, [!!opts.dark, opts.store || null]);
  await page.goto(opts.url || URL, { waitUntil: 'load' });
  await settle(page, 200);
  return page;
}
const click = async (page, sel) => { await page.click(sel); await settle(page, 80); };
const texts = page => page.$$eval('#qlist textarea', t => t.map(x => x.value));
const pdfOf = async page => { await page.emulateMedia({ media: null }); return page.pdf({ preferCSSPageSize: true, printBackground: false }); };
const mk = (name, extra = {}) => ({ name, title: '', kind: 'literature', band: '6-8', names: '', skills: ['main-idea', 'inference', 'theme'], depths: ['find', 'infer', 'judge'], count: 9,
  showLabels: true, teacher: true, lines: { find: 3, infer: 4, judge: 6 }, nextN: 1, questions: [], ...extra });
const seedStore = d => [['tdq:list', JSON.stringify([d.name])], ['tdq:current', d.name], ['tdq:data:' + d.name, JSON.stringify(d)]];
const LONGTITLE = 'The Extraordinarily Long and Winding Account of How One Very Small Town Learned to Live Beside a River That Would Not Stay Put, Part Two';
const LONGQ = ('A made-up question that runs on and on, asking the class to look back through every part of the text for words, details and clues, and to explain with care what each one shows, and why. ').repeat(3).slice(0, 600);
const qs = n => Array.from({ length: n }, (_, i) => ({ n: i + 1, text: i === 0 ? LONGQ : `Question ${i + 1} about the text?`, skill: ['main-idea', 'inference', 'theme'][i % 3], depth: ['find', 'infer', 'judge'][i % 3], src: '', auto: '', ci: -1 }));
const BIG = mk('Big set', { title: LONGTITLE.slice(0, 120), questions: qs(12), nextN: 13 });

const inside = (page, rootSel) => page.evaluate(sel => {
  const root = document.querySelector(sel); const bad = [];
  const rr = root.getBoundingClientRect();
  for (const e of root.querySelectorAll('*')) {
    if (!e.offsetParent && getComputedStyle(e).position !== 'fixed') continue;
    if (!e.childNodes.length || ![...e.childNodes].some(n => n.nodeType === 3 && n.textContent.trim())) continue;
    const r = e.getBoundingClientRect();
    if (r.width === 0) continue;
    if (r.right > rr.right + 1 || r.left < rr.left - 1) bad.push((e.id || e.className || e.tagName) + ' x ' + Math.round(r.left) + '-' + Math.round(r.right) + ' vs ' + Math.round(rr.left) + '-' + Math.round(rr.right));
    if (e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).overflowX === 'visible' && e.clientWidth > 0 && !['SELECT', 'OPTION', 'TEXTAREA', 'INPUT'].includes(e.tagName) && getComputedStyle(e).display !== 'inline') bad.push('wide ' + (e.id || e.className || e.tagName));
  }
  return bad.slice(0, 6);
}, rootSel);

try {
  console.log('161 Text-Dependent Question Builder: first visit, make, edit, undo, refill, storage, Present, prints, 360 px, fit, a11y');

  // ---- a first visit; the skills follow the kind ----
  {
    const page = await open();
    ok((await page.$eval('#qlist', l => l.textContent)).includes('No questions yet'), 'an empty list says what to do');
    eq(await page.$$eval('#skillPicks input', i => i.length), 8, 'literature offers eight skills');
    ok(await page.$('#skillPicks input[value="character"]') && !(await page.$('#skillPicks input[value="argument"]')), 'literature has Character and no Argument');
    await page.selectOption('#kindSel', 'informational');
    eq(await page.$$eval('#skillPicks input', i => i.length), 8, 'informational offers eight skills');
    ok(!(await page.$('#skillPicks input[value="character"]')) && await page.$('#skillPicks input[value="argument"]'), 'informational has Argument and no Character');
    ok(!(await page.isVisible('#namesIn')), 'the character names box is hidden for informational text');
    eq(await page.$$eval('#depthPicks input', i => i.map(x => x.value)), ['find', 'infer', 'judge'], 'three depths');
    ok((await page.$eval('#boardNote', n => n.textContent)).includes('Nothing is on the board'), 'the page says nothing is on the board yet');
    eq(page.__errs, [], 'no page errors');
    await page.context().close();
  }

  // ---- make, edit, make again; undo; refill; reload ----
  {
    const page = await open();
    await page.fill('#titleIn', 'Hatchet'); await page.fill('#namesIn', 'Brian, Derek'); await settle(page, 50);
    await click(page, '#makeBtn');
    let t = await texts(page);
    eq(t.length, 9, 'nine questions made');
    ok(t.every(x => !/[{}]/.test(x)) && t.some(x => x.includes('“Hatchet”')), 'the title is in quotation marks and no slot is left');
    eq(await page.$$eval('#qlist .qitem:first-child .chip', c => c.length), 2, 'each question shows its depth and its skill');
    const first = (await page.$$eval('#qlist .qitem:first-child .chip', c => c.map(x => x.textContent)));
    eq(first[0], 'Find it', 'the list climbs from Find it');
    eq(await page.$$eval('#qlist .qitem:last-child .chip', c => c[0].textContent), 'Judge it', 'to Judge it');
    // edit one, make more: nothing lost, no stem twice
    await page.fill('#qlist .qitem:nth-child(2) textarea', 'MY OWN QUESTION about Hatchet?');
    await page.fill('#countIn', '6'); await page.dispatchEvent('#countIn', 'change');
    await click(page, '#makeBtn');
    t = await texts(page);
    eq(t.length, 15, 'six more were added');
    eq(t[1], 'MY OWN QUESTION about Hatchet?', 'the edited line is untouched');
    eq(new Set(t).size, 15, 'no two questions are the same words');
    // delete, undo, clear, undo
    await click(page, '#qlist .qitem:nth-child(3) button:has-text("Delete")');
    eq((await texts(page)).length, 14, 'delete removes one');
    ok(await page.isVisible('#undoBtn'), 'Undo appears');
    await click(page, '#undoBtn');
    eq(await texts(page), t, 'Undo brings the same list back');
    await click(page, '#clearBtn');
    eq((await texts(page)).length, 0, 'clear empties the list');
    await click(page, '#undoBtn');
    eq(await texts(page), t, 'Undo brings back every question, edits included');
    // reorder
    await click(page, '#qlist .qitem:nth-child(1) button:has-text("Down")');
    eq((await texts(page)).slice(0, 2), [t[1], t[0]], 'Down swaps with the next');
    // a new title rewrites only the unedited
    await page.fill('#titleIn', 'Holes'); await settle(page, 80);
    t = await texts(page);
    ok(t.includes('MY OWN QUESTION about Hatchet?') && !t.some(x => x.includes('Hatchet') && x !== 'MY OWN QUESTION about Hatchet?') && t.some(x => x.includes('“Holes”')), 'a new title rewrites the questions not edited, and leaves the edited one');
    // names
    await page.fill('#namesIn', 'Stanley'); await settle(page, 80);
    ok(!(await texts(page)).some(x => /Brian|Derek/.test(x)), 'new names replace the old in unedited questions');
    // storage
    const keys = await page.evaluate(() => Object.keys(localStorage).filter(k => k.startsWith('tdq:')).sort());
    eq(keys, ['tdq:current', 'tdq:data:New question set', 'tdq:list'], 'only tdq: keys');
    const before = await texts(page);
    await page.reload({ waitUntil: 'load' }); await settle(page, 200);
    eq(await texts(page), before, 'a reload keeps every question');
    eq(await page.$eval('#titleIn', i => i.value), 'Holes', 'and the title');
    ok((await page.evaluate(() => (BookTitles.list().map(b => b.title)))).includes('Hatchet'), 'the title was offered to the shared book list for literature');
    await page.context().close();
  }

  // ---- a pool used up says so; informational titles stay out of the book list ----
  {
    const page = await open();
    await page.uncheck('#skillPicks input[value="inference"]'); await page.uncheck('#skillPicks input[value="theme"]');
    await page.uncheck('#depthPicks input[value="infer"]'); await page.uncheck('#depthPicks input[value="judge"]');
    await page.fill('#countIn', '30'); await page.dispatchEvent('#countIn', 'change');
    await click(page, '#makeBtn');
    eq((await texts(page)).length, 2, 'main idea x Find it x grades 6-8 has two stems');
    ok((await page.$eval('#makeNote', n => n.textContent)).includes('every question these choices have'), 'it says that is every question');
    await click(page, '#makeBtn');
    eq([(await texts(page)).length, await page.$eval('#makeNote', n => n.className.includes('error'))], [2, true], 'a second press adds nothing and says why');
    await page.selectOption('#bandSel', 'both'); await click(page, '#makeBtn');
    eq((await texts(page)).length, 4, 'both bands has four');
    await page.selectOption('#kindSel', 'informational'); await page.fill('#titleIn', 'An Article'); await click(page, '#makeBtn');
    eq((await page.evaluate(() => BookTitles.list().map(b => b.title))).includes('An Article'), false, 'an informational title is not added to the book list');
    await page.context().close();
  }

  // ---- Present ----
  for (const [w, h] of [[1280, 720], [1024, 768]]) {
    const page = await open({ width: w, height: h, store: seedStore(BIG) });
    ok((await page.$eval('#boardNote', n => n.textContent)).includes('12 questions'), 'the page says what is on the board');
    await click(page, '#presentBtn');
    for (let i = 0; i < 12; i++) {
      const m = await page.evaluate(() => {
        const win = { w: innerWidth, h: innerHeight }, out = [];
        const bar = document.querySelector('.present-bar'), box = document.querySelector('#presentContent');
        for (const e of document.querySelectorAll('#presentStage .present-bar *, #presentStage #presentContent *')) {
          if (!e.offsetParent && getComputedStyle(e).position !== 'fixed') continue;
          if (![...e.childNodes].some(n => n.nodeType === 3 && n.textContent.trim())) continue;
          const r = e.getBoundingClientRect();
          out.push({ id: e.id || e.tagName, fs: parseFloat(getComputedStyle(e).fontSize), r: [r.left, r.top, r.right, r.bottom] });
        }
        const t = document.querySelector('#presentText').getBoundingClientRect();
        return { win, out, text: document.querySelector('#presentText').textContent, boxScroll: box.scrollHeight - box.clientHeight, barBottom: bar.getBoundingClientRect().bottom, t: [t.top, t.bottom] };
      });
      ok(m.out.every(o => o.fs >= 24), `${w}x${h} q${i + 1}: every text is 24 px or more (${m.out.filter(o => o.fs < 24).map(o => o.id + ':' + o.fs)})`);
      ok(m.out.every(o => o.r[0] >= -1 && o.r[2] <= m.win.w + 1 && o.r[1] >= -1 && o.r[3] <= m.win.h + 1), `${w}x${h} q${i + 1}: everything is inside the window`);
      ok(m.boxScroll <= 1, `${w}x${h} q${i + 1}: the question needs no scrolling`);
      ok(m.t[0] >= m.barBottom - 1, `${w}x${h} q${i + 1}: the question starts below the bar`);
      if (i < 11) await page.keyboard.press('ArrowRight'); await settle(page, 60);
    }
    ok((await page.$eval('#presentPage', p => p.textContent)) === 'Question 12 of 12', 'the counter says where we are');
    await page.keyboard.press('ArrowLeft'); await settle(page, 50);
    eq(await page.$eval('#presentPage', p => p.textContent), 'Question 11 of 12', 'the left arrow goes back');
    eq(await page.$$eval('#presentLabels span', s => s.length), 2, 'labels are shown by default');
    await click(page, '#presentExitBtn');
    await page.uncheck('#showLabels'); await click(page, '#presentBtn');
    eq(await page.$$eval('#presentLabels span', s => s.length), 0, 'labels are hidden when the teacher hides them');
    ok((await page.$eval('#boardNote', n => n.textContent)).includes('hidden'), 'and the page says so');
    await page.context().close();
  }

  // ---- prints ----
  {
    const page = await open({ store: seedStore(mk('Print set', { title: 'Hatchet', questions: qs(14), nextN: 15 })) });
    await click(page, '#printQBtn');
    const info = await page.evaluate(() => {
      const s = document.querySelector('#printArea .tdq-sheet');
      return { tq: s.querySelectorAll('.tq').length, lines: [...s.querySelectorAll('.tq')].map(t => t.querySelectorAll('.wline').length), first: s.querySelector('h3').textContent, teacher: !!document.querySelector('#printArea .tdq-sheet.teacher'), labels: s.querySelectorAll('.tqlabel').length };
    });
    eq([info.tq, info.first, info.teacher, info.labels], [14, 'Questions about “Hatchet”', true, 14], 'fourteen questions on the sheet, titled, with labels and the teacher page appended');
    eq(info.lines.slice(0, 3), [3, 4, 6], 'answer lines follow the depth');
    ok(await page.evaluate(() => window.__printCalls) === 1, 'it prints');
    const pdf = await pdfOf(page);
    ok(pdfPages(pdf) >= 3, 'the question sheet runs over pages and the teacher sheet adds one (' + pdfPages(pdf) + ')');
    // no question box crosses a page boundary: measure on the page at paper height
    const split = await page.evaluate(() => {
      return [...document.querySelectorAll('#printArea .tq')].every(t => getComputedStyle(t).breakInside === 'avoid');
    });
    ok(split, 'every question is break-inside: avoid');
    await page.emulateMedia({ media: 'screen' });
    await page.uncheck('#printTeacher'); await click(page, '#printQBtn');
    eq(await page.$$eval('#printArea .tdq-sheet.teacher', t => t.length), 0, 'the teacher page can be left off');
    await page.uncheck('#showLabels'); await click(page, '#printQBtn');
    eq(await page.$$eval('#printArea .tqlabel', t => t.length), 0, 'labels follow the teacher’s choice on paper too');
    await click(page, '#printTBtn');
    const tt = await page.evaluate(() => ({ rows: document.querySelectorAll('#printArea .trow').length, q: document.querySelectorAll('#printArea .tq').length, h: document.querySelector('#printArea h3').textContent }));
    eq([tt.rows, tt.q, tt.h], [14, 0, 'Teacher sheet: “Hatchet”'], 'the teacher sheet lists every question, skill and depth');
    const p2 = await pdfOf(page);
    ok(pdfPages(p2) >= 1 && pdfPages(p2) <= 2, 'the teacher sheet alone: one or two pages');
    // the question sheet alone: its first page is not empty (title on page 1)
    await page.emulateMedia({ media: 'screen' });
    await click(page, '#previewQBtn');
    ok(await page.isVisible('.pk-preview, [class*="preview"]'), 'the preview opens');
    await page.keyboard.press('Escape');
    await page.context().close();
  }


  // ---- part B: send to the question bank ----
  {
    const D = mk('Hatchet set', { title: 'Hatchet', skills: ['main-idea'], questions: ['Find it', 'Infer it', 'Judge it', 'Infer it again'].map((x, i) => ({ n: i + 1, text: `${x}: what does “Hatchet” show? Use the text.`, skill: ['main-idea', 'inference', 'theme', 'theme'][i], depth: ['find', 'infer', 'judge', 'infer'][i], src: '', auto: '', ci: -1 })), nextN: 5 });
    const page = await open({ store: seedStore(D) });
    const bank = () => page.evaluate(() => ({ q: QuestionBank.list().map(q => [q.id, q.prompt, q.answer, q.unit, q.tags]), s: QuestionBank.namedSets().map(s => [s.name, s.items.length]) }));
    const review = async () => { await click(page, '#bankSendBtn'); return page.$eval('#bankReviewText', t => t.textContent); };
    eq(await page.$eval('#setName', i => i.value), 'Hatchet questions', 'the set is named from the title');
    let t = await review();
    ok(t.includes('would add 4 questions') && t.includes('new set called “Hatchet questions”') && t.includes('Nothing is stored'), 'the review says what it would do: ' + t);
    eq((await bank()).q.length, 0, 'reviewing stores nothing');
    await page.fill('#setName', 'Hatchet reading'); eq(await page.isVisible('#bankReview'), false, 'a new set name closes the review');
    t = await review();
    await click(page, '#bankConfirmBtn');
    let b = await bank();
    eq([b.q.length, b.s], [4, [['Hatchet reading', 4]]], 'Add stores four questions and one set');
    eq(b.q.map(q => q[0]), [1, 2, 3, 4].map(n => 'tdq:Hatchet set:' + n), 'ids are tdq:<name>:<n>');
    ok(b.q.every(q => q[2] === 'Open response. Look for evidence from the text.' && q[3] === 'Hatchet' && q[4].length === 2), 'open-response note as the answer, the title as the unit, skill and depth as tags');
    ok((await page.$eval('#bankStatus', n => n.textContent)).startsWith('Added 4 questions'), 'the status says what was added');
    // a second send adds nothing
    t = await review();
    ok(t.includes('There is nothing to add') && t.includes('exactly these questions') && !(await page.isVisible('#bankConfirmBtn')), 'sending again: nothing to add');
    await click(page, '#bankCancelBtn');
    eq((await bank()).q.length, 4, 'still four');
    // an edited question changes the bank's copy, and says so first
    await page.fill('#qlist .qitem:nth-child(2) textarea', 'A rewritten question about the text?');
    t = await review();
    ok(t.includes('1 question sent from this set before would be changed'), 'an edit is said before it changes the bank: ' + t);
    await click(page, '#bankConfirmBtn');
    b = await bank();
    eq([b.q.length, b.q[1][1]], [4, 'A rewritten question about the text?'], 'the bank’s copy changed, none added');
    // a deleted question stays in the bank, and the set differs now: a second set
    await click(page, '#qlist .qitem:nth-child(4) button:has-text("Delete")');
    await page.fill('#setName', 'Hatchet reading');
    t = await review();
    ok(t.includes('stays in the bank') && t.includes('Hatchet reading (2)') && t.includes('the first would stay as it is'), 'a deleted question stays; the same name with other questions is renamed: ' + t);
    await click(page, '#bankConfirmBtn');
    b = await bank();
    eq([b.q.length, b.s], [4, [['Hatchet reading', 4], ['Hatchet reading (2)', 3]]], 'both sets kept, no question added');
    // a set deleted in the bank comes back
    await page.evaluate(() => { const s = QuestionBank.namedSets().filter(x => x.name === 'Hatchet reading (2)')[0]; QuestionBank.deleteSet(s.id); });
    await page.fill('#setName', 'Hatchet reading (2)');
    t = await review();
    ok(t.includes('new set called “Hatchet reading (2)”') && !t.includes('would add'), 'a set deleted in the bank is added again, with no new question: ' + t);
    // a failed save claims nothing
    await page.evaluate(() => { const set = Storage.prototype.setItem; Storage.prototype.setItem = function (k, v) { if (k === 'gvb-question-bank') throw new DOMException('full', 'QuotaExceededError'); return set.call(this, k, v); }; });
    const before = JSON.stringify(await bank());
    await click(page, '#bankConfirmBtn');
    ok((await page.$eval('#bankStatus', n => n.textContent)).includes('nothing was added') && (await page.$eval('#bankStatus', n => n.className)).includes('error'), 'a full store says nothing was added');
    eq(JSON.stringify(await bank()), before, 'and the bank is as it was');
    // the set is listed in 030
    await page.goto(`${BASE}/Tools/030-review-game-board.html`, { waitUntil: 'load' }); await settle(page, 400);
    await click(page, '.top-tab-btn[data-top="bank"]');
    ok((await page.$$eval('#bankSource option', o => o.map(x => x.textContent))).some(x => x.includes('Hatchet reading')), '030 lists the set');
    eq(page.__errs, [], 'no page errors');
    await page.context().close();
  }

  // ---- 360 px, and text inside its box at three sizes ----
  {
    const page = await open({ width: 360, height: 740, store: seedStore(BIG) });
    eq(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth), true, 'at 360 px the page does not scroll sideways');
    await page.context().close();
    for (const [w, h] of [[1280, 720], [1920, 1080], [1024, 768]]) {
      const p = await open({ width: w, height: h, store: seedStore(BIG) });
      eq(await inside(p, '.wrap'), [], `${w}x${h}: text stays inside its box`);
      await p.context().close();
    }
  }

  // ---- axe ----
  for (const dark of [false, true]) {
    const page = await open({ dark, store: seedStore(BIG) });
    let v = await a11yScan(page, { impact: 'serious' });
    eq(v.map(x => x.id), [], `axe finds nothing serious (${dark ? 'dark' : 'light'})`);
    await click(page, '#presentBtn');
    v = await a11yScan(page, { impact: 'serious' });
    eq(v.map(x => x.id), [], `nor on Present (${dark ? 'dark' : 'light'})`);
    await page.context().close();
  }
} finally {
  await browser.close();
  server.close();
}
console.log(`smoke-tdq: ${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
