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
// Part 3 (AI-293): also every item of 20 worksheets made from the page's form settings, the "How to read" card's four
// worked examples, and the eye-level demo, read from its drawn coordinates (see checkEye).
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
  D.drawInstrument(root, r.instrument, r.value, { start: r.start, before: r.before, riders: r.byHand ? r.riders : undefined, prefix: 't', digital: true });
  const kind = M.inst(r.instrument).kind;
  let value = NaN, extra = {};
  if (kind === 'spring') {
    /* zero at the TOP: the pointer line's y against two numbered long marks, the numbers growing downward */
    const marks = vScale(root, bad, tag);
    if (marks.length < 2) return { bad: bad.concat(tag + ': fewer than two numbered marks'), value };
    const a = marks[0], b = marks[marks.length - 1];
    if (!(b.y > a.y && b.v > a.v)) bad.push(tag + ': the spring scale\'s numbers do not grow downward');
    const yp = num(root.part('pointer')[0].getAttribute('y1'));
    value = a.v + (yp - a.y) * (b.v - a.v) / (b.y - a.y);
    extra.unitCap = root.part('capacity')[0].textContent;
  } else if (kind === 'stopwatch') {
    const hub = root.find(n => n.name === 'circle' && n.hasClass('lb-hub'))[0], cx = num(hub.getAttribute('cx')), cy = num(hub.getAttribute('cy'));
    const ang = (x, y) => ((Math.atan2(x - cx, -(y - cy)) * 180 / Math.PI) + 360) % 360;
    const lab = root.part('scale').map(t => ({ v: num(t.textContent), a: ang(num(t.getAttribute('x')), num(t.getAttribute('y')) - 11) }));
    const l5 = lab.filter(x => x.v === 5)[0], l25 = lab.filter(x => x.v === 25)[0];
    if (!l5 || !l25 || lab.length !== 6) { bad.push(tag + ': the dial is not numbered 5, 10, ..., 30'); return { bad, value }; }
    const perSec = (l25.a - l5.a) / 20;                                        /* degrees a second, from the numbers */
    if (Math.abs(perSec - 12) > 0.05) bad.push(tag + ': the dial turns ' + perSec + ' degrees a second, not 12');
    if (lab.filter(x => x.v === 30)[0].a > 0.05 && lab.filter(x => x.v === 30)[0].a < 359.95) bad.push(tag + ': the 30 is not at the top');
    const hand = root.part('hand')[0];
    const ha = ang(num(hand.getAttribute('x2')), num(hand.getAttribute('y2')));
    value = 5 + (ha - l5.a) / perSec;
    const ticks = root.find(n => n.name === 'line' && n.hasClass('lb-tick'));
    extra.ticks = ticks.length;
    extra.longs = ticks.filter(n => n.hasClass('lb-tick-long')).length;
    if (ticks.length !== 150 || extra.longs !== 6) bad.push(tag + ': ' + ticks.length + ' marks, ' + extra.longs + ' long (want 150 and 6)');
    extra.digital = root.part('digital')[0].textContent;
    const blank = new El('svg'); D.drawInstrument(blank, r.instrument, r.value, { prefix: 't' });
    extra.digitalBlank = blank.part('digital')[0].textContent;
  } else if (kind === 'beaker') {
    const bk = root.part('beaker')[0], cl = root.part('cylinder')[0];
    const interp = (grp, scalePart, surfY) => {
      const longs = grp.find(n => n.name === 'line' && n.hasClass('lb-tick-long')).map(l => num(l.getAttribute('y1')));
      const m = grp.part(scalePart).map(t => { const y = num(t.getAttribute('y')) - 11; if (!longs.some(l => Math.abs(l - y) < 0.02)) bad.push(tag + ': ' + t.textContent + ' has no long mark'); return { v: num(t.textContent), y }; });
      const a = m[0], b = m[m.length - 1];
      return a.v + (surfY - a.y) * (b.v - a.v) / (b.y - a.y);
    };
    const yBeaker = num(bk.part('beaker-surface')[0].getAttribute('y1'));
    const yCyl = Number(cl.part('cyl-surface')[0].getAttribute('d').match(/(-?[\d.]+) H/)[1]);
    extra.beaker = interp(bk, 'scale', yBeaker);
    extra.cyl = interp(cl, 'cyl-scale', yCyl);
    value = extra.cyl;
    extra.beakerNums = bk.part('scale').map(t => num(t.textContent));
    extra.cylNums = cl.part('cyl-scale').map(t => num(t.textContent));
  } else if (kind === 'displacement') {
    const lv = {};
    for (const k of ['before', 'after']) {
      const grp = root.part(k)[0];
      const longs = grp.find(n => n.name === 'line' && n.hasClass('lb-tick-long')).map(l => num(l.getAttribute('y1')));
      const m = grp.part('scale').map(t => { const y = num(t.getAttribute('y')) - 11; if (!longs.some(l => Math.abs(l - y) < 0.02)) bad.push(tag + ': ' + t.textContent + ' has no long mark'); return { v: num(t.textContent), y }; });
      const a = m[0], b = m[m.length - 1], yS = Number(grp.part('surface')[0].getAttribute('d').match(/(-?[\d.]+) H/)[1]);
      lv[k] = a.v + (yS - a.y) * (b.v - a.v) / (b.y - a.y);
    }
    extra.before = lv.before; extra.after = lv.after;
    value = lv.after - lv.before;
    extra.stoneInAfterOnly = root.part('before')[0].find(n => n.hasClass('lb-stone')).length === 0 && root.part('after')[0].find(n => n.hasClass('lb-stone')).length === 1;
  } else if (kind === 'ph') {
    const pad = root.part('pad')[0], sw = root.part('swatch');
    const fills = sw.map(x => x.getAttribute('fill'));
    if (new Set(fills).size !== 14) bad.push(tag + ': the fourteen swatches are not fourteen different colours');
    const hit = sw.filter(x => x.getAttribute('fill') === pad.getAttribute('fill'));
    if (hit.length !== 1) { bad.push(tag + ': the pad matches ' + hit.length + ' swatches'); return { bad, value }; }
    const cxs = num(hit[0].getAttribute('x')) + num(hit[0].getAttribute('width')) / 2;
    const under = root.part('scale').filter(t => Math.abs(num(t.getAttribute('x')) - cxs) < 0.02);
    if (under.length !== 1) { bad.push(tag + ': ' + under.length + ' numbers under the matching swatch'); return { bad, value }; }
    value = num(under[0].textContent);
    extra.numbers = root.part('scale').map(t => num(t.textContent));
  } else if (kind === 'cylinder' || kind === 'thermometer') {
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
  /* part 3 (AI-293): the worksheets the page prints, from its form's settings (the default three instruments and
     others), and the "How to read" card's four worked examples, drawn from their values as the card draws them */
  for (let seed = 1; seed <= 20; seed++) {
    const st = M.sheetSettings({ count: 6 + (seed % 15), seed, instruments: seed % 2 ? ['cyl10', 'cyl100', 'ruler'] : ['cyl25', 'cyl50', 'balance', 'thermo', 'ruler'] });
    M.sheet(st.seed, st).items.forEach(r => readings.push(r));
  }
  M.HOW_TO.forEach(x => {
    const r = { instrument: x.instrument, value: x.value, text: M.fmtUnit(x.instrument, x.value), range: M.accepted(x.instrument, x.value) };
    if (x.instrument === 'ruler') { r.start = x.start; r.end = Number((x.start + x.value).toFixed(2)); }
    readings.push(r);
  });
  /* a few riders set by hand, at the ends of the beams */
  for (const rd of [{ r500: 0, r100: 0, front: 0 }, { r500: 500, r100: 100, front: 10 }, { r500: 300, r100: 0, front: 9.95 }, { r500: 0, r100: 90, front: 0.05 }]) {
    const v = M.readBalance(rd);
    readings.push({ instrument: 'balance', byHand: true, value: v, riders: rd, text: M.fmtUnit('balance', v), range: M.accepted('balance', v) });
  }
  const counts = {};
  for (const r of readings) {
    const I = M.inst(r.instrument), tag = r.instrument + ' ' + r.text, h = I.step !== undefined ? I.step : I.division / 2, tol = I.tol !== undefined ? I.tol : I.division / 2;
    counts[r.instrument] = (counts[r.instrument] || 0) + 1;
    const got = readPicture(M, D, r);
    got.bad.forEach(b => bad.push(b));
    /* the picture reads as the stated answer */
    const stated = parseFloat(r.text.replace(/^pH /, ''));
    if (!(Math.abs(got.value - stated) <= I.division / 100)) bad.push(tag + ': the picture reads ' + got.value);
    if (stated !== r.value) bad.push(tag + ': the text is not the value ' + r.value);
    /* the estimated digit: written to the places of half a division, on a whole half division */
    const dec = (r.text.replace(/^pH /, '').split(' ')[0].split('.')[1] || '').length;
    if (dec !== M.places(r.instrument)) bad.push(tag + ': written to ' + dec + ' places, want ' + M.places(r.instrument));
    if (Math.abs(Math.round(r.value / h) - r.value / h) > 1e-9) bad.push(tag + ': not a whole number of half divisions');
    if (Math.abs(r.range.lo - (r.value - tol)) > 1e-9 || Math.abs(r.range.hi - (r.value + tol)) > 1e-9) bad.push(tag + ': range ' + JSON.stringify(r.range));
    /* WS12 */
    if (I.kind === 'spring' && got.extra.unitCap !== 'N') bad.push(tag + ': the spring scale is not captioned N');
    if (I.kind === 'stopwatch') {
      if (got.extra.digital !== r.value.toFixed(2)) bad.push(tag + ': the digital face reads ' + got.extra.digital + ' after Reveal');
      if (got.extra.digitalBlank !== '--.--') bad.push(tag + ': the digital face is not blank before Reveal: ' + got.extra.digitalBlank);
    }
    if (I.kind === 'beaker') {
      if (Math.abs(got.extra.beaker - r.value) > 1e-6 || Math.abs(got.extra.cyl - r.value) > 1e-6) bad.push(tag + ': the beaker reads ' + got.extra.beaker + ' and the cylinder ' + got.extra.cyl + ': not the same water');
      if (JSON.stringify(got.extra.beakerNums) !== '[50,100,150,200,250]') bad.push(tag + ': the beaker is numbered ' + got.extra.beakerNums);
      if (JSON.stringify(got.extra.cylNums) !== JSON.stringify([20, 40, 60, 80, 100])) bad.push(tag + ': the cylinder is numbered ' + got.extra.cylNums);
    }
    if (I.kind === 'displacement') {
      if (Math.abs(got.extra.before - r.before) > 1e-6 || Math.abs(got.extra.after - r.after) > 1e-6) bad.push(tag + ': levels read ' + got.extra.before + ' and ' + got.extra.after + ', want ' + r.before + ' and ' + r.after);
      if (Math.abs(got.extra.before * 2 - Math.round(got.extra.before * 2)) > 1e-6 || Math.abs(got.extra.after * 2 - Math.round(got.extra.after * 2)) > 1e-6) bad.push(tag + ': a level is not on a mark or a half mark');
      if (!got.extra.stoneInAfterOnly) bad.push(tag + ': the stone is not in the second cylinder alone');
    }
    if (I.kind === 'ph' && (JSON.stringify(got.extra.numbers) !== JSON.stringify([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14]) || !Number.isInteger(got.value))) bad.push(tag + ': the pH scale or the reading is not the whole numbers 1 to 14');
    if (I.kind === 'cylinder' && !(got.extra.top > r.value + h)) bad.push(tag + ': the top of the curve does not read higher than the value');
    if (I.kind === 'ruler' && (Math.abs(got.extra.ends[0] - r.start) > I.division / 100 || Math.abs(got.extra.ends[1] - r.end) > I.division / 100)) bad.push(tag + ': ends read ' + got.extra.ends);
    if (I.kind === 'balance') {
      const rd = r.riders || M.ridersFor(r.value), g = got.extra.riders;
      if (Math.abs(g.r500 - rd.r500) > 1e-6 || Math.abs(g.r100 - rd.r100) > 1e-6 || Math.abs(got.extra.frontMag - rd.front) > 0.001) bad.push(tag + ': riders read ' + JSON.stringify(g) + ', want ' + JSON.stringify(rd));
    }
    if (bad.length > 30) break;
  }
  checkEye(M, D, bad);
  return { bad, counts, n: readings.length };
}

/* ── the eye-level demo, read from what is drawn: each line of sight runs from its eye's pupil to the bottom of the
   meniscus; the dot on it sits on the near glass's outer face, where the scale's marks start; the eye above sees the
   surface against a higher mark (the dot above the surface), level against the surface's own mark, below a lower one.
   No number anywhere on it (it must never give a reading away), and it says the shift is exaggerated. ── */
function checkEye(M, D, bad) {
  const svg = new El('svg');
  D.drawEyeDemo(svg);
  const texts = svg.find(n => n.name === 'text').map(t => t.textContent);
  if (texts.some(t => /\d/.test(t))) bad.push('eye demo: a number is written on it: ' + texts.join(' | '));
  if (!texts.some(t => /exaggerated/i.test(t))) bad.push('eye demo: it does not say the shift is exaggerated');
  const mb = svg.part('meniscus-bottom')[0], mx = num(mb.getAttribute('cx')), my = num(mb.getAttribute('cy'));
  /* the meniscus path's lowest point is the dot marked as its bottom */
  const mp = nums(svg.part('meniscus')[0].getAttribute('d')), ys = mp.filter((v, i) => i % 2 === 1);
  if (Math.abs(Math.max(...ys) - my) > 1e-6) bad.push('eye demo: the meniscus bottom is not the lowest point of the curve (' + Math.max(...ys) + ' vs ' + my + ')');
  const wall = svg.part('near-wall')[0], face = num(wall.getAttribute('x')) + num(wall.getAttribute('width'));
  const marks = svg.part('eye-mark');
  if (!marks.length || marks.some(m => num(m.getAttribute('x1')) !== face)) bad.push('eye demo: the scale is not on the near glass\'s outer face');
  if (!marks.some(m => num(m.getAttribute('y1')) === my)) bad.push('eye demo: no mark at the surface (the level eye\'s reading)');
  const seen = {};
  ['above', 'level', 'below'].forEach(key => {
    const line = svg.part('sight-' + key)[0], dot = svg.part('cross-' + key)[0], eye = svg.part('eye-' + key)[0];
    const pupil = eye.find(n => n.name === 'circle' && n.hasClass('lb-pupil'))[0];
    const ex = num(pupil.getAttribute('cx')), ey = num(pupil.getAttribute('cy'));
    const [x1, y1, x2, y2] = ['x1', 'y1', 'x2', 'y2'].map(a => num(line.getAttribute(a)));
    if (x1 !== ex || y1 !== ey || x2 !== mx || y2 !== my) bad.push('eye demo ' + key + ': the line of sight does not run from the pupil to the meniscus bottom');
    if (!(ex > face && face > mx)) bad.push('eye demo ' + key + ': the scale is not between the eye and the meniscus');
    const cx = num(dot.getAttribute('cx')), cy = num(dot.getAttribute('cy'));
    const onLine = ey + (cx - ex) / (mx - ex) * (my - ey);
    if (cx !== face || Math.abs(cy - onLine) > 0.01) bad.push('eye demo ' + key + ': the dot is not where the line crosses the scale (' + cx + ', ' + cy + ' vs ' + face + ', ' + onLine.toFixed(2) + ')');
    seen[key] = { ey, cy, label: eye.find(n => n.name === 'text')[0].textContent };
  });
  if (!(seen.above.ey < my && seen.above.cy < my - 10)) bad.push('eye demo: the eye above does not see the surface against a higher mark');
  if (Math.abs(seen.level.ey - my) > 1e-9 || Math.abs(seen.level.cy - my) > 0.01) bad.push('eye demo: the level eye is not level, or sees another mark');
  if (!(seen.below.ey > my && seen.below.cy > my + 10)) bad.push('eye demo: the eye below does not see the surface against a lower mark');
  if (!/above/i.test(seen.above.label) || !/high/i.test(seen.above.label) || !/level/i.test(seen.level.label) || !/correct/i.test(seen.level.label) || !/below/i.test(seen.below.label) || !/low/i.test(seen.below.label))
    bad.push('eye demo: the labels do not say above too high, level correct, below too low: ' + JSON.stringify(seen));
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
  ['eye demo: the dot on the far glass, not the scale', s => s.replace("el('circle', { cx: wallX, cy: r2(cy), r: 8,", "el('circle', { cx: E.FAR, cy: r2(cy), r: 8,")],
  ['eye demo: lines of sight to the top of the curve at the glass', s => s.replace("el('line', { x1: E.EX, y1: e.y, x2: E.MX, y2: E.MY,", "el('line', { x1: E.EX, y1: e.y, x2: E.NEAR, y2: E.MY - E.CLIMB,")],
  ['eye demo: the labels of the eye above and below swapped', s => s.replace("label: 'Above: too high', ly: 90 }", "label: 'Below: too low', ly: 90 }")],
  ['eye demo: the meniscus bottom marked off the curve', s => s.replace("el('circle', { cx: E.MX, cy: E.MY, r: 6,", "el('circle', { cx: E.MX, cy: E.MY - 12, r: 6,")],
  ['the ruler object drawn from the wrong start', s => s.replace('var xs = g.x0 * cmPerGeo, xe = g.x1 * cmPerGeo;', 'var xs = (g.x0 + 10) * cmPerGeo, xe = g.x1 * cmPerGeo;')],
  /* WS12 */
  ['spring scale pointer drawn a mark high', s => s.replace("el('line', { x1: T.GL, y1: r2(cy), x2: T.GR, y2: r2(cy), 'class': 'lb-pointer'", "el('line', { x1: T.GL, y1: r2(cy - 20), x2: T.GR, y2: r2(cy - 20), 'class': 'lb-pointer'")],
  ['spring scale numbers growing upward (a thermometer scale)', s => s.replace('return cy + (M.valueToGeometry(id, v).pos - g.pos);', 'return cy - (M.valueToGeometry(id, v).pos - g.pos);')],
  ['stopwatch hand a second fast', s => s.replace('var tip = polar(D.R - 8, g.angle), tail = polar(-34, g.angle);', 'var tip = polar(D.R - 8, g.angle + 12), tail = polar(-34, g.angle + 12);')],
  ['stopwatch dial numbered 0 to 25 instead of to 30 at the top', s => s.replace('String(n === 0 ? I.max : Math.round(n * I.division))', 'String(Math.round(n * I.division))')],
  ['stopwatch digital face shows the reading before Reveal', s => s.replace("opts.digital ? (Math.round(value * 100) / 100).toFixed(2) : '--.--'", "(Math.round(value * 100) / 100).toFixed(2)")],
  ['stopwatch digital face off by a tenth', s => s.replace('(Math.round(value * 100) / 100).toFixed(2)', '(Math.round(value * 100) / 100 + 0.1).toFixed(2)')],
  ['beaker: the cylinder holds different water', s => s.replace("var yb = B.BASE - g.cyl, climb = 6;", "var yb = B.BASE - g.cyl - 12, climb = 6;")],
  ['beaker numbered every 25 mL', s => s.replace("for (var m = I.label; m <= I.max + 1e-9; m += I.label) {", "for (var m = 25; m <= I.max + 1e-9; m += 25) {")],
  ['displacement: the second level drawn from the first', s => s.replace("var lv = [g.b1, g.b2]", "var lv = [g.b1, g.b1]")],
  ['displacement: the levels drawn a mark off', s => s.replace("var lv = [g.b1, g.b2]", "var lv = [g.b1, g.b2 + 8]")],
  ['pH: the pad one colour off', s => s.replace("fill: M.PH_COLORS[swatch], 'data-swatch': swatch }", "fill: M.PH_COLORS[Math.min(13, swatch + 1)], 'data-swatch': swatch }")],
  ['pH: two swatches the same colour', s => s.replace("'class': 'lb-swatch', fill: M.PH_COLORS[n],", "'class': 'lb-swatch', fill: M.PH_COLORS[n === 13 ? 12 : n],")]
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
