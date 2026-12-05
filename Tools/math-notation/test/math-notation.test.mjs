// math-notation.test.mjs — _shared/math-notation.js (MathNotation) and math-notation.css (G04 step 2). Pure Node.
// The parser moved from 041's fsb-math.js unchanged; 041's own smoke-math.mjs still holds every
// one of its old assertions against the moved file. This suite holds what is new: the two number
// helpers frac() and mixed(), the stylesheet that left 041's <style>, and that 041 loads both.
//   node Tools/math-notation/test/math-notation.test.mjs   (npm run test:math-notation)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import '../../../_shared/math-notation.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const M = globalThis.MathNotation;
let passed = 0, failed = 0;
const ok = (cond, label) => { if (cond) passed++; else { failed++; console.log('  FAIL ' + label); } };
const eq = (a, b, label) => ok(a === b, `${label} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);

console.log('MathNotation — shared notation');

/* ── the API ───────────────────────────────────────────────────────────── */
for (const k of ['toHtml', 'toText', 'hasMarkup', 'parse', 'frac', 'mixed']) eq(typeof M[k], 'function', k + ' is a function');
eq(M.GREEK.pi, 'π', 'GREEK is exported');
eq(globalThis.FsbMath, undefined, 'the old FsbMath name is gone');

/* ── frac(n, d) ────────────────────────────────────────────────────────── */
const FRAC34 = '<span class="fm" role="math" aria-label="(3)/(4)"><span aria-hidden="true">' +
  '<span class="fm-frac"><span class="fm-num">3</span><span class="fm-den">4</span></span></span></span>';
eq(M.frac(3, 4), FRAC34, 'frac(3, 4), the exact markup');
eq(M.frac('3', '4'), FRAC34, 'digit strings are numbers');
for (let n = 0; n <= 24; n++) {
  for (const d of [1, 2, 3, 4, 5, 6, 8, 10, 12, 100]) {
    eq(M.frac(n, d), M.toHtml('\\frac{' + n + '}{' + d + '}'), `frac(${n}, ${d}) is toHtml('\\frac{${n}}{${d}}')`);
  }
}
eq(M.frac(1, 0), M.toHtml('\\frac{1}{0}'), 'a zero denominator is drawn as typed, not judged');
eq(M.frac(123456789, 1000), M.toHtml('\\frac{123456789}{1000}'), 'large whole numbers');
eq(M.frac('07', '4'), M.toHtml('\\frac{7}{4}'), 'a leading zero in a digit string is dropped');
eq(M.toText('\\frac{3}{4}'), '(3)/(4)', 'its spoken text');

// anything that is not a non-negative whole number is the escaped text n/d
eq(M.frac(-1, 2), '-1/2', 'a negative numerator');
eq(M.frac(1, -2), '1/-2', 'a negative denominator');
eq(M.frac(1.5, 2), '1.5/2', 'a decimal');
eq(M.frac(NaN, 2), 'NaN/2', 'NaN');
eq(M.frac(Infinity, 2), 'Infinity/2', 'Infinity');
eq(M.frac(2 ** 60, 2), String(2 ** 60) + '/2', 'past a safe integer');
eq(M.frac(' 3', '4'), ' 3/4', 'a padded string');
eq(M.frac('3x', '4'), '3x/4', 'letters');
eq(M.frac('<b>', '&'), '&lt;b&gt;/&amp;', 'markup is escaped');
eq(M.frac('1}{2', '3'), '1}{2/3', 'braces cannot break out into notation');
eq(M.frac(null, undefined), '/', 'null and undefined are empty');
eq(M.frac({}, []), '/', 'objects are empty, never "[object Object]"');
eq(M.frac('', 4), '/4', 'an empty string');
eq(M.frac('1234567890123456', 2), '1234567890123456/2', 'a digit string past 15 digits');

/* ── mixed(whole, n, d) ────────────────────────────────────────────────── */
const MIXED = '<span class="fm" role="math" aria-label="1 and 3/4"><span aria-hidden="true">1' +
  '<span class="fm-frac"><span class="fm-num">3</span><span class="fm-den">4</span></span></span></span>';
eq(M.mixed(1, 3, 4), MIXED, 'mixed(1, 3, 4), the exact markup');
eq(M.mixed('1', '3', '4'), MIXED, 'digit strings');
eq((M.mixed(12, 5, 8).match(/role="math"/g) || []).length, 1, 'one role="math" span');
ok(M.mixed(12, 5, 8).includes('aria-label="12 and 5/8"'), 'the label says "12 and 5/8"');
ok(M.mixed(12, 5, 8).includes('<span aria-hidden="true">12<span class="fm-frac">'), 'the whole number, then the stacked fraction');
const inner = (s) => s.slice(s.indexOf('<span class="fm-frac">'), -'</span></span>'.length);
eq(inner(M.mixed(2, 1, 3)), inner(M.frac(1, 3)), 'the fraction inside mixed() is the one frac() draws');
eq(M.mixed(0, 1, 2).includes('aria-label="0 and 1/2"'), true, 'a zero whole number is still drawn');
eq(M.mixed(-1, 3, 4), '-1 3/4', 'a negative whole number is the text');
eq(M.mixed(1, 3.5, 4), '1 3.5/4', 'a decimal part is the text');
eq(M.mixed('<i>', 1, 2), '&lt;i&gt; 1/2', 'markup is escaped');
eq(M.mixed(null, 1, 2), ' 1/2', 'null is empty');

/* ── the stylesheet and 041 ────────────────────────────────────────────── */
const css = fs.readFileSync(path.join(ROOT, '_shared/math-notation.css'), 'utf8');
const RULES = [
  '.fm{white-space:nowrap}',
  '.fm sup,.fm sub{font-size:.7em;line-height:0}',
  '.fm-frac{display:inline-flex;flex-direction:column;vertical-align:middle;text-align:center;margin:0 .15em}',
  '.fm-num{border-bottom:1.5px solid currentColor;padding:0 .2em .05em}',
  '.fm-den{padding:.05em .2em 0}',
  '.fm-root{display:inline-flex;align-items:flex-end}',
  '.fm-rootidx{margin-right:-.1em;align-self:flex-start}',
  '.fm-rb{border-top:1.5px solid currentColor;padding:0 .12em;margin-left:-.05em}'
];
for (const r of RULES) ok(css.includes(r + '\n'), 'math-notation.css holds ' + r.split('{')[0]);
ok(!/#[0-9a-f]{3,6}\b|rgb\(/i.test(css.replace(/\/\*[\s\S]*?\*\//g, '')), 'no literal colour: bars are currentColor');

const page = fs.readFileSync(path.join(ROOT, 'Tools/041-formula-sheet-builder.html'), 'utf8');
ok(page.includes('<script src="../_shared/math-notation.js"></script>'), '041 loads the shared script');
const styleEnd = page.indexOf('</style>');
const link = page.indexOf('<link rel="stylesheet" href="../_shared/math-notation.css">');
ok(link > styleEnd && page.slice(styleEnd, link).split('\n').length <= 3, '041 links the stylesheet straight after its own <style>, where the rules sat');
ok(!/\.fm[-{ ]/.test(page.slice(page.indexOf('<style>'), styleEnd)), '041\'s own <style> no longer holds .fm rules');
ok(!/FsbMath|fsb-math/.test(page), '041 names neither FsbMath nor fsb-math.js');
ok(!fs.existsSync(path.join(ROOT, 'Tools/formula-sheet-builder/fsb-math.js')), 'fsb-math.js is gone');

const sw = fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8');
for (const f of ['_shared/math-notation.js', '_shared/math-notation.css']) {
  eq(sw.split('"' + f + '"').length - 1, 2, f + ' is in SHELL_URLS and PRECACHE_URLS');
}

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
