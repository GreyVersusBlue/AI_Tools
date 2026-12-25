// smoke-math-bank-readers.mjs — a math sheet that arrived in the question bank as a named set (WM21, AI-474), read in 030, 007, 018 and 019.
//
//   node Tools/share/test/smoke-math-bank-readers.mjs        (port 11121)
//
// FIX PASS 1: the seven questions are the ones the real pages make (026, 061, 098 are driven and "Add to question bank" is pressed), not typed by hand.
// The five senders (026, 061, 066, 081, 098) put plain-text questions in the bank through 030 and make a named set of them. Every reader
// of the bank has to show them as written. Here a set holding one question of every kind that is hard to carry (a stacked fraction, an
// exponent, a minus sign, an inequality, a two-part answer, a repeating decimal, a long word problem) is added through 030's arrival card,
// then opened in each reader:
//   030  the set is a choice under "Questions from", lists its questions, and pulls them into a board with the text as written
//   007  the Name Picker offers the set and draws a question, whole (a long word problem too: up to 1,000 characters since AI-477)
//   018  a station made from a question holds the prompt as its content, the answer in its note (018 judges no typed math answer)
//   019  a station made from a question holds the prompt as its clue and the answer as its accepted answer; a student's typed answer is
//        judged by EscapeRoomMatch.checkAnswer() (_shared/stations.js): which typed answers it accepts, and which wrong ones it ALSO accepts, is printed (a finding)
//   020  loads question-bank.js and reads no question (nothing to check)
// Exits 1 on any failure; the FINDING lines are information for the Operator, not failures.

/* global StationsBank, EscapeRoomMatch */
import { serve, launch, prepPage, settle } from '../../board-check/harness.mjs';

const PORT = 11121;
const BASE = `http://127.0.0.1:${PORT}`;
const T = f => BASE + '/Tools/' + f;
let passed = 0, failed = 0;
const fails = [];
const ok = (cond, label) => { if (cond) { passed++; return true; } failed++; fails.push(label); console.log('  FAIL ' + label); return false; };
const eq = (a, b, label) => ok(JSON.stringify(a) === JSON.stringify(b), `${label} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);

/** The questions a page really makes: drive the page, press "Add to question bank", read the link it opens. */
async function collect(browser, file, setup) {
  const p = await prepPage(browser, BASE, { width: 1280, height: 800 });
  await p.goto(T(file), { waitUntil: 'networkidle' });
  await settle(p, 300);
  await setup(p);
  await settle(p, 300);
  await p.evaluate(() => { window.__opened = []; window.open = u => { window.__opened.push(u); return {}; }; });
  await p.click('#bankBtn');
  await p.keyboard.press('Enter');
  await settle(p, 200);
  const qs = await p.evaluate(() => { const u = window.__opened[0]; return u ? window.StateLink.decodeState(new URL(u).searchParams.get('questions')).questions : null; });
  await p.context().close();
  return qs;
}
const drill = (key, n = 12) => async p => { await p.selectOption('#templateKey', key); await p.fill('#problemCount', String(n)); await p.click('#generateBtn'); };
let QS = [];
const SET = 'Mixed math kinds — Dec 23';

const server = await serve(PORT);
const browser = await launch();
{
  const fr = await collect(browser, '026-math-drill-generator.html', drill('fractions'));
  const ex = await collect(browser, '026-math-drill-generator.html', drill('exprules'));
  const ms = await collect(browser, '026-math-drill-generator.html', drill('multistep', 20));
  const iq = await collect(browser, '026-math-drill-generator.html', drill('ineq', 20));
  // 098 draws its problems at random and now and then none of the 16 is a long one (CI, 12-25): ask again, a few times
  let sp = null;
  for (let t = 0; t < 8 && !(sp && sp.some(q => q.prompt.length > 300) && sp.some(q => /Here x /.test(q.prompt))); t++) sp = await collect(browser, '098-pythagorean-explorer.html', async p => { await p.click('#tabSheet'); for (const k of ['special', 'context']) { const b = p.locator('#kind-' + k); if (!(await b.isChecked())) await b.check(); } await p.fill('#countInput', '16'); await p.dispatchEvent('#countInput', 'change'); });
  const dp = await collect(browser, '061-fraction-decimal-percent-drill-generator.html', async p => { await p.selectOption('#difficulty', 'hard'); await p.selectOption('#givenForm', 'fraction'); await p.selectOption('#range', 'improper'); await p.fill('#rowCount', '12'); await p.click('#generateBtn'); });
  const pick = (list, f, what) => { const q = (list || []).find(f); if (!q) throw new Error('no ' + what + ' among the questions the page made'); return q; };
  QS = [
    pick(fr, q => /^(Add|Subtract) the fractions and write the answer in simplest form: /.test(q.prompt), 'fraction sum'),
    pick(ex, q => /[\u00b2\u00b3\u2074-\u2079]/.test(q.answer), 'exponent answer'),
    pick(ms, q => /^x = \u2212/.test(q.answer), 'negative solution'),
    pick(iq, q => /[\u2264\u2265]/.test(q.answer), 'inequality'),
    pick(sp, q => /Here x /.test(q.prompt), 'special triangle'),
    pick(dp, q => /repeats/.test(q.answer), 'repeating decimal'),
    pick(sp, q => q.prompt.length > 300, 'long word problem'),
  ].map(q => ({ prompt: q.prompt, answer: q.answer, unit: q.unit }));
  console.log('  prompts the pages made:'); QS.forEach(q => console.log('   ' + q.prompt.slice(0, 90) + ' => ' + q.answer.slice(0, 60)));
}
const page = await prepPage(browser, BASE, { width: 1400, height: 1000 });
const ctx = page.context();

console.log('030: the arrival, as the five senders make it');
await page.goto(T('030-review-game-board.html'), { waitUntil: 'networkidle' });
const link = await page.evaluate(({ QS, base }) => window.StateLink.buildShareUrl('questions', { v: 1, from: 'math-drill-generator', name: 'Mixed', questions: QS.map(q => Object.assign({ tags: ['math', 'mixed'] }, q)) }, { base }), { QS, base: T('030-review-game-board.html') });
await page.goto(link, { waitUntil: 'networkidle' });
await settle(page, 300);
await page.fill('#arrivalSetName', SET);
await page.click('#arrivalAddBtn');
await settle(page, 300);
const stored = await page.evaluate(() => ({ q: QuestionBank.list().map(q => [q.prompt, q.answer, q.unit]), s: QuestionBank.namedSets().map(s => [s.name, s.items.length]) }));
eq(stored.q, QS.map(q => [q.prompt, q.answer, q.unit]), 'the bank holds the seven questions exactly as sent');
eq(stored.s, [[SET, 7]], 'and one set of seven');

/* 030's own readers: the chooser and the list */
await page.click('.top-tab-btn[data-top="bank"]');
await settle(page, 250);
const opts = await page.$$eval('#bankSource option', os => os.map(o => o.textContent));
ok(opts.some(o => o.indexOf(SET) >= 0), '030 offers the set under "Questions from": ' + JSON.stringify(opts.find(o => o.indexOf('Mixed') >= 0)));
await page.selectOption('#bankSource', { label: opts.find(o => o.indexOf(SET) >= 0) });
await settle(page, 250);
const shown = await page.$$eval('#bankList .bank-entry', rows => rows.map(r => [r.querySelector('.bank-q').textContent, r.querySelector('.bank-a').textContent]));
eq(shown, QS.map(q => [q.prompt, q.answer]), '030 lists the set\'s seven in order, every character as written (fractions, exponents, minus signs, an inequality, two parts, a long problem)');

console.log('\n007: the Name Picker');
{
  const p = await prepPage(browser, BASE, { width: 1280, height: 800 });
  await p.goto(T('007-Name Picker.html'), { waitUntil: 'networkidle' });
  await p.evaluate(({ QS, SET }) => { QuestionBank.importQuestions(QS); const ids = QuestionBank.list().map(q => q.id); QuestionBank.saveSet({ name: SET, items: ids }); }, { QS, SET });
  await p.reload({ waitUntil: 'networkidle' });
  await settle(p, 400);
  const o = await p.$$eval('#promptSource option', os => os.map(x => [x.value, x.textContent]));
  const mine = o.find(x => x[1].indexOf(SET) >= 0);
  ok(!!mine, '007 offers the set under "Questions from"');
  if (mine) {
    await p.evaluate(v => { const sel = document.getElementById('promptSource'); sel.value = v; sel.dispatchEvent(new Event('change', { bubbles: true })); }, mine[0]);
    /* the source module's own reading, the way 007 does it */
    const prompts = await p.evaluate(async () => { const m = await import('./name-picker/np-question-source.js'); return m.usable(QuestionBank.questionsOf(document.getElementById('promptSource').value.slice(4), { peek: true })).map(x => x.text); });
    eq(prompts.length, 7, '007 reads seven prompts from the set');
    eq(prompts.slice(0, 6), QS.slice(0, 6).map(q => q.prompt), 'six of them whole, every character as written');
    eq(prompts[6], QS[6].prompt, 'the seventh, a ' + QS[6].prompt.length + '-character word problem, is whole on the winner screen (007 cut it at 300 until AI-477)');
  }
  eq(p.__errs.length, 0, '007: no page errors: ' + JSON.stringify(p.__errs.slice(0, 2)));
  await p.close();
}

console.log('\n018 and 019: a station from a question of the whole bank (their named sets are pinned in smoke-bank-named.mjs, AI-477)');
for (const [file, kind] of [['018-qr-scavenger-hunt-builder.html', 'hunt'], ['019-escape-room-builder.html', 'room']]) {
  const p = await prepPage(browser, BASE, { width: 1280, height: 800 });
  await p.goto(T(file), { waitUntil: 'networkidle' });
  await p.evaluate(({ QS }) => { QuestionBank.importQuestions(QS); }, { QS });
  await p.reload({ waitUntil: 'networkidle' });
  await settle(p, 400);
  const made = await p.evaluate(({ kind }) => QuestionBank.list().map(q => StationsBank.toStation(q, kind).station), { kind });
  if (kind === 'room') {
    eq(made.map(s => s.clue), QS.map(q => q.prompt), '019: each station\'s clue is the prompt, word for word');
    /* the answer matcher (AI-476): a wrong sign, comparison or exponent is never accepted; the typed forms a keyboard makes are */
    const judged = await p.evaluate(({ QS }) => QuestionBank.list().map(q => {
      const st = StationsBank.toStation(q, 'room').station, accepted = st.answers.split(',').map(a => a.trim()).filter(Boolean);
      const mk = a => EscapeRoomMatch.checkAnswer({ type: 'text', answers: accepted }, a).correct;
      return { prompt: q.prompt, answer: q.answer, accepted, own: mk(q.answer) };
    }), { QS });
    judged.forEach(j => ok(j.own, '019 accepts the key\'s own answer: ' + j.answer.slice(0, 50)));
    const by = re => judged.find(j => re.test(j.prompt));
    const mkAsk = async (answers, typed) => p.evaluate(({ answers, typed }) => typed.map(t => EscapeRoomMatch.checkAnswer({ type: 'text', answers }, t).correct), { answers, typed });
    const neg = judged.find(j => /^x = −/.test(j.answer));
    const num = neg.answer.replace('x = −', '');
    eq(await mkAsk(neg.accepted, ['x = -' + num, '-' + num, 'x = ' + num]), [true, true, false], '019: "' + neg.answer + '" is accepted typed with a hyphen or as -' + num + ', and x = ' + num + ' (the wrong sign) is refused');
    const iq = judged.find(j => /[≤≥]/.test(j.answer));
    const flip = iq.answer.replace(/≤/, '≥').replace(/(?<=^x )≥$/, '≥');
    const asAscii = iq.answer.replace('≤', '<=').replace('≥', '>=');
    const wrongAscii = iq.answer.includes('≤') ? iq.answer.replace('≤', '>=') : iq.answer.replace('≥', '<=');
    eq(await mkAsk(iq.accepted, [asAscii, wrongAscii, iq.answer.replace(/[≤≥]/, '<')]), [true, false, false], '019: "' + iq.answer + '" is accepted as ' + asAscii + '; the other direction and a strict sign are refused');
    void flip;
    const ex = judged.find(j => /[²³⁴-⁹]/.test(j.answer));
    const caret = ex.answer.replace(/[²³⁴-⁹⁰¹]+/g, m => '^' + [...m].map(c => '⁰¹²³⁴⁵⁶⁷⁸⁹'.indexOf(c)).join(''));
    const wrongExp = caret.replace(/\d+$/, d => String(+d + 1));
    eq(await mkAsk(ex.accepted, [caret, wrongExp]), [true, false], '019: "' + ex.answer + '" is accepted typed as ' + caret + ' and a different exponent is refused');
    void by;
  } else {
    eq(made.map(s => s.content), QS.map(q => q.prompt.replace(/\s+/g, ' ')), '018: each station\'s content is the prompt, word for word');
    eq(made.map(s => s.note), QS.map(q => 'Answer: ' + q.answer), '018: the answer is in the note for the key, which is not matched against typing');
  }
  eq(p.__errs.length, 0, kind + ': no page errors: ' + JSON.stringify(p.__errs.slice(0, 2)));
  await p.close();
}
eq(page.__errs.length, 0, '030: no page errors: ' + JSON.stringify(page.__errs.slice(0, 2)));
await ctx.close();
await browser.close();
server.close();
console.log(`\n${passed} passed, ${failed} failed`);
if (failed) { fails.forEach(f => console.log('  - ' + f)); process.exit(1); }
