// smoke-question-sets.mjs — 054's saved question sets, driven in a real page.
//
//   node Tools/current-events-discussion-guide-generator/test/smoke-question-sets.mjs
//
// The six built-in guiding questions used to be the only list. A teacher can
// now save the questions a guide asks as a named set (kept on this device under
// one key, in no guide and no share link), swap a set in on another guide,
// add one to what a guide already asks, go back to the six, and delete a set.
// What is held down: what a saved set contains, what Use / Add / built-in do to
// the ticks and the guide's own questions, what prints (set questions are
// escaped), the confirmations, a set surviving a reload, a set staying out of a
// share link, a damaged store, a full browser store, 360 px and axe. Since H11
// also the five read-only starter sets, the projected questions (one per
// screen, arrow keys, Escape) and the projected fact-or-opinion sort. Every name
// and question here is invented. Exits 1 on any failure.
import { serve, launch, prepPage, settle, a11yScan } from '../../board-check/harness.mjs';

const PORT = 8645;
const BASE = `http://127.0.0.1:${PORT}`;
const URL_PAGE = BASE + '/Tools/054-current-events-discussion-guide-generator.html';
const KEY = 'cedg_qsets_v1';
// H11: the six built-ins, then the five read-only starter sets, then the teacher's own.
const HEAD = ['The six built-in questions', 'Point of view and bias (starter)', 'Cause and effect (starter)',
  'Government and civic action (starter)', 'Economics in the news (starter)', 'Geography and place (starter)'];
const FIRST_SAVED = HEAD.length;

let passed = 0, failed = 0;
const ok = (c, l) => { if (c) passed++; else { failed++; console.log('  FAIL ' + l); } };
const eq = (a, b, l) => ok(JSON.stringify(a) === JSON.stringify(b), `${l} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);

const server = await serve(PORT);
const browser = await launch();
console.log('Current Events Discussion Guide — saved question sets');

let answers = [];            // prompt / confirm answers, in order; a confirm with none left says yes
const asked = [];
async function open(width = 1300, store) {
  const page = await prepPage(browser, BASE, { width, height: 1100 });
  page.__errs = [];
  page.on('pageerror', e => page.__errs.push(String(e)));
  page.on('dialog', async d => {
    asked.push(d.type() + ':' + d.message());
    const a = answers.length ? answers.shift() : (d.type() === 'confirm' ? true : '');
    if (a === false || a === null) await d.dismiss(); else await d.accept(typeof a === 'string' ? a : undefined);
  });
  if (store) await page.addInitScript(([k, v]) => { if (!localStorage.getItem(k)) localStorage.setItem(k, v); }, [KEY, store]);
  await page.goto(URL_PAGE, { waitUntil: 'networkidle' });
  await settle(page, 300);
  return page;
}
const stored = page => page.evaluate(k => JSON.parse(localStorage.getItem(k) || 'null'), KEY);
const ticks = page => page.$$eval('#presetQuestions input', cs => cs.map(c => c.checked));
const own = page => page.$$eval('#customQuestionsWrap input', is => is.map(i => i.value));
const note = page => page.$eval('#qsetNote', n => n.textContent);
const options = page => page.$$eval('#qsetSelect option', os => os.map(o => o.textContent));
async function addOwn(page, texts) {
  for (const t of texts) {
    await page.click('#addQuestionBtn');
    await page.fill('#customQuestionsWrap .q-row:last-child input', t);
  }
}
const printed = async page => {
  await page.evaluate(() => { window.print = () => {}; });
  await page.click('#printBtn');
  await settle(page, 200);
  return page.$$eval('#printArea .q-item', q => q.map(x => x.textContent));
};

{
  const page = await open();
  eq(await options(page), [...HEAD], 'before any set, the picker offers the six and the five starters');
  ok(await page.$eval('#qsetDeleteBtn', b => b.disabled), 'and the six cannot be deleted');
  eq(await ticks(page), [true, true, true, true, true, true], 'all six built-in questions are ticked');
  eq(await stored(page), null, 'nothing is stored for a teacher who never saves a set');

  // save: three of the six, plus two of her own
  await page.uncheck('#presetQuestions input[data-preset="0"]');
  await page.uncheck('#presetQuestions input[data-preset="1"]');
  await page.uncheck('#presetQuestions input[data-preset="2"]');
  await addOwn(page, ['Who is the author trying to convince?', 'What <b>evidence</b> is given?']);
  answers = ['  Persuasive   follow-up '];
  await page.click('#qsetSaveBtn');
  await settle(page, 150);
  let st = await stored(page);
  eq(st.v, 1, 'the bank is versioned');
  eq(st.sets.length, 1, 'one set is stored');
  eq(st.sets[0].name, 'Persuasive follow-up', 'its name is trimmed');
  eq(st.sets[0].questions, [
    'What’s one fact from the article that surprised you?',
    'Do you think this issue will still matter in five years? Why or why not?',
    'What’s one question you still have after reading this?',
    'Who is the author trying to convince?',
    'What <b>evidence</b> is given?'], 'the ticked built-ins (as plain text) then her own, nothing else');
  eq(await options(page), [...HEAD, 'Persuasive follow-up (5)'], 'the picker lists it with its size');
  eq(await page.$eval('#qsetSelect', s => s.selectedOptions[0].textContent), 'Persuasive follow-up (5)', '...and has it selected');
  ok(/Saved “Persuasive follow-up” with 5 questions/.test(await note(page)), 'the note says what was saved: ' + (await note(page)));
  ok(!JSON.stringify(st).includes('articleText'), 'the set holds no article');

  // refusals
  answers = [''];
  await page.click('#qsetSaveBtn');
  eq((await stored(page)).sets.length, 1, 'a blank name saves nothing');
  answers = ['persuasive FOLLOW-up', false];
  await page.click('#qsetSaveBtn');
  eq((await stored(page)).sets[0].questions.length, 5, 'a name that exists asks before replacing, and No leaves it');
  ok(asked.some(a => /already exists/.test(a)), 'the question was asked');

  // a fresh guide: use the set
  await page.reload({ waitUntil: 'networkidle' });
  await settle(page, 300);
  eq(await options(page), [...HEAD, 'Persuasive follow-up (5)'], 'the set is there after a reload');
  await page.selectOption('#qsetSelect', { index: FIRST_SAVED });
  ok(!(await page.$eval('#qsetDeleteBtn', b => b.disabled)), 'a saved set can be deleted');
  // the guide has the 5 own questions already from before the reload (guide persisted): use replaces them, asking first
  answers = [false];
  await page.click('#qsetUseBtn');
  eq((await own(page)).length, 2, 'Use, answered No, changes nothing');
  answers = [true];
  await page.click('#qsetUseBtn');
  await settle(page, 150);
  eq(await ticks(page), [false, false, false, false, false, false], 'Use unticks the six built-ins');
  eq((await own(page)).length, 5, 'and the set becomes the guide’s own questions');
  eq((await own(page))[4], 'What <b>evidence</b> is given?', 'as typed');
  ok(/now asks “Persuasive follow-up”/.test(await note(page)), 'the note says so');

  // what prints
  const q = await printed(page);
  eq(q.length, 5, 'five questions print');
  eq(q[4], 'What <b>evidence</b> is given?', 'a question with markup in it prints as text');
  eq(await page.$$eval('#printArea .q-item b', b => b.length), 0, '...never as markup');

  // back to the six
  await page.selectOption('#qsetSelect', 'builtin');
  answers = [true];
  await page.click('#qsetUseBtn');
  await settle(page, 150);
  eq(await ticks(page), [true, true, true, true, true, true], 'the six built-ins swap back in: all ticked');
  eq(await own(page), [], '...and her own list is cleared (after asking)');

  // add: appends only what is missing
  await page.selectOption('#qsetSelect', { index: FIRST_SAVED });
  await page.click('#qsetAddBtn');
  await settle(page, 150);
  eq((await own(page)).length, 2, 'Add puts in only the set\u2019s questions the guide did not already ask (5 minus 3 that match a ticked built-in)');
  ok(/Added 2 questions/.test(await note(page)), 'and counts them: ' + (await note(page)));
  await page.click('#qsetAddBtn');
  eq((await own(page)).length, 2, 'adding again adds nothing');
  ok(/already on this guide/.test(await note(page)), 'and says so');
  eq(await ticks(page), [true, true, true, true, true, true], 'Add leaves the ticks alone');

  // built-in 'add' re-ticks
  await page.uncheck('#presetQuestions input[data-preset="3"]');
  await page.selectOption('#qsetSelect', 'builtin');
  await page.click('#qsetAddBtn');
  eq(await ticks(page), [true, true, true, true, true, true], 'Add on the six ticks them all again');

  // delete
  await page.selectOption('#qsetSelect', { index: FIRST_SAVED });
  answers = [false];
  await page.click('#qsetDeleteBtn');
  eq((await stored(page)).sets.length, 1, 'Delete asks first, and No keeps it');
  answers = [true];
  await page.click('#qsetDeleteBtn');
  await settle(page, 150);
  eq((await stored(page)).sets.length, 0, 'Delete removes it');
  eq(await options(page), [...HEAD], 'and the picker drops it');
  eq((await own(page)).length, 2, 'a guide that used its questions keeps them');
  eq(page.__errs, [], 'no page errors');
  await page.context().close();
}

/* a set that a guide did not use is in no guide record (and so in no link or file made from one) */
{
  const page = await open(1300, JSON.stringify({ v: 1, sets: [{ id: 'a', name: 'Secret set name', questions: ['Hidden question text?'], ts: 1 }] }));
  const mem = await page.evaluate(() => Object.keys(localStorage).filter(k => /^cedg_guide_v1:/.test(k)).map(k => localStorage.getItem(k)).join('|'));
  ok(!mem.includes('Secret set name') && !mem.includes('Hidden question text'), 'a guide’s own record holds none of a set it did not use');
  eq(await options(page), [...HEAD, 'Secret set name (1)'], 'a stored set is offered');
  await page.context().close();
}

/* damaged and over-full stores */
{
  const page = await open(1300, '{"v":1,"sets":[null,{"name":"A","questions":[]},{"name":"Fine","questions":["Real question?",5]}]}');
  eq(await options(page), [...HEAD, 'Fine (1)'], 'a damaged store keeps what is readable');
  await page.context().close();
  const page2 = await open(1300, 'not json at all');
  eq(await options(page2), [...HEAD], 'an unreadable store is an empty bank, not an error');
  eq(page2.__errs, [], '...with no page error');
  await addOwn(page2, ['Q one?']);
  await page2.evaluate(() => { const o = Storage.prototype.setItem; Storage.prototype.setItem = function (k, v) { if (/cedg_qsets/.test(k)) throw new DOMException('full', 'QuotaExceededError'); return o.call(this, k, v); }; });
  answers = ['Will not fit'];
  await page2.click('#qsetSaveBtn');
  await settle(page2, 150);
  ok(/refused to save the set/.test(await note(page2)), 'a full browser store is said out loud: ' + (await note(page2)));
  eq(await options(page2), [...HEAD], '...and no set appears that was not kept');
  await page2.context().close();
}

/* nothing to save */
{
  const page = await open();
  for (let i = 0; i < 6; i++) await page.uncheck(`#presetQuestions input[data-preset="${i}"]`);
  await page.click('#qsetSaveBtn');
  ok(/nothing to save/.test(await note(page)), 'a guide asking nothing has nothing to save');
  await page.context().close();
}

/* H11: the five starter sets are read-only and "Use this set" copies one in */
{
  const page = await open();
  const starter = 'starter:point-of-view';
  await page.selectOption('#qsetSelect', starter);
  ok(await page.$eval('#qsetDeleteBtn', b => b.disabled), 'a starter set cannot be deleted');
  await page.click('#qsetUseBtn');
  await settle(page, 150);
  eq(await ticks(page), [false, false, false, false, false, false], 'Use on a starter unticks the six built-ins');
  const q = await own(page);
  eq(q.length, 6, 'and copies its six questions into the guide');
  eq(q[0], 'Whose voice do we hear most in this article? Whose do we not hear?', 'in order, as written');
  eq(await stored(page), null, 'using a starter stores no set');
  await page.click('#qsetDeleteBtn', { force: true });
  eq(await options(page), [...HEAD], 'a forced Delete on a starter changes nothing');
  for (const v of ['starter:cause-effect', 'starter:civics', 'starter:economics', 'starter:geography']) {
    await page.selectOption('#qsetSelect', v);
    answers = [true];
    await page.click('#qsetUseBtn');
    await settle(page, 100);
    eq((await own(page)).length, 6, v + ' copies six questions');
  }
  // a stored set that claims a starter's id is not mistaken for it
  await page.context().close();
  const page2 = await open(1300, JSON.stringify({ v: 1, sets: [{ id: 'starter:civics', name: 'Mine', questions: ['Mine?'], ts: 1 }] }));
  eq(await options(page2), [...HEAD, 'Mine (1)'], 'a stored set with a starter id is still listed');
  await page2.selectOption('#qsetSelect', { index: FIRST_SAVED });
  ok(!(await page2.$eval('#qsetDeleteBtn', b => b.disabled)), '...as the teacher’s own, deletable');
  eq(page.__errs.concat(page2.__errs), [], 'no page errors');
  await page2.context().close();
}

/* H11: "Project the questions" steps through a guide of six, one per screen */
{
  const page = await open(1920);
  await page.fill('#articleTitle', 'Town Votes on New Library');
  const stage = () => page.evaluate(() => {
    const s = document.getElementById('projStage');
    return { on: s.classList.contains('is-fullscreen'), hidden: s.hidden, count: document.getElementById('projCount').textContent,
      text: document.getElementById('projText').textContent, cap: document.getElementById('projCaption').textContent,
      sort: !document.getElementById('projSort').hidden, size: parseFloat(getComputedStyle(document.getElementById('projText')).fontSize) };
  });
  ok((await stage()).hidden, 'the stage is hidden until asked for');
  await page.click('#projectQuestionsBtn');
  await settle(page, 300);
  let s = await stage();
  ok(s.on && !s.hidden, 'Project the questions puts the stage up');
  eq([s.count, s.text, s.cap, s.sort], ['Question 1 of 6', 'What is the main idea of this article, in your own words?', 'Town Votes on New Library', false],
    'question 1 of 6, the headline as the caption, no sort buttons');
  ok(s.size >= 48, 'the question is at least 3rem (' + s.size + 'px)');
  await page.keyboard.press('ArrowRight');
  eq((await stage()).count, 'Question 2 of 6', 'Right moves on');
  await page.keyboard.press(' ');
  eq((await stage()).count, 'Question 3 of 6', 'Space moves on');
  await page.keyboard.press('ArrowLeft');
  s = await stage();
  eq([s.count, s.text], ['Question 2 of 6', 'Who is most affected by what’s described in this article, and how?'], 'Left goes back, entities shown as characters');
  for (let i = 0; i < 8; i++) await page.keyboard.press('ArrowRight');
  eq((await stage()).count, 'Question 6 of 6', 'it stops at the last question');
  ok(await page.$eval('#projNextBtn', b => b.disabled), 'and Next is off there');
  const v = await a11yScan(page);
  eq(v.map(x => x.id), [], 'no serious axe violations on the stage');
  await page.keyboard.press('Escape');
  await settle(page, 400);
  s = await stage();
  ok(!s.on && s.hidden, 'Escape takes the stage down');
  // a guide with no questions has nothing to project
  for (let i = 0; i < 6; i++) await page.uncheck(`#presetQuestions input[data-preset="${i}"]`);
  await page.click('#projectQuestionsBtn');
  await settle(page, 200);
  ok((await stage()).hidden && /nothing to project/.test(await note(page)), 'no questions: nothing projects, and the note says why');
  eq(page.__errs, [], 'no page errors');
  await page.context().close();
}

/* H11: the fact-or-opinion sort */
{
  const page = await open(1300);
  const ART = 'The council voted 5 to 2 on Tuesday to close the Fifth Street lot. ' +
    'Mayor Ana Ruiz said it was the best decision the town has made. ' +
    'Shop owners think the plan is unfair to them and to their customers. ' +
    'The lot has twenty spaces.';
  await page.fill('#articleTitle', 'Council Closes Lot');
  await page.fill('#articleText', ART);
  ok(await page.$eval('#sortList', l => l.hidden), 'the sentence list waits to be asked for');
  await page.click('#sortProjectBtn');
  ok(/Tick at least one/.test(await page.$eval('#sortNote', n => n.textContent)), 'projecting with nothing ticked says why');
  await page.click('#sortFindBtn');
  await settle(page, 150);
  const rows = () => page.$$eval('#sortList .sort-row', rs => rs.map(r => ({
    text: r.querySelector('label').childNodes[0].textContent,
    hints: [...r.querySelectorAll('.sort-hint')].map(h => h.textContent),
    note: (r.querySelector('.sort-hint-note') || {}).textContent || '',
    checked: r.querySelector('.sort-chk').checked, tagOff: r.querySelector('.sort-tag').disabled })));
  let r = await rows();
  eq(r.length, 4, 'every sentence of the article is offered');
  eq(r[0].hints, ['checkable: 5, 2, Tuesday, Fifth Street'], 'a sentence with numbers, a day and a name is hinted checkable');
  eq(r[1].hints, ['checkable: Ana Ruiz', 'opinion words: best'], 'a sentence can carry both hints');
  eq(r[2].hints, ['opinion words: unfair'], 'opinion words are named');
  eq(r[3].hints, ['checkable: twenty'], 'a spelled-out number is checkable');
  ok(r.every(x => x.note === 'suggestion, you decide'), 'every hint is labelled a suggestion');
  ok(r.every(x => !x.checked && x.tagOff), 'nothing is ticked or tagged for the teacher');
  await page.check('#sortChk-1');
  await page.selectOption('#sortTag-1', 'Opinion');
  await page.check('#sortChk-0');
  await page.selectOption('#sortTag-0', 'Fact');
  await page.check('#sortChk-3');
  const g = await page.evaluate(() => JSON.parse(localStorage.getItem('cedg_guide_v1:' + localStorage.getItem('cedg_current_v1'))));
  eq(g.sortPicks.map(p => [p.tag, p.article, p.text.slice(0, 12)]), [['Fact', 'A', 'The council '], ['Opinion', 'A', 'Mayor Ana Ru'], ['', 'A', 'The lot has ']],
    'the ticks are kept on the guide in article order, each with the teacher’s tag');
  ok(/3 of 10 ticked\. Set your own tag/.test(await page.$eval('#sortNote', n => n.textContent)), 'the note counts and reminds about tags');

  // the projected sort
  await page.click('#sortProjectBtn');
  await settle(page, 300);
  const st = () => page.evaluate(() => ({
    count: document.getElementById('projCount').textContent, text: document.getElementById('projText').textContent,
    sort: !document.getElementById('projSort').hidden, line: document.getElementById('projRevealLine').hidden ? null : document.getElementById('projRevealLine').textContent,
    pressed: [...document.querySelectorAll('#projSort .sort-choice')].filter(b => b.getAttribute('aria-pressed') === 'true').map(b => b.textContent),
    answer: [...document.querySelectorAll('#projSort .is-answer')].map(b => b.textContent) }));
  let s = await st();
  eq([s.count, s.sort, s.line], ['Sentence 1 of 3', true, null], 'one sentence at a time, three buttons, answer hidden');
  ok(s.text.startsWith('“The council voted'), 'the sentence is quoted');
  await page.click('#projSort [data-choice="Opinion"]');
  eq((await st()).pressed, ['Opinion'], 'the class’s choice is marked');
  {
    /* AI-305: the chosen answer is not dressed like Reveal, and Back on the first sentence looks off */
    const look = await page.evaluate(() => {
      const c = id => getComputedStyle(document.querySelector(id));
      const pressed = c('#projSort [data-choice="Opinion"]'), reveal = c('#projRevealBtn'), back = c('#projPrevBtn');
      return { pBg: pressed.backgroundColor, rBg: reveal.backgroundColor, pBorder: pressed.borderTopWidth, dot: getComputedStyle(document.querySelector('#projSort [data-choice="Opinion"]'), '::before').content, backOff: document.getElementById('projPrevBtn').disabled, backOpacity: back.opacity, backCursor: back.cursor };
    });
    ok(look.pBg !== look.rBg, 'the pressed choice is not filled like Reveal (' + look.pBg + ' vs ' + look.rBg + ')');
    ok(parseFloat(look.pBorder) >= 4 && /\u25CF/.test(look.dot), 'the pressed choice is a framed card with a dot (' + look.pBorder + ', ' + look.dot + ')');
    ok(look.backOff && parseFloat(look.backOpacity) < 0.6 && look.backCursor === 'not-allowed', 'Back on the first sentence looks disabled (' + look.backOpacity + ', ' + look.backCursor + ')');
  }
  await page.click('#projRevealBtn');
  s = await st();
  eq([s.line, s.answer], ['Your answer: Fact. The class said Opinion.', ['Fact']], 'Reveal shows the teacher’s tag');
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('1');
  await page.keyboard.press('r');
  s = await st();
  eq([s.count, s.line], ['Sentence 2 of 3', 'Your answer: Opinion. The class said Fact.'], 'keys 1 and R choose and reveal');
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('r');
  eq((await st()).line, 'You did not tag this sentence. Talk it through together.', 'an untagged sentence says so rather than guessing');
  const v = await a11yScan(page);
  eq(v.map(x => x.id), [], 'no serious axe violations on the projected sort');
  await page.click('#projExitBtn');
  await settle(page, 400);
  ok(await page.$eval('#projStage', e => e.hidden), 'Exit takes it down');

  // into the claim rows: fills the blank rows first, turns the organizer on
  const before = await printed(page);
  await page.click('#sortToClaimsBtn');
  await settle(page, 150);
  ok(await page.$eval('#kitClaims', c => c.checked), 'adding to the claim rows turns the organizer on');
  eq(await page.$$eval('#claimRows .claim-claim', is => is.map(i => i.value.slice(0, 12))), ['The council ', 'Mayor Ana Ru', 'The lot has '], 'the three ticked sentences become the claim rows');
  eq(await page.$$eval('#claimRows .claim-tag', ss => ss.map(s => s.value)), ['Fact', 'Opinion', ''], 'with the teacher’s tags');
  await page.click('#sortToClaimsBtn');
  eq((await page.$$eval('#claimRows .claim-row', rs => rs.length)), 3, 'adding again adds nothing');
  await page.evaluate(() => { window.print = () => {}; });
  await page.click('#printBtn');
  ok(await page.$eval('#printArea', a => a.textContent.includes('Mayor Ana Ruiz said it was the best decision')), 'the sentences print in the claim table');
  ok(before.length === 6, 'the questions printed before were unchanged by the sort');

  // the ticks survive a reload; a picked sentence edited out of the article is still listed
  await page.reload({ waitUntil: 'networkidle' });
  await settle(page, 300);
  ok(!(await page.$eval('#sortList', l => l.hidden)), 'a guide with ticked sentences shows them after a reload');
  await page.fill('#articleText', 'The lot has twenty spaces. Nothing else is here now.');
  await settle(page, 150);
  r = await rows();
  ok(r.some(x => x.checked && x.note === 'no longer in the article'), 'a ticked sentence the article lost is kept and marked');
  // the cap of ten
  const long = Array.from({ length: 14 }, (_, i) => `Sentence number ${i + 1} is here.`).join(' ');
  await page.fill('#articleText', long);
  await settle(page, 150);
  for (let i = 0; i < 14; i++) { const c = page.locator(`#sortChk-${i}`); if (!(await c.isDisabled()) && !(await c.isChecked())) await c.check(); }
  const g2 = await page.evaluate(() => JSON.parse(localStorage.getItem('cedg_guide_v1:' + localStorage.getItem('cedg_current_v1'))));
  eq(g2.sortPicks.length, 10, 'no more than ten can be ticked');
  eq(page.__errs, [], 'no page errors');
  await page.context().close();
}

/* 360 px and axe */
{
  const page = await open(360, JSON.stringify({ v: 1, sets: [{ id: 'a', name: 'A set with a rather long name indeed', questions: ['Q?'], ts: 1 }] }));
  const over = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  ok(over <= 1, 'no sideways scroll at 360 px (' + over + ')');
  const small = await page.$$eval('.qset-bar button, .qset-bar select', bs => bs.map(b => Math.min(b.getBoundingClientRect().width, b.getBoundingClientRect().height)));
  ok(Math.min(...small) >= 24, 'every control is at least 24 px (' + Math.round(Math.min(...small)) + ')');
  await page.fill('#articleText', 'The council voted on Tuesday. Many people think it should not have.');
  await page.click('#sortFindBtn');
  await page.check('#sortChk-0');
  const over2 = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  ok(over2 <= 1, 'no sideways scroll at 360 px with the sort list open (' + over2 + ')');
  const v = await a11yScan(page);
  eq(v.map(x => x.id), [], 'no serious axe violations');
  await page.context().close();
}

await browser.close();
server.close();
console.log(`${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
