// fm-lesson.test.mjs — 140 Forces & Motion's presets and predict answers (S06 part 3, AI-269), checked against the
// model they describe (Tools/forces-and-motion/fm-model.js).
//
//   node Tools/forces-and-motion/test/fm-lesson.test.mjs   (npm run test:fm-lesson)
//
// What it holds: every preset's settings are on the sliders' steps and inside their ranges; EVERY number in a preset's
// sentence is one this file works out from the model for that preset (friction, the static limit, the net force, the
// acceleration, the speed at and after a timed release, the time it reaches the end), and the facts that preset is
// about (its acceleration, or its friction limit, or its speeds either side of the release) are all in the sentence; a sentence that says the cart does not move is a preset where the model leaves it at 0 m, and one
// that says it speeds up is one where it moves; the three predict answers are the ones the spec gives (half, keeps its
// speed, no) and each is worked out by running the model; a timed release over 400 seeded random settings gives exactly
// the run of pushing up to the release and coasting after it. Then the same checks against broken copies of the model,
// each of which must fail. Pure Node, no browser, no port. Exits 1 on any failure.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const site = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const SRC = fs.readFileSync(path.join(site, 'Tools/forces-and-motion/fm-model.js'), 'utf8');

function load(mutate) {
  let src = SRC;
  if (mutate) { const o = mutate(src); if (o === src) throw new Error('mutant changed nothing'); src = o; }
  const ctx = {}; ctx.window = ctx; vm.createContext(ctx);
  vm.runInContext(src, ctx);
  return ctx.ForcesModel;
}
function rng(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const f2 = v => (Math.round(v * 100) / 100).toFixed(2);
/* the numbers a sentence states: "1.96", "4", "2.00", "0.59" (a "°" or a superscript is not a number) */
const numbersIn = s => (s.match(/\d+(?:\.\d+)?/g) || []);

function check(M) {
  const bad = [];
  const ok = (c, m) => { if (!c) bad.push(m); };
  const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), `${m} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);
  const rest = { x: 0, v: 0, t: 0 };

  eq(M.PRESETS.map(p => p.id), ['smooth', 'heavier', 'small', 'ice', 'coast', 'carpet'], 'six presets, in the spec\'s order');
  eq(M.PRESETS.map(p => p.label), ['Push on a smooth floor', 'Heavier cart, same push', 'Push too small', 'Ice, release the push', 'No friction: push, then coast', 'Carpet'], 'the spec\'s names');

  for (const p of M.PRESETS) {
    const P = M.clampParams({ m: p.m, F: p.F, mu: p.mu, pushing: true });
    eq([P.m, P.F, P.mu], [p.m, p.F, p.mu], p.id + ': its settings are on the sliders\' steps and inside their ranges');
    ok(M.surfaceFor(p.mu) !== 'custom', p.id + ': its friction is one of the surfaces');
    ok(p.release === null || (p.release > 0 && p.release < 10), p.id + ': a release is between 0 and 10 s or none');
    const f = M.forces(rest, P);
    const r = M.run(rest, P, 15, { release: p.release === null ? undefined : p.release });
    /* the facts the sentence may state (`allowed`), and the ones it must (`need`), worked out here */
    const allowed = new Set([M.fmt(p.F, 0), M.fmt(p.m, p.m % 1 ? 1 : 0)]), need = new Set();
    const both = v => { allowed.add(v); need.add(v); };
    const moves = r.state.x > 0 || r.stopT !== null;
    if (f.fk > 0) { allowed.add(f2(f.fk)); allowed.add(f2(f.fs)); }
    if (!moves) { both(f2(f.fs)); allowed.add('0'); }   /* "the net force is 0 N" */
    if (moves && f.fk > 0 && p.release === null) { both(f2(f.fk)); both(f2(f.net)); both(f2(f.a)); }
    if (moves && p.release === null) ok(r.state.x === M.TRACK, p.id + ': a cart that moves under a steady push reaches the end');
    if (p.release !== null) {
      both(String(p.release));
      const atRelease = M.run(rest, P, p.release).state;
      both(f2(atRelease.v));
      if (f.fk > 0) {
        both(f2(f.fk));
        /* the speed on the last step before the end of the track */
        let cur = atRelease; const off = Object.assign({}, P, { pushing: false });
        for (let i = 0; i < 100000; i++) { const n = M.step(cur, off); if (n.end || n.v === 0) break; cur = n; }
        both(f2(cur.v));
        ok(cur.v > 0.9 * atRelease.v, p.id + ': "slows very little": under 10 percent before the end');
      } else {
        allowed.add('0');
        both(String(Math.round(r.stopT)));
        ok(Math.abs(r.stopT - Math.round(r.stopT)) < 0.01, p.id + ': it reaches the end at a whole second: ' + r.stopT);
      }
    }
    const said = numbersIn(p.say);
    if (p.id === 'heavier') {
      /* the pointer to No friction: 1.00 and 2.00 are the no-friction accelerations of 4 kg and 2 kg */
      const a4 = M.forces(rest, M.clampParams({ m: 4, F: 4, mu: 0 })).a, a2 = M.forces(rest, M.clampParams({ m: 2, F: 4, mu: 0 })).a;
      both(f2(a4)); both(f2(a2)); allowed.add('2');   /* "2 kg" */
      eq([f2(a4), f2(a2)], ['1.00', '2.00'], 'heavier: no friction, the same push on 4 kg and 2 kg');
    }
    if (p.id === 'carpet') { both(f2(f.fs)); both('9'); ok(9 <= f.fs && 9.5 > f.fs, 'carpet: a 9 N push is under the limit and the next push up is over it'); }
    said.forEach(n => ok(allowed.has(n), p.id + ': the sentence says ' + n + ', which the model does not give for this preset (' + [...allowed].join(', ') + ')'));
    [...need].forEach(n => ok(said.includes(n), p.id + ': the model gives ' + n + ' but the sentence does not say it'));
    /* each number pinned to its label and its unit, so two swapped numbers or a wrong unit fail */
    const atRel = p.release !== null ? M.run(rest, P, p.release).state : null;
    let beforeEnd = null;
    if (atRel) { let cur = atRel; const off = Object.assign({}, P, { pushing: false }); for (let i = 0; i < 100000; i++) { const n = M.step(cur, off); if (n.end || n.v === 0) break; cur = n; } beforeEnd = cur.v; }
    const PINS = [
      [/(\d+(?:\.\d+)?) N push/, M.fmt(p.F, 0)],
      [/(\d+(?:\.\d+)?) kg cart/, M.fmt(p.m, p.m % 1 ? 1 : 0)],
      [/Friction (?:on ice |on carpet )?is (?:only )?(\d+(?:\.\d+)?) N/, f2(f.fk)],
      /* with a release, the net force it names is the one after the push is let go */
      [/net force is (?:only )?(\d+(?:\.\d+)?) N/, atRel ? M.fmt(M.forces(atRel, Object.assign({}, P, { pushing: false })).net, 0) : moves ? f2(f.net) : '0'],
      [/speeds up at (\d+(?:\.\d+)?) m\/s²/, f2(f.a)],
      [/more than (\d+(?:\.\d+)?) N to start/, f2(f.fs)],
      [/friction limit is (\d+(?:\.\d+)?) N/, f2(f.fs)],
      [/let go at (\d+(?:\.\d+)?) s/, String(p.release)],
      [/from (\d+(?:\.\d+)?) m\/s to about/, atRel ? f2(atRel.v) : null],
      [/to about (\d+(?:\.\d+)?) m\/s before/, beforeEnd !== null ? f2(beforeEnd) : null],
      [/same speed, (\d+(?:\.\d+)?) m\/s/, atRel ? f2(atRel.v) : null],
      [/end of the track at (\d+(?:\.\d+)?) s/, r.stopT !== null ? String(Math.round(r.stopT)) : null]
    ];
    let pinned = 0;
    for (const [re, val] of PINS) {
      const m = p.say.match(re);
      if (m) { pinned++; ok(m[1] === val, p.id + ': "' + m[0] + '" should say ' + val); }
    }
    /* every number has its unit: an acceleration in m/s², a speed in m/s, a force in N, a mass in kg, a time in s */
    const unitless = p.say.replace(/(\d+(?:\.\d+)?) (N|kg|m\/s²|m\/s|s)\b/g, '').match(/\d+(?:\.\d+)?/g);
    eq(unitless, null, p.id + ': every number has a unit');
    if (p.say.includes('speeds up at')) ok(/speeds up at \d+\.\d\d m\/s²/.test(p.say), p.id + ': it speeds up at so many m/s²');
    ok(pinned >= 3, p.id + ': at least three of its numbers are pinned to a label (' + pinned + ')');
    /* one verb per preset: what the cart does */
    const VERB = { smooth: 'speeds up at', heavier: 'and it does not move', small: 'so it does not move', ice: 'slows only a little', coast: 'keeps the same speed', carpet: 'speeds up at' };
    ok(p.say.includes(VERB[p.id]), p.id + ': it says "' + VERB[p.id] + '"');
    ok(!/needs? a (push|force) to keep|weight[^.]* kg|\d+ kg[^.]*weigh/i.test(p.say), p.id + ': no force needed to keep moving, no weight in kg');
    /* the start boundary its sentence relies on */
    ok(M.forces(rest, { m: P.m, F: f.fs, mu: P.mu, pushing: true }).regime === (f.fs > 0 ? 'static' : 'static') && (f.fs === 0 || M.forces(rest, { m: P.m, F: f.fs + 0.01, mu: P.mu, pushing: true }).regime === 'starting'),
      p.id + ': a push equal to the limit does not start the cart, and one just over it does');
    const saysStill = /does not move|would not start/.test(p.say), saysMoves = /speeds up|keeps the same speed|slows/.test(p.say);
    if (p.id !== 'carpet') ok(saysStill === !moves, p.id + ': the sentence says it ' + (saysStill ? 'does not move' : 'moves') + ', the model ' + (moves ? 'moves it' : 'leaves it at 0 m'));
    ok(!saysMoves || moves, p.id + ': a sentence about its motion is a cart that moves');
    if (/end of the track/.test(p.say)) ok(r.state.x === M.TRACK, p.id + ': it says the end of the track, and the cart reaches 12 m');
    ok(!/\d\.\d{3}/.test(p.say) && !/ -\d/.test(p.say), p.id + ': at most two places, no bare minus');
  }

  /* the push released at its time: the run the page makes */
  const ice = M.presetById('ice'), coast = M.presetById('coast');
  ok(ice && ice.release === 3 && ice.mu === 0.03, 'Ice: released at 3 s, mu 0.03');
  ok(coast && coast.release === 2 && coast.mu === 0, 'No friction: released at 2 s, mu 0');
  const cr = M.run(rest, M.clampParams(coast), 5, { release: coast.release }).state;
  ok(Math.abs(cr.v - 2) < 1e-9, 'No friction: after the release the speed stays 2.00 m/s: ' + cr.v);
  ok(M.releaseDue({ pushing: true }, 3, 3) && !M.releaseDue({ pushing: true }, 2.99, 3) && !M.releaseDue({ pushing: false }, 4, 3) && !M.releaseDue({ pushing: true }, 4, null),
    'releaseDue: due from its time, only while pushing, never without a time');

  /* 400 seeded random settings: a timed release is pushing up to it, then coasting from where it got to */
  const R = rng(269);
  let worst = 0;
  for (let i = 0; i < 400; i++) {
    const P = M.clampParams({ m: 0.5 + Math.floor(R() * 10) * 0.5, F: -10 + Math.floor(R() * 41) * 0.5, mu: Math.floor(R() * 81) / 100, pushing: true });
    const rel = Math.round(R() * 6 * 20) / 20, total = rel + 1 + Math.round(R() * 60) / 20;
    const one = M.run(rest, P, total, { release: rel }).state;
    const a = M.run(rest, P, rel).state;
    const b = M.run(a, Object.assign({}, P, { pushing: false }), total - rel).state;
    worst = Math.max(worst, Math.abs(one.x - b.x), Math.abs(one.v - b.v));
  }
  ok(worst < 1e-9, 'a timed release is the two runs end to end, over 400 random settings (worst ' + worst + ')');

  /* the predict answers: the spec's, worked out by the model */
  eq([M.answer('mass'), M.answer('coast'), M.answer('small'), M.answer('nope')], ['half', 'same', 'no', null], 'predict: half, keeps its speed, no');
  const f22 = M.forces(rest, M.clampParams({ m: 2, F: 2, mu: 0.1 }));
  eq(f2(f22.fs), '2.45', 'predict (c): the friction limit it names is 2.45 N');
  eq(M.PREDICT.map(q => q.id), ['mass', 'coast', 'small'], 'three predict questions');
  for (const q of M.PREDICT) {
    const ans = M.answer(q.id), choice = q.choices.find(c => c.id === ans);
    ok(!!choice, q.id + ': the model\'s answer is one of the choices');
    /* the explanation opens with the answer's own word */
    ok(choice && q.explain.toLowerCase().startsWith({ half: 'half', same: 'it keeps its speed', no: 'no' }[ans] || '\u0000'), q.id + ': the explanation opens with the answer: ' + q.explain.slice(0, 30));
  }
  /* every number in the questions and explanations, worked out here */
  const a2 = M.forces(rest, M.clampParams({ m: 2, F: 4, mu: 0 })).a, a4 = M.forces(rest, M.clampParams({ m: 4, F: 4, mu: 0 })).a;
  const coastV = M.run({ x: 2, v: 2, t: 0 }, M.clampParams({ m: 2, F: 2, mu: 0, pushing: false }), 2).state.v;
  const small = M.run(rest, M.clampParams({ m: 2, F: 2, mu: 0.1 }), 5), smallF = M.forces(small.state, M.clampParams({ m: 2, F: 2, mu: 0.1 }));
  const allowedQ = { mass: ['4', '2', f2(a4), f2(a2)], coast: [f2(coastV), M.fmt(M.forces({ x: 2, v: 2, t: 0 }, M.clampParams({ m: 2, F: 2, mu: 0, pushing: false })).net, 0)],
    small: ['2', f2(f22.fs), M.fmt(smallF.net, 0), M.fmt(small.state.x, 0)] };
  eq([f2(a4), f2(a2), f2(coastV)], ['1.00', '2.00', '2.00'], 'the explanations\' accelerations and speed');
  ok(small.state.x === 0 && smallF.net === 0, 'predict (c): after 5 s the cart is at 0 m with no net force');
  const mq = M.PREDICT[0].explain.match(/Half: ([\d.]+) m\/s² instead of ([\d.]+) m\/s²/);
  eq(mq && [mq[1], mq[2]], [f2(a4), f2(a2)], 'predict (a): 4 kg then 2 kg, in that order, in m/s²');
  const cq = M.PREDICT[1].explain.match(/keeps its speed, ([\d.]+) m\/s/), cq2 = M.PREDICT[1].question.match(/rolls at ([\d.]+) m\/s/);
  eq([cq && cq[1], cq2 && cq2[1]], [f2(coastV), '2.00'], 'predict (b): it rolls at 2.00 m/s and keeps 2.00 m/s');
  ok(/needs no push to keep moving/.test(M.PREDICT[1].explain), 'predict (b): a moving object needs no push to keep moving');
  const sq = M.PREDICT[2].explain.match(/The (\d+) N push is less than the ([\d.]+) N friction limit/);
  eq(sq && [sq[1], sq[2]], ['2', f2(f22.fs)], 'predict (c): the push and the limit, in that order');
  for (const q of M.PREDICT) numbersIn(q.question + ' ' + q.explain).forEach(n => ok(allowedQ[q.id].includes(n), q.id + ': it says ' + n + ', which the model does not give (' + allowedQ[q.id] + ')'));
  return bad;
}

let failed = 0, passed = 0;
const base = check(load());
if (base.length) { failed += base.length; base.forEach(m => console.log('  FAIL ' + m)); }
else passed++;
console.log(base.length ? `lesson: ${base.length} failures` : 'lesson: every preset sentence and predict answer is the model\'s');

const MUTANTS = {
  'the release is ignored': s => s.replace('if (releaseDue(p, cur.t, opts.release)) p =', 'if (false) p ='),
  'the release comes a step late': s => s.replace('t >= releaseAt - EPS;', 't > releaseAt + 1e-6;'),
  'static limit equal to kinetic': s => s.replace('var STATIC_RATIO = 1.25;', 'var STATIC_RATIO = 1;'),
  'friction in the direction of motion': s => s.replace('friction = -sign(s.v) * fk; regime = \'moving\';', 'friction = sign(s.v) * fk; regime = \'moving\';'),
  'g = 10': s => s.replace('var G = 9.8;', 'var G = 10;'),
  'a preset number typed wrong': s => s.replace('Friction is 1.96 N, so the net force is 2.04 N', 'Friction is 1.96 N, so the net force is 2.40 N'),
  'carpet at the spec\'s 2 kg and 6 N (it does not move)': s => s.replace("{ id: 'carpet', label: 'Carpet', m: 1.5, F: 10,", "{ id: 'carpet', label: 'Carpet', m: 2, F: 6,"),
  'two numbers swapped': s => s.replace('Friction is 1.96 N, so the net force is 2.04 N', 'Friction is 2.04 N, so the net force is 1.96 N'),
  'coast says it speeds up': s => s.replace('so the cart keeps the same speed, 2.00 m/s', 'so the cart speeds up, 2.00 m/s'),
  'a unit swapped': s => s.replace('speeds up at 1.02 m/s²', 'speeds up at 1.02 m/s'),
  'predict (a) numbers swapped': s => s.replace('Half: 1.00 m/s² instead of 2.00 m/s²', 'Half: 2.00 m/s² instead of 1.00 m/s²'),
  'heavier says it moves': s => s.replace('it takes more than 4.90 N to start this cart, and it does not move', 'it takes more than 4.90 N to start this cart, and it speeds up'),
  'the mass answer typed double': s => s.replace("return Math.abs(r - 0.5) < 1e-9 ? 'half'", "return Math.abs(r - 0.5) < 1e-9 ? 'double'"),
  'a = F/m ignoring friction': s => s.replace('a: net / p.m, regime: regime };', 'a: F / p.m, regime: regime };'),
  'an explanation number typed wrong': s => s.replace('Half: 1.00 m/s² instead of 2.00 m/s²', 'Half: 1.50 m/s² instead of 2.00 m/s²'),
  'the coast explanation says it slows': s => s.replace("explain: 'It keeps its speed, 2.00 m/s.", "explain: 'It slows down, 2.00 m/s."),
  'no sticking (the cart creeps)': s => s.replace("if (Math.abs(F) <= fs) { friction = -F; regime = 'static'; }", "if (false) { friction = -F; regime = 'static'; }")
};
for (const [name, mut] of Object.entries(MUTANTS)) {
  const res = check(load(mut));
  if (res.length === 0) { failed++; console.log('  FAIL mutant survived: ' + name); }
  else { passed++; console.log('  mutant killed: ' + name + ' (' + res.length + ')'); }
}
console.log(`\nforces-and-motion lesson: ${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
