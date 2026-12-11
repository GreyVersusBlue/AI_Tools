// fm-graphs.test.mjs — ForcesGraphs (Tools/forces-and-motion/fm-graphs.js), 140 Forces & Motion's live graphs (S06
// part 2, AI-262).
//
// The page's graphs must match the part 1 model exactly at every point. So this runs the page's own recording rule
// (ForcesGraphs.keep and .sample, pushed into the real SimKit.recorder, as the page's loop does) over 4,000 seeded
// runs of every mass, push, friction coefficient, push-on and push-off, start place and start speed, with the push
// released or reversed part way in some of them, and replays the model from the start for every point kept: x and
// v must be what ForcesModel.step gave after that many steps, to the last bit, and a must be ForcesModel.forces'
// acceleration in that state. Named cases besides: a cart stuck by friction (the corner of its velocity graph is
// the model's own step), a cart stopped dead at 12 m and at 0 m, a push under the static limit (a flat line at 0),
// and no friction (a straight line). Then what a graph is given (view): the last 10 s, in time order, the present
// state last, the time axis in whole seconds (SimKit.plotRange on what view gives), the stop points kept when it is
// thinned, the whole run under reduced motion. Then the labels. Then each rule against a deliberately broken copy.
//   node Tools/forces-and-motion/test/fm-graphs.test.mjs   (npm run test:fm-graphs)
// Pure Node, no browser, no port. Exits 1 on any failure.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const site = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const read = f => fs.readFileSync(path.join(site, f), 'utf8');
const CHART = read('_shared/chart-svg.js');
const KIT = read('_shared/sim-kit.js');
const MODEL = read('Tools/forces-and-motion/fm-model.js');
const SRC = read('Tools/forces-and-motion/fm-graphs.js');

function load(mutate) {
  let src = SRC;
  if (mutate) { const o = mutate(src); if (o === src) throw new Error('mutant changed nothing'); src = o; }
  const ctx = {}; ctx.window = ctx; vm.createContext(ctx);
  vm.runInContext(CHART, ctx);
  vm.runInContext(KIT, ctx);
  vm.runInContext(MODEL, ctx);
  vm.runInContext(src, ctx);
  return { G: ctx.ForcesGraphs, M: ctx.ForcesModel, K: ctx.SimKit };
}

function rng(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const pick = (r, list) => list[Math.floor(r() * list.length)];
const steps = (L) => { const out = []; for (let v = L.min; v <= L.max + 1e-9; v += L.step) out.push(Math.round(v * 1e6) / 1e6); return out; };

/* The page's run, step for step: the loop's step callback (fm page) with a timeline of settings changes. Returns
   the recorder and the true states after every step, for the replay. */
function pageRun(lib, start, plan, total) {
  const { G, M, K } = lib;
  const rec = K.recorder({ max: G.RECORD_MAX });
  let S = { x: start.x, v: start.v };
  let P = M.clampParams(plan[0].p);
  rec.push(0, G.sample(S, P, 0));
  let next = 1;
  for (let k = 1; k <= total; k++) {
    /* a settings change at step k-1 (while paused, as the page does it): a second sample at the same time */
    if (next < plan.length && plan[next].at === k - 1) {
      P = M.clampParams(Object.assign({}, P, plan[next].p));
      if (k - 1 === 0) rec.clear();   /* the page's recordNow(): at the start a change replaces the first point */
      rec.push((k - 1) * M.DT, G.sample(S, P, k - 1));
      next++;
    }
    const prev = { x: S.x, v: S.v };
    const n = M.step({ x: S.x, v: S.v, t: (k - 1) * M.DT }, P, M.DT);
    S = { x: n.x, v: n.v };
    if (G.keep(prev, n, k)) rec.push(k * M.DT, G.sample(S, P, k));
  }
  return { rec, S, P };
}

/* replay the model from the start, independently of the page's rule, and hold every kept point to it */
function replayCheck(lib, start, plan, total, run, bad, tag) {
  const { M } = lib;
  let S = { x: start.x, v: start.v }, P = M.clampParams(plan[0].p), next = 1;
  const at = [{ x: S.x, v: S.v, a: M.forces(S, P).a, P }];
  const extra = {};
  for (let k = 1; k <= total; k++) {
    if (next < plan.length && plan[next].at === k - 1) {
      P = M.clampParams(Object.assign({}, P, plan[next].p));
      extra[k - 1] = { x: S.x, v: S.v, a: M.forces(S, P).a };
      next++;
    }
    const n = M.step({ x: S.x, v: S.v, t: 0 }, P, M.DT);
    S = { x: n.x, v: n.v };
    at[k] = { x: S.x, v: S.v, a: M.forces(S, P).a };
  }
  const data = run.rec.data();
  const seenAt = {};
  for (const d of data) {
    const n = d.vals.n;
    if (!Number.isInteger(n) || n < 0 || n > total) { bad.push(`${tag}: a point with step ${n}`); continue; }
    if (d.t !== n * M.DT) bad.push(`${tag}: point ${n} at time ${d.t}, not ${n * M.DT}`);
    /* at a settings change there may be two points at one step: the old settings' acceleration, then the new */
    const same = w => w && d.vals.x === w.x && d.vals.v === w.v && d.vals.a === w.a;
    if (!same(at[n]) && !same(extra[n])) bad.push(`${tag}: point ${n} is ${JSON.stringify(d.vals)}, the model says ${JSON.stringify(at[n])}`);
    seenAt[n] = true;
  }
  /* every 1/60 s is there, and every step the cart stopped on */
  for (let k = 0; k <= total; k++) {
    const stop = k > 0 && Math.abs(at[k - 1].v) > 1e-9 && Math.abs(at[k].v) <= 1e-9;
    if ((k % 4 === 0 || stop) && !seenAt[k]) bad.push(`${tag}: step ${k}${stop ? ' (the cart stopped)' : ''} was not kept`);
  }
  return at;
}

function check(lib, sweep = 4000) {
  const { G, M, K } = lib;
  const bad = [];
  const ok = (c, m) => { if (!c) bad.push(m); };
  const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), `${m} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);
  const P = (m, F, mu, pushing) => ({ m, F, mu, pushing: pushing !== false });
  const once = (start, plan, seconds, tag) => {
    const total = Math.round(seconds / M.DT);
    const run = pageRun(lib, start, plan, total);
    const at = replayCheck(lib, start, plan, total, run, bad, tag);
    return { run, at, total };
  };

  /* ── the constants the page and the suite rely on ── */
  eq([G.KEEP_EVERY, G.WINDOW, G.RECORD_MAX], [4, 10, 7200], 'a point every 4 steps (1/60 s), a 10 s window, 2 minutes kept');

  /* ── named cases ── */
  {
    /* the default: 2 kg, 4 N, smooth floor; after 3 s v = 3.06 (a 1.02) */
    const { run } = once({ x: 0, v: 0 }, [{ p: P(2, 4, 0.1) }], 3, 'default');
    const last = run.rec.data().at(-1);
    eq([last.vals.n, +last.vals.v.toFixed(4), +last.vals.a.toFixed(4)], [720, 3.06, 1.02], 'default: the point at 3 s has v 3.06 and a 1.02');
  }
  {
    /* friction stops a coasting cart: at v 3, F 0, mu 0.1 it stops after about 3.06 s; the point it stops on is kept */
    const { run, at, total } = once({ x: 0, v: 3 }, [{ p: P(2, 0, 0.1, false) }], 5, 'coasting to a stop');
    let stopK = -1; for (let k = 1; k <= total; k++) if (at[k - 1].v > 0 && at[k].v === 0) { stopK = k; break; }
    ok(stopK > 0 && Math.abs(stopK * M.DT - 3.06) < 0.03, 'coasting: the model stops it at about 3.06 s: ' + stopK * M.DT);
    ok(run.rec.data().some(d => d.vals.n === stopK && d.vals.v === 0), 'coasting: the step it stopped on is a point of the graph');
    ok(run.rec.data().filter(d => d.vals.n > stopK).every(d => d.vals.v === 0 && d.vals.a === 0 && d.vals.x === at[stopK].x), 'coasting: after it stops, v 0, a 0 and x fixed');
    ok(run.rec.data().filter(d => d.vals.n > 0 && d.vals.n < stopK).every(d => Math.abs(d.vals.a + 0.98) < 1e-12), 'coasting: until then a = -0.98 m/s² (1.96 N on 2 kg)');
  }
  {
    /* stopped dead at 12 m: no friction, 4 N on 2 kg reaches 12 m at about 3.46 s */
    const { run, at, total } = once({ x: 0, v: 0 }, [{ p: P(2, 4, 0) }], 5, 'end of track (right)');
    let stopK = -1; for (let k = 1; k <= total; k++) if (at[k - 1].v > 0 && at[k].v === 0) { stopK = k; break; }
    ok(Math.abs(stopK * M.DT - Math.sqrt(12)) < 0.02, 'end: the cart reaches 12 m at about 3.46 s: ' + stopK * M.DT);
    const pt = run.rec.data().find(d => d.vals.n === stopK);
    eq(pt && [pt.vals.x, pt.vals.v, pt.vals.a], [12, 0, 0], 'end: the point it stops on is x 12, v 0, a 0 (held by the end)');
  }
  {
    /* stopped dead at 0 m going left */
    const { run, at, total } = once({ x: 6, v: -2 }, [{ p: P(1, -3, 0.05) }], 4, 'end of track (left)');
    let stopK = -1; for (let k = 1; k <= total; k++) if (at[k - 1].v < 0 && at[k].v === 0) { stopK = k; break; }
    const pt = run.rec.data().find(d => d.vals.n === stopK);
    eq(pt && [pt.vals.x, pt.vals.v], [0, 0], 'end: going left it stops dead at 0 m');
  }
  {
    /* under the static limit: a flat line at 0 for every graph */
    const { run } = once({ x: 0, v: 0 }, [{ p: P(2, 2, 0.1) }], 5, 'push too small');
    ok(run.rec.data().every(d => d.vals.x === 0 && d.vals.v === 0 && d.vals.a === 0), 'a 2 N push on 2 kg, mu 0.1 (limit 2.45 N): x, v and a are 0 at every point');
  }
  {
    /* no friction, push released at 2 s: v rises at 2 m/s² then stays at 4 m/s (a straight, level line) */
    const { run } = once({ x: 0, v: 0 }, [{ p: P(2, 4, 0) }, { at: 480, p: { pushing: false } }], 3.5, 'no friction, push then coast');
    const after = run.rec.data().filter(d => d.vals.n > 480);
    ok(after.length > 50 && after.every(d => d.vals.v === after[0].vals.v && d.vals.a === 0), 'no friction, released at 2 s: v constant and a 0 after');
    ok(Math.abs(after[0].vals.v - 4) < 1e-9, 'and that speed is 4 m/s: ' + after[0].vals.v);
    const atRelease = run.rec.data().filter(d => d.vals.n === 480).map(d => d.vals.a);
    eq(atRelease, [2, 0], 'at 2 s there are two points, a 2 then a 0: the jump when the push is released');
  }

  /* ── the sweep: 4,000 seeded runs over every setting ── */
  const r = rng(26200);
  const Ms = steps(M.LIMITS.m), Fs = steps(M.LIMITS.F), MUs = [0, 0.01, 0.03, 0.1, 0.2, 0.3, 0.37, 0.5, 0.65, 0.8];
  let runs = 0, before = bad.length;
  for (let i = 0; i < sweep && bad.length - before < 10; i++) {
    const p = P(pick(r, Ms), pick(r, Fs), r() < 0.5 ? pick(r, MUs) : pick(r, steps(M.LIMITS.mu)), r() < 0.8);
    const start = { x: pick(r, [0, 0, 0.5, 3, 6, 11.5, 12]), v: pick(r, [0, 0, 0, 1, -1, 3, -3, 6]) };
    if ((start.x === 0 && start.v < 0) || (start.x === 12 && start.v > 0)) start.v = 0;
    const plan = [{ p }];
    if (r() < 0.4) plan.push({ at: Math.floor(r() * 1200), p: r() < 0.5 ? { pushing: !p.pushing } : { F: -p.F } });
    once(start, plan, 1 + r() * 7, `run ${i} ${JSON.stringify(p)} from ${JSON.stringify(start)} ${plan.length > 1 ? JSON.stringify(plan[1]) : ''}`);
    runs++;
  }
  if (bad.length === before) eq(runs, sweep, `the sweep ran ${sweep} runs`);

  /* ── what a graph is given ── */
  {
    const { run } = once({ x: 0, v: 0 }, [{ p: P(2, 4, 0.1) }], 3.5, 'view');
    const data = run.rec.data();
    const nowT = 3.5;
    const now = { t: nowT, vals: Object.assign({}, data.at(-1).vals) };
    const v = G.view(data, now, { window: 10 });
    /* a setting changed while paused: the kept point says the old acceleration, the present one the new */
    const changed = { t: nowT, vals: Object.assign({}, data.at(-1).vals, { a: 0 }) };
    const vc = G.view(data, changed, { window: 10 });
    eq(vc.slice(-3, -1).map(d => [d.t, d.vals.a]), [[nowT, data.at(-1).vals.a], [nowT, 0]], 'view: a changed acceleration at the present time shows both, old then new (the jump)');
    eq(v.at(-1), { t: 10, vals: {} }, 'view: under 10 s, the axis runs to 10 s (an empty point at 10)');
    eq(v.at(-2), now, 'view: the present state is the last real point');
    eq(v.filter(d => d.t === nowT).length, 1, 'view: and only once, though the recorder holds a point at that time');
    ok(v.every((d, i) => i === 0 || d.t >= v[i - 1].t), 'view: in time order');
    const range = K.plotRange(v, ['x', 'v', 'a'], 10);
    eq([range.x0, range.x1], [0, 10], 'view: SimKit.plotRange reads 0 to 10 s');
  }
  {
    /* a long run: the window moves on a whole second at a time */
    const { run } = once({ x: 0, v: 0 }, [{ p: P(5, 1, 0.8) }], 25.3, 'long');
    const data = run.rec.data();
    const last = data.at(-1);
    const now = { t: last.t, vals: last.vals };
    const v = G.view(data, now, { window: 10 });
    const range = K.plotRange(v, ['x', 'v', 'a'], 10);
    eq([range.x0, range.x1], [16, 26], 'view: at 25.3 s the axis reads 16 to 26 s, whole seconds');
    ok(v.slice(0, -1).every(d => d.t >= 16 - 1e-9), 'view: nothing before the window is given');
    ok(v.length <= G.MAX_POINTS + 1, 'view: at most MAX_POINTS points and the empty one: ' + v.length);
    const whole = G.view(data, now, { window: 0 });
    const wr = K.plotRange(whole, ['x', 'v', 'a'], 0);
    eq([wr.x0, wr.x1], [0, 26], 'view, whole run (reduced motion): 0 to 26 s');
    ok(whole.length <= G.MAX_POINTS + 3, 'view, whole run: thinned: ' + whole.length);
    eq(whole[0].t, 0, 'view, whole run: the first point is kept');
    eq(whole.at(-2), now, 'view, whole run: the last point is the present state');
    const short = G.view([{ t: 0, vals: { x: 0, v: 0, a: 0, n: 0 } }], { t: 0.05, vals: { x: 0, v: 0, a: 0, n: 12 } }, { window: 0 });
    eq(short.at(-1).t, 10, 'view, whole run: a short run still shows 10 s');
  }
  {
    /* thinning keeps the stop: a coasting cart over the whole run */
    const { run, at, total } = once({ x: 0, v: 3 }, [{ p: P(2, 0, 0.1, false) }], 60, 'thin');
    let stopK = -1; for (let k = 1; k <= total; k++) if (at[k - 1].v > 0 && at[k].v === 0) { stopK = k; break; }
    const data = run.rec.data();
    const v = G.view(data, { t: total * M.DT, vals: data.at(-1).vals }, { window: 0 });
    ok(data.length > G.MAX_POINTS, 'thin: the run holds more points than a graph is given: ' + data.length);
    ok(v.some(d => d.vals.n === stopK), 'thin: the step the cart stopped on is still drawn');
    const before = data[data.findIndex(d => d.vals.n === stopK) - 1];
    ok(before && before.vals.v > 0 && v.includes(before), 'thin: and the moving point before it');
  }
  {
    /* thinning keeps where the acceleration changes: the push reversed with no stop for a while */
    const { run } = once({ x: 0, v: 0 }, [{ p: P(1, 4, 0) }, { at: 1001, p: { F: -4 } }], 40, 'thin turn');
    const data = run.rec.data();
    const v = G.view(data, { t: data.at(-1).t, vals: data.at(-1).vals }, { window: 0 });
    const turns = data.map((d, i) => i && data[i - 1].vals.a !== d.vals.a ? i : -1).filter(i => i > 0);
    ok(turns.length > 0 && turns.every(i => v.includes(data[i]) && v.includes(data[i - 1])), 'thin: both sides of every change of acceleration are drawn: ' + turns.length);
  }

  /* ── labels ── */
  eq(G.series(false).map(s => [s.key, s.yLabel, s.xLabel]), [['x', 'Position (m)', 'Time (s)'], ['v', 'Velocity (m/s)', 'Time (s)']], 'two graphs: position and velocity against time');
  eq(G.series(true).map(s => [s.key, s.yLabel, s.xLabel]), [['x', 'Position (m)', 't (s)'], ['v', 'Velocity (m/s)', 't (s)'], ['a', 'Accel. (m/s²)', 't (s)']], 'three with the acceleration');
  return bad;
}

let failed = 0, passed = 0;
const base = check(load());
if (base.length) { failed += base.length; base.slice(0, 20).forEach(m => console.log('  FAIL ' + m)); }
else passed++;
console.log(base.length ? `graphs: ${base.length} failures` : 'graphs: every rule holds');

const MUTANTS = {
  'no point on the step the cart stops': s => s.replace('return Math.abs(prev.v) > EPS && Math.abs(next.v) <= EPS;', 'return false;'),
  'a point every 5 steps': s => s.replace('var KEEP_EVERY = 4;', 'var KEEP_EVERY = 5;'),
  'a from the push alone': s => s.replace('return { x: s.x, v: s.v, a: f.a, n: n };', 'return { x: s.x, v: s.v, a: f.push / p.m, n: n };'),
  'x rounded to the millimetre': s => s.replace('return { x: s.x, v: s.v, a: f.a, n: n };', 'return { x: Math.round(s.x * 1000) / 1000, v: s.v, a: f.a, n: n };'),
  'the present state not added': s => s.replace('    if (now) list.push(now);\n', ''),
  'the present state added twice': s => s.replace(/ {4}while \(list\.length && list\[list\.length - 1\]\.t >= t - EPS[^\n]*\n/, ''),
  'no whole-second axis': s => s.replace('    list.push({ t: top, vals: {} });\n', ''),
  'the window not applied': s => s.replace('list = list.filter(function (r) { return r.t >= from - EPS; });', 'list = list;'),
  'thinning drops the stop and the turns': s => s.replace('for (i = 1; i < list.length; i++) if (isStop(list, i) || isTurn(list, i)) { pick[i] = true; pick[i - 1] = true; }', ''),
  'thinning drops the turns': s => s.replace('if (isStop(list, i) || isTurn(list, i))', 'if (isStop(list, i))'),
  'a changed acceleration hides the old': s => s.replace(' && (!now || sameVals(list[list.length - 1].vals, now.vals))) list.pop();', ') list.pop();'),
  'a short whole run shows 1 s': s => s.replace('win || WINDOW);', 'win || 1);'),
  'three graphs keep "Time (s)"': s => s.replace("var xLabel = showAccel ? 't (s)' : 'Time (s)';", "var xLabel = 'Time (s)';")
};
for (const [name, mut] of Object.entries(MUTANTS)) {
  const res = check(load(mut), 400);   /* each mutant gets a tenth of the sweep: the named cases and 400 runs */
  if (res.length === 0) { failed++; console.log('  FAIL mutant survived: ' + name); }
  else { passed++; console.log('  mutant killed: ' + name + ' (' + res.length + ')'); }
}
console.log(`\nforces-and-motion graphs: ${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
