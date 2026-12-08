// plan.test.mjs — 049's rotation plan (btmg-plan.js, E13 session 2). Pure Node.
//
//   node Tools/book-tasting-menu-generator/test/plan.test.mjs
//
// Holds down: every group sits at every table exactly once over a run; the grid is
// Rotation.computeAssignment's; the settings' defaults and limits; which course a
// table holds; the ten prompts and the three a card takes.

import assert from 'node:assert/strict';
import '../../../_shared/rotation.js';
import '../btmg-plan.js';

const { BtmgPlan, Rotation } = globalThis;
let passed = 0;
const test = (name, fn) => { fn(); passed++; console.log('  ok ' + name); };
const range = (n, from = 1) => Array.from({ length: n }, (_, i) => i + from);

/* Every group, followed round by round, visits tables 1..T once each. */
function eachGroupVisitsEveryTableOnce(p) {
  for (const g of range(p.groups)) {
    const visited = [];
    for (let r = 0; r < p.rounds; r++) {
      const at = p.grid.map((row, t) => row[r].includes(g) ? t : -1).filter(t => t >= 0);
      assert.equal(at.length, 1, `group ${g} is at one table in round ${r + 1}`);
      visited.push(at[0]);
    }
    assert.deepEqual([...visited].sort((a, b) => a - b), range(p.tables, 0), `group ${g} visits every table once`);
  }
}

test('5 tables, 6 groups, 5 minutes: 5 rounds, each group at every table once', () => {
  const p = BtmgPlan.build({ tables: 5, groups: 6, minutes: 5 });
  assert.deepEqual([p.tables, p.groups, p.minutes, p.rounds], [5, 6, 5, 5]);
  eachGroupVisitsEveryTableOnce(p);
  // table 1 round by round: groups 1 and 6 start there, then 5, 4, 3, 2 follow
  assert.deepEqual(p.grid[0], [[1, 6], [5], [4], [3], [2]]);
});

test('4, 5 and 7 groups at fewer tables than groups', () => {
  for (const [tables, groups] of [[3, 4], [3, 5], [4, 5], [3, 7], [5, 7], [6, 7]]) {
    const p = BtmgPlan.build({ tables, groups, minutes: 5 });
    assert.equal(p.rounds, tables);
    eachGroupVisitsEveryTableOnce(p);
    // no table is empty, and no table holds two more groups than another
    for (let r = 0; r < p.rounds; r++) {
      const sizes = p.grid.map(row => row[r].length);
      assert.ok(Math.min(...sizes) >= 1 && Math.max(...sizes) - Math.min(...sizes) <= 1, `${tables}x${groups} round ${r + 1}: ${sizes}`);
    }
  }
});

test('4 and 5 groups at 5 tables: each still visits every table once', () => {
  for (const groups of [4, 5]) eachGroupVisitsEveryTableOnce(BtmgPlan.build({ tables: 5, groups, minutes: 5 }));
});

test('every size the page allows holds the property, and matches Rotation.computeAssignment', () => {
  for (let tables = 1; tables <= 12; tables++) for (let groups = 2; groups <= 12; groups++) {
    const p = BtmgPlan.build({ tables, groups, minutes: 5 });
    eachGroupVisitsEveryTableOnce(p);
    for (let r = 0; r < p.rounds; r++) {
      assert.deepEqual(p.grid.map(row => row[r]), Rotation.computeAssignment(range(groups), tables, r));
    }
  }
});

test('defaults: a table per course up to 12, a group per table, five minutes', () => {
  assert.deepEqual(BtmgPlan.settings(null, 5), { tables: 5, groups: 5, minutes: 5 });
  assert.deepEqual(BtmgPlan.settings(undefined, 20), { tables: 12, groups: 12, minutes: 5 });
  assert.deepEqual(BtmgPlan.settings(null, 1), { tables: 1, groups: 2, minutes: 5 });
  assert.deepEqual(BtmgPlan.settings(null, 0), { tables: 1, groups: 2, minutes: 5 });
});

test('saved values are kept, clamped, and junk falls back', () => {
  assert.deepEqual(BtmgPlan.settings({ tables: 4, groups: 6, minutes: 8 }, 9), { tables: 4, groups: 6, minutes: 8 });
  assert.deepEqual(BtmgPlan.settings({ tables: 40, groups: 1, minutes: 0 }, 3), { tables: 12, groups: 2, minutes: 1 });
  assert.deepEqual(BtmgPlan.settings({ tables: '', groups: 'x', minutes: '999' }, 3), { tables: 3, groups: 3, minutes: 60 });
  assert.deepEqual(BtmgPlan.settings({ tables: '2.6' }, 3), { tables: 3, groups: 3, minutes: 5 });
  assert.deepEqual(BtmgPlan.settings('nonsense', 3), { tables: 3, groups: 3, minutes: 5 });
});

test('a table holds its course; more tables start over, fewer leave courses off', () => {
  const courses = ['A', 'B', 'C'];
  assert.deepEqual(range(5, 0).map(t => BtmgPlan.courseFor(courses, t)), ['A', 'B', 'C', 'A', 'B']);
  assert.equal(BtmgPlan.courseFor([], 0), null);
  assert.deepEqual(BtmgPlan.unseated(courses, 2), ['C']);
  assert.deepEqual(BtmgPlan.unseated(courses, 3), []);
  assert.deepEqual(BtmgPlan.unseated(courses, 8), []);
});

test('ten prompts, each imperative-length and distinct', () => {
  assert.equal(BtmgPlan.PROMPTS.length, 10);
  assert.equal(new Set(BtmgPlan.PROMPTS).size, 10);
  for (const p of BtmgPlan.PROMPTS) {
    assert.ok(p.split(/\s+/).length <= 20, 'at most 20 words: ' + p);
    assert.ok(/^[A-Z].*[.?]$/.test(p), 'a sentence: ' + p);
    assert.ok(!/&\w+;|&#/.test(p), 'no entity text: ' + p);
  }
});

test('a card takes three, and neighbouring cards share none', () => {
  for (let i = 0; i < 40; i++) {
    const mine = BtmgPlan.promptsFor(i), next = BtmgPlan.promptsFor(i + 1);
    assert.equal(new Set(mine).size, 3);
    assert.ok(mine.every(p => BtmgPlan.PROMPTS.includes(p)));
    assert.ok(!mine.some(p => next.includes(p)), `cards ${i} and ${i + 1} differ`);
  }
  // ten cards in a row use every prompt
  assert.equal(new Set(range(10, 0).flatMap(i => BtmgPlan.promptsFor(i))).size, 10);
});

console.log(`\n${passed} passed, 0 failed`);
