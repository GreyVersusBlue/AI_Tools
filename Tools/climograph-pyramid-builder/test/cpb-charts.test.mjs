// cpb-charts.test.mjs - the pure half of 129 Climograph & Population Pyramid Builder (AI-200).
//
//   node Tools/climograph-pyramid-builder/test/cpb-charts.test.mjs   (npm run test:climograph)
//
// Pins CpbParse (a line it cannot read is named by its line number; fewer or more than 12 months is refused and
// says which; a header is skipped; a pyramid pasted oldest first is turned round) and CpbCharts against pixel
// positions worked out by hand: a known 12-month input gives these bar heights and line points, the precipitation
// axis maximum is ChartSvg.niceMax's, a Southern Hemisphere flag starts the months in July, and a pyramid's left and
// right bars are mirrored about the age labels and drawn to one scale. Also the samples: 12 months each, 17 age groups,
// the totals the published tables give. A mutant that halves every bar must fail.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const site = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const read = f => fs.readFileSync(path.join(site, f), 'utf8');
function load(mutate) {
  const ctx = {}; ctx.window = ctx; ctx.globalThis = ctx; vm.createContext(ctx);
  for (const f of ['_shared/chart-svg.js', '_shared/paste-table.js', 'Tools/climograph-pyramid-builder/cpb-parse.js', 'Tools/climograph-pyramid-builder/cpb-charts.js', 'Tools/climograph-pyramid-builder/cpb-samples.js']) {
    let src = read(f);
    if (mutate && f.endsWith('cpb-charts.js')) { const m = mutate(src); if (m === src) throw new Error('mutant changed nothing'); src = m; }
    vm.runInContext(src, ctx);
  }
  return ctx;
}
const ctx = load();
const { CpbParse: P, CpbCharts: C, CpbSamples: S, ChartSvg: CS } = ctx;

let passed = 0, failed = 0;
const ok = (c, m) => { if (c) { passed++; return true; } failed++; console.log('  FAIL ' + m); return false; };
const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), `${m} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);
const near = (a, b, m) => ok(Math.abs(a - b) < 0.06, `${m} (got ${a}, want ${b})`);

// ---------- parsing ----------
const T = [10, 12, 15, 18, 22, 26, 30, 29, 25, 20, 15, 11], R = [20, 40, 60, 80, 100, 120, 140, 160, 120, 100, 40, 20];
const MN = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const text = ['Month,Temp,Rain', ...MN.map((m, i) => `${m},${T[i]},${R[i]}`)].join('\n');
let c = P.climate(text);
ok(c.ok && c.rows.length === 12 && c.errors.length === 0, 'twelve months with a header read cleanly');
eq(c.rows.map(r => r.month), [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12], 'rows in calendar order');
eq(c.rows[0].line, 2, 'the first month is on line 2 (a header is line 1)');
// a month by number, in July-first order, sorts back to the calendar
const rot = MN.map((m, i) => `${i + 1}\t${T[i]}\t${R[i]}`).slice(6).concat(MN.map((m, i) => `${i + 1}\t${T[i]}\t${R[i]}`).slice(0, 6)).join('\n');
c = P.climate(rot);
ok(c.ok && c.rows[0].month === 1 && c.rows[11].month === 12, 'month numbers pasted from July sort back to the calendar');
// eleven months: refused, and it says which is missing
c = P.climate(text.split('\n').filter(l => !l.startsWith('Mar')).join('\n'));
ok(!c.ok && /only 11/.test(c.problems[0]) && /Mar is missing/.test(c.problems[0]), 'eleven months is refused and names March: ' + c.problems[0]);
c = P.climate('');
ok(!c.ok && c.problems.length === 1, 'an empty paste asks for 12 months');
// thirteen lines: the second January is named by its line
c = P.climate(text + '\nJan,5,5');
ok(!c.ok && c.errors.length === 1 && c.errors[0].line === 14 && /already on line 2/.test(c.errors[0].why), 'a second January is reported on its line 14');
// bad rows are reported by line, each with a reason, none dropped silently
c = P.climate(['Month,Temp,Rain', 'Jan,x,5', 'Feb,3', 'Smarch,1,2', 'Mar,4,-1', 'Apr,1,2,3'].join('\n'));
eq(c.errors.map(e => e.line), [2, 3, 4, 5, 6], 'five unreadable lines, each by its line number');
ok(/not a number/.test(c.errors[0].why) && /three values/.test(c.errors[1].why) && /not a month/.test(c.errors[2].why) && /negative/.test(c.errors[3].why) && /has 4 values/.test(c.errors[4].why), 'each line says why');
// a comma paste with thousands commas cannot be told from extra cells, and says so
c = P.climate('Jan,5,1,200');
ok(c.errors.length === 1 && /comma inside a number/.test(c.errors[0].why), 'a thousands comma in a comma paste is named, not guessed');
eq(P.monthOf('SEPT'), 9, 'sept'); eq(P.monthOf('Dec.'), 12, 'Dec.'); eq(P.monthOf('13'), 0, '13 is no month'); eq(P.monthOf('March'), 3, 'March');
eq(P.ageOf('80 and over').text, '80+', '80 and over'); eq(P.ageOf('5 to 9').text, '5-9', '5 to 9'); eq(P.ageOf('under 5').text, '0-4', 'under 5');
ok(P.ageOf('9-5') === null && P.ageOf('old') === null, 'a backwards range and a word are not age groups');

let q = P.pyramid('Age\tMale\tFemale\n80+\t1,000\t2\n0-4\t5\t6');
ok(q.reversed && q.rows[0].age === '0-4' && q.rows[1].left === 1000 && q.labels[0] === 'Male', 'oldest-first paste is turned round, the header names the sides, 1,000 reads as 1000');
q = P.pyramid('0-4\t5\t6\n0-4\t7\t8\nfoo\t1\t2');
ok(!q.ok && q.errors.some(e => e.line === 2 && /already on line 1/.test(e.why)) && q.errors.some(e => e.line === 3 && /not an age group/.test(e.why)), 'a repeated age group and a word are reported by line');
ok(!P.pyramid('0-4\t0\t0\n5-9\t0\t0').ok, 'all zeros is nothing to draw');

// ---------- the climograph, to the pixel ----------
const rows = P.climate(text).rows;
const L = C.climographLayout(rows, { W: 760, fontSize: 17, tempUnit: 'C', precipUnit: 'mm' });
// hand-worked: titleH 29, legendH 29, pad.top 64; pad.left 63 (the 3.7 em floor); pad.right 72 = 1.6 em + 8 + the
// widest precipitation tick, "200", at the estimator's DejaVu width (3 x .64 x 17 = 32.6) + 4, so plotW 625, plotH 274, colW 52.0833, barW 31.3
eq([L.pad.top, L.pad.left, L.plot.w, L.plot.h], [64, 63, 625, 274], 'the plot box');
eq(L.precipMax, CS.niceMax(160), 'the precipitation axis maximum is ChartSvg.niceMax(160)');
eq(L.precipMax, 200, '... which is 200');
eq([L.tempAxis.lo, L.tempAxis.hi, L.tempAxis.step], [10, 35, 5], 'the temperature axis 10 to 35 in fives covers 10 to 30');
near(L.colW, 52.0833, 'column width'); near(L.barW, 31.3, 'bar width');
const m0 = L.months[0], m6 = L.months[6];
near(m0.cx, 89.0417, 'January centre');
near(m0.bar.h, 20 / 200 * 274, 'January bar height 27.4'); near(m0.bar.y, 64 + 274 - 27.4, 'January bar top 310.6');
near(m0.point.y, 338, 'January 10 degrees is on the bottom line (338)');
near(m6.bar.h, 140 / 200 * 274, 'July bar 191.8'); near(m6.point.y, 64 + 274 * (1 - 20 / 25), 'July 30 degrees at 118.8');
near(L.months[7].bar.h, 160 / 200 * 274, 'August bar 219.2');
// the axis tops: a month at the axis maximum reaches the top of the plot
const full = C.climographLayout(rows.map((r, i) => i === 7 ? { ...r, precip: 200 } : r), { W: 760, tempUnit: 'C', precipUnit: 'mm' });
near(full.months[7].bar.y, 64, 'a bar equal to the maximum reaches the top');
// Southern Hemisphere starts in July
const south = C.climographLayout(rows, { W: 760, hemisphere: 'south' });
eq(south.months.map(m => m.letter).join(''), 'JASONDJFMAMJ', 'Southern months read J A S O N D J F M A M J');
eq(south.months[0].m, 7, '... and the first is July'); near(south.months[0].bar.h, 140 / 200 * 274, '... drawn with July\'s own bar');
eq(L.months.map(m => m.letter).join(''), 'JFMAMJJASOND', 'Northern months read J F M A M J J A S O N D');
// temperature axes
eq(C.tempAxis(55.8, 95.5), { lo: 50, hi: 100, step: 10 }, 'Phoenix in F: 50 to 100'); eq(C.tempAxis(24.6, 30.2), { lo: 24, hi: 34, step: 2 }, 'Mumbai in C: 24 to 34');
eq(C.tempAxis(-12, 8), { lo: -15, hi: 10, step: 5 }, 'below zero: -15 to 10');
// the string
let svg = C.climograph(rows, { W: 760, title: 'Test <b>&"', tempUnit: 'C', precipUnit: 'mm', source: 'A source line' });
ok(/role="img"/.test(svg) && /<title id="cpbct">Test &lt;b&gt;&amp;&quot;<\/title>/.test(svg) && /<desc id="cpbcd">Climograph:/.test(svg), 'role=img, an escaped title and a generated desc');
ok(!/<b>/.test(svg), 'a typed < never reaches the markup');
eq((svg.match(/<polyline/g) || []).length, 1, 'one temperature line'); eq(svg.match(/<polyline[^>]*points="([^"]+)"/)[1].split(' ').length, 12, '... of 12 points');
eq((svg.match(/fill="url\(#cpbch\)"/g) || []).length, 12 + 1, '12 hatched bars and the legend swatch');
ok(/viewBox="0 0 760 \d+"/.test(svg) && C.size(svg).w === 760, 'the viewBox is the drawn size');
ok(/Warmest July \(30 °C\)/.test(svg) && /wettest August \(160 mm\)/.test(svg), 'the desc names the warmest and wettest months');
const fonts = [...svg.matchAll(/font-size="([\d.]+)"/g)].map(m => +m[1]);
ok(Math.min(...fonts) >= 17, 'every font-size is 17 or more in the string');
// dry-month shading
svg = C.climograph(rows, { W: 760, tempUnit: 'C', precipUnit: 'mm', dryBelow: 50 });
eq((svg.match(/fill="#f1e6cc"\/>/g) || []).length, 4, 'January (20), February (40), November (40) and December (20) fall under 50: four bands');
const tie = C.climograph(rows.map(r => ({ ...r, precip: r.month === 1 || r.month === 2 ? 1 : r.precip })), { W: 760, tempUnit: 'C', precipUnit: 'mm' });
ok(/driest January and February \(1 mm\)/.test(tie), 'tied months are all named in the desc');
// ---------- blank ----------
svg = C.climograph(null, { W: 760, tempUnit: 'F', precipUnit: 'in', tempLo: 20, tempHi: 120, precipMax: 15 });
ok(!/<polyline/.test(svg) && !/<circle cx="[\d.]+" cy="[\d.]+" r="5"/.test(svg) && (svg.match(/fill="url\(#cpbch\)"/g) || []).length === 1, 'blank: no line, no bars (the legend swatch only)');
ok(/>20<\/text>/.test(svg) && />120<\/text>/.test(svg) && />15<\/text>/.test(svg) && />3<\/text>/.test(svg), 'blank: scales run 20 to 120 on the left and 0 to 15 by 3 on the right');
ok(/Climograph of _{8,}/.test(svg) && /Temperature \(°F\)/.test(svg) && /Precipitation \(in\)/.test(svg), 'blank: a title line and the units');

// ---------- the pyramid ----------
const prow = [{ age: '0-4', left: 30, right: 30 }, { age: '5-9', left: 20, right: 20 }, { age: '10-14', left: 10, right: 10 }];
const PL = C.pyramidLayout(prow, { W: 760, fontSize: 17, valueType: 'counts', show: 'percent' });
// total 120: 25%, 16.67%, 8.33% of the whole on each side; axis max niceMax(25) = 50? 25 -> mag 10, norm 2.5 -> 5 -> 50
eq(PL.axisMax, CS.niceMax(25), 'the pyramid axis maximum is niceMax of the largest percent (25 -> 50)');
const b0 = PL.bars[0];
near(b0.left.v, 25, '30 of 120 is 25%'); near(b0.right.v, 25, 'the right is 25%');
near(b0.left.w, 25 / PL.axisMax * PL.hw, 'the left bar is value / axis * half-width'); near(b0.left.w, b0.right.w, 'left and right bars are the same length for equal values');
near(b0.left.x + b0.left.w, PL.leftEdge, 'the left bar ends at the left edge of the age labels'); near(b0.right.x, PL.rightEdge, 'the right bar starts at the right edge');
near(PL.cx - PL.leftEdge, PL.rightEdge - PL.cx, 'the age labels sit midway');
ok(PL.bars[0].y > PL.bars[2].y, 'the youngest group is at the bottom');
near(PL.bars[1].left.w * 3, PL.bars[0].left.w * 2, 'bars on one scale: 20 is two thirds of 30');
const lop = C.pyramidLayout([{ age: '0-4', left: 40, right: 10 }, { age: '5-9', left: 30, right: 20 }], { W: 760, valueType: 'counts', show: 'percent' });
near(lop.bars[0].left.w / lop.bars[0].right.w, 4, 'unequal sides keep one scale: 40 to 10 is 4 to 1');
const asCounts = C.pyramidLayout(prow, { W: 760, valueType: 'counts', show: 'counts' });
eq(asCounts.axisMax, CS.niceMax(30), 'counts mode: the axis is niceMax of the largest count (30 -> 50)');
const asPct = C.pyramidLayout(prow, { W: 760, valueType: 'percent', show: 'counts' });
eq(asPct.show, 'percent', 'a table of percents can only be drawn as percents');
svg = C.pyramid(prow, { W: 760, title: 'T', labels: ['Men', 'Women'], valueType: 'counts', show: 'percent', caption: 'Shape of this pyramid: steady' });
ok(/role="img"/.test(svg) && />Men<\/text>/.test(svg) && />Women<\/text>/.test(svg) && /Shape of this pyramid: steady/.test(svg) && /Percent of the whole population/.test(svg), 'pyramid string: role, side names, the teacher\'s caption, the axis title');
ok(/>0-4<\/text>/.test(svg) && />10-14<\/text>/.test(svg) && /fill="url\(#cpbpr\)"/.test(svg), 'age labels in the middle and the right side hatched');
eq(C.compact(12000000), '12M', 'compact 12M'); eq(C.compact(40000), '40K', 'compact 40K'); eq(C.compact(0.4), '0.4', 'compact 0.4');
svg = C.pyramid(null, { W: 760, axisMax: 10, labels: ['Left', 'Right'] });
ok((svg.match(/fill="#1f4e79"/g) || []).length === 1 && (svg.match(/url\(#cpbpr\)/g) || []).length === 1 && />10%<\/text>/.test(svg) && />80\+<\/text>/.test(svg) && />0-4<\/text>/.test(svg), 'blank pyramid: the 17 age groups, the scale to 10%, no bars (the legend swatches only)');

// ---------- the samples ----------
eq(S.CLIMOGRAPHS.length, 9, 'nine sample climographs (five and WH20\'s four)'); eq(S.PYRAMIDS.length, 5, 'five sample pyramids (three, India and the stage-1 model)');
S.CLIMOGRAPHS.forEach(s => {
  const r = P.climate(S.climateText(s));
  ok(r.ok && r.rows.length === 12, `${s.id}: its pasted text reads back as 12 months`);
  ok(s.source.length > 20 && s.temp.length === 12 && s.precip.length === 12, `${s.id}: names a source`);
});
const sum = a => a.reduce((x, y) => x + y, 0);
const us = S.pyramid('usa');
eq(sum(us.male), 162685811, 'US males: the 2020 Census total for P12_002N'); eq(sum(us.female), 168763470, 'US females: P12_026N');
eq(us.male.length, 17, 'US: 17 age groups');
S.PYRAMIDS.forEach(s => { const r = P.pyramid(S.pyramidText(s)); ok(r.ok && r.rows.length === 17 && !r.reversed, `${s.id}: reads back as 17 groups`); });
eq(S.climograph('phoenix').temp[6], 95.5, 'Phoenix July 95.5 F'); eq(S.climograph('sydney').temp[6], 13.4, 'Sydney July (17.9 + 8.9) / 2 = 13.4');
eq(S.climograph('sydney').hemisphere, 'south', 'Sydney is Southern');

// ---------- WH20: the added samples ----------
eq(S.CLIMOGRAPHS.map(c => c.id).slice(5), ['hilo', 'sacramento', 'minneapolis', 'utqiagvik'], 'the four added climographs');
S.CLIMOGRAPHS.slice(5).forEach(s => {
  ok(s.temp.length === 12 && s.precip.length === 12 && s.tempUnit === 'F' && s.precipUnit === 'in' && /USW000\d{5}/.test(s.source), `${s.id}: 12 months, NOAA station in the source`);
});
eq(S.climograph('hilo').precip[10], 14.39, 'Hilo November 14.39 in (NCEI MLY-PRCP-NORMAL)'); eq(S.climograph('utqiagvik').temp[6], 41.7, 'Utqiagvik July 41.7 F');
eq(S.climograph('sacramento').precip[6], 0, 'Sacramento July 0.00 in'); eq(S.climograph('minneapolis').temp[0], 16.2, 'Minneapolis January 16.2 F');
const ind = S.pyramid('india');
eq(ind.male.length, 17, 'India: 17 age groups'); eq(ind.female.length, 17, 'and 17 female');
const indTotal = ind.male.reduce((a, b) => a + b, 0) + ind.female.reduce((a, b) => a + b, 0);
ok(indTotal > 1.38e9 && indTotal < 1.42e9, 'India 2020 totals about 1.4 billion (' + indTotal + ')');
ok(ind.male[0] === 61733760 && ind.female[16] === 8034245, 'India 0-4 male and 80+ female as read from WPP 2024');
const mod = S.pyramid('model-1');
eq(mod.male.slice(0, 4), [100000, 80000, 64000, 51200], 'model: each group is 80% of the one below');
eq(mod.male, mod.female, 'model: the same for both sexes'); ok(mod.model === true && /not a country/.test(mod.name), 'model: said to be a model, not a country');
for (let k = 1; k < 16; k++) ok(Math.abs(mod.male[k] / mod.male[k - 1] - 0.8) < 0.001, `model: group ${k} is 0.8 of group ${k - 1}`);
eq(mod.male[16], Math.round(100000 * 0.8 ** 16), "model: 80+ is the rule's 80-84 value alone");
eq(S.PYRAMIDS.map(p => p.stage), [4, 5, 2, 3, 1], 'stages: US 4, Japan 5, Nigeria 2, India 3, model 1');
ok(/^About stage 2/.test(S.stageNote(S.pyramid('nigeria'))) && /move between stages/.test(S.stageNote(S.pyramid('nigeria'))), 'a country stage is said with "About" and "countries move between stages"');
ok(/not a country/.test(S.stageNote(mod)), 'the model is called a model');

// ---------- WH20: two pyramids on one scale ----------
{
  const rows = id => P.pyramid(S.pyramidText(S.pyramid(id))).rows;
  const it = (id, t) => ({ rows: rows(id), title: t, labels: ['Male', 'Female'], valueType: 'counts', caption: 'About stage', source: 'src' });
  const sideSvg = C.pyramidPair([it('nigeria', 'Nigeria'), it('japan', 'Japan')], { W: 1000, fontSize: 17 });
  const stackSvg = C.pyramidPair([it('nigeria', 'Nigeria'), it('japan', 'Japan')], { W: 600, fontSize: 17 });
  const one = (svg) => (svg.match(/<svg /g) || []).length;
  eq(one(sideSvg), 3, 'side by side: the outer SVG and two nested ones'); eq(one(stackSvg), 3, 'stacked: the same');
  const sz = C.size(sideSvg), sz2 = C.size(stackSvg);
  eq(sz.w, 1000, 'side by side at 1000 is 1000 wide'); ok(sz2.w === 600 && sz2.h > sz.h, 'stacked is as wide as asked and taller');
  const xs = [...sideSvg.matchAll(/<svg x="(\d+)" y="(\d+)"/g)].map(m => [+m[1], +m[2]]);
  eq(xs, [[0, 0], [500, 0]], 'side by side: the second pyramid starts at the middle');
  const ys = [...stackSvg.matchAll(/<svg x="(\d+)" y="(\d+)"/g)].map(m => +m[2]);
  ok(ys[0] === 0 && ys[1] > 400, 'stacked: the second pyramid starts below the first');
  // one scale: the same tick labels on both, and Nigeria's 0-4 bar is the same share of the axis as Japan's would be at that percent
  const ticks = [...sideSvg.matchAll(/>(\d+(?:\.\d+)?)%<\/text>/g)].map(m => m[1]);
  const half = ticks.length / 2;
  eq(ticks.slice(0, half), ticks.slice(half), 'both pyramids carry the same tick labels');
  const np = rows('nigeria'), jp = rows('japan');
  const tot = r => r.reduce((a, x) => a + x.left + x.right, 0);
  const peak = Math.max(...np.flatMap(r => [r.left / tot(np), r.right / tot(np)]), ...jp.flatMap(r => [r.left / tot(jp), r.right / tot(jp)])) * 100;
  const axis = CS.niceMax(peak);
  eq(Number(ticks[half - 1]), axis, `the axis ends at niceMax of the biggest bar of either pyramid (${peak.toFixed(2)}% -> ${axis}%)`);
  const Ln = C.pyramidLayout(np, { W: 500, fontSize: 17, valueType: 'counts', show: 'percent', sharedMax: axis });
  const Lj = C.pyramidLayout(jp, { W: 500, fontSize: 17, valueType: 'counts', show: 'percent', sharedMax: axis });
  eq(Ln.axisMax, Lj.axisMax, 'sharedMax gives both the same axis');
  near(Ln.bars[0].left.w / Ln.hw * axis, np[0].left / tot(np) * 100, "Nigeria's 0-4 male bar is its percent of the shared axis");
  near(Lj.bars[16].right.w / Lj.hw * axis, jp[16].right / tot(jp) * 100, "Japan's 80+ female bar is its percent of the same axis");
  ok(/viewBox="0 0 1000 \d+"/.test(sideSvg) && /role="img"/.test(sideSvg) && (sideSvg.match(/role="img"/g) || []).length === 1, 'one role=img (the outer one)');
  ok(/one scale/.test(sideSvg.match(/<title[^>]*>([^<]*)</)[1]), 'the outer title says one scale');
}

// ---------- text is measured, not guessed ----------
{
  const wide = { measure: (t, fs) => t.length * fs * 0.9 };   // a font far wider than any real one
  const src = 'Source: ' + 'a long source line naming the agency and the years it covers '.repeat(3);
  const Lw = C.climographLayout(rows, { W: 760, fontSize: 17, source: src, measure: wide.measure });
  const Ln = C.climographLayout(rows, { W: 760, fontSize: 17, source: src });
  ok(Lw.footer.length > Ln.footer.length, 'a wider font wraps the source line onto more lines (' + Ln.footer.length + ' -> ' + Lw.footer.length + ')');
  ok(Lw.footer.every(l => wide.measure(l, 17) <= 760 - 24), 'every wrapped line measures within the chart width');
  const Lg = C.climographLayout(rows, { W: 480, fontSize: 17, dryBelow: 50, measure: wide.measure });
  ok(Math.max(...Lg.legend.map(i => i.row)) >= 1, 'a legend too wide for one row wraps to a second');
  ok(Lg.legend.every(i => i.x + i.w <= 480 - 12 + 0.01), 'and every entry ends inside the right margin');
  eq(C.climographLayout(rows, { W: 760, fontSize: 17, dryBelow: 0 }).legend.map(i => i.kind), ['line', 'bars'], 'no month shaded: no "Under" legend entry');
  eq(C.climographLayout(rows, { W: 760, fontSize: 17, dryBelow: 60 }).legend.map(i => i.kind), ['line', 'bars', 'dry'], 'a shaded month: the entry is there');
  const prow = [{ age: '75-79', left: 5, right: 6 }, { age: '80+', left: 3, right: 4 }];
  const Pn = C.pyramidLayout(prow, { W: 760, fontSize: 17 }), Pw = C.pyramidLayout(prow, { W: 760, fontSize: 17, measure: wide.measure });
  ok(Pw.gw > Pn.gw, 'the age gap grows with the width of the widest label (' + Pn.gw + ' -> ' + Pw.gw + ')');
  ok(Pw.gw >= Pw.ageW + 17, 'and always holds the widest label with room either side');
  const Pl = C.pyramidLayout(prow, { W: 480, fontSize: 17, labels: ['L'.repeat(24), 'R'.repeat(24)], measure: wide.measure });
  ok(Pl.legendLabels.every(t => t.length < 24 && t.endsWith('\u2026')), 'side names too long for their half are cut with an ellipsis');
}
// ---------- a mutant: every bar half as tall must fail the hand-worked heights ----------
{
  const mc = load(s => s.replace('o.barH = r.precip / pMax * plotH;', 'o.barH = r.precip / pMax * plotH / 2;'));
  const ml = mc.CpbCharts.climographLayout(mc.CpbParse.climate(text).rows, { W: 760 });
  ok(Math.abs(ml.months[0].bar.h - 27.4) > 1, 'mutant: halved bars are caught by the hand-worked 27.4');
}
console.log(`${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
