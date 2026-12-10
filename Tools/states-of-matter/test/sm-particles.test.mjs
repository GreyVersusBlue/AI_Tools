// sm-particles.test.mjs — StatesParticles (Tools/states-of-matter/sm-particles.js), the particle picture of 139 States
// of Matter (S04 part 2, AI-261).
//
// THE PICTURE MUST AGREE WITH THE ENERGY MODEL AT EVERY VALUE. For every Q from 0 to the end of the run in steps of 1 J
// (water, and two mystery substances), on several seeds, it checks, against StatesModel.stateAt(Q) and an independent
// count over the ranks: how many particles are solid, liquid and gas; that a heating sweep only ever releases particles
// (none goes back to its site while heating) and a cooling sweep only ever returns them; and that the picture's mean
// speed after a step is exactly S0 x StatesModel.speedRatio(T), the number the page's "Average particle speed" readout
// shows, and so is each state's own average (solid, liquid and gas move at the same average speed at one temperature).
// Cooling with the particles moving, and a jump from gas straight to ice: a particle that freezes away from its site goes
// back at exactly its own target speed, nothing leaves the box, nothing is NaN. Then the spec's motion rules: every particle stays inside the sealed box after 600 steps in each state; the
// solid stays on its sites with a swing that grows as the square root of the kelvin temperature; the liquid lies in the
// bottom of the box; the gas spreads through it; the same seed gives the same picture. Then each rule is run against a
// deliberately broken copy of the file, which must fail it.
//   node Tools/states-of-matter/test/sm-particles.test.mjs   (npm run test:states-of-matter-particles)
// Pure Node, no browser, no port. Exits 1 on any failure.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const site = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const MODEL = fs.readFileSync(path.join(site, 'Tools/states-of-matter/sm-model.js'), 'utf8');
const SRC = fs.readFileSync(path.join(site, 'Tools/states-of-matter/sm-particles.js'), 'utf8');

function load(mutate) {
  let src = SRC;
  if (mutate) { const o = mutate(src); if (o === src) throw new Error('mutant changed nothing'); src = o; }
  const ctx = {}; ctx.window = ctx; vm.createContext(ctx);
  vm.runInContext(MODEL, ctx);
  vm.runInContext(src, ctx);
  return { M: ctx.StatesModel, P: ctx.StatesParticles };
}

const SEEDS = [139, 1, 2, 77, 4242];

function check({ M, P }, quick) {
  const bad = [];
  const ok = (c, m) => { if (!c) bad.push(m); return c; };
  const N = 96;
  ok(P.N === N && P.COLS === 12 && P.ROWS === 8, 'the picture is 96 particles, a 12 x 8 lattice at the start');
  ok(Math.abs(P.DT - 1 / 120) < 1e-12, 'the fixed step is 1/120 s');

  /* the ranks are the 96 values (k + 0.5) / 96, each once */
  for (const seed of SEEDS) {
    const p = P.create({ seed });
    const r = P.rankOf(p).slice().sort((a, b) => a - b);
    ok(r.every((v, k) => Math.abs(v - (k + 0.5) / N) < 1e-12), `seed ${seed}: the ranks are (k + 0.5) / 96, each once`);
    ok(p.mode.every(m => m === 'solid') && P.inBounds(p), `seed ${seed}: it starts all solid, on its sites, inside the box`);
    /* the crystal melts from the outside in: the first quarter to go is all on the top two rows or the two side columns */
    const first = P.rankOf(p).map((v, i) => [v, i]).sort((a, b) => a[0] - b[0]).slice(0, 24).map(e => e[1]);
    ok(first.every(i => { const c = i % 12, row = Math.floor(i / 12); return row <= 1 || c <= 1 || c >= 10; }), `seed ${seed}: the first quarter to melt is on the crystal's outside`);
    /* and the last quarter is inside: never the top row or an end column */
    const last = P.rankOf(p).map((v, i) => [v, i]).sort((a, b) => a[0] - b[0]).slice(72).map(e => e[1]);
    ok(last.every(i => { const c = i % 12, row = Math.floor(i / 12); return row >= 1 && c >= 1 && c <= 10; }), `seed ${seed}: the last quarter to melt is inside the crystal`);
  }

  /* every Q, 1 J apart: the states the picture shows are the model's */
  const subs = [['water', M.water()], ['mystery 60/140', M.mystery(60, 140)], ['mystery 150/300', M.mystery(150, 300)]];
  for (const [name, sub] of subs) {
    const QMAX = M.breakpoints(sub).QMAX;
    for (const seed of (quick ? SEEDS.slice(0, 2) : SEEDS)) {
      const p = P.create({ seed });
      const ranks = P.rankOf(p);
      let prev = p.mode.slice(), mism = 0, back = 0, speed = 0, first = '';
      const sweep = [];
      for (let q = 0; q <= QMAX + 1e-9; q += 1) sweep.push(q);
      sweep.push(QMAX);
      for (const q of sweep) {
        const st = M.stateAt(q, sub);
        P.setState(p, st);
        /* an independent count: the ranks below each fraction */
        const rel = ranks.filter(r => r < st.fMelt).length, gas = ranks.filter(r => r < st.fBoil).length;
        const want = { solid: N - rel, liquid: rel - gas, gas };
        const have = { solid: 0, liquid: 0, gas: 0 };
        p.mode.forEach(m => { have[m]++; });
        const c = P.counts(st.fMelt, st.fBoil);
        if (have.solid !== want.solid || have.liquid !== want.liquid || have.gas !== want.gas || c.solid !== want.solid || c.liquid !== want.liquid || c.gas !== want.gas) {
          mism++; if (!first) first = `Q ${q}: have ${JSON.stringify(have)}, counts ${JSON.stringify(c)}, want ${JSON.stringify(want)}`;
        }
        /* the phase's own rule: all solid below the melting plateau, all liquid between the plateaus, all gas after */
        if ((st.phase === 'solid' && have.solid !== N) || (st.phase === 'liquid' && have.liquid !== N) || (st.phase === 'gas' && have.gas !== N)) {
          mism++; if (!first) first = `Q ${q}: ${st.phase} but ${JSON.stringify(have)}`;
        }
        /* and which ones: particle i is gas when r_i < fBoil, else liquid when r_i < fMelt, else solid */
        p.mode.forEach((m, i) => {
          const w = ranks[i] < st.fBoil ? 'gas' : ranks[i] < st.fMelt ? 'liquid' : 'solid';
          if (m !== w) { mism++; if (!first) first = `Q ${q}: particle ${i} (rank ${ranks[i]}) is ${m}, want ${w}`; }
        });
        const order = { solid: 0, liquid: 1, gas: 2 };
        p.mode.forEach((m, i) => { if (order[m] < order[prev[i]]) back++; });
        prev = p.mode.slice();
        if ((!quick && (seed === SEEDS[0] || q % 10 === 0)) || q % 25 === 0) {
          P.step(p, P.DT);
          const want = P.S0 * M.speedRatio(st.T);
          if (Math.abs(P.meanSpeed(p) - want) > 1e-6 * want) { speed++; if (!first) first = `Q ${q}: mean speed ${P.meanSpeed(p)}, want ${want}`; }
          /* and each state on its own: solid, liquid and gas at the same temperature move at the same average speed */
          const gs = P.groupSpeeds(p);
          for (const m of Object.keys(gs)) if (Math.abs(gs[m] - want) > 1e-6 * want) { speed++; if (!first) first = `Q ${q}: the ${m} particles average ${gs[m]}, want ${want}`; }
        }
      }
      ok(mism === 0, `${name}, seed ${seed}: the picture's solid, liquid and gas counts are the model's at every Q (${mism} wrong; ${first})`);
      ok(back === 0, `${name}, seed ${seed}: heating never sends a particle back toward the solid (${back})`);
      ok(speed === 0, `${name}, seed ${seed}: the mean speed after every step is S0 x speedRatio(T) (${speed} wrong; ${first})`);
      /* and back down: cooling only ever returns particles */
      let up = 0;
      prev = p.mode.slice();
      for (let q = QMAX; q >= -1e-9; q -= quick ? 7 : 1) {
        P.setState(p, M.stateAt(q, sub));
        const order = { solid: 0, liquid: 1, gas: 2 };
        p.mode.forEach((m, i) => { if (order[m] > order[prev[i]]) up++; });
        prev = p.mode.slice();
      }
      ok(up === 0 && p.mode.every(m => m === 'solid'), `${name}, seed ${seed}: cooling only returns particles, and the start is all solid again (${up})`);
    }
  }

  /* the motion rules, in each state */
  const W = M.water();
  const STATES = [['solid at -20 C', 0], ['solid at 0 C', 41.8], ['melting', 208.8], ['liquid at 50 C', 584.8], ['boiling', 1923.8], ['gas at 120 C', 3094]];
  for (const seed of (quick ? SEEDS.slice(0, 1) : SEEDS)) {
    const p = P.create({ seed });
    for (const [name, q] of STATES) {
      const st = M.stateAt(q, W);
      P.setState(p, st);
      let out = 0;
      for (let k = 0; k < 600; k++) { P.step(p, P.DT); if (!P.inBounds(p)) out++; }
      ok(out === 0, `seed ${seed}, ${name}: every particle inside the box after each of 600 steps (${out} steps with one out)`);
      const xs = [], ys = [];
      p.mode.forEach((m, i) => { xs.push([m, p.x[i], p.y[i], Math.hypot(p.x[i] - p.hx[i], p.y[i] - p.hy[i])]); ys.push(p.y[i]); });
      if (st.phase === 'solid') ok(xs.every(e => e[3] < 14), `seed ${seed}, ${name}: every solid particle within 14 px of its site (most ${Math.max(...xs.map(e => e[3])).toFixed(1)})`);
      if (st.phase === 'liquid') {
        const top = Math.min(...ys);
        ok(top > p.h * 0.5, `seed ${seed}, ${name}: the liquid lies in the bottom half of the box (its top at ${top.toFixed(0)} of ${p.h})`);
      }
      if (st.phase === 'gas') {
        const upper = ys.filter(y => y < p.h / 2).length;
        ok(upper >= 30, `seed ${seed}, ${name}: the gas spreads through the box (${upper} of 96 in the top half)`);
      }
    }
  }

  /* cooling while the particles move: water at 50 J above the melting plateau's end, the heater at -100 J/s in real
     time (one 1/120 s step per frame), down to ice at -20 C. A particle that freezes away from its site goes back at
     its own target speed; every state's average stays the target; nothing leaves the box; nothing is NaN */
  for (const seed of (quick ? SEEDS.slice(0, 1) : SEEDS.slice(0, 3))) {
    const p = P.create({ seed });
    const q2 = M.breakpoints(W).Q2;
    let q = q2 + 50, worst = 0, groupBad = 0, out = 0, nan = 0, returned = 0, steps = 0;
    P.setState(p, M.stateAt(q, W)); P.settle(p, 600);
    while (q > 0 || p.ret.some(Boolean)) {
      q = Math.max(0, q - 100 / 120);
      const st = M.stateAt(q, W);
      P.setState(p, st); P.step(p, P.DT); steps++;
      const want = P.S0 * M.speedRatio(st.T);
      for (let i = 0; i < P.N; i++) {
        const v = Math.hypot(p.vx[i], p.vy[i]);
        if (!Number.isFinite(v) || !Number.isFinite(p.x[i]) || !Number.isFinite(p.y[i])) nan++;
        if (p.ret[i]) { returned++; worst = Math.max(worst, Math.abs(v - want * p.k[i]) / want); }
      }
      const gs = P.groupSpeeds(p);
      for (const m of Object.keys(gs)) if (Math.abs(gs[m] - want) > 1e-6 * want) groupBad++;
      if (!P.inBounds(p)) out++;
      if (steps > 20000) break;
    }
    ok(returned > 0 && worst < 1e-9, `seed ${seed}, cooling: every particle going back to its site moves at exactly its own target speed (worst off by ${worst.toExponential(2)} of the target over ${returned} particle-steps)`);
    ok(groupBad === 0 && out === 0 && nan === 0, `seed ${seed}, cooling: each state averages the target speed, nothing leaves the box, nothing is NaN (${groupBad}, ${out}, ${nan})`);
    ok(p.mode.every(m => m === 'solid') && !p.ret.some(Boolean) && P.rmsFromHome(p) < 8, `seed ${seed}, cooling: back to ice, every particle on its site (rms ${P.rmsFromHome(p).toFixed(2)} px)`);
    /* and a jump, as Skip or a drag makes: gas straight to ice */
    P.setState(p, M.stateAt(3094, W)); P.settle(p, 300);
    P.setState(p, M.stateAt(0, W));
    let jumpOut = 0;
    for (let k = 0; k < 600; k++) { P.step(p, P.DT); if (!P.inBounds(p)) jumpOut++; }
    ok(jumpOut === 0 && !p.ret.some(Boolean) && P.rmsFromHome(p) < 8, `seed ${seed}: gas to ice in one jump, then 600 steps: inside the box throughout, all back on their sites (${jumpOut}, rms ${P.rmsFromHome(p).toFixed(2)})`);
  }

  /* the solid's swing goes as sqrt(T in kelvin): -20 C against 0 C, averaged over seeds and 2000 steps */
  if (!quick) {
    const swing = q => {
      let s = 0, n = 0;
      for (const seed of SEEDS) {
        const p = P.create({ seed }); P.setState(p, M.stateAt(q, W)); P.settle(p, 300);
        for (let k = 0; k < 2000; k++) { P.step(p, P.DT); s += P.rmsFromHome(p); n++; }
      }
      return s / n;
    };
    const cold = swing(0), warm = swing(41.8), want = Math.sqrt(273.15 / 253.15);
    ok(Math.abs(warm / cold - want) < 0.03, `the solid swings sqrt(273.15 / 253.15) = ${want.toFixed(4)} times as far at 0 C as at -20 C (got ${(warm / cold).toFixed(4)}; ${cold.toFixed(2)} and ${warm.toFixed(2)} px)`);
    ok(cold > 1.5 && warm < 6, `the swing is a few px, well inside the lattice's 8 px gap (${cold.toFixed(2)}, ${warm.toFixed(2)})`);
  }

  /* the same seed gives the same picture; another seed another */
  const run = seed => { const p = P.create({ seed }); P.setState(p, M.stateAt(1923.8, W)); P.settle(p, 200); return Array.from(p.x).concat(Array.from(p.y)); };
  ok(JSON.stringify(run(5)) === JSON.stringify(run(5)), 'the same seed gives the same picture');
  ok(JSON.stringify(run(5)) !== JSON.stringify(run(6)), 'another seed gives another');

  /* the counts at the spec's points */
  const at = q => { const s = M.stateAt(q, W); return P.counts(s.fMelt, s.fBoil); };
  ok(JSON.stringify(at(208.8)) === JSON.stringify({ solid: 48, liquid: 48, gas: 0 }), 'half melted: 48 solid, 48 liquid ' + JSON.stringify(at(208.8)));
  ok(JSON.stringify(at(1923.8)) === JSON.stringify({ solid: 0, liquid: 48, gas: 48 }), 'half boiled: 48 liquid, 48 gas ' + JSON.stringify(at(1923.8)));
  ok(JSON.stringify(at(41.8)) === JSON.stringify({ solid: 96, liquid: 0, gas: 0 }) && JSON.stringify(at(3053.8)) === JSON.stringify({ solid: 0, liquid: 0, gas: 96 }), 'at the plateaus\' ends: all solid at 41.8, all gas at 3053.8');
  return bad;
}

let passed = 0, failed = 0;
const real = check(load(), false);
if (real.length) { failed += real.length; real.forEach(m => console.log('  FAIL ' + m)); } else passed++;

const MUTANTS = {
  'gas and liquid swapped in modeFor': s => s.replace("return r < fBoil ? 'gas' : r < fMelt ? 'liquid' : 'solid';", "return r < fBoil ? 'liquid' : r < fMelt ? 'gas' : 'solid';"),
  'released when r_i > fMelt': s => s.replace("r < fMelt ? 'liquid'", "1 - r < fMelt ? 'liquid'"),
  'speed linear in kelvin': s => s.replace('return Math.sqrt(Math.max(0, T + 273.15) / 273.15);', 'return Math.max(0, T + 273.15) / 273.15;'),
  'no speed law each step': s => s.replace('    holdSpeeds(p);\n', '\n'),
  'walls dropped': s => s.replace('if (x[i] < R) { x[i] = R;', 'if (false) { x[i] = R;'),
  'no spring on the solid': s => s.replace('-OMEGA * OMEGA * (x[i] - p.hx[i]) - DAMP * vx[i]', '- DAMP * vx[i]'),
  'no gravity on the liquid': s => s.replace('vy[i] += GRAVITY * h;', ''),
  'ranks inside first': s => s.replace('depth.push({ i: i, d: Math.min(row, c, COLS - 1 - c) + rand() * 1.5 });', 'depth.push({ i: i, d: -Math.min(row, c, COLS - 1 - c) + rand() * 1.5 });'),
  'ranks in plain order': s => s.replace('depth.push({ i: i, d: Math.min(row, c, COLS - 1 - c) + rand() * 1.5 });', 'depth.push({ i: i, d: i + 0 * rand() });'),
  'one speed factor for all 96': s => s.replaceAll('g = p.ret[i] ? null : groups[p.mode[i]];', 'g = p.ret[i] ? null : groups.solid;'),
  'a frozen particle goes back on the spring': s => s.replace("if (m === 'solid' && p.ret[i]) {", "if (false && p.ret[i]) {"),
  'counts off by one': s => s.replace('var n = Math.ceil(f * N - 0.5 - 1e-9);', 'var n = Math.ceil(f * N - 1e-9);')
};
for (const [name, mut] of Object.entries(MUTANTS)) {
  const res = check(load(mut), true);
  if (res.length === 0) { failed++; console.log('  FAIL mutant survived: ' + name); }
  else { passed++; console.log('  mutant killed: ' + name + ' (' + res.length + ')'); }
}

console.log(failed ? `sm-particles: ${passed} passed, ${failed} FAILED` : `sm-particles: ${passed} passed (the real file and ${Object.keys(MUTANTS).length} mutants)`);
process.exit(failed ? 1 : 0);
