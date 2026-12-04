// smoke-repeating.mjs — 061's repeating decimals (AI-114, improvement F3).
//
//   node Tools/fraction-decimal-percent-drill-generator/test/smoke-repeating.mjs
//   npm run test:fraction-decimal-percent-repeating
//
// Two changes, held down here with literals (smoke-value-range.mjs holds the
// same rules with an oracle over many sheets):
//
//   The key writes a repeating decimal exactly. 1/3 is 0.3 with a bar over
//   the 3 (a span.rep, text-decoration: overline) followed by " repeating"
//   for a screen reader, and 33.3% with the bar over the last 3. A block of
//   more than six digits (17ths and 19ths) is "≈" and the three-place
//   rounding, and then a note under the key, on screen and on the printed key,
//   says what "≈" means. A decimal that ends is written in full (1/16 is
//   0.0625, where it used to be rounded to 0.063).
//
//   Only a decimal that ends within three places is ever given. A sheet fixed
//   at decimal or percent draws no other; a random one gives the fraction
//   instead, and its rows, like a fraction-given sheet's, are the ones the
//   seed always drew (frozen below from golden-old-sheets.json as it stood
//   before AI-114).
//
// Exits 1 on any failure.

import { serve, launch, prepPage, a11yScan } from '../../board-check/harness.mjs';

const PORT = 8804;
const BASE = `http://127.0.0.1:${PORT}`;
const URL_PAGE = BASE + '/Tools/061-fraction-decimal-percent-drill-generator.html';

let passed = 0, failed = 0;
const fails = [];
const ok = (cond, label) => {
  if (cond) { passed++; return true; }
  failed++; fails.push(label); console.log('  FAIL ' + label); return false;
};
const eq = (a, b, label) => ok(JSON.stringify(a) === JSON.stringify(b), `${label} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);

const gcd = (a, b) => (b === 0 ? a : gcd(b, a % b));
// the reduced denominator of "3/4", "7/4", "1 3/4" or "-1 3/4"
function reducedDen(text) {
  const m = /^-?(?:(\d+) )?(\d+)\/(\d+)$/.exec(text);
  if (!m) return null;
  const den = Number(m[3]);
  const num = Number(m[1] || 0) * den + Number(m[2]);
  return den / gcd(num, den);
}

const server = await serve(PORT);
const browser = await launch();
const page = await prepPage(browser, BASE, { width: 1100, height: 900 });
await page.goto(URL_PAGE, { waitUntil: 'domcontentloaded' });

// each key row: text (textContent), cls, html, and n, the notation: barred digits in [brackets], screen-reader words left out
const keyRows = () => page.evaluate(() => [...document.querySelectorAll('#keyTable tr')].slice(1)
  .map((tr) => [...tr.children].slice(1).map((c) => {
    const k = c.cloneNode(true);
    k.querySelectorAll('.sr-only').forEach((x) => x.remove());
    k.querySelectorAll('.rep').forEach((x) => { x.textContent = '[' + x.textContent + ']'; });
    return { text: c.textContent, cls: c.className, html: c.innerHTML, n: k.textContent };
  })));
async function load(settings) {
  await page.evaluate((s) => localStorage.setItem('fdp_settings_v1', JSON.stringify(s)), settings);
  await page.reload({ waitUntil: 'domcontentloaded' });
  return keyRows();
}
const base = (o) => ({ difficulty: 'hard', givenForm: 'random', rowCount: 30, lockSeed: true, seed: 1, ...o });

/* ── 1. the literals ─────────────────────────────────────────────────────── */
{
  const EXPECT = {
    '1/3': ['0.[3]', '33.[3]%'], '2/3': ['0.[6]', '66.[6]%'],
    '1/6': ['0.1[6]', '16.[6]%'], '5/6': ['0.8[3]', '83.[3]%'],
    '1/7': ['0.[142857]', '14.[285714]%'], '1/9': ['0.[1]', '11.[1]%'],
    '1/11': ['0.[09]', '9.[09]%'], '1/12': ['0.08[3]', '8.[3]%'],
    '1/17': ['≈0.059', '≈5.9%'], '1/19': ['≈0.053', '≈5.3%'],
    '1/16': ['0.0625', '6.25%'], '1/8': ['0.125', '12.5%'], '3/4': ['0.75', '75%']
  };
  const seen = new Map();
  let html13 = null;
  const missing = () => Object.keys(EXPECT).filter((k) => !seen.has(k));
  for (let seed = 1; missing().length && seed < 400; seed++) {
    for (const r of await load(base({ seed, givenForm: 'fraction' }))) {
      seen.set(r[0].n, [r[1].n, r[2].n]);
      if (r[0].n === '1/3') html13 = [r[1].html, r[2].html];
    }
  }
  eq(missing(), [], 'every literal row was drawn on a hard fraction-given sheet');
  const wrong = Object.keys(EXPECT).filter((k) => seen.has(k) && JSON.stringify(seen.get(k)) !== JSON.stringify(EXPECT[k]));
  eq(wrong.map((k) => `${k} -> ${seen.get(k)}`), [], 'and each reads as written here, a bar over the repeating block');
  eq(html13, ['0.<span class="rep">3</span><span class="sr-only"> repeating</span>', '33.<span class="rep">3</span><span class="sr-only"> repeating</span>%'],
    '1/3 is the digits, a barred span and " repeating" for a screen reader');

  // the bar is drawn and the words are not
  const look = await page.evaluate(() => {
    const rep = document.querySelector('#keyTable .rep');
    const sr = document.querySelector('#keyTable .sr-only');
    const box = sr.getBoundingClientRect();
    return { line: getComputedStyle(rep).textDecorationLine, srW: box.width, srH: box.height };
  });
  eq(look.line, 'overline', 'a repeating block has a line over it');
  ok(look.srW <= 1 && look.srH <= 1, `and " repeating" takes no room on screen (${look.srW}x${look.srH})`);
}

/* ── 2. the note under the key ───────────────────────────────────────────── */
{
  // seed 20261003, hard, fraction given: 11/17 is its first row
  await load(base({ seed: 20261003, givenForm: 'fraction' }));
  const note = () => page.evaluate(() => ['keyNote', 'printKeyNote'].map((id) => {
    const el = document.getElementById(id);
    return { hidden: el.hidden, text: el.textContent, shown: !!(el.offsetWidth || el.offsetHeight) };
  }));
  await page.click('.tab-btn[data-view="key"]');
  let [onScreen] = await note();
  eq([onScreen.hidden, onScreen.shown], [false, true], 'a key with a 17ths row shows the note');
  eq(onScreen.text, '≈ means the decimal repeats in a block too long to show, so it is rounded to three decimal places (the percent to one decimal place).', 'and it says what ≈ means');
  await page.evaluate(() => { window.print = () => {}; });
  await page.click('#printKeyBtn');
  const [, printed] = await note();
  eq([printed.hidden, printed.text], [false, onScreen.text], 'the printed key carries the same note');
  await page.emulateMedia({ media: 'print' });
  const inPrint = await page.evaluate(() => {
    const el = document.getElementById('printKeyNote');
    return !!(el.offsetWidth || el.offsetHeight) && getComputedStyle(el).visibility === 'visible';
  });
  await page.emulateMedia({ media: 'screen' });
  ok(inPrint, 'and it is on the paper');

  // a medium sheet has no 17ths or 19ths: no note
  await load(base({ difficulty: 'medium', seed: 2026 }));
  [onScreen] = await note();
  eq([onScreen.hidden, onScreen.text], [true, ''], 'a key with nothing rounded has no note');
}

/* ── 3. a given decimal or percent always ends ───────────────────────────── */
{
  const bad = [];
  let rows = 0, dens = new Set();
  for (const givenForm of ['decimal', 'percent']) {
    for (const difficulty of ['medium', 'hard']) {
      for (const [range, negatives] of [['proper', undefined], ['both', true]]) {
        for (let seed = 1; seed <= 20; seed++) {
          const sheet = await load(base({ givenForm, difficulty, range, negatives, seed }));
          for (const r of sheet) {
            rows++;
            const d = reducedDen(r[0].n);
            dens.add(d);
            const gi = givenForm === 'decimal' ? 1 : 2;
            if (d == null || 1000 % d !== 0) bad.push(`${givenForm}/${difficulty}/${range}/${seed}: ${r[0].n}`);
            if (r[gi].cls !== 'given') bad.push(`${givenForm}/${difficulty}/${range}/${seed}: the ${givenForm} is not the given cell`);
            if (/[[≈]/.test(r[gi].n)) bad.push(`${givenForm}/${difficulty}/${range}/${seed}: given ${r[gi].n}`);
          }
        }
      }
    }
  }
  eq(bad.slice(0, 5), [], `${rows} rows on decimal- and percent-given sheets: every one ends within three places (${bad.length} do not)`);
  eq([...dens].sort((a, b) => a - b), [2, 4, 5, 8, 10, 20, 25, 50, 100], 'and they still use every such denominator, 8, 25 and 100 among them');

  // random sheets: when the decimal or percent is given, it ends; otherwise the fraction is given
  const badRandom = [];
  let moved = 0;
  for (const difficulty of ['medium', 'hard']) {
    for (let seed = 1; seed <= 20; seed++) {
      for (const r of await load(base({ difficulty, seed }))) {
        const d = reducedDen(r[0].n);
        const gi = r.findIndex((c) => c.cls === 'given');
        if (gi > 0 && 1000 % d !== 0) badRandom.push(`${difficulty}/${seed}: ${r[0].n} with the ${gi === 1 ? 'decimal' : 'percent'} given`);
        if (gi === 0 && 1000 % d !== 0) moved++;
      }
    }
  }
  eq(badRandom.slice(0, 5), [], 'a random sheet gives a decimal or percent only when it ends');
  ok(moved > 100, `and gives the fraction for the rest (${moved} rows over 40 sheets)`);
}

/* ── 4. the rows themselves did not move ─────────────────────────────────── */
{
  // fraction columns of 30-row sheets read off the page before AI-114 (golden-old-sheets.json at f364c23b)
  const FROZEN = [
    [{ difficulty: 'hard', givenForm: 'fraction', seed: 1 }, ['1/13', '11/12', '3/10', '9/13', '9/10', '1/2', '1/2', '1/6', '1/11', '7/9', '2/7', '1/2', '10/13', '2/7', '4/7', '3/16', '7/15', '15/16', '2/3', '1/4', '2/9', '3/4', '1/6', '1/7', '11/13', '5/6', '2/5', '5/7', '9/10', '13/15']],
    [{ difficulty: 'hard', givenForm: 'fraction', seed: 20261003 }, ['11/17', '4/7', '2/15', '9/14', '2/5', '19/20', '7/13', '1/7', '1/2', '1/5', '1/7', '1/2', '5/6', '5/6', '1/8', '1/5', '2/7', '2/3', '13/14', '7/13', '2/5', '7/17', '1/3', '6/17', '6/19', '6/13', '1/4', '2/11', '1/3', '1/2']],
    [{ difficulty: 'hard', givenForm: 'random', seed: 7 }, ['1/2', '8/15', '3/10', '4/15', '1/2', '3/8', '6/7', '2/9', '1/4', '1/8', '7/12', '3/5', '1/17', '3/8', '2/3', '1/2', '2/3', '1/8', '6/19', '5/14', '13/15', '11/17', '1/2', '17/18', '12/13', '5/6', '4/11', '3/4', '5/6', '5/7']],
    [{ difficulty: 'hard', givenForm: 'random', seed: 4294967295 }, ['4/19', '16/19', '1/2', '17/20', '3/4', '7/8', '1/2', '15/19', '1/4', '2/7', '3/10', '1/5', '7/12', '6/7', '1/2', '5/8', '4/5', '3/5', '5/9', '1/2', '3/19', '1/6', '7/12', '1/2', '4/7', '3/8', '7/8', '3/5', '3/11', '5/19']],
    [{ difficulty: 'medium', givenForm: 'random', seed: 2026 }, ['1/3', '1/5', '4/5', '1/2', '1/5', '2/5', '1/8', '3/4', '19/25', '1/2', '4/5', '2/25', '4/5', '4/5', '2/5', '19/100', '7/25', '2/3', '19/25', '1/2', '11/20', '37/100', '1/3', '9/50', '1/2', '9/10', '31/50', '1/2', '1/2', '79/100']]
  ];
  for (const [s, want] of FROZEN) {
    const rows = await load(base(s));
    eq(rows.map((r) => r[0].n), want, `${s.difficulty} ${s.givenForm}-given seed ${s.seed}: the fraction column is the one it always was`);
  }
}

/* ── 5. axe, with bars and the note on screen ────────────────────────────── */
{
  await load(base({ seed: 20261003, givenForm: 'fraction', rowCount: 12 }));
  await page.click('.tab-btn[data-view="key"]');
  const v = await a11yScan(page, { impact: 'serious' });
  eq(v.map((x) => x.id), [], 'no serious or critical axe violation on a key with bars and the note');
}

eq(page.__errs.length, 0, 'no page/console errors: ' + JSON.stringify(page.__errs));
eq(page.__blocked.length, 0, 'nothing tried to leave the site: ' + JSON.stringify(page.__blocked));

await browser.close();
server.close();

console.log(`\n${passed} passed, ${failed} failed`);
if (failed) { fails.forEach((f) => console.log('  - ' + f)); process.exit(1); }
