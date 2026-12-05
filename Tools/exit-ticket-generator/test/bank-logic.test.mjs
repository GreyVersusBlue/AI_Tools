// bank-logic.test.mjs — etg-bank.js, pure (G19, AI-142).
//
//   node Tools/exit-ticket-generator/test/bank-logic.test.mjs
//
// What a paste adds (one per line, blanks ignored, de-duped by lower-cased
// text against the bank and itself, a trailing #purpose taken as a tag, cut
// to 400 characters, the bank capped at 200), which saved prompts the
// Purpose and Favourites filters keep, and when the Prompt & Display tab
// says "Yesterday's reteach list" (an earlier day, someone on reteach, not
// dismissed today; a count, never a name). Each rule has a mutant check: a
// copy of the module with that rule broken must fail the same assertion.
//
// Exits 1 on any failure.

import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const dir = path.dirname(fileURLToPath(import.meta.url));
const SRC = fs.readFileSync(path.join(dir, '..', 'etg-bank.js'), 'utf8');

function load(src) {
  const ctx = { globalThis: {} };
  ctx.globalThis = ctx;
  vm.runInNewContext(src, ctx);
  return ctx.EtgBank;
}

let passed = 0, failed = 0;
const ok = (cond, label) => {
  if (cond) { passed++; return true; }
  failed++; console.log('  FAIL ' + label); return false;
};

/** The checks, returning how many failed, so a mutant can be run through them quietly. */
function checks(B, report) {
  let bad = 0;
  const t = (cond, label) => { if (!cond) bad++; if (report) ok(cond, label); };
  const e = (a, b, label) => t(JSON.stringify(a) === JSON.stringify(b), `${label} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);

  // Paste: 12 lines, two of them repeats (one of the bank, one of the paste) → 10 added, 2 skipped.
  const bank = [{ id: 'a', text: 'What surprised you today?' }];
  const twelve = [
    'what surprised you today?',            // already in the bank, other case
    'Name one fact from today. #recall',
    'Predict tomorrow\'s topic. #prediction',
    '',
    'How did you work today? #self-assessment #reflection',
    'One word for today.',
    'Name one fact from today.',            // repeat of line 2 once its tag is off
    'Draw the main idea.',
    'What would you change?  ',
    'Ask one question you still have.',
    'Rate today 1-5. #recall',
    'Use #hashtags in a sentence #nonsense',
    'Tell a partner one thing.'
  ].join('\n');
  const plan = B.planPaste(bank, twelve);
  e(plan.items.length, 10, 'a 12-line paste with two repeats adds 10');
  e(plan.skipped, 2, 'and reports 2 skipped');
  e(B.pasteMessage(plan), 'Added 10 prompts, skipped 2 already listed.', 'the sentence after a paste');
  e(plan.items[0], { text: 'Name one fact from today.', tags: ['recall'] }, 'a #recall suffix becomes a tag and leaves the text');
  e(plan.items[2].tags, ['reflection', 'self-assessment'], 'two suffixes, both kept, in purpose order');
  e(plan.items[5].text, 'What would you change?', 'trailing spaces are trimmed');
  e(plan.items[8].text, 'Use #hashtags in a sentence #nonsense', 'a # word that is not a purpose stays in the text');
  t(!('tags' in plan.items[3]), 'an untagged line carries no tags field');

  // CRLF and blank-only lines.
  e(B.planPaste([], 'one\r\n\r\n  \r\ntwo').items.map(i => i.text), ['one', 'two'], 'CRLF lines and blank lines');

  // 400-character cut.
  const long = 'x'.repeat(450);
  const lp = B.planPaste([], long);
  e(lp.items[0].text.length, 400, 'a long line is cut to 400 characters');
  e(lp.trimmed, 1, 'and counted as cut');

  // Cap at 200.
  const full = Array.from({ length: 198 }, (_, i) => ({ id: String(i), text: 'p' + i }));
  const cp = B.planPaste(full, 'n1\nn2\nn3\nn4');
  e(cp.items.length, 2, 'the bank stops at 200');
  e(cp.overCap, 2, 'and the rest are counted as not fitting');
  t(/2 more did not fit/.test(B.pasteMessage(cp)), 'the sentence says how many did not fit');
  e(B.pasteMessage({ items: [], skipped: 0, overCap: 1, trimmed: 0 }), 'Added nothing. 1 did not fit: My Prompts holds 200 at most.', 'a full bank: no "more" when nothing was added');

  // Tags and stars.
  let item = { id: 'x', text: 'T', extra: 1 };
  item = B.toggleTag(item, 'prediction');
  item = B.toggleTag(item, 'recall');
  e(item.tags, ['recall', 'prediction'], 'tags kept in purpose order');
  e(item.extra, 1, 'an unknown field is kept');
  item = B.toggleTag(B.toggleTag(item, 'recall'), 'prediction');
  t(!('tags' in item), 'removing the last tag drops the field');
  e(B.toggleTag({ id: 'x', text: 'T' }, 'bogus'), { id: 'x', text: 'T' }, 'an unknown tag changes nothing');
  e(B.toggleFav({ id: 'x', text: 'T' }).fav, true, 'a star sets fav');
  t(!('fav' in B.toggleFav({ id: 'x', text: 'T', fav: true })), 'unstarring drops the field');

  // Filters.
  const items = [
    { id: '1', text: 'a', tags: ['recall'], fav: true },
    { id: '2', text: 'b', tags: ['recall'] },
    { id: '3', text: 'c', fav: true },
    { id: '4', text: 'd' }
  ];
  const keep = f => items.filter(i => B.passes(i, f)).map(i => i.id);
  e(keep({}), ['1', '2', '3', '4'], 'no filter keeps all');
  e(keep({ purpose: 'recall' }), ['1', '2'], 'Purpose narrows');
  e(keep({ favOnly: true }), ['1', '3'], 'Favourites only narrows');
  e(keep({ purpose: 'recall', favOnly: true }), ['1'], 'both together');

  // Reminder.
  const students = [
    { id: 's1', name: 'Amir', status: 'reteach' },
    { id: 's2', name: 'Bri', status: 'got' },
    { id: 's3', name: 'Cam', status: 'reteach' }
  ];
  const r = B.reminder({ students, savedOn: '2026-12-03' }, '2026-12-04');
  e(r && r.count, 2, 'a triage saved yesterday gives the reteach count');
  e(r && r.yesterday, true, 'and knows it was yesterday');
  e(B.reminderText(r), 'Yesterday’s reteach list: 2 students', 'the reminder sentence');
  t(!/Amir|Cam|Bri/.test(JSON.stringify(r) + B.reminderText(r)), 'the reminder never carries a name');
  e(B.reminder({ students, savedOn: '2026-12-04' }, '2026-12-04'), null, 'saved today: no reminder');
  e(B.reminder({ students }, '2026-12-04'), null, 'no savedOn (a triage from before G19): no reminder');
  e(B.reminder({ students, savedOn: '2026-12-03', dismissedOn: '2026-12-04' }, '2026-12-04'), null, 'dismissed today: none');
  t(!!B.reminder({ students, savedOn: '2026-12-02', dismissedOn: '2026-12-03' }, '2026-12-04'), 'dismissed yesterday: back today');
  e(B.reminder({ students: [students[1]], savedOn: '2026-12-03' }, '2026-12-04'), null, 'nobody on reteach: none');
  const old = B.reminder({ students: [students[0]], savedOn: '2026-11-30' }, '2026-12-04');
  e(old && old.yesterday, false, 'an older list is not called yesterday');
  t(/^Reteach list from .*: 1 student$/.test(B.reminderText(old, 'en-US')), 'an older list names its day, singular student');
  e(B.reminder({ students, savedOn: '2026-11-30' }, '2026-12-01'), { count: 2, savedOn: '2026-11-30', yesterday: true }, 'yesterday across a month end');
  return bad;
}

const B = load(SRC);
checks(B, true);

// Mutants: each breaks one rule and must be caught.
const MUTANTS = [
  ['de-dupe is case-sensitive', "have[String(p && p.text || '').trim().toLowerCase()]", "have[String(p && p.text || '').trim()]"],
  ['the cap is ignored', 'if (items.length >= room)', 'if (false)'],
  ['tags are not taken off', '&& isPurpose(m[1].toLowerCase())', '&& false'],
  ['the 400 cut is gone', 'var cut = text.length > MAX_TEXT;', 'var cut = false;'],
  ['favourites filter ignored', "if (f.favOnly && item.fav !== true) return false;", ''],
  ['purpose filter ignored', "if (f.purpose && tagsOf(item).indexOf(f.purpose) === -1) return false;", ''],
  ['reminder on the same day', 'if (!(triage.savedOn < today)) return null;', ''],
  ['dismiss ignored', 'if (triage.dismissedOn === today) return null;', ''],
  ['counts every student', "return s && s.status === 'reteach';", 'return !!s;']
];
for (const [name, from, to] of MUTANTS) {
  if (!ok(SRC.includes(from), `mutant "${name}" still applies to the source`)) continue;
  const caught = checks(load(SRC.replace(from, to)), false);
  ok(caught > 0, `mutant "${name}" is caught`);
}

console.log(`\nbank-logic: ${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
