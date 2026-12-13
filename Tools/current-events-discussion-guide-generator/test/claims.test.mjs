// claims.test.mjs — 054's fact-or-opinion sort suggestions (cedg-claims.js), in pure Node.
//
//   node Tools/current-events-discussion-guide-generator/test/claims.test.mjs
//
// cedg-claims.js splits a pasted article into sentences and gives each one
// hints, never a verdict: "checkable" when it holds a number, a date or a
// proper noun, "opinion" when it holds a word from a fixed list. The suite
// holds the splitting, each hint rule and the shape of what a guide stores,
// then runs again against mutants of the module (each one breaks one rule)
// and fails if any mutant passes. Every sentence here is invented. Exits 1 on
// any failure.
import fs from 'node:fs';
import vm from 'node:vm';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const FILE = path.join(here, '..', 'cedg-claims.js');
const SRC = fs.readFileSync(FILE, 'utf8');

function loadFrom(src) {
  const ctx = { };
  ctx.globalThis = ctx;
  vm.createContext(ctx);
  vm.runInContext(src, ctx, { filename: 'cedg-claims.js' });
  return ctx.CedgClaims;
}

/** Runs every case against one copy of the module; returns the failures. */
function suite(C) {
  const bad = [];
  const ok = (c, l) => { if (!c) bad.push(l); };
  const eq = (a, b, l) => ok(JSON.stringify(a) === JSON.stringify(b), `${l} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);
  const kinds = s => C.hintsFor(s).map(h => h.kind);
  const words = (s, kind) => (C.hintsFor(s).find(h => h.kind === kind) || { words: [] }).words;

  /* splitting */
  eq(C.sentences('One two three. Four five six! Seven eight nine?'), ['One two three.', 'Four five six!', 'Seven eight nine?'], 'sentences keep their closing marks');
  eq(C.sentences('Dr. Lee spoke at St. Mark School. She left.'), ['Dr. Lee spoke at St. Mark School.', 'She left.'], 'a title does not end a sentence');
  eq(C.sentences('The U.S. Senate met. It voted.'), ['The U.S. Senate met.', 'It voted.'], 'initials do not end a sentence');
  eq(C.sentences('He said "it is over." Then he left.'), ['He said "it is over."', 'Then he left.'], 'a closing quote stays with its sentence');
  eq(C.sentences('First paragraph has no stop\n\nSecond one does.'), ['First paragraph has no stop', 'Second one does.'], 'a paragraph break ends a sentence');
  eq(C.sentences('It cost 4.5 million dollars. Fine.'), ['It cost 4.5 million dollars.', 'Fine.'], 'a decimal point is not a stop');
  eq(C.sentences(''), [], 'no text is no sentences');
  eq(C.sentences(null), [], 'null is no sentences');

  /* checkable: numbers */
  eq(words('The lot has 22 spaces for cars.', 'checkable'), ['22'], 'a number is checkable');
  eq(words('About 40% of the town voted yes.', 'checkable'), ['40%'], 'a percentage is checkable');
  eq(words('The lot has twenty spaces for cars.', 'checkable'), ['twenty'], 'a spelled-out number is checkable');
  eq(words('The town spent a million dollars on it.', 'checkable'), ['million'], 'a large number word is checkable');
  /* checkable: dates */
  eq(words('The vote was held on Tuesday night.', 'checkable'), ['Tuesday'], 'a weekday is a date');
  eq(words('Work will start in March this year.', 'checkable'), ['March'], 'a month is a date');
  eq(words('Tuesday was the day of the big vote.', 'checkable'), ['Tuesday'], 'a weekday opening a sentence is still a date');
  eq(words('March is when the work will start.', 'checkable'), ['March'], 'a month opening a sentence is still a date');
  eq(words('Work will start in May this year.', 'checkable'), ['May'], '"in May" is a date');
  eq(kinds('Prices may rise next year for everyone.'), [], '"may" the verb is not a date');
  eq(kinds('May we ask a question about this?'), [], '"May" opening a question is not a date');
  /* checkable: proper nouns */
  eq(words('The plan came from Mayor Ana Ruiz last week.', 'checkable'), ['Mayor Ana Ruiz'], 'a run of capitalised words is one name');
  eq(words('People in Maple Ridge and Oak Hill agree.', 'checkable'), ['Maple Ridge', 'Oak Hill'], 'two names stay two');
  eq(kinds('The council met to talk about the plan.'), [], 'the capital that starts a sentence is not a name');
  eq(kinds('Yesterday the town met again.'), [], '...whatever the word');
  eq(kinds('She said, "Nobody asked us." Then she left.'), [], 'the word opening a quote, or after one closes, is not a name');
  eq(kinds('Then I said we were done here.'), [], '"I" is not a name');
  eq(words('The paper said: Everyone was there today.', 'checkable'), [], 'the word after a colon starts a new clause');
  /* opinion words */
  eq(words('The town should build it somewhere else.', 'opinion'), ['should'], 'should is an opinion word');
  eq(words('I think the plan is unfair to shops.', 'opinion'), ['I think', 'unfair'], 'a phrase and a word, in order');
  eq(words('It was the best and the worst of plans.', 'opinion'), ['best', 'worst'], 'best and worst');
  eq(words('This is a terrible, wonderful idea.', 'opinion'), ['terrible', 'wonderful'], 'terrible and wonderful');
  eq(words('They shouldn’t have voted that way.', 'opinion'), ['shouldn’t'], 'a curly apostrophe still matches');
  eq(words('In my opinion the vote was rushed.', 'opinion'), ['In my opinion'], 'a three-word phrase matches whole');
  eq(words('They should not wait any longer.', 'opinion'), ['should not'], 'the longer phrase wins over the word inside it');
  eq(kinds('The shoulder of the road is narrow here.'), [], 'a word that only contains one is not one (shoulder)');
  eq(kinds('The bestseller list came out today.'), [], '...nor bestseller');
  eq(kinds('The best-selling book is about the war.'), [], '...nor best-selling');
  eq(kinds('Applicants must register before they can vote.'), [], 'must (a rule) is not on the list');
  eq(words('It was wrong to close the lot so fast.', 'opinion'), ['wrong'], 'wrong is');
  eq(kinds('She earned a perfect score on the state test.'), [], 'a perfect score is a fact, not an opinion');
  eq(kinds('The best seller list came out today.'), [], '...as is a best seller list');
  eq(kinds('He took a wrong turn onto the freeway.'), [], '...and a wrong turn');
  eq(words('It was a perfect day for a picnic.', 'opinion'), ['perfect'], 'but a perfect day is a judgment');
  eq(words('The judge said the ruling was wrong.', 'opinion'), ['wrong'], '...and so is a wrong ruling');
  /* AI-313: a table of uses that name a fact (no opinion hint) and uses that are a judgment (the
     word is hinted). Every sentence is invented. Hints only: none of this is a verdict. */
  const FACTUAL = [
    'The team has the best record in the league.',
    'Our school posted the best win-loss record in the county.',
    'The Hawks finished with the best record since 1998.',
    'It was the club\'s best finish in ten years.',
    'The bus took a wrong turn onto the highway.',
    'The driver took the wrong road to the airport.',
    'A truck drove the wrong way on the highway.',
    'Two cars went the wrong way on a one-way street.',
    'The mail went to the wrong address again.',
    'She bowled a perfect game on Saturday.',
    'The plan went wrong when the power failed.',
    /* AI-322: a real wrong way followed by "on" and a place, a time or a trip */
    'A driver went the wrong way on Main Street.',
    'The van drove the wrong way on Elm Street before dawn.',
    'A car went the wrong way on I-95.',
    'A truck went the wrong way on Route 9 near the school.',
    'The cyclist rode the wrong way on Fifth Avenue.',
    'A bus driver took the wrong road on Tuesday night.',
    'The family took a wrong turn on the way home.',
    'They took the wrong road on their trip to Denver.',
    'A plow went the wrong way on the Elm Valley Pike.',
    'The driver made a wrong turn on Saturday.',
    'The team bus took a wrong turn on the drive back.',
    'The hikers took the wrong path on the first day.',
    'A tractor went the wrong way on the Oak Street bridge.',
    'She took a wrong turn on the commute to work.',
    'He drove the wrong way on purpose to test the new signs.',
    'The car went the wrong way on the exit ramp.',
    'A runner took the wrong path on the 5K route.',
    'The delivery van took a wrong turn on March 3.',
    'A moving truck went the wrong way on Lake View Drive.',
    'The parade took a wrong turn on the morning of the fair.',
  ];
  const OPINION = [
    ['The mayor took the wrong road on taxes.', 'wrong'],
    ['The council took a wrong turn on the budget.', 'wrong'],
    ['The board is going the wrong way with the new rules.', 'wrong'],
    ['They headed in the wrong direction on school safety.', 'wrong'],
    ['It was the best record of the year.', 'best'],
    ['It was the best decision the board made.', 'best'],
    ['That was the worst idea of the spring.', 'worst'],
    ['The vote was wrong and the town knows it.', 'wrong'],
    ['It was a perfect day for a parade.', 'perfect'],
    /* AI-322: "on", "about", "with" or "over" and then a topic, not a place, a time or a trip */
    ['The state went the wrong way on school funding.', 'wrong'],
    ['Critics say the city took a wrong turn on housing.', 'wrong'],
    ['The senator is on the wrong path on park funding.', 'wrong'],
    ['Voters think the governor took the wrong road on taxes this morning.', 'wrong'],
    ['The district took the wrong road on the budget.', 'wrong'],
    ['The league went the wrong way with its new playoff plan.', 'wrong'],
    ['Leaders took a wrong turn on the Green Schools Plan.', 'wrong'],
    ['The paper says the town is headed the wrong way on trash pickup.', 'wrong'],
    ['They went the wrong way about the whole thing.', 'wrong'],
    ['The board took the wrong road over the new bus rules.', 'wrong'],
    ['Many say the coach took the wrong path with the young players.', 'wrong'],
  ];
  for (const t of FACTUAL) eq(words(t, 'opinion'), [], 'a fact, no opinion hint: ' + t);
  for (const [t, w] of OPINION) eq(words(t, 'opinion'), [w], 'a judgment, the hint fires: ' + t);
  eq(words('Nineteen schools closed for the storm.', 'checkable'), ['Nineteen'], 'nineteen is a number word');
  eq(C.sentences('Supt. Lee spoke. She left.'), ['Supt. Lee spoke.', 'She left.'], 'Supt. does not end a sentence');
  eq(words('Clearly the town needs a new plan.', 'opinion'), ['Clearly'], 'an opening word still counts');
  /* both and neither */
  eq(kinds('Mayor Ruiz said it is the best park in Ohio.'), ['checkable', 'opinion'], 'a sentence can have both hints');
  eq(kinds('The meeting went on for a long time.'), [], 'or neither');

  /* suggest */
  const sug = C.suggest('The vote was 4 to 1 on Tuesday. Too short. Kids deserve a place to skate. The vote was 4 to 1 on Tuesday.');
  eq(sug.map(s => s.text), ['The vote was 4 to 1 on Tuesday.', 'Kids deserve a place to skate.'], 'short sentences and repeats are left out');
  eq(sug.map(s => s.hints.map(h => h.kind)), [['checkable'], ['opinion']], 'each comes with its hints');
  ok(C.suggest('word '.repeat(200) + '.')[0].text.length === C.TEXT_MAX, 'a very long sentence is capped');

  /* cleanPicks */
  eq(C.cleanPicks([{ text: '  A  sentence  here. ', tag: 'Fact', article: 'B' }]), [{ text: 'A sentence here.', tag: 'Fact', article: 'B' }], 'a pick is trimmed and kept');
  eq(C.cleanPicks([{ text: 'X is so.', tag: 'Maybe' }]), [{ text: 'X is so.', tag: '', article: 'A' }], 'an unknown tag is blank; article defaults to A');
  eq(C.cleanPicks([null, 3, { text: '' }, { text: 5 }, { text: 'Same.' }, { text: 'Same.' }]).length, 1, 'junk, blanks and repeats go');
  eq(C.cleanPicks(Array.from({ length: 15 }, (_, i) => ({ text: 'S' + i }))).length, C.MAX_PICKS, 'picks are capped at ten');
  eq(C.cleanPicks('nope'), [], 'not a list is no picks');
  eq(C.MAX_PICKS, 10, 'the cap is ten');
  eq(C.TAGS, ['Fact', 'Opinion', 'Spin'], 'the three tags');
  return bad;
}

const MUTANTS = [
  ['digits are not checkable', "var NUMBER_RE = new RegExp('\\\\d[\\\\d,.]*%?|", "var NUMBER_RE = new RegExp('"],
  ['number words are not checkable', "|\\\\b(' + NUMBER_WORDS.join('|') + ')\\\\b', 'gi');", "', 'gi');"],
  ['weekdays are not dates', "var DAY_RE = new RegExp('\\\\b(' + DAYS.join('|') + ')\\\\b', 'g');", "var DAY_RE = /$^/g;"],
  ['months are not dates', "'\\\\b(' + MONTHS.join('|') + ')\\\\b|", "'"],
  ['"may" the verb is a date', "\\\\bMay(?=\\\\s+\\\\d)|\\\\b(?:in|on|since|until|by|last|next|this)\\\\s+(May)\\\\b", "\\\\b([Mm]ay)\\\\b"],
  ['the first word counts as a name', "var afterBreak = i === 0 ||", "var afterBreak = false &&"],
  ['names are not joined into runs', "if (cap && !afterBreak) run.push(w); else flush();", "if (cap && !afterBreak) { run.push(w); flush(); } else flush();"],
  ['"I" is a name', "NOT_NAMES.indexOf(w) === -1", "true"],
  ['names are not checkable', "var checkable = uniq(numbers.concat(dates, names));", "var checkable = uniq(numbers.concat(dates));"],
  ['opinion words match inside other words', "+ ')(?![A-Za-z’\\'-])', 'gi');", "+ ')', 'gi');"],
  ['a hyphenated word counts', "+ ')(?![A-Za-z’\\'-])', 'gi');", "+ ')(?![A-Za-z’\\'])', 'gi');"],
  ['a wrong road on a topic is a fact', "')(?!' + FIGURATIVE + '))", "'))"],
  ['a road after "on" is a judgment', "'(?:' + PLACES + '|' + WHEN + '|' + TRIP + ')(?![A-Za-z])'", "'(?:' + WHEN + '|' + TRIP + ')(?![A-Za-z])'"],
  ['a day after "on" is a judgment', "'(?:' + PLACES + '|' + WHEN + '|' + TRIP + ')(?![A-Za-z])'", "'(?:' + PLACES + '|' + TRIP + ')(?![A-Za-z])'"],
  ['a trip after "on" is a judgment', "'(?:' + PLACES + '|' + WHEN + '|' + TRIP + ')(?![A-Za-z])'", "'(?:' + PLACES + '|' + WHEN + ')(?![A-Za-z])'"],
  ['a name before the road word is a judgment', "(?:[A-Z][A-Za-z.’\\'-]*|", "(?:"],
  ['any word before the road word counts', "(?:[A-Z][A-Za-z.’\\'-]*|", "(?:[A-Za-z][A-Za-z.’\\'-]*|"],
  ['a wrong way is never a fact', ".replace(WRONG_WAY_RE, function (m, pre) { return pre + ' '; })", ""],
  ['the wrong-way rule ignores case', "')(?!' + FIGURATIVE + '))(?![A-Za-z’\\'-])', 'g');", "')(?!' + FIGURATIVE + '))(?![A-Za-z’\\'-])', 'gi');"],
  ['the best record is an opinion', "'best\\\\s+(?:win-loss\\\\s+|winning\\\\s+)?records?(?!\\\\s+of(?![A-Za-z]))', ", ""],
  ['the best record of the year is a fact', "records?(?!\\\\s+of(?![A-Za-z]))'", "records?'"],
  ['a perfect score is an opinion', "var plain = s.replace(FACTUAL_RE, function (m, pre) { return pre + ' '; })", "var plain = s"],
  ['phrases are matched after single words', ".slice().sort(function (a, b) { return b.length - a.length; })", ".slice()"],
  ['curly apostrophes do not match', ".replace(/'/g, \"['’]\")", ""],
  ['no opinion hint', "if (opinion.length) hints.push(", "if (false) hints.push("],
  ['a title ends a sentence', "ABBREVIATIONS.indexOf(last) !== -1 ||", "false ||"],
  ['closing marks are dropped', "var s = p.slice(start, end).trim();", "var s = p.slice(start, m.index).trim();"],
  ['short sentences are kept', "s.split(/\\s+/).length < MIN_WORDS", "false"],
  ['repeats are kept', "if (seen[k] || s.split", "if (s.split"],
  ['picks are not capped', "out.length >= MAX_PICKS) return;", "false) return;"],
  ['any tag is kept', "TAGS.indexOf(p.tag) !== -1 ? p.tag : ''", "String(p.tag || '')"],
];

let failed = 0;
const realBad = suite(loadFrom(SRC));
failed += realBad.length;
realBad.forEach(m => console.error('FAIL  ' + m));

for (const [name, from, to] of MUTANTS) {
  if (!SRC.includes(from)) { failed++; console.error(`FAIL  mutant "${name}": the text it changes is not in cedg-claims.js any more`); continue; }
  let caught;
  try { caught = suite(loadFrom(SRC.replace(from, to))).length > 0; } catch (e) { caught = true; }
  if (!caught) { failed++; console.error(`FAIL  mutant "${name}" was NOT caught`); }
}

console.log(failed ? `claims: ${failed} FAILED` : `claims: OK — every case passes, ${MUTANTS.length} mutants all caught`);
process.exit(failed ? 1 : 0);
