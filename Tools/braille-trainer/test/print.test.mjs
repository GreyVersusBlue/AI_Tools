// print.test.mjs — pure-logic tests for Tools/braille-trainer/bt-print.js (WG22).
//
//   node Tools/braille-trainer/test/print.test.mjs
//
// bt-print.js is a classic script that publishes BraillePrint and reads
// BrailleCore, so both run in one vm context. No browser. A cell is drawn from
// its mask alone, so the cases below read the circles out of the SVG string.
// Exits 1 on any failure.

import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const ctx = { window: {} };
ctx.globalThis = ctx.window;
vm.createContext(ctx);
// bt-print.js reads window.BrailleCore, and picks `window` when there is one
for (const f of ['bt-core.js', 'bt-print.js']) vm.runInContext(fs.readFileSync(path.join(here, '..', f), 'utf8'), ctx);
const C = ctx.window.BrailleCore;
const P = ctx.window.BraillePrint;

let passed = 0, failed = 0;
const ok = (cond, label) => { if (cond) passed++; else { failed++; console.log('  FAIL ' + label); } };
const eq = (a, b, label) => ok(JSON.stringify(a) === JSON.stringify(b), `${label} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);

// Which dots (1 to 6) an SVG shows filled, read from its circles in order.
function filled(svg) {
  const circles = svg.match(/<circle [^>]*>/g) || [];
  eq(circles.length, 6, 'a cell has six positions');
  return circles.map((c, i) => (/fill="#000"/.test(c) ? i + 1 : 0)).filter(Boolean);
}
const ring = (svg) => (svg.match(/<circle [^>]*fill="none"[^>]*>/g) || []).length;
const cellOf = (id) => C.cells(C.ITEMS[id].cells).map((m) => P.cellSvg(m));

console.log('bt-print — the printed cells and sheets');

// ── cells ──
eq(filled(cellOf('l-a')[0]), [1], 'a is dot 1');
eq(filled(cellOf('l-w')[0]), [2, 4, 5, 6], 'w is dots 2-4-5-6');
eq(filled(cellOf('l-j')[0]), [2, 4, 5], 'j is dots 2-4-5');
eq(filled(cellOf('ws-but')[0]), [1, 2], 'the wordsign for "but" is the letter b, dots 1-2');
eq(cellOf('sc-the').map(filled), [[2, 3, 4, 6]], '"the" is one cell, dots 2-3-4-6');
const numCells = cellOf('num');
eq(numCells.map(filled), [[3, 4, 5, 6]], 'the number sign is dots 3-4-5-6');
eq(cellOf('d-1').map(filled), [[3, 4, 5, 6], [1]], 'the digit 1 is the number sign then a');
eq(ring(cellOf('l-a')[0]), 5, 'the five empty positions of a are faint rings');
ok(/<svg[^>]*aria-hidden="true"/.test(cellOf('l-a')[0]), 'a cell is decoration inside a labelled sheet');
ok(!/class="[^"]*bdot/.test(cellOf('l-a')[0]), 'a cell does not lean on the screen css');
// true spacing: at 7.5 mm tall the cell is 6 mm across, the dots 2.5 mm apart
const small = P.cellSvg(1, { mm: 7.5 });
ok(/width="6mm" height="7.5mm"/.test(small), 'at 7.5 mm a cell is 6 mm across, the standard pitch');
const cx = (small.match(/cx="([\d.]+)"/g) || []).map((s) => +s.slice(4, -1));
eq(Math.abs(cx[0] - cx[3]) * 7.5 / 30, 2.5, 'dots 1 and 4 are 2.5 mm apart at that size');
ok(/width="20mm" height="25mm"/.test(P.cellSvg(1, { mm: 25 })), 'the wall chart cell is 25 mm tall');

// ── the wall chart ──
const wall = P.wall(C);
eq(wall.map((r) => r.length), [10, 10, 8, 10], 'the wall chart is four rows: a-j, k-t, u-z with two signs, 1-0');
eq(wall.flat().slice(0, 26).map((c) => c.label).join(''), 'abcdefghijklmnopqrstuvwxyz', 'twenty-six letters in order');
eq(wall[2].slice(6).map((c) => c.label), ['capital sign', 'number sign'], 'the capital and number signs follow z');
eq(wall[3].map((c) => c.label).join(''), '1234567890', 'the digits run 1 to 0');
eq(wall[3][0].masks, C.cells('A'), 'a digit is shown as the cell after the number sign');
eq(wall[3][9].masks, C.cells('J'), '0 is the cell of j');

// ── the contraction chart ──
eq(P.CHART_KINDS.map((k) => k.id), ['wordsigns', 'groupsigns', 'initial', 'final', 'shortforms', 'all'], 'the six chart kinds');
const count = (id) => P.chartRows(id, C).reduce((n, g) => n + g.items.length, 0);
eq([count('wordsigns'), count('groupsigns'), count('initial'), count('final'), count('shortforms'), count('all')], [39, 22, 33, 12, 58, 212],
  'each kind lists its signs (the groupsigns chart also shows "be", a lower groupsign), and "all" is all 212');
eq(P.chartRows('shortforms', C)[0].items.find((i) => i.label === 'about').dots, '1 / 1-2', '"about" is a, then b: dots 1 / 1-2');
const allIds = P.chartRows('all', C).flatMap((g) => g.items.map((i) => i.id));
eq(new Set(allIds).size, 212, 'no sign is listed twice');
const lowerRow = P.chartRows('groupsigns', C).find((g) => g.kind === 'lower');
eq(lowerRow.items.map((i) => i.label), ['ea', 'bb', 'cc', 'ff', 'gg', 'en', 'in', 'con', 'dis', 'be'].filter((l) => lowerRow.items.some((i) => i.label === l)), 'the Lower groupsigns row lists be (order of the curriculum, be last)');
ok(lowerRow.items.some((i) => i.label === 'be' && i.id === 'lw-be' && i.dots === '2-3'), 'be is on the Lower groupsigns row with its own id and dots 2-3');
ok(!P.chartRows('all', C).find((g) => g.kind === 'lower').items.some((i) => i.label === 'be'), 'the "all" chart lists be once, as a lower wordsign');
ok(P.chartRows('wordsigns', C).find((g) => g.kind === 'lowerword').items.some((i) => i.id === 'lw-be'), 'be is still a lower wordsign');
ok(P.chartRows('nonsense', C)[0].kind === 'wordsign', 'an unknown kind falls back to wordsigns');

// ── flashcards ──
const ids = C.UNITS[0].items.concat(C.UNITS[1].items, C.UNITS[2].items); // 15 letters
const sheets = P.cardSheets(ids, C);
eq(sheets.map((s) => s.side), ['front', 'back', 'front', 'back'], '15 cards: two pages of fronts, each with its back');
eq(sheets.map((s) => s.slots.length), [8, 8, 8, 8], 'every page has eight places');
eq(sheets[1].slots.slice(0, 2).map((s) => s.label), ['b', 'a'], 'the back page has each row reversed, for a long-edge flip');
eq(sheets[3].slots.filter((s) => s === null).length, 1, 'a short last page is padded');
eq(sheets[2].slots.map((s) => s && s.label), ['i', 'j', 'k', 'l', 'm', 'n', 'o', null], 'the last fronts are i to o and a blank');
eq(sheets[3].slots.map((s) => s && s.label), ['j', 'i', 'l', 'k', 'n', 'm', null, 'o'], 'and the blank moves with the mirrored row');
eq(P.cardSheets([], C), [], 'no signs, no sheets');
eq(P.cardSheets(['nope'], C), [], 'an id that is not a sign is dropped');

// ── the practice sheet ──
const the = P.practice('the', 'uncontracted', null, C).rows[0];
eq(the.masks, C.cells('THE'), 'uncontracted "the" is the letters t, h, e, never the contraction');
eq(P.practice('the', 'contracted', null, C).rows[0].masks, C.cells('!'), 'contracted "the" is the one cell');
eq(P.practice('and', 'uncontracted', null, C).rows[0].masks.length, 3, 'uncontracted "and" is three cells');
eq(P.practice('children', 'uncontracted', null, C).rows[0].masks.length, 8, 'uncontracted "children" spells all eight letters');
eq(P.practice('Hello', 'uncontracted', null, C).rows[0].masks, C.cells(',HELLO'), 'a capital is the capital sign and the letter');
eq(P.practice('42', 'uncontracted', null, C).rows[0].masks, C.cells('#DB'), 'a number is the number sign and letters a-j');
// signs I know: only what has been learned is contracted
const known = C.knownFrom({}); // nothing learned
eq(P.practice('the', 'known', known, C).rows[0].masks, C.cells('THE'), 'with no signs learned, "the" stays spelled out');
const u11 = new Set(['l-t', 'l-h', 'l-e', 'sc-the', 'ws-but']);
eq(P.practice('the', 'known', u11, C).rows[0].masks, C.cells('!'), 'once the sign for "the" is learned it is used');
const four = P.practice('cat dog\nbird, fish; 7', 'uncontracted', null, C);
eq(four.rows.map((r) => r.word), ['cat', 'dog', 'bird', 'fish', '7'], 'words split on spaces, lines, commas and semicolons');
eq(four.rows.map((r) => r.n), [1, 2, 3, 4, 5], 'rows are numbered 1 up');
const many = P.practice(Array.from({ length: 75 }, (_, i) => 'w' + i).join(' '), 'uncontracted', null, C);
eq([many.rows.length, many.extra], [60, 15], 'at most 60 words, and the rest counted');
const long = P.practice('a'.repeat(40), 'uncontracted', null, C);
eq([long.rows[0].word.length, long.clipped], [24, 1], 'a word is clipped at 24 letters and counted');
eq(P.practice('   ', 'uncontracted', null, C).rows, [], 'no words, no rows');
eq(P.practice('@@ ok', 'uncontracted', null, C).skipped, ['@@'], 'a word with nothing to draw is named, not dropped silently');
eq(P.pages(Array.from({ length: 20 }, (_, i) => i)).map((p) => p.length), [10, 10], 'twenty words are two pages of ten');
eq(P.pages([]).length, 0, 'no rows, no pages');
ok(P.units(C).length === C.UNITS.length, 'one card set per unit');

// nothing on paper is braille ASCII: no row, card or chart datum carries the ascii string
ok(!JSON.stringify([wall, P.chartRows('all', C), sheets]).includes('"ascii"'), 'no ascii field rides in the print data');

console.log(`\n${passed} passed, ${failed} failed`);
if (failed) process.exit(1);
console.log(`PASS — ${passed} green`);
