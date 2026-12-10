// lb-draw.test.mjs — every drawn instrument reads back as the answer it states (147 Virtual Lab Bench, S19 part 2, AI-276).
//
//   node Tools/lab-bench/test/lb-draw.test.mjs   (npm run test:lab-bench-draw)
//
// BenchDraw.drawInstrument (Tools/lab-bench/lb-draw.js) is run against a small stand-in DOM, and each picture is read the
// way a student reads it: from the drawn marks and the numbers printed beside them, never from BenchModel's geometry.
//   - the graduated cylinders: the bottom of the drawn meniscus against two numbered long marks;
//   - the thermometer: the top of the drawn alcohol column against two numbered long marks;
//   - the triple-beam balance: each rider's drawn tip or centre line against the numbers on its own beam, on the
//     overview, and the front rider again on the magnified front beam; the back rider must sit on a 100 g notch and the
//     middle one on a 10 g notch; the riders read this way, ADDED, must be the stated value (a seeded reading is drawn
//     from its value alone, as the worksheet will draw it, and riders set by hand from the riders);
//   - the ruler: each end of the object against the numbers of its magnified inset; end minus start is the reading.
// For 300 seeded readings of every instrument (both ruler starts), every practice reading and every item of three
// worksheets, the reading so made equals the stated answer (`text`) to a hundredth of the smallest division, the
// answer is written to the places of half a division (the estimated digit), it is a whole number of half divisions, and
// its accepted range is the value plus or minus half a division. Each number on a scale has a long mark beside it.
// (That the reading is never written before Reveal is the smoke suite's, which reads the page's text.)
// Then planted bugs in lb-draw.js, each of which must be caught.
// Pure Node, no browser, no port. Exits 1 on any failure.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const site = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const read = f => fs.readFileSync(path.join(site, f), 'utf8');
const GROUPING = read('_shared/grouping.js'), MODEL = read('Tools/lab-bench/lb-model.js'), DRAW = read('Tools/lab-bench/lb-draw.js');

/* ── a stand-in DOM: enough for createElementNS, setAttribute, textContent, appendChild ── */
class El {
  constructor(name) { this.name = name; this.attrs = {}; this.children = []; this.parent = null; this._text = ''; }
  setAttribute(k, v) { this.attrs[k] = String(v); }
  getAttribute(k) { return Object.prototype.hasOwnProperty.call(this.attrs, k) ? this.attrs[k] : null; }
  appendChild(c) { c.parent = this; this.children.push(c); return c; }
  set textContent(t) { this._text = String(t); }
  get textContent() { return this._text + this.children.map(c => c.textContent).join(''); }
  all() { const out = []; const walk = n => { n.children.forEach(c => { out.push(c); walk(c); }); }; walk(this); return out; }
  find(fn) { return this.all().filter(fn); }
  part(p) { return this.find(n => n.getAttribute('data-part') === p); }
  hasClass(c) { return (' ' + (this.getAttribute('class') || '') + ' ').indexOf(' ' + c + ' ') >= 0; }
  inside(fn) { for (let n = this.parent; n; n = n.parent) if (fn(n)) return true; return false; }
}
function load(mutate) {
  let draw = DRAW;
  if (mutate) { const o = mutate(draw); if (o === draw) throw new Error('mutant changed nothing'); draw = o; }
  const ctx = { document: { createElementNS: (ns, name) => new El(name) } };
  ctx.window = ctx; vm.createContext(ctx);
  vm.runInContext(GROUPING, ctx);
  vm.runInContext(MODEL, ctx);
  vm.runInContext(draw, ctx);
  return { M: ctx.BenchModel, D: ctx.BenchDraw };
}
const num = v => Number(v);
const nums = d => (d.match(/-?\d+(\.\d+)?/g) || []).map(Number);

/* a vertical scale (cylinder, thermometer): [{v, y}] from numbers matched to long marks */
function vScale(root, bad, tag) {
  const longs = root.find(n => n.name === 'line' && n.hasClass('lb-tick-long') && n.inside(p => p.getAttribute('clip-path'))).map(l => num(l.getAttribute('y1')));
  const marks = root.part('scale').map(t => {
    const v = num(t.textContent), yText = num(t.getAttribute('y'));
    const m = longs.filter(y => Math.abs(y - (yText - 11)) < 0.02);
    if (!m.length) bad.push(tag + ': the number ' + t.textContent + ' has no long mark beside it');
    return { v, y: m.length ? m[0] : NaN };
  });
  return marks;
}
/* the reading of a drawn instrument, from the picture alone */
function readPicture(M, D, r) {
  const bad = [], tag = r.instrument + ' ' + r.text;
  const root = new El('svg');
  D.drawInstrument(root, r.instrument, r.value, { start: r.start, riders: r.byHand ? r.riders : undefined, prefix: 't' });
  const kind = M.inst(r.instrument).kind;
  let value = NaN, extra = {};
  if (kind === 'cylinder' || kind === 'thermometer') {
    const marks = vScale(root, bad, tag);
    if (marks.length < 2) return { bad: bad.concat(tag + ': fewer than two numbered marks'), value };
    const a = marks[0], b = marks[marks.length - 1], perUnit = (a.y - b.y) / (b.v - a.v);
    let ySurf;
    if (kind === 'cylinder') {
      /* the meniscus path: "M x yTop C … x yBottom H … C … x yTop"; the flat bottom is the y before H */
      const d = root.part('meniscus')[0].getAttribute('d');
      ySurf = Number(d.match(/(-?[\d.]+) H/)[1]);
      extra.top = a.v + (a.y - nums(d)[1]) / perUnit;
    }
    else ySurf = num(root.part('column')[0].getAttribute('y'));
    value = a.v + (a.y - ySurf) / perUnit;
  } else if (kind === 'balance') {
    const riders = {};
    for (const key of ['r500', 'r100', 'front']) {
      const beam = root.part('beam-' + key)[0];
      const sc = beam.part('scale').map(t => ({ v: num(t.textContent), x: num(t.getAttribute('x')) }));
      const a = sc[0], b = sc[sc.length - 1], per = (b.x - a.x) / (b.v - a.v);
      const x = num(beam.part('pointer-' + key)[0].getAttribute('x1'));
      riders[key] = a.v + (x - a.x) / per;
      if (key !== 'front') {
        const notch = beam.find(n => n.hasClass('lb-notch')).some(n => Math.abs(nums(n.getAttribute('d'))[2] - x) < 0.02);
        if (!notch) bad.push(tag + ': the ' + key + ' rider is not in a notch');
      }
    }
    const mag = root.part('front')[0];
    const ms = mag.part('scale').map(t => ({ v: num(t.textContent), x: num(t.getAttribute('x')) }));
    if (ms.length < 2) bad.push(tag + ': fewer than two numbers on the magnified front beam');
    else {
      const a = ms[0], b = ms[ms.length - 1], per = (b.x - a.x) / (b.v - a.v);
      extra.frontMag = a.v + (num(mag.part('pointer-mag')[0].getAttribute('x1')) - a.x) / per;
      if (Math.abs(extra.frontMag - riders.front) > 0.01) bad.push(tag + ': the front rider reads ' + riders.front + ' on the beam but ' + extra.frontMag + ' magnified');
    }
    extra.riders = riders;
    value = Math.round(riders.r500 * 1e6) / 1e6 + Math.round(riders.r100 * 1e6) / 1e6 + (isFinite(extra.frontMag) ? extra.frontMag : riders.front);
  } else {
    const ends = [];
    for (const side of ['left', 'right']) {
      const box = root.part(side)[0];
      const sc = box.part('scale').map(t => ({ v: num(t.textContent), x: num(t.getAttribute('x')) }));
      const a = sc[0], b = sc[sc.length - 1], per = (b.x - a.x) / (b.v - a.v);
      const obj = box.find(n => n.hasClass('lb-object'))[0];
      ends.push(a.v + (num(obj.getAttribute('x')) + (side === 'right' ? num(obj.getAttribute('width')) : 0) - a.x) / per);
    }
    extra.ends = ends;
    value = ends[1] - ends[0];
  }
  return { bad, value, extra };
}

function check(M, D) {
  const bad = [];
  const readings = [];
  for (const id of Object.keys(M.INSTRUMENTS)) {
    for (const mode of id === 'ruler' ? ['zero', 'off'] : [undefined]) for (let s = 1; s <= 300; s++) readings.push(M.randomReading(id, s, { rulerStart: mode }));
  }
  M.practice(1).forEach(r => readings.push(r));
  for (const seed of [1, 7, 2026]) M.sheet(seed, { count: 20, instruments: Object.keys(M.INSTRUMENTS) }).items.forEach(r => readings.push(r));
  /* a few riders set by hand, at the ends of the beams */
  for (const rd of [{ r500: 0, r100: 0, front: 0 }, { r500: 500, r100: 100, front: 10 }, { r500: 300, r100: 0, front: 9.95 }, { r500: 0, r100: 90, front: 0.05 }]) {
    const v = M.readBalance(rd);
    readings.push({ instrument: 'balance', byHand: true, value: v, riders: rd, text: M.fmtUnit('balance', v), range: M.accepted('balance', v) });
  }
  const counts = {};
  for (const r of readings) {
    const I = M.inst(r.instrument), tag = r.instrument + ' ' + r.text, h = I.division / 2;
    counts[r.instrument] = (counts[r.instrument] || 0) + 1;
    const got = readPicture(M, D, r);
    got.bad.forEach(b => bad.push(b));
    /* the picture reads as the stated answer */
    const stated = parseFloat(r.text);
    if (!(Math.abs(got.value - stated) <= I.division / 100)) bad.push(tag + ': the picture reads ' + got.value);
    if (stated !== r.value) bad.push(tag + ': the text is not the value ' + r.value);
    /* the estimated digit: written to the places of half a division, on a whole half division */
    const dec = (r.text.split(' ')[0].split('.')[1] || '').length;
    if (dec !== M.places(r.instrument)) bad.push(tag + ': written to ' + dec + ' places, want ' + M.places(r.instrument));
    if (Math.abs(Math.round(r.value / h) - r.value / h) > 1e-9) bad.push(tag + ': not a whole number of half divisions');
    if (Math.abs(r.range.lo - (r.value - h)) > 1e-9 || Math.abs(r.range.hi - (r.value + h)) > 1e-9) bad.push(tag + ': range ' + JSON.stringify(r.range));
    if (I.kind === 'cylinder' && !(got.extra.top > r.value + h)) bad.push(tag + ': the top of the curve does not read higher than the value');
    if (I.kind === 'ruler' && (Math.abs(got.extra.ends[0] - r.start) > I.division / 100 || Math.abs(got.extra.ends[1] - r.end) > I.division / 100)) bad.push(tag + ': ends read ' + got.extra.ends);
    if (I.kind === 'balance') {
      const rd = r.riders || M.ridersFor(r.value), g = got.extra.riders;
      if (Math.abs(g.r500 - rd.r500) > 1e-6 || Math.abs(g.r100 - rd.r100) > 1e-6 || Math.abs(got.extra.frontMag - rd.front) > 0.001) bad.push(tag + ': riders read ' + JSON.stringify(g) + ', want ' + JSON.stringify(rd));
    }
    if (bad.length > 30) break;
  }
  return { bad, counts, n: readings.length };
}

let failed = 0;
const real = load();
const res = check(real.M, real.D);
res.bad.slice(0, 20).forEach(m => console.log('  FAIL ' + m));
failed += res.bad.length;
const minPer = Math.min(...Object.values(res.counts));
if (minPer < 300) { console.log('  FAIL fewer than 300 readings of some instrument: ' + JSON.stringify(res.counts)); failed++; }

const MUTANTS = [
  ['thermometer column drawn half a degree high', s => s.replace("el('rect', { x: T.COL_L, y: r2(cy),", "el('rect', { x: T.COL_L, y: r2(cy - 10),")],
  ['thermometer numbers a degree off their marks', s => s.replace("el('text', { x: T.TICK_X + T.LONG + 12, y: r2(yy + 11),", "el('text', { x: T.TICK_X + T.LONG + 12, y: r2(yy + 31),")],
  ['thermometer scale numbered from the wrong mark', s => s.replace("'data-part': 'scale' }, root, numText(v));\n      }\n    }\n    el('rect', { x: T.FL", "'data-part': 'scale' }, root, numText(v + 1));\n      }\n    }\n    el('rect', { x: T.FL")],
  ['magnified front beam half a mark off its rider', s => s.replace('function mx(gm) { return B.M_CX + (gm - fv) * k; }', 'function mx(gm) { return B.M_CX + (gm - fv - 0.05) * k; }')],
  ['riders placed on a beam one notch too long', s => s.replace('return BAL.X0 + grams / b.max * (BAL.X1 - BAL.X0);', 'return BAL.X0 + grams / (b.max + (b.max > 10 ? b.max / 10 : 1)) * (BAL.X1 - BAL.X0);')],
  ['the 10 g beam numbered one notch on', s => s.replace("'data-part': 'scale' }, g, String(n * b.step));", "'data-part': 'scale' }, g, String((n + (b.key === 'r100' ? 1 : 0)) * b.step));")],
  ['the front rider drawn from the wrong beam', s => s.replace("var x = riderX(b.key, rd[b.key]), y0", "var x = riderX(b.key, b.key === 'front' ? rd.front + 0.5 : rd[b.key]), y0")],
  ['the riders drawn from the value, not split (the whole value on the front beam)', s => s.replace('var rd = opts.riders || M.ridersFor(value);', 'var rd = opts.riders || { r500: 0, r100: 0, front: Math.min(10, value) };')],
  ['cylinder surface drawn half a mark high', s => s.replace('var yb = cy, yt = cy - (g.top - g.bottom);', 'var yb = cy - 10, yt = cy - 10 - (g.top - g.bottom);')],
  ['the ruler object drawn from the wrong start', s => s.replace('var xs = g.x0 * cmPerGeo, xe = g.x1 * cmPerGeo;', 'var xs = (g.x0 + 10) * cmPerGeo, xe = g.x1 * cmPerGeo;')]
];
let caught = 0;
for (const [name, fn] of MUTANTS) {
  let out;
  try { const m = load(fn); out = check(m.M, m.D).bad; } catch (e) { out = ['threw: ' + e.message]; }
  if (out.length) caught++;
  else { console.log('  FAIL planted bug not caught: ' + name); failed++; }
}
console.log(failed ? `lb-draw: ${failed} FAILED` : `lb-draw: all ${res.n} drawn readings read back as their stated answers (${JSON.stringify(res.counts)}); ${caught}/${MUTANTS.length} planted bugs caught`);
process.exit(failed ? 1 : 0);
