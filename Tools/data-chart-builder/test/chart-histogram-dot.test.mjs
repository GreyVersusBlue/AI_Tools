// chart-histogram-dot.test.mjs — 038's histogram and dot plot drawings (dcb-charts.js, improvement list
// M16), read back out of the SVG strings: one bar per bin, bars touching, heights in proportion to the
// counts, whole-number count ticks, a <desc> naming every bin, the edge labels at the bin boundaries; one
// dot per value, stacked to each value's count; the "try a histogram" picture past 25 different values or
// 80 dots; every text at least 20 units (16 px at 1280 x 720, where the page draws the 640-unit viewBox
// about 520 px wide). Then each property against a broken copy of the module.
//
//   node Tools/data-chart-builder/test/chart-histogram-dot.test.mjs   (part of npm run test:chart-histogram-core)
// Pure Node, no browser, no port. Exits 1 on any failure.

import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const SRC = fs.readFileSync(path.join(HERE, '..', 'dcb-charts.js'), 'utf8');
const STATS = fs.readFileSync(path.join(HERE, '..', 'dcb-stats.js'), 'utf8');
const loadAll = src => {
  const w = {};
  const ctx = { window: w, Math, Number, String, isFinite, Object, Array, parseInt };
  vm.runInNewContext(STATS, ctx, { filename: 'dcb-stats.js' });
  vm.runInNewContext(src, ctx, { filename: 'dcb-charts.js' });
  return w;
};
const attrs = (tag) => { const o = {}; tag.replace(/([\w-]+)="([^"]*)"/g, (_, k, v) => { o[k] = v; }); return o; };
const all = (svg, re) => [...svg.matchAll(re)].map(m => m[0]);

function check(W) {
  const bad = [];
  const ok = (c, m) => { if (!c) bad.push(m); };
  const S = W.DcbStats, C = W.DcbCharts;

  // the spec's set, width 3, start 0: [0,3) 1, [3,6) 3, [6,9) 2, [9,12) 1
  const vals = [2, 3, 3, 5, 7, 8, 9];
  const hb = S.bins(vals, { width: 3, start: 0 });
  const svg = C.histogramBins({ bins: hb.bins, n: hb.n, label: 'Score', color: '#0072B2' }, { title: 'Quiz', showValues: true });
  ok(/^<svg[^>]*role="img"[^>]*aria-labelledby="cs-title cs-desc"/.test(svg), 'role="img" and aria-labelledby');
  ok(/<title id="cs-title">Quiz<\/title>/.test(svg), 'the <title> is the chart title');
  const desc = (svg.match(/<desc[^>]*>([^<]*)<\/desc>/) || [])[1] || '';
  ok(desc.startsWith('Histogram of 7 values in 4 bins: 0 to 3: 1, 3 to 6: 3, 6 to 9: 2, 9 to 12: 1.'), 'desc names every bin: ' + desc);
  const bars = all(svg, /<rect class="hist-bar"[^>]*>/g).map(attrs);
  ok(bars.length === 4, 'one bar per bin, got ' + bars.length);
  ok(bars.map(b => b['data-count']).join() === '1,3,2,1', 'bars in bin order: ' + bars.map(b => b['data-count']).join());
  const unit = bars.length ? Number(bars[0].height) / 1 : 0;
  ok(bars.every(b => Math.abs(Number(b.height) - unit * Number(b['data-count'])) < 0.05), 'heights in proportion to the counts: ' + bars.map(b => b.height).join());
  ok(bars.every((b, i) => i === 0 || Math.abs(Number(b.x) - (Number(bars[i - 1].x) + Number(bars[i - 1].width))) < 0.02), 'bars touch: no gaps');
  const baseY = bars.map(b => Number(b.y) + Number(b.height));
  ok(baseY.every(y => Math.abs(y - baseY[0]) < 0.02), 'bars stand on one baseline');
  const edges = all(svg, /<text class="edge"[^>]*>[^<]*<\/text>/g).map(t => t.replace(/<[^>]*>/g, ''));
  ok(edges.join() === '0,3,6,9,12', 'edge labels at the bin boundaries: ' + edges.join());
  const edgeX = all(svg, /<text class="edge"[^>]*>/g).map(attrs).map(a => Number(a.x));
  ok(bars.length === 4 && edgeX.length === 5 && Math.abs(edgeX[1] - Number(bars[1].x)) < 0.02 && Math.abs(edgeX[4] - (Number(bars[3].x) + Number(bars[3].width))) < 0.02, 'each edge label sits on a bar edge');
  const tickTexts = all(svg, /<text x="[\d.]+" y="[\d.]+" text-anchor="end"[^>]*>[^<]*<\/text>/g).map(t => t.replace(/<[^>]*>/g, ''));
  ok(tickTexts.length >= 2 && tickTexts.every(t => /^\d+$/.test(t)), 'the count axis has whole-number ticks: ' + tickTexts.join());
  ok(/>Frequency<\/text>/.test(svg) && />Score<\/text>/.test(svg), 'axis labels: Frequency and the column name');
  const values = [...svg.matchAll(/font-weight="600"[^>]*>(\d+)<\/text>/g)].map(m => m[1]);
  ok(values.join() === '1,3,2,1', 'showValues puts each count on its bar: ' + values.join());
  const noValues = C.histogramBins({ bins: hb.bins, n: hb.n, label: 'Score' }, { showValues: false });
  ok(all(noValues, /font-weight="600"/g).length === 0, 'no counts without showValues');
  const sizes = all(svg + noValues, /font-size="([\d.]+)"/g).map(t => Number(t.replace(/\D+([\d.]+)"/, '$1')));
  ok(sizes.length && sizes.every(s => s >= 20), 'every text is 20 units or more: ' + [...new Set(sizes)].join());
  ok(/<title id="cs-title">Histogram<\/title>/.test(noValues), 'untitled: the <title> says Histogram');
  ok(!/<script|<img/i.test(C.histogramBins({ bins: hb.bins, n: 7, label: '<script>x</script>' }, { title: '"><img onerror=1>' })), 'teacher text is escaped');

  // a zero bin draws a zero-height bar; many bins thin the edge labels so they do not collide
  const many = S.bins(Array.from({ length: 40 }, (_, i) => i * 25), { width: 25, start: 0 });
  const svgMany = C.histogramBins({ bins: many.bins, n: many.n, label: 'x' }, {});
  const manyEdges = all(svgMany, /<text class="edge"[^>]*>/g).map(attrs).map(a => Number(a.x));
  const manyBars = all(svgMany, /<rect class="hist-bar"/g).length;
  ok(manyBars === 40, '40 bins, 40 bars: ' + manyBars);
  ok(manyEdges.length < 41 && manyEdges.every((x, i) => i === 0 || x - manyEdges[i - 1] >= 4 * 0.6 * 20), 'crowded edge labels are thinned to fit: ' + manyEdges.length);
  const gap = S.bins([1, 1, 9], { width: 2, start: 0 });
  const svgGap = C.histogramBins({ bins: gap.bins, n: 3 }, {});
  ok(all(svgGap, /<rect class="hist-bar"[^>]*height="0.00"/g).length === 3, 'empty bins are zero-height bars');

  // dot plot: stacks match counts
  const ds = S.dotStacks([1, 2, 2, 3, 3, 3, 5]);
  const dot = C.dotPlot({ stacks: ds.stacks, dots: ds.dots, decimals: ds.decimals, label: 'Pets', color: '#0072B2' }, { showValues: true });
  const circles = all(dot, /<circle class="dot"[^>]*>/g).map(attrs);
  ok(circles.length === 7, 'one dot per value: ' + circles.length);
  const byValue = {};
  circles.forEach(c => { (byValue[c['data-value']] = byValue[c['data-value']] || []).push(c); });
  ok(JSON.stringify(Object.keys(byValue).map(k => [k, byValue[k].length])) === JSON.stringify([['1', 1], ['2', 2], ['3', 3], ['5', 1]]), 'stacks match the counts: ' + JSON.stringify(Object.keys(byValue).map(k => [k, byValue[k].length])));
  ok(Object.values(byValue).every(list => list.every(c => c.cx === list[0].cx)), 'a stack is one column');
  ok(Object.values(byValue).every(list => list.every((c, i) => i === 0 || Number(c.cy) < Number(list[i - 1].cy))), 'each dot sits above the one before');
  const r = circles.length ? Number(circles[0].r) : 0;
  ok(byValue['3'] && Math.abs(Number(byValue['3'][0].cy) - Number(byValue['3'][1].cy)) >= 2 * r - 0.01, 'stacked dots do not overlap');
  const ticks = all(dot, /<text class="tick"[^>]*>[^<]*<\/text>/g).map(t => t.replace(/<[^>]*>/g, ''));
  ok(ticks.join() === '0.5,1,1.5,2,2.5,3,3.5,4,4.5,5,5.5', 'span 4 is under 5: a tick every 0.5, one step past each end, each labelled: ' + ticks.join());
  const tickLines = all(dot, /<line [^>]*stroke-width="1.5"\/>/g).length;
  ok(tickLines === 11, 'a tick every 0.5 from 0.5 to 5.5 is 11 ticks, got ' + tickLines);
  const ddesc = (dot.match(/<desc[^>]*>([^<]*)<\/desc>/) || [])[1] || '';
  ok(ddesc.includes('1: 1 dot, 2: 2 dots, 3: 3 dots, 5: 1 dot'), 'desc names every stack: ' + ddesc);
  const wide = S.dotStacks([0, 10, 10, 20]);
  const wideSvg = C.dotPlot({ stacks: wide.stacks, dots: 4, decimals: 0 }, {});
  ok(all(wideSvg, /<line [^>]*stroke-width="1.5"\/>/g).length === 23, 'span 20: a tick every unit from -1 to 21');
  const dsizes = all(dot + wideSvg, /font-size="([\d.]+)"/g).map(t => Number(t.replace(/\D+([\d.]+)"/, '$1')));
  ok(dsizes.every(s => s >= 20), 'dot plot text is 20 units or more');

  // the limits
  const tooMany = S.dotStacks(Array.from({ length: 26 }, (_, i) => i));
  const msg = C.dotPlot({ stacks: tooMany.stacks, dots: 26, decimals: 0 }, {});
  ok(/A dot plot suits up to 25 different values/.test(msg) && !/<circle/.test(msg), '26 different values: the try-a-histogram picture');
  const tooManyDots = S.dotStacks(Array.from({ length: 81 }, (_, i) => i % 5));
  ok(/try a histogram/.test(C.dotPlot({ stacks: tooManyDots.stacks, dots: 81, decimals: 0 }, {})), '81 dots: the try-a-histogram picture');
  const atLimit = S.dotStacks(Array.from({ length: 80 }, (_, i) => i % 25));
  ok(all(C.dotPlot({ stacks: atLimit.stacks, dots: 80, decimals: 0 }, {}), /<circle class="dot"/g).length === 80, '25 values and 80 dots still draw');
  return bad;
}

let failed = 0;
const bad = check(loadAll(SRC));
bad.forEach(m => { console.log('  FAIL ' + m); failed++; });
console.log('chart-histogram-dot: ' + (bad.length ? bad.length + ' failed' : 'histogram and dot plot drawings pass'));

const MUTANTS = [
  ['bars with a gap', SRC.replace('width="\' + bw.toFixed(2) + \'" height', 'width="\' + (bw * 0.9).toFixed(2) + \'" height')],
  ['height not in proportion (off by one)', SRC.replace('var x = x0 + i * bw, top = toY(b.count), h = yBase - top;', 'var x = x0 + i * bw, top = toY(b.count + 0.5), h = yBase - top;')],
  ['desc drops the last bin', SRC.replace("bins.map(function (b) { return num(b.lo)", "bins.slice(0, -1).map(function (b) { return num(b.lo)")],
  ['dots not stacked', SRC.replace('var cy = yLine - 10 - r - j * 2 * r;', 'var cy = yLine - 10 - r;')],
  ['no dot limit', SRC.replace('if (stacks.length > DOT_LIMITS.distinct || built.dots > DOT_LIMITS.dots) {', 'if (false) {')],
  ['small type', SRC.replace('tick: 20,', 'tick: 12,')],
  ['edge labels not thinned', SRC.replace('var every = thinning(edges.length, bw, widest);', 'var every = 1;')],
  ['dot plot ticks every 1 always', SRC.replace('var step = span < 5 ? 0.5 : 1', 'var step = 1')],
];
for (const [name, src] of MUTANTS) {
  if (src === SRC) { console.log('  FAIL mutant did not apply: ' + name); failed++; continue; }
  let caught;
  try { caught = check(loadAll(src)).length > 0; } catch (e) { caught = true; }
  if (!caught) { console.log('  FAIL mutant survived: ' + name); failed++; }
}
console.log(MUTANTS.length + ' mutants tried');
if (failed) { console.log(failed + ' failed'); process.exit(1); }
console.log('chart-histogram-dot.test: OK');
