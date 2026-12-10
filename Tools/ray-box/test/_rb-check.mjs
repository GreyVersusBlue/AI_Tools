// _rb-check.mjs — an independent ray tracer for 148 Light & Mirrors' blocks (S20 part 2, AI-279), written apart from
// Tools/ray-box/rb-model.js so the two can be compared: it shares no code with the model, builds the prism's corners
// and the semicircle's faces from their definitions, intersects rays with lines and with the circle itself, and
// applies the laws in their textbook form (angles from the normal, Snell n1 sin i = n2 sin t, total internal
// reflection when sin t would pass 1, critical angle asin(n2 / n1), reflection r = d - 2 (d . n) n). Used by
// rb-shapes.test.mjs (pure) and smoke-ray-box.mjs (the page). Not a suite by itself (the leading underscore).

const D = 180 / Math.PI;
const dot = (a, b) => a.x * b.x + a.y * b.y;
const len = v => Math.hypot(v.x, v.y);
const nrm = v => { const l = len(v); return { x: v.x / l, y: v.y / l }; };
const rot = (p, c, deg) => {
  const a = deg / D, cs = Math.cos(a), sn = Math.sin(a), x = p.x - c.x, y = p.y - c.y;
  return { x: c.x + x * cs - y * sn, y: c.y + x * sn + y * cs };
};

/* the faces of a shape, each a line segment with its outward normal, or the arc */
export function faces(shape) {
  const { c, angle } = shape;
  if (shape.kind === 'prism') {
    // an equilateral triangle: corners on a circle of radius side / sqrt(3) round the centroid, point up at angle 0
    const R = shape.side / Math.sqrt(3);
    const P = [-90, 30, 150].map(a => ({ x: c.x + R * Math.cos((a + angle) / D), y: c.y + R * Math.sin((a + angle) / D) }));
    return P.map((a, i) => {
      const b = P[(i + 1) % 3], mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
      return { type: 'line', a, b, out: nrm({ x: mid.x - c.x, y: mid.y - c.y }), name: 'face' };
    });
  }
  // the semicircle: the dome is the half of the circle on the side of `up`, the flat face is the diameter square to up
  const up = rot({ x: 0, y: -1 }, { x: 0, y: 0 }, angle);
  const side = { x: -up.y, y: up.x };
  return [
    { type: 'line', a: { x: c.x - side.x * shape.r, y: c.y - side.y * shape.r }, b: { x: c.x + side.x * shape.r, y: c.y + side.y * shape.r }, out: { x: -up.x, y: -up.y }, name: 'flat' },
    { type: 'arc', c, r: shape.r, up, name: 'curved' }
  ];
}

function cross(p, d, f) {
  if (f.type === 'line') {
    // p + s d = a + u (b - a)
    const e = { x: f.b.x - f.a.x, y: f.b.y - f.a.y }, w = { x: f.a.x - p.x, y: f.a.y - p.y };
    const det = d.x * -e.y - d.y * -e.x;
    if (Math.abs(det) < 1e-12) return null;
    const s = (w.x * -e.y - w.y * -e.x) / det, u = (d.x * w.y - d.y * w.x) / det;
    if (s < 1e-6 || u < -1e-9 || u > 1 + 1e-9) return null;
    return { s, normal: f.out };
  }
  // |p + s d - c|^2 = r^2
  const m = { x: p.x - f.c.x, y: p.y - f.c.y };
  const B = 2 * dot(m, d), C = dot(m, m) - f.r * f.r, disc = B * B - 4 * C;
  if (disc < 0) return null;
  const roots = [(-B - Math.sqrt(disc)) / 2, (-B + Math.sqrt(disc)) / 2].sort((x, y) => x - y);
  for (const s of roots) {
    if (s < 1e-6) continue;
    const q = { x: m.x + d.x * s, y: m.y + d.y * s };
    if (dot(q, f.up) < -1e-7) continue;
    return { s, normal: { x: q.x / f.r, y: q.y / f.r } };
  }
  return null;
}

/* follow one ray { x, y, dx, dy } through one shape of index n in air; returns its hits, as the page reads them */
export function follow(ray, shape, n, maxHits = 30) {
  const fs = faces(shape);
  let p = { x: ray.x, y: ray.y }, d = nrm({ x: ray.dx, y: ray.dy }), inside = false;
  const hits = [];
  for (let k = 0; k < maxHits; k++) {
    let best = null;
    for (const f of fs) { const h = cross(p, d, f); if (h && (!best || h.s < best.s)) best = { ...h, f }; }
    if (!best) break;
    const q = { x: p.x + d.x * best.s, y: p.y + d.y * best.s };
    const toward = dot(d, best.normal) < 0 ? best.normal : { x: -best.normal.x, y: -best.normal.y };
    const cosI = Math.min(1, -dot(d, toward));
    const i = Math.acos(cosI) * D;
    const n1 = inside ? n : 1, n2 = inside ? 1 : n;
    const sinT = n1 / n2 * Math.sin(i / D);
    const crit = n1 > n2 ? Math.asin(n2 / n1) * D : null;
    if (sinT > 1) {
      // total internal reflection
      const k2 = 2 * dot(d, toward);
      hits.push({ point: q, i, t: null, tir: true, n1, n2, crit, face: best.f.name });
      d = nrm({ x: d.x - k2 * toward.x, y: d.y - k2 * toward.y });
    } else {
      const t = Math.asin(sinT) * D;
      hits.push({ point: q, i, t, tir: false, n1, n2, crit, face: best.f.name });
      // the new direction: t from the normal on the far side, in the plane of d and the normal
      const tang = { x: d.x + cosI * toward.x, y: d.y + cosI * toward.y }, tl = len(tang);
      const tu = tl < 1e-12 ? { x: 0, y: 0 } : { x: tang.x / tl, y: tang.y / tl };
      d = nrm({ x: -toward.x * Math.cos(t / D) + tu.x * Math.sin(t / D), y: -toward.y * Math.cos(t / D) + tu.y * Math.sin(t / D) });
      inside = !inside;
    }
    p = q;
  }
  return hits;
}

/* the page's rounding: one decimal, half up */
export const one = v => (Math.round(v * 10) / 10).toFixed(1);
/* true when v is so near a rounding boundary that two correct computations could print different digits */
export const onEdge = v => Math.abs(v * 10 - Math.floor(v * 10) - 0.5) < 1e-6;
