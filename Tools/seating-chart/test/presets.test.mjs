// Layout presets and short names (WG24): the pure half. Pure Node, no browser, no port.
//   node Tools/seating-chart/test/presets.test.mjs
import {
  presetDesks, PRESET_KINDS, deskBox, desksOverlap, ROOM, snap, shortNames, splitName,
} from '../seating.mjs';

let passed = 0, failed = 0;
const ok = (cond, msg) => { if (cond) passed++; else { failed++; console.error('FAIL: ' + msg); } };
const eq = (a, b, msg) => ok(JSON.stringify(a) === JSON.stringify(b), `${msg}  got ${JSON.stringify(a)}  want ${JSON.stringify(b)}`);
const seeded = () => { let s = 7; return () => ((s = (s * 16807) % 2147483647) / 2147483647); };

/* ---- presetDesks: every preset, every n from 1 to 40 ---------------------------------- */
for (const kind of PRESET_KINDS) {
  let counts = 0, inside = 0, clear = 0, rots = 0, ids = 0, shape = 0;
  for (let n = 1; n <= 40; n++) {
    const d = presetDesks(kind, n, seeded());
    if (d.length === n) counts++; else console.error(`  ${kind} n=${n} gave ${d.length}`);
    if (d.every(x => { const b = deskBox(x); return b.x0 >= 0 && b.y0 >= 0 && b.x1 <= ROOM.width && b.y1 <= ROOM.height; })) inside++;
    else console.error(`  ${kind} n=${n} leaves the room`);
    let overlap = false;
    d.forEach((a, i) => d.slice(i + 1).forEach(c => { if (desksOverlap(a, c)) overlap = true; }));
    if (!overlap) clear++; else console.error(`  ${kind} n=${n} overlaps`);
    if (d.every(x => [0, 90, 180, 270].includes(x.rot))) rots++;
    if (new Set(d.map(x => x.id)).size === n && d.every(x => x.locked === false)) ids++;
    if (d.every(x => x.x % ROOM.grid === 0 && x.y % ROOM.grid === 0 && x.y >= 110 - ROOM.grid)) shape++;
  }
  eq(counts, 40, `${kind}: n desks for every n 1-40`);
  eq(inside, 40, `${kind}: every desk inside the room`);
  eq(clear, 40, `${kind}: no two desks overlap`);
  eq(rots, 40, `${kind}: rot is a multiple of 90 (all a saved chart keeps)`);
  eq(ids, 40, `${kind}: unique ids, none locked`);
  eq(shape, 40, `${kind}: snapped to the grid and under the board`);
}
ok(snap(1) === 0, 'snap is the same function the page uses');
eq(presetDesks('horseshoe', 0).length, 24, 'n of 0 falls back to the default of 24');
eq(presetDesks('horseshoe', 99).length, 40, 'n clamps at 40');
eq(presetDesks('nonsense', 8).length, 8, 'an unknown kind is read as a horseshoe, never an empty room');

{ // testing: single desks, never more than six columns, 66 px between desks across
  const d = presetDesks('testing', 24, seeded());
  eq(new Set(d.map(x => x.x)).size, 6, 'testing: six columns');
  const xs = [...new Set(d.map(x => x.x))].sort((a, b) => a - b);
  ok(xs.every((x, i) => i === 0 || (x - xs[i - 1]) - ROOM.deskW === 70), 'testing: the same 70 px gap (66 rounded up to the grid) between every pair of columns');
  const ysT = [...new Set(d.map(x => x.y))].sort((a, b) => a - b);
  ok(ysT.every((y, i) => i === 0 || y - ysT[i - 1] === ysT[1] - ysT[0]), 'testing: even row pitch');
  eq(new Set(d.map(x => x.y)).size, 4, 'testing: 24 desks is four rows of six');
}
{ // horseshoe: the side desks turn toward the middle, the back row faces the front
  const d = presetDesks('horseshoe', 20, seeded());
  ok(d.some(x => x.rot === 90) && d.some(x => x.rot === 270) && d.some(x => x.rot === 0), 'horseshoe: left side 90, right side 270, back 0');
  ok(d.filter(x => x.rot === 90).every(x => x.x + ROOM.deskW / 2 < ROOM.width / 2), 'horseshoe: 90 is only on the left');
  ok(d.filter(x => x.rot === 270).every(x => x.x + ROOM.deskW / 2 > ROOM.width / 2), 'horseshoe: 270 is only on the right');
}
{ // u: arms either side and a row across the back, nothing in the middle of the front
  const d = presetDesks('u', 15, seeded());
  const ys = [...new Set(d.map(x => x.y))].sort((a, b) => a - b);
  eq(d.filter(x => x.y === ys[ys.length - 1]).length, 5, 'u: 15 desks is an arm of 5? no: three sides of 5, so the back row holds 5');
  ok(d.every(x => x.rot === 0), 'u: desks face the front');
}
{ // stadium: a centre aisle, two wings, the outer columns slope back
  const d = presetDesks('stadium', 20, seeded());
  const mid = ROOM.width / 2;
  ok(d.filter(x => x.x + ROOM.deskW / 2 < mid).length === 10, 'stadium: half the desks in each wing');
  ok(!d.some(x => x.x < mid && x.x + ROOM.deskW > mid), 'stadium: nothing straddles the aisle');
}
{ // same seed, same desks; a different seed changes only the ids
  const a = presetDesks('horseshoe', 18, seeded()), b = presetDesks('horseshoe', 18, seeded());
  eq(a, b, 'a seeded preset is repeatable');
  eq(presetDesks('u', 18, seeded()).map(({ id, ...r }) => r), presetDesks('u', 18, () => 0.123).map(({ id, ...r }) => r), 'geometry does not depend on the id source');
}

/* ---- shortNames ------------------------------------------------------------------------ */
eq(splitName('Smith, Jo Ann'), { first: 'Jo', last: 'Smith' }, 'Last, First Middle');
eq(splitName('Jo Ann Smith'), { first: 'Jo', last: 'Smith' }, 'First Middle Last');
eq(splitName('Madonna'), { first: 'Madonna', last: '' }, 'one word is a first name');
eq(splitName('  '), { first: '', last: '' }, 'blank');
eq(shortNames(['Maria Lopez', 'Smith, Jo', 'Ana Gil']), ['Maria', 'Jo', 'Ana'], 'first names only when nothing clashes');
eq(shortNames(['Sam Lee', 'Sam Kim', 'Ana Gil']), ['Sam L.', 'Sam K.', 'Ana'], 'a clash gets the last initial, and only the clashing names');
eq(shortNames(['Lee, Sam', 'Kim, Sam']), ['Sam L.', 'Sam K.'], 'a clash in Last, First order');
eq(shortNames(['Sam Lee', 'Sam Lopez', 'Sam Kim']), ['Sam Le.', 'Sam Lo.', 'Sam K.'], 'the same initial grows to the shortest prefix that tells them apart');
eq(shortNames(['Sam Lee', 'Sam Lee']), ['Sam L.', 'Sam L. 2'], 'identical names are still told apart');
eq(shortNames(['sam lee', 'SAM KIM']), ['sam L.', 'SAM K.'], 'clashes ignore case');
eq(shortNames(['Sam', 'Sam']), ['Sam', 'Sam 2'], 'no last name at all');
eq(shortNames(['Alexander Hamilton', 'Aiden Cho'], n => (n.startsWith('Alexander') ? 'Xander' : '')), ['Xander', 'Aiden'], 'a preferred name replaces the first name');
eq(shortNames(['Alex Lee', 'Sam Kim'], n => (n === 'Sam Kim' ? 'Alex' : '')), ['Alex L.', 'Alex K.'], 'a preferred name that clashes gets the last initial of the real name');
eq(shortNames(['Jo Ann Smith'], () => 'AJ the Great'), ['AJ'], 'only the first word of a preferred name');
eq(shortNames([]), [], 'no names');
eq(shortNames(null), [], 'null is no names');
eq(shortNames(['', 'Ana']), ['', 'Ana'], 'a blank name stays blank and does not group');
eq(shortNames(['Sam Lee Jr.', 'Sam Kim Jr.']), ['Sam L.', 'Sam K.'], 'a Jr. is not a last name');
eq(shortNames(['Sam L.', 'Sam Lee']), ['Sam L.', 'Sam Le.'], 'no doubled period');
eq(shortNames([',Sam', 'Ana']), ['Sam', 'Ana'], 'a stray comma is dropped');
eq(shortNames([{}, 5, null, 'Ana']), ['', '', '', 'Ana'], 'an entry that is not a string is no name');
eq(shortNames(['Sam Lee'], () => { throw new Error('x'); }), ['Sam'], 'a failing preferred-name lookup is no preferred name');
ok(shortNames(['Sam Lee', 'Sam Kim']).every(t => !/Lee|Kim/.test(t)), 'no full last name ever appears');

console.log(`presets.test.mjs: ${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
