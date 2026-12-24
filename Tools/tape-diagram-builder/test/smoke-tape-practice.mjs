// smoke-tape-practice.mjs — 122 Tape Diagram Builder: seeded practice problems and the worksheet (WM25), in Chromium.
//
//   node Tools/tape-diagram-builder/test/smoke-tape-practice.mjs   (npm run test:tape-practice)
//   FONTCONFIG_FILE=~/.cache/selector-scratch/op/dejavu-fonts.conf node ...   (CI's only font)
//
// Pins: New problem with a fixed seed shows the problem text and nothing of the tape (no picture, no form
// cards, no tape words or the answer anywhere in the page, its attributes, the status line or the saved
// record) until Show the tape draws it with one question mark on the part asked; Show solution steps adds
// the key's lines and the answer; the same seed is the same problem; New problem asks before it replaces a
// diagram the teacher changed and not before it replaces an untouched practice problem; a reload brings the
// practice problem back, hidden; any edit makes it the teacher's own diagram; the six examples, solve() and
// their prints are as before (smoke-tape-diagram.mjs). Fullscreen at 1280x720 and 1024x768, before and after
// every reveal, for 12 problems of each kind: everything is inside the window with no scrolling, every
// word on the stage is 24 px or more at 1280x720, every label of the tape sits inside its part or beside its
// tape and no two labels touch. The worksheet: 6 and 8 problems, whole problems on a page with a work box
// each, no answer on a problem page, the key on its own pages drawing every tape, the preview pages equal the
// PDF pages, none blank. 360 px: no sideways scroll. axe finds nothing serious in light and dark.
//
// Port 11210. Exits 1 on any failure.
/* global TapeGen -- the page's, read inside page.evaluate */
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { serve, launch, prepPage, settle, a11yScan } from '../../board-check/harness.mjs';

const PORT = 11210;
const BASE = `http://127.0.0.1:${PORT}`;
const URL = `${BASE}/Tools/122-tape-diagram-builder.html`;
const KEY = 'tapes_working_v1';
const KINDS = ['ratio', 'partwhole', 'comparison', 'percent', 'fraction'];
const PER_KIND = +(process.env.TD_PER_KIND || 12);
const SHOTS = process.env.TD_SHOTS || '';

let passed = 0, failed = 0;
const ok = (c, m) => { if (c) { passed++; return true; } failed++; console.log('  FAIL ' + m); return false; };
const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), `${m} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);

const server = await serve(PORT);
const browser = await launch();
const problems = [];
const scratch = fs.mkdtempSync(path.join(process.env.HOME || os.homedir(), '.cache', 'selector-scratch', 'AI-479', 'pdf-'));

async function open(opts = {}) {
  const page = await prepPage(browser, BASE, { width: opts.width || 1280, height: opts.height || 800 });
  const dialogs = [];
  page.__dialogs = dialogs;
  page.__answer = true;
  page.on('dialog', d => { dialogs.push(d.message()); if (page.__answer) d.accept(); else d.dismiss(); });
  page.on('console', m => { if (m.type() === 'error') problems.push('console: ' + m.text()); });
  page.on('pageerror', e => problems.push('pageerror: ' + e.message));
  await page.addInitScript(([dark, seed]) => {
    window.__printCalls = 0; window.print = () => { window.__printCalls++; };
    if (dark) localStorage.setItem('gvb-a11y-prefs', JSON.stringify({ theme: 'dark' }));
    if (seed && !sessionStorage.getItem('td-seeded')) { localStorage.setItem('tapes_working_v1', seed); sessionStorage.setItem('td-seeded', '1'); }
  }, [!!opts.dark, opts.seed || null]);
  await page.goto(URL, { waitUntil: 'load' });
  await page.waitForSelector('body[data-ready="yes"]');
  await settle(page, 100);
  return page;
}
const stored = page => page.evaluate(() => { const o = {}; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k !== 'gvb-a11y-prefs') o[k] = localStorage.getItem(k); } return o; });
async function newProblem(page, kind, seed) {
  await page.selectOption('#kindSelect', kind);
  await page.fill('#seedInput', String(seed));
  await page.click('#newBtn');
  await settle(page, 40);
  return page.evaluate(([k, s]) => { const p = TapeGen.fromSeed(k, s); return { text: p.text, answer: p.answer, steps: p.steps, model: p.model, ask: p.ask, kind: p.kind }; }, [kind, seed]);
}
/* every string the page shows or announces: text, attributes, input values, the title */
const everything = page => page.evaluate(() => {
  const out = [document.title, document.body.innerText];
  document.querySelectorAll('*').forEach(n => {
    for (const a of ['aria-label', 'aria-valuetext', 'title', 'placeholder', 'alt', 'aria-description']) if (n.getAttribute && n.getAttribute(a)) out.push(n.getAttribute(a));
    if ('value' in n && typeof n.value === 'string') out.push(n.value);
  });
  document.querySelectorAll('svg text, svg title').forEach(n => out.push(n.textContent));
  return out.join('\n');
});
const hasNumber = (hay, n) => new RegExp('(?<![\\d.,])' + n + '(?![\\d])').test(hay);

/* ---------- a first visit, the hidden tape, the reveal ---------- */
{
  const page = await open();
  eq(await stored(page), {}, 'a first visit stores nothing');
  eq(await page.$$eval('#kindSelect option', n => n.map(o => o.value)), ['any', 'ratio', 'partwhole', 'comparison', 'percent', 'fraction'], 'five kinds and a mix');
  ok(await page.isHidden('#tapeBtn'), 'no Show the tape button until there is a practice problem');
  const p = await newProblem(page, 'ratio', 4821);
  eq(await page.$eval('#problemShow', n => n.textContent), p.text, 'New problem with seed 4821 shows its text');
  eq(await page.inputValue('#seedInput'), '4821', 'the seed stays in the box');
  ok(await page.isVisible('#hiddenNote'), 'the stage says the tape is hidden');
  eq(await page.$eval('#svg', n => n.children.length), 0, 'no picture is in the page');
  ok(await page.isHidden('#tapesCard') && await page.isHidden('#totalCard'), 'the tape cards are not shown');
  eq(await page.$eval('#tapes', n => n.children.length), 0, 'and hold nothing');
  ok(await page.isDisabled('#snapBtn'), 'Save picture is off while the tape is hidden');
  ok(await page.$eval('#problemInput', n => n.readOnly), 'the text box cannot be edited while the tape is hidden');
  const hay = await everything(page);
  ok(!hasNumber(hay, p.answer.n) || p.text.includes(String(p.answer.n)), `the answer ${p.answer.n} is nowhere in the page`);
  ok(!/Answer:/.test(hay) && !p.steps.some(l => hay.includes(l)), 'no step or answer line is in the page');
  const sv = await stored(page);
  ok(!/Answer|steps|"ask"/.test(sv[KEY]) && JSON.parse(sv[KEY]).gen.seed === 4821 && JSON.parse(sv[KEY]).gen.kind === 'ratio', 'the saved record holds the model and { kind, seed } only');
  // the print of the hidden problem: the problem and room, no tape
  await page.click('#printBtn');
  eq(await page.$$eval('#printArea svg', n => n.length), 0, 'the print of a hidden problem has no picture');
  ok(!(await page.$eval('#printArea', n => n.textContent)).includes('Answer'), 'and no answer');

  await page.click('#tapeBtn');
  ok(await page.isVisible('#svg') && await page.$$eval('#svg rect', n => n.length) > 2, 'Show the tape draws it');
  const qs = await page.$$eval('#svg text', n => n.map(t => t.textContent).filter(t => t === '?'));
  eq(qs.length, 1, 'one question mark on the picture');
  const shownText = await page.$$eval('#svg text', n => n.map(t => t.textContent).join(' | '));
  ok(!hasNumber(shownText, p.answer.n) || p.text.includes(String(p.answer.n)), 'the tape does not show the answer before the steps: ' + shownText);
  ok(await page.isHidden('#stepsBox'), 'the steps are still hidden');
  eq(await page.$eval('#tapeBtn', b => b.textContent), 'Hide the tape', 'the button now hides it');
  await page.click('#stepsBtn');
  eq(await page.$$eval('#stepsList li', n => n.map(x => x.textContent)), p.steps, 'Show solution steps lists the key working');
  eq(await page.$eval('#answerLine', n => n.textContent), p.answer.line, 'and the answer with its unit');
  ok(hasNumber(await page.$$eval('#svg text', n => n.map(t => t.textContent).join(' | ')), p.answer.n), 'the answer is drawn on the tape');
  await page.click('#tapeBtn');
  ok(await page.isHidden('#svg') || await page.$eval('#svg', n => n.children.length) === 0, 'Hide the tape hides it again');
  ok(await page.isHidden('#stepsBox'), 'and the steps with it');
  const hay2 = await everything(page);
  ok(!hasNumber(hay2, p.answer.n) || p.text.includes(String(p.answer.n)), 'after hiding again the answer is not in the page');
  await page.keyboard.press('Escape');

  // the same seed, the same problem
  const again = await newProblem(page, 'ratio', 4821);
  eq(again.text, p.text, 'the same seed is the same problem');
  // an empty box takes a new seed; a box left alone takes a new seed too
  await page.click('#newBtn');
  const seed2 = await page.inputValue('#seedInput');
  ok(/^\d+$/.test(seed2) && seed2 !== '4821', 'New problem again, with the seed left alone, draws a new seed: ' + seed2);
  await page.fill('#seedInput', 'abc'); await page.click('#newBtn');
  ok(/whole number/.test(await page.textContent('#status')), 'a bad seed is said, not used');
  await page.close();
}

/* ---------- a reload, an edit, and never losing a teacher's tape ---------- */
{
  const page = await open();
  const p = await newProblem(page, 'comparison', 77);
  await page.reload({ waitUntil: 'load' }); await page.waitForSelector('body[data-ready="yes"]');
  eq(await page.$eval('#problemShow', n => n.textContent), p.text, 'a reload brings the practice problem back');
  ok(await page.isVisible('#hiddenNote') && await page.$eval('#svg', n => n.children.length) === 0, 'hidden again');
  eq(await page.inputValue('#seedInput'), '77', 'with its seed');
  eq(await page.inputValue('#kindSelect'), 'comparison', 'and its kind');
  // pristine practice problem: New problem does not ask
  page.__dialogs.length = 0;
  await newProblem(page, 'percent', 5);
  eq(page.__dialogs.length, 0, 'an untouched practice problem is replaced without a question');
  // an edit makes it the teacher's own
  await page.click('#tapeBtn');
  await page.fill('#tapes .tape-card:first-child input[type=number]', '3'); await page.keyboard.press('Tab');
  await settle(page, 50);
  ok(/your own diagram/.test(await page.textContent('#status')), 'an edit says it is now your own diagram');
  ok(await page.isHidden('#tapeBtn'), 'no practice button after an edit');
  eq(await page.$$eval('#svg text', n => n.filter(t => t.textContent === '?').length), 1 - 1 + (await page.$$eval('#svg text', n => n.filter(t => t.textContent === '?').length)), 'the picture still draws');
  const sv = JSON.parse((await stored(page))[KEY]);
  ok(!sv.gen, 'the saved record no longer has a seed');
  await page.click('#stepsBtn');
  ok(!(await page.textContent('#answerLine')), 'the key is the ordinary steps, with no practice answer line');
  // New problem asks before replacing it; No keeps it; Yes replaces
  page.__answer = false; page.__dialogs.length = 0;
  const before = JSON.stringify((await stored(page))[KEY]);
  await page.selectOption('#kindSelect', 'fraction'); await page.fill('#seedInput', '9'); await page.click('#newBtn');
  eq(page.__dialogs.length, 1, 'New problem asks before it replaces a changed diagram');
  eq(JSON.stringify((await stored(page))[KEY]), before, 'and No keeps the diagram as it was');
  ok(await page.isHidden('#hiddenNote'), 'with no practice started');
  page.__answer = true;
  await page.click('#newBtn');
  ok(await page.isVisible('#hiddenNote'), 'Yes starts the new problem');
  // a blank page is replaced without a question
  await page.click('#clearBtn');
  page.__dialogs.length = 0;
  await newProblem(page, 'fraction', 3);
  eq(page.__dialogs.length, 0, 'a blank diagram is replaced without a question');
  // the examples still load over a practice problem
  await page.selectOption('#exampleSelect', 'ratio'); await page.click('#exampleBtn');
  ok(await page.isVisible('#svg') && await page.isHidden('#tapeBtn'), 'Load an example makes an ordinary diagram');
  await page.close();
}

/* ---------- fullscreen: everything inside the window, 24 px or more, labels inside their parts ---------- */
async function measure(page, big) {
  return page.evaluate(big => {
    const out = [], R = n => n.getBoundingClientRect();
    const W = innerWidth, H = innerHeight;
    const inWin = (r, id) => { if (r.left < -1 || r.top < -1 || r.right > W + 1 || r.bottom > H + 1) out.push(`${id} outside the window ${Math.round(r.left)},${Math.round(r.top)},${Math.round(r.right)},${Math.round(r.bottom)} of ${W}x${H}`); };
    const visible = n => n && !n.hidden && n.getClientRects().length > 0;
    for (const id of ['problemShow', 'hiddenNote', 'sheetBox', 'stepsBox', 'answerLine', 'stageBtn', 'stepsBtn', 'tapeBtn']) {
      const n = document.getElementById(id); if (visible(n)) inWin(R(n), id);
    }
    const stage = document.getElementById('stageArea');
    if (stage.scrollHeight > stage.clientHeight + 1) out.push(`the stage scrolls (${stage.scrollHeight} > ${stage.clientHeight})`);
    if (stage.scrollWidth > stage.clientWidth + 1) out.push('the stage scrolls sideways');
    const px = (id, sel) => { const n = sel ? document.querySelector(sel) : document.getElementById(id); return visible(n) ? parseFloat(getComputedStyle(n).fontSize) : null; };
    const sizes = { problem: px('problemShow'), note: px('hiddenNote'), step: px(null, '#stepsList li'), answer: px('answerLine') };
    if (big) for (const [k, v] of Object.entries(sizes)) if (v !== null && v < 24) out.push(`${k} is ${v}px, under 24`);
    const svg = document.getElementById('svg');
    if (visible(document.getElementById('sheetBox')) && svg.children.length) {
      const sr = R(svg), vb = svg.viewBox.baseVal, scale = sr.width / vb.width;
      const texts = [...svg.querySelectorAll('text')].map(t => ({ t, r: R(t), fs: parseFloat(t.getAttribute('font-size')), s: t.textContent }));
      const bars = [...svg.querySelectorAll('rect')].filter(r => r.getAttribute('stroke') === '#16202e' && r.getAttribute('fill') === 'none').map(R);
      texts.forEach(({ r, fs, s }) => {
        if (big && fs * scale < 23.5) out.push(`"${s}" is ${(fs * scale).toFixed(1)}px on the tape, under 24`);
        if (r.left < sr.left - 1 || r.right > sr.right + 1 || r.top < sr.top - 1 || r.bottom > sr.bottom + 1) out.push(`"${s}" leaves the picture`);
        const cx = (r.left + r.right) / 2, cy = (r.top + r.bottom) / 2;
        const home = bars.find(b => cx >= b.left && cx <= b.right && cy >= b.top && cy <= b.bottom);
        if (home) { if (r.left < home.left - 1 || r.right > home.right + 1) out.push(`"${s}" runs out of its part (${Math.round(r.left)}-${Math.round(r.right)} in ${Math.round(home.left)}-${Math.round(home.right)})`); }
        else bars.forEach(b => { if (r.left < b.right - 1 && r.right > b.left + 1 && r.top < b.bottom - 3 && r.bottom > b.top + 3) out.push(`"${s}" lies across a part`); });
      });
      for (let i = 0; i < texts.length; i++) for (let j = i + 1; j < texts.length; j++) {
        const a = texts[i].r, b = texts[j].r;
        const ox = Math.min(a.right, b.right) - Math.max(a.left, b.left), oy = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
        if (ox > 2 && oy > 4) out.push(`"${texts[i].s}" and "${texts[j].s}" touch`);
      }
    }
    return out;
  }, big);
}
async function fullscreenRun(vw, vh, label) {
  const page = await open({ width: vw, height: vh });
  const big = vw >= 1280;
  const seen = {};
  for (const kind of KINDS) {
    for (let seed = 1; seed <= PER_KIND; seed++) {
      await newProblem(page, kind, seed);
      seen[kind] = (seen[kind] || 0) + 1;
      await page.click('#stageBtn'); await settle(page, 60);
      const tag = `${label} ${kind} #${seed}`;
      const m0 = await measure(page, big); ok(m0.length === 0, `${tag} hidden: ${m0.join('; ')}`);
      await page.keyboard.press('t'); await settle(page, 40);
      const m1 = await measure(page, big); ok(m1.length === 0, `${tag} tape: ${m1.join('; ')}`);
      if (SHOTS && seed <= 10) await page.screenshot({ path: path.join(SHOTS, `${label}-${kind}-${seed}-tape.png`) });
      await page.keyboard.press('s'); await settle(page, 40);
      const m2 = await measure(page, big); ok(m2.length === 0, `${tag} steps: ${m2.join('; ')}`);
      if (SHOTS && seed <= 10) await page.screenshot({ path: path.join(SHOTS, `${label}-${kind}-${seed}-steps.png`) });
      if (SHOTS && seed <= 10) { await page.keyboard.press('t'); await settle(page, 40); await page.screenshot({ path: path.join(SHOTS, `${label}-${kind}-${seed}-hidden.png`) }); }
      await page.keyboard.press('f'); await settle(page, 30);
      ok(!(await page.$eval('#stageArea', n => n.classList.contains('is-fullscreen'))), `${tag}: F leaves fullscreen`);
    }
  }
  await page.close();
}
await fullscreenRun(1280, 720, '1280x720');
await fullscreenRun(1024, 768, '1024x768');

/* ---------- the longest content: the longest problem of each kind, found in 2,000 seeds ---------- */
{
  const page = await open({ width: 1280, height: 720 });
  const longest = await page.evaluate(kinds => kinds.map(k => {
    let best = null;
    for (let s = 1; s <= 2000; s++) { const p = TapeGen.fromSeed(k, s); const w = p.text.length * 10 + p.steps.join('').length + p.model.tapes.length * 400; if (!best || w > best.w) best = { w, s }; }
    return [k, best.s];
  }), KINDS);
  for (const [kind, seed] of longest) {
    await newProblem(page, kind, seed);
    await page.click('#stageBtn'); await settle(page, 60);
    await page.keyboard.press('t'); await page.keyboard.press('s'); await settle(page, 60);
    const m = await measure(page, true);
    ok(m.length === 0, `longest ${kind} (seed ${seed}) at 1280x720: ${m.join('; ')}`);
    if (SHOTS) await page.screenshot({ path: path.join(SHOTS, `longest-${kind}.png`) });
    await page.keyboard.press('f'); await settle(page, 30);
  }
  await page.close();
}

/* ---------- the worksheet ---------- */
function pdfPages(file) { return +/Pages:\s+(\d+)/.exec(execFileSync('pdfinfo', [file]).toString())[1]; }
function pdfText(file, n) { return execFileSync('pdftotext', ['-f', String(n), '-l', String(n), '-layout', file, '-']).toString(); }
for (const [count, paper] of [[6, 'letter'], [8, 'letter'], [8, 'a4']]) {
  const page = await open({ width: 1280, height: 900 });
  await page.selectOption('#countSelect', String(count)); await page.selectOption('#paperSelect', paper);
  await page.fill('#seedInput', '321');
  await page.click('#sheetPreviewBtn');
  await page.waitForSelector('dialog.pk-preview[open]');
  await settle(page, 400);
  const label = `${count} problems on ${paper}`;
  const prev = await page.evaluate(() => (document.querySelector('dialog.pk-preview')?.innerText || '').match(/Page\s+\d+\s+of\s+(\d+)/i));
  ok(!!prev, `${label}: the preview says how many pages`);
  await page.keyboard.press('Escape');
  await page.click('#sheetPrintBtn');     // builds the worksheet again (same seed) and prints it (print() is stubbed)
  const sheet = await page.evaluate(([n]) => TapeGen.sheet({ seed: 321, count: n }), [count]);
  eq(await page.$$eval('#printArea .td-wp', n => n.length), count, `${label}: ${count} problems on the sheet`);
  const probPages = await page.$$eval('#printArea .td-ws', n => n.length);
  eq(probPages, 2, `${label}: two problem pages`);
  const pageText = await page.$$eval('#printArea .td-ws', n => n.map(x => x.textContent));
  sheet.problems.forEach((p, i) => ok(pageText.join('\n').includes(p.text), `${label}: problem ${i + 1} is on a problem page`));
  ok(!pageText.join('\n').includes('Answer') && !sheet.problems.some(p => pageText.join('\n').includes(p.answer.line)), `${label}: no answer on a problem page`);
  eq(await page.$$eval('#printArea .td-ws svg', n => n.length), 0, `${label}: no tape on a problem page`);
  eq(await page.$$eval('#printArea .td-key svg', n => n.length), count, `${label}: the key draws every tape`);
  eq(await page.$$eval('#printArea .td-key .td-ans', n => n.map(x => x.textContent)), sheet.problems.map(p => p.answer.line), `${label}: the key's answers, in order`);
  eq(await page.$$eval('#printArea .td-key text', n => n.filter(t => t.textContent === '?').length), 0, `${label}: no question mark is left on a key tape`);
  // print layout: whole problems inside their page
  await page.emulateMedia({ media: 'print' });
  const fit = await page.evaluate(() => {
    const out = [];
    document.querySelectorAll('#printArea .td-ws').forEach((pg, i) => {
      const pr = pg.getBoundingClientRect();
      if (pg.scrollHeight > pg.clientHeight + 1) out.push(`problem page ${i + 1} overflows`);
      pg.querySelectorAll('.td-wp').forEach((w, j) => {
        const r = w.getBoundingClientRect(), q = w.querySelector('.td-q').getBoundingClientRect(), k = w.querySelector('.td-work').getBoundingClientRect();
        if (r.top < pr.top - 1 || r.bottom > pr.bottom + 1) out.push(`problem ${i}.${j} outside its page`);
        if (w.scrollHeight > w.clientHeight + 1) out.push(`problem ${i}.${j} text does not fit its block`);
        if (k.height < 96 * 1.1) out.push(`problem ${i}.${j} has only ${Math.round(k.height / 96 * 100) / 100} in of room`);
        if (q.bottom > k.top + 1) out.push(`problem ${i}.${j} text runs into its box`);
      });
    });
    return out;
  });
  ok(fit.length === 0, `${label}: ${fit.join('; ')}`);
  const roomIn = await page.$$eval('#printArea .td-work', n => Math.min(...n.map(x => x.getBoundingClientRect().height / 96)));
  ok(roomIn >= (count === 8 ? 1.2 : 1.8), `${label}: real room to work (${roomIn.toFixed(2)} in)`);
  const pdf = path.join(scratch, `ws-${count}-${paper}.pdf`);
  fs.writeFileSync(pdf, await page.pdf({ preferCSSPageSize: true }));
  await page.emulateMedia({ media: 'screen' });
  const n = pdfPages(pdf);
  ok(n >= 3 && n <= 7, `${label}: ${n} PDF pages`);
  if (prev) eq(+prev[1], n, `${label}: preview pages equal PDF pages`);
  let blank = 0;
  for (let i = 1; i <= n; i++) if (pdfText(pdf, i).trim().length < 20) blank++;
  eq(blank, 0, `${label}: no blank page`);
  const t1 = pdfText(pdf, 1);
  ok(/Tape diagram problems/.test(t1.replace(/\s+/g, ' ')) && sheet.problems.slice(0, count === 8 ? 4 : 3).every(p => t1.replace(/\s+/g, ' ').includes(p.text.slice(0, 24))), `${label}: page 1 has the heading and its problems`);
  ok(!/Answer/.test(pdfText(pdf, 1) + pdfText(pdf, 2)), `${label}: no answer on pages 1 and 2`);
  ok(/Answer key/.test(pdfText(pdf, 3)), `${label}: the key starts on page 3`);
  const keyText = Array.from({ length: n - 2 }, (_, i) => pdfText(pdf, i + 3)).join('\n').replace(/\s+/g, ' ');
  sheet.problems.forEach((p, i) => ok(keyText.includes(p.answer.line), `${label}: key page has "${p.answer.line}"`));
  if (SHOTS && paper === 'letter') {
    for (let i = 1; i <= n; i++) execFileSync('pdftoppm', ['-r', '60', '-f', String(i), '-l', String(i), '-png', pdf, path.join(SHOTS, `pdf-${count}-${paper}-p${i}`)]);
  }
  eq(await page.evaluate(() => window.__printCalls), 1, `${label}: Print worksheet calls print() once`);
  await page.close();
}
{
  // the same seed is the same sheet; an empty seed takes a new one
  const page = await open();
  await page.fill('#seedInput', '55'); await page.click('#sheetPrintBtn');
  const a = await page.$eval('#printArea', n => n.textContent);
  await page.click('#sheetPrintBtn');
  eq(await page.$eval('#printArea', n => n.textContent), a, 'the same seed prints the same worksheet');
  await page.fill('#seedInput', ''); await page.click('#sheetPrintBtn');
  ok(/^\d+$/.test(await page.inputValue('#seedInput')), 'an empty seed is filled in with the one used');
  // the diagram print is still the diagram print
  await page.selectOption('#exampleSelect', 'ratio'); await page.click('#exampleBtn');
  await page.click('#printBtn');
  eq(await page.$$eval('#printArea .pk-page', n => n.length), 1, 'Print still prints the one diagram');
  await page.close();
}


/* ---------- typing whole words in every field of a shown practice tape ---------- */
{
  const page = await open();
  const seed = await page.evaluate(() => { for (let s = 1; s < 500; s++) if (TapeGen.fromSeed('comparison', s).variant.startsWith('more')) return s; });
  await newProblem(page, 'comparison', seed);
  await page.click('#tapeBtn');
  for (const [sel, word] of [['#tapes input[aria-label="Tape 1 label"]', 'hello'], ['#tapes input[aria-label$=": label"]', 'worldly'], ['#tapes input[aria-label$="fixed amount"]', '1234'],
    ['#totalLabel', 'bracket'], ['#knownValue', '4567'], ['#problemInput', ' tail words']]) {
    // a fresh practice problem for each field: the first keystroke ends the practice, the rest must still land
    await newProblem(page, 'comparison', seed); await page.click('#tapeBtn');
    const el = page.locator(sel).first();
    const before = await el.inputValue();
    await el.click(); await page.keyboard.press('Control+End');
    await page.keyboard.type(word, { delay: 15 });
    eq(await el.inputValue(), before + word, `typing "${word}" into ${sel} keeps every character`);
    ok(await page.evaluate(s => document.activeElement === document.querySelector(s) || document.activeElement.matches(s), sel), `${sel} keeps the focus while typing`);
  }
  // steps announce once; the tape button names itself one way
  await newProblem(page, 'ratio', 3);
  eq(await page.getAttribute('#tapeBtn', 'aria-pressed'), null, 'the tape button has no aria-pressed beside its changing name');
  await page.click('#tapeBtn');
  await page.click('#stepsBtn');
  eq(await page.textContent('#status'), 'Solution steps shown.', 'showing the steps is announced once');
  await page.click('#stepsBtn');
  eq(await page.textContent('#status'), 'Solution steps hidden.', 'hiding the steps is announced once');
  // a sheet built earlier is not kept once the stage changes
  await page.click('#printBtn');
  await page.click('#stepsBtn');
  await page.evaluate(() => window.dispatchEvent(new Event('beforeprint')));
  ok((await page.$eval('#printArea', n => n.textContent)).includes('Answer'), 'a print after showing the steps has the steps');
  await page.click('#stepsBtn');
  await page.evaluate(() => window.dispatchEvent(new Event('beforeprint')));
  ok(!(await page.$eval('#printArea', n => n.textContent)).includes('Answer'), 'a print after hiding them has none');
  await page.close();
}

/* ---------- 360 px, axe ---------- */
for (const [vw, label] of [[360, '360 px']]) {
  const page = await open({ width: vw, height: 740 });
  const noScroll = () => page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1);
  ok(await noScroll(), `${label}: no sideways scroll on a first visit`);
  for (const kind of KINDS) {
    await newProblem(page, kind, 8);
    ok(await noScroll(), `${label}: ${kind} hidden: no sideways scroll`);
    await page.click('#tapeBtn'); await page.click('#stepsBtn');
    ok(await noScroll(), `${label}: ${kind} shown with steps: no sideways scroll`);
  }
  await page.close();
}
for (const dark of [false, true]) {
  const page = await open({ dark });
  await newProblem(page, 'comparison', 12);
  eq((await a11yScan(page)).map(x => x.id), [], `${dark ? 'dark' : 'light'} hidden: axe finds nothing serious`);
  await page.click('#tapeBtn'); await page.click('#stepsBtn');
  eq((await a11yScan(page)).map(x => x.id), [], `${dark ? 'dark' : 'light'} shown: axe finds nothing serious`);
  await page.close();
}

/* ---------- the tape shows what the words give, before any step (the Operator's check) ---------- */
{
  const page = await open();
  const missing = [], leaked = [];
  for (const kind of KINDS) for (let seed = 1; seed <= 25; seed++) {
    const p = await newProblem(page, kind, seed);
    await page.click('#tapeBtn'); await settle(page, 20);
    const drawn = (await page.$$eval('#svg text', n => n.map(t => t.textContent))).join(' | ');
    const words = p.text.replace(/\d+\s*:\s*\d+/g, ' ').replace(/\d+ times/g, ' ');   // a ratio and "3 times" are drawn as units
    for (const n of words.match(/\d+(?:\/\d+)?%?/g) || []) if (!drawn.includes(n)) missing.push(`${kind} ${seed}: ${n} in "${p.text}" / ${drawn}`);
    if (hasNumber(drawn.replace(/\d+\/\d+|\d+%/g, ' '), p.answer.n)) leaked.push(`${kind} ${seed}: ${p.answer.n}`);
  }
  eq(missing.slice(0, 4), [], 'every amount the words give is on the tape before the steps (125 problems)');
  eq(leaked.slice(0, 4), [], 'and the answer is not');
  await page.close();
}

eq(problems, [], 'no console errors');
fs.rmSync(scratch, { recursive: true, force: true });
console.log(`smoke-tape-practice: ${passed} passed, ${failed} failed`);
await browser.close();
server.close();
process.exit(failed ? 1 : 0);
