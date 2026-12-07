// _record-golden.mjs: writes golden-old.json, the output of 082's formatters as they were
// BEFORE they moved into cg-format.js (Improvement list E14, session 1). It reads the page
// from git at a fixed commit, cuts its formatting code (from `var MONTHS` to the end of
// `headingFor`) out of the inline script, runs that code in Chromium (esc() leans on the DOM,
// so the browser is the only faithful place to run it) and stores, for every fixture in
// _fixtures.mjs, the exact string formatCitation() returned in each style, plus sortKeyFor()
// and headingFor(). format.test.mjs then holds CgFormat to it byte for byte.
//
//   node Tools/citation-generator/test/_record-golden.mjs [ref]      (default ref: cb1ee138)
//
// Run once; rerunning at the same ref writes the same file. Binds no port.
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
import { launch, SITE } from '../../board-check/harness.mjs';
import { FIXTURES, STYLES } from './_fixtures.mjs';

const REF = process.argv[2] || 'cb1ee138';
const html = execFileSync('git', ['show', `${REF}:Tools/082-citation-generator.html`], { cwd: SITE, encoding: 'utf8' });
const start = html.indexOf('  var MONTHS = [');
const headIdx = html.indexOf('  function headingFor(style) {');
const end = html.indexOf('\n  }\n', headIdx) + 4;
if (start < 0 || headIdx < 0 || end < headIdx) throw new Error('could not find the formatting code in the page at ' + REF);
const code = html.slice(start, end);

const browser = await launch();
const page = await browser.newPage();
await page.setContent('<!DOCTYPE html><html><body></body></html>');
const out = await page.evaluate(({ code, fixtures, styles }) => {
  // eslint-disable-next-line no-new-func
  const api = new Function(code + '\nreturn { formatCitation: formatCitation, sortKeyFor: sortKeyFor, headingFor: headingFor };')();
  const res = { headings: {}, fixtures: {} };
  styles.forEach(s => { res.headings[s] = api.headingFor(s); });
  fixtures.forEach(fx => {
    const r = { type: fx.type, sortKey: api.sortKeyFor(fx.fields) };
    styles.forEach(s => { r[s] = api.formatCitation(s, fx.type, fx.fields); });
    res.fixtures[fx.name] = r;
  });
  return res;
}, { code, fixtures: FIXTURES, styles: STYLES });
await browser.close();

const golden = { recordedFrom: `${REF}:Tools/082-citation-generator.html (the inline formatters, before cg-format.js)`, ...out };
fs.writeFileSync(new URL('./golden-old.json', import.meta.url), JSON.stringify(golden, null, 2) + '\n');
console.log(`wrote golden-old.json: ${FIXTURES.length} fixtures x ${STYLES.length} styles from ${REF}`);
