// gp-core.test.mjs — GrowCore and GrowPatterns (Tools/growing-patterns/gp-core.js, gp-patterns.js), the mathematics and the pictures
// of 160 Growing Patterns & Sequences (wishlist WM05, AI-463).
//
//   node Tools/growing-patterns/test/gp-core.test.mjs   (npm run test:gp-core)
//
// Every expectation is worked out in this file: the explicit text is EVALUATED here (a tiny reader of the text a class writes) and
// compared with the drawn tiles, the recursive text is run forward step by step, and "which figure" is checked against a brute-force list.
//  - 24 patterns, ids unique, 12 arithmetic + 6 geometric + 6 quadratic; no name says the rule;
//  - for every pattern and every figure 1 to 8: the drawn tile count equals term(); no two tiles share a cell; the tiles are ONE piece
//    (every tile touches another along a side); each tile is 'k' or 'g'; the roles mean what the page's key says (arithmetic: the k
//    part is the same in every figure and the g part gains exactly `diff` tiles each figure; geometric and quadratic: figure n's k tiles
//    are exactly the tiles of figure n - 1 and its g tiles are the rest, every tile of figure 1 is g);
//  - the explicit text, evaluated, gives term() for n = 1 to 10 and the recursive text, run forward, gives it too; the explicit text is
//    in the form a class writes it (never 1n, never + 0, never 0n); a quadratic pattern never says "add the same" and its table shows
//    differences that change; the rule has a real superscript token wherever it has an exponent;
//  - whichFigure: finds n for every term of every pattern, null for every count in 1 to 3000 that no figure has (against a brute-force
//    list), exact for counts far past 2^53 (BigInt) and refuses blanks, decimals, zero, negatives and words kindly;
//  - the words say the two figures a missing count falls between;
//  - niceScale gives whole numbers, 1/2/5 steps, at most six steps and covers the maximum;
//  - makeSheet is deterministic, mixes the kinds and its key matches the printed question.
// Pure Node, no browser, no port. Exits 1 on any failure.
import '../gp-patterns.js';
import '../gp-core.js';

const C = globalThis.GrowCore, G = globalThis.GrowPatterns, P = G.PATTERNS;
let passed = 0, failed = 0;
const ok = (c, m) => { if (c) passed++; else { failed++; if (failed < 60) console.log('  FAIL ' + m); } };
const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), `${m} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);

// ---- the set ----
eq(P.length, 24, 'about 24 patterns');
eq(new Set(P.map(p => p.id)).size, 24, 'ids are unique');
eq(P.filter(p => p.kind === 'arithmetic').length, 12, '12 arithmetic');
eq(P.filter(p => p.kind === 'geometric').length, 6, '6 geometric');
eq(P.filter(p => p.kind === 'quadratic').length, 6, '6 quadratic');
eq(P.slice(0, 3).map(p => p.id), ['cap-columns', 'l-shapes', 'plus-signs'], 'ids append-only: the first three are where they were');
for (const p of P) ok(!/doubl|tripl|add|times|plus \d|rule/i.test(p.name), `${p.id}: the name does not say the rule (${p.name})`);

// ---- a reader of the rule's text, written here ----
const evalRule = (text, n) => {
  const js = text.replace(/−/g, '-').replace(/·/g, '*').replace(/÷/g, '/').replace(/\^\(/g, '**(').replace(/\^(\w)/g, '**$1')
    .replace(/(\d)n/g, '$1*n').replace(/n\(/g, 'n*(');
  return new Function('n', 'return ' + js)(n);
};

for (const p of P) {
  const id = p.id;
  // the picture
  let prevCells = null;
  for (let n = 1; n <= 8; n++) {
    const cells = C.cells(p, n), want = C.term(p, n);
    eq(cells.length, want, `${id} figure ${n}: drawn tiles equal term`);
    const key = c => c.x + ',' + c.y, set = new Set(cells.map(key));
    eq(set.size, cells.length, `${id} figure ${n}: no two tiles share a cell`);
    ok(cells.every(c => c.r === 'k' || c.r === 'g'), `${id} figure ${n}: every tile is k or g`);
    ok(cells.every(c => Number.isInteger(c.x) && Number.isInteger(c.y) && c.x >= 0 && c.y >= 0), `${id} figure ${n}: whole cells from 0,0`);
    // one piece
    const seen = new Set([key(cells[0])]), stack = [cells[0]];
    while (stack.length) {
      const c = stack.pop();
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const k = (c.x + dx) + ',' + (c.y + dy);
        if (set.has(k) && !seen.has(k)) { seen.add(k); stack.push(cells.find(q => key(q) === k)); }
      }
    }
    eq(seen.size, cells.length, `${id} figure ${n}: the tiles are one piece`);
    const k = cells.filter(c => c.r === 'k').length, g = cells.length - k;
    if (p.kind === 'arithmetic') {
      if (prevCells) { eq(k, prevCells.k, `${id} figure ${n}: the constant part is the same as in figure ${n - 1}`); eq(g - prevCells.g, p.diff, `${id} figure ${n}: the growing part gains ${p.diff}`); }
    } else if (n === 1) {
      eq(k, 0, `${id} figure 1: every tile is new`);
    } else {
      eq(k, C.term(p, n - 1), `${id} figure ${n}: the k tiles are the figure before`);
      const kk = cells.filter(c => c.r === 'k'), mx = Math.min(...kk.map(c => c.x)), my = Math.min(...kk.map(c => c.y));
      const kset = kk.map(c => (c.x - mx) + ',' + (c.y - my)).sort().join(' '), bset = C.cells(p, n - 1).map(key).sort().join(' ');
      ok(kset === bset, `${id} figure ${n}: the k tiles are exactly the figure before, tile for tile`);
    }
    prevCells = { k, g };
  }
  // the texts
  const ex = C.explicitText(p), rec = C.recursiveText(p);
  ok(!/(^|[^\d])1n/.test(ex) && !/\+ 0\b/.test(ex) && !/(^|[^\d])0n/.test(ex) && !/\^1\b/.test(ex), `${id}: explicit text is in class form (${ex})`);
  for (let n = 1; n <= 10; n++) eq(evalRule(ex, n), C.term(p, n), `${id}: explicit "${ex}" at n = ${n}`);
  // recursive text, run forward
  const seq = [p.first];
  if (p.kind === 'arithmetic') {
    const m = /^Start at (\d+)\. Next = previous \+ (\d+)\.$/.exec(rec);
    ok(!!m, `${id}: recursive text shape (${rec})`);
    if (m) { seq[0] = +m[1]; for (let n = 2; n <= 10; n++) seq.push(seq[n - 2] + +m[2]); }
  } else if (p.kind === 'geometric') {
    const m = /^Start at (\d+)\. Next = (\d+) × previous\.$/.exec(rec);
    ok(!!m, `${id}: recursive text shape (${rec})`);
    if (m) { seq[0] = +m[1]; for (let n = 2; n <= 10; n++) seq.push(seq[n - 2] * +m[2]); }
  } else {
    const m = /^Start at (\d+)\. From figure n to n \+ 1, add (.+?)\.$/.exec(rec);
    ok(!!m, `${id}: recursive text shape (${rec})`);
    if (m) { seq[0] = +m[1]; for (let n = 2; n <= 10; n++) seq.push(seq[n - 2] + evalRule(m[2], n - 1)); }
    ok(!/add the same|previous \+ \d/i.test(rec), `${id}: a quadratic pattern never says add the same`);
  }
  eq(seq, Array.from({ length: 10 }, (_, i) => C.term(p, i + 1)), `${id}: recursive text run forward`);
  // exponent tokens
  const toks = C.explicitTokens(p), hasSup = toks.some(t => t.sup !== undefined);
  ok(hasSup === /\^/.test(ex), `${id}: a superscript token exactly where the text has an exponent`);
  ok(toks.map(t => t.t !== undefined ? t.t : '').join('').indexOf('^') < 0, `${id}: no caret in the tokens`);
  // the table
  const rows = C.table(p, 1, 8);
  eq(rows.map(r => r.count), Array.from({ length: 8 }, (_, i) => C.term(p, i + 1)), `${id}: table counts`);
  eq(rows[0].change, null, `${id}: figure 1 has no change`);
  if (p.kind === 'quadratic') {
    const d = rows.slice(1).map(r => r.change.value);
    ok(new Set(d).size === d.length, `${id}: the differences all differ (${d})`);
    ok(d.every((v, i) => i === 0 || v > d[i - 1]), `${id}: the differences grow`);
  } else if (p.kind === 'arithmetic') {
    ok(rows.slice(1).every(r => r.change.kind === 'add' && r.change.value === p.diff), `${id}: the same is added`);
  } else {
    ok(rows.slice(1).every(r => r.change.kind === 'times' && r.change.value === p.ratio && r.change.text === '×' + p.ratio), `${id}: the same multiplies`);
  }
  // which figure
  const terms = []; for (let n = 1; n <= 3000 && C.term(p, n) <= 3000; n++) terms.push(C.term(p, n));
  for (let c = 1; c <= 3000; c++) {
    const idx = terms.indexOf(c), got = C.whichFigure(p, c);
    if (got !== (idx < 0 ? null : idx + 1)) { ok(false, `${id}: whichFigure(${c}) = ${got}, want ${idx < 0 ? null : idx + 1}`); break; }
  }
  passed++;
  ok(terms.length >= 4, `${id}: at least four terms below 3000`);
  // exact far past 2^53
  const N = 10n ** 6n + 7n, big = p.kind === 'geometric' ? (p.ratio === 2 ? 90n : p.ratio === 3 ? 50n : 40n) : N;
  const tb = C.termBig(p, big);
  eq(String(C.whichInfo(p, tb).nBig), String(big), `${id}: BigInt figure ${big} found exactly`);
  eq(C.whichInfo(p, tb + 1n).n, p.kind === 'arithmetic' && p.diff === 1 ? Number(big) + 1 : null, `${id}: one past figure ${big} is not a figure (unless the pattern adds 1)`);
  const w = C.whichWords(p, String(tb + (p.kind === 'arithmetic' && p.diff === 1 ? 0n : 1n)));
  ok(/^(Figure [\d,]+ has|No figure has)/.test(w), `${id}: words for a huge count: ${w.slice(0, 60)}`);
}

// ---- the kind words never call a quadratic arithmetic ----
for (const p of P.filter(q => q.kind === 'quadratic')) ok(/Neither arithmetic nor geometric/.test(C.kindWords(p)), `${p.id}: labelled neither`);

// ---- the three examples the teacher expects ----
const by = id => G.byId(id);
eq(C.explicitText(by('cap-columns')), '3n + 1', '3n + 1');
eq(C.explicitText(by('row-with-block')), 'n + 4', 'n + 4');
eq(C.explicitText(by('rows-of-five')), '5n', '5n');
eq(C.explicitText(by('blocks-three-rows')), '3 · 2^(n − 1)', '3 · 2^(n − 1)');
eq(C.explicitText(by('elbows')), '2n − 1', '2n − 1');
eq(C.recursiveText(by('blocks-three-rows')), 'Start at 3. Next = 2 × previous.', 'recursive text of doubling');
eq(C.whichFigure(by('cap-columns'), 100), 33, 'figure 33 has 100 tiles');
eq(C.whichFigure(by('cap-columns'), 101), null, 'no figure has 101 tiles');
eq(C.whichWords(by('cap-columns'), '101'), 'No figure has 101 tiles. Figure 33 has 100 tiles and figure 34 has 103 tiles, so 101 falls between them.', 'between words');
eq(C.whichWords(by('cap-columns'), '2'), 'No figure has 2 tiles: figure 1 already has 4 tiles.', 'below figure 1');
eq(C.whichWords(by('row-with-block'), '5'), 'Figure 1 has 5 tiles.', 'figure 1');
eq(C.whichWords(by('elbows'), '1'), 'Figure 1 has 1 tile.', 'singular tile');
eq(C.whichWords(by('cap-columns'), '1,000'), 'Figure 333 has 1,000 tiles.', 'commas allowed');
eq(C.whichWords(by('cap-columns'), '  100 '), 'Figure 33 has 100 tiles.', 'spaces trimmed');
eq(C.whichWords(by('staircase'), '36'), 'Figure 8 has 36 tiles.', 'staircase 36');
eq(C.whichWords(by('staircase'), '37'), 'No figure has 37 tiles. Figure 8 has 36 tiles and figure 9 has 45 tiles, so 37 falls between them.', 'staircase 37');
eq(C.whichWords(by('blocks-three-rows'), '100'), 'No figure has 100 tiles. Figure 6 has 96 tiles and figure 7 has 192 tiles, so 100 falls between them.', 'doubling between');
eq(C.whichWords(by('blocks-one'), '9007199254740993'), 'No figure has 9,007,199,254,740,993 tiles. Figure 54 has 9,007,199,254,740,992 tiles and figure 55 has 18,014,398,509,481,984 tiles, so 9,007,199,254,740,993 falls between them.', 'exact past 2^53');
eq(C.whichFigure(by('blocks-one'), '9007199254740992'), 54, '2^53 is figure 54');

// ---- kind refusals ----
for (const [t, re] of [['', /Type a number/], ['   ', /Type a number/], ['2.5', /whole/], ['.5', /whole/], ['10.', /whole/], ['-4', /negative/], ['−4', /negative/], ['0', /No figure has 0 tiles/], ['00', /No figure has 0 tiles/], ['abc', /whole number/], ['1e3', /whole number/], ['12 tiles', /whole number/], ['9'.repeat(31), /too big/]]) {
  const i = C.whichInfo(by('cap-columns'), t);
  ok(i.ok === false && re.test(i.message), `refuses "${t.slice(0, 12)}" kindly: ${i.message}`);
  eq(C.whichFigure(by('cap-columns'), t), null, `whichFigure of "${t.slice(0, 12)}" is null`);
}
eq(C.whichFigure(by('cap-columns'), 2.5), null, 'a decimal number is null');
eq(C.whichFigure(by('cap-columns'), -4), null, 'a negative number is null');
eq(C.whichFigure(by('cap-columns'), 0), null, 'zero is null');
eq(C.whichFigure(by('cap-columns'), NaN), null, 'NaN is null');

// ---- the axis ----
for (let m = 1; m <= 3000; m++) {
  const s = C.niceScale(m);
  const mag = Math.pow(10, Math.floor(Math.log10(s.step)));
  if (!(s.max >= m && s.ticks.length <= 7 && [1, 2, 5].includes(Math.round(s.step / mag)) && s.ticks.every(Number.isInteger) && s.ticks[0] === 0 && s.ticks[s.ticks.length - 1] === s.max && s.max - m < s.step)) { ok(false, `niceScale(${m}) = ${JSON.stringify(s)}`); break; }
}
passed++;
eq(C.niceScale(243), { max: 250, step: 50, ticks: [0, 50, 100, 150, 200, 250] }, 'axis for 243');
eq(C.niceScale(1), { max: 1, step: 1, ticks: [0, 1] }, 'axis for 1');

// ---- the worksheet ----
for (let seed = 1; seed <= 300; seed++) {
  for (const count of [2, 4, 6, 8]) {
    const a = C.makeSheet({ seed, count }), b = C.makeSheet({ seed, count });
    eq(JSON.stringify(a.problems.map(q => [q.pattern.id, q.ask])), JSON.stringify(b.problems.map(q => [q.pattern.id, q.ask])), `sheet ${seed}/${count} is repeatable`);
    eq(a.problems.length, count, `sheet ${seed}/${count} has ${count} problems`);
    ok(new Set(a.problems.map(q => q.pattern.id)).size === count, `sheet ${seed}/${count}: no pattern twice`);
    a.problems.forEach((q, i) => {
      const p = q.pattern;
      ok(q.n === i + 1 && q.fig4 === C.term(p, 4) && q.table.length === 6 && q.table[3].count === C.term(p, 4), `sheet ${seed}: problem ${i + 1} key figures`);
      const brute = []; for (let n = 1; n <= 200; n++) brute.push(C.term(p, n));
      const idx = brute.indexOf(q.ask);
      ok((idx < 0 ? null : idx + 1) === q.answerFigure, `sheet ${seed}: problem ${i + 1} (${p.id}, ${q.ask}) answer ${q.answerFigure}`);
      ok(q.answerWords === C.whichWords(p, String(q.ask)) && q.rule === C.explicitText(p), `sheet ${seed}: problem ${i + 1} words and rule`);
    });
  }
}
{
  const kinds = new Set();
  for (let seed = 1; seed <= 20; seed++) C.makeSheet({ seed, count: 4 }).problems.forEach(q => kinds.add(q.pattern.kind));
  eq([...kinds].sort(), ['arithmetic', 'geometric', 'quadratic'], 'a sheet of four mixes the kinds');
  let none = 0, found = 0;
  for (let seed = 1; seed <= 50; seed++) C.makeSheet({ seed, count: 8 }).problems.forEach(q => { if (q.answerFigure === null) none++; else found++; });
  ok(none > 50 && found > 50, `sheets ask both kinds of question (${none} none, ${found} found)`);
}
eq(C.makeSheet({ seed: 99999, count: 99 }).problems.length, 8, 'count clamps to 8');
eq(C.makeSheet({}).problems.length, 4, 'default count 4');

console.log(`gp-core: ${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
