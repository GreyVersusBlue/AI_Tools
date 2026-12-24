// rdg-model.test.mjs — RdgModel (Tools/redistricting-grid/rdg-model.js), the model of 163 Redistricting Grid (wishlist WH18, AI-489).
//
//   node Tools/redistricting-grid/test/rdg-model.test.mjs   (npm run test:rdg-model)
//
// Every expectation is worked out in this file, not read back from the model:
//  - the sizes offered divide evenly: every (size, count) pair, 7 x 7 with 7 and 10 x 10 with 5 among them;
//  - contiguity: a diagonal-only touch is NOT contiguous, an L is, two blobs are two pieces; and the model's breadth-first count agrees
//    with TWO independent methods (union-find over edges, and label spreading to a fixed point) over 5,000 random plans, on every
//    size and count the page offers, plans that are one piece and plans that are not both well represented;
//  - balance: exact by default, a tolerance of t gives and takes t voters; the sentences are exact ('District 2 has 22 voters, needs 20.');
//  - an unfinished or invalid plan has NO seat count (seats is null) and says what is missing and where;
//  - ties: a district with equal votes is nobody's seat, seats.P + seats.O + seats.tie is always k;
//  - the three presets are valid, hold exactly the seats they teach (Purple 3 / Orange 2; Purple 5 / Orange 0; Purple 2 / Orange 3) on
//    ONE layout of 60 Purple and 40 Orange, and the other way round when the colours are swapped; the layout is a real mix, not stripes;
//  - lineCells (a fast drag) never leaves a gap: each cell shares an edge with the one before, ends are included;
//  - makeVoters has exactly the Purple asked for, the same seed gives the same layout;
//  - validateRecord refuses every damaged shape and keeps the good one.
// Pure Node, no browser, no port. Exits 1 on any failure.
import '../rdg-model.js';

const M = globalThis.RdgModel;
let passed = 0, failed = 0;
const ok = (c, m) => { if (c) passed++; else { failed++; if (failed < 60) console.log('  FAIL ' + m); } };
const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), `${m} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);

function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const rows = (s, w) => s.match(new RegExp('.{' + w + '}', 'g'));

// ---- the sizes ----
eq(M.SIZES, [5, 6, 7, 8, 9, 10], 'sizes offered');
const OFFER = {};
for (const n of M.SIZES) OFFER[n] = M.districtCounts(n, n);
eq(OFFER, { 5: [5], 6: [2, 3, 4, 6], 7: [7], 8: [2, 4, 8], 9: [3], 10: [2, 4, 5] }, 'the district counts of every size');
for (const n of M.SIZES) for (const k of OFFER[n]) ok((n * n) % k === 0 && (n * n) / k >= 4 && k >= 2 && k <= 8, `${n}x${n} with ${k} divides evenly into districts of at least 4`);
// brute force: every k from 1 to 40 that divides evenly and gives districts of 4 or more, up to 8 districts
for (const n of M.SIZES) { const want = []; for (let k = 2; k <= 8; k++) if ((n * n) % k === 0 && (n * n) / k >= 4) want.push(k); eq(OFFER[n], want, `${n}x${n} counts against a brute-force list`); }
eq(M.offered().map(o => o.w), [5, 6, 7, 8, 9, 10], 'offered() lists every size');
ok(OFFER[7].includes(7) && OFFER[10].includes(5), '7 x 7 with 7 and 10 x 10 with 5 are offered');
eq(M.districtCounts(5, 4), [2, 4, 5], 'a non-square grid is still divided only evenly');
eq(M.target(10, 10, 5), 20, 'target');
eq(M.range(10, 10, 5, 2), { target: 20, lo: 18, hi: 22 }, 'range with a tolerance of 2');

// ---- contiguity: small worked cases ----
const mk = (w, h, k, tol, voters, districts) => ({ w, h, k, tol, voters, districts });
const pieces = (s, w, d) => M.piecesOf(s.split('').map(Number), w, s.length / w, d);
eq(pieces('1200' + '2100' + '0000' + '0000', 4, 1), 2, 'two cells that touch only at a corner are two pieces');
eq(pieces('1200' + '2100' + '0000' + '0000', 4, 2), 2, 'the other diagonal pair too');
eq(pieces('1100' + '1000' + '0000' + '0000', 4, 1), 1, 'an L is one piece');
eq(pieces('1010' + '1010' + '1110' + '0000', 4, 1), 1, 'a U shape is one piece');
eq(pieces('1001' + '1001' + '1111' + '0000', 4, 1), 1, 'a U shape (other way) is one piece');
eq(pieces('1101' + '1101' + '0000' + '0000', 4, 1), 2, 'a block and a strip with a gap are two pieces');
eq(pieces('1010' + '0101' + '1010' + '0101', 4, 1), 8, 'a checkerboard of one district is eight pieces');
eq(pieces('0000' + '0000' + '0000' + '0000', 4, 1), 0, 'no cell is no piece');
eq(pieces('1111' + '1111' + '1111' + '1111', 4, 1), 1, 'the whole grid is one piece');

// ---- check(): a 4 x 4 grid, 2 districts of 8, exact ----
const V4 = 'PPOO' + 'PPOO' + 'POOP' + 'POOP';
let r = M.check(mk(4, 4, 2, 0, V4, '1111'.concat('1111', '2222', '2222').split('').map(Number)));
eq([r.valid, r.balanced, r.allContiguous, r.complete], [true, true, true, true], 'two halves are valid');
eq(r.districts.map(d => [d.size, d.purple, d.orange, d.winner]), [[8, 4, 4, 'tie'], [8, 4, 4, 'tie']], 'both halves tie');
eq(r.seats, { P: 0, O: 0, tie: 2 }, 'two ties are nobody\'s seat');
eq(r.problems, [], 'no problems');
// 4 x 4 gives districts of 8 (2) or 4 (4)
r = M.check(mk(4, 4, 2, 0, V4, [1,1,1,1, 1,1,1,0, 2,2,2,2, 2,2,2,2]));
eq(r.valid, false, 'an unfinished plan is not valid');
eq(r.seats, null, 'an unfinished plan has no seat count');
eq(r.problems, ['1 voter is not in a district yet.', 'District 1 has 7 voters, needs 8.'], 'one voter missing is said, with the district that is short');
r = M.check(mk(4, 4, 2, 0, V4, [1,1,1,1, 1,1,1,1, 1,2,2,2, 2,2,2,2]));
eq(r.problems, ['District 1 has 9 voters, needs 8.', 'District 2 has 7 voters, needs 8.'], 'too many and too few are both said');
eq(r.balanced, false, 'not balanced');
r = M.check(mk(4, 4, 2, 1, V4, [1,1,1,1, 1,1,1,1, 1,2,2,2, 2,2,2,2]));
eq([r.valid, r.balanced], [true, true], 'a tolerance of 1 lets 9 and 7 through');
r = M.check(mk(4, 4, 2, 0, V4, [1,1,1,1, 1,1,1,1, 1,2,2,2, 2,2,2,2]));
r = M.check(mk(4, 4, 4, 0, V4, [1,1,1,1, 2,2,2,2, 3,3,3,3, 4,4,4,4]));
eq(r.problems, [], 'four rows of four are valid');
// two pieces, said by district number
r = M.check(mk(4, 4, 4, 0, V4, [1,1,1,2, 3,3,1,2, 3,4,4,2, 3,4,4,2]));
eq(r.problems, [], 'a snake of equal sizes is valid');
r = M.check(mk(4, 4, 4, 0, V4, [1,2,3,3, 1,2,2,3, 1,2,4,4, 1,4,4,3]));
eq(r.districts.map(d => d.pieces), [1, 1, 2, 1], 'district 3 is in two pieces');
ok(r.problems.includes('District 3 is in two pieces.'), 'the sentence names district 3: ' + JSON.stringify(r.problems));
eq(r.seats, null, 'a plan with a split district has no seat count');
r = M.check(mk(4, 4, 4, 0, V4, [1,2,2,3, 1,2,2,3, 1,4,4,3, 1,4,4,3]));
eq(r.problems, [], 'columns of unequal width but equal size are valid (4 cells each)');
// a district of no voters
r = M.check(mk(4, 4, 4, 0, V4, [1,1,1,1, 1,1,1,1, 2,2,2,2, 2,2,2,2]));
eq(r.problems, ['District 1 has 8 voters, needs 4.', 'District 2 has 8 voters, needs 4.', 'District 3 has no voters yet.', 'District 4 has no voters yet.'], 'an empty district says so, once');
// tolerance wording
r = M.check(mk(10, 10, 5, 2, M.PRESET_VOTERS, M.PRESETS[0].districts.map((d, i) => (i === 0 ? 2 : d))));
ok(r.problems.includes('District 1 has 19 voters, needs 18 to 22.') === false, 'within the tolerance there is no size sentence for 19');
r = M.check(mk(10, 10, 5, 1, M.PRESET_VOTERS, M.PRESETS[0].districts.map((d, i) => (i < 3 ? 2 : d))));
ok(r.problems.includes('District 2 has 23 voters, needs 19 to 21.'), 'a tolerance says the range: ' + JSON.stringify(r.problems));
r = M.check(mk(10, 10, 5, 0, M.PRESET_VOTERS, M.PRESETS[0].districts.map((d, i) => (i === 0 ? 2 : d))));
ok(r.problems.includes('District 1 has 19 voters, needs 20.') && r.problems.includes('District 2 has 21 voters, needs 20.'), 'exact by default: ' + JSON.stringify(r.problems));
r = M.check(mk(10, 10, 5, 0, M.PRESET_VOTERS, M.PRESETS[0].districts.map((d, i) => (i === 0 ? 0 : d))));
ok(r.problems[0] === '1 voter is not in a district yet.' && r.problems.includes('District 1 has 19 voters, needs 20.'), 'one cell cleared: ' + JSON.stringify(r.problems));
r = M.check(mk(10, 10, 5, 0, M.PRESET_VOTERS, Array(100).fill(0)));
eq(r.problems[0], '100 voters are not in a district yet.', 'an empty plan says all 100');
eq(r.seats, null, 'an empty plan has no seats');
ok(r.problems.length === 6, 'and each district has no voters');

// ---- ties and the seat sum ----
{
  const V = 'PO'.repeat(8) + 'OP'.repeat(8);  // 4 x 8? use 4 x 4 below
  void V;
  const vs = 'POPO' + 'OPOP' + 'POPO' + 'OPOP';
  const rr = M.check(mk(4, 4, 4, 0, vs, [1,1,1,1, 2,2,2,2, 3,3,3,3, 4,4,4,4]));
  eq(rr.seats, { P: 0, O: 0, tie: 4 }, 'every district of two and two is a tie');
  const v2 = 'PPPO' + 'PPOO' + 'OOOP' + 'OOOO';
  const r2 = M.check(mk(4, 4, 4, 0, v2, [1,1,1,1, 2,2,2,2, 3,3,3,3, 4,4,4,4]));
  eq(r2.districts.map(d => d.winner), ['P', 'tie', 'O', 'O'], 'winners and a tie');
  eq(r2.seats, { P: 1, O: 2, tie: 1 }, 'seats and ties are counted apart');
  ok(r2.seats.P + r2.seats.O + r2.seats.tie === r2.k, 'seats + ties = districts');
}

// ---- the presets ----
eq(M.PRESET_VOTERS.length, 100, 'the preset layout has 100 voters');
eq([...M.PRESET_VOTERS].filter(c => c === 'P').length, 60, '60 Purple');
eq([...M.PRESET_VOTERS].filter(c => c === 'O').length, 40, '40 Orange');
ok(/^[PO]{100}$/.test(M.PRESET_VOTERS), 'only P and O');
eq(M.PRESETS.map(p => p.id), ['A', 'B', 'C'], 'three presets');
const WANT = { A: { P: 3, O: 2, tie: 0 }, B: { P: 5, O: 0, tie: 0 }, C: { P: 2, O: 3, tie: 0 } };
for (const p of M.PRESETS) {
  const res = M.check({ w: 10, h: 10, k: 5, tol: 0, voters: M.PRESET_VOTERS, districts: p.districts });
  eq(res.problems, [], `${p.id} has no problems`);
  ok(res.valid && res.balanced && res.allContiguous && res.complete, `${p.id} is valid`);
  eq(res.seats, WANT[p.id], `${p.id} seats`);
  eq(res.districts.map(d => d.size), [20, 20, 20, 20, 20], `${p.id}: every district has 20 voters`);
  eq(res.votes, { P: 60, O: 40 }, `${p.id}: the votes are the same`);
  // the expected district tallies, worked out here
  const cnt = Array(5).fill(0);
  for (let i = 0; i < 100; i++) if (M.PRESET_VOTERS[i] === 'P') cnt[p.districts[i] - 1]++;
  eq(res.districts.map(d => d.purple), cnt, `${p.id}: purple per district`);
  eq(res.districts.map(d => d.purple + d.orange), [20, 20, 20, 20, 20], `${p.id}: purple + orange = 20`);
  // every cell is in a district and no district number is out of range
  ok(p.districts.length === 100 && p.districts.every(d => d >= 1 && d <= 5), `${p.id}: all 100 cells, districts 1 to 5`);
  // swapped: the other way round
  const sw = M.presetResult(p.id, true);
  eq(sw.seats, { P: WANT[p.id].O, O: WANT[p.id].P, tie: 0 }, `${p.id}: with the colours swapped the seats swap`);
  ok(sw.valid, `${p.id}: valid when swapped`);
  eq(sw.votes, { P: 40, O: 60 }, `${p.id}: swapped votes`);
}
eq(M.PRESETS[0].districts.join(''), M.PRESETS[0].plan, 'plan text and numbers agree');
// the shapes say what the lesson says
{
  const B = M.presetResult('B', false), C = M.presetResult('C', false), A = M.presetResult('A', false);
  eq(B.districts.map(d => d.orange), [8, 8, 8, 8, 8], 'cracking: Orange has 8 of 20 in every district');
  eq(C.districts.map(d => d.purple), [17, 17, 9, 8, 9], 'packing: Purple has 17 in two districts');
  ok(C.districts[0].purple + C.districts[1].purple === 34, 'packing: 34 of the 60 Purple voters in two districts');
  eq(A.districts.map(d => d.winner), ['P', 'P', 'P', 'O', 'O'], 'plan A winners');
  ok(A.districts.every(d => d.winner !== 'tie') && B.districts.every(d => d.winner !== 'tie') && C.districts.every(d => d.winner !== 'tie'), 'no preset district is a tie');
  // the text of each preset names the numbers it relies on
  ok(/8 of the 20/.test(M.PRESETS[1].what) && /34 of the 60/.test(M.PRESETS[2].what) && /11, 12 and 11/.test(M.PRESETS[2].what), 'the words quote the right numbers');
  const o = C.districts.slice(2).map(d => d.orange);
  eq(o, [11, 12, 11], 'Orange has 11, 12 and 11 in the three other districts');
}
// the layout is a real mix, not stripes made for the trick
{
  const V = M.PRESET_VOTERS;
  let mixed = 0, edges = 0;
  for (let i = 0; i < 100; i++) for (const j of M.neighbours(i, 10, 10)) if (j > i) { edges++; if (V[i] !== V[j]) mixed++; }
  eq(edges, 180, 'a 10 x 10 grid has 180 edges');
  ok(mixed >= 55 && mixed <= 80, `a mix: ${mixed} of 180 neighbouring pairs differ (stripes would be about 10 or 90)`);
  const col = Array(10).fill(0), row = Array(10).fill(0);
  for (let i = 0; i < 100; i++) if (V[i] === 'P') { col[i % 10]++; row[(i / 10) | 0]++; }
  ok(Math.min(...col) >= 3 && Math.max(...col) <= 9 && Math.min(...row) >= 3 && Math.max(...row) <= 9, `no row or column is all one colour: ${col} / ${row}`);
  // and it has no whole row or column of one colour, no repeating row
  ok(new Set(rows(V, 10)).size === 10, 'no two rows are alike');
}

// ---- the independent methods of contiguity ----
function pieceCountUnionFind(ds, w, h, d) {
  const n = w * h, parent = Array.from({ length: n }, (_, i) => i);
  const find = a => { while (parent[a] !== a) { parent[a] = parent[parent[a]]; a = parent[a]; } return a; };
  let cells = 0;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x; if (ds[i] !== d) continue; cells++;
    if (x + 1 < w && ds[i + 1] === d) parent[find(i)] = find(i + 1);
    if (y + 1 < h && ds[i + w] === d) parent[find(i)] = find(i + w);
  }
  const roots = new Set();
  for (let i = 0; i < n; i++) if (ds[i] === d) roots.add(find(i));
  return cells ? roots.size : 0;
}
function pieceCountSpread(ds, w, h, d) {   // every cell starts as its own label; repeat: take the smallest label among same-district neighbours, until nothing changes
  const n = w * h, lab = Array.from({ length: n }, (_, i) => (ds[i] === d ? i : -1));
  let changed = true;
  while (changed) {
    changed = false;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const i = y * w + x; if (lab[i] < 0) continue;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const xx = x + dx, yy = y + dy; if (xx < 0 || yy < 0 || xx >= w || yy >= h) continue;
        const j = yy * w + xx; if (lab[j] >= 0 && lab[j] < lab[i]) { lab[i] = lab[j]; changed = true; }
      }
    }
  }
  return new Set(lab.filter(v => v >= 0)).size;
}
function randomPlan(R, w, h, k, mode) {
  const n = w * h, size = n / k;
  if (mode === 0) { const ds = []; for (let d = 1; d <= k; d++) for (let i = 0; i < size; i++) ds.push(d); for (let i = n - 1; i > 0; i--) { const j = (R() * (i + 1)) | 0; [ds[i], ds[j]] = [ds[j], ds[i]]; } return ds; }   // equal sizes, scattered
  // growth from k random seeds, a cell at a time, each district up to its size
  const ds = Array(n).fill(0), count = Array(k + 1).fill(0), front = [];
  const free = []; for (let i = 0; i < n; i++) free.push(i);
  for (let d = 1; d <= k; d++) { const pick = free.splice((R() * free.length) | 0, 1)[0]; ds[pick] = d; count[d]++; }
  let guard = 0;
  while (guard++ < n * 50) {
    const d = 1 + ((R() * k) | 0); if (count[d] >= size) { if (count.slice(1).every(c => c >= size)) break; continue; }
    const cand = [];
    for (let i = 0; i < n; i++) if (ds[i] === d) for (const j of M.neighbours(i, w, h)) if (ds[j] === 0) cand.push(j);
    if (!cand.length) { if (guard > n * 30) break; continue; }
    const j = cand[(R() * cand.length) | 0]; ds[j] = d; count[d]++;
  }
  void front;
  if (mode === 2) { for (let t = 0; t < 1 + ((R() * 3) | 0); t++) { const a = (R() * n) | 0, b = (R() * n) | 0; [ds[a], ds[b]] = [ds[b], ds[a]]; } }                 // a swap of two cells
  if (mode === 3) { for (let t = 0; t < 1 + ((R() * 6) | 0); t++) ds[(R() * n) | 0] = R() < 0.5 ? 0 : 1 + ((R() * k) | 0); }                                  // unfinished and wrong sizes
  return ds;
}
{
  const R = rng(20261224), configs = [];
  for (const n of M.SIZES) for (const k of OFFER[n]) configs.push([n, k]);
  let plans = 0, oneYes = 0, oneNo = 0, bad = 0, splitDiagonalOnly = 0;
  for (let t = 0; t < 5000; t++) {
    const [n, k] = (t < configs.length * 40) ? configs[t % configs.length] : configs[(R() * configs.length) | 0];
    const ds = randomPlan(R, n, n, k, t % 4);
    plans++;
    for (let d = 1; d <= k; d++) {
      const a = M.piecesOf(ds, n, n, d), b = pieceCountUnionFind(ds, n, n, d), c = pieceCountSpread(ds, n, n, d);
      if (a !== b || a !== c) { bad++; if (bad < 5) console.log('  disagree', n, k, d, a, b, c, ds.join('')); }
      if (a === 1) oneYes++; else if (a > 1) oneNo++;
    }
    const res = M.check({ w: n, h: n, k, tol: 0, voters: M.makeVoters(n, n, Math.round(n * n * 0.5), t), districts: ds });
    const expectAll = res.districts.every(dd => b1(ds, n, dd.id));
    ok(res.allContiguous === expectAll, `allContiguous agrees (${n}x${n}, ${k})`);
    ok(res.problems.length === 0 === res.valid, 'valid exactly when there are no problems');
    ok((res.seats === null) === !res.valid, 'seats exist exactly when the plan is valid');
    if (res.seats) ok(res.seats.P + res.seats.O + res.seats.tie === k, 'seats + ties = districts');
    void splitDiagonalOnly;
  }
  function b1(ds, n, d) { const c = pieceCountUnionFind(ds, n, n, d); return c === 1; }
  eq(plans, 5000, '5,000 random plans');
  eq(bad, 0, 'the model, union-find and label spreading agree on every district of 5,000 plans');
  ok(oneYes > 3000, `plenty of districts in one piece (${oneYes})`);
  ok(oneNo > 3000, `plenty of districts in several pieces (${oneNo})`);
}
// every offered size and count: a valid plan exists and is read as valid (rows of equal bands where the size divides, snakes otherwise)
for (const n of M.SIZES) for (const k of OFFER[n]) {
  const size = n * n / k, ds = [];
  // boustrophedon: walk the grid in a snake, cut it into k runs of equal length: always contiguous
  const order = []; for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) order.push(y * n + (y % 2 ? n - 1 - x : x));
  const arr = Array(n * n).fill(0); order.forEach((cell, i) => { arr[cell] = 1 + Math.floor(i / size); });
  ds.push(...arr);
  const res = M.check({ w: n, h: n, k, tol: 0, voters: M.makeVoters(n, n, Math.round(n * n / 2), 1), districts: ds });
  ok(res.valid, `${n}x${n} with ${k}: a snake cut into equal runs is valid (${JSON.stringify(res.problems)})`);
  // the same plan with one cell moved into the next district is unbalanced and says so
  const moved = ds.slice(); const idx = moved.findIndex(d => d === 1); moved[idx] = 2;
  const res2 = M.check({ w: n, h: n, k, tol: 0, voters: M.makeVoters(n, n, Math.round(n * n / 2), 1), districts: moved });
  ok(!res2.valid && res2.seats === null && res2.problems.some(p => /^District [12] has \d+ voters, needs \d+\.$/.test(p)), `${n}x${n} with ${k}: one cell moved is unbalanced`);
}

// ---- lineCells: a fast drag leaves no gap ----
{
  const R = rng(5);
  let bad = 0;
  for (let t = 0; t < 3000; t++) {
    const x0 = (R() * 10) | 0, y0 = (R() * 10) | 0, x1 = (R() * 10) | 0, y1 = (R() * 10) | 0;
    const c = M.lineCells(x0, y0, x1, y1);
    const key = c.map(p => p.join(','));
    if (c[0][0] !== x0 || c[0][1] !== y0 || c[c.length - 1][0] !== x1 || c[c.length - 1][1] !== y1) bad++;
    if (new Set(key).size !== key.length) bad++;
    for (let i = 1; i < c.length; i++) if (Math.abs(c[i][0] - c[i - 1][0]) + Math.abs(c[i][1] - c[i - 1][1]) !== 1) bad++;
    if (c.length !== Math.abs(x1 - x0) + Math.abs(y1 - y0) + 1) bad++;
  }
  eq(bad, 0, '3,000 random drags: ends included, no repeat, each cell shares an edge with the one before, no wasted cell');
  eq(M.lineCells(3, 3, 3, 3), [[3, 3]], 'a click is one cell');
  eq(M.lineCells(0, 0, 3, 0), [[0, 0], [1, 0], [2, 0], [3, 0]], 'a straight drag');
  eq(M.lineCells(2, 5, 2, 2), [[2, 5], [2, 4], [2, 3], [2, 2]], 'a straight drag upward');
}

// ---- voters ----
{
  for (const n of M.SIZES) for (const f of M.purpleChoices(n * n)) for (const seed of [0, 1, 2, 3]) {
    const v = M.makeVoters(n, n, f, seed);
    ok(v.length === n * n && /^[PO]+$/.test(v) && [...v].filter(c => c === 'P').length === f, `${n}x${n} with ${f} Purple, seed ${seed}: exactly ${f} Purple`);
    ok(v === M.makeVoters(n, n, f, seed), 'same seed, same layout');
  }
  ok(M.makeVoters(10, 10, 60, 1) !== M.makeVoters(10, 10, 60, 2), 'a new seed is a new layout');
  eq(M.purpleChoices(100), [40, 50, 60], 'Purple choices for 100');
  eq(M.purpleChoices(49), [20, 25, 29], 'Purple choices for 49');
  eq(M.swapColours('PPO'), 'OOP', 'swap');
  eq(M.swapColours(M.swapColours(M.PRESET_VOTERS)), M.PRESET_VOTERS, 'swap twice');
  eq(M.percent(60, 100), 60, 'percent'); eq(M.percent(1, 3), 33, 'percent rounds'); eq(M.percent(0, 0), 0, 'percent of nothing');
  const rs = M.presetResult('C', false);
  eq(M.shareLine('Orange', rs), '40% of voters, 3 of 5 seats', 'share line');
  eq(M.shareLine('Purple', rs), '60% of voters, 2 of 5 seats', 'share line, Purple');
  const unfinished = M.check({ w: 10, h: 10, k: 5, tol: 0, voters: M.PRESET_VOTERS, districts: Array(100).fill(0) });
  eq(M.shareLine('Purple', unfinished), '60% of voters', 'no seats in the share line of an unfinished plan');
}

// ---- saved records ----
{
  const good = { id: 'abc123', name: ' My plan ', w: 10, h: 10, k: 5, tol: 0, voters: M.PRESET_VOTERS, plan: M.PRESETS[0].plan };
  eq(M.validateRecord(good), { id: 'abc123', name: 'My plan', w: 10, h: 10, k: 5, tol: 0, voters: M.PRESET_VOTERS, plan: M.PRESETS[0].plan }, 'a good record is kept (name trimmed)');
  const bad = [
    null, 5, 'x', [], {},
    { ...good, w: 11, h: 11 }, { ...good, h: 9 }, { ...good, k: 3 }, { ...good, k: 9 }, { ...good, tol: 3 }, { ...good, tol: '0' },
    { ...good, voters: M.PRESET_VOTERS.slice(1) }, { ...good, voters: M.PRESET_VOTERS.replace('P', 'X') }, { ...good, plan: M.PRESETS[0].plan.slice(1) },
    { ...good, plan: M.PRESETS[0].plan.replace('1', '9') }, { ...good, plan: M.PRESETS[0].plan.replace('1', 'a') }, { ...good, name: '   ' }, { ...good, name: 7 }, { ...good, id: 'A B' }, { ...good, id: 5 }
  ];
  bad.forEach((b, i) => ok(M.validateRecord(b) === null, `damaged record ${i} is refused`));
  ok(M.validateRecord({ ...good, name: 'x'.repeat(100) }).name.length === 40, 'a long name is cut to 40');
  eq(M.decodePlan('0123', 4, 3), [0, 1, 2, 3], 'decodePlan');
  eq(M.decodePlan('0124', 4, 3), null, 'decodePlan refuses a district past k');
  eq(M.encodePlan([0, 1, 2]), '012', 'encodePlan');
}

// ---- the words follow a swap ----
eq(M.presetWhat('B', false), M.PRESETS[1].what, 'presetWhat unswapped is the text');
ok(/^Cracking Purple: the 40 Purple voters/.test(M.presetWhat('B', true)) && /Purple is a minority in all five/.test(M.presetWhat('B', true)), 'swapped, the colours in the words swap: ' + M.presetWhat('B', true));
ok(/Packing Orange/.test(M.presetWhat('C', true)) && /Purple wins 3 of 5 seats/.test(M.presetWhat('C', true)), 'swapped plan C: ' + M.presetWhat('C', true));

// ---- words ----
eq(M.voters(1), '1 voter', 'one voter'); eq(M.voters(20), '20 voters', '20 voters');
{
  // no word in the model's own text names a real place, party or person, or a red or blue
  const all = JSON.stringify(M.PRESETS.map(p => [p.name, p.short, p.what]));
  ok(!/\b(red|blue|republican|democrat|liberal|conservative|texas|california|ohio|florida|gerrymander)\b/i.test(all), 'no real party, place or colour in the preset words');
}

console.log(`rdg-model: ${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
