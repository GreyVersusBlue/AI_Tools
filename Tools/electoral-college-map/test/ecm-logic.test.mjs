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
const show = v => JSON.stringify(v, (k, x) => typeof x === 'bigint' ? x.toString() + 'n' : x);
const eq = (a, b, m) => ok(show(a) === show(b), m + ': got ' + show(a) + ', want ' + show(b));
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

/* 9. Paths to 270 (WH13, AI-425) */
// brute force: walk every split of the open units between A and B and keep the same tallies the function reports
const brute = (assign, k) => {
  const t = L.tally(assign, k);
  const open = L.units(k).filter(u => !assign[u.id]);
  const out = { a: 0n, b: 0n, tie: 0n, neither: 0n, mustA: [], mustB: [], minA: null, minB: null };
  const openVotes = open.reduce((n, u) => n + u.votes, 0);
  const winA = [], winB = [];
  let minA = Infinity, minB = Infinity;
  for (let mask = 0; mask < (1 << open.length); mask++) {
    let s = 0, cnt = 0;
    open.forEach((u, i) => { if (mask >> i & 1) { s += u.votes; cnt++; } });
    const at = t.A + s, bt = t.B + openVotes - s;
    if (at >= 270) { out.a++; winA.push(mask); minA = Math.min(minA, cnt); }
    else if (bt >= 270) { out.b++; winB.push(mask); minB = Math.min(minB, open.length - cnt); }
    else if (at === 269 && bt === 269) out.tie++;
    else out.neither++;
  }
  open.forEach((u, i) => {
    if (winA.length && winA.every(m => m >> i & 1)) out.mustA.push(u.id);
    if (winB.length && winB.every(m => !(m >> i & 1))) out.mustB.push(u.id);
  });
  out.minA = minA; out.minB = minB;
  return out;
};
// an assignment that leaves the named units open: every other unit follows `rest(id)`
const leaveOpen = (k, openIds, rest) => { const a = {}; for (const u of L.units(k)) if (!openIds.includes(u.id)) a[u.id] = rest(u); return a; };

// all 56 units open: 2^56 splits, and A + B + tie + neither adds up to all of them
const all = L.pathsTo270({}, '2020');
eq([all.open, all.openVotes, all.total], [56, 538, 72057594037927936n], 'nothing given out: 56 open units, 538 votes, 2^56 splits');
eq(all.total, 2n ** 56n, '2^56 written two ways');
eq(all.A.wins + all.B.wins + all.tie + all.neither, all.total, 'every split is counted once');
eq(all.A.wins, all.B.wins, 'nothing locked: A and B win equally often');
ok(all.tie > 0n && all.neither === 0n, 'nothing locked: some splits tie 269-269 and none leave both short');
eq(all.A.wins * 2n + all.tie, all.total, 'wins for A, wins for B and ties make up all 2^56');
eq([all.A.status, all.A.must, all.A.fewest.length], ['possible', [], 12], 'nothing locked: no unit is must-win; the 12 biggest places (54, 40, 30, 28, 19, 19, 17, 16, 16, 15, 14, 13 = 281; eleven reach only 268) are the fewest that reach 270');
// every unit given out: nothing open, one split, a decided result
const full = L.pathsTo270(L.resultAssignment(L.findResult(2024)), '2020');
eq([full.open, full.total, full.A.wins, full.B.wins, full.tie, full.neither], [0, 1n, 1n, 0n, 0n, 0n], 'a 2024 map with everything given out: no open unit, one path, A (312) wins');
eq([full.A.status, full.B.status, full.A.must, full.A.fewest], ['already', 'cannot', [], []], 'a decided map: A already has 270, B cannot reach it');
const fullB = L.pathsTo270(L.resultAssignment({ apportionment: '2020', aWins: ['CA'] }), '2020');
eq([fullB.A.wins, fullB.B.wins], [0n, 1n], 'every unit given out and B holds 484: one path, B wins');
// the spec's hand case: two open units of 10 and 5, A holding 265 (the spec's "260" gives 2 of 4, not 3)
{
  const openIds = ['CO', 'NM'];
  const a = {};
  let got = 0;
  for (const u of L.units('2020')) {
    if (openIds.includes(u.id)) continue;
    if (got + u.votes <= 265) { a[u.id] = 'A'; got += u.votes; } else a[u.id] = 'B';
  }
  const t = L.tally(a, '2020');
  eq([t.A, t.B, t.open], [265, 258, 15], 'hand case set up: A 265, B 258, CO (10) and NM (5) open');
  const p = L.pathsTo270(a, '2020');
  eq([p.total, p.A.wins, p.B.wins, p.tie, p.neither], [4n, 3n, 1n, 0n, 0n], 'hand case: A wins 3 of 4 paths, B wins 1');
  eq([p.A.must, p.A.fewest, p.B.must, p.B.fewest], [[], ['NM'], ['CO', 'NM'], ['CO', 'NM']], 'hand case: NM alone gets A to 270; B needs both');
  eq(p.A.status + '/' + p.B.status, 'possible/possible', 'hand case: both sides can still win');
}
// a 2024 map with three states reopened matches brute force
for (const [openIds, rest] of [
  [['PA', 'MI', 'WI'], u => (L.resultAssignment(L.findResult(2024))[u.id])],
  [['GA', 'AZ', 'NV', 'NC', 'PA'], u => (L.resultAssignment(L.findResult(2024))[u.id])],
  [['ME', 'ME-1', 'ME-2', 'NE', 'NE-1', 'NE-2', 'NE-3', 'DC', 'VT', 'RI'], u => (u.votes % 2 ? 'A' : 'B')],
]) {
  const a = leaveOpen('2020', openIds, rest);
  const p = L.pathsTo270(a, '2020');
  const b = brute(a, '2020');
  const tag = openIds.join(',');
  eq([p.A.wins, p.B.wins, p.tie, p.neither], [b.a, b.b, b.tie, b.neither], tag + ': counts match brute force');
  eq([p.A.must, p.B.must], [b.mustA, b.mustB], tag + ': must-win lists match brute force');
  eq([p.A.status === 'possible' ? p.A.fewest.length : null, p.B.status === 'possible' ? p.B.fewest.length : null],
    [b.minA === Infinity || b.a === 0n ? null : (L.tally(a, '2020').A >= 270 ? null : b.minA), b.minB === Infinity || b.b === 0n ? null : (L.tally(a, '2020').B >= 270 ? null : b.minB)],
    tag + ': smallest sets are as small as brute force finds');
}
// seeded random maps with up to 16 open units, both census tables, with and without a third candidate holding some units
{
  let seed = 425;
  const rnd = () => { seed = (seed * 1664525 + 1013904223) % 4294967296; return seed / 4294967296; };
  for (let round = 0; round < 60; round++) {
    const k = round % 2 ? '2010' : '2020';
    const us = L.units(k);
    const openN = 1 + Math.floor(rnd() * 16);
    const openIds = us.map(u => ({ id: u.id, r: rnd() })).sort((x, y) => x.r - y.r).slice(0, openN).map(x => x.id);
    const withC = round % 3 === 0;
    const a = leaveOpen(k, openIds, () => { const r = rnd(); return withC && r < 0.15 ? 'C' : (r < 0.57 ? 'A' : 'B'); });
    const p = L.pathsTo270(a, k);
    const b = brute(a, k);
    const t = L.tally(a, k);
    const tag = 'random map ' + round + ' (' + openN + ' open' + (withC ? ', C holds some' : '') + ')';
    ok(p.A.wins === b.a && p.B.wins === b.b && p.tie === b.tie && p.neither === b.neither, tag + ': counts match brute force');
    eq(p.total, BigInt(2 ** openN), tag + ': 2^open splits');
    eq(p.A.wins + p.B.wins + p.tie + p.neither, p.total, tag + ': every split counted once');
    if (t.A < 270 && t.A + p.openVotes >= 270) eq(p.A.must, b.mustA, tag + ': A must-win matches brute force');
    if (t.B < 270 && t.B + p.openVotes >= 270) eq(p.B.must, b.mustB, tag + ': B must-win matches brute force');
    if (p.A.status === 'possible') {
      eq(p.A.fewest.length, b.minA, tag + ': A fewest-count matches brute force');
      ok(t.A + p.A.fewest.reduce((n, id) => n + L.voteTable(k)[id], 0) >= 270, tag + ': A fewest set really reaches 270');
    }
    if (p.B.status === 'possible') {
      eq(p.B.fewest.length, b.minB, tag + ': B fewest-count matches brute force');
      ok(t.B + p.B.fewest.reduce((n, id) => n + L.voteTable(k)[id], 0) >= 270, tag + ': B fewest set really reaches 270');
    }
    if (withC && t.C > 0) eq(p.tie, 0n, tag + ': no 269-269 tie while C holds votes');
  }
}
// must-win by hand: A holds exactly 270 minus the open votes, so every open unit is must-win for A
{
  const openIds = ['PA', 'GA', 'NC'];
  const a = leaveOpen('2020', openIds, u => 'B');
  const t0 = L.tally(a, '2020');
  // move enough of B's units to A so that A + open = 270 exactly
  let need = 270 - 19 - 16 - 16;
  for (const u of L.units('2020')) { if (openIds.includes(u.id) || need <= 0) continue; if (u.votes <= need) { a[u.id] = 'A'; need -= u.votes; } }
  const t = L.tally(a, '2020');
  if (t.A + t.open === 270) {
    const p = L.pathsTo270(a, '2020');
    eq([p.A.wins, p.A.must, p.A.fewest], [1n, openIds.slice().sort(), openIds.slice().sort()], 'A needs every open unit: one winning path, all three must-win');
  } else ok(false, 'must-win hand case could not be set up: A ' + t.A + ' open ' + t.open + ' (B started at ' + t0.B + ')');
}
eq(L.percentOf(3n, 4n), '75.0', 'percent: 3 of 4');
eq(L.percentOf(1n, 3n), '33.3', 'percent: a third, truncated to one decimal');
eq(L.percentOf(2n ** 55n, 2n ** 56n), '50.0', 'percent: half of 2^56, exact');
eq(L.percentOf(0n, 0n), '0.0', 'percent: nothing to share');
eq(L.PATHS_MAX_OPEN, 40, 'the panel gives up above 40 open units');


/* WH15 (AI-438): the tile-grid view */
{
  const M = await import('../ecm-map.js');
  eq(D.TILES.length, 51, 'tiles: one for each of the 50 states and DC');
  eq(D.DISTRICT_TILES.map(t => t.abbr), ['ME-1', 'ME-2', 'NE-1', 'NE-2', 'NE-3'], 'tiles: the five district tiles');
  eq([D.TILE_COLS, D.TILE_ROWS], [12, 8], 'tiles: a 12 by 8 grid');
  for (const t of D.TILES) ok(Number.isInteger(t.col) && Number.isInteger(t.row) && t.col >= 0 && t.col < 12 && t.row >= 0 && t.row < 8, 'tile ' + t.abbr + ' sits on the grid');
  eq(new Set(D.TILES.map(t => t.col + ',' + t.row)).size, 51, 'tiles: unique cells');
  eq(new Set(D.TILES.map(t => t.abbr)).size, 51, 'tiles: unique abbreviations');
  eq(D.TILES.map(t => t.abbr).sort(), D.STATES.map(s => s.abbr).sort(), 'tiles: exactly the abbreviations STATES holds');
  const rects = M.buildTiles();
  eq(rects.length, 56, 'tiles: 56 rectangles');
  for (const key of Object.keys(D.APPORTIONMENTS)) {
    const ids = new Set(rects.map(r => r.id));
    for (const u of L.units(key)) ok(ids.has(u.id), key + ': unit ' + u.id + ' has a tile');
    eq(rects.length, L.units(key).length, key + ': as many tiles as units');
  }
  for (let i = 0; i < rects.length; i++) {
    const a = rects[i];
    ok(a.w >= 46 && a.h >= 44 && a.x >= 0 && a.y >= 0 && a.x + a.w <= M.TILE_W && a.y + a.h <= M.TILE_H, 'tile ' + a.id + ' is sized and inside the picture');
    for (let j = i + 1; j < rects.length; j++) {
      const b = rects[j];
      ok(!(a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h), 'tiles ' + a.id + ' and ' + b.id + ' do not overlap');
    }
    eq(M.tileAt(rects, a.x + a.w / 2, a.y + a.h / 2), a.id, 'tileAt finds ' + a.id + ' at its centre');
  }
  eq(M.tileAt(rects, -5, -5), null, 'tileAt: outside is nothing');
  eq(M.tileAt(rects, 5 * 70 + 35, 35), null, 'tileAt: an empty cell is nothing');
  const mid = r => r.y + r.h / 2;
  let sorted = true;
  for (let i = 1; i < rects.length; i++) if (mid(rects[i]) < mid(rects[i - 1]) - 40) sorted = false;
  ok(sorted, 'tiles: listed row by row');
  const at = abbr => D.TILES.find(t => t.abbr === abbr);
  ok(at('ME').row === 0 && at('ME').col === 11, 'Maine is top right');
  ok(at('AK').row === 0 && at('AK').col === 0, 'Alaska is top left');
  ok(at('HI').row === 7 && at('HI').col === 0, 'Hawaii is bottom left');
  // a tile click and a map click run one cycle: random click sequences tally the same either way
  let seed = 20261218;
  const rnd = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296;
  for (const key of ['2020', '2010']) {
    const ids = L.units(key).map(u => u.id);
    for (let trial = 0; trial < 40; trial++) {
      const third = rnd() < 0.5;
      const viaMap = {}, viaTiles = {};
      for (let i = 0; i < 120; i++) {
        const id = ids[Math.floor(rnd() * ids.length)];
        const r = rects.find(x => x.id === id);
        const hit = M.tileAt(rects, r.x + r.w * (0.1 + 0.8 * rnd()), r.y + r.h * (0.1 + 0.8 * rnd()));
        ok(hit === id, 'a click inside the tile of ' + id + ' hits ' + id);
        for (const [as, target] of [[viaMap, id], [viaTiles, hit]]) {
          const nx = L.nextOwner(as[target] || '', third);
          if (nx) as[target] = nx; else delete as[target];
        }
      }
      eq(L.tally(viaTiles, key), L.tally(viaMap, key), key + ' trial ' + trial + ': tile clicks tally like map clicks');
    }
  }
  eq(L.cleanState({}).view, 'map', 'an old record without a view loads as the map');
  eq(L.cleanState({ view: 'tiles' }).view, 'tiles', 'view tiles is kept');
  eq(L.cleanState({ view: 'cartogram' }).view, 'map', 'an unknown view is the map');
}

if (bad.length) {
  console.error('FAIL ecm-logic: ' + bad.length + ' of ' + n);
  for (const b of bad) console.error('  - ' + b);
  process.exit(1);
}
console.log('ok ecm-logic: ' + n + ' checks');
