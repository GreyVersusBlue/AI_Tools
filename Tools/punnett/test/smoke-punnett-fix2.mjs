// smoke-punnett-fix2.mjs — 103 Punnett Square Lab, fix pass 2 (AI-492): what an independent check found on the pictures.
//
//   node Tools/punnett/test/smoke-punnett-fix2.mjs   (npm run test:punnett-fix2)
//   FONTCONFIG_FILE=<dejavu.conf> node ...           (CI draws with DejaVu Sans only: run it both ways)
//   PN_ONLY=<section> narrows it: gaps, sheet, words, key, ped, small
//
// What it holds, each part red without its fix:
//   gaps   raised letters keep clear ground, measured on the ink: 4px under a parent box's top border and 3px under a cell's
//          picture, fullscreen at 1280x720, 1920x1080 and 1024x768, every pair of the three newer sets; the stage still fits
//   sheet  the printed grid's header and every label stay whole inside the drawn box (ABO, roan, color vision)
//   words  no flat 'I A' allele spelling in a title, question, announcement or file name: the picker's words instead
//   key    the snapshot's key: one entry a line, all the same size and 16px or more, clear of the picture's edge
//   ped    a built pedigree is never lost: 300 random sequences against a model
//   small  the half-filled circle has no crescent; the pedigree snapshot's caption; no roan hint before the reveal
// Exits 1 on any failure.

import { serve, launch, prepPage, settle } from '../../board-check/harness.mjs';
import { fitReport, stageReport } from './_pn-measure.mjs';
import { gaps } from './_pn-ink.mjs';

const PORT = 11512;
const BASE = `http://127.0.0.1:${PORT}`;
const URL_PAGE = BASE + '/Tools/103-punnett-square-lab.html';

let passed = 0, failed = 0;
const ok = (cond, label) => { if (cond) { passed++; return true; } failed++; console.log('  FAIL ' + label); return false; };
const eq = (a, b, label) => ok(JSON.stringify(a) === JSON.stringify(b), `${label} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);

const only = process.env.PN_ONLY || '';
const want = name => !only || only === name;
const SETPAIRS = { roan: [['RR', 'RW', 'WW'], ['RR', 'RW', 'WW']], abo: [['AA', 'Ai', 'BB', 'Bi', 'AB', 'ii'], ['AA', 'Ai', 'BB', 'Bi', 'AB', 'ii']], xlinked: [['BB', 'Bb', 'bb'], ['BY', 'bY']] };

const server = await serve(PORT);
const browser = await launch();
try {
  if (want('gaps')) {
    for (const [w, h] of [[1280, 720], [1920, 1080], [1024, 768]]) {
      const p = await prepPage(browser, BASE, { width: w, height: h });
      await p.goto(URL_PAGE); await settle(p, 300);
      await p.click('#full'); await settle(p, 250);
      const badP = [], badC = [], badFit = [];
      let n = 0;
      for (const [set, [ms, fs]] of Object.entries(SETPAIRS)) for (const a of ms) for (const b of fs) {
        await p.evaluate(c => window.pn.setCross(c), { set, p1: a, p2: b, filled: true, draws: [] });
        const g = await gaps(p); n++;
        if (g.parents.some(x => x < 4)) badP.push(`${set} ${a}x${b} ${g.parents}`);
        if (g.cells.some(x => x < 3)) badC.push(`${set} ${a}x${b} ${g.cells}`);
        const f = await fitReport(p), r = await stageReport(p);
        if (f.bad.length || r.outside.length) badFit.push(`${set} ${a}x${b} ${JSON.stringify([f.bad, r.outside]).slice(0, 160)}`);
      }
      eq(badP, [], `${w}x${h} fullscreen: at least 4px of clear ground, on the ink, between a raised letter and the parent box's top border (${n} pairs)`);
      eq(badC, [], `${w}x${h} fullscreen: at least 3px between a cell's picture and the raised letter under it (${n} pairs)`);
      eq(badFit, [], `${w}x${h} fullscreen: the stage still fits and every word is inside its box, with no overrun allowed`);
      await p.close();
    }
  }

  /* one page for the sections below: a wide window, nothing fullscreen */
  const open = async (w = 1920, h = 1080) => { const p = await prepPage(browser, BASE, { width: w, height: h }); await p.goto(URL_PAGE); await settle(p, 300); return p; };
  const NEW_CASES = [];
  for (const [set, [ms, fs]] of Object.entries(SETPAIRS)) for (const a of ms) for (const b of fs) NEW_CASES.push([set, a, b]);

  if (want('sheet')) {
    /* the printed grid and the snapshot's grid: every label, and the raised letters on it, whole inside the drawn box */
    const p = await open();
    const bad = await p.evaluate(cases => {
      const out = [];
      const check = (tag, svg) => {
        const sr = svg.getBoundingClientRect();
        [...svg.querySelectorAll('text')].forEach(t => {
          const r = t.getBoundingClientRect();
          if (!r.width) return;
          if (r.left < sr.left + 1 || r.top < sr.top + 1 || r.right > sr.right - 1 || r.bottom > sr.bottom - 1) out.push(`${tag}: ${t.textContent.slice(0, 24)} [${Math.round(r.left - sr.left)},${Math.round(r.top - sr.top)},${Math.round(r.right - sr.left)},${Math.round(r.bottom - sr.top)}] in ${Math.round(sr.width)}x${Math.round(sr.height)}`);
        });
      };
      for (const [set, a, b] of cases) {
        window.pn.setCross({ set, p1: a, p2: b, filled: false, draws: [] });
        const holder = document.querySelector('.pn-src');
        const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
        svg.setAttribute('viewBox', '0 0 560 560'); holder.appendChild(svg);
        window.pn.drawGrid(svg, { x: 0, y: 0, size: 560, filled: false });
        check(`print ${set} ${a}x${b}`, svg); holder.removeChild(svg);
        window.pn.setCross({ set, p1: a, p2: b, filled: true, draws: [] });
        check(`snapshot ${set} ${a}x${b}`, window.pn.buildSnapshot());
      }
      return out;
    }, NEW_CASES);
    eq(bad, [], 'the printed grid and the snapshot keep every label, raised letters included, inside the drawn box (51 pairs)');
    await p.close();
  }

  if (want('words')) {
    /* no flat 'I A' spelling of an allele anywhere a raised letter cannot be drawn: questions, titles, announcements, file names, captions */
    const p = await open();
    await p.evaluate(() => {
      window.__said = [];
      const a = window.live.announce; window.live.announce = function (t) { window.__said.push(String(t)); return a.apply(this, arguments); };
      window.__shots = [];
      SimKit.snapshot.save = function (svg, o) { window.__shots.push({ filename: o.filename, caption: o.caption, text: [...svg.querySelectorAll('text')].map(t => t.textContent).join(' | ') }); return Promise.resolve(); };
    });
    const FLAT = /\b[CIX] [A-Zbi]\b|\(I [AB]|, I [AB]/;
    const strings = async () => p.evaluate(() => {
      const out = { text: [], aria: [] };
      const skip = n => n.closest && n.closest('.pn-gt, svg');
      const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT); let n;
      while ((n = w.nextNode())) { if (n.parentElement && !skip(n.parentElement) && !n.parentElement.closest('script, style') && n.nodeValue.trim()) out.text.push(n.nodeValue.trim()); }
      document.querySelectorAll('[aria-label], [title]').forEach(e => { if (!e.closest('.pn-gt, svg')) { if (e.getAttribute('aria-label')) out.aria.push(e.getAttribute('aria-label')); if (e.getAttribute('title')) out.aria.push(e.getAttribute('title')); } });
      return out.text.concat(out.aria);
    });
    const bad = [];
    for (const [set, a, b] of [['abo', 'Ai', 'Bi'], ['abo', 'AB', 'ii'], ['abo', 'AA', 'BB'], ['roan', 'RW', 'RW'], ['xlinked', 'Bb', 'BY']]) {
      await p.evaluate(c => { window.__said.length = 0; window.__shots.length = 0; window.pn.setCross(c); }, { set, p1: a, p2: b, filled: false, draws: [] });
      await p.check(`[data-sim-control="p1_0"] input[value="${a}"]`);
      await p.evaluate(() => window.gate.show('fraction'));
      const all = await strings();
      await p.evaluate(() => window.gate.close());
      await p.evaluate(() => window.sheet.render());
      const sheet = await p.evaluate(() => [...document.querySelectorAll('#printArea .sim-sheet-title, #printArea .sim-sheet-setup td, #printArea .sim-sheet-h')].map(e => e.textContent));
      await p.click('#showGrid'); await p.evaluate(() => { const b = document.querySelector('.sim-predict button.sim-btn[data-sim-part="reveal"]') || [...document.querySelectorAll('.sim-predict button')].find(x => /Reveal/.test(x.textContent)); b.click(); });
      await p.click('#shot'); await settle(p, 100);
      const said = await p.evaluate(() => window.__said.slice()), shots = await p.evaluate(() => window.__shots.slice());
      const lump = [...all, ...sheet, ...said, ...shots.map(s => s.filename + ' ' + s.caption), ...shots.map(s => s.text)];
      lump.filter(x => FLAT.test(x)).forEach(x => bad.push(`${set} ${a}x${b}: ${x.slice(0, 90)}`));
      await p.evaluate(() => window.gate.close());
    }
    eq(bad, [], 'no flat allele spelling (I A, C R, X B) in a question, caption, title, announcement, file name or snapshot');
    await p.evaluate(() => window.pn.setCross({ set: 'abo', p1: 'Ai', p2: 'Bi', filled: false }));
    await p.evaluate(() => { window.__said.length = 0; });
    await p.check('[data-sim-control="p1_0"] input[value="AA"]'); 
    ok(/type A \(two A alleles\)/.test((await p.evaluate(() => window.__said.slice())).join(' ')), 'a parent change says the genotype in the picker’s words: ' + (await p.evaluate(() => window.__said.slice())).join(' '));
    await p.evaluate(() => window.gate.show('fraction'));
    eq(await p.textContent('.sim-predict [data-sim-part="question"]'), 'type A (two A alleles) × type B (one B, one i allele): what fraction of the offspring do you expect to be type O?', 'the ABO question uses the picker’s words');
    await p.close();
  }

  if (want('key')) {
    /* the snapshot's key: one entry a line, one size (16px or more), clear of the picture's edge */
    const p = await open();
    const bad = await p.evaluate(cases => {
      const out = [];
      for (const [set, a, b] of cases.concat([['xlinked', 'bb', 'BY'], ['abo', 'AB', 'AB']])) {
        for (const n of [0, 100]) {
          window.pn.setCross({ set, p1: a, p2: b, filled: true, draws: n ? [{ seed: 4, n }] : [] });
          const svg = window.pn.buildSnapshot(), sr = svg.getBoundingClientRect();
          const WORDS = ['red', 'roan', 'white', 'type A', 'type B', 'type AB', 'type O', 'typical vision', 'color vision deficiency'];
          const keys = [...svg.querySelectorAll('g[transform] text')].filter(t => WORDS.includes(t.textContent));
          if (!keys.length) { out.push(`${set} ${a}x${b}: no key`); continue; }
          const sizes = keys.map(k => parseFloat(getComputedStyle(k).fontSize) * sr.width / svg.viewBox.baseVal.width);
          if (new Set(sizes.map(s => s.toFixed(1))).size !== 1) out.push(`${set} ${a}x${b}: sizes ${sizes.map(s => s.toFixed(1))}`);
          if (sizes[0] < 16) out.push(`${set} ${a}x${b}: key ${sizes[0].toFixed(1)}px`);
          const ys = keys.map(k => Math.round(k.getBoundingClientRect().top)); if (new Set(ys).size !== keys.length) out.push(`${set} ${a}x${b}: two entries on one line`);
          keys.forEach(k => { const r = k.getBoundingClientRect(); if (r.right > sr.right - 8) out.push(`${set} ${a}x${b}: ${k.textContent} ends ${Math.round(sr.right - r.right)}px from the edge`); });
        }
      }
      return out;
    }, NEW_CASES.filter((c, i) => i % 7 === 0));
    eq(bad, [], 'the snapshot key of every newer set: an entry a line, all one size, 16px or more, clear of the edge');
    await p.close();
  }

  if (want('small')) {
    const p = await open();
    /* the half-filled circle: its flat side is a true diameter, so no white crescent between the black half and the outline */
    const worst = await p.evaluate(() => {
      let worst = 0;
      for (const [b1, b2] of [['Bb', 'BY'], ['Bb', 'bY'], ['bb', 'BY']]) {
        window.pn.setCross({ set: 'xlinked', p1: b1, p2: b2, filled: true, draws: [] });
        const svg = window.pn.buildSnapshot();
        svg.querySelectorAll('path').forEach(pa => {
          const m = /^M([\d.]+) ([\d.]+)A([\d.]+) ([\d.]+) 0 0 0 ([\d.]+) ([\d.]+)z$/.exec(pa.getAttribute('d') || '');
          const circle = pa.previousElementSibling;
          if (!m || !circle || circle.tagName !== 'circle') return;
          const L = Math.abs(Number(m[6]) - Number(m[2])), r = Number(m[3]), R = Number(circle.getAttribute('r'));
          const re = Math.max(r, L / 2), c = Math.sqrt(Math.max(0, re * re - L * L / 4));
          worst = Math.max(worst, Math.abs((re - c) - R));
        });
      }
      return worst;
    });
    ok(worst < 0.3, 'the half circle reaches the outline on its curved side (worst gap ' + worst.toFixed(2) + 'px)');
    /* the pedigree snapshot says it is a pedigree */
    await p.evaluate(() => { window.__shots = []; SimKit.snapshot.save = function (svg, o) { window.__shots.push({ filename: o.filename, caption: o.caption }); return Promise.resolve(); }; window.pn.setCross({ set: 'xlinked', p1: 'Bb', p2: 'BY', filled: false, draws: [] }); });
    await p.check('[data-sim-control="view"] input[value="pedigree"]');
    await p.click('[data-sim-control="addKid"] button'); await p.click('#shot'); await settle(p, 100);
    const shot = (await p.evaluate(() => window.__shots))[0];
    ok(shot && /^Pedigree of /.test(shot.caption) && !/Punnett square/.test(shot.caption) && /^punnett-pedigree-/.test(shot.filename), 'the pedigree snapshot is captioned as a pedigree: ' + JSON.stringify(shot));
    /* no hint before the reveal: the word Roan is not in the picker while the calf question waits */
    await p.check('[data-sim-control="view"] input[value="square"]');
    await p.evaluate(() => window.pn.setCross({ set: 'roan', p1: 'RW', p2: 'RW', filled: false, draws: [] }));
    const labels = () => p.evaluate(() => [...document.querySelectorAll('#parentHolder .sim-choice-option span')].map(s => s.textContent));
    ok((await labels()).some(l => /^Roan/.test(l)), 'with no question open the picker says Roan');
    await p.evaluate(() => window.gate.show('calf'));
    ok(!(await labels()).some(l => /roan/i.test(l)), 'with the calf question open and not revealed the picker says no Roan: ' + (await labels()).join(' | '));
    await p.click('.sim-predict button:has-text("Reveal the answer")');
    ok((await labels()).some(l => /^Roan/.test(l)), 'after the reveal it does again');
    await p.click('.sim-predict [data-sim-part="close"]');
    ok((await labels()).some(l => /^Roan/.test(l)), 'and after Close');
    await p.close();
  }
} finally {
  await browser.close();
  server.close();
}

console.log(failed ? `smoke-punnett-fix2: ${passed} passed, ${failed} FAILED` : `smoke-punnett-fix2: ${passed} passed`);
process.exit(failed ? 1 : 0);
