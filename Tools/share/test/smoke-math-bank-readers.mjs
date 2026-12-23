// smoke-math-bank-readers.mjs — a math sheet that arrived in the question bank as a named set (WM21, AI-474), read in 030, 007, 018 and 019.
//
//   node Tools/share/test/smoke-math-bank-readers.mjs        (port 11121)
//
// The five senders (026, 061, 066, 081, 098) put plain-text questions in the bank through 030 and make a named set of them. Every reader
// of the bank has to show them as written. Here a set holding one question of every kind that is hard to carry (a stacked fraction, an
// exponent, a minus sign, an inequality, a two-part answer, a repeating decimal, a long word problem) is added through 030's arrival card,
// then opened in each reader:
//   030  the set is a choice under "Questions from", lists its questions, and pulls them into a board with the text as written
//   007  the Name Picker offers the set and draws a question, whole (it cuts a prompt at 300 characters: said, below)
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

const LONG = 'A roof slopes up in a straight line from its lower edge to the peak. The peak is 12 ft higher than the lower edge, measured straight up. The sloping rafter from the lower edge to the peak is 21 ft long. Measured straight across on level ground, how far is the lower edge from the spot directly under the peak? Draw and label a right triangle. If the answer is not a whole number, round to the nearest tenth.';
const QS = [
  { prompt: 'Add the fractions and write the answer in simplest form: 3/4 + 1/6', answer: '11/12', unit: 'Fraction Addition & Subtraction' },
  { prompt: 'Simplify (positive exponents only): (x⁴)⁵. Assume x is not 0.', answer: 'x²⁰', unit: 'Exponent Rules (simplify)' },
  { prompt: 'Solve for x: 7x = -42', answer: 'x = -6', unit: 'One-Step Equations' },
  { prompt: 'Solve: 12 − 4x ≥ −16', answer: 'x ≤ 7', unit: 'One-Variable Inequalities' },
  { prompt: 'In a 30°-60°-90° triangle, the side opposite the 60° angle is 4 m. Find x and y exactly. Here x is the short leg and y is the hypotenuse.', answer: 'x = 4√3/3 ≈ 2.3 m; y = 8√3/3 ≈ 4.6 m', unit: 'Pythagorean theorem' },
  { prompt: 'Write 1/6 as a decimal and a percent', answer: '0.166… (the 6 repeats) and 16.66…% (the 6 repeats)', unit: 'Fraction, decimal, percent' },
  { prompt: LONG, answer: 'Distance straight across ≈ 17.2 ft', unit: 'Pythagorean theorem' },
];
const SET = 'Mixed math kinds — Dec 23';

const server = await serve(PORT);
const browser = await launch();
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
    ok(prompts[6].length === 300 && LONG.startsWith(prompts[6]), 'the seventh, a ' + LONG.length + '-character word problem, is cut at 300 characters (007\'s limit for a prompt on the winner screen)');
    console.log('  FINDING 007 cuts a prompt at 300 characters: the word-problem kinds of 098 (context) and some of 081 (grades 9-12) run longer; the cut is at 007, not in the bank.');
  }
  eq(p.__errs.length, 0, '007: no page errors: ' + JSON.stringify(p.__errs.slice(0, 2)));
  await p.close();
}

console.log('\n018 and 019: a station from a question');
for (const [file, kind] of [['018-qr-scavenger-hunt-builder.html', 'hunt'], ['019-escape-room-builder.html', 'room']]) {
  const p = await prepPage(browser, BASE, { width: 1280, height: 800 });
  await p.goto(T(file), { waitUntil: 'networkidle' });
  await p.evaluate(({ QS, SET }) => { QuestionBank.importQuestions(QS); QuestionBank.saveSet({ name: SET, items: QuestionBank.list().map(q => q.id) }); }, { QS, SET });
  await p.reload({ waitUntil: 'networkidle' });
  await settle(p, 400);
  const sources = await p.evaluate(() => QuestionBank.sources({ peek: true, named: true }).map(s => [s.id, s.title, s.count]));
  ok(sources.some(s => s[1] && String(s[1]).indexOf('Mixed math kinds') >= 0 || /named:/.test(s[0])), kind + ': the bank offers the set as a source');
  const made = await p.evaluate(({ kind }) => QuestionBank.list().map(q => { const r = StationsBank.toStation(q, kind); return r.station; }), { kind });
  if (kind === 'room') {
    eq(made.map(s => s.clue), QS.map(q => q.prompt), '019: each station\'s clue is the prompt, word for word');
    console.log('  019: accepted answers as stored: ' + JSON.stringify(made.map(s => s.answers)));
    const judged = await p.evaluate(({ QS }) => QuestionBank.list().map((q, i) => {
      const st = StationsBank.toStation(q, 'room').station, accepted = st.answers.split(',').map(a => a.trim()).filter(Boolean);
      const mk = a => EscapeRoomMatch.checkAnswer({ type: 'text', answers: accepted }, a).correct;
      const typed = { 0: ['11/12', '11 / 12', '7/12'], 1: ['x20', 'x^20', 'x²⁰', 'x^10'], 2: ['x = -6', '-6', '6', 'x = 6'], 3: ['x ≤ 7', 'x <= 7', 'x ≥ 7', 'x < 7'], 4: ['x = 4√3/3 ≈ 2.3 m; y = 8√3/3 ≈ 4.6 m'], 5: [], 6: [] }[i] || [];
      return { i, accepted, typed: typed.map(t => [t, mk(t)]) };
    }), { QS });
    judged.forEach(j => console.log('    ' + QS[j.i].answer.slice(0, 40).padEnd(40) + ' accepts: ' + j.typed.map(t => (t[1] ? '+' : '-') + JSON.stringify(t[0])).join(' ')));
    ok(judged[0].typed[0][1] === true && judged[0].typed[1][1] === true && judged[0].typed[2][1] === false, '019 judges a fraction: 11/12 and 11 / 12 right, 7/12 wrong');
    const signBlind = judged[2].typed[2][1] || judged[3].typed[2][1];
    console.log('  FINDING 019 judges a typed answer on its letters and digits only (Stations.normalizeTextAnswer drops every other mark): ' +
      (judged[2].typed[2][1] ? 'a student typing 6 for x = -6 is marked right; ' : '') + (judged[3].typed[2][1] ? 'x ≥ 7 is marked right for x ≤ 7; ' : '') +
      (judged[1].typed[3][1] ? 'x^10 for x²⁰ is marked right if the digits agree; ' : '') + 'so a bank question whose answer depends on a sign, an exponent or an inequality should not become a 019 station. 030 and 007 are not affected.');
    void signBlind;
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
