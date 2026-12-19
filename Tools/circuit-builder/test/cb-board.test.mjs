// cb-board.test.mjs — CircuitBoard, the rules of building on 149 Circuit Builder's board (S07 part 2, AI-296).
//
//   node Tools/circuit-builder/test/cb-board.test.mjs   (npm run test:circuit-board)
//
// What it holds: a part lies on one edge of the 18 by 10 grid with `a` on the point asked for; an edge holds one
// thing; a part that will not fit one way is put the next way round, clockwise; Rotate turns a part about its `a`
// terminal to the next free edge and says when there is none; a wire is laid along the row and then the column and
// stops at a part; nothing is laid twice; 40 parts and 120 pieces of wire at most; Delete at a point takes the part
// there (the one whose `a` is there first) and otherwise every piece of wire ending there; names (Bulb A, Bulb B,
// Battery, Battery 2) never repeat and a deleted name is given again; a battery's volts and a resistor's ohms come
// from the choices only. Then A SERIES PAIR BUILT WITH THESE CALLS ALONE solves to the spec's numbers (3.0 V, two
// bulbs: 0.15 A, 1.5 V and 0.225 W each), and 300 random builds stay legal boards the solver answers with no NaN.
// THE LINK (S07 part 3, AI-304): pack() writes a board as a short string of [0-9a-z_-] and unpack() reads it back
// the same (every preset, and every one of the 300 random builds: parts, places, values, blown bulbs, names, wires);
// unpack() refuses what pack() could not have written and any board that breaks a rule (two things on an edge, a
// part off the board, a value outside the choices, a forty-first part, a wire laid twice); clean() takes anything,
// keeps only what holds the rules, makes every id and every name itself, copies no other field and no text.
// (unpack()'s length cap has no mutant: a string past it already holds a forty-first part or a 121st wire, so the
// cap only saves the work of reading it.)
// Mutants, each of which must fail. Pure Node, no browser, no port.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const site = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const read = f => fs.readFileSync(path.join(site, 'Tools/circuit-builder', f), 'utf8');
const SRC = read('cb-board.js'), SOLVER = read('cb-solver.js'), PRESETS = read('cb-presets.js');

function load(mutate) {
  let src = SRC;
  if (mutate) { const o = mutate(src); if (o === src) throw new Error('mutant changed nothing'); src = o; }
  const ctx = {}; ctx.window = ctx; ctx.globalThis = ctx; vm.createContext(ctx);
  vm.runInContext(SOLVER, ctx, { timeout: 5000 });
  vm.runInContext(PRESETS, ctx, { timeout: 5000 });
  vm.runInContext(src, ctx, { timeout: 5000 });
  return { B: ctx.CircuitBoard, C: ctx.CircuitSolver, P: ctx.CircuitPresets };
}
function rng(seed) {
  let s = seed >>> 0;
  return () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const near = (a, b) => typeof a === 'number' && Math.abs(a - b) <= 1e-3;

/* a legal board: every part and wire on one edge of the grid, no edge used twice, ids and names unique, in the limits */
function legal(B, net) {
  const bad = [], edges = new Set(), ids = new Set(), names = new Set();
  const edge = (a, b) => Math.min(a, b) + '-' + Math.max(a, b);
  const nb = (a, b) => Number.isInteger(a) && Number.isInteger(b) && a >= 0 && b >= 0 && a < 180 && b < 180 && Math.abs(a % 18 - b % 18) + Math.abs(Math.floor(a / 18) - Math.floor(b / 18)) === 1;
  for (const p of net.parts) {
    if (!nb(p.a, p.b)) bad.push(`${p.id}: not on one edge (${p.a}, ${p.b})`);
    if (edges.has(edge(p.a, p.b))) bad.push(`${p.id}: its edge is used twice`);
    edges.add(edge(p.a, p.b));
    if (ids.has(p.id)) bad.push(`id ${p.id} twice`);
    if (names.has(p.name)) bad.push(`name ${p.name} twice`);
    ids.add(p.id); names.add(p.name);
    if (!B.TYPES.includes(p.type)) bad.push(`${p.id}: type ${p.type}`);
  }
  for (const w of net.wires) {
    if (!nb(w[0], w[1])) bad.push(`a wire not on one edge (${w})`);
    if (edges.has(edge(w[0], w[1]))) bad.push(`edge ${w} used twice`);
    edges.add(edge(w[0], w[1]));
  }
  if (net.parts.length > 40) bad.push(net.parts.length + ' parts');
  if (net.wires.length > 120) bad.push(net.wires.length + ' wires');
  return bad;
}

function check({ B, C, P }) {
  const bad = [];
  const ok = (c, m) => { if (!c) bad.push(m); };
  const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), `${m} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);
  const N = B.node, empty = () => ({ parts: [], wires: [] });

  ok(B.COLS === 18 && B.ROWS === 10 && B.MAX_PARTS === 40 && B.MAX_WIRES === 120, 'the board: 18 by 10, 40 parts, 120 wires');
  eq([B.COLS, B.ROWS], [P.COLS, P.ROWS], 'the same grid as the presets');
  eq([N(3, 2), P.node(3, 2), B.col(39), B.row(39)], [39, 39, 3, 2], 'a point is row * 18 + col');
  eq([B.BATTERY_VOLTS, B.RESISTOR_OHMS], [C.BATTERY_VOLTS, C.RESISTOR_OHMS], 'the same choices as the solver');
  eq(B.TYPES, C.TYPES, 'the same part types as the solver');
  eq([B.where(N(3, 2)), B.where(0), B.where(179)], ['column 4, row 3', 'column 1, row 1', 'column 18, row 10'], 'a point is said counted from 1');
  eq([B.step(0, 0), B.step(0, 1), B.step(0, 2), B.step(0, 3), B.step(17, 0), B.step(179, 1)], [1, 18, null, null, null, null], 'a step: right, down, and none off the board');
  eq([B.adjacent(17, 18), B.adjacent(0, 1), B.adjacent(0, 18), B.adjacent(0, 19), B.adjacent(0, 0), B.adjacent(-1, 0)], [false, true, true, false, false, false], 'neighbours: not round the end of a row, not on the slant');
  eq(JSON.stringify(B.walk(N(2, 2), N(4, 4))), JSON.stringify([N(3, 2), N(4, 2), N(4, 3), N(4, 4)]), 'a walk goes along the row, then the column');
  eq(B.walk(5, 5), [], 'a walk to the same point is nothing');

  /* placing */
  let net = empty();
  let r = B.place(net, 'battery', N(3, 5), 1, { V: 4.5 });
  ok(r.ok && r.part.a === N(3, 5) && r.part.b === N(3, 6) && r.dir === 1 && r.part.value.V === 4.5 && r.part.name === 'Battery' && r.part.type === 'battery', 'a battery placed pointing down: + on the point asked for');
  r = B.place(net, 'bulb', N(6, 2), 0);
  eq([r.part.a, r.part.b, r.part.name, r.part.value], [N(6, 2), N(7, 2), 'Bulb A', {}], 'a bulb placed to the right');
  eq(B.place(net, 'bulb', N(11, 2), 0).part.name, 'Bulb B', 'the second bulb is Bulb B');
  eq(B.place(net, 'battery', N(1, 1), 0).part.name, 'Battery 2', 'the second battery is Battery 2');
  eq(B.place(net, 'battery', N(1, 3), 0, { V: 7 }).part.value, { V: 3 }, 'a voltage not among the choices is 3.0');
  eq([B.place(net, 'resistor', N(1, 7), 0, { R: 50 }).part.value, B.place(net, 'resistor', N(1, 8), 0).part.value, B.place(net, 'switch', N(5, 8), 0).part.value], [{ R: 50 }, { R: 10 }, { closed: false }], 'a resistor takes its ohms; a switch starts open');
  eq(new Set(net.parts.map(p => p.id)).size, net.parts.length, 'ids are unique');
  eq(B.place(net, 'lamp', 0, 0), { ok: false, reason: 'type' }, 'an unknown part is refused');
  /* the edge is taken: the next way round */
  r = B.place(net, 'ammeter', N(6, 2), 0);
  ok(r.ok && r.dir === 1 && r.part.b === N(6, 3), 'on a taken edge, the part goes the next way round (down)');
  r = B.place(net, 'voltmeter', N(17, 0), 0);
  ok(r.ok && r.dir === 1 && r.part.b === N(17, 1), 'off the right edge of the board: down instead');
  r = B.place(net, 'voltmeter', N(17, 9), 0);
  ok(r.ok && r.dir === 2 && r.part.b === N(16, 9), 'in the bottom right corner: left');
  /* no room at all */
  let box = empty();
  B.addWire(box, 0, 1); B.addWire(box, 0, 18);
  eq(B.place(box, 'bulb', 0, 0), { ok: false, reason: 'no-room' }, 'a corner with wire both ways: no room');
  eq(box.parts.length, 0, 'and nothing was added');
  /* a deleted name is given again */
  let names = empty();
  const a1 = B.place(names, 'bulb', 0, 0).part; B.place(names, 'bulb', 36, 0); B.removePart(names, a1.id);
  eq(B.place(names, 'bulb', 72, 0).part.name, 'Bulb A', 'a deleted bulb’s letter is given to the next');
  let lots = empty();
  for (let k = 0; k < 28; k++) B.place(lots, 'bulb', N(k % 9 * 2, Math.floor(k / 9) * 2), 0);
  eq([lots.parts[25].name, lots.parts[26].name, lots.parts[27].name], ['Bulb Z', 'Bulb AA', 'Bulb AB'], 'after Bulb Z: AA, AB');
  /* 40 parts at most */
  let full = empty();
  for (let k = 0; k < 40; k++) ok(B.place(full, 'resistor', N(k % 9 * 2, Math.floor(k / 9) * 2), 0).ok, 'part ' + (k + 1) + ' of 40 placed');
  eq([B.place(full, 'bulb', N(0, 9), 0), full.parts.length], [{ ok: false, reason: 'full' }, 40], 'the forty-first is refused');

  /* rotating */
  net = empty();
  const bat = B.place(net, 'battery', N(5, 5), 0).part;
  const turns = [];
  for (let k = 0; k < 4; k++) { const t = B.rotate(net, bat.id); turns.push([t.ok, t.dir, bat.a, bat.b]); }
  eq(turns, [[true, 1, N(5, 5), N(5, 6)], [true, 2, N(5, 5), N(4, 5)], [true, 3, N(5, 5), N(5, 4)], [true, 0, N(5, 5), N(6, 5)]], 'Rotate: a quarter clockwise about the + terminal each time, and round again');
  B.addWire(net, N(5, 5), N(5, 6));
  eq([B.rotate(net, bat.id).dir, bat.b], [2, N(4, 5)], 'Rotate skips an edge that is taken');
  const corner = B.place(net, 'bulb', 0, 0).part;
  eq([B.rotate(net, corner.id).dir, B.rotate(net, corner.id).dir, corner.b], [1, 0, 1], 'in a corner Rotate has two ways only');
  B.addWire(net, 0, 18);
  eq([B.rotate(net, corner.id), corner.b], [{ ok: false, reason: 'no-room' }, 1], 'no free edge: Rotate says so and leaves the part');
  eq(B.rotate(net, 'nobody'), { ok: false, reason: 'missing' }, 'no such part');
  const preset = P.get('series');
  B.rotate(preset, 'A');
  ok(preset.parts[1].label === undefined && preset.parts[2].label === 'below', 'a turned preset part gives up its label side; the others keep theirs');
  eq(legal(B, preset), [], 'a preset with a part turned is still a legal board');

  /* moving a placed part (WS21): `a` goes to the point asked for, `b` one step on the same way; refused spots change nothing */
  net = empty();
  const mv = B.place(net, 'resistor', N(5, 5), 0, { R: 20 }).part;   /* a (5,5), b (6,5): pointing right */
  const keepWire = [N(4, 5), N(5, 5)];
  B.addWire(net, keepWire[0], keepWire[1]);
  eq([B.movePart(net, mv.id, N(8, 3)).ok, mv.a, mv.b, mv.value, mv.name, mv.id], [true, N(8, 3), N(9, 3), { R: 20 }, 'Resistor', mv.id], 'movePart: a on the new point, b one step right, value, name and id kept');
  eq(net.wires, [keepWire], 'and a wire stays where it was (the part is joined to whatever it lands on)');
  eq(B.movePart(net, mv.id, N(8, 3)), { ok: true, part: mv, moved: false }, 'dropped where it is: nothing moved');
  eq([B.movePart(net, mv.id, N(9, 3)).ok, mv.a, mv.b], [true, N(9, 3), N(10, 3)], 'onto the edge it half covers (one step along): allowed, it does not collide with itself');
  const down = B.place(net, 'bulb', N(2, 2), 1).part;   /* pointing down */
  eq([B.movePart(net, down.id, N(12, 6)).ok, down.a, down.b], [true, N(12, 6), N(12, 7)], 'a part pointing down keeps pointing down');
  const left = B.place(net, 'battery', N(10, 8), 2).part;
  eq([B.movePart(net, left.id, N(0, 0)), left.a, left.b], [{ ok: false, reason: 'off' }, N(10, 8), N(9, 8)], 'b would be off the board (a battery pointing left at column 1): refused, unchanged');
  eq([B.movePart(net, mv.id, N(17, 5)), mv.a], [{ ok: false, reason: 'off' }, N(9, 3)], 'right at the right edge, pointing right: refused');
  eq([B.movePart(net, mv.id, 999), B.movePart(net, mv.id, -1), B.movePart(net, mv.id, 3.5)].map(x => x.reason), ['off', 'off', 'off'], 'a point off the board or not a whole number: refused');
  B.addWire(net, N(12, 2), N(13, 2));
  eq([B.movePart(net, mv.id, N(12, 2)), mv.a], [{ ok: false, reason: 'taken' }, N(9, 3)], 'onto an edge with a wire: refused, unchanged');
  eq([B.movePart(net, mv.id, N(9, 8)), mv.a], [{ ok: false, reason: 'taken' }, N(9, 3)], 'onto the very edge another part lies on: refused');
  eq([B.movePart(net, mv.id, N(12, 6)).ok, mv.a, mv.b], [true, N(12, 6), N(13, 6)], 'but across the end of a part (sharing a point, not the edge): allowed');
  B.movePart(net, mv.id, N(9, 3));
  eq(B.movePart(net, 'nobody', 0), { ok: false, reason: 'missing' }, 'no such part');
  const presetMove = P.get('series');
  B.movePart(presetMove, 'A', N(2, 8));
  ok(presetMove.parts[1].label === undefined && presetMove.parts[2].label === 'below', 'a moved preset part gives up its label side; the others keep theirs');
  eq(legal(B, presetMove), [], 'a preset with a part moved is still a legal board');
  /* 200 random moves keep every board legal, and the solver answers each */
  {
    const rnd = rng(77);
    const bd = P.get('mix');
    for (let t = 0; t < 200; t++) {
      const part = bd.parts[Math.floor(rnd() * bd.parts.length)], to = Math.floor(rnd() * 180);
      const was = JSON.stringify(bd), res = B.movePart(bd, part.id, to);
      if (!res.ok && JSON.stringify(bd) !== was) { bad.push(`random move ${t}: refused but changed the board`); break; }
      const l = legal(B, bd);
      if (l.length) { bad.push(`random move ${t}: ${l[0]}`); break; }
      if (!Object.values(C.solve(bd).partI).every(Number.isFinite)) { bad.push(`random move ${t}: the solver gave NaN`); break; }
    }
  }
  /* the moved part is wired by its new place: a lone bulb moved onto a wired loop lights, moved off it goes dark */
  {
    const loop = { parts: [], wires: [] };
    B.place(loop, 'battery', N(1, 1), 0, { V: 3 });      /* + (1,1), - (2,1) */
    const bl = B.place(loop, 'bulb', N(6, 6), 0).part;                    /* away from the loop */
    [[N(1, 1), N(1, 2)], [N(1, 2), N(2, 2)], [N(2, 2), N(3, 2)], [N(3, 2), N(3, 1)], [N(3, 1), N(2, 1)]].forEach(w => B.addWire(loop, w[0], w[1]));
    ok(Math.abs(C.solve(loop).partI[bl.id]) < 1e-9, 'a bulb away from the loop carries nothing');
    B.movePart(loop, bl.id, N(2, 2));   /* a (2,2) b (3,2): lies on the wire edge (2,2)-(3,2) */
    eq(B.movePart(loop, bl.id, N(2, 2)).reason, 'taken', 'the wire edge it would cover is taken');
    ok(Math.abs(C.solve(loop).partI[bl.id]) < 1e-9, 'refused, so still dark');
    B.removeWire(loop, N(2, 2), N(3, 2));
    eq(B.movePart(loop, bl.id, N(2, 2)).moved, true, 'with that wire taken out the bulb fits in the gap');
    ok(Math.abs(C.solve(loop).partI[bl.id] - 0.3) < 1e-6, 'and the loop (3 V on 10 ohm) carries 0.30 A through it');
  }

  /* wires */
  net = empty();
  eq([B.addWire(net, 0, 1), B.addWire(net, 1, 0), net.wires], [{ ok: true, added: true }, { ok: true, added: false }, [[0, 1]]], 'a wire is laid once, whichever way it is asked for');
  eq([B.addWire(net, 0, 2), B.addWire(net, 17, 18), B.addWire(net, 0, 19), B.addWire(net, 179, 180)], [{ ok: false, reason: 'apart' }, { ok: false, reason: 'apart' }, { ok: false, reason: 'apart' }, { ok: false, reason: 'off' }], 'a wire joins neighbours only');
  const blocker = B.place(net, 'bulb', N(4, 0), 0).part;
  eq(B.addWire(net, N(4, 0), N(5, 0)), { ok: false, reason: 'part' }, 'no wire along a part');
  eq([B.lay(net, N(1, 0), N(8, 0)), net.wires.length], [{ added: 3, reached: N(4, 0), blocked: 'part' }, 4], 'a laid wire stops at a part');
  eq(B.lay(net, N(0, 0), N(2, 2)), { added: 2, reached: N(2, 2), blocked: null }, 'a laid wire reuses what is there: 2 new pieces of 4');
  eq(B.lay(net, N(2, 2), N(2, 2)), { added: 0, reached: N(2, 2), blocked: null }, 'a wire to the same point lays nothing');
  eq(B.occupant(net, N(5, 0), N(4, 0)).part.id, blocker.id, 'an edge knows its part from either end');
  eq([B.occupant(net, 1, 0).kind, B.occupant(net, 100, 101)], ['wire', null], 'and its wire, or nothing');
  let reel = empty();
  for (let rr = 0; rr < 7; rr++) B.lay(reel, N(0, rr), N(17, rr));
  eq(reel.wires.length, 119, 'seven rows of wire: 119 pieces');
  eq([B.lay(reel, N(0, 8), N(5, 8)), reel.wires.length], [{ added: 1, reached: N(1, 8), blocked: 'full' }, 120], 'the board is full at 120 pieces of wire');
  eq(B.addWire(reel, N(0, 9), N(1, 9)), { ok: false, reason: 'full' }, 'and one more is refused');
  eq(B.addWire(reel, N(0, 0), N(1, 0)), { ok: true, added: false }, 'a full board still knows a wire that is there');

  /* deleting */
  net = empty();
  const b1 = B.place(net, 'bulb', N(4, 4), 0).part, b2 = B.place(net, 'resistor', N(5, 4), 0).part;
  B.lay(net, N(4, 4), N(4, 7)); B.addWire(net, N(4, 4), N(3, 4));
  eq([B.at(net, N(5, 4)).part.id, B.at(net, N(4, 4)).part.id, B.at(net, N(6, 4)).part.id], [b2.id, b1.id, b2.id], 'at a point: the part whose a terminal is there first, then one whose b is');
  eq(B.at(net, N(4, 4)).wires.length, 2, 'and the wires that end there');
  eq(B.at(net, N(10, 9)), { part: null, wires: [] }, 'an empty point has nothing');
  let gone = B.removeAt(net, N(5, 4));
  ok(gone.kind === 'part' && gone.part.id === b2.id && net.parts.length === 1, 'Delete at a point takes the part whose a is there');
  gone = B.removeAt(net, N(4, 4));
  ok(gone.kind === 'part' && gone.part.id === b1.id && net.wires.length === 4, 'then the other part, and no wire yet');
  eq([B.removeAt(net, N(4, 4)), net.wires.length], [{ kind: 'wire', count: 2 }, 2], 'with no part there, every piece of wire ending at the point');
  eq([B.removeAt(net, N(4, 4)), B.removeAt(net, N(10, 9))], [null, null], 'nothing there: nothing removed');
  eq([B.removeWire(net, N(4, 6), N(4, 5)), B.removeWire(net, N(4, 6), N(4, 5)), net.wires.length], [true, false, 1], 'one piece of wire is removed by its two ends, once');
  eq([B.removePart(net, 'nobody'), B.isEmpty(net), B.isEmpty(empty())], [null, false, true], 'removing nobody; an empty board is empty');

  /* values */
  net = empty();
  const vb = B.place(net, 'battery', 0, 0).part, vr = B.place(net, 'resistor', 36, 0).part, vl = B.place(net, 'bulb', 72, 0).part;
  eq([B.setValue(net, vb.id, { V: 9 }), vb.value.V, B.setValue(net, vb.id, { V: 12 }), vb.value.V], [true, 9, false, 9], 'a battery takes a voltage from the choices only');
  eq([B.setValue(net, vr.id, { R: 100 }), vr.value.R, B.setValue(net, vr.id, { R: 0 }), vr.value.R], [true, 100, false, 100], 'a resistor takes ohms from the choices only');
  eq([B.setValue(net, vl.id, { R: 5 }), B.setValue(net, vb.id, { R: 5 }), B.setValue(net, 'nobody', { V: 3 }), vl.value], [false, false, false, {}], 'a bulb has no value to set');

  /* ── a series pair built with these calls alone solves to the spec's numbers ── */
  net = empty();
  const battery = B.place(net, 'battery', N(3, 5), 0, { V: 3 }).part;
  B.rotate(net, battery.id);   /* + at (3,5), - at (3,6): pointing down */
  const A = B.place(net, 'bulb', N(6, 2), 0).part, Bb = B.place(net, 'bulb', N(11, 2), 0).part;
  B.lay(net, N(3, 5), N(3, 2)); B.lay(net, N(3, 2), N(6, 2)); B.lay(net, N(7, 2), N(11, 2));
  B.lay(net, N(12, 2), N(15, 2)); B.lay(net, N(15, 2), N(15, 9)); B.lay(net, N(15, 9), N(3, 9)); B.lay(net, N(3, 9), N(3, 6));
  eq(legal(B, net), [], 'the built series pair is a legal board');
  let s = C.solve(net);
  ok(near(s.partI[battery.id], 0.15) && near(s.partV[A.id], 1.5) && near(s.partV[Bb.id], 1.5) && near(s.power[A.id], 0.225) && s.warnings.length === 0, `built by hand, two bulbs in series on 3.0 V: 0.15 A, 1.5 V and 0.225 W each (${s.partI[battery.id]}, ${s.partV[A.id]})`);
  const want = P.get('series');
  eq([net.wires.length, net.parts.map(p => [p.type, p.a, p.b])], [want.wires.length, want.parts.map(p => [p.type, p.a, p.b])], 'and it is the preset’s board, part for part');
  B.removePart(net, Bb.id);
  s = C.solve(net);
  ok(s.warnings.includes('open') && Math.abs(s.partI[A.id]) < 1e-9, 'take one bulb out of the series pair: open, and the other is dark');
  B.addWire(net, N(11, 2), N(12, 2));
  s = C.solve(net);
  ok(near(s.partI[battery.id], 0.3) && s.warnings.length === 0, 'a wire in its place: 0.30 A');
  B.setValue(net, battery.id, { V: 9 });
  eq(C.solve(net).blown, [A.id], '9.0 V on the one bulb blows it');

  /* ── 300 random builds: always a legal board, always an answer ── */
  for (let seed = 1; seed <= 300; seed++) {
    const rnd = rng(seed), pick = n => Math.floor(rnd() * n);
    const b = seed % 5 === 0 ? P.get(P.ids[seed % 7]) : empty();
    for (let k = 0; k < 90; k++) {
      const op = rnd();
      if (op < 0.35) B.place(b, B.TYPES[pick(6)], pick(180), pick(4), { V: B.BATTERY_VOLTS[pick(5)], R: B.RESISTOR_OHMS[pick(5)], closed: rnd() < 0.7 });
      else if (op < 0.7) B.lay(b, pick(180), pick(180));
      else if (op < 0.8 && b.parts.length) B.rotate(b, b.parts[pick(b.parts.length)].id);
      else if (op < 0.9) B.removeAt(b, pick(180));
      else if (b.wires.length) { const w = b.wires[pick(b.wires.length)]; B.removeWire(b, w[1], w[0]); }
    }
    const l = legal(B, b);
    if (l.length) { bad.push(`build #${seed}: ${l[0]}`); if (bad.length > 20) return bad; continue; }
    const sol = C.solve(b);
    const nums = Object.values(sol.partI).concat(Object.values(sol.partV), Object.values(sol.power), sol.wireI);
    ok(nums.every(Number.isFinite), `build #${seed}: a number that is not one`);
    /* the link: this board packed and read back is this board */
    sol.blown.forEach(id => { B.find(b, id).value.blown = true; });
    const text = B.pack(b), back = B.unpack(text);
    if (!back) { bad.push(`build #${seed}: unpack(pack()) refused its own board`); continue; }
    ok(/^[0-9a-z_-]+$/.test(text) && text.length <= B.PACK_MAX && text.length === 2 + 6 * b.parts.length + 3 * b.wires.length, `build #${seed}: the packed board is ${text.length} characters of 0-9 a-z _ -`);
    ok(B.sameLayout(b, back) && legal(B, back).length === 0, `build #${seed}: read back, the same parts on the same edges and the same wires`);
    eq(back.parts.map(q => q.value), b.parts.map(q => q.type === 'bulb' ? (q.value.blown ? { blown: true } : {}) : q.value), `build #${seed}: read back, the same values`);
    eq(back.parts.map(q => q.name), b.parts.map(q => q.name), `build #${seed}: read back, the same names`);
    eq(back.parts.map(q => q.id), b.parts.map((q, k) => 'p' + (k + 1)), `build #${seed}: read back, ids made here`);
    eq(B.pack(back), text, `build #${seed}: packed again, the same string`);
  }

  /* ── the link: presets, refusals, clean() ── */
  for (const id of P.ids) {
    const want = P.get(id), back = B.unpack(B.pack(want));
    ok(back && B.sameLayout(want, back), `preset ${id}: packed and read back, the same board`);
    if (!back) continue;
    eq(back.parts.map(q => [q.name, q.value]), want.parts.map(q => [q.name, q.value]), `preset ${id}: the same names and values`);
    ok(back.parts.every(q => q.label === undefined) && back.name === undefined && back.say === undefined, `preset ${id}: nothing but parts and wires comes back`);
    ok(B.pack(want).length < 160, `preset ${id}: under 160 characters`);
  }
  eq([B.pack(empty()), B.unpack('1-')], ['1-', { parts: [], wires: [] }], 'an empty board is "1-"');
  eq(B.unpack('1b3i110l1w011s2400_-000'), { parts: [
    { id: 'p1', type: 'battery', name: 'Battery', a: 126, b: 144, value: { V: 3 } },
    { id: 'p2', type: 'bulb', name: 'Bulb B', a: 68, b: 69, value: { blown: true } },
    { id: 'p3', type: 'switch', name: 'Switch', a: 76, b: 77, value: { closed: false } }], wires: [[0, 1]] }, 'a string read by hand: a 3 V battery pointing down, a blown Bulb B, an open switch with no name given, one wire');
  const fullest = () => {
    const n = empty();
    for (let k = 0; k < 40; k++) B.place(n, 'bulb', (k % 9) * 2 + Math.floor(k / 9) * 36, 0);
    for (let r = 1; r < 10; r += 2) B.lay(n, r * 18, r * 18 + 17);
    for (const r of [1, 3]) for (let c = 0; c < 18 && n.wires.length < 120; c++) B.addWire(n, r * 18 + c, (r + 1) * 18 + c);
    return n;
  };
  const most = fullest();
  eq([most.parts.length, most.wires.length, B.pack(most).length, B.PACK_MAX], [40, 120, 602, 602], 'the fullest board (40 parts, 120 wires) packs to 602 characters, the most unpack() reads');
  ok(B.sameLayout(most, B.unpack(B.pack(most))), 'and comes back whole');
  eq(B.unpack(B.pack(most)).parts[39].name, 'Bulb AN', 'its fortieth bulb, whose name is past what one character holds, is named again by its place: Bulb AN');
  const REFUSED = {
    'not a string': 12, 'nothing': '', 'no version': '-', 'another version': '2-', 'no dash': '1', 'a capital': '1B00000-', 'a space': '1 -',
    'markup': '1<script>alert(1)</script>-', 'a part cut short': '1b0000-', 'an unknown type': '1x00000-', 'a direction of 4': '1l00400-',
    'a part off the right edge': '1l0h000-', 'a part off the bottom': '1l4z100-', 'a point past 179': '1l5000_-', 'a battery of no choice': '1b00050-',
    'a resistor of no choice': '1r00090-', 'a closed ammeter': '1a00010-', 'a switch of 2': '1s00020-', 'two parts on one edge': '1l00000l00001-',
    'two parts on one edge from either end': '1l00000l01201-', 'a wire on a part': '1l00000-000', 'a wire laid twice': '1-000000', 'a wire off the bottom': '1-4z1',
    'a wire off the right edge': '1-0h0', 'a wire going up': '1-002', 'a wire cut short': '1-00', 'a forty-first part': B.pack(most).replace('-', 'l4y000-'),
    'a hundred and twenty-first wire': B.pack({ parts: [], wires: most.wires }) + '4x0', 'too long': '1-' + '000'.repeat(201)
  };
  for (const [why, text] of Object.entries(REFUSED)) eq(B.unpack(text), null, `unpack refuses ${why}`);
  eq([B.clean(null), B.clean('1-'), B.clean(7), B.clean(undefined)], [null, null, null, null], 'clean() refuses what is not an object');
  eq(B.clean({}), { net: { parts: [], wires: [] }, dropped: 0 }, 'clean() of an empty object is an empty board');
  const dirty = B.clean({ name: '<img src=x onerror=alert(1)>', say: 'x', evil: 1, parts: [
    { id: '<b>', type: 'bulb', a: 0, b: 1, name: '<script>alert(1)</script>', label: 'left', value: { blown: 'yes', onload: 'x' }, extra: {} },
    { id: 'p1', type: 'bulb', a: 2, b: 3, name: 'Bulb A', value: { blown: true } },
    { type: 'bulb', a: 4, b: 5, name: 'Bulb A' },
    { type: 'battery', a: 18, b: 19, name: 'Battery 7', value: { V: 12 } },
    { type: 'resistor', a: 20, b: 21, name: 'Battery', value: { R: 50 } },
    { type: 'switch', a: 22, b: 23, value: { closed: 'true' } },
    { type: 'bulb', a: 1, b: 0 }, { type: 'bulb', a: 0, b: 2 }, { type: 'bulb', a: 17, b: 18 }, { type: 'bulb', a: 179, b: 180 }, { type: 'bulb', a: '0', b: '1' },
    { type: 'lamp', a: 40, b: 41 }, null, 'bulb', { type: 'bulb', a: 0.5, b: 1.5 }, { type: 'toString', a: 60, b: 61 }
  ], wires: [[36, 37], [37, 36], [0, 1], [36, 38], [36], [36, 37, 38], 'ab', null, [54, 55]] });
  eq(dirty.net, { parts: [
    { id: 'p1', type: 'bulb', name: 'Bulb B', a: 0, b: 1, value: {} },
    { id: 'p2', type: 'bulb', name: 'Bulb A', a: 2, b: 3, value: { blown: true } },
    { id: 'p3', type: 'bulb', name: 'Bulb C', a: 4, b: 5, value: {} },
    { id: 'p4', type: 'battery', name: 'Battery 7', a: 18, b: 19, value: { V: 3 } },
    { id: 'p5', type: 'resistor', name: 'Resistor', a: 20, b: 21, value: { R: 50 } },
    { id: 'p6', type: 'switch', name: 'Switch', a: 22, b: 23, value: { closed: true } }
  ], wires: [[36, 37], [54, 55]] }, 'clean(): only what holds the rules, every id made here, a name kept only if it is one the board gives that type and is not taken, values from the choices, no other field');
  eq(dirty.dropped, 10 + 7, 'and it counts what it left out: 10 parts and 7 wires');
  ok(!/[<>]|script|onerror|evil|extra|label/.test(JSON.stringify(dirty.net)), 'no text of the sender’s is in the cleaned board');
  const many = B.clean({ parts: most.parts.concat([{ type: 'bulb', a: 162, b: 163 }]), wires: most.wires.concat([[176, 177]]) });
  eq([many.net.parts.length, many.net.wires.length, many.dropped], [40, 120, 2], 'clean() keeps 40 parts and 120 wires at most');
  eq([B.clean({ parts: 'x', wires: {} }).dropped, B.sameLayout(P.get('series'), P.get('one')), B.sameLayout(P.get('series'), P.get('switch')), B.sameLayout(P.get('one'), P.get('one'))], [2, false, false, true], 'parts or wires that are not lists are counted; sameLayout tells the presets apart');
  return bad;
}

const base = check(load());
let failed = 0;
if (base.length) { failed++; console.log('FAIL the board:'); base.slice(0, 25).forEach(b => console.log('     ' + b)); }
else console.log('ok   the board’s rules, a series pair built by hand, 300 random builds, and the link');

const sub = (a, b) => src => src.replace(a, b);
const MUTANTS = [
  ['a part may share an edge', sub('if (b === null || occupant(net, at, b)) continue;', 'if (b === null) continue;')],
  ['a part may hang off the board', sub('return c < 0 || c >= COLS || r < 0 || r >= ROWS ? null : node(c, r);', 'return node(c, r);')],
  ['placing never tries another way', sub('for (var k = 0; k < 4; k++) {\n      var d = (first + k) % 4, b = step(at, d);', 'for (var k = 0; k < 1; k++) {\n      var d = (first + k) % 4, b = step(at, d);')],
  ['Rotate turns anticlockwise', sub('var d = (now + k) % 4, b = step(part.a, d);', 'var d = (now + 4 - k) % 4, b = step(part.a, d);')],
  ['Rotate turns onto a taken edge', sub('if (b === null || occupant(net, part.a, b, id)) continue;', 'if (b === null) continue;')],
  ['Rotate keeps a preset’s label side', sub('delete part.label;', '')],
  ['a part may move onto a taken edge', sub("if (occupant(net, at, b, id)) return { ok: false, reason: 'taken' };", '')],
  ['a part may move off the board', sub("if (b === null) return { ok: false, reason: 'off' };\n    if (occupant", 'if (occupant')],
  ['a move turns the part to point right', sub('var b = step(at, dirOf(part.a, part.b));', 'var b = step(at, 0);')],
  ['a move collides with the part itself', sub('if (occupant(net, at, b, id))', 'if (occupant(net, at, b))')],
  ['a refused move still moves the part', sub("if (occupant(net, at, b, id)) return { ok: false, reason: 'taken' };", "if (occupant(net, at, b, id)) { part.a = at; part.b = b; return { ok: false, reason: 'taken' }; }")],
  ['a move keeps a preset’s label side', sub('part.a = at; part.b = b;\n    delete part.label;', 'part.a = at; part.b = b;')],
  ['a move takes the wires with it', sub('part.a = at; part.b = b;\n    delete part.label;', 'net.wires = net.wires.filter(function (w) { return w[0] !== part.a && w[1] !== part.a; }); part.a = at; part.b = b;\n    delete part.label;')],
  ['41 parts', sub('if (net.parts.length >= MAX_PARTS)', 'if (net.parts.length > MAX_PARTS)')],
  ['121 wires', sub('if (net.wires.length >= MAX_WIRES)', 'if (net.wires.length > MAX_WIRES)')],
  ['a wire laid twice', sub("if (o && o.kind === 'wire') return { ok: true, added: false };", '')],
  ['a wire along a part', sub("if (o) return { ok: false, reason: 'part' };", '')],
  ['a wire on the slant', sub('Math.abs(col(a) - col(b)) + Math.abs(row(a) - row(b)) === 1', 'Math.abs(col(a) - col(b)) <= 1 && Math.abs(row(a) - row(b)) <= 1')],
  ['a walk goes down the column first', sub('while (c !== c2) { c += c2 > c ? 1 : -1; out.push(node(c, r)); }\n    while (r !== r2) { r += r2 > r ? 1 : -1; out.push(node(c, r)); }', 'while (r !== r2) { r += r2 > r ? 1 : -1; out.push(node(c, r)); }\n    while (c !== c2) { c += c2 > c ? 1 : -1; out.push(node(c, r)); }')],
  ['a laid wire jumps a part', sub("if (!res.ok) { out.blocked = res.reason; break; }", "if (!res.ok) { out.blocked = res.reason; out.reached = path[i]; continue; }")],
  ['Delete takes the wires with the part', sub("if (here.part) return { kind: 'part', part: removePart(net, here.part.id) };", "if (here.part) { net.wires = net.wires.filter(function (w) { return w[0] !== n && w[1] !== n; }); return { kind: 'part', part: removePart(net, here.part.id) }; }")],
  ['Delete takes one piece of wire only', sub('net.wires = net.wires.filter(function (w) { return w[0] !== n && w[1] !== n; });', 'net.wires.splice(here.wires[0], 1);')],
  ['at a point, the b terminal first', sub('if (net.parts[i].a === n) { part = net.parts[i]; break; }', 'if (net.parts[i].b === n) { part = net.parts[i]; break; }')],
  ['every bulb is Bulb A', sub('if (!used[name]) return name;', 'return name;')],
  ['any voltage is taken', sub("if (part.type === 'battery' && BATTERY_VOLTS.indexOf(v.V) >= 0)", "if (part.type === 'battery')")],
  ['a new battery is 9 V', sub("BATTERY_VOLTS.indexOf(v.V) >= 0 ? v.V : 3.0", "BATTERY_VOLTS.indexOf(v.V) >= 0 ? v.V : 9.0")],
  ['rows counted from 0', sub("', row ' + (row(n) + 1)", "', row ' + row(n)")],
  ['clean keeps the name it was given', sub("if (k >= 0 && k < NAME_MAX && !used[nameOf(p.type, k)]) { part.name = nameOf(p.type, k); used[part.name] = true; }", "if (typeof p.name === 'string') { part.name = p.name; used[part.name] = true; }")],
  ['clean keeps a name twice', sub("if (k >= 0 && k < NAME_MAX && !used[nameOf(p.type, k)])", "if (k >= 0 && k < NAME_MAX)")],
  ['clean keeps the id it was given', sub("var part = { id: 'p' + (net.parts.length + 1), type: p.type,", "var part = { id: p.id || 'p' + (net.parts.length + 1), type: p.type,")],
  ['clean lets two parts share an edge', sub("|| net.parts.length >= MAX_PARTS || occupant(net, p.a, p.b)) { dropped++; return; }", "|| net.parts.length >= MAX_PARTS) { dropped++; return; }")],
  ['clean lets a wire lie on a part', sub("|| net.wires.length >= MAX_WIRES || occupant(net, w[0], w[1])) { dropped++; return; }", "|| net.wires.length >= MAX_WIRES) { dropped++; return; }")],
  ['clean keeps a forty-first part', sub("|| net.parts.length >= MAX_PARTS || occupant(net, p.a, p.b))", "|| net.parts.length > MAX_PARTS || occupant(net, p.a, p.b))")],
  ['clean takes any truthy blown', sub("if (p.type === 'bulb' && v.blown === true) value.blown = true;", "if (p.type === 'bulb' && v.blown) value.blown = true;")],
  ['clean copies the whole value', sub("value = defaultValue(p.type, v);", "value = p.type === 'bulb' ? v : defaultValue(p.type, v);")],
  ['unpack draws what is left of a broken board', sub("return res && !res.dropped ? res.net : null;", "return res ? res.net : null;")],
  ['unpack takes a value outside the choices', sub("if (v >= BATTERY_VOLTS.length) { bad = true; break; } value.V = BATTERY_VOLTS[v];", "value.V = BATTERY_VOLTS[v];")],
  ['unpack takes a closed ammeter', sub("else if (v > 1 || (v === 1 && type !== 'switch' && type !== 'bulb')) { bad = true; break; }", "else if (v > 1) { bad = true; break; }")],
  ['pack forgets a blown bulb', sub("p.type === 'bulb' ? (p.value.blown ? 1 : 0) : 0;", "0;")],
  ['pack writes a wire from its higher end', sub("out += two(lo) + (hi - lo === 1 ? 0 : 1);", "out += two(hi) + (hi - lo === 1 ? 0 : 1);")],
  ['pack forgets the names', sub("(k >= 0 && k < 36 ? k.toString(36) : '_')", "'_'")],
  ['sameLayout does not look at the type', sub("if (x.parts[i].type !== y.parts[i].type || x.parts[i].a", "if (x.parts[i].a")]
];
for (const [name, fn] of MUTANTS) {
  let res;
  try { res = check(load(fn)); } catch (e) { res = ['threw: ' + e.message]; }
  if (res.length) console.log(`ok   mutant fails: ${name} (${res.length}: ${res[0].slice(0, 100)})`);
  else { failed++; console.log(`FAIL mutant survives: ${name}`); }
}
console.log(failed ? `cb-board: ${failed} FAILED` : `cb-board: the rules, 300 random builds, the link and ${MUTANTS.length} mutants, all as they should be`);
process.exit(failed ? 1 : 0);
