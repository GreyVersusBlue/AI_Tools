// cb-solver.test.mjs — CircuitSolver and CircuitPresets (Tools/circuit-builder/), 149 Circuit Builder
// (improvement list S07 part 1, AI-285).
//
//   node Tools/circuit-builder/test/cb-solver.test.mjs   (npm run test:circuit-builder)
//
// 1. Every number in the spec's "Done when", to 1e-3 as it says (the solver is in fact right to 1 part in 1e8).
// 2. TWO INDEPENDENT CHECKERS, neither of which shares a line with the solver's method (nodal analysis):
//    a. kirchhoff(net, sol): the laws themselves, on the answer. At every node the currents of the parts and the
//       wires sum to zero (under 1e-9 A); a wire, a closed switch and an ammeter have no voltage across them; an open
//       switch and a blown bulb carry nothing; a bulb, a resistor and a voltmeter obey V = I R; a battery holds its
//       voltage; no bulb left alight has more than 6.75 V; power is V I. An answer that passes all of these is the
//       answer: a resistive circuit has one. It is run on 400 random BOARD circuits (ladders on the 18 by 10 grid with
//       bridges, stray parts, stray wires, open switches, meters and second batteries, so shorts, opens, floating
//       pieces and circuits that are not series-parallel at all are in there) and on the series-parallel ones of (b).
//    b. reduce(tree): a series-parallel circuit worked the way a class works it, by adding resistances in series and
//       reciprocals in parallel from the leaves up, then handing the voltage and the current back down. 300 random
//       trees (bulbs, resistors, open and closed switches, ammeters, bare wires), each compared part by part.
// 3. The currents the nodal equations do not give: an ammeter's reading, two ammeters side by side, an ammeter
//    bypassed by a wire, two wire routes of different lengths.
// 4. The presets: each is a legal board (neighbouring points, inside the grid, row 0 empty) and solves to its numbers.
// 5. Mutants: the spec's three (the battery's sign reversed, gmin dropped, the voltmeter 0 ohm) and more, each of
//    which must fail.
// Pure Node, no browser, no port.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const site = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const SRC = fs.readFileSync(path.join(site, 'Tools/circuit-builder/cb-solver.js'), 'utf8');
const PRESETS_SRC = fs.readFileSync(path.join(site, 'Tools/circuit-builder/cb-presets.js'), 'utf8');

function load(mutate) {
  let src = SRC;
  if (mutate) { const o = mutate(src); if (o === src) throw new Error('mutant changed nothing'); src = o; }
  const ctx = {}; ctx.window = ctx; ctx.globalThis = ctx; vm.createContext(ctx);
  vm.runInContext(src, ctx, { timeout: 20000 });
  vm.runInContext(PRESETS_SRC, ctx, { timeout: 5000 });
  return { C: ctx.CircuitSolver, P: ctx.CircuitPresets };
}
const near = (a, b, tol) => typeof a === 'number' && Math.abs(a - b) <= tol;

/* a seeded generator, so a failure names a circuit that can be built again */
function rng(seed) {
  let s = seed >>> 0;
  return () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const pick = (r, list) => list[Math.floor(r() * list.length)];

/* ── checker (a): Kirchhoff's laws on an answer ──────────────────────────────────────────────────────────── */
function kirchhoff(net, sol) {
  const bad = [];
  const into = new Map();
  const add = (n, amps) => into.set(n, (into.get(n) || 0) + amps);
  let maxI = 1;
  const blown = new Set(sol.blown);
  for (const p of net.parts) {
    const v = sol.partV[p.id], i = sol.partI[p.id], w = sol.power[p.id];
    if (![v, i, w].every(Number.isFinite)) { bad.push(`${p.id}: not a number (${v}, ${i}, ${w})`); continue; }
    maxI = Math.max(maxI, Math.abs(i));
  }
  if (bad.length) return bad;
  for (const n of Object.keys(sol.nodeV)) if (!Number.isFinite(sol.nodeV[n])) bad.push(`node ${n}: voltage ${sol.nodeV[n]}`);
  const tolI = 1e-9 * maxI, tolV = 1e-9 * Math.max(1, maxI);
  const shorted = sol.warnings.includes('short');
  for (const p of net.parts) {
    const v = sol.partV[p.id], i = sol.partI[p.id], w = sol.power[p.id];
    if (!near(v, sol.nodeV[p.a] - sol.nodeV[p.b], tolV)) bad.push(`${p.id}: partV is not V(a) - V(b)`);
    if (!near(w, v * i, 1e-9 * Math.max(1, Math.abs(v * i)))) bad.push(`${p.id}: power ${w} is not V I = ${v * i}`);
    if (p.type === 'battery') {
      add(p.a, i); add(p.b, -i);   // it delivers i out of a
      /* a short is under 0.000001 ohm across the battery; one not shorted holds its voltage (less 1e-9 ohm times its current) */
      const isShorted = Math.abs(i) * 1e-6 > Math.abs(p.value.V);
      if (!isShorted && !near(v, p.value.V, 1e-6 * Math.max(1, Math.abs(i)))) bad.push(`${p.id}: a battery not shorted holds ${v} V, not ${p.value.V}`);
      if (isShorted !== (sol.shorted || []).includes(p.id)) bad.push(`${p.id}: ${i} A from ${p.value.V} V, and shorted says ${(sol.shorted || []).includes(p.id)}`);
      if (isShorted && !shorted) bad.push(`${p.id}: ${i} A and no short warning`);
    } else {
      add(p.a, -i); add(p.b, i);   // i goes in at a and comes out at b
      if (p.type === 'bulb') {
        if (blown.has(p.id) || (p.value && p.value.blown)) { if (i !== 0) bad.push(`${p.id}: a blown bulb carries ${i} A`); }
        else {
          if (!near(v, i * 10, tolV * 10)) bad.push(`${p.id}: bulb V ${v} is not 10 I (${i * 10})`);
          if (Math.abs(v) > 6.75 + 1e-9) bad.push(`${p.id}: ${v} V across a bulb that has not blown`);
          if (w < -1e-12) bad.push(`${p.id}: a bulb with negative power`);
        }
      } else if (p.type === 'resistor') {
        if (!near(v, i * p.value.R, tolV * p.value.R)) bad.push(`${p.id}: resistor V ${v} is not I R (${i * p.value.R})`);
      } else if (p.type === 'voltmeter') {
        if (!near(v, i * 1e7, 1e-6 * Math.max(1, Math.abs(v)))) bad.push(`${p.id}: voltmeter V ${v} is not 10 megaohm x I`);
      } else if (p.type === 'ammeter' || (p.type === 'switch' && p.value.closed)) {
        if (!near(v, 0, tolV)) bad.push(`${p.id}: ${v} V across a ${p.type}`);
      } else if (p.type === 'switch') {
        if (i !== 0) bad.push(`${p.id}: an open switch carries ${i} A`);
      } else bad.push(`${p.id}: unknown type ${p.type}`);
    }
  }
  if (sol.wireI.length !== net.wires.length) bad.push('wireI is not one per wire');
  net.wires.forEach((w, k) => {
    const i = sol.wireI[k];
    if (!Number.isFinite(i)) { bad.push(`wire ${k}: current ${i}`); return; }
    if (!near(sol.nodeV[w[0]], sol.nodeV[w[1]], tolV)) bad.push(`wire ${k}: ${sol.nodeV[w[0]]} V and ${sol.nodeV[w[1]]} V at its ends`);
    add(w[0], -i); add(w[1], i);
  });
  for (const [n, sum] of into) if (Math.abs(sum) > tolI) bad.push(`node ${n}: currents sum to ${sum} A, not 0 (limit ${tolI})`);
  return bad;
}

/* ── checker (b): a series-parallel circuit reduced by hand ──────────────────────────────────────────────── */
/* a tree: { kind: 'series' | 'parallel', kids } or a leaf { kind: 'leaf', type, R (ohms, 0 or Infinity), id } */
function randomTree(r, depth, counter) {
  if (depth <= 0 || r() < 0.3) {
    const id = 'p' + (counter.n++), t = r();
    if (t < 0.34) return { kind: 'leaf', id, type: 'bulb', R: 10 };
    if (t < 0.68) return { kind: 'leaf', id, type: 'resistor', R: pick(r, [5, 10, 20, 50, 100]) };
    if (t < 0.76) return { kind: 'leaf', id, type: 'switch', closed: true, R: 0 };
    if (t < 0.84) return { kind: 'leaf', id, type: 'switch', closed: false, R: Infinity };
    if (t < 0.94) return { kind: 'leaf', id, type: 'ammeter', R: 0 };
    return { kind: 'leaf', id, type: 'wire', R: 0 };
  }
  const kids = [], n = 2 + Math.floor(r() * 2);
  for (let i = 0; i < n; i++) kids.push(randomTree(r, depth - 1, counter));
  return { kind: r() < 0.5 ? 'series' : 'parallel', kids };
}
function resistance(t) {
  if (t.kind === 'leaf') return t.R;
  const rs = t.kids.map(resistance);
  if (t.kind === 'series') return rs.reduce((a, b) => a + b, 0);
  if (rs.some(x => x === 0)) return 0;
  const g = rs.reduce((a, x) => a + (x === Infinity ? 0 : 1 / x), 0);
  return g === 0 ? Infinity : 1 / g;
}
/* hand the current through a subtree down to its leaves: out[id] = { i, v } with v undefined where the laws do not
   fix it (two breaks in series) and i undefined where they do not (two bare routes side by side) */
function distribute(t, i, v, out) {
  if (t.kind === 'leaf') { out[t.id] = { i, v }; return; }
  if (t.kind === 'series') {
    const rs = t.kids.map(resistance), breaks = rs.filter(x => x === Infinity).length;
    t.kids.forEach((k, n) => {
      let kv;
      if (rs[n] === Infinity) kv = breaks === 1 ? v : undefined;         // the one break holds all the voltage
      else kv = i === undefined ? undefined : i * rs[n];
      distribute(k, rs[n] === Infinity ? 0 : i, kv, out);
    });
    return;
  }
  const rs = t.kids.map(resistance), bare = rs.filter(x => x === 0).length;
  t.kids.forEach((k, n) => {
    let ki;
    if (rs[n] === Infinity) ki = 0;
    else if (bare) ki = rs[n] === 0 ? (bare === 1 ? i : undefined) : 0;  // everything takes the bare route
    else ki = v === undefined ? undefined : v / rs[n];
    distribute(k, ki, bare ? 0 : v, out);
  });
}
function embed(t, a, b, net, fresh) {
  if (t.kind === 'leaf') {
    if (t.type === 'wire') net.wires.push([a, b]);
    else net.parts.push({ id: t.id, type: t.type, a, b, value: t.type === 'resistor' ? { R: t.R } : t.type === 'switch' ? { closed: t.closed } : {} });
    return;
  }
  if (t.kind === 'parallel') { t.kids.forEach(k => embed(k, a, b, net, fresh)); return; }
  let at = a;
  t.kids.forEach((k, n) => { const to = n === t.kids.length - 1 ? b : fresh.n++; embed(k, at, to, net, fresh); at = to; });
}
function leaves(t, out = []) { if (t.kind === 'leaf') out.push(t); else t.kids.forEach(k => leaves(k, out)); return out; }
/* the whole hand calculation, with the blown-bulb rule: any bulb over 6.75 V opens, then work it again */
function reduce(tree, E) {
  for (let round = 0; round < 60; round++) {
    const R = resistance(tree);
    if (R === 0) return { short: true };
    const I = R === Infinity ? 0 : E / R, out = {};
    distribute(tree, I, E, out);
    const fresh = leaves(tree).filter(l => l.type === 'bulb' && l.R === 10 && out[l.id].v !== undefined && Math.abs(out[l.id].v) > 6.75);
    if (!fresh.length) return { short: false, I, R, out };
    fresh.forEach(l => { l.R = Infinity; l.blown = true; });
  }
  throw new Error('reduce did not settle');
}

/* ── a random board circuit: a ladder on the 18 by 10 grid, with trouble ─────────────────────────────────── */
function randomBoard(r) {
  const N = (c, row) => row * 18 + c;
  const parts = [], wires = [], used = new Set();
  const key = (a, b) => Math.min(a, b) + ':' + Math.max(a, b);
  let id = 0;
  const makePart = (a, b) => {
    const t = r();
    if (t < 0.34) return { id: 'p' + id++, type: 'bulb', a, b, value: {} };
    if (t < 0.62) return { id: 'p' + id++, type: 'resistor', a, b, value: { R: pick(r, [5, 10, 20, 50, 100]) } };
    if (t < 0.74) return { id: 'p' + id++, type: 'switch', a, b, value: { closed: r() < 0.7 } };
    if (t < 0.86) return { id: 'p' + id++, type: 'ammeter', a, b, value: {} };
    if (t < 0.95) return { id: 'p' + id++, type: 'voltmeter', a, b, value: {} };
    return { id: 'p' + id++, type: 'battery', a, b, value: { V: pick(r, [1.5, 3, 4.5, 6, 9]) } };
  };
  const edge = (a, b, what) => {
    if (used.has(key(a, b))) return;
    used.add(key(a, b));
    if (what === 'wire') wires.push(r() < 0.5 ? [a, b] : [b, a]);
    else if (what === 'part') parts.push(makePart(a, b));
    else parts.push(what);
  };
  const top = 1 + Math.floor(r() * 2), bottom = 7 + Math.floor(r() * 3), left = Math.floor(r() * 2);
  const rungs = [left];
  for (let c = left + 2 + Math.floor(r() * 3); c < 18 && rungs.length < 6; c += 2 + Math.floor(r() * 3)) rungs.push(c);
  const right = rungs[rungs.length - 1];
  /* the rails: wire, with now and then a part in series */
  for (let c = left; c < right; c++) {
    edge(N(c, top), N(c + 1, top), r() < 0.12 ? 'part' : 'wire');
    edge(N(c, bottom), N(c + 1, bottom), r() < 0.05 ? 'part' : 'wire');
  }
  /* the rungs: the first holds the battery */
  rungs.forEach((c, k) => {
    const at = top + 1 + Math.floor(r() * (bottom - top - 1));
    for (let row = top; row < bottom; row++) {
      if (k === 0 && row === at - 1 + (at === top ? 1 : 0)) edge(N(c, row), N(c, row + 1), { id: 'b' + id++, type: 'battery', a: N(c, row), b: N(c, row + 1), value: { V: pick(r, [1.5, 3, 4.5, 6, 9]) } });
      else edge(N(c, row), N(c, row + 1), r() < (k === 0 ? 0.1 : 0.45) ? 'part' : 'wire');
    }
  });
  /* bridges between rungs (so it is not series-parallel), stray parts and wires anywhere (floating pieces) */
  const extras = Math.floor(r() * 6);
  for (let e = 0; e < extras; e++) {
    const c = Math.floor(r() * 17), row = Math.floor(r() * 9), across = r() < 0.5;
    const a = N(c, row), b = across ? N(c + 1, row) : N(c, row + 1);
    edge(a, b, r() < 0.5 ? 'part' : 'wire');
  }
  return { parts, wires };
}

function check({ C, P }) {
  const bad = [];
  const ok = (c, m) => { if (!c) bad.push(m); };
  const T = 1e-3;
  const bulb = (id, a, b) => ({ id, type: 'bulb', a, b, value: {} });
  const batt = (V, a = 1, b = 0) => ({ id: 'batt', type: 'battery', a, b, value: { V } });

  // constants the spec fixes
  ok(C.BULB_R === 10 && C.BULB_RATED_V === 4.5 && near(C.BULB_RATED_P, 2.025, 1e-12) && C.BULB_BLOW_V === 6.75, 'bulb: 10 ohm, rated 4.5 V, 2.025 W, blows over 6.75 V');
  ok(C.VOLTMETER_R === 1e7 && C.GMIN === 1e-9 && C.SHORT_OHM === 1e-6 && C.SHORT_A === undefined, 'voltmeter 10 megaohm, gmin 1e-9, short under 0.000001 ohm (no current rule)');
  ok(JSON.stringify(C.BATTERY_VOLTS) === '[1.5,3,4.5,6,9]' && JSON.stringify(C.RESISTOR_OHMS) === '[5,10,20,50,100]', 'battery and resistor choices');

  // 4.5 V + one bulb: I = 0.45, P = 2.025, glow 1
  let net = { parts: [batt(4.5), bulb('A', 1, 0)], wires: [] };
  let s = C.solve(net);
  ok(near(s.partI.A, 0.45, T) && near(s.power.A, 2.025, T) && near(C.glow(s.power.A), 1, T), `one bulb on 4.5 V: I 0.45, P 2.025, glow 1 (got ${s.partI.A}, ${s.power.A})`);
  ok(near(s.partI.A, 0.45, 1e-8), 'and to 1e-8: the internal resistance is not in the numbers');
  ok(near(s.partI.batt, 0.45, T) && near(s.power.batt, 2.025, T), 'the battery delivers the same current and power');
  ok(s.nodeV[0] === 0 && near(s.nodeV[1], 4.5, T), 'ground is the battery’s - terminal; + is at 4.5 V');
  ok(s.warnings.length === 0 && s.blown.length === 0, 'no warnings');

  // 3.0 V + two bulbs in series
  net = { parts: [batt(3, 2, 0), bulb('A', 2, 1), bulb('B', 1, 0)], wires: [] };
  s = C.solve(net);
  ok(near(s.partI.A, 0.15, T) && near(s.partI.B, 0.15, T) && near(s.partV.A, 1.5, T) && near(s.partV.B, 1.5, T) && near(s.power.A, 0.225, T) && near(s.power.B, 0.225, T), 'two in series on 3 V: I 0.15, 1.5 V each, 0.225 W each');
  const seriesP = s.power.A;
  ok(near(C.glow(s.power.A), 1 / 3, T), 'glow sqrt(0.225 / 2.025) = 1/3');

  // 3.0 V + two bulbs in parallel
  net = { parts: [batt(3), bulb('A', 1, 0), bulb('B', 1, 0)], wires: [] };
  s = C.solve(net);
  ok(near(s.partI.batt, 0.6, T) && near(s.partI.A, 0.3, T) && near(s.partI.B, 0.3, T) && near(s.power.A, 0.9, T) && near(s.power.B, 0.9, T), 'two in parallel on 3 V: total 0.60, 0.30 each, 0.90 W each');
  ok(near(s.power.A / seriesP, 4, T), 'a parallel bulb has 4 times the power of a series bulb');

  // the mix at 4.5 V: A in series with (B parallel C)
  net = { parts: [batt(4.5, 2, 0), bulb('A', 2, 1), bulb('B', 1, 0), bulb('C', 1, 0)], wires: [] };
  s = C.solve(net);
  let sum = C.summary(net, s);
  ok(near(sum.resistance, 15, T) && near(sum.current, 0.3, T), `mix: R total 15, I 0.30 (got ${sum.resistance}, ${sum.current})`);
  ok(near(s.partV.A, 3, T) && near(s.partV.B, 1.5, T) && near(s.partV.C, 1.5, T) && near(s.partI.B, 0.15, T) && near(s.partI.C, 0.15, T) && near(s.power.A, 0.9, T) && near(s.power.B, 0.225, T), 'mix: V_A 3.0, V_B = V_C = 1.5, I_B = I_C = 0.15, P_A 0.90, P_B 0.225');
  ok(near(sum.power, 1.35, T) && near(s.power.batt, 1.35, T), 'mix: the bulbs use what the battery delivers, 1.35 W');

  // meters: 4.5 V, 20 ohm, ammeter in series, voltmeter across
  net = { parts: [batt(4.5, 3, 0), { id: 'AM', type: 'ammeter', a: 3, b: 2, value: {} }, { id: 'R', type: 'resistor', a: 2, b: 0, value: { R: 20 } }, { id: 'VM', type: 'voltmeter', a: 2, b: 0, value: {} }], wires: [] };
  s = C.solve(net);
  ok(near(s.partI.AM, 0.225, T) && near(s.partI.AM, s.partI.batt, 1e-9), `the ammeter in series reads the circuit current, 0.225 A (got ${s.partI.AM})`);
  ok(near(s.partV.VM, 4.5, T), `the voltmeter across the 20 ohm resistor reads 4.5 V (got ${s.partV.VM})`);
  ok(near(s.partI.R, 0.225, 1e-6), 'and takes almost nothing from it');
  ok(near(C.solve({ parts: [batt(4.5, 3, 0), { id: 'AM', type: 'ammeter', a: 2, b: 3, value: {} }, { id: 'R', type: 'resistor', a: 2, b: 0, value: { R: 20 } }], wires: [] }).partI.AM, -0.225, T), 'an ammeter put in backwards reads negative');
  // a voltmeter in series with a bulb reads the battery voltage and the bulb stays dark
  net = { parts: [batt(4.5, 2, 0), { id: 'VM', type: 'voltmeter', a: 2, b: 1, value: {} }, bulb('A', 1, 0)], wires: [] };
  s = C.solve(net);
  ok(near(s.partV.VM, 4.5, T) && C.glow(s.power.A) < 1e-3 && Math.abs(s.partI.A) < 1e-6, `a voltmeter in series reads the battery voltage and the bulb is dark (V ${s.partV.VM}, I ${s.partI.A})`);
  ok(s.warnings.includes('open'), 'and that counts as an open circuit');

  // 9 V on one bulb blows it
  net = { parts: [batt(9), bulb('A', 1, 0)], wires: [] };
  s = C.solve(net);
  ok(JSON.stringify(s.blown) === '["A"]' && s.partI.A === 0 && s.power.A === 0 && s.warnings.includes('open'), '9 V on one bulb: blown, no current, open');
  s = C.solve({ parts: [batt(6), bulb('A', 1, 0)], wires: [] });
  ok(s.blown.length === 0 && near(s.partI.A, 0.6, T) && C.glow(s.power.A) === 1, '6 V on one bulb: over its rating but under 6.75 V, alight, glow capped at 1');
  // 9 V across two in parallel: both blow; 9 V across two in series: neither (4.5 V each)
  s = C.solve({ parts: [batt(9), bulb('A', 1, 0), bulb('B', 1, 0)], wires: [] });
  ok(s.blown.length === 2, '9 V across two in parallel: both blow');
  s = C.solve({ parts: [batt(9, 2, 0), bulb('A', 2, 1), bulb('B', 1, 0)], wires: [] });
  ok(s.blown.length === 0 && near(s.partV.A, 4.5, T), '9 V across two in series: 4.5 V each, neither blows');
  // a chain: 9 V on A in series with (B parallel C): A has 6 V, B and C 3 V: none blow. A parallel pair then one: 9 V on (A parallel B) in series with C: C has 6 V
  // a blow that causes another: 9 V on [A] in series with [B parallel C parallel D]: A has 6.75 V exactly at 9*30/40
  s = C.solve({ parts: [batt(9, 2, 0), bulb('A', 2, 1), bulb('B', 1, 0), bulb('C', 1, 0), bulb('D', 1, 0), bulb('E', 1, 0)], wires: [] });
  ok(JSON.stringify(s.blown) === '["A"]' && s.partI.B === 0, 'A in series with four in parallel on 9 V: A has 7.2 V and blows, and the rest go out');
  s = C.solve({ parts: [batt(9), { id: 'A', type: 'bulb', a: 1, b: 0, value: { blown: true } }, { id: 'R', type: 'resistor', a: 1, b: 0, value: { R: 100 } }], wires: [] });
  ok(JSON.stringify(s.blown) === '["A"]' && s.partI.A === 0 && near(s.partI.R, 0.09, T), 'a bulb handed in blown stays open');

  // a battery shorted by a wire: short, and no NaN
  net = { parts: [batt(4.5), bulb('A', 1, 0)], wires: [[1, 0]] };
  s = C.solve(net);
  ok(s.warnings.includes('short') && !s.warnings.includes('open'), 'a wire across the battery: short');
  ok(Object.values(s.partI).concat(Object.values(s.partV), Object.values(s.power), Object.values(s.nodeV), s.wireI).every(Number.isFinite), 'and every number is finite');
  ok(s.partI.A === 0 && near(s.wireI[0], s.partI.batt, Math.abs(s.partI.batt) * 1e-9) && s.partI.batt > 1e6 && JSON.stringify(s.shorted) === '["batt"]', 'the bulb carries nothing; the wire carries what the battery delivers');
  ok(C.summary(net, s).resistance === null, 'no equivalent resistance is given for a short');
  // a short is almost no resistance, not a large current: 9 V on three 5 ohm resistors in parallel is 5.4 A through
  // 1.67 ohm, a legal circuit; so are twenty 5 ohm resistors side by side on 9 V (36 A through 0.25 ohm)
  const many = n => Array.from({ length: n }, (_, k) => ({ id: 'R' + k, type: 'resistor', a: 1, b: 0, value: { R: 5 } }));
  s = C.solve({ parts: [batt(9), ...many(3)], wires: [] });
  ok(!s.warnings.includes('short') && s.shorted.length === 0 && near(s.partI.batt, 5.4, T) && near(C.summary({ parts: [batt(9), ...many(3)] }, s).resistance, 5 / 3, T), '5.4 A through 1.67 ohm is not a short');
  s = C.solve({ parts: [batt(9), ...many(20)], wires: [] });
  ok(!s.warnings.includes('short') && near(s.partI.batt, 36, T), '36 A through 0.25 ohm is not a short');
  // the closest a legal board of forty parts comes to the line: nineteen 9 V batteries and one of 1.5 V in series on
  // twenty resistors of 5 ohm side by side: 172.5 V over 0.25 ohm is 690 A, and the 1.5 V battery sees 0.0022 ohm
  { const parts = many(20).map(r => ({ ...r, a: 20, b: 0 }));
    for (let k = 0; k < 20; k++) parts.push({ id: 'b' + k, type: 'battery', a: k + 1, b: k, value: { V: k ? 9 : 1.5 } });
    s = C.solve({ parts, wires: [] });
    ok(!s.warnings.includes('short') && s.shorted.length === 0 && near(s.partI.b0, 690, 1e-3), `forty parts at their worst (690 A; the 1.5 V battery at 0.0022 ohm) is still not a short (${s.partI.b0})`);
    // and forty batteries in one loop of wire is one: each sees its own 1e-9 ohm
    const loop = Array.from({ length: 40 }, (_, k) => ({ id: 'b' + k, type: 'battery', a: (k + 1) % 40, b: k, value: { V: k % 2 ? 9 : 1.5 } }));
    s = C.solve({ parts: loop, wires: [] });
    ok(s.warnings.includes('short') && s.shorted.length === 40, `forty batteries in a ring: every one shorted (${s.shorted.length})`); }
  // a battery driven backwards by a larger one is not shorted, and its current is negative (it takes energy in)
  s = C.solve({ parts: [{ id: 'b1', type: 'battery', a: 1, b: 0, value: { V: 9 } }, { id: 'b2', type: 'battery', a: 1, b: 2, value: { V: 1.5 } }, { id: 'R', type: 'resistor', a: 2, b: 0, value: { R: 10 } }], wires: [] });
  ok(!s.warnings.includes('short') && near(s.partI.b1, 0.75, T) && near(s.partI.b2, -0.75, T) && near(s.power.b2, -1.125, T), `9 V against a reversed 1.5 V on 10 ohm: 0.75 A, pushed back through the small battery (${s.partI.b2})`);
  // a closed switch or an ammeter across the battery is one
  ok(C.solve({ parts: [batt(1.5), { id: 'S', type: 'switch', a: 1, b: 0, value: { closed: true } }], wires: [] }).warnings.includes('short'), 'a closed switch across a 1.5 V battery: short');
  ok(C.solve({ parts: [batt(9), { id: 'AM', type: 'ammeter', a: 1, b: 0, value: {} }, bulb('A', 1, 0)], wires: [] }).warnings.includes('short'), 'an ammeter across the battery: short');
  // two batteries: in series they add; side by side they share; opposed and unequal they short
  s = C.solve({ parts: [{ id: 'b1', type: 'battery', a: 1, b: 0, value: { V: 1.5 } }, { id: 'b2', type: 'battery', a: 2, b: 1, value: { V: 3 } }, bulb('A', 2, 0)], wires: [] });
  ok(near(s.partV.A, 4.5, T) && near(s.partI.b1, 0.45, T) && near(s.partI.b2, 0.45, T), 'two batteries in series add: 4.5 V');
  s = C.solve({ parts: [{ id: 'b1', type: 'battery', a: 1, b: 0, value: { V: 3 } }, { id: 'b2', type: 'battery', a: 1, b: 0, value: { V: 3 } }, bulb('A', 1, 0)], wires: [] });
  ok(near(s.partV.A, 3, T) && near(s.partI.b1, 0.15, T) && near(s.partI.b2, 0.15, T) && s.warnings.length === 0, 'two equal batteries side by side share the current');
  s = C.solve({ parts: [{ id: 'b1', type: 'battery', a: 1, b: 0, value: { V: 3 } }, { id: 'b2', type: 'battery', a: 1, b: 0, value: { V: 9 } }], wires: [] });
  ok(s.warnings.includes('short') && Number.isFinite(s.partI.b1) && s.shorted.length === 2, 'two unequal batteries side by side: short, no NaN');

  // an open switch: open, zero current, and all the voltage across the switch
  net = { parts: [batt(4.5, 2, 0), { id: 'S', type: 'switch', a: 2, b: 1, value: { closed: false } }, bulb('A', 1, 0)], wires: [] };
  s = C.solve(net);
  ok(s.warnings.includes('open') && s.partI.A === 0 && s.partI.S === 0 && s.partI.batt === 0 && near(s.partV.S, 4.5, T), 'an open switch: open, zero current, 4.5 V across the switch');
  net.parts[1].value.closed = true;
  s = C.solve(net);
  ok(s.warnings.length === 0 && near(s.partI.S, 0.45, T) && s.partV.S === 0, 'closed: 0.45 A through the switch, no voltage across it');
  ok(C.solve({ parts: [], wires: [] }).warnings.includes('open') && C.solve({ parts: [bulb('A', 1, 0)], wires: [] }).warnings.includes('open'), 'no battery: open');

  // a floating piece: no NaN, flagged, and the live circuit is untouched
  net = { parts: [batt(4.5), bulb('A', 1, 0), { id: 'F', type: 'resistor', a: 7, b: 8, value: { R: 20 } }, bulb('G', 8, 9)], wires: [[9, 10]] };
  s = C.solve(net);
  ok(Object.values(s.nodeV).concat(Object.values(s.partI), Object.values(s.partV)).every(Number.isFinite), 'a floating piece gives no NaN');
  ok(s.partI.F === 0 && s.partI.G === 0 && near(s.partI.A, 0.45, T), 'it carries nothing, and the circuit beside it is unchanged');
  ok(JSON.stringify(s.floating) === '["F","G"]' && s.warnings.includes('floating'), 'and it is named');
  s = C.solve({ parts: [batt(4.5), bulb('A', 1, 5)], wires: [] });
  ok(s.partI.A === 0 && s.floating.length === 0 && s.warnings.includes('open'), 'a bulb joined at one end only carries nothing (and is not floating)');

  // the currents nodal analysis does not give
  // two ammeters side by side share; an ammeter bypassed by a wire reads 0
  s = C.solve({ parts: [batt(4.5, 2, 0), { id: 'A1', type: 'ammeter', a: 2, b: 1, value: {} }, { id: 'A2', type: 'ammeter', a: 2, b: 1, value: {} }, bulb('A', 1, 0)], wires: [] });
  ok(near(s.partI.A1, 0.225, T) && near(s.partI.A2, 0.225, T), 'two ammeters side by side read half each');
  s = C.solve({ parts: [batt(4.5, 2, 0), { id: 'A1', type: 'ammeter', a: 2, b: 1, value: {} }, bulb('A', 1, 0)], wires: [[2, 1]] });
  ok(near(s.partI.A1, 0, 1e-12) && near(s.wireI[0], 0.45, T), 'an ammeter bypassed by a wire reads 0; the wire carries it all');
  // two wire routes from 3 to 2: one edge, and three edges round by 5 and 6: 3/4 and 1/4
  s = C.solve({ parts: [batt(4, 3, 0), { id: 'R', type: 'resistor', a: 2, b: 0, value: { R: 10 } }], wires: [[3, 2], [3, 5], [5, 6], [6, 2]] });
  ok(near(s.wireI[0], 0.3, 1e-9) && near(s.wireI[1], 0.1, 1e-9) && near(s.wireI[2], 0.1, 1e-9) && near(s.wireI[3], 0.1, 1e-9), `one unit of wire against three: 0.3 A and 0.1 A (got ${s.wireI})`);
  s = C.solve({ parts: [batt(4.5), bulb('A', 1, 0)], wires: [[1, 5], [5, 5]] });
  ok(s.wireI[0] === 0 && s.wireI[1] === 0, 'a dead-end wire and a wire to itself carry nothing');

  // fmt
  ok(C.fmt(0.0375, 3) === '0.038' && C.fmt(0.037499999999, 3) === '0.038' && C.fmt(0.225, 2) === '0.23' && C.fmt(1.0125, 3) === '1.013', 'fmt rounds a half up, as on paper');
  ok(C.fmt(0.44999999996, 3) === '0.450' && C.fmt(2.0249999, 3) === '2.025' && C.fmt(-1.5, 2) === '-1.50' && C.fmt(-1e-12, 2) === '0.00' && C.fmt(0.0374999, 3) === '0.037' && C.fmt(15, 1) === '15.0' && C.fmt(NaN, 2) === '—' && C.fmt(4.5, 1) === '4.5', 'fmt: nudged, signed, no minus zero, a dash for no number');
  ok(C.glow(0) === 0 && C.glow(-1) === 0 && C.glow(8) === 1 && near(C.glow(0.9), Math.sqrt(0.9 / 2.025), 1e-12), 'glow is sqrt(P / 2.025), 0 to 1');

  // ── checker (b) on 300 random series-parallel circuits, and checker (a) on the same ──
  let live = 0, shorts = 0, opens = 0, blownSeen = 0;
  for (let seed = 1; seed <= 300; seed++) {
    const r = rng(seed), counter = { n: 0 };
    const tree = { kind: 'series', kids: [randomTree(r, 3, counter), randomTree(r, 3, counter)] };
    const E = pick(r, [1.5, 3, 4.5, 6, 9]);
    const spNet = { parts: [{ id: 'batt', type: 'battery', a: 1, b: 0, value: { V: E } }], wires: [] };
    embed(tree, 1, 0, spNet, { n: 2 });
    const sol = C.solve(spNet);
    const k = kirchhoff(spNet, sol);
    if (k.length) { bad.push(`series-parallel #${seed}: Kirchhoff: ${k[0]}`); continue; }
    const want = reduce(tree, E);
    if (want.short) { shorts++; ok(sol.warnings.includes('short'), `series-parallel #${seed}: a short by hand, no short warning`); continue; }
    ok(!sol.warnings.includes('short'), `series-parallel #${seed}: a short warning with ${want.R} ohm`);
    ok(near(sol.partI.batt, want.I, 1e-8 * Math.max(1, want.I)), `series-parallel #${seed}: battery current ${sol.partI.batt}, by hand ${want.I}`);
    ok(sol.warnings.includes('open') === (want.I === 0), `series-parallel #${seed}: open warning`);
    if (want.I === 0) opens++; else live++;
    const blownByHand = leaves(tree).filter(l => l.blown).map(l => l.id).sort();
    if (blownByHand.length) blownSeen++;
    ok(JSON.stringify(sol.blown.slice().sort()) === JSON.stringify(blownByHand), `series-parallel #${seed}: blown ${sol.blown}, by hand ${blownByHand}`);
    for (const l of leaves(tree)) {
      if (l.type === 'wire') continue;
      const w = want.out[l.id];
      if (w.i !== undefined && !near(sol.partI[l.id], w.i, 1e-8 * Math.max(1, Math.abs(w.i)))) bad.push(`series-parallel #${seed}: ${l.type} ${l.id} current ${sol.partI[l.id]}, by hand ${w.i}`);
      if (w.v !== undefined && !near(sol.partV[l.id], w.v, 1e-8 * Math.max(1, Math.abs(w.v)))) bad.push(`series-parallel #${seed}: ${l.type} ${l.id} voltage ${sol.partV[l.id]}, by hand ${w.v}`);
    }
    if (bad.length > 30) return bad;
  }
  ok(live >= 120 && shorts >= 5 && opens >= 20 && blownSeen >= 5, `the series-parallel circuits cover live, shorted, open and blown (${live}, ${shorts}, ${opens}, ${blownSeen})`);

  // ── checker (a) on 400 random board circuits ──
  let liveB = 0, shortB = 0, openB = 0, floatB = 0, meters = 0;
  for (let seed = 1; seed <= 400; seed++) {
    const board = randomBoard(rng(1000 + seed));
    const sol = C.solve(board);
    const k = kirchhoff(board, sol);
    if (k.length) { bad.push(`board #${seed}: ${k[0]} (${k.length} in all)`); if (bad.length > 30) return bad; continue; }
    if (sol.warnings.includes('short')) shortB++; else if (sol.warnings.includes('open')) openB++; else liveB++;
    if (sol.warnings.includes('floating')) floatB++;
    if (board.parts.some(p => p.type === 'ammeter' && Math.abs(sol.partI[p.id]) > 1e-6)) meters++;
    ok(board.parts.length <= 40 && board.wires.length <= 120, `board #${seed}: within the board's limits`);
  }
  ok(liveB >= 100 && shortB >= 40 && openB >= 20 && floatB >= 20 && meters >= 60, `the board circuits cover live, shorted, open, floating and metered (${liveB}, ${shortB}, ${openB}, ${floatB}, ${meters})`);

  // ── the presets ──
  ok(JSON.stringify(P.ids) === '["one","series","parallel","mix","switch","short","meters"]', 'seven presets, in the spec’s order');
  const neighbours = (a, b) => { const ca = a % 18, ra = Math.floor(a / 18), cb = b % 18, rb = Math.floor(b / 18); return Math.abs(ca - cb) + Math.abs(ra - rb) === 1; };
  const solved = {};
  for (const id of P.ids) {
    const p = P.get(id);
    ok(p.parts.length <= 40 && p.wires.length <= 120, `${id}: within 40 parts and 120 wires`);
    const edges = new Set();
    for (const [a, b] of p.wires.concat(p.parts.map(x => [x.a, x.b]))) {
      ok(Number.isInteger(a) && Number.isInteger(b) && a >= 18 && b >= 18 && a < 180 && b < 180 && neighbours(a, b), `${id}: ${a}-${b} joins neighbouring points below row 0`);
      const key = Math.min(a, b) + ':' + Math.max(a, b);
      ok(!edges.has(key), `${id}: ${key} is used twice`);
      edges.add(key);
    }
    ok(p.parts.every(x => x.name && ['below', 'above', 'left', 'right'].includes(x.label)) && typeof p.say === 'string' && p.say.length > 20, `${id}: names, label sides and a sentence`);
    ok(new Set(p.parts.map(x => x.id)).size === p.parts.length, `${id}: part ids are unique`);
    const sol = solved[id] = C.solve(p);
    const k = kirchhoff(p, sol);
    ok(!k.length, `${id}: Kirchhoff: ${k[0]}`);
    p.parts[0].value.V = 99;
    ok(P.get(id).parts[0].value.V !== 99, `${id}: get() hands out a copy`);
  }
  const one = solved.one, ser = solved.series, par = solved.parallel, mix = solved.mix, sw = solved.switch, sh = solved.short, me = solved.meters;
  ok(near(one.partI.A, 0.45, 1e-8) && near(one.power.A, 2.025, 1e-8) && !one.warnings.length, 'preset One bulb: 0.45 A, 2.025 W');
  ok(near(ser.partI.A, 0.15, 1e-8) && near(ser.partV.B, 1.5, 1e-8) && near(ser.power.A, 0.225, 1e-8) && !ser.warnings.length, 'preset series: 0.15 A, 1.5 V, 0.225 W');
  ok(near(par.partI.battery, 0.6, 1e-8) && near(par.partI.A, 0.3, 1e-8) && near(par.power.B, 0.9, 1e-8) && !par.warnings.length, 'preset parallel: 0.60 A in all, 0.30 A and 0.90 W each');
  ok(near(mix.partI.A, 0.3, 1e-8) && near(mix.partV.A, 3, 1e-8) && near(mix.partI.B, 0.15, 1e-8) && near(mix.partI.C, 0.15, 1e-8) && near(mix.power.C, 0.225, 1e-8) && !mix.warnings.length, 'preset mix: A 0.30 A and 3.0 V; B and C 0.15 A and 1.5 V');
  ok(JSON.stringify(sw.warnings) === '["open"]' && sw.partI.A === 0, 'preset switch opens with the switch open: no current');
  const swc = P.get('switch'); swc.parts[1].value.closed = true;
  ok(near(C.solve(swc).partI.A, 0.45, 1e-8), 'and closed, 0.45 A');
  ok(sh.warnings.includes('short') && sh.partI.A === 0 && Object.values(sh.partI).every(Number.isFinite), 'preset short: short, the bulb dark, no NaN');
  ok(near(me.partI.AM, 0.225, 1e-6) && near(me.partV.VM, 4.5, 1e-6) && near(me.partV.R, 4.5, 1e-6) && !me.warnings.length, 'preset meters: 0.225 A and 4.5 V');
  // the current goes round the loop from + (every wire of the one-bulb loop carries 0.45 A, in the direction + to -)
  const loop = P.get('one');
  let at = loop.parts[0].a, steps = 0, seen = new Set();
  while (at !== loop.parts[0].b && steps < 200) {
    steps++;
    const k = loop.wires.findIndex((w, i) => !seen.has(i) && (w[0] === at || w[1] === at));
    if (k >= 0) { seen.add(k); const w = loop.wires[k], fwd = w[0] === at; ok(near(fwd ? one.wireI[k] : -one.wireI[k], 0.45, 1e-8), `one bulb: wire ${k} carries 0.45 A away from +`); at = fwd ? w[1] : w[0]; continue; }
    const part = loop.parts.find(x => x.id !== 'battery' && (x.a === at || x.b === at));
    if (!part) { bad.push('one bulb: the loop is broken at ' + at); break; }
    at = part.a === at ? part.b : part.a;
  }
  ok(at === loop.parts[0].b && seen.size === loop.wires.length, 'one bulb: the wires make one loop from + to -');

  // ── the I-V sweep (WS21): every plotted point against Ohm's and Kirchhoff's laws worked by hand ──
  {
    // a loop on the grid: battery (1,1)-(2,1) + on the left, the load parts in a row on row 3, wires round the loop
    const N = (c, r) => r * 18 + c;
    const loopOf = (V, loads, extra) => {
      const parts = [{ id: 'B', type: 'battery', a: N(1, 1), b: N(2, 1), value: { V } }].concat(loads);
      return { parts, wires: [[N(1, 1), N(1, 2)], [N(2, 1), N(2, 2)]].concat(extra || []) };
    };
    const SW = (net, ids, o) => C.sweep(net, ids, o);
    const close = (x, want, tol, label) => ok(near(x, want, tol), `${label}: got ${x}, by hand ${want}`);
    // (1) one 20 ohm resistor straight across the battery: I = V / 20 at all 25 steps, to 1e-9; 0 to 6 V in 0.25 V
    let net = { parts: [{ id: 'B', type: 'battery', a: 0, b: 1, value: { V: 9 } }, { id: 'R', type: 'resistor', a: 18, b: 19, value: { R: 20 } }], wires: [[0, 18], [1, 19]] };
    let sw = SW(net, ['R']);
    ok(sw.ok && sw.points.length === 25 && !sw.stopped && sw.battery === 'B', `sweep: 25 points from 0 to 6 V in 0.25 V steps (${sw.points.length})`);
    sw.points.forEach((p, k) => {
      const V = k * 0.25;
      close(p.battery, V, 0, `step ${k}: battery volts`);
      close(p.vals.R.V, V, 1e-9, `step ${k}: the volts across the 20 ohm resistor`);
      close(p.vals.R.I, V / 20, 1e-9, `step ${k}: I = V / 20`);
    });
    ok(net.parts[0].value.V === 9 && JSON.stringify(net).includes('"V":9'), 'sweep: the board’s own battery is not changed (still 9 V)');
    // (2) the reference bulb: 0.45 A at 4.5 V, by hand elsewhere
    close(C.realBulbI(4.5), 0.45, 1e-12, 'real-bulb reference at its rated 4.5 V');
    close(C.realBulbR(4.5), 10, 1e-12, 'its resistance at 4.5 V');
    close(C.realBulbR(0), 3, 1e-12, 'cold resistance 3 ohm');
    close(C.realBulbI(1.125), 1.125 / 6.5, 1e-12, 'at 1.125 V: sqrt(0.25) = 0.5, R = 10 x 0.65 = 6.5 ohm');
    close(C.realBulbI(18), 18 / 17, 1e-12, 'at 18 V: sqrt(4) = 2, R = 17 ohm');
    ok(C.realBulbI(0) === 0 && C.realBulbI(2) > 2 / 10 && C.realBulbI(6) < 6 / 10, 'it bends: above V/10 while cold (2 V), below it past the rating (6 V)');
    // (3) series 30 + 20 ohm: I = V / 50, V1 = 30 I, V2 = 20 I, and Kirchhoff on the answer
    net = loopOf(3, [{ id: 'R1', type: 'resistor', a: N(1, 3), b: N(2, 3), value: { R: 30 } }, { id: 'R2', type: 'resistor', a: N(2, 3), b: N(3, 3), value: { R: 20 } }]);
    net.wires = [[N(1, 1), N(1, 2)], [N(1, 2), N(1, 3)], [N(2, 1), N(3, 1)], [N(3, 1), N(3, 2)], [N(3, 2), N(3, 3)]];
    sw = SW(net, ['R1', 'R2']);
    sw.points.forEach((p, k) => {
      const V = k * 0.25, I = V / 50;
      close(p.vals.R1.I, I, 1e-9, `series step ${k}: R1 current V/50`); close(p.vals.R2.I, I, 1e-9, `series step ${k}: R2 current V/50`);
      close(p.vals.R1.V, 30 * I, 1e-9, `series step ${k}: R1 volts 30 I`); close(p.vals.R2.V, 20 * I, 1e-9, `series step ${k}: R2 volts 20 I`);
    });
    // (4) the data the plot draws: x is the volts across R1, so the slope is 1/20 whatever is in series with it
    let data = C.ivData(sw, 'R1', 'R2');
    close(data.slope, 1 / 30, 1e-9, 'ivData: slope of a 30 ohm resistor is 1/R = 0.0333 A per V, with 20 ohm in series');
    data.records.forEach((r, k) => {
      const I = k * 0.25 / 50;
      close(r.t, 30 * I, 1e-9, `ivData ${k}: x is the volts across R1`);
      close(r.vals.a, r.t / 30, 1e-9, `ivData ${k}: a = x / 30`);
      close(r.vals.ref, C.realBulbI(r.t), 1e-12, `ivData ${k}: the reference at the same volts`);
      const v2max = 20 * (6 / 50);
      if (r.t <= v2max + 1e-12) close(r.vals.b, r.t / 20, 1e-9, `ivData ${k}: R2 at the same volts is x / 20`);
      else ok(r.vals.b === null, `ivData ${k}: R2 never reached ${r.t} V (${r.vals.b})`);
    });
    ok(data.records[0].t === 0 && data.records[0].vals.a === 0 && data.records[0].vals.ref === 0, 'ivData: the line starts at the origin');
    // (5) parallel 20 || 5, then R0 = 10 in series with that: mixed, by hand
    net = { parts: [{ id: 'B', type: 'battery', a: N(0, 0), b: N(1, 0), value: { V: 3 } },
      { id: 'R0', type: 'resistor', a: N(0, 1), b: N(0, 2), value: { R: 10 } },
      { id: 'RA', type: 'resistor', a: N(1, 3), b: N(2, 3), value: { R: 20 } },
      { id: 'RB', type: 'resistor', a: N(1, 4), b: N(2, 4), value: { R: 5 } }],
    wires: [[N(0, 0), N(0, 1)], [N(0, 2), N(1, 2)], [N(1, 2), N(1, 3)], [N(1, 3), N(1, 4)], [N(2, 3), N(2, 4)], [N(2, 3), N(2, 2)], [N(2, 2), N(2, 1)], [N(2, 1), N(1, 1)], [N(1, 1), N(1, 0)]] };
    sw = SW(net, ['R0', 'RA', 'RB']);
    ok(sw.ok && sw.points.length === 25, 'mixed: swept');
    sw.points.forEach((p, k) => {
      const V = k * 0.25, Req = 10 + 1 / (1 / 20 + 1 / 5), I = V / Req, Vp = I * (1 / (1 / 20 + 1 / 5));
      close(p.vals.R0.I, I, 1e-9, `mixed step ${k}: V / (10 + 4)`); close(p.vals.RA.V, Vp, 1e-9, `mixed step ${k}: V across the pair`);
      close(p.vals.RA.I, Vp / 20, 1e-9, `mixed step ${k}: the 20 ohm`); close(p.vals.RB.I, Vp / 5, 1e-9, `mixed step ${k}: the 5 ohm`);
      close(p.vals.RA.I + p.vals.RB.I, p.vals.R0.I, 1e-9, `mixed step ${k}: Kirchhoff, the branches add to the whole`);
    });
    // (6) open switch: no current, all of the battery across it; closed: none across it, V / 20 through
    net = loopOf(3, [{ id: 'S', type: 'switch', a: N(1, 3), b: N(2, 3), value: { closed: false } }, { id: 'R', type: 'resistor', a: N(2, 3), b: N(3, 3), value: { R: 20 } }], []);
    net.wires = [[N(1, 1), N(1, 2)], [N(1, 2), N(1, 3)], [N(2, 1), N(3, 1)], [N(3, 1), N(3, 2)], [N(3, 2), N(3, 3)]];
    sw = SW(net, ['S', 'R']);
    sw.points.forEach((p, k) => { close(p.vals.S.I, 0, 1e-9, `open switch ${k}: no current`); close(p.vals.R.I, 0, 1e-8, `open switch ${k}: the resistor carries none`); });
    close(sw.points[24].vals.S.V, 6, 1e-6, 'an open switch has the whole 6 V across it');
    net.parts[1].value.closed = true;
    sw = SW(net, ['S', 'R']);
    sw.points.forEach((p, k) => { close(p.vals.S.V, 0, 1e-9, `closed switch ${k}: 0 V across it`); close(p.vals.S.I, k * 0.25 / 20, 1e-9, `closed switch ${k}: V / 20 through it`); });
    data = C.ivData(sw, 'S');
    ok(data.slope === null && data.records.every(r => r.t === 0 && r.vals.b === null), 'ivData: a part with no voltage across it has no slope and one x');
    // (7) very large and very small resistances, against I = V / R to a part in a million
    [1e9, 1e6, 1e-3, 0.01].forEach(R => {
      const n = { parts: [{ id: 'B', type: 'battery', a: 0, b: 1, value: { V: 3 } }, { id: 'R', type: 'resistor', a: 18, b: 19, value: { R } }], wires: [[0, 18], [1, 19]] };
      const s = SW(n, ['R']);
      s.points.forEach((p, k) => close(p.vals.R.I, k * 0.25 / R, Math.max(1e-12, 1e-6 * k * 0.25 / R), `R = ${R}: step ${k}`));
    });
    // (8) an ohmic bulb, and the sweep stopping where it blows: 6.75 V is the last safe step, 7 V is not
    const bulbNet = { parts: [{ id: 'B', type: 'battery', a: 0, b: 1, value: { V: 3 } }, { id: 'L', type: 'bulb', a: 18, b: 19, value: {} }], wires: [[0, 18], [1, 19]] };
    sw = SW(bulbNet, ['L']);
    ok(!sw.stopped && sw.points.length === 25, 'a bulb to 6 V: nothing blows, 25 points');
    sw.points.forEach((p, k) => close(p.vals.L.I, k * 0.25 / 10, 1e-9, `the board’s bulb is 10 ohm: step ${k}`));
    sw = SW(bulbNet, ['L'], { to: 9 });
    ok(sw.stopped && sw.stopped.volts === 7 && JSON.stringify(sw.stopped.blown) === '["L"]' && sw.points.length === 28 && sw.points[27].battery === 6.75, `the sweep stops before the bulb blows: last point ${sw.points[sw.points.length - 1].battery} V, stopped at ${sw.stopped && sw.stopped.volts} V`);
    // a bulb that is already blown is not a new blow: its flat line is drawn
    bulbNet.parts[1].value.blown = true;
    sw = SW(bulbNet, ['L'], { to: 9 });
    ok(!sw.stopped && sw.points.length === 37 && sw.points.every(p => p.vals.L.I === 0), 'an already blown bulb carries nothing and does not end the sweep');
    // (9) no battery; a missing id; the first battery only
    eq0(SW({ parts: [{ id: 'R', type: 'resistor', a: 0, b: 1, value: { R: 10 } }], wires: [] }, ['R']), { ok: false, reason: 'no-battery', points: [], stopped: null }, 'no battery: said so');
    sw = SW(net, ['nobody', 'R']);
    ok(sw.points.every(p => !p.vals.nobody && p.vals.R), 'an id that is not on the board is left out');
    // two batteries in series with a 30 ohm resistor: only the first is swept, the second stays 4.5 V, so I = (V + 4.5) / 30
    net = { parts: [{ id: 'B', type: 'battery', a: 0, b: 1, value: { V: 3 } }, { id: 'B2', type: 'battery', a: 1, b: 2, value: { V: 4.5 } }, { id: 'R', type: 'resistor', a: 100, b: 101, value: { R: 30 } }],
      wires: [[0, 100], [2, 101]] };
    sw = SW(net, ['R']);
    ok(sw.ok && sw.battery === 'B', 'the first battery is the one swept');
    sw.points.forEach((p, k) => close(p.vals.R.I, (k * 0.25 + 4.5) / 30, 1e-9, `second battery fixed at 4.5 V: step ${k}`));
    ok(net.parts[1].value.V === 4.5 && net.parts[0].value.V === 3, 'and neither battery on the board was changed');
    function eq0(a, b, m) { ok(JSON.stringify(a) === JSON.stringify(b), `${m} (got ${JSON.stringify(a)})`); }
  }
  return bad;
}

const base = check(load());
let failed = 0;
if (base.length) { failed++; console.log('FAIL the solver:'); base.slice(0, 25).forEach(b => console.log('     ' + b)); }
else console.log('ok   the solver, the two checkers and the presets');

// mutants: each must fail
const sub = (a, b) => src => src.replace(a, b);
const MUTANTS = [
  ['the battery’s sign reversed', sub('rhs[c] = E;', 'rhs[c] = -E;')],
  ['gmin dropped', sub('A[col[s]][col[s]] += GMIN;', 'A[col[s]][col[s]] += 0;')],
  ['the voltmeter 0 ohm', sub("if (part.type === 'voltmeter') return VOLTMETER_R;", "if (part.type === 'voltmeter') return 0;")],
  ['the voltmeter 1 kilohm', sub('VOLTMETER_R = 1e7', 'VOLTMETER_R = 1e3')],
  ['internal resistance 0.5 ohm', sub('R_INTERNAL = 1e-9', 'R_INTERNAL = 0.5')],
  ['a bulb of 20 ohm', sub('BULB_R = 10', 'BULB_R = 20')],
  ['bulbs never blow', sub('var BULB_BLOW_V = 1.5 * BULB_RATED_V;', 'var BULB_BLOW_V = 15 * BULB_RATED_V;')],
  ['bulbs blow at their rating', sub('var BULB_BLOW_V = 1.5 * BULB_RATED_V;', 'var BULB_BLOW_V = BULB_RATED_V - 0.01;')],
  ['a blown bulb still conducts', sub('return blown[part.id] ? Infinity : BULB_R;', 'return BULB_R;')],
  ['an ammeter is a break', sub("if (part.type === 'ammeter') return 0;", "if (part.type === 'ammeter') return Infinity;")],
  ['a switch is always closed', sub("return part.value && part.value.closed ? 0 : Infinity;", 'return 0;')],
  ['a switch is always open', sub("return part.value && part.value.closed ? 0 : Infinity;", 'return Infinity;')],
  ['wires join nothing', sub('wires.forEach(function (w) { note(w[0]); note(w[1]); sup.union(w[0], w[1]); });', 'wires.forEach(function (w) { note(w[0]); note(w[1]); });')],
  ['glow in proportion to power, not its root', sub('Math.min(1, Math.sqrt(watts / BULB_RATED_P))', 'Math.min(1, watts / BULB_RATED_P)')],
  ['short under 2 ohm (the old 5 A rule’s mistake)', sub('SHORT_OHM = 1e-6,', 'SHORT_OHM = 2,')],
  ['short under 0.01 ohm', sub('SHORT_OHM = 1e-6,', 'SHORT_OHM = 0.01,')],
  ['short under 1e-10 ohm', sub('SHORT_OHM = 1e-6,', 'SHORT_OHM = 1e-10,')],
  ['short never warned', sub("if (shorted.length) warnings.push('short');", '')],
  ['short by current alone', sub('if (c * SHORT_OHM > E && c > OPEN_A) shorted.push(p.id);', 'if (c > 5) shorted.push(p.id);')],
  ['open never warned', sub("if (!anyCurrent) warnings.push('open');", '')],
  ['a wire’s current reversed', sub('out[k] = (u >= 0 ? phi[u] : 0) - (v >= 0 ? phi[v] : 0);', 'out[k] = (v >= 0 ? phi[v] : 0) - (u >= 0 ? phi[u] : 0);')],
  ['the battery’s current left out of the wires', sub('add(p.a, cur); add(p.b, -cur);', '')],
  ['a load’s current fed in backwards', sub('add(p.a, -cur); add(p.b, cur);', 'add(p.a, cur); add(p.b, -cur);')],
  ['the meters’ currents left out of the wires', sub('add(p.a, -zf[k]); add(p.b, zf[k]);', '')],
  ['ammeters not counted before the wires', sub('if (zero.length) {', 'if (false) {')],
  ['Ohm’s law upside down', sub('cur = r === Infinity ? 0 : v / r;', 'cur = r === Infinity ? 0 : v * r;')],
  ['power V squared', sub('partI[p.id] = cur; power[p.id] = v * cur;\n        add(p.a, -cur)', 'partI[p.id] = cur; power[p.id] = v * v;\n        add(p.a, -cur)')],
  ['ground at the battery’s +', sub('groundOf[c] = sup.find(p.b); isGround[sup.find(p.b)] = true;', 'groundOf[c] = sup.find(p.a); isGround[sup.find(p.a)] = true;')],
  ['no pivoting', sub('if (Math.abs(A[i][k]) > big) { big = Math.abs(A[i][k]); p = i; }', '')],
  ['fmt without the nudge', sub('Math.round(Math.abs(x) * k * (1 + 4e-9) + 1e-9) / k', 'Math.round(Math.abs(x) * k) / k')],
  ['fmt rounding a half down', sub('Math.round(Math.abs(x) * k * (1 + 4e-9) + 1e-9) / k', 'Math.floor(Math.abs(x) * k + 0.4999) / k')],
  ['equivalent resistance from the load power', sub('out.voltage / out.current : null', 'out.power / out.current : null')],
  ['sweep: the reference bulb is 4 ohm cold', sub('BULB_R * (0.3 + 0.7 *', 'BULB_R * (0.4 + 0.7 *')],
  ['sweep: the reference bulb is ohmic', sub('Math.sqrt(Math.abs(v) / BULB_RATED_V)', '(Math.abs(v) / BULB_RATED_V)')],
  ['sweep: steps of 0.5 V', sub('SWEEP_STEP = 0.25;', 'SWEEP_STEP = 0.5;')],
  ['sweep: it changes the board’s own battery', sub('var copy = JSON.parse(JSON.stringify({ parts: (net && net.parts) || [], wires: (net && net.wires) || [] }));', 'var copy = net;')],
  ['sweep: it never stops at a blown bulb', sub('if (fresh.length) { stopped', 'if (false) { stopped')],
  ['sweep: it keeps the step where the bulb blew', sub('stopped = { volts: v, blown: fresh }; break; }', 'stopped = { volts: v, blown: fresh }; }')],
  ['sweep: an already blown bulb ends it', sub('if (p.type === \'bulb\' && p.value && p.value.blown) before[p.id] = true;', '')],
  ['sweep: the x axis is the battery', sub('return { t: a.V, vals', 'return { t: p.battery, vals')],
  ['sweep: the slope upside down', sub('slope = a.I / a.V;', 'slope = a.V / a.I;')],
  ['sweep: the second part’s line not interpolated', sub('return r.I + (q.I - r.I) * (x - r.V) / (q.V - r.V);', 'return q.I;')],
  ['sweep: the second part drawn past its voltages', sub('        if (Math.abs(q.V - x) < 1e-12) return q.I;', '        if (Math.abs(q.V - x) < 1e-12) return q.I;\n        if (i === second.length - 1) return q.I;')],
  ['floating never named', sub('floating.push(p.id);', 'void 0;')]
];
for (const [name, fn] of MUTANTS) {
  let res;
  try { res = check(load(fn)); } catch (e) { res = ['threw: ' + e.message]; }
  if (res.length) console.log(`ok   mutant fails: ${name} (${res.length}: ${res[0].slice(0, 100)})`);
  else { failed++; console.log(`FAIL mutant survives: ${name}`); }
}
console.log(failed ? `cb-solver: ${failed} FAILED` : `cb-solver: the solver, 700 random circuits and ${MUTANTS.length} mutants, all as they should be`);
process.exit(failed ? 1 : 0);
