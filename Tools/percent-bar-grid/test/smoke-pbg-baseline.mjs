// smoke-pbg-baseline.mjs — the four older tabs of 100 Percent Bar & Grid must not change when the
// Money tab is added (AI-473, WM20). A golden file (pbg-baseline.golden.json), written from the page
// as it was on main at v1034, holds for each scenario the equation line, the work line, the legend,
// the live sentence, the note, a SHA-256 of the grids', the bar's and the printed sheet's markup and
// the saved settings JSON. This suite loads the same scenarios and compares.
//
//   node Tools/percent-bar-grid/test/smoke-pbg-baseline.mjs           (npm run test:percent-bar-grid-baseline)
//   node Tools/percent-bar-grid/test/smoke-pbg-baseline.mjs --update  (rewrites the golden: only for a change you meant)
//
// A damaged or unknown saved tab ("bogus", or a Money panel an older page has never heard of) must
// open the first tab, never fail. Port 11081. Exits 1 on any failure.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { serve, launch, prepPage, settle } from '../../board-check/harness.mjs';

const PORT = 11081;
const BASE = `http://127.0.0.1:${PORT}`;
const URL = `${BASE}/Tools/100-percent-bar-grid.html`;
const GOLDEN = path.join(path.dirname(fileURLToPath(import.meta.url)), 'pbg-baseline.golden.json');
const UPDATE = process.argv.includes('--update');
const sha = s => crypto.createHash('sha256').update(s).digest('hex').slice(0, 16);

const SCENARIOS = [
  { name: 'defaults', settings: null },
  { name: 'of 12.5 of 80', settings: { tab: 'of', pct: { of: 125 }, whole: 8000 } },
  { name: 'of 120 dollars', settings: { tab: 'of', pct: { of: 1200 }, whole: 123456, money: true } },
  { name: 'of 300 half', settings: { tab: 'of', half: true, pct: { of: 3000 }, whole: 100 } },
  { name: 'change up', settings: { tab: 'change', old: 6000, now: 7500 } },
  { name: 'change down about', settings: { tab: 'change', old: 8000, now: 6000, money: true } },
  { name: 'change about', settings: { tab: 'change', old: 3000, now: 4000 } },
  { name: 'change none', settings: { tab: 'change', old: 5000, now: 5000 } },
  { name: 'change too big', settings: { tab: 'change', old: 100, now: 100000 } },
  { name: 'discount', settings: { tab: 'discount', pct: { discount: 250 }, price: 4000 } },
  { name: 'discount 100', settings: { tab: 'discount', pct: { discount: 1000 }, price: 1999 } },
  { name: 'extra', settings: { tab: 'extra', pct: { extra: 80 }, price: 2000 } },
  { name: 'extra 33.3', settings: { tab: 'extra', pct: { extra: 333 }, price: 3333 } },
  { name: 'bogus tab', settings: { tab: 'bogus', pct: { of: 200 } } },
  { name: 'damaged', settings: { tab: 7, half: 'yes', pct: { of: -5, discount: 5000 }, whole: 'x', old: 0 } },
];

const server = await serve(PORT);
const browser = await launch();
const errors = [];
const out = {};
try {
  for (const sc of SCENARIOS) {
    const page = await prepPage(browser, BASE, { width: 1280, height: 900 });
    page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
    page.on('pageerror', e => errors.push(e.message));
    await page.addInitScript(s => {
      window.print = () => {};
      if (s && localStorage.getItem('pbg:settings') === null) localStorage.setItem('pbg:settings', s);
    }, sc.settings ? JSON.stringify(sc.settings) : null);
    await page.goto(URL, { waitUntil: 'load' });
    await settle(page, 600);
    const snap = await page.evaluate(() => {
      window.dispatchEvent(new Event('beforeprint'));
      const t = id => document.getElementById(id).textContent;
      return {
        tab: [...document.querySelectorAll('[role=tab]')].filter(b => b.getAttribute('aria-selected') === 'true').map(b => b.dataset.tab),
        eq: t('eqLine'), work: t('eqWork'), live: t('live'), note: t('inputNote'), legend: t('legend'), barLabel: t('barLabel'), gridNote: t('gridNote'),
        grids: document.getElementById('grids').innerHTML, bar: document.getElementById('bar').innerHTML,
        sheet: document.getElementById('printArea').innerHTML, saved: localStorage.getItem('pbg:settings'),
      };
    });
    for (const k of ['grids', 'bar', 'sheet']) snap[k] = sha(snap[k]);
    out[sc.name] = snap;
    await page.context().close();
  }
} finally { await browser.close(); server.close(); }

if (UPDATE) { fs.writeFileSync(GOLDEN, JSON.stringify(out, null, 1) + '\n'); console.log('wrote ' + GOLDEN); process.exit(0); }
const gold = JSON.parse(fs.readFileSync(GOLDEN, 'utf8'));
let passed = 0, failed = 0;
for (const name of Object.keys(gold)) {
  for (const k of Object.keys(gold[name])) {
    const a = JSON.stringify(out[name]?.[k]), b = JSON.stringify(gold[name][k]);
    if (a === b) passed++; else { failed++; console.log(`  FAIL ${name} / ${k}: got ${a}, want ${b}`); }
  }
}
if (errors.length) { failed++; console.log('  FAIL console errors: ' + errors.slice(0, 3).join(' | ')); }
console.log(`${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
