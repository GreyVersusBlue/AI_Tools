// smoke-sims-fit.mjs — every simulation page keeps its stage on screen (AI-327).
//
//   node Tools/sim-kit/test/smoke-sims-fit.mjs   (npm run test:sims-fit)
//
// AI-316 put the side column under the stage below 1100 px, so a stage stopped being held by
// the column's width; the pages that size their own stage (095, 102, 104, 106, 127, with a
// caption or a time bar under the picture) then ran 12 to 38 px past the bottom at 1024 by 768,
// and only the kit's own fixture suite and 144's lesson suite watched the 1024 layout. This one
// opens every page with a `sim-app` (found, not listed, so a new sim is in it the day it lands)
// and holds, at 1024x768 and 1280x720: the stage's bottom at or above the window's, and no
// sideways scroll; at 1920x1080 no sideways scroll; at 360 wide no sideways scroll (a phone
// scrolls down, so the stage may run on). Then 095's caption, which changes length as the cycle
// steps, is stepped through every stage and must stay on screen at 1024x768 (the kit's fit
// follows a stage that grows); and in fullscreen at 1024x768, on every page, the stage still ends on screen, sits above the
// column rather than over it, and scrolling shows the end of the column (AI-458: the kit's one-column grid let the stage's
// row collapse to a few pixels in fullscreen, and the picture covered the controls).
//
// The kit's own sims (140-146, 148, 149) must still be as wide at 1024x768 as at 1280x720
// whenever they fit there (the AI-316 gain): the fit only takes width a stage cannot have.
//
// Run it twice: as it stands, and with FONTCONFIG_FILE pointing at a DejaVu-only fonts.conf
// (as CI renders): DejaVu is wider, toolbars wrap, and 143, 114 and 128 ran off only there.
// Exits 1 on any failure.

/* global CycleData -- 095's data file, read inside page.evaluate() */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { serve, launch, prepPage, settle } from '../../board-check/harness.mjs';

const PORT = 9510;
const BASE = `http://127.0.0.1:${PORT}`;
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
const TOOLS = path.join(ROOT, 'Tools');
const only = (() => { const i = process.argv.indexOf('--only'); return i > 0 ? process.argv[i + 1] : null; })();
const PAGES = fs.readdirSync(TOOLS)
  .filter(f => /^\d{3}-.*\.html$/.test(f) && /class="sim-app/.test(fs.readFileSync(path.join(TOOLS, f), 'utf8')))
  .filter(f => !only || f.startsWith(only))
  .sort();
const KIT_OWN = ['140', '141', '142', '143', '144', '145', '146', '148', '149'];

let passed = 0, failed = 0;
const ok = (cond, label) => {
  if (cond) { passed++; return true; }
  failed++; console.log('  FAIL ' + label); return false;
};

const measure = page => page.evaluate(() => {
  const st = document.querySelector('.sim-stage').getBoundingClientRect();
  const de = document.documentElement;
  return { top: st.top, bottom: st.bottom, w: st.width, ih: innerHeight, sw: de.scrollWidth, cw: de.clientWidth };
});

if (PAGES.length < (only ? 1 : 20)) { console.log('  FAIL found only ' + PAGES.length + ' sim pages'); process.exit(1); }
console.log(`  ${PAGES.length} sim pages: ${PAGES.map(f => f.slice(0, 3)).join(' ')}`);

const server = await serve(PORT);
const browser = await launch();
try {
  for (const file of PAGES) {
    const id = file.slice(0, 3);
    const widths = {};
    for (const [w, h] of [[1024, 768], [1280, 720], [1920, 1080], [360, 740]]) {
      const page = await prepPage(browser, BASE, { width: w, height: h });
      const errs = []; page.on('pageerror', e => errs.push(String(e)));
      await page.goto(`${BASE}/Tools/${encodeURI(file)}`);
      await settle(page, 400);
      const m = await measure(page);
      widths[w] = m.w;
      ok(m.sw <= m.cw, `${id} at ${w}x${h}: no sideways scroll (scrollWidth ${m.sw}, clientWidth ${m.cw})`);
      if (w <= 1280 && w >= 1024) {
        ok(m.bottom <= m.ih + 0.5, `${id} at ${w}x${h}: the stage ends on screen (bottom ${m.bottom.toFixed(1)}, window ${m.ih}; top ${Math.round(m.top)}, ${Math.round(m.w)} wide)`);
      }
      ok(!errs.length, `${id} at ${w}x${h}: no page error (${errs[0] || ''})`);

      if (w === 1024 && id === '095') {
        /* the caption is a different length at every stage of the cycle */
        let worst = 0, steps = 0;
        for (let i = 0; i < 12; i++) {
          const moved = await page.evaluate(() => { const b = document.getElementById('next'); if (!b || b.disabled) return false; b.click(); return true; });
          if (!moved) break;
          steps++;
          await settle(page, 120);
          const s = await measure(page);
          worst = Math.max(worst, s.bottom - s.ih);
        }
        ok(steps >= 3 && worst <= 0.5, `095 at 1024x768: stepped ${steps} times, the stage stays on screen as the caption changes (worst ${worst.toFixed(1)} px past)`);
      }
      if ((w === 1024 || w === 1280) && id === '095') {
        /* every cycle (each life ring on its own), Show all and every step: the longest captions are in them, not in the water cycle it opens on (AI-349) */
        const list = await page.evaluate(() => CycleData.all().map(c => [c.id, c.kind || '']));
        let worstAll = -999, drawn = 0;
        for (const [cid, kind] of list) {
          const n = await page.evaluate(([c, k]) => { window.cy.setCycle(c, 'quiet', k || undefined); return window.cy.cycle().order.length; }, [cid, kind]);
          for (let i = -1; i < n; i++) {
            await page.evaluate(i => { if (i < 0) window.cy.showAll('all'); else window.cy.go(i, 'quiet'); }, i);
            await settle(page, 80);
            const s2 = await measure(page);
            worstAll = Math.max(worstAll, s2.bottom - s2.ih); drawn++;
          }
        }
        /* 12 views-lists: water, carbon, rock, nitrogen, photosynthesis, cell, three life rings (9, AI-349) and circular flow, business cycle, dynastic cycle (AI-428); the layout was already fine, the count was the stale pin (AI-439) */
        ok(list.length === 12 && worstAll <= 0.5, `095 at ${w}x${h}: all ${list.length} cycles, Show all and every step keep the stage on screen (${drawn} views, worst ${worstAll.toFixed(1)} px past)`);
      }
      if (w === 1024) {
        /* fullscreen, on every page (AI-458): #simApp is the whole window and scrolls; the stage still ends in it, the stage
           sits above the column (not over it: the fixed-height grid had shrunk the stage's row to a few pixels, so the
           picture covered the controls), and scrolling #simApp to its end shows the end of the column */
        const fsOk = await page.evaluate(async () => {
          const b = document.getElementById('full') || [...document.querySelectorAll('button')].find(x => /full ?screen/i.test(x.textContent));
          if (!b) return 'no button';
          b.click();
          await new Promise(r => setTimeout(r, 500));
          return document.getElementById('simApp').classList.contains('is-fullscreen') || document.fullscreenElement ? 'on' : 'off';
        });
        if (fsOk === 'on') {
          await settle(page, 200);
          const s = await measure(page);
          ok(s.bottom <= s.ih + 0.5, `${id} fullscreen at 1024x768: the stage ends on screen (bottom ${s.bottom.toFixed(1)})`);
          const g = await page.evaluate(() => {
            const app = document.querySelector('.sim-app'), side = app.querySelector('.sim-side'), st = app.querySelector('.sim-stage');
            const top = { stage: st.getBoundingClientRect(), side: side.getBoundingClientRect() };
            const beside = top.side.left >= top.stage.right - 0.5;
            app.scrollTop = app.scrollHeight;
            const end = side.getBoundingClientRect(), view = app.getBoundingClientRect();
            const reach = { sideBottom: end.bottom, viewBottom: view.bottom };
            app.scrollTop = 0;
            return { beside, stageBottom: top.stage.bottom, sideTop: top.side.top, reach, rows: getComputedStyle(app).gridTemplateRows };
          });
          ok(g.beside || g.stageBottom <= g.sideTop + 0.5, `${id} fullscreen at 1024x768: the stage is above the column, not over it (stage bottom ${g.stageBottom.toFixed(1)}, column top ${g.sideTop.toFixed(1)}; rows ${g.rows})`);
          ok(g.reach.sideBottom <= g.reach.viewBottom + 1, `${id} fullscreen at 1024x768: scrolling shows the end of the controls (${g.reach.sideBottom.toFixed(1)} against ${g.reach.viewBottom.toFixed(1)})`);
        } else ok(false, `${id} fullscreen at 1024x768 did not open (${fsOk})`);
      }
      await page.close();
    }
    if (KIT_OWN.includes(id)) {
      /* the AI-316 gain: as wide at 1024 as at 1280 */
      ok(widths[1024] >= widths[1280] - 0.5, `${id}: the stage is as wide at 1024x768 as at 1280x720 (${Math.round(widths[1024])} and ${Math.round(widths[1280])})`);
    }
  }
} finally {
  await browser.close();
  server.close?.();
}
console.log(failed ? `sims-fit: ${failed} FAILED, ${passed} passed` : `sims-fit: all ${passed} passed`);
process.exit(failed ? 1 : 0);
