// rb-model.test.mjs — RayModel (Tools/ray-box/rb-model.js), 148 Light & Mirrors (improvement list S20, AI-246).
//
//   node Tools/ray-box/test/rb-model.test.mjs   (npm run test:ray-box)
//
// Every number in the spec's "Done when" for the model: the reflection of (1,-1)/sqrt(2) off a level mirror is
// (1,1)/sqrt(2); air to glass at 30 degrees refracts at 19.21 +/- 0.01; air to water at 30 at 22.03 +/- 0.005
// (the spec writes 22.02 +/- 0.01; asin(0.5 / 1.333) is 22.0301, just outside that); glass to air at 40 at
// 77.7 +/- 0.1; glass to air at 42 is total internal reflection (critical angle 41.14 +/- 0.01); water to air's
// critical angle is 48.6 +/- 0.05; diamond's (2.42) 24.4 +/- 0.05; the sideways shift through a 5 cm slab at
// 45 degrees with n = 1.5 is 1.646 cm +/- 0.01; air-glass normal incidence reflects R = 0.0426 +/- 0.0002; past the
// critical angle R = 1; a periscope's exit ray is parallel to its entry ray and displaced; the 30-interaction cap stops
// a ray between two parallel mirrors. Then the same laws through trace() (the page's own path): a mirror hit at 30 is
// 30 in and 30 out from the normal, a slab's emergent ray is parallel to the incident one and shifted by
// t sin(i - r) / cos(r), the back of a mirror stops a ray. Then mutants (the spec's two: n2/n1 for n1/n2 in Snell, the
// angle measured from the surface; and more), each of which must fail. Part 3 (AI-294): a ray that starts inside a
// block starts in the block's index (mediumAt), the weak reflections share the light, the page's periscope.
// Pure Node, no browser, no port.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const site = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const SRC = fs.readFileSync(path.join(site, 'Tools/ray-box/rb-model.js'), 'utf8');

function load(mutate) {
  let src = SRC;
  if (mutate) { const o = mutate(src); if (o === src) throw new Error('mutant changed nothing'); src = o; }
  const ctx = {}; ctx.window = ctx; ctx.globalThis = ctx; vm.createContext(ctx);
  vm.runInContext(src, ctx, { timeout: 5000 });
  return ctx.RayModel;
}
const near = (a, b, tol) => typeof a === 'number' && Math.abs(a - b) <= tol;
const S2 = Math.SQRT1_2;

function check(M) {
  const bad = [];
  const ok = (c, m) => { if (!c) bad.push(m); };

  // the spec's ranges and indices
  ok(M.LIMITS.angle.min === -80 && M.LIMITS.angle.max === 80 && M.LIMITS.angle.step === 1 && M.LIMITS.angle.value === 30, 'ray angle -80..80 step 1, default 30');
  ok(M.LIMITS.index.min === 1 && M.LIMITS.index.max === 2.5 && M.LIMITS.index.step === 0.01 && M.LIMITS.index.value === 1.52, 'custom index 1.00..2.50 step 0.01, default 1.52');
  ok(M.AIR === 1 && M.MATERIALS.water.n === 1.333 && M.MATERIALS.acrylic.n === 1.49 && M.MATERIALS.glass.n === 1.52, 'air 1.000, water 1.333, acrylic 1.49, glass 1.52');
  ok(M.LIMITS.maxHits === 30, 'at most 30 interactions per ray');

  // reflection of (1,-1)/sqrt(2) off a horizontal mirror (normal (0,1) or (0,-1)) is (1,1)/sqrt(2)
  for (const n of [{ x: 0, y: 1 }, { x: 0, y: -1 }]) {
    const r = M.reflect({ x: S2, y: -S2 }, n);
    ok(near(r.x, S2, 1e-12) && near(r.y, S2, 1e-12), `reflect((1,-1)/sqrt2, (${n.x},${n.y})) = (1,1)/sqrt2 (got ${r.x}, ${r.y})`);
  }

  // Snell
  const t1 = M.snell(30, 1, 1.52); ok(near(t1, 19.21, 0.01), `air to glass at 30: 19.21 (got ${t1})`);
  const t2 = M.snell(30, 1, 1.333); ok(near(t2, 22.03, 0.005), `air to water at 30: 22.03, asin(0.5 / 1.333) (the spec says 22.02 +/- 0.01; the exact value is 22.0301) (got ${t2})`);
  const t3 = M.snell(40, 1.52, 1); ok(near(t3, 77.7, 0.1), `glass to air at 40: 77.7 (got ${t3})`);
  ok(M.snell(42, 1.52, 1) === null && M.isTir(42, 1.52, 1) === true, 'glass to air at 42 is total internal reflection');
  ok(M.isTir(41, 1.52, 1) === false && M.snell(41, 1.52, 1) !== null, 'glass to air at 41 still leaves');
  const c1 = M.critical(1.52, 1); ok(near(c1, 41.14, 0.01), `glass to air critical angle 41.14 (got ${c1})`);
  const c2 = M.critical(1.333, 1); ok(near(c2, 48.6, 0.05), `water to air critical angle 48.6 (got ${c2})`);
  const c3 = M.critical(2.42, 1); ok(near(c3, 24.4, 0.05), `diamond critical angle 24.4 (got ${c3})`);
  ok(M.critical(1, 1.52) === null && M.critical(1.333, 1.333) === null, 'no critical angle going into an equal or higher index');
  ok(near(M.snell(0, 1, 1.52), 0, 1e-12), 'along the normal: no bending');
  ok(M.snell(30, 1, 1.52) < 30 && M.snell(30, 1.52, 1) > 30, 'into glass it bends toward the normal, out of glass away from it');
  for (const [a, n1, n2] of [[10, 1, 1.52], [55, 1, 1.333], [20, 1.49, 1], [70, 1, 2.42]]) {
    const t = M.snell(a, n1, n2);
    ok(near(n1 * Math.sin(a * Math.PI / 180), n2 * Math.sin(t * Math.PI / 180), 1e-12), `n1 sin i = n2 sin t at ${a}, ${n1} -> ${n2}`);
  }

  // lateral shift: 5 cm, 45 degrees, n = 1.5 -> 1.646 cm
  const sh = M.lateralShift(5, 45, 1.5); ok(near(sh, 1.646, 0.01), `lateral shift 5 cm at 45, n 1.5: 1.646 (got ${sh})`);

  // Fresnel
  const R0 = M.fresnel(0, 1, 1.52); ok(near(R0, 0.0426, 0.0002), `air-glass at normal incidence R = 0.0426 (got ${R0})`);
  ok(near(R0, ((1 - 1.52) / (2.52)) ** 2, 1e-12), 'equal to ((n1 - n2)/(n1 + n2))^2');
  ok(near(M.fresnel(60, 1, 1.52), 0.09248, 0.00001), `air-glass at 60: R = (0.18344 + 0.00153) / 2 = 0.09248 (got ${M.fresnel(60, 1, 1.52)})`);
  ok(M.fresnel(45, 1.52, 1) === 1 && M.fresnel(60, 1.333, 1) === 1, 'past the critical angle R = 1');
  ok(M.fresnel(30, 1, 1.52) > R0 && M.fresnel(80, 1, 1.52) > M.fresnel(30, 1, 1.52), 'R grows toward grazing incidence');
  ok(near(M.fresnel(41, 1.52, 1), M.fresnel(41, 1.52, 1), 0) && M.fresnel(41, 1.52, 1) < 1, 'just below the critical angle R < 1');

  // the ray box's angle: from straight down
  const d30 = M.dirOf(30); ok(near(d30.x, 0.5, 1e-12) && near(d30.y, Math.sqrt(3) / 2, 1e-12), 'angle 30 travels along (sin 30, cos 30), down and to the right');
  ok(near(M.angleOf(M.dirOf(-47)), -47, 1e-9), 'angleOf undoes dirOf');

  // trace: a level mirror hit at 30 reflects at 30 from the normal
  {
    const m = M.mirror({ x: 450, y: 470 }, 360, 0);
    const ray = M.beam({ x: 450 - 0.5 * 300, y: 470 - Math.sqrt(3) / 2 * 300 }, 30, 1, 12);
    const tr = M.trace(ray, [m], { width: 900, height: 600 });
    const h = tr.hits[0];
    ok(tr.hits.length === 1 && h.kind === 'mirror', 'one mirror hit');
    ok(h && near(h.thetaI, 30, 1e-9) && near(h.thetaR, 30, 1e-9) && h.thetaT === null, `mirror at 30: incidence 30, reflection 30 (got ${h && h.thetaI}, ${h && h.thetaR})`);
    ok(h && near(h.point.x, 450, 1e-6) && near(h.point.y, 470, 1e-6), 'the ray meets the mirror where it was aimed');
    ok(h && near(h.normal.x, 0, 1e-12) && near(h.normal.y, -1, 1e-12), 'the normal points back up toward the ray');
    const out = tr.segments[1];
    const od = { x: out.x1 - out.x0, y: out.y1 - out.y0 }, ol = Math.hypot(od.x, od.y);
    ok(near(od.x / ol, 0.5, 1e-9) && near(od.y / ol, -Math.sqrt(3) / 2, 1e-9), 'the reflected ray leaves up and to the right at 30 from the normal');
    // a turned mirror: 20 degrees, ray straight down -> incidence 20 measured from the normal, not 70 from the surface
    const m2 = M.mirror({ x: 450, y: 400 }, 360, 20);
    const tr2 = M.trace([{ x: 450, y: 50, dx: 0, dy: 1 }], [m2], {});
    ok(near(tr2.hits[0].thetaI, 20, 1e-9) && near(tr2.hits[0].thetaR, 20, 1e-9), `a mirror turned 20 degrees, ray straight down: incidence 20 from the normal (got ${tr2.hits[0].thetaI})`);
    const o2 = tr2.segments[1], a2 = M.angleOf({ x: o2.x1 - o2.x0, y: o2.y1 - o2.y0 });
    ok(near(Math.abs(a2), 140, 1e-6), `and the ray turns through 2 x 20 = 40 degrees from straight back up (angle from down ${a2})`);
    // the back of the mirror stops a ray
    const tr3 = M.trace([{ x: 450, y: 590, dx: 0, dy: -1 }], [m], {});
    ok(tr3.hits.length === 1 && tr3.hits[0].kind === 'back' && tr3.segments.length === 1, 'a ray reaching the back of the mirror stops there');
  }

  // trace: through a glass slab, the emergent ray is parallel to the incident one and shifted by t sin(i-r)/cos(r)
  for (const [ang, n] of [[30, 1.52], [45, 1.5], [60, 1.333], [-25, 1.49]]) {
    const sl = M.slab({ x: 450, y: 400 }, 300, 120, 0, n);
    const d = M.dirOf(ang), start = { x: 450 - d.x * 200, y: 340 - d.y * 200 };
    const tr = M.trace([{ x: start.x, y: start.y, dx: d.x, dy: d.y }], [sl], {});
    ok(tr.hits.length === 2, `slab at ${ang}, n ${n}: two hits (got ${tr.hits.length})`);
    const [h1, h2] = tr.hits;
    const want = M.snell(Math.abs(ang), 1, n);
    ok(h1 && near(h1.thetaI, Math.abs(ang), 1e-9) && near(h1.thetaT, want, 1e-9) && h1.n1 === 1 && h1.n2 === n, `slab at ${ang}: in at the top, ${Math.abs(ang)} -> ${want.toFixed(2)} (got ${h1 && h1.thetaT})`);
    ok(h2 && near(h2.thetaI, want, 1e-9) && near(h2.thetaT, Math.abs(ang), 1e-9) && h2.n1 === n && h2.n2 === 1, `slab at ${ang}: out at the bottom, back to ${Math.abs(ang)}`);
    const last = tr.segments[tr.segments.length - 1];
    const ld = { x: last.x1 - last.x0, y: last.y1 - last.y0 }, ll = Math.hypot(ld.x, ld.y);
    ok(near(ld.x / ll, d.x, 1e-9) && near(ld.y / ll, d.y, 1e-9), `slab at ${ang}: the emergent ray is parallel to the incident one`);
    // perpendicular distance between the incident line and the emergent line
    const px = last.x0 - start.x, py = last.y0 - start.y, perp = Math.abs(px * d.y - py * d.x);
    const shift = M.lateralShift(120, Math.abs(ang), n);
    ok(near(perp, shift, 1e-6) && perp > 1, `slab at ${ang}: shifted sideways by ${shift.toFixed(3)} px (got ${perp.toFixed(3)})`);
  }
  // straight down into the slab: no bend, no shift
  {
    const sl = M.slab({ x: 450, y: 400 }, 300, 120, 0, 1.52);
    const tr = M.trace([{ x: 450, y: 50, dx: 0, dy: 1 }], [sl], {});
    ok(tr.hits.length === 2 && near(tr.hits[0].thetaT, 0, 1e-9) && near(tr.segments[2].x1, 450, 1e-9), 'along the normal the ray crosses the slab without bending');
  }
  // total internal reflection through trace: a ray inside glass meeting the top at 45 reflects, nothing leaves
  {
    const sl = M.slab({ x: 450, y: 300 }, 600, 200, 0, 1.52);
    const d = { x: Math.sin(Math.PI / 4), y: -Math.cos(Math.PI / 4) };
    const tr = M.trace([{ x: 300, y: 350, dx: d.x, dy: d.y, n: 1.52 }], [sl], {});
    ok(tr.hits[0] && tr.hits[0].tir === true && tr.hits[0].thetaT === null && near(tr.hits[0].thetaR, 45, 1e-9), 'inside glass at 45 to the top face: total internal reflection, reflection 45');
    const s1 = tr.segments[1];
    ok(s1 && s1.y1 > s1.y0, 'and the ray goes back down into the glass');
  }
  // weak reflections: off by default; on, a weak ray of intensity R
  {
    const sl = M.slab({ x: 450, y: 400 }, 300, 120, 0, 1.52);
    const r = [{ x: 450, y: 100, dx: 0, dy: 1 }];
    ok(M.trace(r, [sl], {}).segments.every(s => s.kind === 'main'), 'no weak reflections unless asked');
    const tw = M.trace(r, [sl], { weak: true });
    const weak = tw.segments.filter(s => s.kind === 'weak');
    ok(weak.length >= 1 && near(weak[0].intensity, R0, 1e-9), `with weak reflections on, the first weak ray carries R = ${R0.toFixed(4)}`);
  }

  // the periscope: two mirrors at 45 degrees; the exit ray is parallel to the entry ray and displaced
  {
    const top = M.mirror({ x: 300, y: 100 }, 120, -135), bottom = M.mirror({ x: 300, y: 400 }, 120, 45);
    const tr = M.trace([{ x: 50, y: 100, dx: 1, dy: 0 }], [top, bottom], {});
    ok(tr.hits.length === 2 && tr.hits.every(h => h.kind === 'mirror' && near(h.thetaI, 45, 1e-9)), 'the periscope: two mirror hits, each at 45 from the normal');
    const last = tr.segments[tr.segments.length - 1];
    const ld = { x: last.x1 - last.x0, y: last.y1 - last.y0 }, ll = Math.hypot(ld.x, ld.y);
    ok(near(ld.x / ll, 1, 1e-9) && near(ld.y / ll, 0, 1e-9), 'the exit ray is parallel to the entry ray');
    ok(near(last.y0, 400, 1e-6) && near(last.y0 - 100, 300, 1e-6), 'and displaced by the 300 px between the mirrors');
  }

  // S20 part 3: a ray that starts INSIDE a block starts in the block's index (the part 2 verifier found a ray box put inside
  // a block read n1 = n2 = 1.00 and "goes straight on"); one that starts outside starts in air
  {
    const sl = M.slab({ x: 450, y: 400 }, 300, 120, 0, 1.52);
    const t = M.trace(M.beam({ x: 450, y: 390 }, 30, 1, 12), [sl], {});
    const h = t.hits[0];
    ok(h && h.n1 === 1.52 && h.n2 === 1 && near(h.thetaI, 30, 1e-9) && near(h.thetaT, M.snell(30, 1.52, 1), 1e-9) && near(h.thetaT, 49.46, 0.01),
      `a ray box inside a glass slab: glass to air, 30 in, ${h && h.thetaT} out (49.46)`);
    ok(t.segments[0].n === 1.52, 'and its first segment is in the glass');
    ok(M.behaviour(h) === 'Bends away from the normal', 'and it bends away from the normal');
    const t42 = M.trace(M.beam({ x: 450, y: 390 }, 42, 1, 12), [sl], {});
    ok(t42.hits[0] && t42.hits[0].tir === true, 'inside the slab at 42 degrees: total internal reflection');
    const tOut = M.trace(M.beam({ x: 450, y: 100 }, 30, 1, 12), [sl], {});
    ok(tOut.hits[0].n1 === 1 && tOut.hits[0].n2 === 1.52, 'a ray box outside starts in air');
    const se = M.semicircle({ x: 450, y: 430 }, 170, 0, 1.333);
    const ts = M.trace(M.beam({ x: 450, y: 350 }, 20, 1, 12), [se], {});
    ok(ts.hits[0] && ts.hits[0].n1 === 1.333 && ts.hits[0].face === 'flat' && near(ts.hits[0].thetaT, M.snell(20, 1.333, 1), 1e-9), 'inside the water semicircle: water to air at the flat face');
    ok(M.mediumAt({ x: 450, y: 440 }, [se]) === 1, 'just below the flat face is air');
    ok(M.mediumAt({ x: 450, y: 250 }, [se]) === 1, 'beyond the dome is air');
    const pr = M.prism({ x: 450, y: 350 }, 280, 0, 1.49);
    ok(M.mediumAt({ x: 450, y: 350 }, [pr]) === 1.49 && M.mediumAt({ x: 300, y: 250 }, [pr]) === 1, 'the prism: its centroid in acrylic, a corner of the stage in air');
    ok(M.trace([{ x: 450, y: 390, dx: 0, dy: 1, n: 1 }], [sl], {}).hits[0].n1 === 1, 'a ray that gives its own n keeps it');
  }

  // weak reflections share the light: at each crossing the main ray keeps 1 - R and the weak ray carries R
  {
    const sl = M.slab({ x: 450, y: 400 }, 300, 120, 0, 1.52);
    const tw = M.trace(M.beam({ x: 350, y: 100 }, 30, 1, 12), [sl], { weak: true });
    const main = tw.segments.filter(s => s.kind === 'main'), weak = tw.segments.filter(s => s.kind === 'weak');
    const R1 = M.fresnel(30, 1, 1.52), R2 = M.fresnel(M.snell(30, 1, 1.52), 1.52, 1);
    ok(near(main[1].intensity, 1 - R1, 1e-9) && near(main[2].intensity, (1 - R1) * (1 - R2), 1e-9), 'the main ray keeps 1 - R at each face');
    ok(near(weak[0].intensity, R1, 1e-9), 'the first weak ray off the top face carries R');
    const w0 = weak[0], wd = { x: w0.x1 - w0.x0, y: w0.y1 - w0.y0 }, wl = Math.hypot(wd.x, wd.y);
    ok(wd.y < 0 && near(M.incidence({ x: wd.x / wl, y: wd.y / wl }, { x: 0, y: -1 }), 30, 1e-9), 'and leaves the top face 30 degrees from the normal, like a mirror');
    ok(tw.hits.every(h => !h.weak), 'hits are only ever the main ray\'s');
    ok(near(M.fresnel(30, 1, 1.52), 0.0441, 0.0002), `air-glass at 30 degrees R = (0.0612 + 0.0271) / 2 = 0.0441 (got ${M.fresnel(30, 1, 1.52)})`);
  }

  // the page's periscope: a ray going straight down meets a mirror turned 45 degrees, crosses to one turned -135, and
  // leaves straight down again, 320 px along
  {
    const a = M.mirror({ x: 290, y: 300 }, 150, 45), b = M.mirror({ x: 610, y: 300 }, 150, -135);
    const tr = M.trace([{ x: 290, y: 80, dx: 0, dy: 1 }], [a, b], {});
    ok(tr.hits.length === 2 && tr.hits.every(h => h.kind === 'mirror' && near(h.thetaI, 45, 1e-9)), 'the page\'s periscope: two mirror hits at 45 from the normal');
    const last = tr.segments[tr.segments.length - 1];
    ok(near(last.x0, 610, 1e-6) && near(last.x1, 610, 1e-6) && last.y1 > last.y0, 'it leaves straight down, 320 px to the side of where it came in');
  }

  // the 30-interaction cap between two parallel mirrors
  {
    const a = M.mirror({ x: 450, y: 100 }, 800, 180), b = M.mirror({ x: 450, y: 200 }, 800, 0);
    const tr = M.trace([{ x: 450, y: 150, dx: 0, dy: 1 }], [a, b], {});
    ok(tr.hits.length === 30 && tr.capped.length === 1 && tr.capped[0] === 0, `two parallel mirrors: the ray stops after 30 interactions (hits ${tr.hits.length}, capped ${JSON.stringify(tr.capped)})`);
    ok(tr.segments.length === 31, 'and draws 31 segments');
    const t5 = M.trace([{ x: 300, y: 150, dx: 0.2, dy: 1 }], [a, b], { maxHits: 5 });
    ok(t5.hits.length === 5, 'maxHits can lower the cap');
  }

  // words
  ok(M.nText(1.333) === '1.333' && M.nText(1.52) === '1.52' && M.nText(1) === '1.00' && M.nText(2.4) === '2.40', 'indices: 1.333, 1.52, 1.00, 2.40');
  ok(M.degText(19.2046) === '19.2°' && M.degText(30) === '30.0°', 'angles to one decimal');
  const hIn = { kind: 'refract', thetaI: 30, thetaT: 19.2, n1: 1, n2: 1.52, tir: false };
  const hOut = { kind: 'refract', thetaI: 19.2, thetaT: 30, n1: 1.52, n2: 1, tir: false };
  ok(M.behaviour(hIn) === 'Bends toward the normal' && M.behaviour(hOut) === 'Bends away from the normal', 'toward going in, away coming out');
  ok(M.behaviour({ kind: 'tir', tir: true, thetaI: 45, n1: 1.52, n2: 1 }) === 'Total internal reflection', 'the TIR words');
  ok(M.hitWords(hIn, 'glass') === 'From air to glass: angle of incidence 30.0 degrees. Angle of refraction 19.2 degrees. Bends toward the normal.', 'the sentence for air to glass');
  ok(M.hitWords({ kind: 'mirror', thetaI: 30, thetaR: 30 }) === 'The ray arrives at the mirror 30.0 degrees from the normal and reflects 30.0 degrees from the normal on the other side.', 'the sentence for a mirror hit names the normal');
  return bad;
}

let failed = 0;
const base = check(load());
if (base.length) { failed++; console.log('FAIL the model:'); base.forEach(b => console.log('  ' + b)); }
else console.log('ok   the model: every number the spec names');

// mutants: each must fail
const MUTANTS = [
  ['Snell with n2/n1 for n1/n2 (the spec\'s first)', s => s.replace('var s = n1 * Math.sin(rad(thetaI)) / n2;', 'var s = n2 * Math.sin(rad(thetaI)) / n1;')],
  ['the angle measured from the surface, not the normal (the spec\'s second)', s => s.replace('return deg(Math.acos(Math.min(1, c)));', 'return 90 - deg(Math.acos(Math.min(1, c)));')],
  ['reflection without the factor 2', s => s.replace('var k = 2 * dot(d, n);', 'var k = dot(d, n);')],
  ['the critical angle as asin(n1/n2)', s => s.replace('return deg(Math.asin(n2 / n1));', 'return deg(Math.asin(Math.min(1, n1 / n2)));')],
  ['refraction vector with eta = n2/n1', s => s.replace('var eta = n1 / n2, ci', 'var eta = n2 / n1, ci')],
  ['Fresnel rs with its cosines swapped', s => s.replace('var rs = (n1 * ci - n2 * ct) / (n1 * ci + n2 * ct);', 'var rs = (n1 * ct - n2 * ci) / (n1 * ct + n2 * ci);')],
  ['Fresnel without the half', s => s.replace('return (rs * rs + rp * rp) / 2;', 'return (rs * rs + rp * rp);')],
  ['lateral shift with sin(i + r)', s => s.replace('return t * Math.sin(rad(i - r)) / Math.cos(rad(r));', 'return t * Math.sin(rad(i + r)) / Math.cos(rad(r));')],
  ['leaving a block into the block\'s own index', s => s.replace('var n1 = R.n, n2 = facing ? e2.n : ambient;', 'var n1 = R.n, n2 = e2.n;')],
  ['the cap off by one (31 interactions)', s => s.replace('if (R.count >= maxHits)', 'if (R.count > maxHits)')],
  ['a mirror reflecting from its back too', s => s.replace("if (!facing) { hit.kind = 'back';", "if (false) { hit.kind = 'back';")],
  ['the ray box angle from the horizontal', s => s.replace('return { x: Math.sin(a), y: Math.cos(a) }; }', 'return { x: Math.cos(a), y: Math.sin(a) }; }')],
  ['a ray box inside a block starting in air (the part 2 verifier\'s bug)', s => s.replace('n: r.n || mediumAt(r, scene, ambient),', 'n: r.n || ambient,')],
  ['the semicircle\'s inside on the wrong side of its flat face', s => s.replace('x * up.x + y * up.y > 1e-9;', 'x * up.x + y * up.y < -1e-9;')],
  ['a weak reflection that takes no light from the main ray', s => s.replace('if (opts.weak) R.I = R.I * (1 - Rf);', '')],
  ['TIR words swapped for bending', s => s.replace("return hit.n2 > hit.n1 ? 'Bends toward the normal' : 'Bends away from the normal';", "return hit.n2 > hit.n1 ? 'Bends away from the normal' : 'Bends toward the normal';")]
];
for (const [name, fn] of MUTANTS) {
  let res;
  try { res = check(load(fn)); } catch (e) { res = ['threw: ' + e.message]; }
  if (res.length) console.log(`ok   mutant fails: ${name} (${res.length}: ${res[0].slice(0, 90)})`);
  else { failed++; console.log(`FAIL mutant survives: ${name}`); }
}
console.log(failed ? `rb-model: ${failed} FAILED` : `rb-model: the model and ${MUTANTS.length} mutants, all as they should be`);
process.exit(failed ? 1 : 0);
