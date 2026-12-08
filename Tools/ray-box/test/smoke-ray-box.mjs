// smoke-ray-box.mjs — 148 Light & Mirrors in a real browser (S20 part 1, AI-246: the plane mirror and the slab).
//
//   node Tools/ray-box/test/smoke-ray-box.mjs   (npm run test:ray-box-smoke)
//
// What it holds, for part 1: the page opens at the defaults (a plane mirror, one ray at 30 degrees, incidence and
// reflection 30.0 degrees from the normal) with nothing stored; THE SLAB PRESET shows an emergent ray parallel to the
// incident one and shifted sideways by t sin(i - r) / cos(r), with 30.0 in and 19.2 refracted, n1 1.00 and n2 1.52,
// "Bends toward the normal", and Next hit gives the bottom face (19.2 in, 30.0 out, "Bends away from the normal",
// critical angle 41.1); water and a custom index change the refraction; KEYBOARD ROTATE CHANGES THE ANGLE ([ and ] on
// the ray box, on its handle and on the page; Shift for 10; [ and ] on the mirror turn the mirror and the incidence
// with it); the arrow keys move what has focus 5 px; 3 and 5 rays; the protractor's 36 ticks; no object; the predict
// questions veil the picture and reveal the answer. THE LAYOUT, FOR EVERY STATE IT DRAWS (no object, the mirror and
// the slab in glass, water and n = 2.50, every ray angle from -80 to 80 in steps of 10 and 45, 1 and 5 rays, every hit
// of the middle ray selected, the protractor on and off): at 1280x720, 1920x1080 and 1024x768 every stage text is
// inside the picture, no two texts overlap, the slab's material label is inside the slab, and the side column's text
// is inside the column; at 1280x720 every stage text is 24 px or more as drawn, and the readouts 24 px or more. At
// 360 px wide the page does not scroll sideways. Snapshot, fullscreen, axe clean in both themes, nothing stored,
// nothing offsite, and no text says light "wants" anything or calls it a particle. Run it again with FONTCONFIG_FILE
// pointing at a DejaVu-only fonts.conf (as CI). Exits 1 on any failure.
//
// Port 9250.
/* global RayModel -- the page's model global, read inside page.evaluate() */
import { serve, launch, prepPage, settle, a11yScan } from '../../board-check/harness.mjs';

const PORT = 9250;
const BASE = `http://127.0.0.1:${PORT}`;
const URL_PAGE = BASE + '/Tools/148-light-and-mirrors.html';

let passed = 0, failed = 0;
const ok = (cond, label) => {
  if (cond) { passed++; return true; }
  failed++; console.log('  FAIL ' + label); return false;
};
const eq = (a, b, label) => ok(JSON.stringify(a) === JSON.stringify(b), `${label} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);

const VIEWS = [[1280, 720], [1920, 1080], [1024, 768]];
const READ = ['hit', 'incidence', 'reflection', 'refraction', 'n1', 'n2', 'critical', 'does'];

const server = await serve(PORT);
const browser = await launch();
try {
  const page = await prepPage(browser, BASE, { width: 1920, height: 1080 });
  await page.goto(URL_PAGE);
  await settle(page, 300);
  const readout = id => page.textContent(`[data-sim-readout="${id}"] [data-sim-part="value"]`);
  const readAll = () => Promise.all(READ.map(readout));
  const last = () => page.evaluate(() => window.live.last());
  const angle = () => page.evaluate(() => window.rb.state.angle);
  const blur = () => page.evaluate(() => document.activeElement && document.activeElement.blur && document.activeElement.blur());

  /* ── opens at the defaults ── */
  eq(await page.evaluate(() => window.panel.values()), { object: 'mirror', rays: '1', angle: 30, material: 'glass', index: 1.52, normals: true, protractor: false, angles: true }, 'the controls at the spec’s defaults');
  eq(await readAll(), ['1 of 1: the mirror', '30.0°', '30.0°', '—', '—', '—', '—', 'Reflects: angle of reflection = angle of incidence'], 'the readouts: incidence and reflection 30.0 from the normal');
  eq(await page.evaluate(() => [...document.querySelectorAll('#labels text')].map(t => t.textContent)), ['incidence 30.0°', 'reflection 30.0°'], 'the stage labels the two angles');
  eq(await page.textContent('#what'), 'The ray arrives at the mirror 30.0 degrees from the normal and reflects 30.0 degrees from the normal on the other side.', 'the side says it, from the normal');
  eq(await page.evaluate(() => document.querySelectorAll('[data-normal]').length), 1, 'one dotted normal at the hit');
  ok(await page.evaluate(() => { const r = document.querySelectorAll('[data-arc]'); return r.length === 2; }), 'an arc for each angle');
  ok(/^A ray box aiming 30 degrees from straight down at a plane mirror\. The ray arrives at the mirror/.test(await page.getAttribute('#svg', 'aria-label')), 'the picture describes itself');
  /* the reflected ray leaves at 30 from the normal on the other side */
  const refl = await page.evaluate(() => { const s = window.rb.state.trace.segments; const o = s[1]; return RayModel.angleOf({ x: o.x1 - o.x0, y: o.y1 - o.y0 }); });
  ok(Math.abs(refl - 150) < 1e-6, `the reflected ray goes up at 30 degrees from the normal (angle from down ${refl})`);

  /* ── the slab preset: the emergent ray is parallel to the incident one ── */
  await page.click('#presetSlab');
  eq(await readAll(), ['1 of 2: air to glass', '30.0°', '30.0° (a faint reflection, not drawn)', '19.2°', '1.00', '1.52', 'None: going into a higher index (n2 is larger)', 'Bends toward the normal'], 'into the glass slab: 30.0 in, 19.2 refracted, toward the normal');
  ok(/^Preset: Into a glass slab\. From air to glass: angle of incidence 30\.0 degrees\. Angle of refraction 19\.2 degrees\. Bends toward the normal\. The ray leaves the slab parallel/.test(await last()), 'the preset is announced');
  const geo = await page.evaluate(() => {
    const segs = window.rb.state.trace.segments.filter(s => s.ray === 0 && s.kind === 'main');
    const u = s => { const x = s.x1 - s.x0, y = s.y1 - s.y0, l = Math.hypot(x, y); return { x: x / l, y: y / l }; };
    const a = u(segs[0]), b = u(segs[segs.length - 1]), first = segs[0], lastS = segs[segs.length - 1];
    const perp = Math.abs((lastS.x0 - first.x0) * a.y - (lastS.y0 - first.y0) * a.x);
    return { n: segs.length, a, b, perp, want: RayModel.lateralShift(120, 30, 1.52), inside: segs[1].n };
  });
  ok(geo.n === 3 && Math.abs(geo.a.x - geo.b.x) < 1e-9 && Math.abs(geo.a.y - geo.b.y) < 1e-9, 'the emergent ray is parallel to the incident one');
  ok(Math.abs(geo.perp - geo.want) < 1e-6 && geo.perp > 20, `and shifted sideways by ${geo.want.toFixed(2)} px (got ${geo.perp.toFixed(2)})`);
  eq(geo.inside, 1.52, 'the middle segment is inside the glass');
  eq(await page.evaluate(() => [...document.querySelectorAll('#labels text')].map(t => t.textContent)), ['incidence 30.0°', 'refraction 19.2°'], 'the stage labels incidence and refraction');
  eq(await page.evaluate(() => document.querySelector('[data-text="material"]').textContent), 'Glassn = 1.52', 'the slab says glass, n = 1.52');
  await page.click('[data-sim-control="next"] button');
  eq(await readAll(), ['2 of 2: glass to air', '19.2°', '19.2° (a faint reflection, not drawn)', '30.0°', '1.52', '1.00', '41.1°', 'Bends away from the normal'], 'Next hit: out of the glass, 19.2 in, 30.0 out, away from the normal, critical angle 41.1');
  ok(/^Hit 2 of 2\. From glass to air/.test(await last()), 'and it is announced');
  await page.click('[data-sim-control="next"] button');
  eq(await readout('hit'), '1 of 2: air to glass', 'Next hit goes round to the first');
  ok(await page.evaluate(() => window.panel.control('index').querySelector('input').disabled), 'the index slider is off unless Custom');
  await page.evaluate(() => window.panel.set('material', 'water'));
  eq([await readout('refraction'), await readout('n2'), await page.evaluate(() => document.querySelector('[data-text="material"]').textContent)], ['22.0°', '1.333', 'Watern = 1.333'], 'water: 22.0 refracted, n2 1.333');
  await page.evaluate(() => { window.panel.set('material', 'custom'); window.panel.set('index', 2.42); });
  ok(!(await page.evaluate(() => window.panel.control('index').querySelector('input').disabled)), 'Custom turns the index slider on');
  eq([await readout('refraction'), await readout('n2')], ['11.9°', '2.42'], 'n = 2.42: 11.9 refracted');
  await page.evaluate(() => { window.panel.set('material', 'glass'); window.rb.setAngle(0); });
  eq([await readout('incidence'), await readout('refraction'), await readout('does')], ['0.0°', '0.0°', 'Crosses along the normal without bending'], 'straight down: no bending');

  /* ── keyboard rotate changes the angle ── */
  await page.click('#presetMirror');
  await page.focus('[data-drag="box"]');
  await page.keyboard.press(']');
  eq([await angle(), await page.evaluate(() => window.panel.get('angle')), await readout('incidence')], [31, 31, '31.0°'], '] on the ray box: 31 degrees, the slider follows, incidence 31.0');
  ok(/^Ray angle 31 degrees\./.test(await last()), 'and it is announced');
  await page.keyboard.press('Shift+BracketRight');
  eq(await angle(), 41, 'Shift+] turns 10 more: 41');
  const hitAt = await page.evaluate(() => window.rb.selected().point);
  ok(Math.abs(hitAt.x - 450) < 0.5 && Math.abs(hitAt.y - 480) < 0.5, 'turning swings the box round its aim: the ray still lands on the same spot');
  await page.keyboard.press('[');
  eq(await angle(), 40, '[ turns back 1');
  await page.focus('[data-drag="box-handle"]');
  await page.keyboard.press('ArrowLeft');
  eq(await angle(), 39, 'Left on the turning handle: 1 less');
  await blur();
  await page.keyboard.press(']');
  eq(await angle(), 40, '] with nothing focused turns the ray box too');
  for (let i = 0; i < 10; i++) await page.keyboard.press('}');
  eq(await angle(), 80, 'and stops at 80');
  ok(/at its limit/.test(await last()), 'saying so');
  await page.click('#presetMirror');
  const bx = await page.evaluate(() => ({ ...window.rb.state.box }));
  await page.focus('[data-drag="box"]');
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('Shift+ArrowDown');
  const bx2 = await page.evaluate(() => ({ ...window.rb.state.box }));
  ok(Math.abs(bx2.x - bx.x - 5) < 1e-6 && Math.abs(bx2.y - bx.y - 25) < 1e-6, `arrows move the ray box 5 px, Shift 25 (${bx.x},${bx.y} -> ${bx2.x},${bx2.y})`);
  await page.click('#presetMirror');
  await page.focus('[data-drag="mirror"]');
  await page.keyboard.press('[');
  eq([await page.evaluate(() => window.rb.state.mirror.angle), await readout('incidence'), await readout('reflection')], [-1, '29.0°', '29.0°'], '[ on the mirror turns it 1 degree (its normal tips toward the ray): incidence and reflection 29.0, still equal');
  await page.keyboard.press('Shift+BracketRight');
  eq([await page.evaluate(() => window.rb.state.mirror.angle), await readout('incidence')], [9, '39.0°'], 'Shift+] turns it 10 the other way: 39.0');
  await page.focus('[data-drag="mirror-handle"]');
  await page.keyboard.press('ArrowDown');
  eq(await page.evaluate(() => window.rb.state.mirror.angle), 10, 'Down on the mirror’s handle turns it 1');
  await page.click('#presetSlab');
  await page.focus('[data-drag="slab"]');
  await page.keyboard.press(']');
  eq(await page.evaluate(() => window.rb.state.slab.angle), 1, '] on the slab turns it');

  /* ── rays, protractor, no object ── */
  await page.click('#presetSlab');
  await page.evaluate(() => window.panel.set('rays', '5'));
  eq(await page.evaluate(() => new Set(window.rb.state.trace.segments.map(s => s.ray)).size), 5, '5 rays');
  eq(await readout('incidence'), '30.0°', 'the readouts are the middle ray’s');
  await page.evaluate(() => window.panel.set('rays', '3'));
  eq(await page.evaluate(() => document.querySelectorAll('.rb-ray').length), 9, '3 rays, 3 segments each');
  await page.evaluate(() => window.panel.set('protractor', true));
  eq(await page.evaluate(() => document.querySelectorAll('[data-tick]').length), 36, 'the protractor: a tick every 10 degrees');
  eq(await page.evaluate(() => document.querySelector('[data-tick="0"]') !== null), true, 'measured from the normal');
  await page.evaluate(() => window.panel.set('object', 'none'));
  eq(await readAll(), ['None', '—', '—', '—', '—', '—', '—', 'Meets nothing'], 'no object: no hit');
  eq(await page.textContent('#what'), 'Choose an object for the ray to meet.', 'and the side says so');

  /* ── predict ── */
  await page.click('#ask');
  ok(await page.evaluate(() => document.getElementById('svg').classList.contains('sim-veiled')), 'Predict veils the picture');
  ok(/plane mirror 30 degrees from the normal/.test(await page.evaluate(() => window.gate.el.textContent)), 'the first question is the mirror at 30 from the normal');
  await page.evaluate(() => { window.gate.choose('30'); window.gate.reveal(); });
  ok(!(await page.evaluate(() => document.getElementById('svg').classList.contains('sim-veiled'))), 'Reveal shows the picture');
  eq(await readout('reflection'), '30.0°', 'with the mirror at 30: reflection 30.0');
  await page.evaluate(() => { window.gate.next(); window.gate.reveal(); });
  eq(await readout('refraction'), '19.2°', 'the second question reveals the slab: 19.2, toward the normal');
  await page.evaluate(() => window.gate.close());

  /* ── snapshot, fullscreen ── */
  await page.click('#reset');
  const shot = await page.evaluate(() => SimKit.snapshot.stage(document.getElementById('stage'), { width: 900 }).then(b => createImageBitmap(b)).then(i => [i.width, i.height]));
  ok(shot[0] === 1800 && shot[1] >= 1190 && shot[1] <= 1210, 'the snapshot is the whole stage, 1800 by about 1200: ' + shot);
  await page.click('#full');
  await settle(page, 300);
  ok(await page.evaluate(() => document.getElementById('simApp').classList.contains('is-fullscreen')), 'Fullscreen puts the stage and its controls full screen');
  await page.evaluate(() => { if (document.fullscreenElement) return document.exitFullscreen(); if (window.mounted.stage.exit) window.mounted.stage.exit(); });
  await settle(page, 200);

  /* ── the layout holds, for every state it draws ── */
  const STATES = [];
  const ANGLES = [-80, -70, -60, -50, -40, -30, -20, -10, 0, 10, 20, 30, 40, 45, 50, 60, 70, 80];
  for (const object of ['none', 'mirror', 'slab']) for (const material of object === 'slab' ? ['glass', 'water', 'custom'] : ['glass'])
    for (const a of ANGLES) for (const rays of [1, 5]) for (const protractor of [false, true]) STATES.push({ object, material, a, rays, protractor });
  for (const [w, h] of VIEWS) {
    await page.setViewportSize({ width: w, height: h });
    await settle(page, 200);
    const res = await page.evaluate(({ STATES, w }) => {
      const svg = document.getElementById('svg'), side = document.getElementById('panel');
      const bad = [];
      let checked = 0;
      const inside = (a, b, pad) => a.left >= b.left - pad && a.right <= b.right + pad && a.top >= b.top - pad && a.bottom <= b.bottom + pad;
      const hit = (a, b) => a.left < b.right - 0.5 && a.right > b.left + 0.5 && a.top < b.bottom - 0.5 && a.bottom > b.top + 0.5;
      for (const st of STATES) {
        const S = window.rb.state;
        window.rb.preset(st.object === 'slab' ? 'slab' : 'mirror');
        S.object = st.object; S.material = st.material; S.index = 2.5; S.rays = st.rays; S.protractor = st.protractor;
        window.panel.setValues({ object: st.object, material: st.material, index: 2.5, rays: String(st.rays), protractor: st.protractor }, { silent: true });
        window.rb.refresh();
        window.rb.setAngle(st.a);
        const n = Math.max(1, window.rb.hits().length);
        for (let sel = 0; sel < n; sel++) {
          S.sel = sel; window.rb.refresh(); checked++;
          const tag = `${st.object}${st.object === 'slab' ? ' ' + st.material : ''} ${st.a}° ${st.rays} rays${st.protractor ? ' protractor' : ''} hit ${sel + 1}`;
          const sr = svg.getBoundingClientRect(), k = sr.width / 900;
          const texts = [...svg.querySelectorAll('text')].filter(t => t.textContent.trim() && t.getClientRects().length && getComputedStyle(t).display !== 'none' && !t.closest('[style*="display: none"]'))
            .map(t => ({ t, s: t.textContent, r: t.getBoundingClientRect(), px: parseFloat(getComputedStyle(t).fontSize) * k }));
          texts.forEach(x => {
            if (!inside(x.r, sr, 0.5)) bad.push(tag + ': outside the picture: ' + x.s);
            if (w === 1280 && x.px < 24) bad.push(tag + `: "${x.s}" is ${x.px.toFixed(1)} px as drawn`);
          });
          for (let i = 0; i < texts.length; i++) for (let j = i + 1; j < texts.length; j++) if (hit(texts[i].r, texts[j].r)) bad.push(tag + ': overlap: ' + texts[i].s + ' / ' + texts[j].s);
          /* the material label inside the slab (each line inside the slab's box, the slab being level) */
          const mat = svg.querySelector('[data-text="material"]');
          if (st.object === 'slab' && mat) {
            const slab = svg.querySelector('[data-drag="slab"] polygon').getBoundingClientRect();
            [...mat.querySelectorAll('tspan')].forEach(ts => { if (!inside(ts.getBoundingClientRect(), slab, 0)) bad.push(tag + ': the material label leaves the slab: ' + ts.textContent); });
          }
          /* the side column */
          if (side.scrollWidth > side.clientWidth + 1) bad.push(tag + ': the side column scrolls sideways');
          const pr = side.getBoundingClientRect();
          const walker = document.createTreeWalker(side, NodeFilter.SHOW_TEXT);
          for (let nd; (nd = walker.nextNode());) {
            const pe = nd.parentElement;
            if (!nd.textContent.trim() || pe.closest('[hidden]') || pe.closest('.sim-sr')) continue;
            const range = document.createRange(); range.selectNodeContents(nd);
            for (const r of range.getClientRects()) if (r.width && !inside(r, pr, 0.5)) { bad.push(tag + ': side text outside the column: ' + nd.textContent.trim().slice(0, 30)); break; }
          }
          /* each readout's label and value apart */
          [...document.querySelectorAll('#outs [data-sim-readout]')].forEach(row => {
            const a = row.querySelector('dt').getBoundingClientRect(), b = row.querySelector('dd').getBoundingClientRect();
            if (hit(a, b)) bad.push(tag + ': a readout overlaps its label: ' + row.textContent.slice(0, 40));
          });
          if (w === 1280) [...document.querySelectorAll('#outs dt, #outs dd')].forEach(e2 => { const px = parseFloat(getComputedStyle(e2).fontSize); if (px < 24) bad.push(tag + ': a readout is ' + px + ' px'); });
          if (bad.length > 40) return { bad, checked };
        }
      }
      return { bad, checked };
    }, { STATES, w });
    eq(res.bad.slice(0, 12), [], `${w}x${h}: every text inside the picture, none overlapping, the material inside the slab, the side text inside its column, for all ${res.checked} states (${res.bad.length} problems)`);
    const bottom = await page.evaluate(() => document.getElementById('stage').getBoundingClientRect().bottom);
    ok(bottom <= h + 1, `${w}x${h}: the stage is whole on screen (bottom ${Math.round(bottom)})`);
  }
  await page.setViewportSize({ width: 1920, height: 1080 });
  await page.evaluate(() => window.rb.reset());

  /* ── 360 px wide: no sideways scroll ── */
  await page.setViewportSize({ width: 360, height: 740 });
  await settle(page, 200);
  for (const p of ['mirror', 'slab']) {
    await page.evaluate(p => { window.rb.preset(p); window.panel.set('protractor', true); }, p);
    const sw = await page.evaluate(() => [document.documentElement.scrollWidth, document.documentElement.clientWidth]);
    ok(sw[0] <= sw[1], `360 px wide, ${p}: the page does not scroll sideways (${sw[0]} <= ${sw[1]})`);
  }
  await page.setViewportSize({ width: 1920, height: 1080 });
  await page.evaluate(() => window.rb.reset());

  /* ── axe both themes; nothing stored; nothing offsite ── */
  await page.click('#presetSlab');
  const scanLight = await a11yScan(page);
  eq(scanLight.map(v => v.id + ': ' + v.nodes.join(', ')), [], 'axe is clean (light)');
  eq(await page.evaluate(() => Object.keys(localStorage)), [], 'the page has stored nothing');
  ok(!/\b(wants?|shortest path|particles?)\b/i.test(await page.evaluate(() => document.body.innerText + ' ' + document.title + ' ' + document.querySelector('meta[name=description]').content)), 'no text says light wants anything, takes the shortest path, or is a particle');
  ok(!/from the surface/i.test(await page.evaluate(() => document.body.innerText)), 'no angle is said to be measured from the surface');
  eq(page.__errs, [], 'no page or console errors');
  eq(page.__blocked, [], 'no offsite request');
  await page.evaluate(() => localStorage.setItem('gvb-a11y-prefs', JSON.stringify({ theme: 'dark' })));
  await page.reload();
  await settle(page, 300);
  eq(await page.evaluate(() => document.documentElement.getAttribute('data-theme')), 'dark', 'the page is in the dark theme');
  await page.evaluate(() => { window.rb.preset('mirror'); });
  const scanDark = await a11yScan(page);
  eq(scanDark.map(v => v.id + ': ' + v.nodes.join(', ')), [], 'axe is clean (dark)');
  eq(page.__errs, [], 'no page or console errors in the dark theme');
  await page.evaluate(() => localStorage.removeItem('gvb-a11y-prefs'));
} finally {
  await browser.close();
  server.close();
}

console.log(failed ? `smoke-ray-box: ${passed} passed, ${failed} FAILED` : `smoke-ray-box: ${passed} passed`);
process.exit(failed ? 1 : 0);
