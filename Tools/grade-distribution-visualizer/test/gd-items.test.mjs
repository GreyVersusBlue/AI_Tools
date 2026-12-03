// gd-items.test.mjs — GradeItems (Tools/grade-distribution-visualizer/gd-items.js), Path 16 P3 step 1.
// Named cases for the per-question reader: the name column, the header, a points-possible row, the
// default maximum, blanks, unreadable and over-maximum cells, the priority order and its ties, the
// tiers at the line and at the edge of the watch band, and the chart data (percent MISSED); then
// each rule is checked against a deliberately broken copy of the module, which must fail it.
//   node Tools/grade-distribution-visualizer/test/gd-items.test.mjs   (npm run test:gd-items)
// Pure Node, no browser, no port. Exits 1 on any failure.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const site = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const read = (p) => fs.readFileSync(path.join(site, p), 'utf8');
const PASTE = read('_shared/paste-table.js');
const ITEMS = read('Tools/grade-distribution-visualizer/gd-items.js');

function load(mutate) {
  let src = ITEMS;
  if (mutate) { const o = mutate(src); if (o === src) throw new Error('mutant changed nothing'); src = o; }
  const ctx = {}; ctx.window = ctx; vm.createContext(ctx);
  vm.runInContext(PASTE, ctx); vm.runInContext(src, ctx);
  return ctx.GradeItems;
}

const near = (a, b) => Math.abs(a - b) < 1e-9;

function check(G) {
  const bad = [];
  const ok = (c, m) => { if (!c) bad.push(m); };

  // 1. names + header, right/wrong 1/0, no points row: out of the highest score in the column
  let r = G.analyze('Name,Q1,Q2,Q3\nAda,1,0,1\nBo,1,0,0\nCy,1,1,0\nDi,0,0,0');
  ok(r.hasNames && !r.maxGiven && r.students === 4, 'names, header, 4 students');
  ok(r.questions.map(q => q.label).join() === 'Q1,Q2,Q3', 'header labels kept');
  ok(near(r.questions[0].pct, 0.75) && near(r.questions[1].pct, 0.25) && near(r.questions[2].pct, 0.25), 'percent correct from 1/0');
  ok(r.order.join() === '1,2,0', 'priority: lowest first, tie Q2 before Q3 (question order)');
  ok(r.questions[0].missed === 1 && r.questions[0].full === 3, 'missed and full-credit counts');
  ok(r.questions[1].zero === 3, 'zero count');

  // 2. no names, no header: Q1..Qn
  r = G.analyze('4\t2\n3\t2\n4\t1');
  ok(!r.hasNames && r.questions.map(q => q.label).join() === 'Q1,Q2', 'bare numbers read as Q1, Q2');
  ok(r.questions[0].max === 4 && near(r.questions[0].pct, 11 / 12), 'default maximum is the highest score in the column');

  // 3. points possible row
  r = G.analyze('Name\tQ1\tQ2\nPoints possible\t4\t2\nAda\t2\t2\nBo\t4\t1');
  ok(r.maxGiven && r.questions[0].max === 4 && r.questions[1].max === 2, 'points row read');
  ok(near(r.questions[0].pct, 0.75) && near(r.questions[1].pct, 0.75), 'percent against the stated maximum');
  ok(r.students === 2, 'the points row is not a student');

  // 4. blank = not attempted
  r = G.analyze('Name,Q1,Q2\nAda,1,\nBo,0,1\nCy,1,1');
  ok(r.questions[1].n === 2 && r.questions[0].n === 3, 'a blank cell leaves the student out of that question');
  ok(near(r.questions[1].pct, 1), 'percent over the attempted only');

  // 5. unreadable, negative and over-maximum cells are named by line, never guessed
  r = G.analyze('Name,Q1,Q2\nMax,4,2\nAda,x,2\nBo,-1,3\nCy,4,1');
  ok(r.problems.length === 3, 'three cells named: ' + r.problems.length);
  ok(r.problems.some(p => p.line === 3 && p.label === 'Q1' && /not a number/.test(p.why)), 'the x is named with its line and column');
  ok(r.problems.some(p => p.line === 4 && /negative/.test(p.why)), 'the negative is named');
  ok(r.problems.some(p => p.line === 4 && p.label === 'Q2' && /over the 2/.test(p.why)), 'the over-maximum is named');
  ok(r.questions[0].n === 1 && r.questions[1].n === 2, 'those cells are left out of n');

  // 6. all-zero column is out of 1; a column nobody attempted is left out of the order
  r = G.analyze('Name,Q1,Q2\nAda,0,\nBo,0,');
  ok(r.questions[0].max === 1 && r.questions[0].pct === 0, 'all-zero column is out of 1');
  ok(r.questions[1].n === 0 && r.questions[1].pct === null && r.order.join() === '0', 'unattempted question stays out of the order');

  // 7. tiers at the line and at the edge of the band
  ok(G.tier(0.69, 70) === 'reteach' && G.tier(0.70, 70) === 'watch', 'reteach below the line, watch at it');
  ok(G.tier(0.799, 70) === 'watch' && G.tier(0.80, 70) === 'secure', 'watch ends 10 points above the line');
  ok(G.tier(0.45, 40) === 'watch' && G.tier(0.5, 60) === 'reteach', 'the line moves the tiers');
  ok(G.tier(0.7) === 'watch', 'no line given: 70');

  // 8. chart data is percent MISSED in question order
  r = G.analyze('Name,Q1,Q2\nAda,1,0\nBo,1,0\nCy,0,0\nDi,1,1');
  const ch = G.chart(r);
  ok(ch.categories.join() === 'Q1,Q2' && ch.series[0].values.join() === '25,75', 'chart: Q1 25% missed, Q2 75% missed, in question order');
  ok(G.chart(G.analyze('Name,Q1,Q2\nAda,1,\nBo,1,')).categories.join() === 'Q1', 'chart leaves out a question nobody attempted');

  // 9. empty, headers only, a name column and nothing else
  ok(G.analyze('').questions.length === 0, 'empty paste');
  ok(G.analyze('Name\nAda\nBo').questions.length === 0, 'a name column alone has no questions');

  // 10. ragged lines are named
  r = G.analyze('Name,Q1,Q2\nAda,1,1\nBo,1');
  ok(r.ragged.length === 1 && r.ragged[0].line === 3, 'the short line is named');

  // 11. a comma paste and a tab paste agree; a percent sign and a stray space are tolerated
  const a = G.analyze('Name,Q1\nAda,50%\nBo,100%'), b = G.analyze('Name\tQ1\nAda\t50 %\nBo\t100%');
  ok(near(a.questions[0].pct, b.questions[0].pct) && near(a.questions[0].pct, 0.75), 'delimiters agree');

  // 12. no student name reaches the result
  ok(!JSON.stringify(G.analyze('Name,Q1\nZelda Quimby,1\nBo,0')).includes('Zelda'), 'no name in the result');

  // 13. section against section: matched by question label, gap in points, flag at 15
  const A = G.analyze('Name,Q1,Q2,Q3\nAda,1,1,1\nBo,1,1,0\nCy,1,0,1\nDi,1,1,1');
  const B = G.analyze('Name,Q1,Q2,Q4\nEd,1,0,1\nFi,0,0,1\nGu,1,0,0\nHa,1,1,1');
  const cmp = G.compare([{ label: '3rd', res: A }, { label: '6th', res: B }]);
  ok(cmp.labels.join() === '3rd,6th', 'section labels kept in order');
  ok(cmp.rows.map(r => r.label).join() === 'Q1,Q2,Q3,Q4', 'questions in order of first appearance, union of both');
  ok(cmp.rows[0].pcts.join() === '100,75' && cmp.rows[0].gap === 25 && cmp.rows[0].flagged, 'Q1: 100 vs 75 is a 25-point gap, flagged');
  ok(cmp.rows[1].pcts.join() === '75,25' && cmp.rows[1].gap === 50, 'Q2: 75 vs 25');
  ok(cmp.rows[2].pcts.join() === '75,' && cmp.rows[2].pcts[1] === null && cmp.rows[2].gap === null && !cmp.rows[2].flagged, 'Q3 only in one section: no gap');
  ok(cmp.rows[3].pcts[0] === null && cmp.rows[3].pcts[1] === 75, 'Q4 only in the second');
  const C = G.analyze('Name,Q1\nAda,0.86\nBo,1');
  const D = G.analyze('Name,Q1\nAda,0.7\nBo,1');
  ok(G.compare([{ label: 'a', res: C }, { label: 'b', res: D }]).rows[0].gap === 8 && !G.compare([{ label: 'a', res: C }, { label: 'b', res: D }]).flagged, 'an 8-point gap is not flagged');
  ok(G.compare([{ label: 'a', res: A }, { label: 'b', res: A }]).rows.every(r => r.gap === 0), 'the same section twice: no gap');
  // 14. the plain-language page
  const base = { name: 'Unit 4', n: 10, mean: 70, median: 78, stdev: 18, min: 0, max: 99, letters: { A: 2, B: 3, C: 1, D: 2, F: 2 }, zeros: 1, compare: [], sections: [], line: 70 };
  let nr = G.narrate(base);
  ok(nr[0].h === 'How the class did' && /10 scores were read/.test(nr[0].t) && /mean was 70/.test(nr[0].t) && /median 78/.test(nr[0].t), 'overview names n, mean and median');
  ok(/50% of the class earned an A or B, and 40% earned a D or F/.test(nr[0].t), 'letter shares');
  ok(/pulling the mean below the median/.test(nr[0].t), 'mean 8 under the median: low scores pull it down');
  ok(/widely spread/.test(nr[0].t), 'stdev 18 is wide');
  ok(nr.some(x => x.h === 'Zeros' && /1 score was exactly 0 \(10%/.test(x.t)), 'one zero, singular');
  ok(G.narrate(Object.assign({}, base, { mean: 78.5, median: 78, stdev: 10, zeros: 0 }))[0].t.includes('close, so the average is a fair picture'), 'close mean and median');
  ok(G.narrate(Object.assign({}, base, { mean: 84, median: 78 }))[0].t.includes('pulling the mean above'), 'high scores pull it up');
  ok(G.narrate(Object.assign({}, base, { stdev: 5 }))[0].t.includes('tightly bunched'), 'small stdev is tight');
  ok(!G.narrate(Object.assign({}, base, { zeros: 0 })).some(x => x.h === 'Zeros'), 'no zeros: no zeros paragraph');
  nr = G.narrate(Object.assign({}, base, { compare: [{ name: 'Unit 3', mean: 75 }, { name: 'Unit 2', mean: 71 }, { name: 'Unit 1', mean: 70 }] }));
  ok(nr.find(x => x.h === 'Compared with Unit 3').t === 'The mean is 5 points lower than on Unit 3.', 'lower than the earlier unit');
  ok(nr.find(x => x.h === 'Compared with Unit 2').t === 'The mean is 1 point lower than on Unit 2.', 'one point, singular');
  ok(nr.find(x => x.h === 'Compared with Unit 1').t === 'The mean is the same as Unit 1\u2019s.', 'the same mean');
  const S1 = { label: '3rd', res: A }, S2 = { label: '6th', res: B };
  nr = G.narrate(Object.assign({}, base, { sections: [S1], line: 80 }));
  const qs = nr.find(x => x.h === 'Questions');
  ok(qs && /question was below 80% correct|questions were below 80% correct/.test(qs.t) && /Q2 \(75%\)/.test(qs.t) && /strongest was Q1 at 100%/.test(qs.t), 'questions paragraph names the weak ones and the strongest: ' + (qs && qs.t));
  ok(/No question fell below 50% correct/.test(G.narrate(Object.assign({}, base, { sections: [S1], line: 50 })).find(x => x.h === 'Questions').t), 'none below the line');
  nr = G.narrate(Object.assign({}, base, { sections: [S1, S2], line: 70 }));
  ok(nr.some(x => x.h === 'Questions \u2014 3rd') && nr.some(x => x.h === 'Questions \u2014 6th'), 'a paragraph per section when there are several');
  ok(/differed most on Q2 \(3rd 75%, 6th 25%\), Q1 \(3rd 100%, 6th 75%\)\./.test(nr.find(x => x.h === 'Sections differed').t), 'sections differed names the question and both figures: ' + nr.find(x => x.h === 'Sections differed').t);
  ok(G.narrate(Object.assign({}, base, { n: 0 }))[0].h === 'About these numbers', 'no scores: only the caveat');
  ok(nr[nr.length - 1].h === 'About these numbers', 'the caveat is last');

  // 14b. (G18) close to the next grade
  const CUT = { A: 90, B: 80, C: 70, D: 60 };
  let nm = G.nearMiss([88, 89, 90, 78], CUT, 2);
  ok(nm.length === 2 && nm[0].letter === 'A' && nm[0].count === 2 && nm[0].scores.join() === '88,89' && nm[1].letter === 'B' && nm[1].count === 1 && nm[1].scores.join() === '78', 'spec case: A 2 (88, 89), B 1 (78): ' + JSON.stringify(nm));
  ok(G.nearMiss([90, 80, 70, 60, 100, 0], CUT, 2).length === 0, 'at a cutoff is not below it; nobody close: empty');
  ok(G.nearMiss([87.9, 88], CUT, 2).map(r => r.count).join() === '1', 'the band starts at cut - within, inclusive');
  ok(G.nearMiss([89.5, 89.4], CUT, 0.5).map(r => r.count + ':' + r.scores.join()).join() === '1:89.5', 'fractional points and scores');
  nm = G.nearMiss([68, 72], CUT, 15);
  ok(nm.map(r => r.letter + r.count).join() === 'B1,C1', 'a wide band stops at the next cutoff down: 68 counts for C only, 72 for B: ' + JSON.stringify(nm));
  ok(G.nearMiss([52], CUT, 10).map(r => r.letter).join() === 'D', 'an F close to a D');
  ok(G.nearBand(94, { A: 90, B: 95, C: 70, D: 60 }, 2) === null, 'cutoffs out of order: a score the table calls an A is not close to a B');
  ok(G.nearBand(78, CUT, 2) === 'B' && G.nearBand(75, CUT, 2) === null && G.nearBand(78, CUT, 0) === null, 'nearBand');
  ok(G.nearSentence(G.nearMiss([88, 89, 90, 78], CUT, 2), 2) === '2 students are within 2 points of an A; 1 within 2 of a B.', 'sentence: ' + G.nearSentence(G.nearMiss([88, 89, 90, 78], CUT, 2), 2));
  ok(G.nearSentence(G.nearMiss([69.5], CUT, 1), 1) === '1 student is within 1 point of a C.', 'sentence, singular: ' + G.nearSentence(G.nearMiss([69.5], CUT, 1), 1));
  ok(G.nearSentence([], 2) === '', 'no one close: no sentence');
  const before = JSON.stringify(G.narrate(base));
  ok(JSON.stringify(G.narrate(Object.assign({}, base, { near: [], nearWithin: 3 }))) === before, 'narrate unchanged when no one is close');
  ok(!G.narrate(base).some(x => x.h === 'Close to the next grade'), 'narrate unchanged without near');
  nr = G.narrate(Object.assign({}, base, { near: G.nearMiss([88, 89, 78], CUT, 2), nearWithin: 2 }));
  ok(nr.length === G.narrate(base).length + 1 && nr.find(x => x.h === 'Close to the next grade').t === '2 students are within 2 points of an A; 1 within 2 of a B.', 'narrate adds one paragraph');
  ok(nr.findIndex(x => x.h === 'Close to the next grade') === nr.findIndex(x => x.h === 'Zeros') + 1, 'after the zeros paragraph');

  // 15. (AI-56, H4) a student whose name starts "Max" is a student, not the points-possible row;
  // the label must be the whole cell ("Max", "Max points", "Points possible:", "Out of")
  r = G.analyze('Name\tQ1\tQ2\nAna\t2\t2\nMax Chen\t1\t0\nBo\t2\t1');
  ok(!r.maxGiven && r.students === 3 && r.problems.length === 0, 'Max Chen is a student: ' + JSON.stringify(r.problems));
  ok(r.questions[0].max === 2 && r.questions[0].n === 3 && near(r.questions[0].pct, 5 / 6), 'Q1 out of 2 over three students');
  ok(!G.analyze('Name,Q1\nTotally Real,1\nBo,0').maxGiven && !G.analyze('Name,Q1\nPointsetter Jo,1\nBo,0').maxGiven, 'a name that starts with a label word is a student');
  ['Max points', 'Points possible:', 'Out of', 'Maximum', 'Total points', 'Possible'].forEach(lab => {
    const m = G.analyze('Name,Q1,Q2\n' + lab + ',4,2\nAda,2,2');
    ok(m.maxGiven && m.students === 1 && m.questions[0].max === 4, 'points row label "' + lab + '" still read');
  });

  // 16. (AI-56, H4) a header of question numbers is a header
  r = G.analyze('Name\t1\t2\t3\nAda\t1\t0\t1\nBo\t1\t0\t1\nCy\t0\t0\t1');
  ok(r.students === 3 && r.questions.map(q => q.label).join() === '1,2,3', 'numbered header read as labels: ' + r.questions.map(q => q.label).join() + ' / ' + r.students);
  ok(r.questions[1].pct === 0 && near(r.questions[2].pct, 1), 'Q2 0%, Q3 100% once the header is not a student');
  r = G.analyze('Student,Q1,Q2\nPoints,2,2\nAda,1,2');
  ok(r.maxGiven && r.questions.map(q => q.label).join() === 'Q1,Q2', 'a word header still read');
  r = G.analyze('Ada\t1\t2\t3\nBo\t1\t0\t1');
  ok(r.students === 2 && r.questions.map(q => q.label).join() === 'Q1,Q2,Q3', 'a student who scored 1, 2, 3 is still a student');
  r = G.analyze('Name\t1\t3\nAda\t1\t0\nBo\t1\t0');
  ok(r.students === 3, 'numbers that are not 1, 2, 3, ... are not a header');

  // 17. (AI-56, H4) one stray word in an all-number first column does not make it a name column
  r = G.analyze('2\t1\t1\nab\t0\t1\n1\t1\t0\n2\t1\t1');
  ok(!r.hasNames && r.questions.length === 3 && r.questions[0].label === 'Q1', 'Q1 kept, not turned into names: ' + r.questions.map(q => q.label).join());
  ok(r.problems.length === 1 && r.problems[0].line === 2 && r.problems[0].label === 'Q1' && r.questions[0].n === 3, 'the ab is named in Q1, not guessed');
  ok(G.analyze('Ada\t1\nBo\t0\n7\t1').hasNames, 'mostly names: still a name column');

  // (the label must be the whole cell even where a points row may stand: first or last)
  ok(!G.analyze('Name\tQ1\nMax Chen\t1\nBo\t2').maxGiven && !G.analyze('Name\tQ1\nBo\t2\nMax Chen\t1').maxGiven, 'Max Chen first or last is a student');
  // 18. (AI-68, R1) a student called exactly "Max" in the middle of a first-name list is a student
  r = G.analyze('Name,Q1,Q2\nAna,2,2\nMax,1,0\nBo,2,1');
  ok(!r.maxGiven && r.students === 3 && r.problems.length === 0, 'middle Max is a student: ' + JSON.stringify(r.problems));
  ok(r.questions[0].max === 2 && r.questions[0].n === 3 && near(r.questions[0].pct, 5 / 6) && r.questions[1].n === 3 && near(r.questions[1].pct, 0.5), 'Q1 out of 2 and Q2 out of 2 over three students');
  r = G.analyze('Name,Q1,Q2\nAna,2,2\nTotal,1,0\nBo,2,1');
  ok(!r.maxGiven && r.students === 3, 'middle Total is a student too');
  // ... but a labelled row last, or first, or in the middle above every score, is still the points row
  r = G.analyze('Name,Q1,Q2\nAna,2,1\nBo,1,1\nMax,4,2');
  ok(r.maxGiven && r.students === 2 && r.questions[0].max === 4 && r.questions[1].max === 2, 'last Max row is read as points possible');
  r = G.analyze('Name,Q1,Q2\nAna,2,1\nMax,4,2\nBo,1,1');
  ok(r.maxGiven && r.students === 2 && r.questions[0].max === 4, 'middle Max row above every score is read as points possible');
  r = G.analyze('Name,Q1,Q2\nMax,4,2\nAna,2,1\nBo,1,1');
  ok(r.maxGiven && r.students === 2, 'first Max row is read as points possible');
  // a middle student "Max" is skipped for a real "Total" row at the foot
  r = G.analyze('Name,Q1\nAna,2\nMax,1\nBo,2\nTotal,3');
  ok(r.maxGiven && r.students === 3 && r.questions[0].max === 3, 'a middle Max is a student while the last Total row is the points row');
  return bad;
}

const MUTANTS = [
  ['percent against 100 not the maximum', s => s.replace('pct: n ? mean / max : null', 'pct: n ? mean / 100 : null')],
  ['ties in reverse question order', s => s.replace('a.pct - b.pct || a.index - b.index', 'a.pct - b.pct || b.index - a.index')],
  ['order highest first', s => s.replace('a.pct - b.pct || a.index', 'b.pct - a.pct || a.index')],
  ['blank counted as zero', s => s.replace("if (raw === '' || raw == null) continue;", 'if (raw == null) continue; if (raw === "") raw = "0";')],
  ['over-maximum kept', s => s.replace('if (stated && x.v > max) {', 'if (false) {')],
  ['band 5 not 10', s => s.replace('var WATCH_BAND = 10;', 'var WATCH_BAND = 5;')],
  ['at the line is reteach', s => s.replace('if (p < l) return', 'if (p <= l) return')],
  ['middle label row always the points row (AI-68)', s => s.replace('if (i !== 0 && i !== rows.length - 1 && !dominates(r)) return false;', '')],
  ['label row only when first or last (AI-68)', s => s.replace('!dominates(r)) return false;', 'true) return false;')],
  ['points row is a student', s => s.replace('if (!MAX_ROW.test(r.cells[0]) || P.toNumber(r.cells[0]) !== null) return false;', 'return false;')],
  ['chart shows percent correct', s => s.replace('(1 - q.pct) * 1000', 'q.pct * 1000')],
  ['name column not detected', s => s.replace('var first = hasNames ? 1 : 0;', 'var first = 0;')],
  ['gap not flagged', s => s.replace('gap >= GAP_FLAG', 'gap > 100')],
  ['gap in the wrong unit', s => s.replace('Math.round((Math.max.apply(null, have) - Math.min.apply(null, have)) * 10) / 10', '0')],
  ['questions matched by position', s => s.replace('x.label === label &&', 'true &&')],
  ['mean/median direction reversed', s => s.replace('if (gap <= -3) t += \' A few low', 'if (gap >= 3) t += \' A few low')],
  ['letters share uses D only', s => s.replace('(m.letters.D + m.letters.F) / n', 'm.letters.D / n')],
  ['plural always many', s => s.replace("(n === 1 ? one : many)", "many")],
  ['strongest is the weakest', s => s.replace('res.order[res.order.length - 1]', 'res.order[0]')],
  ['no zeros paragraph ever', s => s.replace('if (m.zeros > 0)', 'if (false)')],
  ['negative accepted', s => s.replace('v === null || v < 0', 'v === null')],
  ['points-row label not anchored (AI-56)', s => s.replace("out\\s+of)\\s*:?\\s*$/i;", "out\\s+of)\\b/i;")],
  ['numbered header not read (AI-56)', s => s.replace('!parsed.header && parsed.rows.length > 1 && numberedHeader', 'false && numberedHeader')],
  ['numbered header takes any numbers (AI-56)', s => s.replace("if (String(cells[i]).trim() !== String(i)) return false;", '')],
  ['near: at the cutoff counts (G18)', s => s.replace('if (score >= cut) return null;', 'if (score > cut) return null;')],
  ['near: no top-down stop (G18)', s => s.replace('if (score >= cut) return null;', 'if (score >= cut) continue;')],
  ['near: band not stopped at the next cutoff (G18)', s => s.replace('return lower < cut && lower > from ? lower : from;', 'return from;')],
  ['near: band start exclusive (G18)', s => s.replace('score >= nearFrom(cutoffs, i, within)', 'score > nearFrom(cutoffs, i, within)')],
  ['near: empty letters kept (G18)', s => s.replace('return out.filter(function (r) { return r.count > 0; });', 'return out;')],
  ['near: always "a" (G18)', s => s.replace("/^[AEF]/.test(letter) ? 'an ' + letter : ", '')],
  ['near: no paragraph (G18)', s => s.replace('if (m.near && m.near.length) out.push', 'if (false) out.push')],
  ['near: empty paragraph written (G18)', s => s.replace('if (m.near && m.near.length) out.push', 'if (m.near) out.push')],
  ['one word makes a name column (AI-56)', s => s.replace('(words > 0 && words > nums)', '(words > 0)')]
];

let failed = 0;
const base = check(load());
if (base.length) { failed++; base.forEach(m => console.log('  FAIL ' + m)); }
else console.log('  ok  gd-items cases');
for (const [name, m] of MUTANTS) {
  const bad = check(load(m));
  if (bad.length) console.log('  ok  mutant caught: ' + name);
  else { failed++; console.log('  FAIL mutant survived: ' + name); }
}
console.log(failed ? `${failed} FAILED` : 'gd-items: all passed');
process.exit(failed ? 1 : 0);
