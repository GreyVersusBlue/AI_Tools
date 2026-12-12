// chart-lab.test.mjs — 038's lab-data mode (improvement list S22), ChartLab in dcb-lab.js: the mean,
// range and standard deviation of each condition's trials, held to the spec's Ramp table worked by hand,
// the problems list (a word and a blank in a trial column), the series and caption handed to the chart,
// the fixed axis, and the chart itself (every bar and error bar inside the plot, a reveal of k conditions
// drawn on the same axis as all of them). Then each property against a broken copy of the module.
//
//   Ramp, worked by hand (Trial 1, 2, 3):
//     5:  31 34 33   mean 32.667  deviations -1.667 1.333 0.333  SS 4.667   sample SD sqrt(2.333) 1.528  pop SD sqrt(1.556) 1.247  range 3
//     10: 62 66 64   mean 64      SS 8        sample SD 2      range 4
//     15: 95 99 97   mean 97      SS 8        sample SD 2      range 4
//     20: 128 125 131 mean 128    SS 18       sample SD 3      range 6
//     25: 160 158 163 mean 160.333 SS 12.667  sample SD sqrt(6.333) 2.517  range 5
//
//   node Tools/data-chart-builder/test/chart-lab.test.mjs   (npm run test:chart-lab)
// Pure Node, no browser, no port. Exits 1 on any failure.

import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const SRC = fs.readFileSync(path.join(HERE, '..', 'dcb-lab.js'), 'utf8');
const load = src => { const w = {}; vm.runInNewContext(src, { window: w, Math, Number, String, isFinite, Object, Array }, { filename: 'dcb-lab.js' }); return w.ChartLab; };
const near = (a, b, tol = 0.001) => a != null && Math.abs(a - b) <= tol;

const RAMP = {
  headers: ['Height (cm)', 'Trial 1', 'Trial 2', 'Trial 3'],
  rows: [['5', '31', '34', '33'], ['10', '62', '66', '64'], ['15', '95', '99', '97'], ['20', '128', '125', '131'], ['25', '160', '158', '163']],
};
const DISSOLVE = {
  headers: ['Water temperature (C)', 'Trial 1', 'Trial 2', 'Trial 3'],
  rows: [['5', '95', '102', '99'], ['20', '54', '58', '55'], ['35', '31', '29', '33'], ['50', '17', '19', '16'], ['65', '9', '10', '9']],
};

function check(L) {
  const bad = [];
  const ok = (c, m) => { if (!c) bad.push(m); };
  let r;
  try {
    /* Ramp: means, sample SDs, ranges */
    r = L.analyze(RAMP);
    const means = r.rows.map(x => x.mean), sds = r.rows.map(x => x.sd), ranges = r.rows.map(x => x.range);
    [32.667, 64, 97, 128, 160.333].forEach((v, i) => ok(near(means[i], v), `Ramp mean ${i}: ${means[i]} != ${v}`));
    [1.528, 2.000, 2.000, 3.000, 2.517].forEach((v, i) => ok(near(sds[i], v), `Ramp sample SD ${i}: ${sds[i]} != ${v}`));
    [3, 4, 4, 6, 5].forEach((v, i) => ok(ranges[i] === v, `Ramp range ${i}: ${ranges[i]} != ${v}`));
    ok(r.rows.every(x => x.n === 3), 'every Ramp row has n 3');
    ok(r.rows[0].min === 31 && r.rows[0].max === 34, 'row 1 min 31 max 34');
    ok(r.sd === 'sample' && r.spread === 'sd', 'defaults: sample SD, error bar = SD');
    ok(r.rows.every(x => x.err === x.sd), 'the error bar is the SD by default');
    ok(r.problems.length === 0, 'a clean table has no problems');
    ok(r.labelCol === 0 && JSON.stringify(r.trialCols) === '[1,2,3]', 'label column 0, trials 1-3 by default');

    /* population SD of row 1 */
    const pop = L.analyze(RAMP, { sd: 'population' });
    ok(near(pop.rows[0].sd, 1.247), 'population SD of row 1 is 1.247: ' + pop.rows[0].sd);
    ok(near(pop.rows[3].sd, Math.sqrt(6)), 'population SD of row 4 is sqrt(6)');

    /* half the range */
    const half = L.analyze(RAMP, { spread: 'halfRange' });
    ok(JSON.stringify(half.rows.map(x => x.err)) === '[1.5,2,2,3,2.5]', 'half-range error bars 1.5 2 2 3 2.5: ' + JSON.stringify(half.rows.map(x => x.err)));
    ok(near(half.rows[0].sd, 1.528), 'the SD is still worked out (sample) with half-range bars');

    /* a word in Trial 2 of row 3, a blank in Trial 3 of row 2 */
    const messy = { headers: RAMP.headers, rows: RAMP.rows.map(x => x.slice()) };
    messy.rows[2][2] = 'spilled';
    messy.rows[1][3] = '';
    const m = L.analyze(messy);
    const text = m.problems.find(p => p.kind === 'text');
    ok(text && text.row === 3 && text.col === 2 && text.header === 'Trial 2' && text.text === 'spilled', 'the word is reported with row 3, column 2 (Trial 2): ' + JSON.stringify(text));
    ok(m.rows[2].n === 2 && near(m.rows[2].mean, 96), 'and not averaged: row 3 is the mean of 95 and 97 = 96, n 2: ' + m.rows[2].mean);
    const blank = m.problems.find(p => p.kind === 'blank');
    ok(blank && blank.row === 2 && blank.col === 3, 'the blank is reported with row 2, column 3');
    ok(m.rows[1].n === 2 && near(m.rows[1].mean, 64) && near(m.rows[1].sd, Math.sqrt(8)), 'row 2 with a blank: n 2, mean 64, SD sqrt(8)');
    ok(m.rows.map(x => x.n).join() === '3,2,2,3,3', 'n per row reflects the blank and the word: ' + m.rows.map(x => x.n).join());
    ok(m.problems.length === 2, 'exactly two problems');

    /* thousands separators, signs, decimals; one trial; no trial */
    const odd = L.analyze({ headers: ['C', 'A', 'B'], rows: [['x', '1,200', '1,000'], ['y', '-2.5', ''], ['z', '', 'n/a']] });
    ok(odd.rows[0].mean === 1100, '"1,200" and "1,000" read as numbers');
    ok(odd.rows[1].n === 1 && odd.rows[1].mean === -2.5 && odd.rows[1].sd === null, 'one trial: mean -2.5, no sample SD');
    ok(L.analyze({ headers: ['C', 'A'], rows: [['y', '4']] }, { sd: 'population' }).rows[0].sd === 0, 'one trial, population: SD 0');
    ok(odd.rows[2].n === 0 && odd.rows[2].mean === null, 'a row with no number has a null mean');
    ok(odd.problems.some(p => p.kind === 'empty' && p.row === 3), 'and is listed as empty');

    /* chosen columns; the label column is never a trial */
    const pick = L.analyze(RAMP, { labelCol: 0, trialCols: [0, 1, 3, 3, 9] });
    ok(JSON.stringify(pick.trialCols) === '[1,3]', 'the label column, repeats and missing columns are dropped: ' + JSON.stringify(pick.trialCols));
    ok(near(pick.rows[0].mean, 32), 'trials 1 and 3 only: (31 + 33) / 2 = 32');

    /* the series and caption */
    const s = L.toSeries(r.rows);
    ok(JSON.stringify(s.categories) === '["5","10","15","20","25"]', 'categories are the labels');
    ok(s.series.length === 1 && s.series[0].label === 'Mean of 3 trials', 'one series, "Mean of 3 trials"');
    ok(near(s.series[0].values[4], 160.333) && near(s.series[0].errors[0], 1.528), 'its values are the means and its errors the SDs');
    ok(L.toSeries(odd.rows).categories.join() === 'x,y', 'a row with no number is left off the series');
    ok(L.trialsPhrase(m.rows) === '2 to 3 trials', 'mixed n: "2 to 3 trials"');
    ok(L.caption(r) === 'Mean of 3 trials. Error bars: ± 1 SD (sample).', 'caption: ' + L.caption(r));
    ok(L.caption(pop) === 'Mean of 3 trials. Error bars: ± 1 SD (population).', 'population caption');
    ok(L.caption(half) === 'Mean of 3 trials. Error bars: ± half the range.', 'half-range caption');

    /* the axis: the top is max(mean + err) x 1.05 moved out to a whole 1-2-5 step (about six intervals) */
    const ax = L.axis(r.rows);
    ok(ax.lo === 0 && ax.hi === 200 && ax.step === 50, 'Ramp axis 0 to 200 by 50: ' + JSON.stringify(ax));
    const axd = L.axis(L.analyze(DISSOLVE).rows);
    ok(axd.lo === 0 && axd.hi === 120 && axd.step === 20, 'Dissolving axis 0 to 120 by 20, not 0 to 200 with the bars in the lower half (98.67 + 3.51 = 102.2): ' + JSON.stringify(axd));
    const wide = L.axis([{ n: 3, mean: 10, err: 8 }]);
    ok(wide.hi === 20, 'the error bar counts: mean 10 + 8 = 18 reaches 20 (the mean alone would stop at 12): ' + JSON.stringify(wide));
    /* a decimal comma is a decimal; a thousands comma is not */
    ok(L.cellOf('1,5').value === 1.5 && L.cellOf('0,500').value === 0.5 && L.cellOf('12,5').value === 12.5 && L.cellOf('-2,25').value === -2.25, 'decimal comma read as a decimal');
    ok(L.cellOf('1,500').value === 1500 && L.cellOf('12,345,678').value === 12345678 && L.cellOf('1,5').kind === 'number' && L.cellOf('1,234.5').value === 1234.5, 'thousands comma still a thousands comma');
    /* AI-311: what could be read two ways is text, flagged, never guessed; and the page's main reader is this one */
    for (const amb of ['1,5,7', ',5', '1.234,5', '1,', '1,2,3', '1,234,5', '1,5.5', '0,500,000', '1,5e3']) {
      const c = L.cellOf(amb);
      ok(c.kind === 'text' && c.ambiguous === true && c.text === amb, 'ambiguous stays text with the flag: ' + amb + ' ' + JSON.stringify(c));
    }
    ok(L.cellOf('red, blue').kind === 'text' && !L.cellOf('red, blue').ambiguous && !L.cellOf('n/a').ambiguous, 'plain words are text without the flag');
    ok(L.cellOf('1,500').value === 1500 && L.cellOf('12,345').value === 12345 && L.cellOf('0,500').value === 0.5 && L.cellOf('1234,567').value === 1234.567 && L.cellOf('1,500.25').value === 1500.25, 'the named cases: 1,500 is 1500, 0,500 is 0.5, 1234,567 is 1234.567');
    ok(L.cellOf('1,5').value === 1.5 && L.cellOf(' 2,75 ').value === 2.75 && L.cellOf('-0,5').value === -0.5 && L.cellOf('1e3').value === 1000 && L.cellOf('1.5').value === 1.5, 'decimal comma, padded, negative, exponent, plain');
    const neg = L.axis([{ n: 2, mean: -4, err: 1 }, { n: 2, mean: 6, err: 1 }]);
    ok(neg.lo < -5 && neg.hi > 7, 'a negative mean gives the axis room below 0: ' + JSON.stringify(neg));

    /* the chart: bars and error bars inside the plot; a reveal on the same axis */
    const built = (shown) => ({ categories: s.categories, means: s.series[0].values, errors: s.series[0].errors, kind: 'bar', shown, xLabel: 'Height (cm)', yLabel: 'Distance rolled (cm)', caption: L.caption(r), axis: ax });
    const svg = L.draw(built(), { title: 'Ramp', showValues: true });
    ok((svg.match(/class="lab-bar"/g) || []).length === 5, 'five bars');
    ok((svg.match(/class="lab-err"/g) || []).length === 5, 'five error bars');
    const plot = /data-plot="([\d. ]+)"/.exec(svg)[1].split(' ').map(Number);
    const ys = [...svg.matchAll(/<g class="lab-err"[^>]*><line x1="[\d.]+" y1="([\d.]+)" x2="[\d.]+" y2="([\d.]+)"/g)].map(x => [Number(x[1]), Number(x[2])]);
    ok(ys.length === 5 && ys.every(([t, b]) => t >= plot[1] && b <= plot[1] + plot[3] + 0.05), 'every error bar is inside the plot area: ' + JSON.stringify({ plot, ys }));
    const barTop = [...svg.matchAll(/class="lab-bar" data-mean="([\d.]+)" x="[\d.]+" y="([\d.]+)"/g)].map(x => [Number(x[1]), Number(x[2])]);
    ok(barTop.length === 5 && barTop[4][1] < barTop[0][1], 'taller means draw taller bars');
    const meanAt = (v) => plot[1] + plot[3] - v / 200 * plot[3];
    ok(barTop.every(([v, y]) => Math.abs(y - meanAt(v)) < 0.1), 'each bar top is at its mean on the 0-200 axis');
    const two = L.draw(built(2), { title: 'Ramp' });
    ok((two.match(/class="lab-bar"/g) || []).length === 2 && /data-y-max="200"/.test(two) && /data-shown="2" data-total="5"/.test(two), 'shown 2: two bars, the same y max 200, 2 of 5');
    ok((two.match(/class="lab-cat"/g) || []).length >= 5, 'shown 2: every category is still on the axis');
    ok(/2 of 5 conditions shown so far: 5 32\.67 ± 1\.53, 10 64 ± 2\./.test(two), 'shown 2: the desc names only the two shown');
    ok(!/160\.33/.test(two), 'shown 2: the hidden means are nowhere in the SVG');
    const zero = L.draw(built(0), {});
    ok(!/class="lab-bar"/.test(zero) && /data-y-max="200"/.test(zero), 'shown 0: empty axes, same y max');
    const line = L.draw(Object.assign(built(), { kind: 'line' }), { showValues: true });
    ok((line.match(/class="lab-point"/g) || []).length === 5 && /class="lab-line"/.test(line), 'line: five points and the line through them');
    const sizes = [...svg.matchAll(/font-size="([\d.]+)"/g)].map(x => Number(x[1]));
    ok(sizes.length > 10 && Math.min(...sizes) >= 20, 'every text is 20 units or more: ' + Math.min(...sizes));
    const esc = L.draw({ categories: ['<b>&'], means: [1], errors: [0], kind: 'bar' }, { title: 'a "q" <i>' });
    ok(!/<b>|<i>/.test(esc) && /&lt;b&gt;&amp;/.test(esc), 'labels and title are escaped');
  } catch (e) { bad.push('threw: ' + e.message); }
  return bad;
}

let failed = 0;
const real = check(load(SRC));
real.forEach(m => { console.log('  FAIL ' + m); failed++; });
console.log(real.length ? '' : 'ChartLab: every check passed on the real module');

/* Mutants: each is a plausible slip, and the checks above must catch every one. */
const MUTANTS = [
  ['divide by n for "sample"', SRC.replace("var divisor = sdMode === 'sample' ? n - 1 : n;", "var divisor = n;")],
  ['use min instead of mean', SRC.replace('res.mean = mean;', 'res.mean = min;')],
  ['average a text cell as 0', SRC.replace("if (cell.kind === 'number') values.push(cell.value);", "if (cell.kind === 'number' || cell.kind === 'text') values.push(cell.value || 0);")],
  ['drop a problem silently', SRC.replace("else problems.push({ row: ri + 1, col: col,", "else if (0) problems.push({ row: ri + 1, col: col,")],
  ['range as max only', SRC.replace('res.range = max - min;', 'res.range = max;')],
  ['half range as the full range', SRC.replace("res.err = spread === 'halfRange' ? (max - min) / 2 : res.sd;", "res.err = spread === 'halfRange' ? (max - min) : res.sd;")],
  ['axis ignores the error bars', SRC.replace('if (r.mean + e > top) top = r.mean + e;', '')],
  ['reveal draws every bar', SRC.replace('for (var i = 0; i < shown; i++) {', 'for (var i = 0; i < n; i++) {')],
];
for (const [name, src] of MUTANTS) {
  if (src === SRC) { console.log('  FAIL mutant did not apply: ' + name); failed++; continue; }
  const caught = check(load(src)).length > 0;
  if (!caught) { console.log('  FAIL mutant survived: ' + name); failed++; }
}
console.log(MUTANTS.length + ' mutants tried');
console.log(failed ? `${failed} failed` : 'all passed');
process.exit(failed ? 1 : 0);
