// grade-bands.test.mjs — _shared/grade-bands.js (wishlist A1, WE09 part A), pure Node.
//
//   node Tools/grade-bands/test/grade-bands.test.mjs   (npm run test:grade-bands)
//
// Pins: the seven menu choices in order with their words; '' is grades 6–8 and only 6–8 (what ''
// meant on every page before a 9–12 row existed, so a saved setting or link of '' shows the same
// rows); 9 and 11 are the band ids, 10 and 12 fold into them, '9–10' / '11–12' strings read too;
// 'all' matches every known grade and nothing unknown; options() lists only what a tool has rows
// for; menu() fills a <select> (a small stand-in here) and keeps or picks the value as documented.
// Exits 1 on any failure.
import fs from 'node:fs';
import vm from 'node:vm';

const ctx = {}; ctx.globalThis = ctx; vm.createContext(ctx);
vm.runInContext(fs.readFileSync(new URL('../../../_shared/grade-bands.js', import.meta.url), 'utf8'), ctx);
const G = ctx.GradeBands;

let passed = 0, failed = 0;
const ok = (c, m) => { if (c) { passed++; return true; } failed++; console.log('  FAIL ' + m); return false; };
const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), `${m} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);

// ---- the choices ----
eq(G.OPTIONS.map(o => [o.value, o.label]), [
  ['', 'Grades 6–8'], ['6', 'Grade 6'], ['7', 'Grade 7'], ['8', 'Grade 8'],
  ['9', 'Grades 9–10'], ['11', 'Grades 11–12'], ['all', 'All grades 6–12'],
], 'the seven choices, in menu order');
eq(G.BANDS, [9, 11], 'the band ids are 9 and 11');
G.OPTIONS[0].label = 'changed';
eq(G.OPTIONS[0].label, 'changed', '(OPTIONS is a plain copy a caller may change)');
eq(G.label(''), 'Grades 6–8', 'a caller changing OPTIONS does not change the labels');

// ---- band() ----
for (const [g, want] of [[6, 6], [7, 7], [8, 8], [9, 9], [10, 9], [11, 11], [12, 11], ['7', 7], ['9', 9], ['10', 9], ['11', 11],
  ['9-10', 9], ['9–10', 9], ['11–12', 11], [' 8 ', 8], [5, null], [13, null], [8.5, null], ['', null], ['all', null], ['6–12', null],
  [null, null], [undefined, null], [NaN, null], ['x', null]]) {
  eq(G.band(g), want, `band(${JSON.stringify(g)})`);
}

// ---- label() ----
for (const [g, want] of [[6, 'Grade 6'], ['8', 'Grade 8'], [9, 'Grades 9–10'], [10, 'Grades 9–10'], ['11', 'Grades 11–12'], [12, 'Grades 11–12'],
  ['9–10', 'Grades 9–10'], ['', 'Grades 6–8'], [undefined, 'Grades 6–8'], ['all', 'All grades 6–12'], [5, ''], ['nope', '']]) {
  eq(G.label(g), want, `label(${JSON.stringify(g)})`);
}

// ---- matches(): '' is grades 6–8 and nothing else ----
const rows = [6, 7, 8, 9, 11];
const under = c => rows.filter(r => G.matches(r, c));
eq(under(''), [6, 7, 8], "'' (the default) is grades 6–8 only");
eq(under(undefined), [6, 7, 8], 'no choice at all is grades 6–8 too');
eq(under(null), [6, 7, 8], 'null is grades 6–8 too');
eq(under('7'), [7], 'one grade is that grade');
eq(under(8), [8], 'a number choice works the same');
eq(under('9'), [9], 'grades 9–10 is the 9 band');
eq(under('11'), [11], 'grades 11–12 is the 11 band');
eq(under('all'), rows, "'all' is every grade 6–12");
eq(under('5'), [], 'an unknown choice matches nothing');
ok(G.matches(10, '9') && G.matches(12, '11') && G.matches('11–12', '11'), 'a row of 10 or 12 (or a band string) sits in its band');
ok(!G.matches(5, 'all') && !G.matches(null, 'all') && !G.matches('', ''), 'a row with no known grade matches nothing, even all');

// ---- filter() ----
const data = [{ id: 'a', grade: 6 }, { id: 'b', grade: 9 }, { id: 'c', grade: 11 }, { id: 'd', grade: 8 }, { id: 'e', lvl: 9 }];
eq(G.filter(data, '').map(r => r.id), ['a', 'd'], "filter(rows, '') keeps the 6–8 rows");
eq(G.filter(data, 'all').map(r => r.id), ['a', 'b', 'c', 'd'], "filter(rows, 'all') keeps every graded row");
eq(G.filter(data, '9', 'lvl').map(r => r.id), ['e'], 'filter() reads another field when named');
eq(G.filter(null, ''), [], 'filter() of nothing is empty');

// ---- options() ----
const vals = p => G.options(p).map(o => o.value);
eq(vals([6, 7, 8]), ['', '6', '7', '8'], 'a 6–8 tool offers what it always did, under the new name');
eq(G.options([6, 7, 8])[0].label, 'Grades 6–8', 'its first choice reads Grades 6–8');
eq(vals([6, 8, 11]), ['', '6', '8', '11', 'all'], 'only the grades and bands the tool has rows for');
eq(vals([8, 7, 6, 9, 11, 9]), ['', '6', '7', '8', '9', '11', 'all'], 'all seven when every band has rows, in menu order');
eq(vals([9, 11]), ['9', '11'], 'a high-school-only tool has no 6–8 choice and no "all"');
eq(vals(['9–10', 12]), ['9', '11'], 'band strings and real grades count as present');
eq(vals([]), [], 'no rows, no choices');

// ---- menu(): a stand-in <select> ----
function fakeSelect() {
  const s = {
    children: [], _value: '',
    get firstChild() { return this.children[0] || null; },
    removeChild(n) { this.children.splice(this.children.indexOf(n), 1); },
    appendChild(n) { this.children.push(n); },
    get value() { return this._value; },
    set value(v) { this._value = this.children.some(c => c.value === v) ? v : (this.children[0] ? this.children[0].value : ''); },
  };
  s.ownerDocument = { createElement: () => ({ value: '', textContent: '' }) };
  return s;
}
{
  const s = fakeSelect();
  eq(G.menu(s, [6, 7, 8, 9, 11]), '', 'a fresh menu picks Grades 6–8');
  eq(s.children.map(c => [c.value, c.textContent]), G.options([6, 7, 8, 9, 11]).map(o => [o.value, o.label]), 'menu() writes options() into the select');
  s.value = '11';
  eq(G.menu(s, [6, 7, 8, 9, 11]), '11', 'filling it again keeps what it held');
  eq(s.children.length, 7, '... and does not add a second set');
  eq(G.menu(s, [6, 7, 8, 9, 11], '9'), '9', 'a value asked for wins');
  eq(G.menu(s, [6, 7, 8, 9, 11], 9), '9', 'a number value works the same');
  eq(G.menu(s, [6, 7, 8], '11'), '', 'a value the tool has no rows for falls back to Grades 6–8');
  eq(s.value, '', '... and the select says so');
  const h = fakeSelect();
  eq(G.menu(h, [9, 11]), '9', 'with no 6–8 rows the first band is picked');
  eq(G.menu(fakeSelect(), []), '', 'an empty menu reads as ""');
}

console.log(`\ngrade-bands: ${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
