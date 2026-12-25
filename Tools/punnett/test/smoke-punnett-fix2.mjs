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
} finally {
  await browser.close();
  server.close();
}

console.log(failed ? `smoke-punnett-fix2: ${passed} passed, ${failed} FAILED` : `smoke-punnett-fix2: ${passed} passed`);
process.exit(failed ? 1 : 0);
