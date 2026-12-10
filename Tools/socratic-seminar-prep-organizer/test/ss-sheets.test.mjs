// ss-sheets.test.mjs — 084's four printables, pure (G21 part B, AI-268).
//
//   node Tools/socratic-seminar-prep-organizer/test/ss-sheets.test.mjs   (npm run test:seminar-sheets-core)
//
// The builders are held against expectations worked out here from the raw record, over 3,000 seeded
// seminars (rosters of 0 to 40, shuffled orders with strays and repeats, fishbowls, missing groups and
// tallies, entries with no name): who observes whom, how many sheets, where the cut lines go, and that
// the participation table is `tallies` exactly. Nothing a teacher typed is ever markup, the record is
// not written to, and "undefined"/"null"/"NaN" never reach paper. Exits 1 on any failure.
import fs from 'node:fs';
import '../ss-queue.js';
import '../ss-sheets.js';

const { SSSheets } = globalThis;

let passed = 0, failed = 0;
const eq = (a, b, label) => {
  if (JSON.stringify(a) === JSON.stringify(b)) { passed++; return true; }
  failed++; if (failed < 30) console.log(`  FAIL ${label} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);
  return false;
};

const freeze = o => { if (o && typeof o === 'object') { Object.values(o).forEach(freeze); Object.freeze(o); } return o; };
let seed = 268;
const rnd = () => { seed = (seed * 48271) % 2147483647; return seed / 2147483647; };
const int = k => Math.floor(rnd() * k);

const NASTY = ['<img src=x onerror=1>', 'A & B "q"', 'Zoë Ñúñez', 'Wwwwwwwwwwwwwwwwwwwwwwwwwwwwww'];
function seminar() {
  const size = int(8) === 0 ? int(3) : int(41);
  const roster = [];
  for (let i = 0; i < size; i++) {
    const r = { id: 's' + i, name: int(10) === 0 ? NASTY[int(NASTY.length)] + ' ' + i : 'Student ' + i };
    if (int(25) === 0) r.name = [undefined, '', '  ', null][int(4)];
    roster.push(r);
  }
  const order = roster.map(r => r.id);
  for (let i = order.length - 1; i > 0; i--) { const j = int(i + 1); [order[i], order[j]] = [order[j], order[i]]; }
  if (int(6) === 0) order.push('gone', order[0]);
  const fishbowl = rnd() < 0.5;
  const allOne = int(8) === 0 ? (rnd() < 0.5 ? 'inner' : 'outer') : null;
  const groups = {}, tallies = {};
  for (const r of roster) {
    if (int(5)) groups[r.id] = allOne || (rnd() < 0.5 ? 'inner' : 'outer'); else if (allOne) groups[r.id] = allOne;
    if (int(6)) tallies[r.id] = { c: int(12), b: int(5), e: int(3) };
  }
  return freeze({
    name: int(5) ? 'Rivers ' + int(100) : '<b>x</b>', question: int(3) ? 'Who decides?' : '', sourceTitle: 's',
    date: int(3) ? 'Friday, period 3' : '', roster, order: order.filter(x => x !== undefined), fishbowl, groups, tallies
  });
}

/* the expectation, from the record alone */
function expected(d) {
  const named = {};
  for (const r of d.roster) if (typeof r.name === 'string' && r.name.trim()) named[r.id] = r.name;
  const all = [...new Set(d.order)].filter(id => id in named);
  const outer = all.filter(id => d.groups[id] === 'outer');
  const inner = d.fishbowl ? all.filter(id => d.groups[id] !== 'outer') : all;
  return { named, all, outer, inner };
}

/* a document that only knows textContent: markup could not be made if it were asked for */
const fakeDoc = { createElement: tag => ({ tag, className: '', textContent: '', kids: [], appendChild(k) { this.kids.push(k); } }) };
const flat = el => el.kids.length ? el.kids.flatMap(flat) : [el.textContent];
const find = (node, test) => (test(node) ? [node] : []).concat((node.kids || []).flatMap(k => find(k, test)));
const has = cls => node => (' ' + node.cls + ' ').includes(' ' + cls + ' ');
const textOf = node => node.kids ? node.kids.map(textOf).join(' ') : (node.text || '');
const tags = t => node => node.tag === t;
const bodyRows = sheet => find(sheet, tags('tbody'))[0].kids;

for (let run = 0; run < 3000; run++) {
  const d = seminar();
  const x = expected(d);
  const at = `seminar ${run}`;

  const obs = SSSheets.observer(d);
  const watchers = d.fishbowl && x.outer.length && x.inner.length ? x.outer.map(id => x.named[id]) : [''];
  const rows = x.inner.length ? x.inner.map(id => x.named[id]) : new Array(12).fill('');
  eq(obs.sheets.length, watchers.length, `${at}: one observer sheet an outer-circle student, else one`);
  eq(obs.sheets.map(s => { const span = find(s, has('ss-field'))[0].kids[1]; return span.text || ''; }), watchers, `${at}: the observers, in order`);
  for (const s of obs.sheets) {
    eq(bodyRows(s).map(r => r.kids[0].text || ''), rows, `${at}: the rows are the inner circle, in order`);
    eq(bodyRows(s).every(r => r.kids.length === 4 && r.kids.slice(1).every(c => find(c, has('ss-box')).length === 5)), true, `${at}: three moves, five boxes each`);
    eq(has('ss-dense')(s), rows.length > 18, `${at}: dense over 18 rows`);
    eq(has('pk-page')(s), true, `${at}: a page each`);
  }

  const ref = SSSheets.reflection(d);
  const who = x.all.length ? x.all.map(id => x.named[id]) : ['', ''];
  eq(ref.sheets.map(s => find(s, has('ss-field'))[0].kids[1].text || ''), who, `${at}: a reflection slip a student, in the speaking order`);
  eq(ref.sheets.map(has('pk-cut')), who.map((_, i) => i % 2 === 0), `${at}: a cut line under the upper slip of each pair`);
  eq(ref.sheets.every(s => has('pk-half')(s) && find(s, has('ss-rating'))[0].kids.length === 4 && find(s, has('ss-line')).length === 6), true, `${at}: half sheets with a 1-4 rating`);

  const part = SSSheets.participation(d, 'Tuesday, October 6, 2026');
  const want = x.all.map(id => {
    const t = d.tallies[id] || { c: 0, b: 0, e: 0 };
    return [x.named[id]].concat(d.fishbowl ? [d.groups[id] === 'outer' ? 'Outer' : 'Inner'] : []).concat([String(t.c), String(t.b), String(t.e), '']);
  });
  eq(part.sheets.length, 1, `${at}: one participation table`);
  eq(bodyRows(part.sheets[0]).map(r => r.kids.map(c => c.text || '')), want, `${at}: the table is the tallies exactly`);
  eq(find(part.sheets[0], tags('thead'))[0].kids[0].kids.length, d.fishbowl ? 6 : 5, `${at}: a Circle column only in a fishbowl`);
  eq(textOf(part.sheets[0]).includes('Tuesday, October 6, 2026'), true, `${at}: today's date`);

  for (const built of [SSSheets.poster(), obs, ref, part]) {
    for (const s of built.sheets) {
      const el = SSSheets.render(s, fakeDoc);
      const words = flat(el);
      if (words.some(w => /\bundefined\b|\bnull\b|\bNaN\b/.test(w))) eq(words.filter(w => /undefined|null|NaN/.test(w)), [], `${at}: no "undefined" on paper`);
    }
  }
}

/* markup in a name stays text */
const evil = freeze({ name: 'n', roster: [{ id: 'a', name: '<img src=x onerror=1>' }], order: ['a'], groups: {}, tallies: {} });
const el = SSSheets.render(SSSheets.participation(evil, 't').sheets[0], fakeDoc);
eq([flat(el).includes('<img src=x onerror=1>'), JSON.stringify(el).includes('"tag":"img"')], [true, false], 'a name with markup is text');

/* the paper */
eq([SSSheets.poster(), SSSheets.observer(evil), SSSheets.reflection(evil), SSSheets.participation(evil, 't')].map(b => b.page.orientation),
  ['landscape', 'portrait', 'portrait', 'portrait'], 'only the poster is landscape');

/* the poster */
eq([SSSheets.STEMS.length, SSSheets.STEMS.every(g => g.stems.length === 4)], [5, true], 'five groups of four stems');
const stems = SSSheets.STEMS.flatMap(g => g.stems);
eq(new Set(stems).size, stems.length, 'no stem twice');
eq(['I agree because…', 'Could you say more about…?', 'On page __ the text says…'].every(s => stems.includes(s)), true, 'the spec’s three examples');

const src = fs.readFileSync(new URL('../ss-sheets.js', import.meta.url), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
eq(/localStorage|sessionStorage|indexedDB|innerHTML|insertAdjacent|fetch\(|Handoffs|Share\./.test(src), false, 'the module touches no storage, no markup sink and no link');

console.log(`ss-sheets: ${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
