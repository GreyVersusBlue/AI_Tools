// fair-judging.test.mjs — 073's judging rubric and score tally (sfpt-judging.js, S28 part 2). Pure Node.
//   node Tools/science-fair-project-tracker/test/fair-judging.test.mjs   (npm run test:fair-judging)
// Names are made up. Exits 1 on any failure.
import '../sfpt-judging.js';

const J = globalThis.FairJudging;
let passed = 0, failed = 0;
const ok = (c, label) => { if (c) passed++; else { failed++; console.log('  FAIL ' + label); } };
const eq = (a, b, label) => ok(JSON.stringify(a) === JSON.stringify(b), `${label} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);

console.log('Science Fair Project Tracker — judging');

/* 1. the default rubric */
{
  const cs = J.defaultCriteria();
  eq(cs.length, 6, 'six default criteria');
  eq(cs.map(c => c.name), ['Question and hypothesis', 'Method and fair test', 'Data and analysis', 'Conclusion', 'Display board', 'Presentation'], 'in the spec\'s order');
  eq(J.maxTotal({ criteria: cs }), 24, 'default max is 24');
  ok(cs.every(c => c.max === 4), 'each criterion is out of 4');
  ok(cs.every(c => c.levels.length === 4 && c.levels.every(l => typeof l === 'string' && l.length > 20)), 'each has four written descriptors');
  eq(new Set(cs.map(c => c.id)).size, 6, 'criterion ids are unique');
  eq(J.LEVEL_NAMES, ['Beginning', 'Developing', 'Proficient', 'Excellent'], 'level 1 is Beginning, level 4 Excellent');
  cs[0].levels[0] = 'changed';
  ok(J.defaultCriteria()[0].levels[0] !== 'changed', 'defaultCriteria hands out a fresh copy');
}

/* 2. create */
{
  const j = J.create(['Ada Quill', ' Bram Finch ', '', 'Ada Quill', 'Cora Lark']);
  eq(j.projects.map(p => p.name), ['Ada Quill', 'Bram Finch', 'Cora Lark'], 'projects from names, trimmed, blanks and repeats dropped');
  ok(j.projects.every(p => JSON.stringify(p.scores) === '{}'), 'no scores yet');
  eq(J.create([]).projects.length, 0, 'no names, no projects');
}

/* 3. scores: a score above max is refused */
{
  const j = J.create(['A']);
  eq(J.setScore(j, 0, 'question', 5).ok, false, 'a score above max is refused');
  eq(J.setScore(j, 0, 'question', 5).reason, 'The most this criterion gives is 4.', 'with the reason');
  eq(j.projects[0].scores, {}, 'and nothing is written');
  eq(J.setScore(j, 0, 'question', -1).ok, false, 'below 0 is refused');
  eq(J.setScore(j, 0, 'question', 2.5).ok, false, 'a fraction is refused');
  eq(J.setScore(j, 0, 'question', 'abc').ok, false, 'text is refused');
  eq(J.setScore(j, 0, 'nope', 2).ok, false, 'an unknown criterion is refused');
  eq(J.setScore(j, 3, 'question', 2).ok, false, 'an unknown project is refused');
  eq(J.setScore(j, 0, 'question', '4').ok, true, '"4" is accepted');
  eq(j.projects[0].scores, { question: 4 }, 'and stored as a number');
  eq(J.setScore(j, 0, 'question', 0).ok, true, '0 is a score');
  eq(j.projects[0].scores, { question: 0 }, '0 is stored');
  J.setScore(j, 0, 'question', '');
  eq(j.projects[0].scores, {}, "'' clears the score");
  const big = { criteria: [{ id: 'x', name: 'X', max: 10, levels: ['', '', '', ''] }], projects: [{ name: 'P', scores: {} }] };
  eq(J.setScore(big, 0, 'x', 10).ok, true, 'an edited max of 10 takes 10');
  eq(J.setScore(big, 0, 'x', 11).ok, false, 'and refuses 11');
}

/* 4. totals, ties, means */
{
  const cs = J.defaultCriteria();
  const ids = cs.map(c => c.id);
  const full = arr => Object.fromEntries(ids.map((id, i) => [id, arr[i]]));
  const j = {
    criteria: cs,
    projects: [
      { name: 'Ada', scores: full([4, 3, 3, 3, 4, 3]) },   // 20
      { name: 'Bram', scores: full([3, 4, 4, 3, 3, 3]) },  // 20
      { name: 'Cora', scores: full([3, 3, 3, 3, 3, 3]) },  // 18
      { name: 'Dev', scores: {} },                         // not judged
      { name: 'Eli', scores: { question: 2, method: 1 } }, // 3, partial
    ],
  };
  const t = J.tally(j);
  eq(t.rows.map(r => r.total), [20, 20, 18, 0, 3], 'totals');
  eq(t.rows.map(r => r.rank), [1, 1, 3, null, 4], 'two at 20 both rank 1, the next ranks 3; an unscored project has no rank');
  eq(t.ranked.map(r => r.name), ['Ada', 'Bram', 'Cora', 'Eli', 'Dev'], 'ranked best first, ties in their order, unscored last');
  eq(t.rows.map(r => r.complete), [true, true, true, false, false], 'complete only when every criterion is scored');
  eq(t.max, 24, 'max 24');
  eq(t.means.question, (4 + 3 + 3 + 2) / 4, 'a mean counts only projects with that score');
  eq(t.means.method, (3 + 4 + 3 + 1) / 4, 'method mean');
  eq(t.means.presentation, 3, 'presentation mean');
  eq(J.tally({ criteria: cs, projects: [{ name: 'X', scores: {} }] }).means.question, null, 'no scores, no mean');
  const three = J.tally({ criteria: cs, projects: [{ name: 'a', scores: { question: 2 } }, { name: 'b', scores: { question: 2 } }, { name: 'c', scores: { question: 2 } }, { name: 'd', scores: { question: 1 } }] });
  eq(three.rows.map(r => r.rank), [1, 1, 1, 4], 'a three-way tie ranks 1, 1, 1, 4');
}

/* 5. clean */
{
  eq(J.clean(null), null, 'null is not judging');
  eq(J.clean({ projects: [] }), null, 'no criteria array, not judging');
  const c = J.clean({
    criteria: [{ id: 'q', name: 'Q', max: 4, levels: ['a', 'b'] }, { id: 'q', name: 'Dup', max: 99, levels: ['a', 'b', 'c', 'd', 'e'] }, 'junk'],
    projects: [{ name: 'P', scores: { q: 9, qx: 3, ghost: 2 }, extra: 'x' }, 5],
    extra: 'dropped',
  });
  eq(c.criteria.map(x => x.id), ['q', 'qx'], 'a repeated id is made unique');
  eq(c.criteria[0].levels, ['a', 'b', '', ''], 'levels are padded to four');
  eq(c.criteria[1].levels.length, 4, 'and cut to four');
  eq(c.criteria[1].max, 4, 'a max out of range falls back to 4');
  eq(c.projects, [{ name: 'P', scores: { qx: 3 } }], 'a score above max and a score for no criterion are dropped; unknown fields go');
  eq(Object.keys(c), ['criteria', 'projects'], 'only the two fields are kept');
  const j = J.create(['A', 'B']);
  J.setScore(j, 1, 'board', 3);
  eq(J.clean(JSON.parse(JSON.stringify(j))), j, 'a clean field survives a round trip unchanged');
}

console.log(`  ${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
