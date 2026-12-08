// smoke-plane-worksheets-core.mjs — 012's plane worksheets (M11 part 1): Plot points, Name the
// points and Transformation, each with its answer key. No browser, like smoke-grid-types-core.mjs.
//
//   node Tools/graph-paper-generator/test/smoke-plane-worksheets-core.mjs
//
// What it holds:
//   1. a point mark's dot sits at exactly planeFrame's toSvgX(x), toSvgY(y), and no marks draws nothing;
//   2. every transformation rule on the spec's triangle A(1, 2) B(4, 2) C(1, 5), and the words of each caption;
//   3. the parser: both minus signs, primes, the formats a teacher types, and that an expression is not a plane problem;
//   4. 2,000 generated problems of each type against a second, independent copy of the rules: in range, the
//      generator's own limits (axis point, spacing, non-collinear, dilate 3 and 1/2), and the key drawn from them
//      (every dot where the problem says, every label's coordinates the problem's or the image's);
//   5. the same seed gives the same problems, and Math.random is the default;
//   6. every key and student sheet at 1, 2, 4 and 6 planes, both orientations: each label's estimated box
//      inside its grid and clear of the other labels and the axis numbers (the browser suite measures the real ones);
//   7. clipPolygonToRect.
//
// GPG_RENDER=<path> reads another copy of the renderer (the break-on-purpose runs use it).
// Exits 1 on any failure.

import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

let passed = 0, failed = 0;
const fails = [];
const ok = (cond, label) => {
  if (cond) { passed++; return true; }
  failed++; if (fails.length < 40) console.log('  FAIL ' + label); fails.push(label); return false;
};
const eq = (a, b, label) => ok(JSON.stringify(a) === JSON.stringify(b), `${label} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);

console.log('Graph Paper — plane worksheets (points, name, transform) with keys');

const here = path.dirname(fileURLToPath(import.meta.url));
const src = readFileSync(process.env.GPG_RENDER || path.join(here, '..', 'gpg-render.js'), 'utf8');
const sandbox = {};
new Function('global', src + '\n;return global;')(sandbox);
const R = sandbox.GraphPaperRender;

['parseWorksheetProblem', 'applyTransform', 'clipPolygonToRect', 'planeFrame', 'onePlaneSvg', 'generateProblem', 'renderWorksheet'].forEach(n =>
  ok(typeof R[n] === 'function', `the renderer exposes ${n}`));
eq(Array.from(R.PLANE_TYPES).slice(0, 3), ['points', 'name', 'transform'], 'PLANE_TYPES start with the three types of part 1 (part 2 adds three; smoke-plane-ineq-core.mjs holds them)');

function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const num = s => parseFloat(String(s).replace(/−/g, '-'));
const attrs = (tag) => { const o = {}; tag.replace(/([\w-]+)="([^"]*)"/g, (m, k, v) => { o[k] = v; }); return o; };
const tagsOf = (svg, name) => (svg.match(new RegExp('<' + name + '\\b[^>]*>', 'g')) || []).map(attrs);
const textsOf = (svg) => {
  const out = []; const re = /<text\b([^>]*)>([^<]*)<\/text>/g; let m;
  while ((m = re.exec(svg))) out.push(Object.assign(attrs(m[1]), { text: m[2].replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'") }));
  return out;
};
const PLOT = '#c43a2f', INK = '#1a1a1a';
const fmt = v => String(v); // the sheet prints the ASCII hyphen, as the axis numbers do

/* ── 1. point marks sit exactly where the frame says ──────────────────── */
console.log('1. point marks');
{
  const opts = { quadrants: 'four', xMin: -10, xMax: 10, yMin: -10, yMax: 10, interval: 1, labelEvery: 5 };
  const box = [0.35, 0.8, 3.6, 4.4];
  const F = R.planeFrame(opts, ...box);
  const pts = [[2, 3], [-4, 1], [0, -5], [3, -2], [-10, 10], [10, -10]];
  const svg = R.onePlaneSvg(Object.assign({}, opts, { marks: pts.map(([x, y], i) => ({ kind: 'point', x, y, label: 'ABCDEF'[i] })) }), ...box);
  const dots = tagsOf(svg, 'circle');
  eq(dots.length, pts.length, 'one dot per point');
  pts.forEach(([x, y], i) => {
    ok(Math.abs(num(dots[i].cx) - F.toSvgX(x)) < 1e-4 && Math.abs(num(dots[i].cy) - F.toSvgY(y)) < 1e-4,
      `point (${x}, ${y}) is drawn at toSvgX/toSvgY (${dots[i].cx}, ${dots[i].cy} vs ${F.toSvgX(x).toFixed(4)}, ${F.toSvgY(y).toFixed(4)})`);
    eq(dots[i].fill, PLOT, `point (${x}, ${y}) is a key mark, in the plot colour`);
  });
  // and the same positions worked out here, from the box alone, not through planeFrame
  const scale = Math.min(box[2] / 20, box[3] / 20);
  const ox = box[0] + (box[2] - 20 * scale) / 2, oy = box[1] + (box[3] - 20 * scale) / 2;
  pts.forEach(([x, y], i) => {
    ok(Math.abs(num(dots[i].cx) - (ox + (x + 10) * scale)) < 1e-4 && Math.abs(num(dots[i].cy) - (oy + (10 - y) * scale)) < 1e-4,
      `point (${x}, ${y}) sits on the crossing of gridlines x = ${x} and y = ${y}, worked out independently`);
  });
  const off = R.onePlaneSvg(Object.assign({}, opts, { marks: [{ kind: 'point', x: 11, y: 0, label: 'Z' }] }), ...box);
  eq(tagsOf(off, 'circle').length, 0, 'a point off the plane is not drawn');
  const bare = R.onePlaneSvg(opts, ...box);
  eq(R.onePlaneSvg(Object.assign({}, opts, { marks: [] }), ...box), bare, 'marks: [] draws exactly what no marks draws');
  const ink = R.onePlaneSvg(Object.assign({}, opts, { marks: [{ kind: 'point', x: 1, y: 1, label: 'A', ink: true }] }), ...box);
  eq(tagsOf(ink, 'circle')[0].fill, INK, 'an ink mark (the question) is drawn in ink');
  const shade = R.onePlaneSvg(Object.assign({}, opts, { marks: [{ kind: 'shade', pts: [[0, 0], [20, 0], [0, 20]] }] }), ...box);
  const sp = tagsOf(shade, 'polygon')[0];
  ok(sp && sp.fill === '#888' && sp['fill-opacity'] === '0.18', 'a shade mark is grey at 18%, which prints in greyscale');
  ok(!/<pattern/.test(shade), 'and uses no <pattern>');
}

/* ── 2. the rules on the spec's triangle ──────────────────────────────── */
console.log('2. transformation rules');
const TRI = 'A(1, 2) B(4, 2) C(1, 5)';
const RULES = [
  ['reflect x-axis', [[1, -2], [4, -2], [1, -5]], 'Reflect △ABC across the x-axis.'],
  ['reflect y-axis', [[-1, 2], [-4, 2], [-1, 5]], 'Reflect △ABC across the y-axis.'],
  ['reflect y = x', [[2, 1], [2, 4], [5, 1]], 'Reflect △ABC across the line y = x.'],
  ['rotate 90', [[-2, 1], [-2, 4], [-5, 1]], 'Rotate △ABC 90° counterclockwise about the origin.'],
  ['rotate 180', [[-1, -2], [-4, -2], [-1, -5]], 'Rotate △ABC 180° counterclockwise about the origin.'],
  ['rotate 270', [[2, -1], [2, -4], [5, -1]], 'Rotate △ABC 270° counterclockwise about the origin.'],
  ['translate 3 -2', [[4, 0], [7, 0], [4, 3]], 'Translate △ABC 3 units right and 2 units down.'],
  ['dilate 2', [[2, 4], [8, 4], [2, 10]], 'Dilate △ABC by a scale factor of 2 about the origin.']
];
for (const [rule, want, sentence] of RULES) {
  const p = R.parseWorksheetProblem('transform', TRI + '; ' + rule);
  ok(p && p.kind === 'transform', `"${rule}" parses as a transformation`);
  if (!p) continue;
  eq(p.image.map(q => [q.x + 0, q.y + 0]), want, `${rule}: the image of A(1, 2) B(4, 2) C(1, 5)`);
  eq(p.image.map(q => q.label), ['A′', 'B′', 'C′'], `${rule}: the image is labelled A′ B′ C′`);
  eq(p.caption, [sentence, 'Plot and label A′B′C′.'], `${rule}: the caption`);
}
{
  const t = R.parseWorksheetProblem('custom', TRI + '; translate (−3, 4)');
  eq(t && t.image.map(q => [q.x, q.y]), [[-2, 6], [1, 6], [-2, 9]], 'translate (−3, 4) with brackets and a true minus');
  eq(t && t.caption[0], 'Translate △ABC 3 units left and 4 units up.', 'and its caption');
  const half = R.parseWorksheetProblem('transform', 'A(2, 4) B(6, 4) C(2, −6); dilate 1/2');
  eq(half && half.image.map(q => [q.x, q.y]), [[1, 2], [3, 2], [1, -3]], 'dilate 1/2');
  eq(half && half.caption[0], 'Dilate △ABC by a scale factor of 1/2 about the origin.', 'and its caption says 1/2');
  const cw = R.parseWorksheetProblem('transform', TRI + '; rotate 90 clockwise');
  eq(cw && cw.image.map(q => [q.x, q.y]), [[2, -1], [2, -4], [5, -1]], 'rotate 90 clockwise is rotate 270');
  eq(R.parseWorksheetProblem('transform', TRI + '; translate 1 -1').caption[0], 'Translate △ABC 1 unit right and 1 unit down.', 'one unit, singular');
  const quad = R.parseWorksheetProblem('transform', 'A(1, 1) B(3, 1) C(3, 3) D(1, 3); reflect x-axis');
  eq(quad && quad.caption[0], 'Reflect figure ABCD across the x-axis.', 'four vertices: "figure ABCD", not a triangle');
}

/* ── 3. the parser ────────────────────────────────────────────────────── */
console.log('3. parser');
{
  const a = R.parseWorksheetProblem('points', 'Plot A(2, 3)  B(−4, 1)  C(0, −5)  D(3, −2)');
  const b = R.parseWorksheetProblem('points', 'Plot A(2,3) B(-4,1) C(0,-5) D(3,-2)');
  eq(a && a.points, b && b.points, '"−" and "-" read the same, spaces or none');
  eq(a && a.points.map(p => [p.label, p.x, p.y]), [['A', 2, 3], ['B', -4, 1], ['C', 0, -5], ['D', 3, -2]], 'the points');
  eq(a && a.kind, 'points', 'a Plot line is a points problem');
  eq(a && a.caption, ['Plot and label each point.', 'A(2, 3)  B(-4, 1)  C(0, -5)  D(3, -2)'], 'its caption lists the points, a typed "−" printed as "-" like the axis numbers');
  eq(a && a.studentMarks.length, 0, 'the student plane is blank');
  eq(R.parseWorksheetProblem('points', 'A(2, 3) B(1, 1)').kind, 'points', 'a bare list on a points sheet is a points problem');
  eq(R.parseWorksheetProblem('custom', 'A(2, 3) B(1, 1)').kind, 'points', 'and on a custom sheet');
  eq(R.parseWorksheetProblem('name', 'A(2, 3) B(1, 1)').kind, 'name', 'a bare list on a name sheet is a name problem');
  eq(R.parseWorksheetProblem('linear', 'Name each point: A(2, 3) B(1, 1)').kind, 'name', '"Name each point:" is a name problem on any sheet');
  eq(R.parseWorksheetProblem('name', 'Plot A(2, 3)').kind, 'points', 'and "Plot" is a points problem even on a name sheet');
  const n = R.parseWorksheetProblem('name', 'Name each point: A(2, 3) B(−4, 1) C(0, −5)');
  eq(n.caption, ['Name each point.', 'Write its coordinates beside it.'], 'the name caption');
  ok(n.studentMarks.every(m => m.kind === 'point' && m.ink && !m.coords && m.label), 'the name student plane: dots and letters, no coordinates');
  ok(n.keyMarks.every(m => m.coords), 'the name key: coordinates beside every dot');
  eq(R.parseWorksheetProblem('custom', "A(1, 2) B(4, 2) C(1, 5); Reflect across the X-axis").image.map(q => q.y), [-2, -2, -5], 'rule words in any case, with "across the"');
  for (const expr of ['y = 2x + 3', 'y = x^2 - 4', 'f(x) = 2x', '2(x + 1)', 'x(x+2)', '']) {
    eq(R.parseWorksheetProblem('custom', expr), null, `"${expr}" is not a plane problem (the expression path keeps it)`);
  }
  eq(R.parseWorksheetProblem('custom', 'A(1, 2) B(4, 2); reflect y-axis'), null, 'a transformation needs three points');
  eq(R.parseWorksheetProblem('custom', TRI + '; spin it'), null, 'an unknown rule is not a plane problem');
  eq(R.parseWorksheetProblem('custom', TRI + '; dilate 0'), null, 'dilate 0 is refused');
  eq(R.parseWorksheetProblem('custom', 'Plot A(2, 3) and then graph y = x'), null, 'words the parser does not know leave it to the expression path');
  eq(R.parseWorksheetProblem('custom', "A(1, 2) B(4, 2) C(1, 5); reflect y = x").kind, 'transform', 'reflect y = x');
  eq(R.parseWorksheetProblem('custom', "A'(1, 2) B'(4, 2) C′(1, 5); rotate 180").points.map(p => p.label), ['A', 'B', 'C'], 'a typed prime on the pre-image is read past');
}

/* ── 4. 2,000 generated problems of each type, against an independent rule copy ── */
console.log('4. generated problems and their keys');
// A second copy of the rules, written from the spec's table, not from the renderer.
function ruleOf(text) {
  const t = text.replace(/−/g, '-');
  let m;
  if (t === 'reflect x-axis') return ([x, y]) => [x, -y];
  if (t === 'reflect y-axis') return ([x, y]) => [-x, y];
  if (t === 'reflect y = x') return ([x, y]) => [y, x];
  if ((m = /^translate (-?\d+) (-?\d+)$/.exec(t))) return ([x, y]) => [x + +m[1], y + +m[2]];
  if (t === 'rotate 90') return ([x, y]) => [-y, x];
  if (t === 'rotate 180') return ([x, y]) => [-x, -y];
  if (t === 'rotate 270') return ([x, y]) => [y, -x];
  if (t === 'dilate 2') return ([x, y]) => [2 * x, 2 * y];
  if (t === 'dilate 3') return ([x, y]) => [3 * x, 3 * y];
  if (t === 'dilate 1/2') return ([x, y]) => [x / 2, y / 2];
  return null;
}
const readPts = (s) => [...s.replace(/−/g, '-').matchAll(/([A-Z])\((-?\d+), (-?\d+)\)/g)].map(m => ({ label: m[1], x: +m[2], y: +m[3] }));
const RANGES = [
  { name: 'default −10..10', o: { quadrants: 'four', xMin: -10, xMax: 10, yMin: -10, yMax: 10 } },
  { name: '−6..6', o: { quadrants: 'four', xMin: -6, xMax: 6, yMin: -6, yMax: 6 } },
  { name: 'first quadrant 0..10', o: { quadrants: 'first', xMin: -10, xMax: 10, yMin: -10, yMax: 10 } }
];
const PLANE = { interval: 1, labelEvery: 5 };
for (const { name: rname, o } of RANGES) {
  const xLo = o.quadrants === 'first' ? 0 : o.xMin, yLo = o.quadrants === 'first' ? 0 : o.yMin;
  const inR = ([x, y]) => x >= xLo && x <= o.xMax && y >= yLo && y <= o.yMax;
  const rng = mulberry32(rname.length * 7919);
  const kinds = {};
  let bad = { tIn: 0, tKey: 0, tLim: 0, tSpace: 0, tArea: 0, pIn: 0, pAxis: 0, pDist: 0, pKey: 0, nKey: 0, nStudent: 0 };
  for (let i = 0; i < 2000; i++) {
    /* transform */
    const t = R.generateProblem('transform', o, rng);
    const [left, ruleTxt] = t.split('; ');
    const pre = readPts(left);
    const f = ruleOf(ruleTxt);
    { const kk = ruleTxt.replace(/\u2212/g, '-').replace(/ -?\d+ -?\d+$/, ' dx dy'); kinds[kk] = (kinds[kk] || 0) + 1; }
    if (!f || pre.length !== 3) { bad.tKey++; continue; }
    const img = pre.map(p => f([p.x, p.y]));
    if (!pre.every(p => inR([p.x, p.y]) && Math.abs(p.x) <= 5 && Math.abs(p.y) <= 5) || !img.every(inR)) bad.tIn++;
    const area2 = (pre[1].x - pre[0].x) * (pre[2].y - pre[0].y) - (pre[2].x - pre[0].x) * (pre[1].y - pre[0].y);
    if (area2 === 0) bad.tArea++;
    if (ruleTxt === 'dilate 3' && pre.some(p => Math.abs(p.x) > 3 || Math.abs(p.y) > 3)) bad.tLim++;
    if (ruleTxt === 'dilate 1/2' && pre.some(p => p.x % 2 || p.y % 2)) bad.tLim++;
    const tm = /^translate (-?\d+) (-?\d+)$/.exec(ruleTxt.replace(/−/g, '-'));
    if (tm && (+tm[1] === 0 || +tm[2] === 0 || Math.abs(+tm[1]) > 6 || Math.abs(+tm[2]) > 6)) bad.tLim++;
    const all = pre.map(p => [p.x, p.y]).concat(img);
    for (let a = 0; a < 6; a++) for (let b = a + 1; b < 6; b++) if ((all[a][0] - all[b][0]) ** 2 + (all[a][1] - all[b][1]) ** 2 < 4) bad.tSpace++;
    // the key, as drawn: every image dot where the rule puts it, every image label its coordinates
    const parsed = R.parseWorksheetProblem('transform', t);
    const ws = R.renderWorksheet(Object.assign({ orientation: 'portrait', copies: 1, problems: [t], problemType: 'transform', showAnswer: true }, o, PLANE));
    const cell = ws.cells[0];
    const F = R.planeFrame(Object.assign({}, o, PLANE), cell.plane.x, cell.plane.y, cell.plane.w, cell.plane.h);
    const dots = tagsOf(ws.svg, 'circle').map(d => [num(d.cx), num(d.cy), d.fill]);
    const labels = textsOf(ws.svg).filter(x => x.class === 'gpg-mark').map(x => x.text);
    const want = img.map((q, k) => `${'ABC'[k]}′(${fmt(q[0])}, ${fmt(q[1])})`);
    const keyOk = parsed && img.every((q, k) => Math.abs(parsed.image[k].x - q[0]) < 1e-9 && Math.abs(parsed.image[k].y - q[1]) < 1e-9) &&
      img.every(q => dots.some(d => d[2] === PLOT && Math.abs(d[0] - F.toSvgX(q[0])) < 1e-4 && Math.abs(d[1] - F.toSvgY(q[1])) < 1e-4)) &&
      pre.every(p => dots.some(d => d[2] === INK && Math.abs(d[0] - F.toSvgX(p.x)) < 1e-4 && Math.abs(d[1] - F.toSvgY(p.y)) < 1e-4)) &&
      want.every(w => labels.includes(w)) && ['A', 'B', 'C'].every(l => labels.includes(l)) &&
      tagsOf(ws.svg, 'polygon').some(pg => pg['stroke-dasharray'] && pg.stroke === INK) &&
      tagsOf(ws.svg, 'polygon').some(pg => !pg['stroke-dasharray'] && pg.stroke === PLOT);
    if (!keyOk) { bad.tKey++; if (bad.tKey < 3) console.log('    key mismatch for', t, labels); }

    /* points */
    const p = R.generateProblem('points', o, rng);
    ok(/^Plot A\(/.test(p), '') || console.log('    ' + p);
    const pp = readPts(p);
    if (pp.length !== 4 || pp.map(q => q.label).join('') !== 'ABCD') bad.pKey++;
    if (!pp.every(q => inR([q.x, q.y]) && Math.abs(q.x) <= 8 && Math.abs(q.y) <= 8)) bad.pIn++;
    if (!pp.some(q => q.x === 0 || q.y === 0)) bad.pAxis++;
    for (let a = 0; a < pp.length; a++) for (let b = a + 1; b < pp.length; b++) if ((pp[a].x - pp[b].x) ** 2 + (pp[a].y - pp[b].y) ** 2 < 4) bad.pDist++;
    const pws = R.renderWorksheet(Object.assign({ orientation: 'portrait', copies: 1, problems: [p], problemType: 'points', showAnswer: true }, o, PLANE));
    const pc = pws.cells[0];
    const PF = R.planeFrame(Object.assign({}, o, PLANE), pc.plane.x, pc.plane.y, pc.plane.w, pc.plane.h);
    const pdots = tagsOf(pws.svg, 'circle');
    const plabels = textsOf(pws.svg).filter(x => x.class === 'gpg-mark').map(x => x.text);
    if (!(pdots.length === 4 && pp.every(q => pdots.some(d => Math.abs(num(d.cx) - PF.toSvgX(q.x)) < 1e-4 && Math.abs(num(d.cy) - PF.toSvgY(q.y)) < 1e-4))
      && plabels.join('') === 'ABCD')) bad.pKey++;
    const pStudent = R.renderWorksheet(Object.assign({ orientation: 'portrait', copies: 1, problems: [p], problemType: 'points', showAnswer: false }, o, PLANE));
    if (tagsOf(pStudent.svg, 'circle').length || textsOf(pStudent.svg).some(x => x.class === 'gpg-mark')) bad.pKey++;

    /* name */
    const n = R.generateProblem('name', o, rng);
    const np = readPts(n);
    const nKey = R.renderWorksheet(Object.assign({ orientation: 'portrait', copies: 1, problems: [n], problemType: 'name', showAnswer: true }, o, PLANE));
    const nStu = R.renderWorksheet(Object.assign({ orientation: 'portrait', copies: 1, problems: [n], problemType: 'name', showAnswer: false }, o, PLANE));
    const nk = textsOf(nKey.svg).filter(x => x.class === 'gpg-mark').map(x => x.text);
    const ns = textsOf(nStu.svg).filter(x => x.class === 'gpg-mark').map(x => x.text);
    if (!/^Name each point: /.test(n) || np.length !== 4) bad.nKey++;
    if (nk.join('|') !== np.map(q => `${q.label}(${fmt(q.x)}, ${fmt(q.y)})`).join('|')) bad.nKey++;
    if (ns.join('') !== 'ABCD' || tagsOf(nStu.svg, 'circle').length !== 4 || textsOf(nStu.svg).some(x => /\(/.test(x.text) && x.class === 'gpg-mark')) bad.nStudent++;
    // nothing in the student's captions gives a name problem's answer away
    if (textsOf(nStu.svg).some(x => np.some(q => x.text.includes(`(${fmt(q.x)}, ${fmt(q.y)})`)))) bad.nStudent++;
  }
  eq(bad, { tIn: 0, tKey: 0, tLim: 0, tSpace: 0, tArea: 0, pIn: 0, pAxis: 0, pDist: 0, pKey: 0, nKey: 0, nStudent: 0 },
    `${rname}: 2,000 of each type — in range, within the generator's limits, and every key matches its problem`);
  if (o.quadrants === 'four' && o.xMax === 10) {
    const names = Object.keys(kinds).sort();
    eq(names, ['dilate 1/2', 'dilate 2', 'dilate 3', 'reflect x-axis', 'reflect y = x', 'reflect y-axis', 'rotate 180', 'rotate 270', 'rotate 90', 'translate dx dy'],
      `${rname}: every kind of transformation comes up`);
  }
}

/* ── 5. seeds ─────────────────────────────────────────────────────────── */
console.log('5. seeds');
for (const type of ['points', 'name', 'transform']) {
  const a = [], b = [];
  const r1 = mulberry32(42), r2 = mulberry32(42);
  for (let i = 0; i < 20; i++) { a.push(R.generateProblem(type, RANGES[0].o, r1)); b.push(R.generateProblem(type, RANGES[0].o, r2)); }
  eq(a, b, `${type}: the same seed gives the same twenty problems`);
  ok(new Set(a).size > 15, `${type}: and they differ from one another`);
  ok(typeof R.generateProblem(type, RANGES[0].o) === 'string', `${type}: Math.random is the default`);
}
eq(R.generateProblem('linear', {}, mulberry32(3)), R.generateProblem('linear', {}, mulberry32(3)), 'linear is unchanged and still seeded');

/* ── 6. labels inside their grid and clear of each other (estimated) ─── */
console.log('6. label placement');
{
  const rng = mulberry32(2026);
  let bad = 0, shown = 0, sheets = 0;
  for (const copies of [1, 2, 4, 6]) {
    for (const orientation of ['portrait', 'landscape']) {
      for (const type of ['points', 'name', 'transform']) {
        for (let s = 0; s < 40; s++) {
          const problems = Array.from({ length: copies }, () => R.generateProblem(type, RANGES[0].o, rng));
          for (const showAnswer of [false, true]) {
            sheets++;
            const ws = R.renderWorksheet(Object.assign({ orientation, copies, problems, problemType: type, showAnswer, header: { title: 'Plane worksheet', showName: true, showDate: true } }, RANGES[0].o, PLANE));
            ws.cells.forEach((cell, ci) => {
              const out = [], axis = [];
              const o = Object.assign({}, RANGES[0].o, PLANE, { marks: (showAnswer ? R.parseWorksheetProblem(type, problems[ci]).keyMarks : R.parseWorksheetProblem(type, problems[ci]).studentMarks), markLabelsOut: out, axisBoxesOut: axis });
              R.onePlaneSvg(o, cell.plane.x, cell.plane.y, cell.plane.w, cell.plane.h);
              const F = R.planeFrame(o, cell.plane.x, cell.plane.y, cell.plane.w, cell.plane.h);
              const g = F.gridBox;
              out.forEach((l, i) => {
                const b = l.box;
                const inside = b.x >= g.x - 1e-6 && b.y >= g.y - 1e-6 && b.x + b.w <= g.x + g.w + 1e-6 && b.y + b.h <= g.y + g.h + 1e-6;
                const over = (m) => b.x < m.x + m.w && m.x < b.x + b.w && b.y < m.y + m.h && m.y < b.y + b.h;
                const hit = out.some((m, j) => j !== i && over(m.box)) || axis.some(over);
                if (!inside || hit) { bad++; if (shown++ < 4) console.log(`    ${type} x${copies} ${orientation} ${showAnswer ? 'key' : 'student'}: "${l.text}" ${inside ? 'overlaps another label or an axis number' : 'leaves its grid'} — ${problems[ci]}`); }
              });
            });
          }
        }
      }
    }
  }
  eq(bad, 0, `${sheets} sheets: every mark label's box is inside its grid and overlaps no other label and no axis number`);
}

/* ── 7. clipping ──────────────────────────────────────────────────────── */
console.log('7. clipPolygonToRect');
{
  const c = R.clipPolygonToRect([[-5, -5], [5, -5], [5, 5], [-5, 5]], -2, 2, -2, 2);
  const xs = c.map(p => p[0]), ys = c.map(p => p[1]);
  ok(c.length === 4 && Math.min(...xs) === -2 && Math.max(...xs) === 2 && Math.min(...ys) === -2 && Math.max(...ys) === 2, 'a big square clips to the rectangle');
  eq(R.clipPolygonToRect([[20, 20], [30, 20], [25, 30]], -10, 10, -10, 10).length, 0, 'a triangle wholly outside clips to nothing');
  const tri = [[0, 0], [4, 0], [0, 4]];
  eq(R.clipPolygonToRect(tri, -10, 10, -10, 10), tri, 'a triangle wholly inside is unchanged');
  const half = R.clipPolygonToRect([[0, 0], [20, 0], [0, 20]], -10, 10, -10, 10);
  ok(half.every(([x, y]) => x >= -10 && x <= 10 && y >= -10 && y <= 10 && x + y <= 20 + 1e-9), 'a part-outside triangle stays inside both');
}

console.log(`\n${passed} passed, ${failed} failed`);
if (failed) { console.log(fails.slice(0, 40).join('\n')); process.exit(1); }
