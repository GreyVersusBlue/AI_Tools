// smoke-punnett-pedigree.mjs — 103 Punnett Square Lab's pedigree view in a real browser (WS10 part 3, AI-492).
//
//   node Tools/punnett/test/smoke-punnett-pedigree.mjs   (npm run test:punnett-pedigree)
//   FONTCONFIG_FILE=<dejavu.conf> node ...               (CI draws with DejaVu Sans only: run it both ways)
//
// What it holds: the view is offered for roan cattle, ABO and x-linked and for no other set; it opens on the two
// parents; "Add a child" offers exactly the genotypes the cross can give; circles for females and squares for
// males, shading full for the one shaded type, half for a carrier (x-linked only, never on a son); a partner for
// generation III is the teacher's choice among what fits the child's sex, and the children of the couple are only
// what their cross gives; up to four children each; Undo takes back one addition at a time; changing the parents
// starts the pedigree again; a link carries it and drops what the cross cannot give; a question closes it; the
// sheet prints it; every word is 24px or more and inside the window (1280x720 and 1024x768, fullscreen).
// Exits 1 on any failure.

import { serve, launch, prepPage, settle, a11yScan } from '../../board-check/harness.mjs';
import { stageReport, fitReport } from './_pn-measure.mjs';

const PORT = 11511;
const BASE = `http://127.0.0.1:${PORT}`;
const URL_PAGE = BASE + '/Tools/103-punnett-square-lab.html';

let passed = 0, failed = 0;
const ok = (cond, label) => { if (cond) { passed++; return true; } failed++; console.log('  FAIL ' + label); return false; };
const eq = (a, b, label) => ok(JSON.stringify(a) === JSON.stringify(b), `${label} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);
const pdfPageCount = buf => (buf.toString('latin1').match(/\/Type\s*\/Page[^s]/g) || []).length;

const server = await serve(PORT);
const browser = await launch();
try {
  const page = await prepPage(browser, BASE, { width: 1920, height: 1080 });
  await page.goto(URL_PAGE);
  await settle(page, 300);
  const cross = c => page.evaluate(c => window.pn.setCross(c), c);
  const view = v => page.check(`[data-sim-control="view"] input[value="${v}"]`);
  const nodes = () => page.evaluate(() => [...document.querySelectorAll('#pedSvg text')].filter(t => /^(I|II|III)-\d$/.test(t.textContent))
    .map(t => t.textContent).sort((a, b) => a.length - b.length || a.localeCompare(b)));
  const shapes = () => page.evaluate(() => [...document.querySelectorAll('#pedSvg .pn-person:not(path)')].map(s => s.tagName + ':' + (s.getAttribute('fill') === 'var(--ink)' ? 'full' : 'empty')));
  const halves = () => page.evaluate(() => document.querySelectorAll('#pedSvg path.pn-person').length);
  const options = id => page.evaluate(i => [...document.querySelectorAll(`[data-sim-control="${i}"] option, [data-sim-control="${i}"] input`)].map(x => x.value), id);
  const press = id => page.click(`[data-sim-control="${id}"] button`);
  const labels = () => page.evaluate(() => [...document.querySelectorAll('#pedList li')].map(l => l.textContent));

  /* ── the view is offered where a pedigree makes sense, and only there ── */
  for (const set of ['shape', 'colour', 'flower', 'snap', 'two']) {
    await cross({ set, p1: set === 'two' ? 'RrYy' : set === 'colour' ? 'Yy' : set === 'flower' ? 'Pp' : 'Rr', p2: set === 'two' ? 'RrYy' : set === 'colour' ? 'Yy' : set === 'flower' ? 'Pp' : 'Rr' });
    eq(await page.evaluate(() => [document.querySelectorAll('[data-sim-control="view"]').length, document.getElementById('pedBox').hidden]), [0, true], `${set}: no view choice and no pedigree (a plant cross is not a family)`);
  }
  for (const set of ['roan', 'abo', 'xlinked']) {
    await cross({ set, p1: set === 'roan' ? 'RW' : set === 'abo' ? 'Ai' : 'Bb', p2: set === 'roan' ? 'RW' : set === 'abo' ? 'Bi' : 'BY' });
    eq(await options('view'), ['square', 'pedigree'], `${set}: the view choice is offered`);
  }

  /* ── x-linked: carrier mother x typical father ── */
  await cross({ set: 'xlinked', p1: 'Bb', p2: 'BY' });
  await view('pedigree'); await settle(page, 100);
  eq(await page.evaluate(() => [document.getElementById('pedBox').hidden, document.querySelector('.pn-scene').hidden, window.pn.state.view]), [false, true, 'pedigree'], 'the stage shows the pedigree instead of the square');
  eq(await nodes(), ['I-1', 'I-2'], 'it opens on the two parents');
  eq(await shapes(), ['circle:empty', 'rect:empty'], 'a circle (mother) and a square (father), neither fully shaded');
  eq(await halves(), 1, 'the carrier mother is half shaded');
  eq(await options('cg'), ['BB', 'Bb', 'BY', 'bY'], '"Add a child" offers exactly what the cross can give');
  eq(await page.evaluate(() => document.querySelectorAll('[data-sim-control="cs"]').length), 0, 'x-linked: no sex choice, the genotype decides');
  for (const g of ['BB', 'Bb', 'BY', 'bY']) { await page.selectOption('[data-sim-control="cg"] select', g); await press('addKid'); }
  await settle(page, 50);
  eq(await nodes(), ['I-1', 'I-2', 'II-1', 'II-2', 'II-3', 'II-4'], 'four children numbered II-1 to II-4');
  eq(await shapes(), ['circle:empty', 'rect:empty', 'circle:empty', 'circle:empty', 'rect:empty', 'rect:full'], 'daughters are circles, sons squares; only the son with the deficiency is filled');
  eq(await halves(), 2, 'half shading: the mother and carrier daughter II-2, never a son');
  eq(await page.evaluate(() => document.querySelector('[data-sim-control="addKid"] button').disabled), true, 'four children is the most: the button is off');
  ok((await labels()).includes('II-2, female, typical vision, carrier (X with B, X with b)'), 'a screen reader gets each person in the picker’s words: ' + (await labels())[3]);
  /* the partner for generation III is the teacher's choice, and fits the child's sex */
  eq(await options('pj'), ['0', '1', '2', '3'], 'any child can be given a partner');
  await page.selectOption('[data-sim-control="pj"] select', '1');
  eq(await options('pg'), ['BY', 'bY'], 'a daughter’s partner is a man');
  await page.selectOption('[data-sim-control="pj"] select', '3');
  eq(await options('pg'), ['BB', 'Bb', 'bb'], 'a son’s partner is a woman');
  await page.selectOption('[data-sim-control="pj"] select', '1');
  await page.selectOption('[data-sim-control="pg"] select', 'bY');
  await press('addPartner'); await settle(page, 50);
  eq(await nodes(), ['I-1', 'I-2', 'II-1', 'II-2', 'II-3', 'II-4', 'II-5'], 'the partner is numbered next to II-2');
  eq(await page.evaluate(() => document.querySelectorAll('[data-sim-control="addPartner"]').length), 0, 'the partner control is gone once there is a partner (no control for what is not there)');
  eq(await options('gg'), ['Bb', 'bb', 'BY', 'bY'], 'the couple’s children are only what their cross gives (X^B X^b x X^b Y)');
  for (const g of ['bb', 'bY']) { await page.selectOption('[data-sim-control="gg"] select', g); await press('addGrand'); }
  eq((await nodes()).slice(-2), ['III-1', 'III-2'], 'generation III is numbered III-1, III-2');
  /* undo, one addition at a time */
  const before = await nodes();
  await press('undo'); await settle(page, 30);
  eq((await nodes()).length, before.length - 1, 'Undo takes back the last child');
  await press('undo'); await press('undo'); await settle(page, 30);
  eq(await nodes(), ['I-1', 'I-2', 'II-1', 'II-2', 'II-3', 'II-4'], 'then the partner');
  for (let i = 0; i < 4; i++) await press('undo');
  eq(await nodes(), ['I-1', 'I-2'], 'and every child: back to the parents');
  eq(await page.evaluate(() => document.querySelector('[data-sim-control="undo"] button').disabled), true, 'nothing left to undo: Undo is off');

  /* ── roan and ABO: an autosomal trait draws sex from the teacher, shades the one codominant type ── */
  await cross({ set: 'abo', p1: 'Ai', p2: 'Bi', view: 'pedigree' });
  await settle(page, 80);
  eq(await options('cg'), ['Ai', 'Bi', 'AB', 'ii'], 'ABO Ai x Bi can give four genotypes');
  eq(await options('cs'), ['F', 'M'], 'autosomal: the teacher picks circle or square');
  await page.selectOption('[data-sim-control="cg"] select', 'AB');
  await page.selectOption('[data-sim-control="cs"] select', 'M');
  await press('addKid');
  await page.selectOption('[data-sim-control="cg"] select', 'ii');
  await page.selectOption('[data-sim-control="cs"] select', 'F');
  await press('addKid');
  eq(await shapes(), ['circle:empty', 'rect:empty', 'rect:full', 'circle:empty'], 'type AB is the shaded type; O is not');
  eq(await halves(), 0, 'no half shading outside x-linked: nothing is a carrier here');
  const words = await page.evaluate(() => [...document.querySelectorAll('#pedSvg text')].map(t => t.textContent).filter(t => /^type (A|B|AB|O)$/.test(t)));
  eq(words, ['type A', 'type B', 'type AB', 'type O'], 'every symbol is labelled with its blood type');
  const legend = await page.evaluate(() => [...document.querySelectorAll('#pedSvg text')].map(t => t.textContent).filter(t => /both alleles show|A, B or O|female|male/.test(t)));
  eq(legend, ['female', 'male', 'type AB: both alleles show', 'type A, B or O'], 'the legend says what is shaded');
  await page.selectOption('[data-sim-control="pj"] select', '0');
  eq(await options('pg'), ['AA', 'Ai', 'BB', 'Bi', 'AB', 'ii'], 'a partner can be any blood type');
  await cross({ set: 'roan', p1: 'RW', p2: 'WW', view: 'pedigree' });
  await settle(page, 80);
  eq(await options('cg'), ['RW', 'WW'], 'roan x white can give roan and white');
  await press('addKid');
  eq(await page.evaluate(() => [...document.querySelectorAll('#pedSvg text')].map(t => t.textContent).filter(t => ['red', 'roan', 'white'].includes(t))), ['roan', 'white', 'roan'], 'the parents and the child are each labelled with their coat');
  eq(await shapes(), ['circle:full', 'rect:empty', 'circle:full'], 'roan is the shaded coat');
  /* changing the parents starts the pedigree again */
  await page.check('[data-sim-control="p2_0"] input[value="RW"]');
  await settle(page, 60);
  eq(await nodes(), ['I-1', 'I-2'], 'new parents: the pedigree starts again');
  eq(await page.evaluate(() => window.pn.state.view), 'pedigree', 'and stays a pedigree');

  /* ── a link carries the pedigree and drops what the cross cannot give ── */
  await cross({ set: 'xlinked', p1: 'Bb', p2: 'BY', view: 'pedigree', ped: { kids: [{ g: 'Bb', sex: 'F' }, { g: 'bY', sex: 'M' }], pj: 0, pg: 'bY', grand: [{ g: 'bb', sex: 'F' }], log: ['k', 'k', 'p', 'g'] } });
  const payload = await page.evaluate(() => window.simState.payload());
  eq([payload.values.view, payload.values.ped], ['pedigree', 'BbF.bYM|0bY|bbF|kkpg'], 'the link names the view and every person');
  const sp = await prepPage(browser, BASE, { width: 1280, height: 720 });
  const link = async values => URL_PAGE + '?sim=' + await page.evaluate(p => StateLink.encodeState(p), { schema: 1, values });
  await sp.goto(await link(payload.values)); await settle(sp, 300);
  eq(await sp.evaluate(() => [window.pn.state.view, window.pn.state.ped.kids.length, window.pn.state.ped.pj, window.pn.state.ped.grand.length]), ['pedigree', 2, 0, 1], 'it opens as a pedigree with the same people');
  eq((await sp.evaluate(() => [...document.querySelectorAll('#pedSvg text')].filter(t => /^(I|II|III)-\d$/.test(t.textContent)).map(t => t.textContent))).sort(), ['I-1', 'I-2', 'II-1', 'II-2', 'II-3', 'III-1'], 'and draws them');
  await sp.goto(await link({ set: 'xlinked', p1: 'BB', p2: 'BY', filled: false, draws: '', view: 'pedigree', ped: 'bYM.BbX|0bY|bbF|' }));
  await settle(sp, 300);
  eq(await sp.evaluate(() => window.pn.state.ped.kids.map(k => k.g)), [], 'children BB x BY cannot give (bY) or with the wrong sex marker are dropped');
  await sp.goto(await link({ set: 'shape', p1: 'Rr', p2: 'Rr', filled: false, draws: '', view: 'pedigree', ped: 'RrF||' }));
  await settle(sp, 300);
  eq(await sp.evaluate(() => [window.pn.state.set, window.pn.state.view]), ['shape', 'square'], 'a pea cross has no pedigree: the link opens the square');
  eq(await sp.evaluate(() => Object.keys(localStorage)), [], 'nothing is stored');
  eq(sp.__errs, [], 'no page or console errors on the shared page');
  await sp.close();

  /* ── a question closes the pedigree (it would give the answer away) ── */
  await cross({ set: 'abo', p1: 'Ai', p2: 'Bi', view: 'pedigree', ped: { kids: [{ g: 'AB', sex: 'M' }], pj: -1, pg: '', grand: [], log: ['k'] } });
  await page.evaluate(() => window.gate.show('bloodkids'));
  await settle(page, 80);
  eq(await page.evaluate(() => [window.pn.state.view, document.getElementById('pedBox').hidden]), ['square', true], 'a question opens on the square, and the pedigree is gone');

  /* ── the sheet carries the pedigree ── */
  await cross({ set: 'xlinked', p1: 'Bb', p2: 'BY', view: 'pedigree', ped: { kids: [{ g: 'BB', sex: 'F' }, { g: 'bY', sex: 'M' }], pj: -1, pg: '', grand: [], log: ['k', 'k'] } });
  await page.evaluate(() => window.sheet.render());
  const sh = await page.evaluate(() => { const a = document.getElementById('printArea'); const p = a.querySelector('.pn-sheet-ped svg'); return p ? { circles: p.querySelectorAll('circle').length, squares: p.querySelectorAll('rect').length, text: [...p.querySelectorAll('text')].map(t => t.style.fill) } : null; });
  ok(sh && sh.circles >= 2 && sh.squares >= 2 && sh.text.every(f => f === '#000' || f === 'rgb(0, 0, 0)'), 'the sheet has the pedigree, black on white: ' + JSON.stringify(sh && { c: sh.circles, s: sh.squares }));
  await page.click('#preview');
  await page.waitForFunction(() => /^Page 1 of \d+$/.test((document.querySelector('.pk-preview-status') || {}).textContent || ''), null, { timeout: 5000 });
  const previewPages = Number((await page.textContent('.pk-preview-status')).replace(/^Page 1 of /, ''));
  await page.click('.pk-preview-close');
  await page.emulateMedia({ media: 'print' });
  eq(pdfPageCount(await page.pdf({ format: 'Letter' })), previewPages, 'Chromium prints as many pages as the preview said (' + previewPages + ')');
  ok(previewPages <= 3, 'the sheet with its pedigree is at most three pages');
  await page.emulateMedia({ media: 'screen' });
  await cross({ set: 'xlinked', p1: 'Bb', p2: 'BY', view: 'square' });
  await page.evaluate(() => window.sheet.render());
  eq(await page.evaluate(() => document.querySelectorAll('#printArea .pn-sheet-ped').length), 0, 'the square view prints no pedigree');

  /* ── axe, nothing stored, nothing offsite ── */
  await cross({ set: 'xlinked', p1: 'Bb', p2: 'BY', view: 'pedigree', ped: { kids: [{ g: 'BB', sex: 'F' }, { g: 'Bb', sex: 'F' }], pj: 1, pg: 'bY', grand: [{ g: 'bb', sex: 'F' }], log: ['k', 'k', 'p', 'g'] } });
  eq((await a11yScan(page)).map(v => v.id + ': ' + v.nodes.join(', ')), [], 'axe is clean (light), pedigree');
  eq(await page.evaluate(() => Object.keys(localStorage)), [], 'the page has stored nothing');
  eq(page.__errs, [], 'no page or console errors');
  eq(page.__blocked, [], 'no offsite request');


  /* ── focus: the control that was pressed keeps it, or its natural neighbour when it goes away ── */
  await cross({ set: 'xlinked', p1: 'Bb', p2: 'BY', view: 'pedigree' });
  await settle(page, 80);
  const active = () => page.evaluate(() => { const a = document.activeElement; const w = a && a.closest && a.closest('[data-sim-control]'); return w ? w.getAttribute('data-sim-control') : (a ? a.tagName : ''); });
  let lost = 0, presses = 0;
  const pressKeep = async (id, expect) => { await page.focus(`[data-sim-control="${id}"] button`); await page.keyboard.press('Enter'); await settle(page, 20); presses++; const a = await active(); if (a !== (expect || id)) { lost++; console.log('  focus after', id, 'is', a); } };
  for (let i = 0; i < 4; i++) await pressKeep('addKid', i === 3 ? 'cg' : 'addKid');   // the fourth makes the button off: focus moves to its neighbour
  await page.selectOption('[data-sim-control="pj"] select', '1');
  await page.focus('[data-sim-control="pj"] select'); await page.keyboard.press('ArrowDown'); await settle(page, 20);
  eq(await active(), 'pj', 'arrowing in "Partner for" keeps the focus in it');
  await pressKeep('addPartner', 'gg');
  for (let i = 0; i < 3; i++) await pressKeep('addGrand');
  for (let i = 0; i < 8; i++) await pressKeep('undo', i === 7 ? 'cg' : 'undo');
  eq([lost, presses], [0, 16], 'sixteen presses of Add, Partner and Undo: none loses the focus');

  /* ── the controls are the first thing beside the drawing; readouts that do not apply are left out ── */
  await cross({ set: 'xlinked', p1: 'Bb', p2: 'BY', view: 'pedigree', ped: { kids: [{ g: 'BB', sex: 'F' }, { g: 'Bb', sex: 'F' }], pj: -1, pg: '', grand: [], log: ['k', 'k'] } });
  await settle(page, 80);
  const lay = await page.evaluate(() => { const r = id => document.getElementById(id).getBoundingClientRect(); return { holder: r('pedHolder').top, box: r('pedBox').top, out: getComputedStyle(document.getElementById('outHolder')).display, words: r('words').top }; });
  ok(lay.out === 'none', 'the readouts (all dashes in a pedigree) are left out of the pedigree view');
  ok(lay.holder <= lay.words + 70, 'the pedigree controls come first in the column: ' + JSON.stringify(lay));
  /* the legend is clear of the last labels */
  const gap = await page.evaluate(() => {
    const svg = document.getElementById('pedSvg'); const labels = [...svg.querySelectorAll('text')].filter(t => !t.closest('.none') && /^(typical|carrier|affected)$/.test(t.textContent));
    const key = svg.querySelector('.pn-key').getBoundingClientRect();
    return key.top - Math.max(...labels.map(t => t.getBoundingClientRect().bottom));
  });
  ok(gap >= 14, 'the legend stands clear of the last labels (' + Math.round(gap) + 'px)');

  /* ── a question that loads its own cross does not wipe a built pedigree ── */
  await cross({ set: 'xlinked', p1: 'Bb', p2: 'BY', view: 'pedigree', ped: { kids: [{ g: 'BB', sex: 'F' }, { g: 'bY', sex: 'M' }], pj: -1, pg: '', grand: [], log: ['k', 'k'] } });
  await page.evaluate(() => window.gate.show('bloodkids'));
  eq(await page.evaluate(() => window.pn.state.set), 'abo', 'the question loads its own cross');
  await page.click('.sim-predict [data-sim-part="close"]'); await settle(page, 80);
  eq(await page.evaluate(() => [window.pn.state.set, window.pn.state.view, window.pn.state.ped.kids.map(k => k.g)]), ['xlinked', 'pedigree', ['BB', 'bY']], 'closing the question puts the pedigree back');

  /* ── the snapshot in the pedigree view is the pedigree, with its legend, inside its picture ── */
  const sn = await page.evaluate(() => {
    const svg = window.pn.buildSnapshot(), vb = svg.viewBox.baseVal, bad = [];
    [...svg.querySelectorAll('text')].forEach(t => { const b = t.getBBox(); if (b.x + b.width > vb.width + 1 || b.x < -1 || b.y + b.height > vb.height + 1) bad.push(t.textContent); });
    return { texts: [...svg.querySelectorAll('text')].map(t => t.textContent), bad, people: svg.querySelectorAll('.pn-person').length };
  });
  ok(sn.texts.includes('affected: color vision deficiency') && sn.texts.includes('I-1') && sn.people >= 4, 'the snapshot is the pedigree and its legend');
  eq(sn.bad, [], 'and nothing in it is cut off');
  const dl = page.waitForEvent('download');
  await page.click('#shot');
  eq((await dl).suggestedFilename(), 'punnett-pedigree-Bb-x-BY.png', 'saved as a pedigree');
  await cross({ set: 'xlinked', p1: 'Bb', p2: 'BY', view: 'square' });

  await page.close();

  /* ── every word 24px or more, inside the window, at the fullest pedigree ── */
  const FULL = {
    xlinked: { set: 'xlinked', p1: 'Bb', p2: 'BY', filled: false, view: 'pedigree', ped: { kids: [{ g: 'BB', sex: 'F' }, { g: 'Bb', sex: 'F' }, { g: 'BY', sex: 'M' }, { g: 'bY', sex: 'M' }], pj: 1, pg: 'bY', grand: [{ g: 'Bb', sex: 'F' }, { g: 'bY', sex: 'M' }, { g: 'bb', sex: 'F' }, { g: 'BY', sex: 'M' }], log: [] } },
    abo: { set: 'abo', p1: 'Ai', p2: 'Bi', filled: false, view: 'pedigree', ped: { kids: [{ g: 'Ai', sex: 'F' }, { g: 'AB', sex: 'M' }, { g: 'ii', sex: 'F' }, { g: 'Bi', sex: 'M' }], pj: 3, pg: 'AB', grand: [{ g: 'AB', sex: 'F' }, { g: 'Bi', sex: 'M' }, { g: 'AA', sex: 'F' }, { g: 'BB', sex: 'M' }], log: [] } },
    roan: { set: 'roan', p1: 'RW', p2: 'RW', filled: false, view: 'pedigree', ped: { kids: [{ g: 'RR', sex: 'F' }, { g: 'RW', sex: 'M' }, { g: 'WW', sex: 'F' }, { g: 'RW', sex: 'M' }], pj: 0, pg: 'WW', grand: [{ g: 'RW', sex: 'F' }, { g: 'WW', sex: 'M' }], log: [] } },
    partnering: { set: 'xlinked', p1: 'Bb', p2: 'BY', filled: false, view: 'pedigree', ped: { kids: [{ g: 'BB', sex: 'F' }, { g: 'Bb', sex: 'F' }, { g: 'BY', sex: 'M' }], pj: -1, pg: '', grand: [], log: [] } },
    short: { set: 'xlinked', p1: 'Bb', p2: 'BY', filled: false, view: 'pedigree', ped: { kids: [], pj: -1, pg: '', grand: [], log: [] } }
  };
  for (const [w, h] of [[1280, 720], [1024, 768]]) {
    const p = await prepPage(browser, BASE, { width: w, height: h });
    await p.goto(URL_PAGE); await settle(p, 300);
    for (const [name, c] of Object.entries(FULL)) {
      await p.evaluate(c => window.pn.setCross(c), c);
      await p.click('#full'); await settle(p, 300);
      const r = await stageReport(p), f = await fitReport(p);
      eq([r.small, r.outside, r.overlap], [[], [], []], `${w}x${h} ${name} pedigree: every word 24px or more, inside its box, clear of the others (${r.words} words)`);
      eq(f.bad, [], `${w}x${h} ${name} pedigree: the whole stage is inside the fullscreen window`);
      const pr = await p.evaluate(() => { const r = document.getElementById('pedHolder').getBoundingClientRect(); return [Math.round(r.top), Math.round(r.bottom), innerHeight, Math.round(r.right), innerWidth]; });
      ok(pr[0] >= 0 && pr[1] <= pr[2] && pr[3] <= pr[4], `${w}x${h} ${name} pedigree: the controls panel is whole in the window beside the drawing ${JSON.stringify(pr)}`);
      await p.evaluate(() => { if (document.fullscreenElement) return document.exitFullscreen(); if (window.mounted.stage.exit) window.mounted.stage.exit(); });
      await settle(p, 150);
    }
    eq(p.__errs, [], `${w}x${h}: no page or console errors`);
    await p.close();
  }
  /* 360px: nothing scrolls sideways with the pedigree on */
  const np = await prepPage(browser, BASE, { width: 360, height: 640 });
  await np.goto(URL_PAGE); await settle(np, 300);
  await np.evaluate(c => window.pn.setCross(c), FULL.xlinked); await settle(np, 200);
  eq(await np.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth), true, '360px wide with a full pedigree: the page does not scroll sideways');
  const rn = await stageReport(np);
  eq(rn.overlap, [], '360px wide with a full pedigree: no label sits on another (the drawing scrolls in its own box)');
  const near = await np.evaluate(() => { const b = document.getElementById('pedBox').getBoundingClientRect(), h = document.getElementById('pedHolder').getBoundingClientRect(); return h.top - b.bottom; });
  ok(near >= 0 && near < 200, '360px wide: the controls come right after the drawing (' + Math.round(near) + 'px)');
  await np.close();
} finally {
  await browser.close();
  server.close();
}

console.log(failed ? `smoke-punnett-pedigree: ${passed} passed, ${failed} FAILED` : `smoke-punnett-pedigree: ${passed} passed`);
process.exit(failed ? 1 : 0);
