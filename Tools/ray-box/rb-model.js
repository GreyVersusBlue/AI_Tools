/* rb-model.js — RayModel, the optics of 148 Light & Mirrors (improvement list S20). Pure 2-D geometry: no DOM, no
   storage, no randomness. The page (Tools/148-light-and-mirrors.html) draws what trace() returns and says what the
   *Words functions return; Tools/ray-box/test/rb-model.test.mjs holds every number the spec names.

   COORDINATES are the stage's: x to the right, y DOWN, in logical px (the stage is 900 by 600). A direction is a unit
   vector { x, y }. The ray box's angle is measured from STRAIGHT DOWN, positive leaning right, so a ray at angle a
   travels along (sin a, cos a): for a level mirror or a level block face, whose normal is vertical, the ray box's
   angle is the angle of incidence.

   EVERY ANGLE IS MEASURED FROM THE NORMAL (the line at right angles to the surface at the hit), never from the
   surface. Law of reflection: r = d - 2 (d . n) n, so thetaR = thetaI. Snell's law: n1 sin(thetaI) = n2 sin(thetaT).
   Total internal reflection when n1 sin(thetaI) > n2 (only possible going into a lower index); the critical angle is
   asin(n2 / n1). Unpolarized Fresnel for the weak reflection: R = (rs^2 + rp^2) / 2 with
   rs = (n1 cos i - n2 cos t) / (n1 cos i + n2 cos t), rp = (n2 cos i - n1 cos t) / (n2 cos i + n1 cos t); R = 1 past
   the critical angle. One colour only: dispersion (a prism splitting white light) is not modelled.

   A SCENE is a list of objects:
     { kind: 'mirror', a: {x,y}, b: {x,y}, front: {x,y} }   a plane mirror; `front` is the unit normal on its shiny
                                                             side. A ray reaching its back (the hatched side) stops.
     { kind: 'block', poly: [{x,y}, ...], n }                a transparent block of refractive index n, a closed
                                                             polygon; blocks must not overlap. Outside every block is
                                                             air (opts.ambient, default 1.000).
     { kind: 'block', shape: 'semicircle', c, r, angle, n }  a D-shaped block (semicircle(), S20 part 2): a TRUE arc of
                                                             radius r round c, not a polygon, so a ray aimed at c crosses
                                                             the curved face exactly along its normal, and the flat face
                                                             (a diameter through c) below it at angle 0.
   prism() makes the 60-degree prism, an equilateral triangle (a polygon block). outline(obj) gives any object's outline
   as points (the semicircle's arc sampled finely), for drawing and for the suites; trace() never uses it.
   trace(rays, scene, opts) follows each ray { x, y, dx, dy } (starting in the block that contains its start point, or
   in the air: mediumAt(), unless the ray gives its own n) for at most opts.maxHits (30) interactions and returns
     { segments: [{ x0, y0, x1, y1, intensity, kind, ray, n }], hits: [{ ray, index, point, normal, thetaI, thetaR,
       thetaT, n1, n2, tir, kind, object }], capped: [ray indices that hit the cap] }
   A segment's kind is 'main' (the ray itself) or 'weak' (a weak partial reflection, only when opts.weak). A hit's
   normal points back into the side the ray came from; its angles are in DEGREES; thetaT is null for a mirror and for
   total internal reflection. */
(function (root) {
  'use strict';

  var AIR = 1.000;
  /* the spec's indices; a custom block takes 1.00 to 2.50 in steps of 0.01 */
  var MATERIALS = {
    glass: { n: 1.52, label: 'Glass' },
    acrylic: { n: 1.49, label: 'Acrylic' },
    water: { n: 1.333, label: 'Water' },
    custom: { n: null, label: 'Custom' }
  };
  var LIMITS = {
    angle: { min: -80, max: 80, step: 1, value: 30 },
    index: { min: 1.00, max: 2.50, step: 0.01, value: 1.52 },
    rays: [1, 3, 5],
    maxHits: 30
  };
  var EPS = 1e-7;
  var DEG = 180 / Math.PI;

  function rad(deg) { return deg / DEG; }
  function deg(r) { return r * DEG; }
  function dot(a, b) { return a.x * b.x + a.y * b.y; }
  function unit(v) { var l = Math.hypot(v.x, v.y); return { x: v.x / l, y: v.y / l }; }

  /* the direction of a ray at `angle` degrees from straight down, positive leaning right */
  function dirOf(angle) { var a = rad(angle); return { x: Math.sin(a), y: Math.cos(a) }; }
  /* and back: the angle from straight down of a direction */
  function angleOf(d) { return deg(Math.atan2(d.x, d.y)); }

  /* law of reflection: r = d - 2 (d . n) n (n a unit normal, either side) */
  function reflect(d, n) {
    var k = 2 * dot(d, n);
    return { x: d.x - k * n.x, y: d.y - k * n.y };
  }
  /* the angle (degrees) between a ray's direction and the normal, from the NORMAL: 0 is straight in */
  function incidence(d, n) {
    var c = Math.abs(dot(unit(d), unit(n)));
    return deg(Math.acos(Math.min(1, c)));
  }
  /* Snell's law: thetaT (degrees) for thetaI (degrees) from n1 into n2, or null past the critical angle */
  function snell(thetaI, n1, n2) {
    var s = n1 * Math.sin(rad(thetaI)) / n2;
    if (s > 1 + 1e-12) return null;
    return deg(Math.asin(Math.min(1, s)));
  }
  /* the critical angle (degrees) going from n1 into n2, or null when n1 <= n2 (there is none) */
  function critical(n1, n2) {
    if (!(n1 > n2)) return null;
    return deg(Math.asin(n2 / n1));
  }
  function isTir(thetaI, n1, n2) { return n1 * Math.sin(rad(thetaI)) > n2 + 1e-12; }
  /* the share of the light reflected at the boundary, unpolarized Fresnel; 1 past the critical angle */
  function fresnel(thetaI, n1, n2) {
    var t = snell(thetaI, n1, n2);
    if (t === null) return 1;
    var ci = Math.cos(rad(thetaI)), ct = Math.cos(rad(t));
    var rs = (n1 * ci - n2 * ct) / (n1 * ci + n2 * ct);
    var rp = (n2 * ci - n1 * ct) / (n2 * ci + n1 * ct);
    return (rs * rs + rp * rp) / 2;
  }
  /* the sideways shift of a ray through a parallel-sided slab of thickness t at incidence i (degrees), index n in air:
     t sin(i - r) / cos(r) */
  function lateralShift(t, i, n, nOut) {
    var r = snell(i, nOut || AIR, n);
    return t * Math.sin(rad(i - r)) / Math.cos(rad(r));
  }
  /* refraction as vectors: d the unit direction, nI the unit normal facing the incoming ray (d . nI < 0) */
  function refractDir(d, nI, n1, n2) {
    var eta = n1 / n2, ci = -dot(d, nI);
    var k = 1 - eta * eta * (1 - ci * ci);
    if (k < 0) return null;
    var a = eta * ci - Math.sqrt(k);
    return unit({ x: eta * d.x + a * nI.x, y: eta * d.y + a * nI.y });
  }

  /* ── geometry of the scene ── */
  function signedArea(poly) {
    var s = 0;
    for (var i = 0; i < poly.length; i++) { var p = poly[i], q = poly[(i + 1) % poly.length]; s += p.x * q.y - q.x * p.y; }
    return s / 2;
  }
  /* the edges of every object, each with its outward (or, for a mirror, front) unit normal */
  function edgesOf(scene) {
    var edges = [];
    scene.forEach(function (o, oi) {
      if (o.kind === 'mirror') {
        edges.push({ a: o.a, b: o.b, normal: unit(o.front), obj: oi, mirror: true });
      } else if (o.kind === 'block' && o.shape === 'semicircle') {
        /* the flat face, a diameter through c (outward: away from the dome), and the curved face, a true arc whose
           outward normal at a point q is (q - c) / r; the arc is the half of the circle on the dome's side */
        var up = rotate({ x: 0, y: -1 }, { x: 0, y: 0 }, o.angle);
        var fa = rotate({ x: o.c.x - o.r, y: o.c.y }, o.c, o.angle), fb = rotate({ x: o.c.x + o.r, y: o.c.y }, o.c, o.angle);
        edges.push({ a: fa, b: fb, normal: { x: -up.x, y: -up.y }, obj: oi, n: o.n, face: 'flat' });
        edges.push({ arc: { c: o.c, r: o.r, up: up }, obj: oi, n: o.n, face: 'curved' });
      } else if (o.kind === 'block') {
        var ccw = signedArea(o.poly) > 0;
        for (var i = 0; i < o.poly.length; i++) {
          var a = o.poly[i], b = o.poly[(i + 1) % o.poly.length];
          var ex = b.x - a.x, ey = b.y - a.y;
          /* in y-down coordinates a positive signed area runs clockwise on screen; the outward normal of edge a->b
             is (ey, -ex) for that winding and (-ey, ex) for the other */
          var nrm = ccw ? { x: ey, y: -ex } : { x: -ey, y: ex };
          edges.push({ a: a, b: b, normal: unit(nrm), obj: oi, n: o.n });
        }
      }
    });
    return edges;
  }
  /* where the ray p + s d first crosses segment a-b (s > EPS), or null */
  function hitSegment(p, d, a, b) {
    var ex = b.x - a.x, ey = b.y - a.y;
    var den = d.x * ey - d.y * ex;
    if (Math.abs(den) < 1e-12) return null;
    var wx = a.x - p.x, wy = a.y - p.y;
    var s = (wx * ey - wy * ex) / den;
    var u = (wx * d.y - wy * d.x) / den;
    if (s <= EPS || u < -1e-9 || u > 1 + 1e-9) return null;
    return { s: s, u: u };
  }
  /* where the ray p + s d first crosses the arc (s > EPS), with the outward normal there, or null. The arc is the half
     of the circle |q - c| = r with (q - c) . up >= 0 (the ends, on the diameter, belong to both faces) */
  function hitArc(p, d, arc) {
    var fx = p.x - arc.c.x, fy = p.y - arc.c.y;
    var b = fx * d.x + fy * d.y, cc = fx * fx + fy * fy - arc.r * arc.r;
    var disc = b * b - cc;
    if (disc < 0) return null;
    var sq = Math.sqrt(disc), roots = [-b - sq, -b + sq];
    for (var i = 0; i < 2; i++) {
      var s = roots[i];
      if (s <= EPS) continue;
      var qx = fx + d.x * s, qy = fy + d.y * s;
      if (qx * arc.up.x + qy * arc.up.y < -1e-9 * arc.r) continue;
      return { s: s, normal: { x: qx / arc.r, y: qy / arc.r } };
    }
    return null;
  }
  /* how far the ray p + s d runs before it leaves the box [0, w] x [0, h] */
  function exitBox(p, d, w, h) {
    var best = Infinity;
    if (d.x > 1e-12) best = Math.min(best, (w - p.x) / d.x);
    if (d.x < -1e-12) best = Math.min(best, -p.x / d.x);
    if (d.y > 1e-12) best = Math.min(best, (h - p.y) / d.y);
    if (d.y < -1e-12) best = Math.min(best, -p.y / d.y);
    return Math.max(0, best);
  }

  /* is point p inside the block o (on its edge counts as outside)? A polygon by crossings; the semicircle is the points
     within r of c on the dome's side of the diameter */
  function inside(o, p) {
    if (!o || o.kind !== 'block') return false;
    if (o.shape === 'semicircle') {
      var up = rotate({ x: 0, y: -1 }, { x: 0, y: 0 }, o.angle), x = p.x - o.c.x, y = p.y - o.c.y;
      return x * x + y * y < o.r * o.r - 1e-9 && x * up.x + y * up.y > 1e-9;
    }
    var poly = o.poly, inn = false;
    for (var i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      var a = poly[i], b = poly[j];
      if ((a.y > p.y) !== (b.y > p.y) && p.x < (b.x - a.x) * (p.y - a.y) / (b.y - a.y) + a.x) inn = !inn;
    }
    return inn;
  }
  /* the refractive index at point p: the block containing it, or the air round them (S20 part 3: a ray box put inside
     a block starts its rays in the block, so they leave it bending, not "going straight on" at n1 = n2 = 1) */
  function mediumAt(p, scene, ambient) {
    for (var i = 0; i < scene.length; i++) if (inside(scene[i], p)) return scene[i].n;
    return ambient || AIR;
  }

  /* ── trace ── */
  function trace(rays, scene, opts) {
    opts = opts || {};
    var maxHits = opts.maxHits || LIMITS.maxHits;
    var ambient = opts.ambient || AIR;
    var w = opts.width || 900, h = opts.height || 600;
    var minI = opts.minIntensity || 0.01;
    var edges = edgesOf(scene);
    var segments = [], hits = [], capped = [];

    /* a queue of rays still to follow: the rays given, then any weak reflections they spawn */
    var queue = rays.map(function (r, i) {
      return { p: { x: r.x, y: r.y }, d: unit({ x: r.dx, y: r.dy }), I: r.intensity == null ? 1 : r.intensity,
        n: r.n || mediumAt(r, scene, ambient), ray: i, kind: 'main', count: 0 };
    });
    var spawned = 0;
    while (queue.length) {
      var R = queue.shift();
      while (true) {
        var best = null;
        for (var k = 0; k < edges.length; k++) {
          var e = edges[k], c = e.arc ? hitArc(R.p, R.d, e.arc) : hitSegment(R.p, R.d, e.a, e.b);
          if (c && (!best || c.s < best.s - 1e-9)) best = { s: c.s, e: e, normal: c.normal || e.normal };
        }
        if (!best) {
          var s = exitBox(R.p, R.d, w, h);
          segments.push({ x0: R.p.x, y0: R.p.y, x1: R.p.x + R.d.x * s, y1: R.p.y + R.d.y * s, intensity: R.I, kind: R.kind, ray: R.ray, n: R.n });
          break;
        }
        var q = { x: R.p.x + R.d.x * best.s, y: R.p.y + R.d.y * best.s };
        segments.push({ x0: R.p.x, y0: R.p.y, x1: q.x, y1: q.y, intensity: R.I, kind: R.kind, ray: R.ray, n: R.n });
        if (R.count >= maxHits) { if (R.kind === 'main' && capped.indexOf(R.ray) < 0) capped.push(R.ray); break; }
        R.count++;
        var e2 = best.e;
        /* the normal facing the incoming ray */
        var en = best.normal;
        var facing = dot(R.d, en) < 0;
        var nI = facing ? en : { x: -en.x, y: -en.y };
        var thetaI = incidence(R.d, nI);
        var hit = { ray: R.ray, index: 0, point: q, normal: nI, thetaI: thetaI, thetaR: thetaI, thetaT: null,
          n1: R.n, n2: R.n, tir: false, kind: 'mirror', object: e2.obj, weak: R.kind === 'weak', face: e2.face || null };
        if (e2.mirror) {
          if (!facing) { hit.kind = 'back'; hit.thetaR = null; if (R.kind === 'main') { hit.index = countHits(hits, R.ray); hits.push(hit); } break; }
          if (R.kind === 'main') { hit.index = countHits(hits, R.ray); hits.push(hit); }
          R.p = q; R.d = unit(reflect(R.d, nI));
          continue;
        }
        /* a block's edge: entering it (against its outward normal) or leaving it */
        var n1 = R.n, n2 = facing ? e2.n : ambient;
        hit.n1 = n1; hit.n2 = n2; hit.kind = 'refract';
        var t = snell(thetaI, n1, n2);
        var refl = unit(reflect(R.d, nI));
        if (t === null) {
          hit.tir = true; hit.kind = 'tir';
          if (R.kind === 'main') { hit.index = countHits(hits, R.ray); hits.push(hit); }
          R.p = q; R.d = refl;
          continue;
        }
        hit.thetaT = t;
        if (R.kind === 'main') { hit.index = countHits(hits, R.ray); hits.push(hit); }
        var Rf = fresnel(thetaI, n1, n2);
        if (opts.weak && R.I * Rf >= minI && spawned < 200) {
          spawned++;
          queue.push({ p: q, d: refl, I: R.I * Rf, n: n1, ray: R.ray, kind: 'weak', count: R.count });
        }
        if (opts.weak) R.I = R.I * (1 - Rf);
        R.p = q; R.d = refractDir(R.d, nI, n1, n2); R.n = n2;
      }
    }
    return { segments: segments, hits: hits, capped: capped };
  }
  function countHits(hits, ray) { var c = 0; for (var i = 0; i < hits.length; i++) if (hits[i].ray === ray) c++; return c; }

  /* ── the objects the page places ── */
  function rotate(p, c, angle) {
    var a = rad(angle), cs = Math.cos(a), sn = Math.sin(a), x = p.x - c.x, y = p.y - c.y;
    return { x: c.x + x * cs - y * sn, y: c.y + x * sn + y * cs };
  }
  /* a plane mirror of length len centred on c, turned `angle` degrees clockwise on screen from level; at angle 0 its
     shiny side faces up */
  function mirror(c, len, angle) {
    var a = rotate({ x: c.x - len / 2, y: c.y }, c, angle), b = rotate({ x: c.x + len / 2, y: c.y }, c, angle);
    var f = rotate({ x: c.x, y: c.y - 1 }, c, angle);
    return { kind: 'mirror', a: a, b: b, front: { x: f.x - c.x, y: f.y - c.y }, c: c, len: len, angle: angle };
  }
  /* a rectangular slab w by h centred on c, turned `angle` degrees */
  function slab(c, w, h, angle, n) {
    var pts = [{ x: c.x - w / 2, y: c.y - h / 2 }, { x: c.x + w / 2, y: c.y - h / 2 }, { x: c.x + w / 2, y: c.y + h / 2 }, { x: c.x - w / 2, y: c.y + h / 2 }]
      .map(function (p) { return rotate(p, c, angle); });
    return { kind: 'block', poly: pts, n: n, c: c, w: w, h: h, angle: angle };
  }
  /* the 60-degree prism: an equilateral triangle of side `side`, centred on its centroid c, turned `angle` degrees
     clockwise on screen; at angle 0 its point is up and its base level */
  function prism(c, side, angle, n) {
    var R = side / Math.sqrt(3), pts = [];
    for (var i = 0; i < 3; i++) pts.push(rotate({ x: c.x, y: c.y - R }, c, angle + i * 120));
    return { kind: 'block', poly: pts, n: n, c: c, side: side, angle: angle, shape: 'prism' };
  }
  /* the semicircular (D-shaped) block: radius r round c, the centre of its flat face, turned `angle` degrees clockwise
     on screen; at angle 0 the flat face is level along the bottom and the curved face is above it */
  function semicircle(c, r, angle, n) {
    return { kind: 'block', shape: 'semicircle', c: c, r: r, angle: angle, n: n };
  }
  /* any object's outline, as points: the mirror's two ends, a polygon's corners, the semicircle's diameter ends and its
     arc sampled every `step` degrees (default 2) */
  function outline(o, step) {
    if (o.kind === 'mirror') return [o.a, o.b];
    if (o.shape !== 'semicircle') return o.poly.slice();
    var pts = [], st = step || 2;
    for (var a = 180; a <= 360 + 1e-9; a += st) {
      pts.push(rotate({ x: o.c.x + o.r * Math.cos(rad(a)), y: o.c.y + o.r * Math.sin(rad(a)) }, o.c, o.angle));
    }
    return pts;
  }
  /* the parallel rays of a ray box: count rays `gap` apart across the beam, leaving from point p along `angle` */
  function beam(p, angle, count, gap) {
    var d = dirOf(angle), side = { x: d.y, y: -d.x }, out = [];
    for (var i = 0; i < count; i++) {
      var off = (i - (count - 1) / 2) * gap;
      out.push({ x: p.x + side.x * off, y: p.y + side.y * off, dx: d.x, dy: d.y });
    }
    return out;
  }

  /* ── words ── */
  function nText(n) {
    var s = n.toFixed(3);
    return s.charAt(s.length - 1) === '0' ? n.toFixed(2) : s;
  }
  function degText(v) { return (Math.round(v * 10) / 10).toFixed(1) + '°'; }
  function mediumName(n, material) {
    if (Math.abs(n - AIR) < 1e-9) return 'air';
    return material || 'the block';
  }
  /* what the ray does at a hit, in a few words */
  function behaviour(hit) {
    if (!hit) return 'Meets nothing';
    if (hit.kind === 'back') return 'Stopped by the back of the mirror';
    if (hit.kind === 'mirror') return 'Reflects: angle of reflection = angle of incidence';
    if (hit.tir) return 'Total internal reflection';
    if (hit.thetaI < 0.05) return 'Crosses along the normal without bending';
    if (Math.abs(hit.n1 - hit.n2) < 1e-9) return 'Goes straight on';
    return hit.n2 > hit.n1 ? 'Bends toward the normal' : 'Bends away from the normal';
  }
  /* one sentence for the announcer and the picture's name */
  function hitWords(hit, material) {
    if (!hit) return 'The ray meets nothing.';
    if (hit.kind === 'back') return 'The ray meets the back of the mirror and stops.';
    if (hit.kind === 'mirror') return 'The ray arrives at the mirror ' + degText(hit.thetaI).replace('°', ' degrees') +
      ' from the normal and reflects ' + degText(hit.thetaR).replace('°', ' degrees') + ' from the normal on the other side.';
    if (!hit.tir && Math.abs(hit.n1 - hit.n2) < 1e-9) return 'The material has the same refractive index as air (n = ' + nText(hit.n1) + '), so the light goes straight on without bending.';
    var from = mediumName(hit.n1, material), to = mediumName(hit.n2, material);
    var head = 'From ' + from + ' to ' + to + ': angle of incidence ' + degText(hit.thetaI).replace('°', ' degrees') + '. ';
    if (hit.tir) return head + 'Past the critical angle of ' + degText(critical(hit.n1, hit.n2)).replace('°', ' degrees') + ', so it is total internal reflection: no light leaves.';
    return head + 'Angle of refraction ' + degText(hit.thetaT).replace('°', ' degrees') + '. ' + behaviour(hit) + '.';
  }

  root.RayModel = {
    AIR: AIR, MATERIALS: MATERIALS, LIMITS: LIMITS,
    rad: rad, deg: deg, dirOf: dirOf, angleOf: angleOf, reflect: reflect, incidence: incidence, snell: snell,
    critical: critical, isTir: isTir, fresnel: fresnel, lateralShift: lateralShift, refractDir: refractDir,
    trace: trace, mirror: mirror, slab: slab, prism: prism, semicircle: semicircle, outline: outline, beam: beam,
    rotate: rotate, edgesOf: edgesOf, hitArc: hitArc, inside: inside, mediumAt: mediumAt,
    nText: nText, degText: degText, behaviour: behaviour, hitWords: hitWords, mediumName: mediumName
  };
})(typeof window !== 'undefined' ? window : globalThis);
