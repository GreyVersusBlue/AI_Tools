// smoke-rb-lesson.mjs — 148 Light & Mirrors, S20 part 3 (AI-294): the weak reflections, the periscope, the printed
// observation sheet, and the part 2 verifier's carry-overs.
//
//   node Tools/ray-box/test/smoke-rb-lesson.mjs   (npm run test:ray-box-lesson-smoke)
//
// What it holds. A RAY BOX INSIDE A BLOCK starts its ray in the block (the verifier's bug: n1 = n2 = 1.00 and "goes
// straight on"): moved inside the slab, the prism and the semicircle, by the arrow keys as a teacher would, the readouts
// say n1 = the block's index, n2 1.00, and the ray bends away or totally reflects. SHOW WEAK REFLECTIONS: off by
// default and nothing dotted is drawn ("a faint reflection, not drawn"); on, the dotted weak rays are drawn with the
// intensity the model's Fresnel gives, fainter the less light they carry, the reflection readout says the share
// ("weak: 4.4% of the light" at 30 degrees into glass), the note shows, and the main ray's angles do not change. THE
// PERISCOPE: the preset's two mirrors each meet the ray 45.0 degrees from the normal; the ray leaves straight down,
// parallel to the way it came in and 320 px to the side; Next hit names the second mirror; [ and ] on a mirror turn it
// and the readout follows. THE LABELS: at 1280x720 and 1024x768 every stage text is 24 px or more as drawn; an angle
// label is never within 30 px of another hit of the middle ray. THE LAYOUT for every state part 3 adds (the periscope;
// the three blocks with weak reflections on; 1 and 5 rays; the protractor on and off; ray angles -80 to 80; every hit
// selected) at 1280x720, 1920x1080 and 1024x768: every stage text inside the picture, none overlapping, the side text
// inside its column. 360 px wide: no sideways scroll. THE SHEET: the student sheet fills only the angles of incidence,
// the teacher's key every cell (Snell's law from the model); a mirror's table has no refraction column; the printed
// sheet is one Letter page in Chromium's PDF and in the preview, for a block, the mirror and the periscope, both
// sheets; every text on it inside the sheet, the grid's numbers inside the grid and apart; Ctrl+P (beforeprint) builds
// it; the stage copy paints its text halo under the letters. axe clean, nothing stored, nothing offsite.
// Run it again with FONTCONFIG_FILE pointing at a DejaVu-only fonts.conf (as CI). Port 9411. Exits 1 on any failure.
/* global RayModel -- the page's model global, read inside page.evaluate() */
import { serve, launch, prepPage, settle, a11yScan } from '../../board-check/harness.mjs';

const PORT = 9411;
const BASE = `http://127.0.0.1:${PORT}`;
const URL_PAGE = BASE + '/Tools/148-light-and-mirrors.html';

let passed = 0, failed = 0;
const ok = (cond, label) => {
  if (cond) { passed++; return true; }
  failed++; console.log('  FAIL ' + label); return false;
};
const eq = (a, b, label) => ok(JSON.stringify(a) === JSON.stringify(b), `${label} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);

const server = await serve(PORT);
const browser = await launch();
try {
  const page = await prepPage(browser, BASE, { width: 1280, height: 720 });
  await page.addInitScript(() => { window.__printCalls = 0; window.print = () => { window.__printCalls++; }; });
  await page.goto(URL_PAGE);
  await settle(page, 300);
  const readout = id => page.textContent(`[data-sim-readout="${id}"] [data-sim-part="value"]`);
  const last = () => page.evaluate(() => window.live.last());

  /* ── a ray box inside a block, moved there by the keyboard ── */
  for (const [preset, target, want] of [
    ['slab', { x: 450, y: 395 }, { n1: '1.52', does: 'Bends away from the normal' }],
    ['tir', { x: 450, y: 360 }, { n1: '1.52' }],
    ['prism', { x: 450, y: 360 }, { n1: '1.52' }]
  ]) {
    await page.evaluate(p => window.rb.preset(p), preset);
    await page.evaluate(() => { const S = window.rb.state; window.rb.setAngle(20); S.sel = 0; window.rb.refresh(); });
    await page.focus('[data-drag="box"]');
    for (let i = 0; i < 80; i++) {
      const b = await page.evaluate(() => window.rb.state.box);
      if (Math.abs(b.x - target.x) < 13 && Math.abs(b.y - target.y) < 13) break;
      const big = Math.max(Math.abs(b.x - target.x), Math.abs(b.y - target.y)) > 30 ? 'Shift+' : '';
      await page.keyboard.press(Math.abs(b.x - target.x) >= Math.abs(b.y - target.y) ? (b.x < target.x ? big + 'ArrowRight' : big + 'ArrowLeft') : (b.y < target.y ? big + 'ArrowDown' : big + 'ArrowUp'));
    }
    const r = await page.evaluate(() => {
      const S = window.rb.state, d = RayModel.dirOf(S.angle), f = { x: S.box.x + d.x * 38, y: S.box.y + d.y * 38 };
      const obj = { slab: RayModel.slab(S.slab.c, 300, 120, S.slab.angle, 1.52), prism: RayModel.prism(S.prism.c, 280, S.prism.angle, 1.52), semicircle: RayModel.semicircle(S.semicircle.c, 170, S.semicircle.angle, 1.52) }[S.object];
      return { inside: RayModel.inside(obj, f), sel: S.sel };
    });
    await page.evaluate(() => { window.rb.state.sel = 0; window.rb.refresh(); });
    const got = { n1: await readout('n1'), n2: await readout('n2'), does: await readout('does'), what: await page.textContent('#what') };
    ok(r.inside, `${preset}: the arrow keys put the ray box's front inside the block`);
    eq(got.n1, want.n1, `${preset}, the ray box inside the block: n1 is the block's index`);
    eq(got.n2, '1.00', `${preset}, the ray box inside the block: n2 is air`);
    ok(got.does !== 'Goes straight on' && !/same refractive index as air/.test(got.what), `${preset}, inside the block: the ray does not "go straight on" (${got.does})`);
    if (want.does) eq(got.does, want.does, `${preset}, inside the block at 20 degrees: it bends away from the normal`);
    ok(/Bends away from the normal|Total internal reflection/.test(got.does), `${preset}, inside: it bends away or totally reflects (${got.does})`);
  }

  /* ── Show weak reflections ── */
  await page.evaluate(() => window.rb.preset('slab'));
  eq(await page.evaluate(() => window.panel.values().weak), false, 'Show weak reflections is off by default');
  eq(await page.evaluate(() => document.querySelectorAll('.rb-weak').length), 0, 'and nothing dotted is drawn');
  eq(await readout('reflection'), '30.0° (a faint reflection, not drawn)', 'the reflection readout says the faint reflection is not drawn');
  ok(await page.evaluate(() => document.getElementById('weakNote').hidden), 'the weak-reflection note is hidden');
  const before = [await readout('incidence'), await readout('refraction')];
  await page.click('#ctl [data-sim-control="weak"] [data-sim-part="input"]');
  eq(await page.evaluate(() => window.panel.values().weak), true, 'clicking Show weak reflections turns it on');
  await settle(page, 100);
  const weak = await page.evaluate(() => {
    const S = window.rb.state;
    const want = RayModel.trace(RayModel.beam({ x: S.box.x + RayModel.dirOf(S.angle).x * 38, y: S.box.y + RayModel.dirOf(S.angle).y * 38 }, S.angle, 1, 12),
      [RayModel.slab(S.slab.c, 300, 120, S.slab.angle, 1.52)], { weak: true, width: 900, height: 600 }).segments.filter(s => s.kind === 'weak');
    const drawn = [...document.querySelectorAll('.rb-weak')].map(l => ({ I: +l.dataset.intensity, op: +l.getAttribute('opacity') }));
    return { want: want.map(s => Math.round(s.intensity * 10000) / 10000), drawn, first: RayModel.fresnel(30, 1, 1.52) };
  });
  eq(weak.drawn.map(d => d.I), weak.want, 'the dotted weak rays carry the intensities the model gives');
  ok(Math.abs(weak.drawn[0].I - weak.first) < 1e-4, `the first one, off the top face, carries R = ${weak.first.toFixed(4)} (unpolarized Fresnel at 30 degrees)`);
  ok(weak.drawn.every((d, i, a) => i === 0 || (a[i - 1].I >= d.I) === (a[i - 1].op >= d.op)), 'the less light a weak ray carries, the fainter it is drawn');
  eq(await readout('reflection'), '30.0° (weak: 4.4% of the light)', 'the reflection readout says how much light reflects');
  eq([await readout('incidence'), await readout('refraction')], before, 'the main ray\'s angles do not change');
  ok(!(await page.evaluate(() => document.getElementById('weakNote').hidden)), 'the weak-reflection note shows');
  ok(/Weak reflections shown.*4\.4% of the light reflects/.test(await last()), 'the change is announced with the share: ' + await last());
  await page.evaluate(() => { window.rb.preset('tir'); window.panel.set('weak', true); });
  eq(await readout('refraction'), 'None: no light leaves', 'total internal reflection with weak reflections on: still no light leaves');
  ok(await page.evaluate(() => { const c = window.rb.state.semicircle.c; return [...document.querySelectorAll('.rb-weak')].every(l => +l.getAttribute('y1') <= c.y + 0.5 && +l.getAttribute('y2') <= c.y + 0.5); }), 'and no weak ray leaves through the flat face');
  await page.evaluate(() => window.rb.reset());
  eq(await page.evaluate(() => [window.panel.values().weak, document.querySelectorAll('.rb-weak').length]), [false, 0], 'Reset turns weak reflections off');

  /* ── the periscope ── */
  await page.selectOption('#preset', 'periscope');
  await settle(page, 100);
  eq(await page.evaluate(() => window.panel.values().object), 'periscope', 'the Periscope preset picks Two mirrors (periscope)');
  eq([await readout('hit'), await readout('incidence'), await readout('reflection')], ['1 of 2: the first mirror', '45.0°', '45.0°'], 'the first mirror: 45.0 in, 45.0 out, from the normal');
  const peri = await page.evaluate(() => window.rb.state.trace.segments.filter(s => s.kind === 'main').map(s => [s.x0, s.y0, s.x1, s.y1]));
  const first = peri[0], lastSeg = peri[peri.length - 1];
  ok(Math.abs(first[0] - first[2]) < 1e-6 && Math.abs(lastSeg[0] - lastSeg[2]) < 1e-6 && lastSeg[3] > lastSeg[1], 'the ray comes in straight down and leaves straight down: parallel');
  ok(Math.abs(Math.abs(lastSeg[0] - first[0]) - 320) < 1e-6, `and 320 px to the side (${Math.round(lastSeg[0] - first[0])})`);
  ok(/parallel to the way it came in, shifted sideways/.test(await last()), 'the preset says so');
  await page.click('#ctl [data-sim-control="next"] [data-sim-part="button"]');
  eq([await readout('hit'), await readout('incidence')], ['2 of 2: the second mirror', '45.0°'], 'Next hit: the second mirror, 45.0 from the normal');
  await page.focus('[data-drag="peri-a"]');
  await page.keyboard.press(']');
  await page.evaluate(() => { window.rb.state.sel = 0; window.rb.refresh(); });
  eq([await page.evaluate(() => window.rb.state.periscope.a.angle), await readout('incidence')], [46, '46.0°'], '] on the first mirror turns it one degree, and the incidence follows');
  ok(/First mirror turned 46 degrees/.test(await last()), 'and says so');
  await page.focus('[data-drag="peri-b-handle"]');
  await page.keyboard.press('Shift+[');
  eq(await page.evaluate(() => window.rb.state.periscope.b.angle), -145, 'Shift+[ on the second mirror\'s handle turns it ten degrees');
  await page.focus('[data-drag="peri-b"]');
  const bx = await page.evaluate(() => window.rb.state.periscope.b.c.x);
  await page.keyboard.press('ArrowLeft');
  eq(await page.evaluate(() => window.rb.state.periscope.b.c.x), bx - 5, 'an arrow key moves the focused mirror 5 px');
  ok(/periscope/.test(await page.evaluate(() => document.getElementById('svg').getAttribute('aria-label'))), 'the picture\'s name says periscope');

  /* ── the angle labels: 24 px as drawn, and never by another hit ── */
  for (const [w, h] of [[1280, 720], [1024, 768]]) {
    await page.setViewportSize({ width: w, height: h });
    await settle(page, 200);
    for (const p of ['mirror', 'slab', 'tir', 'prism', 'periscope']) {
      const sizes = await page.evaluate(p => {
        window.rb.preset(p);
        const svg = document.getElementById('svg'), k = svg.getBoundingClientRect().width / 900;
        return [...svg.querySelectorAll('text')].filter(t => t.getClientRects().length).map(t => [t.textContent, +(parseFloat(getComputedStyle(t).fontSize) * k).toFixed(1)]);
      }, p);
      const small = sizes.filter(s => s[1] < 24);
      eq(small, [], `${w}x${h}, ${p}: every stage text is 24 px or more as drawn`);
    }
  }
  await page.setViewportSize({ width: 1280, height: 720 });
  await settle(page, 200);

  /* ── the layout, for every state part 3 adds ── */
  const STATES = [];
  const ANGLES = [-80, -60, -40, -20, 0, 10, 20, 30, 40, 45, 60, 80];
  for (const a of ANGLES) for (const rays of [1, 5]) for (const protractor of [false, true]) {
    STATES.push({ object: 'periscope', material: 'glass', a, rays, protractor, weak: false });
    for (const object of ['slab', 'prism', 'semicircle']) STATES.push({ object, material: object === 'prism' ? 'water' : 'glass', a, rays, protractor, weak: true });
  }
  for (const [w, h] of [[1280, 720], [1920, 1080], [1024, 768]]) {
    await page.setViewportSize({ width: w, height: h });
    await settle(page, 200);
    const res = await page.evaluate(({ STATES, w }) => {
      const svg = document.getElementById('svg'), side = document.getElementById('panel');
      const bad = [];
      let checked = 0, nearHit = 0;
      const inside = (a, b, pad) => a.left >= b.left - pad && a.right <= b.right + pad && a.top >= b.top - pad && a.bottom <= b.bottom + pad;
      const hit = (a, b) => a.left < b.right - 0.5 && a.right > b.left + 0.5 && a.top < b.bottom - 0.5 && a.bottom > b.top + 0.5;
      for (const st of STATES) {
        const S = window.rb.state;
        window.rb.preset({ slab: 'slab', prism: 'prism', semicircle: 'tir', periscope: 'periscope' }[st.object]);
        S.material = st.material; S.rays = st.rays; S.protractor = st.protractor; S.weak = st.weak;
        window.panel.setValues({ material: st.material, rays: String(st.rays), protractor: st.protractor, weak: st.weak }, { silent: true });
        window.rb.refresh();
        window.rb.setAngle(st.a);
        const n = Math.max(1, window.rb.hits().length);
        for (let sel = 0; sel < n; sel++) {
          S.sel = sel; window.rb.refresh(); checked++;
          const tag = `${st.object} ${st.material}${st.weak ? ' weak' : ''} ${st.a}° ${st.rays} rays${st.protractor ? ' protractor' : ''} hit ${sel + 1}`;
          const sr = svg.getBoundingClientRect(), k = sr.width / 900;
          const texts = [...svg.querySelectorAll('text')].filter(t => t.textContent.trim() && t.getClientRects().length && !t.closest('[style*="display: none"]'))
            .map(t => ({ t, s: t.textContent, r: t.getBoundingClientRect(), px: parseFloat(getComputedStyle(t).fontSize) * k }));
          texts.forEach(x => {
            if (!inside(x.r, sr, 0.5)) bad.push(tag + ': outside the picture: ' + x.s);
            if (w <= 1280 && x.px < 24) bad.push(tag + `: "${x.s}" is ${x.px.toFixed(1)} px as drawn`);
          });
          for (let i = 0; i < texts.length; i++) for (let j = i + 1; j < texts.length; j++) if (hit(texts[i].r, texts[j].r)) bad.push(tag + ': overlap: ' + texts[i].s + ' / ' + texts[j].s);
          /* an angle label 30 px or more from every other hit of the middle ray (in the stage's own units) */
          const hs = window.rb.hits();
          window.rb.labels().forEach(t => {
            const r = t.getBoundingClientRect(), L = (r.left - sr.left) / k, R = (r.right - sr.left) / k, T = (r.top - sr.top) / k, B = (r.bottom - sr.top) / k;
            hs.forEach((o, i) => {
              if (i === S.sel) return;
              const dx = Math.max(L - o.point.x, 0, o.point.x - R), dy = Math.max(T - o.point.y, 0, o.point.y - B);
              if (Math.hypot(dx, dy) < 30) { nearHit++; bad.push(tag + `: the label "${t.textContent}" is ${Math.hypot(dx, dy).toFixed(1)} px from hit ${i + 1}`); }
            });
          });
          if (side.scrollWidth > side.clientWidth + 1) bad.push(tag + ': the side column scrolls sideways');
          const pr = side.getBoundingClientRect();
          const walker = document.createTreeWalker(side, NodeFilter.SHOW_TEXT);
          for (let nd; (nd = walker.nextNode());) {
            const pe = nd.parentElement;
            if (!nd.textContent.trim() || pe.closest('[hidden]') || pe.closest('.sim-sr')) continue;
            const range = document.createRange(); range.selectNodeContents(nd);
            for (const r of range.getClientRects()) if (r.width && !inside(r, pr, 0.5)) { bad.push(tag + ': side text outside the column: ' + nd.textContent.trim().slice(0, 30)); break; }
          }
          [...document.querySelectorAll('#outs [data-sim-readout]')].forEach(row => {
            const a = row.querySelector('dt').getBoundingClientRect(), b = row.querySelector('dd').getBoundingClientRect();
            if (hit(a, b)) bad.push(tag + ': a readout overlaps its label: ' + row.textContent.slice(0, 40));
          });
          if (bad.length > 40) return { bad, checked, nearHit };
        }
      }
      return { bad, checked, nearHit };
    }, { STATES, w });
    console.log(`  layout ${w}x${h}: ${res.checked} states`);
    eq(res.bad.slice(0, 12), [], `${w}x${h}: every text inside the picture, none overlapping, no label by another hit, the side text in its column, for all ${res.checked} states (${res.bad.length} problems)`);
  }
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.evaluate(() => window.rb.reset());

  /* ── 360 px wide ── */
  await page.setViewportSize({ width: 360, height: 740 });
  await settle(page, 200);
  for (const p of ['periscope', 'slab']) {
    await page.evaluate(p => { window.rb.preset(p); window.panel.set('weak', true); }, p);
    const sw = await page.evaluate(() => [document.documentElement.scrollWidth, document.documentElement.clientWidth]);
    ok(sw[0] <= sw[1], `360 px wide, ${p} with weak reflections: the page does not scroll sideways (${sw[0]} <= ${sw[1]})`);
  }
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.evaluate(() => window.rb.reset());

  /* ── the observation sheet ── */
  const rows = await page.evaluate(() => { window.rb.preset('slab'); return [window.rb.sheetRows(false), window.rb.sheetRows(true)]; });
  eq(rows[0], [['20.0°', '', ''], ['40.0°', '', ''], ['60.0°', '', ''], ['', '', '']], 'the student sheet: only the angles of incidence filled in, and a row for the student\'s own');
  const want = [20, 40, 60].map(i => [i.toFixed(1) + '°', i.toFixed(1) + '°', (Math.round(Math.asin(Math.sin(i * Math.PI / 180) / 1.52) * 1800 / Math.PI) / 10).toFixed(1) + '°']);
  eq(rows[1], want.concat([['', '', '']]), 'the teacher\'s key: reflection = incidence, refraction by Snell\'s law into glass (13.0, 25.0, 34.7)');
  eq(await page.evaluate(() => { window.rb.preset('mirror'); return window.rb.sheetRows(true); }), [['20.0°', '20.0°'], ['40.0°', '40.0°'], ['60.0°', '60.0°'], ['', '']], 'a mirror\'s key has no refraction column');
  /* one page: Chromium's PDF and the preview, for a block, the mirror and the periscope, both sheets */
  for (const [p, kind] of [['slab', 'student'], ['slab', 'key'], ['water', 'key'], ['mirror', 'student'], ['periscope', 'key']]) {
    await page.evaluate(p => window.rb.preset(p), p);
    await page.selectOption('#sheetKind', kind);
    await page.click('#print');
    eq(await page.evaluate(() => window.__printCalls > 0 && !!document.querySelector('#printArea .sim-sheet')), true, `${p} ${kind}: Print builds the sheet and prints`);
    const t = await page.textContent('#printArea .sim-sheet-title');
    ok(kind === 'key' ? /teacher’s key/.test(t) : !/key/.test(t), `${p} ${kind}: the title says which sheet (${t})`);
    /* measured at the printable width, 7.5 in */
    await page.setViewportSize({ width: 720, height: 960 });
    await page.emulateMedia({ media: 'print' });
    const pdf = await page.pdf({ format: 'Letter', preferCSSPageSize: true });
    const pages = (pdf.toString('latin1').match(/\/Type\s*\/Page[^s]/g) || []).length;
    /* every text on the sheet inside it; the grid's labels inside the grid and apart */
    const fit = await page.evaluate(() => {
      /* the sheet's own box (1.5 px of slack: an 18 pt title's glyphs rise 1 px above its line box) */
      const sheet = document.querySelector('#printArea .sim-sheet'), s0 = sheet.getBoundingClientRect(), sr = s0, bad = [];
      if (s0.width > 7.5 * 96 + 1) bad.push('the sheet is wider than the printable page: ' + s0.width);
      const inside = (a, b) => a.left >= b.left - 1.5 && a.right <= b.right + 1.5 && a.top >= b.top - 1.5 && a.bottom <= b.bottom + 1.5;
      const walker = document.createTreeWalker(sheet, NodeFilter.SHOW_TEXT);
      for (let nd; (nd = walker.nextNode());) {
        if (!nd.textContent.trim() || nd.parentElement.closest('.sim-sheet-picture')) continue;
        const range = document.createRange(); range.selectNodeContents(nd);
        for (const r of range.getClientRects()) if (r.width && !inside(r, sr)) { bad.push('outside the sheet: ' + nd.textContent.trim().slice(0, 30)); break; }
      }
      const grid = sheet.querySelector('.rb-sheet-grid svg'), gr = grid.getBoundingClientRect();
      const gt = [...grid.querySelectorAll('text')].map(x => ({ s: x.textContent, r: x.getBoundingClientRect() }));
      gt.forEach(x => { if (!inside(x.r, gr)) bad.push('outside the grid: ' + x.s); });
      for (let i = 0; i < gt.length; i++) for (let j = i + 1; j < gt.length; j++) {
        const a = gt[i].r, b = gt[j].r;
        if (a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top) bad.push('grid labels overlap: ' + gt[i].s + ' / ' + gt[j].s);
      }
      const cells = [...sheet.querySelectorAll('td, th')].filter(c => c.scrollWidth > c.clientWidth + 1).map(c => c.textContent);
      if (cells.length) bad.push('cells that overflow: ' + cells.join(', '));
      const halo = [...sheet.querySelectorAll('.sim-sheet-picture text')].filter(x => getComputedStyle(x).paintOrder !== 'stroke').length;   /* the kit's copy carries it (AI-316) */
      return { bad, gridTexts: gt.length, halo, pictureTexts: sheet.querySelectorAll('.sim-sheet-picture text').length };
    });
    await page.emulateMedia({ media: 'screen' });
    await page.setViewportSize({ width: 1280, height: 720 });
    eq(pages, 1, `${p} ${kind}: the printed sheet is one Letter page (Chromium's PDF)`);
    eq(fit.bad, [], `${p} ${kind}: every text inside the sheet, the grid's labels inside the grid and apart, no cell overflows`);
    eq(fit.gridTexts, 10, `${p} ${kind}: the grid names the normal and the surface and numbers 30 and 60 from the normal in each quarter`);
    ok(fit.pictureTexts > 0 && fit.halo === 0, `${p} ${kind}: the stage copy paints its text halo under the letters (${fit.pictureTexts} texts)`);
    await page.click('#preview');
    await page.waitForSelector('dialog.pk-preview[open]');
    await settle(page, 400);
    eq(await page.evaluate(() => Number(document.querySelector('dialog.pk-preview').getAttribute('data-pk-pages'))), 1, `${p} ${kind}: the preview shows one page`);
    await page.keyboard.press('Escape');
    await settle(page, 150);
  }
  /* Ctrl+P presses no button: beforeprint builds the sheet */
  await page.evaluate(() => { document.getElementById('printArea').textContent = ''; window.rb.preset('prism'); window.dispatchEvent(new Event('beforeprint')); });
  ok(await page.evaluate(() => /Glass prism/.test(document.querySelector('#printArea .sim-sheet-setup').textContent)), 'Ctrl+P (beforeprint) builds the sheet for what is on the stage');

  /* AI-315: on the sheet's picture the slab's "n = 1.52" label is clear of every ray (it crossed the refracted ray on
     paper built from a 1024x768 screen, where the stage's text is larger), for a sheet built on any of three screens,
     every ray angle from -70 to 70, glass, water and n = 2.50; the stage is drawn as it was afterwards */
  {
    const bad = [], seen = { cases: 0, outside: 0, normalTouch: 0 };
    for (const [w, h] of [[1024, 768], [1280, 720], [1920, 1080]]) {
      await page.setViewportSize({ width: w, height: h }); await settle(page, 150);
      for (const [material, index] of [['glass', 1.52], ['water', 1.333], ['custom', 2.5]]) for (let a = -70; a <= 70; a += 10) {
        const before = await page.evaluate(({ material, index, a }) => {
          window.rb.preset('slab'); window.panel.setValues({ material, index }, { silent: true });
          const S = window.rb.state; S.material = material; S.index = index; window.rb.setAngle(a);
          const m = document.querySelector('#svg [data-text="material"]');
          const st = { fs: getComputedStyle(m).fontSize, x: m.querySelector('tspan').getAttribute('x'), y: m.querySelector('tspan').getAttribute('y') };
          document.getElementById('printArea').textContent = ''; window.dispatchEvent(new Event('beforeprint'));
          const m2 = document.querySelector('#svg [data-text="material"]');
          return { st, after: { fs: getComputedStyle(m2).fontSize, x: m2.querySelector('tspan').getAttribute('x'), y: m2.querySelector('tspan').getAttribute('y') } };
        }, { material, index, a });
        const tag = `built at ${w}x${h}, ${material}, ray ${a}°`;
        if (JSON.stringify(before.st) !== JSON.stringify(before.after)) bad.push(`${tag}: the stage's label changed after the sheet was built (${JSON.stringify(before.st)} -> ${JSON.stringify(before.after)})`);
        await page.emulateMedia({ media: 'print' });
        const m = await page.evaluate(() => {
          const svg = document.querySelector('#printArea .sim-sheet-picture svg'), sr = svg.getBoundingClientRect(), k = sr.width / 900;
          const mat = svg.querySelector('[data-text="material"]');
          if (!mat) return null;
          const rects = [...mat.querySelectorAll('tspan')].map(t => t.getBoundingClientRect());
          const gap = sel => {
            let d = Infinity;
            for (const l of svg.querySelectorAll(sel)) {
              const ctm = l.getScreenCTM(), P = (x, y) => new DOMPoint(x, y).matrixTransform(ctm);
              const p0 = P(+l.getAttribute('x1'), +l.getAttribute('y1')), p1 = P(+l.getAttribute('x2'), +l.getAttribute('y2'));
              const n = Math.ceil(Math.hypot(p1.x - p0.x, p1.y - p0.y) / 0.5);
              for (let i = 0; i <= n; i++) {
                const x = p0.x + (p1.x - p0.x) * i / n, y = p0.y + (p1.y - p0.y) * i / n;
                for (const r of rects) d = Math.min(d, Math.hypot(Math.max(r.left - x, 0, x - r.right), Math.max(r.top - y, 0, y - r.bottom)));
              }
            }
            return d / k;   // in the picture's own units (900 wide)
          };
          /* AI-323: the arrowheads (the small triangles; the block's own polygon is far larger) and the other labels too */
          const rd = (a, r) => Math.hypot(Math.max(r.left - a.right, 0, a.left - r.right), Math.max(r.top - a.bottom, 0, a.top - r.bottom));
          let arrow = Infinity, label = Infinity;
          for (const pg of svg.querySelectorAll('polygon')) { const b = pg.getBoundingClientRect(); if (b.width > 24 * k) continue; for (const r of rects) arrow = Math.min(arrow, rd(b, r)); }
          for (const t of svg.querySelectorAll('[data-text^="label-"]')) { const b = t.getBoundingClientRect(); for (const r of rects) label = Math.min(label, rd(b, r)); }
          const inPic = rects.every(r => r.left >= sr.left && r.right <= sr.right && r.top >= sr.top && r.bottom <= sr.bottom);
          return { arrow: arrow / k, label: label / k, ray: gap('line[data-ray]:not([data-weak])'), normal: gap('line[data-normal]'), inPic, place: mat.getAttribute('data-place'), fs: getComputedStyle(mat).fontSize };
        });
        await page.emulateMedia({ media: 'screen' });
        if (!m) continue;
        seen.cases++; if (m.place === 'outside') seen.outside++; if (m.normal < 4) seen.normalTouch++;
        if (m.arrow < 6) bad.push(`${tag}: the label is ${m.arrow.toFixed(1)} units from an arrowhead`);
        if (m.label < 6) bad.push(`${tag}: the label is ${m.label.toFixed(1)} units from an angle label`);
        if (m.ray < 4) bad.push(`${tag}: the label is ${m.ray.toFixed(1)} units from a ray`);
        if (!m.inPic) bad.push(`${tag}: the label leaves the picture`);
        if (m.fs !== '28px') bad.push(`${tag}: the picture's text is ${m.fs}, not the paper size 28px`);
      }
    }
    eq(bad.slice(0, 5), [], `the sheet's slab label clear of every ray, inside the picture, at paper size, the stage unchanged (${seen.cases} sheets, ${seen.outside} with the label beside the slab, ${seen.normalTouch} touching a normal)`);
    ok(seen.cases >= 120, `the sweep built the slab's sheet ${seen.cases} times`);
    await page.setViewportSize({ width: 1280, height: 720 });
  }

  /* ── axe; nothing stored; nothing offsite ── */
  await page.evaluate(() => { window.rb.preset('periscope'); });
  eq((await a11yScan(page)).map(v => v.id + ': ' + v.nodes.join(', ')), [], 'axe is clean with the periscope');
  await page.evaluate(() => { window.rb.preset('slab'); window.panel.set('weak', true); });
  eq((await a11yScan(page)).map(v => v.id + ': ' + v.nodes.join(', ')), [], 'axe is clean with weak reflections on');
  eq(await page.evaluate(() => Object.keys(localStorage)), [], 'the page has stored nothing');
  ok(!/\b(wants?|shortest path|particles?)\b/i.test(await page.evaluate(() => document.body.innerText)), 'no text says light wants anything, takes the shortest path, or is a particle');
  eq(page.__errs, [], 'no page or console errors');
  eq(page.__blocked, [], 'no offsite request');
} finally {
  await browser.close();
  server.close();
}

console.log(failed ? `smoke-rb-lesson: ${passed} passed, ${failed} FAILED` : `smoke-rb-lesson: ${passed} passed`);
process.exit(failed ? 1 : 0);
