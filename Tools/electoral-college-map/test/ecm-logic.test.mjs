// ecm-logic.test.mjs — 115 Electoral College Map's data and arithmetic (H14, AI-171).
// The spec's "Done when" for the pure half: both electoral-vote tables total 538; each past
// result's winners sum to its stated totals (2024 312-226, 2020 306-232, 2016 306-232 as won on
// election night, 2012 332-206); Maine's and Nebraska's chips are two statewide votes plus one per
// district. Then the click cycle, the 270 / 269-269 / no-majority lines, the class mock election
// (ties left open and listed) and the stored-state cleaner. Every state name must be in the
// vendored map data, and the winners lists are pinned in full so a typo in either table fails.
//   node Tools/electoral-college-map/test/ecm-logic.test.mjs   (npm run test:electoral-map)
// Pure Node, no browser, no port. Exits 1 on any failure.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as D from '../ecm-data.js';
import * as L from '../ecm-logic.js';

const site = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const bad = [];
let n = 0;
const ok = (c, m) => { n++; if (!c) bad.push(m); };
const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), m + ': got ' + JSON.stringify(a) + ', want ' + JSON.stringify(b));
const sum = o => Object.values(o).reduce((s, v) => s + v, 0);

/* 1. the tables */
for (const key of Object.keys(D.APPORTIONMENTS)) {
  const v = D.APPORTIONMENTS[key].votes;
  eq(Object.keys(v).length, 51, key + ' table has 50 states and DC');
  eq(sum(v), 538, key + ' table totals 538');
  for (const s of D.STATES) ok(Number.isInteger(v[s.abbr]) && v[s.abbr] >= 3, key + ': ' + s.abbr + ' has at least 3 votes');
  eq(sum(L.voteTable(key)), 538, key + ' units total 538');
  eq(L.units(key).length, 56, key + ': 51 places plus 5 districts');
  // ME and NE: two statewide plus one per district, equal to the state's own number.
  for (const [st, d] of Object.entries(D.DISTRICTS)) {
    const us = L.units(key).filter(u => u.state === st);
    eq(us.map(u => u.id), [st].concat(Array.from({ length: d }, (_, i) => st + '-' + (i + 1))), key + ': ' + st + ' unit ids');
    eq(us[0].votes, 2, key + ': ' + st + ' statewide is 2');
    ok(us.slice(1).every(u => u.votes === 1), key + ': each ' + st + ' district is 1');
    eq(us.reduce((s, u) => s + u.votes, 0), v[st], key + ': ' + st + ' units add to its table number');
  }
}
eq(D.APPORTIONMENTS['2020'].votes.TX, 40, '2020 census: Texas 40');
eq(D.APPORTIONMENTS['2010'].votes.TX, 38, '2010 census: Texas 38');
eq(D.APPORTIONMENTS['2020'].votes.CA, 54, '2020 census: California 54');
eq(D.APPORTIONMENTS['2010'].votes.CA, 55, '2010 census: California 55');

/* 2. the map data has every state by the name we use */
const geo = JSON.parse(fs.readFileSync(path.join(site, 'Tools/blank-map-generator/data/us-states-10m.json'), 'utf8'));
const geoNames = new Set(geo.features.map(f => f.properties.name));
for (const s of D.STATES) ok(geoNames.has(s.name), 'map data has ' + s.name);
eq(L.idForName('Texas'), 'TX', 'Texas -> TX');
eq(L.idForName('Maine'), 'ME', 'Maine -> its statewide unit');
eq(L.idForName('Guam'), null, 'a territory casts no electoral votes');

/* 3. the past results */
const want = {
  2024: { a: 'Donald Trump', b: 'Kamala Harris', A: 312, B: 226, app: '2020' },
  2020: { a: 'Joe Biden', b: 'Donald Trump', A: 306, B: 232, app: '2010' },
  2016: { a: 'Donald Trump', b: 'Hillary Clinton', A: 306, B: 232, app: '2010' },
  2012: { a: 'Barack Obama', b: 'Mitt Romney', A: 332, B: 206, app: '2010' },
};
eq(D.RESULTS.map(r => r.year), [2024, 2020, 2016, 2012], 'four years, newest first');
for (const r of D.RESULTS) {
  const w = want[r.year];
  eq([r.a, r.b, r.aTotal, r.bTotal, r.apportionment], [w.a, w.b, w.A, w.B, w.app], r.year + ' names, totals and census');
  const t = L.tally(L.resultAssignment(r), r.apportionment);
  eq([t.A, t.B, t.C, t.open], [w.A, w.B, 0, 0], r.year + ' winners sum to the stated totals');
  eq(L.verdict(t, { A: r.a, B: r.b }).kind, 'win', r.year + ' has a winner');
  const listed = r.aWins || r.bWins;
  const ids = new Set(L.units(r.apportionment).map(u => u.id));
  ok(listed.every(id => ids.has(id)), r.year + ' lists only real units');
  eq(new Set(listed).size, listed.length, r.year + ' lists no unit twice');
}
const sorted = a => a.slice().sort();
const won = (year, side) => { const r = L.findResult(year); const as = L.resultAssignment(r); return sorted(Object.keys(as).filter(k => as[k] === side)); };
eq(won(2024, 'B'), sorted(['CA', 'CO', 'CT', 'DE', 'DC', 'HI', 'IL', 'ME', 'ME-1', 'MD', 'MA', 'MN', 'NE-2', 'NH', 'NJ', 'NM', 'NY', 'OR', 'RI', 'VT', 'VA', 'WA']), '2024 Harris units');
eq(won(2020, 'A'), sorted(['AZ', 'CA', 'CO', 'CT', 'DE', 'DC', 'GA', 'HI', 'IL', 'ME', 'ME-1', 'MD', 'MA', 'MI', 'MN', 'NE-2', 'NV', 'NH', 'NJ', 'NM', 'NY', 'OR', 'PA', 'RI', 'VT', 'VA', 'WA', 'WI']), '2020 Biden units');
eq(won(2016, 'B'), sorted(['CA', 'CO', 'CT', 'DE', 'DC', 'HI', 'IL', 'ME', 'ME-1', 'MD', 'MA', 'MN', 'NV', 'NH', 'NJ', 'NM', 'NY', 'OR', 'RI', 'VT', 'VA', 'WA']), '2016 Clinton units');
eq(won(2012, 'A'), sorted(['CA', 'CO', 'CT', 'DE', 'DC', 'FL', 'HI', 'IL', 'IA', 'ME', 'ME-1', 'ME-2', 'MD', 'MA', 'MI', 'MN', 'NV', 'NH', 'NJ', 'NM', 'NY', 'OH', 'OR', 'PA', 'RI', 'VT', 'VA', 'WA', 'WI']), '2012 Obama units');
eq(L.resultAssignment(L.findResult(2020))['ME-2'], 'B', '2020: ME-2 to the runner-up');
eq(L.resultAssignment(L.findResult(2024))['ME-2'], 'A', '2024: ME-2 to the winner');
ok(/seven/.test(L.findResult(2016).note) && /304 to 227/.test(L.findResult(2016).note), '2016 note: seven electors, 304 to 227');
ok(D.RESULTS.filter(r => r.year !== 2016).every(r => r.note === ''), 'only 2016 carries a note');

/* 4. the click cycle */
eq(['', 'A', 'B'].map(c => L.nextOwner(c, false)), ['A', 'B', ''], 'two candidates: A, B, clear');
eq(['', 'A', 'B', 'C'].map(c => L.nextOwner(c, true)), ['A', 'B', 'C', ''], 'three candidates: A, B, C, clear');

/* 5. the line under the tally */
const key = '2020';
eq(L.tally({}, key), { A: 0, B: 0, C: 0, open: 538 }, 'empty map: all 538 open');
eq(L.tally({ TX: 'A', CA: 'B', ME: 'A', 'ME-2': 'B' }, key), { A: 42, B: 55, C: 0, open: 441 }, 'Texas, California and Maine split');
eq(L.verdict({ A: 269, B: 269, C: 0, open: 0 }, {}).kind, 'tie', '269-269 is a tie');
ok(/House of Representatives/.test(L.verdict({ A: 269, B: 269, C: 0, open: 0 }, {}).text), 'the tie names the House');
eq(L.verdict({ A: 269, B: 260, C: 0, open: 9 }, {}).kind, '', '269 is not yet a win');
const w270 = L.verdict({ A: 100, B: 270, C: 0, open: 168 }, { B: 'Pat' });
eq([w270.kind, w270.side], ['win', 'B'], '270 wins');
ok(/^Pat has 270/.test(w270.text), 'the win names the candidate');
eq(L.verdict({ A: 260, B: 250, C: 28, open: 0 }, {}).kind, 'noMajority', 'all out, no 270, third candidate: the House chooses');

/* 6. the mock election */
const m = L.mockAssignment({ TX: { A: 12, B: 9 }, CA: { A: 5, B: 5 }, NY: { A: 0, B: 0 }, FL: { B: 3 }, OH: { A: 2, B: 2, C: 7 } }, key, false);
eq(m.assign, { FL: 'B', TX: 'A' }, 'mock: larger count wins, no votes left open');
eq(m.ties, ['CA', 'OH'], 'mock: a tie is left open and listed (C ignored when off)');
const m3 = L.mockAssignment({ OH: { A: 2, B: 2, C: 7 }, PA: { A: 4, C: 4 } }, key, true);
eq([m3.assign, m3.ties], [{ OH: 'C' }, ['PA']], 'mock with a third candidate');
eq(L.cleanCount('12'), 12, 'count from text');
eq([L.cleanCount(-3), L.cleanCount('x'), L.cleanCount(2.7)], [0, 0, 2], 'counts are whole and not negative');

/* 7. the stored state */
const c = L.cleanState({ apportionment: '1999', assign: { TX: 'A', ZZ: 'A', CA: 'C', 'NE-2': 'B' }, names: { A: '  Ada\u0007 ', B: 42 }, counts: { TX: { A: '3', B: -1 }, QQ: { A: 1 } }, year: 2016 });
eq(c.apportionment, '2020', 'unknown census falls back to the 2020 one');
eq(c.assign, { TX: 'A', 'NE-2': 'B' }, 'unknown unit and C without a third candidate dropped');
eq(c.names, { A: 'Ada', B: 'Candidate B', C: 'Candidate C' }, 'names cleaned');
eq(c.counts, { TX: { A: 3 } }, 'counts cleaned');
eq(c.year, 2016, 'a real year is kept');
eq(L.cleanState(null).assign, {}, 'nothing stored: empty map');
eq(L.cleanState({ year: 1876 }).year, 0, 'a year with no result is dropped');
eq(L.cleanState({ names: { A: 'x'.repeat(90) } }).names.A.length, 40, 'a name is capped at 40');

/* 8. the strip */
eq(D.STRIP.length, 16, 'the strip has nine small places and Maine and Nebraska split');
for (const id of D.STRIP) ok(L.units(key).some(u => u.id === id), 'strip unit ' + id + ' exists');
ok(D.STRIP.filter(id => !/-/.test(id)).every(id => id === 'ME' || id === 'NE' || L.voteTable(key)[id] <= 14), 'strip places are the small ones');

if (bad.length) {
  console.error('FAIL ecm-logic: ' + bad.length + ' of ' + n);
  for (const b of bad) console.error('  - ' + b);
  process.exit(1);
}
console.log('ok ecm-logic: ' + n + ' checks');
