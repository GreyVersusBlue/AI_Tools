// question-bank-open.test.mjs — the two shared tests of _shared/question-bank.js that more than one page uses
// (AI-486): isOpenResponse(q), which knows the note Text-Dependent Question Builder (161) gives a question it
// sends, and bankUnreadable(raw), the one test every page that adds to the bank asks first. Pure Node, vm.
//
//   node Tools/question-bank/test/question-bank-open.test.mjs   (or: npm run test:question-bank-open)
//
// Every name and question here is made up. Exits 1 on any failure.

import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { isDeepStrictEqual } from 'node:util';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const site = path.join(here, '..', '..', '..');
const src = f => fs.readFileSync(path.join(site, f), 'utf8');
const KEY = 'gvb-question-bank';

let passed = 0, failed = 0;
const ok = (cond, label) => { if (cond) passed++; else { failed++; console.log('  FAIL ' + label); } };
const plain = v => JSON.parse(JSON.stringify(v));
const eq = (a, b, label) => ok(isDeepStrictEqual(plain(a), plain(b)), `${label} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);

function fakeStorage(seed = {}) {
  const map = new Map(Object.entries(seed));
  return {
    writes: [],
    get length() { return map.size; },
    key: i => [...map.keys()][i] ?? null,
    getItem: k => (map.has(k) ? map.get(k) : null),
    setItem(k, v) { if (k !== '__gvb_store_probe__') this.writes.push(k); map.set(k, String(v)); },
    removeItem(k) { map.delete(k); },
  };
}
function page(storage, files) {
  const win = {
    localStorage: storage, navigator: {}, console: { error() {} },
    addEventListener() {}, dispatchEvent() { return true; },
    CustomEvent: class { constructor(type, init) { this.type = type; this.detail = init?.detail; } },
    document: { body: { appendChild() {} }, createElement: () => ({ style: { cssText: '' }, setAttribute() {}, textContent: '' }) },
    Blob, setTimeout, clearTimeout,
  };
  win.window = win;
  const ctx = vm.createContext(win);
  for (const f of files) vm.runInContext(src(f), ctx, { filename: f });
  return win;
}
const wrap = d => JSON.stringify({ v: 1, data: d });

/* ---- isOpenResponse ---- */
{
  const w = page(fakeStorage(), ['_shared/store.js', '_shared/question-bank.js']);
  const Q = w.QuestionBank;
  const NOTE = 'Open response. Look for evidence from the text.';
  eq(Q.OPEN_RESPONSE, NOTE, 'the note is the words 161 has always sent');
  const t = a => Q.isOpenResponse({ id: 'x', prompt: 'Why?', answer: a });
  eq([t(NOTE), t('  ' + NOTE + '\n'), t(NOTE.toUpperCase()), t(NOTE.toLowerCase())], [true, true, true, true], 'the note, trimmed, in any case, is open response');
  eq([t('Open response.'), t(NOTE + ' Page 4.'), t('Because he was afraid.'), t(''), t('open  response. look for evidence from the text.')], [false, false, false, false, false],
    'an answer the teacher typed over the note, a part of it, a longer one, an empty one, or other spacing, is an ordinary question');
  eq([Q.isOpenResponse(null), Q.isOpenResponse(undefined), Q.isOpenResponse('x'), Q.isOpenResponse([NOTE]), Q.isOpenResponse({}), Q.isOpenResponse({ answer: 5 }), Q.isOpenResponse({ answer: null })],
    [false, false, false, false, false, false, false], 'what is not a question with that answer is not open response');
  eq(Q.isOpenResponse({ prompt: NOTE, answer: 'Yes' }), false, 'only the answer is looked at');
  eq(Q.isOpenResponse({ answer: NOTE, choices: ['a', 'b'] }), true, 'choices make no difference: the answer is the note');
  const kept = Q.normalize({ id: 'q1', prompt: 'Why?', answer: NOTE });
  eq(Q.isOpenResponse(kept), true, 'a question as the bank reads it back is still open response');

  // 161 reads the bank's constant, so the two cannot drift.
  const w2 = page(fakeStorage(), ['_shared/store.js', '_shared/question-bank.js', 'Tools/text-dependent-questions/tdq-stems.js', 'Tools/text-dependent-questions/tdq-core.js']);
  eq(w2.TdqCore.ANSWER, w2.QuestionBank.OPEN_RESPONSE, '161 uses the bank constant when the bank is loaded');
  const w3 = page(fakeStorage(), ['Tools/text-dependent-questions/tdq-stems.js', 'Tools/text-dependent-questions/tdq-core.js']);
  eq(w3.TdqCore.ANSWER, NOTE, 'and the same words when it is not');
  const doc = { sid: 's1', name: 'Set', title: 'Hatchet', questions: [{ n: 1, text: 'Why does Brian cry?', skill: 'find', depth: 1 }] };
  const sent = w2.TdqCore.bankQuestions(doc, []);
  eq(sent.map(q => w2.QuestionBank.isOpenResponse(q)), [true], 'a question 161 sends is open response to the bank');
  const typed = w2.TdqCore.bankQuestions(doc, [{ id: sent[0].id, prompt: 'old', answer: 'Because he is alone.' }]);
  eq(typed.map(q => w2.QuestionBank.isOpenResponse(q)), [false], 'one the teacher answered in the bank stays an ordinary question');
}

/* ---- bankUnreadable ---- */
{
  const good = [{ id: 'a', prompt: 'One?', answer: '1' }, { id: 'b', prompt: 'Two?', answer: '2' }];
  const cases = [
    ['no bank', null, false],
    ['an empty string', '', false],
    ['broken JSON', '{broken', true],
    ['not an envelope', 'null', true],
    ['data is a list', wrap([1]), true],
    ['data is text', wrap('x'), true],
    ['questions stored as an object', wrap({ questions: { a: 1 } }), true],
    ['questions stored as text', wrap({ questions: 'x' }), true],
    ['sets stored as a number', wrap({ sets: 3 }), true],
    ['two good questions', wrap({ schema: 1, questions: good, legacy: {} }), false],
    ['good questions and a good set', wrap({ schema: 2, questions: good, legacy: {}, sets: [{ id: 's1', name: 'Set', items: ['a'], createdAt: '' }] }), false],
    ['a null among the questions', wrap({ questions: [null, ...good] }), true],
    ['a list among the questions', wrap({ questions: [[1], ...good] }), true],
    ['a prompt that is not text', wrap({ questions: [{ id: 'z', prompt: 5, answer: 'x' }, ...good] }), true],
    ['two questions with one id (the reader keeps one)', wrap({ questions: [good[0], good[0]] }), true],
    ['a set with no name (the reader drops it)', wrap({ schema: 2, questions: good, sets: [{ id: 's1', items: [] }] }), true],
    ['no questions and no sets', wrap({ schema: 1 }), false],
  ];
  for (const [label, raw, want] of cases) {
    const st = fakeStorage(raw === null ? {} : { [KEY]: raw });
    const Q = page(st, ['_shared/store.js', '_shared/question-bank.js']).QuestionBank;
    eq(Q.bankUnreadable(raw), want, 'given: ' + label);
    eq(Q.bankUnreadable(), want, 'read from storage: ' + label);
    ok(st.writes.length === 0, 'asking writes nothing: ' + label);
    ok(raw === null || st.getItem(KEY) === raw, 'the bank bytes are as they were: ' + label);
  }
  // Old entries of 030's own list are in the count and are not written by the question.
  const st = fakeStorage({ [KEY]: wrap({ schema: 1, questions: { x: 1 } }), 'gvb-review-board-bank:entries': JSON.stringify({ v: 1, data: [{ question: 'Old?', answer: 'Yes', id: 'o1' }] }) });
  const Q = page(st, ['_shared/store.js', '_shared/question-bank.js']).QuestionBank;
  eq(Q.bankUnreadable(), true, 'a damaged bank beside old entries is still damaged');
  ok(st.writes.length === 0, 'and asking does not adopt the old entries over it');
}

console.log(`question-bank-open: ${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
