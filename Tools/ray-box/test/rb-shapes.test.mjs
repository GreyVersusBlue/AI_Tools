// rb-shapes.test.mjs — the prism and the semicircular block in RayModel (Tools/ray-box/rb-model.js), 148 Light & Mirrors
// (improvement list S20 part 2, AI-279).
//
//   node Tools/ray-box/test/rb-shapes.test.mjs   (npm run test:ray-box-shapes)
//
// An independent checker (_rb-check.mjs, no code shared with the model) traces the same rays through the same shapes
// and every hit must agree: the point, the angle of incidence and of refraction (to 1e-6 degrees, and so to the page's
// one decimal), n1 and n2, which face, and total internal reflection EXACTLY when the angle of incidence passes the
// critical angle asin(n2 / n1). 4,000 random rays at random prisms and 4,000 at random semicircles, of random index
// (1.00 to 2.50, and the four materials), turned anywhere; and rays aimed through the semicircle's centre, which must
// cross the curved face along its normal (0.0 degrees to 1e-4: acos near 1 leaves float noise of about 1e-6; no bending) and meet the flat face at the ray's angle to the
// flat face's normal. Then the spec's numbers on the stage: glass semicircle at 40 refracts to 77.7; at 45 it is total
// internal reflection (critical 41.1) and the light leaves only by the curved face, along its normal; water at 48 leaves
// at 82.1 and at 49 is total internal reflection (critical 48.6); the prism is equilateral (three 60-degree corners) and
// its preset ray bends toward the normal going in and away coming out. Then planted bugs (mutants of rb-model.js), each
// of which must fail. Pure Node, no browser, no port.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import { follow, one, onEdge } from './_rb-check.mjs';

const site = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const SRC = fs.readFileSync(path.join(site, 'Tools/ray-box/rb-model.js'), 'utf8');

function load(mutate) {
  let src = SRC;
  if (mutate) { const o = mutate(src); if (o === src) throw new Error('mutant changed nothing'); src = o; }
  const ctx = {}; ctx.window = ctx; ctx.globalThis = ctx; vm.createContext(ctx);
  vm.runInContext(src, ctx, { timeout: 5000 });
  return ctx.RayModel;
}
/* a small seeded generator: the same 8,000 rays every run (pure logic, so seeding is allowed) */
function rng(seed) { let s = seed >>> 0; return () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const near = (a, b, tol) => typeof a === 'number' && typeof b === 'number' && Math.abs(a - b) <= tol;

function compare(M, shape, n, ray, bad, tag) {
  const obj = shape.kind === 'prism' ? M.prism(shape.c, shape.side, shape.angle, n) : M.semicircle(shape.c, shape.r, shape.angle, n);
  const got = M.trace([ray], [obj], { width: 1e6, height: 1e6 }).hits.filter(h => h.ray === 0);
  const want = follow(ray, shape, n);
  if (got.length !== want.length) { bad.push(`${tag}: ${got.length} hits, the checker finds ${want.length}`); return 0; }
  for (let k = 0; k < want.length; k++) {
    const g = got[k], w = want[k], at = `${tag} hit ${k + 1}`;
    if (!near(g.point.x, w.point.x, 1e-6) || !near(g.point.y, w.point.y, 1e-6)) { bad.push(`${at}: at (${g.point.x}, ${g.point.y}), the checker (${w.point.x}, ${w.point.y})`); return k; }
    if (!near(g.thetaI, w.i, 1e-6)) bad.push(`${at}: incidence ${g.thetaI}, the checker ${w.i}`);
    if (!onEdge(w.i) && M.degText(g.thetaI) !== one(w.i) + '°') bad.push(`${at}: incidence reads ${M.degText(g.thetaI)}, the checker ${one(w.i)}°`);
    if (g.n1 !== w.n1 || g.n2 !== w.n2) bad.push(`${at}: n1 ${g.n1} n2 ${g.n2}, the checker ${w.n1} ${w.n2}`);
    if (g.tir !== w.tir) bad.push(`${at}: tir ${g.tir}, the checker ${w.tir}`);
    /* total internal reflection exactly past the critical angle */
    const crit = M.critical(g.n1, g.n2);
    if (!(crit === null ? w.crit === null : near(crit, w.crit, 1e-9))) bad.push(`${at}: critical ${crit}, the checker ${w.crit}`);
    if (g.tir !== (crit !== null && g.thetaI > crit + 1e-9) && !(crit !== null && Math.abs(g.thetaI - crit) < 1e-7)) bad.push(`${at}: tir ${g.tir} at ${g.thetaI} with critical ${crit}`);
    if (g.tir) { if (g.thetaT !== null || !near(g.thetaR, g.thetaI, 1e-12)) bad.push(`${at}: total internal reflection with refraction ${g.thetaT}, reflection ${g.thetaR}`); }
    else {
      if (!near(g.thetaT, w.t, 1e-6)) bad.push(`${at}: refraction ${g.thetaT}, the checker ${w.t}`);
      if (!onEdge(w.t) && M.degText(g.thetaT) !== one(w.t) + '°') bad.push(`${at}: refraction reads ${M.degText(g.thetaT)}, the checker ${one(w.t)}°`);
      /* Snell itself, from the model's own numbers */
      if (!near(g.n1 * Math.sin(g.thetaI * Math.PI / 180), g.n2 * Math.sin(g.thetaT * Math.PI / 180), 1e-9)) bad.push(`${at}: n1 sin i != n2 sin t`);
    }
    if (shape.kind === 'semicircle' && g.face !== w.face) bad.push(`${at}: the ${g.face} face, the checker the ${w.face}`);
    if (bad.length > 30) return k;
  }
  return want.length;
}

function check(M, quick) {
  const bad = [];
  const ok = (c, m) => { if (!c) bad.push(m); };
  const r = rng(279);
  const N = quick ? 600 : 4000;
  const idx = () => { const u = r(); return u < 0.1 ? 1.52 : u < 0.2 ? 1.333 : u < 0.3 ? 1.49 : Math.round((1 + r() * 1.5) * 100) / 100; };
  let hits = 0, tirs = 0, curved = 0, flat = 0;
  for (const kind of ['prism', 'semicircle']) {
    for (let k = 0; k < N; k++) {
      const c = { x: 300 + r() * 300, y: 200 + r() * 200 };
      const shape = kind === 'prism' ? { kind, c, side: 120 + r() * 240, angle: Math.round(r() * 360 - 180) } : { kind, c, r: 80 + r() * 160, angle: Math.round(r() * 360 - 180) };
      const n = idx();
      /* a ray from a random point far off, aimed at a random point inside the shape's circle */
      const from = r() * 2 * Math.PI, far = 700;
      const span = kind === 'prism' ? shape.side / Math.sqrt(3) : shape.r;
      const tgt = { x: c.x + (r() - 0.5) * span, y: c.y + (r() - 0.5) * span };
      const p = { x: c.x + far * Math.cos(from), y: c.y + far * Math.sin(from) };
      const ray = { x: p.x, y: p.y, dx: tgt.x - p.x, dy: tgt.y - p.y };
      hits += compare(M, shape, n, ray, bad, `${kind} #${k} (n ${n}, turned ${shape.angle})`);
      if (bad.length > 30) return bad;
    }
  }
  /* rays through the semicircle's centre, from the dome's side: radial in, then the flat face at the ray's angle */
  for (let k = 0; k < (quick ? 100 : 600); k++) {
    const c = { x: 450, y: 430 }, angle = Math.round(r() * 120 - 60), n = idx();
    const a = Math.round(r() * 160 - 80);
    /* a positive ray angle leans right (counterclockwise on screen) and a positive turn is clockwise, so the angle
       at the flat face is |a + angle| */
    const want = Math.abs(a + angle);
    if (want >= 89) continue;
    const d = M.dirOf(a), ray = { x: c.x - d.x * 400, y: c.y - d.y * 400, dx: d.x, dy: d.y };
    const t = M.trace([ray], [M.semicircle(c, 170, angle, n)], { width: 1e6, height: 1e6 }).hits;
    const tag = `through the centre at ${a}, block turned ${angle}, n ${n}`;
    ok(t[0] && t[0].face === 'curved' && t[0].thetaI < 1e-4 && t[0].thetaT < 1e-4 && M.behaviour(t[0]) === 'Crosses along the normal without bending', `${tag}: crosses the curved face along its normal`);
    ok(t[1] && t[1].face === 'flat' && near(t[1].thetaI, want, 1e-6), `${tag}: meets the flat face ${want} from the normal (got ${t[1] && t[1].thetaI})`);
    const cr = M.critical(n, 1);
    if (t[1]) {
      ok(t[1].tir === (cr !== null && want > cr), `${tag}: total internal reflection exactly past the critical angle ${cr}`);
      if (t[1].tir) { ok(t.length === 3 && t[2].face === 'curved' && t[2].thetaI < 1e-4, `${tag}: after total internal reflection the light leaves by the curved face along its normal`); tirs++; }
      curved++; flat++;
    }
  }

  /* the spec's numbers, on the stage's semicircle (radius 170, centre 450, 430) */
  const C = { x: 450, y: 430 };
  const at = (a, n, turn = 0) => { const d = M.dirOf(a); return M.trace([{ x: C.x - d.x * 400, y: C.y - d.y * 400, dx: d.x, dy: d.y }], [M.semicircle(C, 170, turn, n)], {}).hits; };
  let h = at(40, 1.52);
  ok(h.length === 2 && near(h[1].thetaI, 40, 1e-9) && near(h[1].thetaT, 77.7, 0.1) && M.degText(h[1].thetaT) === '77.7°' && M.behaviour(h[1]) === 'Bends away from the normal', 'glass to air at 40: 77.7, bends away');
  h = at(45, 1.52);
  ok(h.length === 3 && h[1].tir && near(M.critical(h[1].n1, h[1].n2), 41.14, 0.01) && M.degText(M.critical(1.52, 1)) === '41.1°' && M.behaviour(h[1]) === 'Total internal reflection', 'glass at 45: total internal reflection, critical 41.1');
  ok(/total internal reflection: no light leaves\.$/.test(M.hitWords(h[1], 'glass')), 'and the sentence says no light leaves');
  h = at(48, 1.333);
  ok(h.length === 2 && M.degText(h[1].thetaT) === '82.1°' && M.degText(M.critical(1.333, 1)) === '48.6°', 'water to air at 48: 82.1, critical 48.6');
  h = at(49, 1.333);
  ok(h.length === 3 && h[1].tir, 'water to air at 49: total internal reflection');
  h = at(30, 1.52, 15);
  ok(near(h[1].thetaI, 45, 1e-9) && h[1].tir, 'turning the block works like turning the ray: a ray at 30 through the centre of a block turned 15 meets the flat face at 45');
  h = at(30, 1.52, -15);
  ok(near(h[1].thetaI, 15, 1e-9) && !h[1].tir, 'and turned -15, at 15');
  /* the prism: three 60-degree corners, and its preset */
  const P = M.prism({ x: 450, y: 350 }, 280, 20, 1.52).poly;
  const corner = (a, b, c2) => Math.acos(((b.x - a.x) * (c2.x - a.x) + (b.y - a.y) * (c2.y - a.y)) / (Math.hypot(b.x - a.x, b.y - a.y) * Math.hypot(c2.x - a.x, c2.y - a.y))) * 180 / Math.PI;
  ok([corner(P[0], P[1], P[2]), corner(P[1], P[2], P[0]), corner(P[2], P[0], P[1])].every(v => near(v, 60, 1e-9)) && near(Math.hypot(P[1].x - P[0].x, P[1].y - P[0].y), 280, 1e-9), 'the prism has three 60-degree corners and sides of 280');
  const Pu = M.prism({ x: 450, y: 350 }, 280, 0, 1.52).poly;
  ok(near(Pu[0].x, 450, 1e-9) && Pu[0].y < 350 && near(Pu[1].y, Pu[2].y, 1e-9), 'at 0 degrees its point is up and its base level');
  const mid = { x: (P[2].x + P[0].x) / 2, y: (P[2].y + P[0].y) / 2 }, d = M.dirOf(75);
  h = M.trace([{ x: mid.x - d.x * 250, y: mid.y - d.y * 250, dx: d.x, dy: d.y }], [M.prism({ x: 450, y: 350 }, 280, 20, 1.52)], {}).hits;
  ok(h.length === 2 && M.degText(h[0].thetaI) === '35.0°' && M.degText(h[0].thetaT) === '22.2°' && M.behaviour(h[0]) === 'Bends toward the normal' &&
    M.degText(h[1].thetaI) === '37.8°' && M.degText(h[1].thetaT) === '68.8°' && M.behaviour(h[1]) === 'Bends away from the normal', 'the prism preset: 35.0 in, 22.2; then 37.8, 68.8 out: toward going in, away coming out');
  /* outline() follows the shapes */
  const o = M.outline(M.semicircle(C, 170, 0, 1.52), 2);
  ok(o.length === 91 && o.every(q => near(Math.hypot(q.x - C.x, q.y - C.y), 170, 1e-9) && q.y <= C.y + 1e-9), 'the semicircle outline: 91 points on the dome');
  if (!quick) ok(hits > 8000 && tirs > 50 && curved > 300 && flat > 300, `enough cases (${hits} hits, ${tirs} total internal reflections through the centre)`);
  return bad;
}

let failed = 0;
const base = check(load(), false);
if (base.length) { failed++; console.log('FAIL the model:'); base.slice(0, 20).forEach(b => console.log('  ' + b)); }
else console.log('ok   the prism and the semicircle agree with the independent checker on every ray, and the spec\'s numbers hold');

const MUTANTS = [
  ['Snell with n2/n1 for n1/n2', s => s.replace('var s = n1 * Math.sin(rad(thetaI)) / n2;', 'var s = n2 * Math.sin(rad(thetaI)) / n1;')],
  ['the angle measured from the surface', s => s.replace('return deg(Math.acos(Math.min(1, c)));', 'return 90 - deg(Math.acos(Math.min(1, c)));')],
  ['the arc\'s normal at the wrong place (the centre to the ray\'s start)', s => s.replace('return { s: s, normal: { x: qx / arc.r, y: qy / arc.r } };', 'return { s: s, normal: unit({ x: fx, y: fy }) };')],
  ['the arc on the wrong half of the circle', s => s.replace('if (qx * arc.up.x + qy * arc.up.y < -1e-9 * arc.r) continue;', 'if (qx * arc.up.x + qy * arc.up.y > 1e-9 * arc.r) continue;')],
  ['the arc taking the far crossing first', s => s.replace('roots = [-b - sq, -b + sq];', 'roots = [-b + sq, -b - sq];')],
  ['the semicircle drawn as a whole circle (no half test)', s => s.replace('if (qx * arc.up.x + qy * arc.up.y < -1e-9 * arc.r) continue;', '')],
  ['the flat face as a radius, not a diameter', s => s.replace('var fa = rotate({ x: o.c.x - o.r, y: o.c.y }, o.c, o.angle)', 'var fa = rotate({ x: o.c.x, y: o.c.y }, o.c, o.angle)')],
  ['the semicircle not turning with its angle', s => s.replace('var up = rotate({ x: 0, y: -1 }, { x: 0, y: 0 }, o.angle);', 'var up = { x: 0, y: -1 };')],
  ['the prism\'s corners 90 degrees apart', s => s.replace('rotate({ x: c.x, y: c.y - R }, c, angle + i * 120)', 'rotate({ x: c.x, y: c.y - R }, c, angle + i * 90)')],
  ['the prism the size of its inscribed circle', s => s.replace('var R = side / Math.sqrt(3), pts = [];', 'var R = side / (2 * Math.sqrt(3)), pts = [];')],
  ['total internal reflection a little early (sin > 0.99)', s => s.replace('if (s > 1 + 1e-12) return null;', 'if (s > 0.99) return null;')],
  ['the critical angle as asin(n1/n2)', s => s.replace('return deg(Math.asin(n2 / n1));', 'return deg(Math.asin(Math.min(1, n1 / n2)));')],
  ['leaving a block into its own index', s => s.replace('var n1 = R.n, n2 = facing ? e2.n : ambient;', 'var n1 = R.n, n2 = e2.n;')],
  ['the hit\'s normal always the edge\'s stored one (the arc\'s ignored)', s => s.replace('var en = best.normal;', 'var en = e2.normal || best.normal;').replace("edges.push({ arc: { c: o.c, r: o.r, up: up }, obj: oi, n: o.n, face: 'curved' });", "edges.push({ arc: { c: o.c, r: o.r, up: up }, normal: up, obj: oi, n: o.n, face: 'curved' });")]
];
for (const [name, fn] of MUTANTS) {
  let res;
  try { res = check(load(fn), true); } catch (e) { res = ['threw: ' + e.message]; }
  if (res.length) console.log(`ok   mutant fails: ${name} (${res.length}: ${res[0].slice(0, 100)})`);
  else { failed++; console.log(`FAIL mutant survives: ${name}`); }
}
console.log(failed ? `rb-shapes: ${failed} FAILED` : `rb-shapes: the checker and ${MUTANTS.length} mutants, all as they should be`);
process.exit(failed ? 1 : 0);
