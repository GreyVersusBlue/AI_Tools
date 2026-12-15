// smoke-ray-box.mjs — 148 Light & Mirrors in a real browser (S20 part 1, AI-246: the plane mirror and the slab; part 2,
// AI-279: the prism, the semicircular block and total internal reflection).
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
// is inside the column; at 1280x720 and (since part 3) 1024x768 every stage text is 24 px or more as drawn, and the readouts 24 px or more at 1280x720. At
// 360 px wide the page does not scroll sideways. Snapshot, fullscreen, axe clean in both themes, nothing stored,
// nothing offsite, and no text says light "wants" anything or calls it a particle. Run it again with FONTCONFIG_FILE
// pointing at a DejaVu-only fonts.conf (as CI). Exits 1 on any failure.
//
// Part 2 (AI-279): the presets are one "Start from" menu. BENDING AWAY (glass semicircle, 40 at the flat face: 77.7,
// away, critical 41.1); TOTAL INTERNAL REFLECTION (45 at the flat face: no transmitted ray, nothing below the flat face,
// the readout says "None: no light leaves" and "Total internal reflection", the curved face crossed along its normal);
// WATER TO AIR (48: 82.1, critical 48.6; ] turns the box round the centre to 49 and it is total internal reflection);
// the PRISM (35.0 in, 22.2; 37.8, 68.8 out; the dispersion note shows only with the prism); predict question (c); the
// block's handle and [ ] turn the prism and the semicircle. THE DRAWN ANGLES AND THE READOUTS AGAINST AN INDEPENDENT
// CHECKER (_rb-check.mjs): for 300 random setups of the prism and the semicircle (place, turn, index, ray angle, every
// hit of the middle ray), the readouts and the stage labels equal the checker's values to one decimal, and the angles
// measured off the drawn SVG lines (the ray in, the ray out, the normal) equal the readouts to 0.06 degrees. The layout
// loop covers both new objects in three materials, and the 360 px check both new presets.
//
// Port 9250.
/* global RayModel, StateLink -- the page's model and the share encoder, read inside page.evaluate() */
import { serve, launch, prepPage, settle, a11yScan } from '../../board-check/harness.mjs';
import { follow, one, onEdge } from './_rb-check.mjs';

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
  eq(await page.evaluate(() => window.panel.values()), { object: 'mirror', rays: '1', angle: 30, material: 'glass', index: 1.52, normals: true, protractor: false, weak: false, angles: true }, 'the controls at the spec’s defaults');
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
  await page.selectOption('#preset', 'slab');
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

  /* ── AI-306: a ray box dragged into the slab never sits on the "Glass n = 1.52" label ── */
  {
    await page.selectOption('#preset', 'slab');
    const sweep = await page.evaluate(() => {
      const S = window.rb.state, svg = document.querySelector('svg'), c = S.slab.c, bad = [];
      let n = 0, raised = 0, moved = 0;
      const first = svg.querySelector('[data-text="material"]').getBoundingClientRect().left;
      for (const ang of [0, 90, -90, 180, 25, -25, 50])
        for (const dx of [-130, -80, -40, 0, 40, 80, 130]) for (const dy of [-30, 0, 30]) {
          S.object = 'slab'; S.box = { x: c.x + dx, y: c.y + dy }; S.angle = ang; window.rb.refresh();
          const mat = svg.querySelector('[data-text="material"]'), box = document.getElementById('raybox');   // the box and its handle
          const m = mat.getBoundingClientRect(), b = box.getBoundingClientRect();
          const exact = ang % 90 === 0;   // a level or upright box: its box is its own bounding box
          const hit = m.left < b.right && m.right > b.left && m.top < b.bottom && m.bottom > b.top;
          const above = mat.parentNode.id === 'material-top';
          n++; if (above) raised++; if (Math.abs(m.left - first) > 1) moved++;
          if (hit && !above && exact) bad.push(`${ang}° at ${dx},${dy}: label under the box`);
          const near = m.left < b.right + 7 && m.right > b.left - 7 && m.top < b.bottom + 7 && m.bottom > b.top - 7;   // the 6 stage px of room the label keeps
          if (above && !near) bad.push(`${ang}° at ${dx},${dy}: raised with nothing to clear`);
          const slab = svg.querySelector('[data-drag="slab"] polygon').getBoundingClientRect();
          if (m.left < slab.left - 0.5 || m.right > slab.right + 0.5) bad.push(`${ang}° at ${dx},${dy}: label leaves the slab`);
        }
      return { n, bad, raised, moved };
    });
    eq(sweep.bad, [], `a ray box anywhere over the slab (${sweep.n} places and angles): the label is clear of it, or drawn above it when the box fills the middle`);
    ok(sweep.moved > 0, `and the label does move out of the box's way (${sweep.moved} of ${sweep.n} places)`);
    await page.selectOption('#preset', 'slab');
    await page.evaluate(() => { window.panel.set('material', 'glass'); window.rb.setAngle(0); });
  }

  /* ── keyboard rotate changes the angle ── */
  await page.selectOption('#preset', 'mirror');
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
  await page.selectOption('#preset', 'mirror');
  const bx = await page.evaluate(() => ({ ...window.rb.state.box }));
  await page.focus('[data-drag="box"]');
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('Shift+ArrowDown');
  const bx2 = await page.evaluate(() => ({ ...window.rb.state.box }));
  ok(Math.abs(bx2.x - bx.x - 5) < 1e-6 && Math.abs(bx2.y - bx.y - 25) < 1e-6, `arrows move the ray box 5 px, Shift 25 (${bx.x},${bx.y} -> ${bx2.x},${bx2.y})`);
  await page.selectOption('#preset', 'mirror');
  await page.focus('[data-drag="mirror"]');
  await page.keyboard.press('[');
  eq([await page.evaluate(() => window.rb.state.mirror.angle), await readout('incidence'), await readout('reflection')], [-1, '29.0°', '29.0°'], '[ on the mirror turns it 1 degree (its normal tips toward the ray): incidence and reflection 29.0, still equal');
  await page.keyboard.press('Shift+BracketRight');
  eq([await page.evaluate(() => window.rb.state.mirror.angle), await readout('incidence')], [9, '39.0°'], 'Shift+] turns it 10 the other way: 39.0');
  await page.focus('[data-drag="mirror-handle"]');
  await page.keyboard.press('ArrowDown');
  eq(await page.evaluate(() => window.rb.state.mirror.angle), 10, 'Down on the mirror’s handle turns it 1');
  await page.selectOption('#preset', 'slab');
  await page.focus('[data-drag="slab"]');
  await page.keyboard.press(']');
  eq(await page.evaluate(() => window.rb.state.slab.angle), 1, '] on the slab turns it');

  /* ── rays, protractor, no object ── */
  await page.selectOption('#preset', 'slab');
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

  /* ── part 2: the semicircle, total internal reflection, the prism ── */
  const opts = await page.evaluate(() => [...document.querySelectorAll('#preset option')].map(o => o.textContent));
  eq(opts, ['A setup…', 'Plane mirror: reflection law', 'Into a glass slab', 'Bending away: glass to air at 40°', 'Total internal reflection', 'Prism', 'Periscope', 'Water to air'], 'the Start from menu holds the seven presets (Periscope since part 3)');
  await page.selectOption('#preset', 'away');
  eq(await readAll(), ['2 of 2: glass to air (flat face)', '40.0°', '40.0° (a faint reflection, not drawn)', '77.7°', '1.52', '1.00', '41.1°', 'Bends away from the normal'], 'bending away: glass to air at 40, 77.7, critical 41.1');
  eq(await page.evaluate(() => document.getElementById('preset').value), '', 'the menu goes back to "A setup…"');
  await page.selectOption('#preset', 'tir');
  eq(await readAll(), ['2 of 3: glass to air (flat face)', '45.0°', '45.0°', 'None: no light leaves', '1.52', '1.00', '41.1°', 'Total internal reflection'], 'the TIR preset: 45 at the flat face, no light leaves, the readout says so');
  ok(/total internal reflection: no light leaves\./.test(await page.textContent('#what')), 'the side sentence says no light leaves');
  ok(/45 degrees is past glass’s critical angle of 41\.1 degrees/.test(await last()), 'the preset is announced with the critical angle');
  const tirGeo = await page.evaluate(() => {
    const S = window.rb.state, c = S.semicircle.c, segs = S.trace.segments.filter(s => s.ray === 0 && s.kind === 'main');
    return { below: segs.some(s => s.y0 > c.y + 0.5 || s.y1 > c.y + 0.5), n: segs.length, kinds: window.rb.hits().map(h => h.kind + ':' + h.face),
      labels: [...document.querySelectorAll('#labels text')].map(t => t.textContent) };
  });
  ok(!tirGeo.below && tirGeo.n === 4, `the TIR preset shows no transmitted ray: nothing below the flat face (${tirGeo.n} segments)`);
  eq(tirGeo.kinds, ['refract:curved', 'tir:flat', 'refract:curved'], 'in by the curved face, totally reflected at the flat face, out by the curved face');
  eq(tirGeo.labels, ['incidence 45.0°', 'reflection 45.0°'], 'the stage labels incidence and reflection, no refraction');
  await page.evaluate(() => { window.rb.state.sel = 0; window.rb.refresh(); });
  eq([await readout('incidence'), await readout('refraction'), await readout('does')], ['0.0°', '0.0°', 'Crosses along the normal without bending'], 'aimed at the centre, the ray crosses the curved face along its normal');
  await page.selectOption('#preset', 'water');
  eq(await readAll(), ['2 of 2: water to air (flat face)', '48.0°', '48.0° (a faint reflection, not drawn)', '82.1°', '1.333', '1.00', '48.6°', 'Bends away from the normal'], 'water to air at 48: 82.1, critical 48.6');
  await blur();
  await page.keyboard.press(']');
  eq([await angle(), await readout('hit'), await readout('incidence'), await readout('refraction'), await readout('does')], [49, '2 of 3: water to air (flat face)', '49.0°', 'None: no light leaves', 'Total internal reflection'], '] turns the box round the centre: 49 at the flat face, past the critical angle');
  await page.keyboard.press('Shift+BracketLeft');
  eq([await angle(), await readout('incidence'), await readout('refraction')], [39, '39.0°', '57.0°'], 'Shift+[ to 39: the ray still goes through the centre, 57.0 out (1.333 sin 39 = 0.8389)');
  /* the block turns: [ on the semicircle and its handle */
  await page.selectOption('#preset', 'tir');
  await page.focus('[data-drag="semicircle"]');
  await page.keyboard.press('Shift+BracketLeft');
  eq([await page.evaluate(() => window.rb.state.semicircle.angle), await readout('incidence'), await readout('refraction')], [-10, '35.0°', '60.7°'], 'Shift+[ on the semicircle turns it -10: the ray now meets the flat face at 35.0 and leaves at 60.7 (1.52 sin 35 = 0.8718)');
  await page.focus('[data-drag="block-handle"]');
  await page.keyboard.press('ArrowDown');
  eq(await page.evaluate(() => window.rb.state.semicircle.angle), -9, 'Down on the block handle turns it 1');
  await page.keyboard.press(']');
  eq(await page.evaluate(() => window.rb.state.semicircle.angle), -8, '] on the block handle turns it 1');
  /* the prism */
  ok(await page.evaluate(() => document.getElementById('prismNote').hidden), 'the dispersion note is hidden without the prism');
  await page.selectOption('#preset', 'prism');
  eq(await readAll(), ['1 of 2: air to glass', '35.0°', '35.0° (a faint reflection, not drawn)', '22.2°', '1.00', '1.52', 'None: going into a higher index (n2 is larger)', 'Bends toward the normal'], 'the prism: 35.0 in, 22.2, toward the normal');
  await page.click('[data-sim-control="next"] button');
  eq(await readAll(), ['2 of 2: glass to air', '37.8°', '37.8° (a faint reflection, not drawn)', '68.8°', '1.52', '1.00', '41.1°', 'Bends away from the normal'], 'and out: 37.8 in, 68.8, away from the normal');
  ok(!(await page.evaluate(() => document.getElementById('prismNote').hidden)) && /dispersion/.test(await page.textContent('#prismNote')), 'the dispersion note shows with the prism');
  eq(await page.evaluate(() => window.rb.state.prism.angle), 20, 'the prism preset turns the prism 20 degrees');
  await page.focus('[data-drag="prism"]');
  await page.keyboard.press(']');
  eq(await page.evaluate(() => window.rb.state.prism.angle), 21, '] on the prism turns it');
  await page.evaluate(() => window.panel.set('object', 'semicircle'));
  ok(await page.evaluate(() => document.getElementById('prismNote').hidden), 'the note goes with the prism');
  ok(!(await page.evaluate(() => window.panel.control('material').querySelector('input').disabled)), 'Material is on for the semicircle');
  /* predict (c) */
  await page.evaluate(() => { window.gate.show('tir'); });
  ok(/Inside glass, the ray meets the boundary with air 45 degrees from the normal/.test(await page.evaluate(() => window.gate.el.textContent)), 'the third question is (c), 45 inside glass');
  ok(await page.evaluate(() => document.getElementById('svg').classList.contains('sim-veiled')), 'and the picture is veiled');
  await page.evaluate(() => { window.gate.choose('reflects'); window.gate.reveal(); });
  eq([await readout('incidence'), await readout('does')], ['45.0°', 'Total internal reflection'], 'Reveal shows the semicircle at 45: total internal reflection');
  ok(/critical angle is 41\.1 degrees/.test(await page.evaluate(() => window.gate.el.textContent)), 'the explanation gives the critical angle 41.1');
  await page.evaluate(() => window.gate.close());

  /* ── the drawn angles and the readouts against the independent checker ── */
  {
    let seed = 2790;
    const rnd = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
    const bad = [];
    let cases = 0, hitsSeen = 0, tirSeen = 0;
    for (let k = 0; k < 300 && bad.length < 20; k++) {
      const object = k % 2 ? 'prism' : 'semicircle';
      const mats = ['glass', 'acrylic', 'water', 'custom'], material = mats[Math.floor(rnd() * 4)];
      const index = Math.round((1 + rnd() * 1.5) * 100) / 100;
      const c = { x: 330 + Math.round(rnd() * 240), y: object === 'prism' ? 300 + Math.round(rnd() * 100) : 380 + Math.round(rnd() * 80) };
      const turn = Math.round(rnd() * 60 - 30), a = Math.round(rnd() * 140 - 70);
      const through = object === 'semicircle' && rnd() < 0.5;
      const st = await page.evaluate(({ object, material, index, c, turn, a, through }) => {
        const S = window.rb.state;
        window.panel.setValues({ object, material, index }, { silent: true });
        S.object = object; S.material = material; S.index = index; S.rays = 1; S.normals = true; S.angles = true; S.protractor = false;
        S[object] = { c, angle: turn };
        window.rb.refresh();
        window.rb.setAngle(a);
        /* aim: through the semicircle's centre, or at a point on the block's own circle */
        const d = RayModel.dirOf(S.angle);
        const tgt = through ? c : { x: c.x + (object === 'prism' ? 40 : 60) * Math.cos(a), y: c.y - 20 + (object === 'prism' ? 40 : 30) * Math.sin(a * 3) };
        S.box = { x: tgt.x - d.x * 330, y: tgt.y - d.y * 330 };
        window.rb.refresh();
        const f = { x: S.box.x + d.x * 38, y: S.box.y + d.y * 38 };
        return { f, d, n: S.material === 'custom' ? S.index : RayModel.MATERIALS[S.material].n, angle: S.angle, hits: window.rb.hits().length };
      }, { object, material, index, c, turn, a, through });
      const shape = object === 'prism' ? { kind: 'prism', c, side: 280, angle: turn } : { kind: 'semicircle', c, r: 170, angle: turn };
      const want = follow({ x: st.f.x, y: st.f.y, dx: st.d.x, dy: st.d.y }, shape, st.n);
      const tag = `${object} ${material}${material === 'custom' ? ' ' + index : ''} at (${c.x}, ${c.y}) turned ${turn}, ray ${st.angle}`;
      cases++;
      if (want.length !== st.hits) { bad.push(`${tag}: the page has ${st.hits} hits, the checker ${want.length}`); continue; }
      for (let sel = 0; sel < want.length; sel++) {
        const w = want[sel];
        const got = await page.evaluate(sel => {
          const S = window.rb.state; S.sel = sel; window.rb.refresh();
          const h = window.rb.selected();
          const val = id => document.querySelector(`[data-sim-readout="${id}"] [data-sim-part="value"]`).textContent;
          /* the angles off the drawn lines: the ray segments meeting at the hit, and the selected normal */
          const lines = [...document.querySelectorAll('#rays line.rb-ray[data-ray="0"]')].map(l => ['x1', 'y1', 'x2', 'y2'].map(k => +l.getAttribute(k)));
          const nl = document.querySelector('.rb-normal-sel');
          const nv = nl ? ['x1', 'y1', 'x2', 'y2'].map(k => +nl.getAttribute(k)) : null;
          const P = h.point;
          const into = lines.find(L => Math.hypot(L[2] - P.x, L[3] - P.y) < 0.02);
          const outOf = lines.find(L => Math.hypot(L[0] - P.x, L[1] - P.y) < 0.02);
          return { inc: val('incidence'), refr: val('refraction'), refl: val('reflection'), crit: val('critical'), does: val('does'),
            labels: [...document.querySelectorAll('#labels text')].map(t => t.textContent), into, outOf, nv, tir: h.tir, face: h.face || null };
        }, sel);
        hitsSeen++; if (w.tir) tirSeen++;
        const at = `${tag} hit ${sel + 1}`;
        if (!onEdge(w.i) && got.inc !== one(w.i) + '°') bad.push(`${at}: incidence reads ${got.inc}, the checker ${one(w.i)}°`);
        if (w.tir) { if (got.refr !== 'None: no light leaves' || got.does !== 'Total internal reflection') bad.push(`${at}: total internal reflection, but the readouts say ${got.refr} / ${got.does}`); }
        else if (!onEdge(w.t) && got.refr !== one(w.t) + '°') bad.push(`${at}: refraction reads ${got.refr}, the checker ${one(w.t)}°`);
        if (w.crit !== null && !onEdge(w.crit) && got.crit !== one(w.crit) + '°') bad.push(`${at}: critical angle reads ${got.crit}, the checker ${one(w.crit)}°`);
        if (got.tir !== w.tir) bad.push(`${at}: tir ${got.tir}, the checker ${w.tir}`);
        if (object === 'semicircle' && got.face !== w.face) bad.push(`${at}: face ${got.face}, the checker ${w.face}`);
        /* the labels on the stage say the readouts */
        const li = got.labels.find(t => t.startsWith('incidence ')), lt = got.labels.find(t => t.startsWith('refraction ')), lr = got.labels.find(t => t.startsWith('reflection '));
        if (li !== 'incidence ' + got.inc) bad.push(`${at}: the stage says "${li}", the readout ${got.inc}`);
        if (!w.tir && lt !== 'refraction ' + got.refr) bad.push(`${at}: the stage says "${lt}", the readout ${got.refr}`);
        if (w.tir && (lt || lr !== 'reflection ' + got.refl)) bad.push(`${at}: at total internal reflection the stage says "${lt || lr}"`);
        /* the drawn geometry: the angle between each drawn ray and the drawn normal */
        if (got.into && got.outOf && got.nv) {
          const nx = got.nv[2] - got.nv[0], ny = got.nv[3] - got.nv[1], nl = Math.hypot(nx, ny);
          const angTo = L => { const x = L[2] - L[0], y = L[3] - L[1]; return Math.acos(Math.min(1, Math.abs(x * nx + y * ny) / (Math.hypot(x, y) * nl))) * 180 / Math.PI; };
          const lenOf = L => Math.hypot(L[2] - L[0], L[3] - L[1]);
          if (lenOf(got.into) > 40 && Math.abs(angTo(got.into) - parseFloat(got.inc)) > 0.06) bad.push(`${at}: the drawn incoming ray is ${angTo(got.into).toFixed(3)} from the drawn normal, the readout ${got.inc}`);
          const outRead = w.tir ? parseFloat(got.refl) : parseFloat(got.refr);
          if (lenOf(got.outOf) > 40 && Math.abs(angTo(got.outOf) - outRead) > 0.06) bad.push(`${at}: the drawn outgoing ray is ${angTo(got.outOf).toFixed(3)} from the drawn normal, the readout ${outRead}`);
        } else bad.push(`${at}: could not find the drawn rays and normal at the hit`);
      }
    }
    eq(bad.slice(0, 10), [], `the readouts, the stage labels and the drawn angles agree with the independent checker over ${cases} setups and ${hitsSeen} hits (${tirSeen} total internal reflections)`);
    console.log(`  checker: ${cases} setups, ${hitsSeen} hits, ${tirSeen} total internal reflections`);
    ok(hitsSeen > 400 && tirSeen > 20, `enough hits checked (${hitsSeen}, ${tirSeen} total internal reflections)`);
  }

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
  for (const object of ['none', 'mirror', 'slab', 'prism', 'semicircle']) for (const material of ['slab', 'prism', 'semicircle'].includes(object) ? ['glass', 'water', 'custom'] : ['glass'])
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
        window.rb.preset({ slab: 'slab', prism: 'prism', semicircle: 'tir' }[st.object] || 'mirror');
        S.object = st.object; S.material = st.material; S.index = 2.5; S.rays = st.rays; S.protractor = st.protractor;
        window.panel.setValues({ object: st.object, material: st.material, index: 2.5, rays: String(st.rays), protractor: st.protractor }, { silent: true });
        window.rb.refresh();
        window.rb.setAngle(st.a);
        const n = Math.max(1, window.rb.hits().length);
        for (let sel = 0; sel < n; sel++) {
          S.sel = sel; window.rb.refresh(); checked++;
          const tag = `${st.object}${st.object !== 'none' && st.object !== 'mirror' ? ' ' + st.material : ''} ${st.a}° ${st.rays} rays${st.protractor ? ' protractor' : ''} hit ${sel + 1}`;
          const sr = svg.getBoundingClientRect(), k = sr.width / 900;
          const texts = [...svg.querySelectorAll('text')].filter(t => t.textContent.trim() && t.getClientRects().length && getComputedStyle(t).display !== 'none' && !t.closest('[style*="display: none"]'))
            .map(t => ({ t, s: t.textContent, r: t.getBoundingClientRect(), px: parseFloat(getComputedStyle(t).fontSize) * k }));
          texts.forEach(x => {
            if (!inside(x.r, sr, 0.5)) bad.push(tag + ': outside the picture: ' + x.s);
            if (w <= 1280 && x.px < 24) bad.push(tag + `: "${x.s}" is ${x.px.toFixed(1)} px as drawn`);
          });
          for (let i = 0; i < texts.length; i++) for (let j = i + 1; j < texts.length; j++) if (hit(texts[i].r, texts[j].r)) bad.push(tag + ': overlap: ' + texts[i].s + ' / ' + texts[j].s);
          /* the material label inside the slab (each line inside the slab's box, the slab being level) */
          const mat = svg.querySelector('[data-text="material"]');
          if (st.object === 'slab' && mat) {
            const slab = svg.querySelector('[data-drag="slab"] polygon').getBoundingClientRect();
            [...mat.querySelectorAll('tspan')].forEach(ts => { if (!inside(ts.getBoundingClientRect(), slab, 0)) bad.push(tag + ': the material label leaves the slab: ' + ts.textContent); });
          }
          /* the prism's and the semicircle's material label: wholly inside the block or wholly outside it, never across
             its edge (each line's corners, in the stage's own units, against the block's outline) */
          if ((st.object === 'prism' || st.object === 'semicircle') && mat) {
            const m = svg.getScreenCTM().inverse();
            const toSvg = (x, y) => { const p = new DOMPoint(x, y).matrixTransform(m); return { x: p.x, y: p.y }; };
            const o = RayModel.outline(st.object === 'prism' ? RayModel.prism(S.prism.c, 280, S.prism.angle, 1.5) : RayModel.semicircle(S.semicircle.c, 170, S.semicircle.angle, 1.5), 1);
            const inPoly = (p) => { let c = false; for (let i = 0, j = o.length - 1; i < o.length; j = i++) { const a = o[i], b = o[j]; if ((a.y > p.y) !== (b.y > p.y) && p.x < (b.x - a.x) * (p.y - a.y) / (b.y - a.y) + a.x) c = !c; } return c; };
            const r = mat.getBoundingClientRect();
            const cs = [toSvg(r.left, r.top), toSvg(r.right, r.top), toSvg(r.right, r.bottom), toSvg(r.left, r.bottom)];
            const ins = cs.filter(inPoly).length;
            const lo = cs[0], hi = cs[2];
            const edgeIn = o.some(q => q.x > lo.x && q.x < hi.x && q.y > lo.y && q.y < hi.y);
            if (!(ins === 4 || (ins === 0 && !edgeIn))) bad.push(tag + `: the material label crosses the ${st.object}'s edge`);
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
    console.log(`  layout ${w}x${h}: ${res.checked} states`);
    eq(res.bad.slice(0, 12), [], `${w}x${h}: every text inside the picture, none overlapping, the material inside the slab, the side text inside its column, for all ${res.checked} states (${res.bad.length} problems)`);
    const bottom = await page.evaluate(() => document.getElementById('stage').getBoundingClientRect().bottom);
    ok(bottom <= h + 1, `${w}x${h}: the stage is whole on screen (bottom ${Math.round(bottom)})`);
  }
  await page.setViewportSize({ width: 1920, height: 1080 });
  await page.evaluate(() => window.rb.reset());

  /* ── 360 px wide: no sideways scroll ── */
  await page.setViewportSize({ width: 360, height: 740 });
  await settle(page, 200);
  for (const p of ['mirror', 'slab', 'tir', 'prism']) {
    await page.evaluate(p => { window.rb.preset(p); window.panel.set('protractor', true); }, p);
    const sw = await page.evaluate(() => [document.documentElement.scrollWidth, document.documentElement.clientWidth]);
    ok(sw[0] <= sw[1], `360 px wide, ${p}: the page does not scroll sideways (${sw[0]} <= ${sw[1]})`);
  }
  await page.setViewportSize({ width: 1920, height: 1080 });
  await page.evaluate(() => window.rb.reset());

  /* ── share (WS23): the scene rides in ?sim=; each object round-trips, junk is clamped or refused, a question keeps Share shut ── */
  const enc = payload => page.evaluate(p => StateLink.encodeState(p), payload);
  const sh = await prepPage(browser, BASE, { width: 1280, height: 720 });
  for (const [preset, tweak] of [['mirror', { mirror: { c: { x: 380, y: 450 }, angle: 12 } }], ['slab', { slab: { c: { x: 520, y: 380 }, angle: -20 } }],
    ['prism', {}], ['tir', { semicircle: { c: { x: 400, y: 440 }, angle: 30 } }], ['periscope', { periscope: { a: { c: { x: 300, y: 310 }, angle: 40 }, b: { c: { x: 600, y: 290 }, angle: -140 } } }], ['water', {}]]) {
    await page.evaluate(([id, t]) => { window.rb.preset(id); Object.assign(window.rb.state, t); window.rb.refresh(); }, [preset, tweak]);
    const sent = await page.evaluate(() => window.simState.payload());
    await sh.goto(URL_PAGE + '?sim=' + await enc(sent));
    await settle(sh, 300);
    eq(await sh.evaluate(() => window.simState.payload()), sent, `${preset}: a fresh page opens the same scene (link round trip)`);
    eq(await sh.evaluate(() => [document.getElementById('shareNote').hidden, location.search]), [true, ''], `${preset}: nothing to complain about, parameter consumed`);
  }
  await page.evaluate(() => { window.rb.preset('slab'); window.panel.set('material', 'custom'); window.panel.set('index', 1.8); window.panel.set('weak', true); window.panel.set('rays', '3'); });
  const sent2 = await page.evaluate(() => window.simState.payload());
  eq([sent2.values.material, sent2.values.index, sent2.values.weak, sent2.values.rays], ['custom', 1.8, true, 3], 'the material, a custom index, the switches and the number of rays are in the link');
  await sh.goto(URL_PAGE + '?sim=' + await enc(sent2));
  await settle(sh, 300);
  eq(await sh.evaluate(() => [window.rb.state.material, window.rb.state.index, window.rb.state.weak, window.rb.state.rays, window.panel.get('index')]), ['custom', 1.8, true, 3, 1.8], 'and a fresh page has them, slider and all');
  await sh.goto(URL_PAGE + '?sim=' + await enc({ schema: 1, values: { object: 'slab', rays: 9, angle: 500, material: 'lava', index: 7, boxx: -50, boxy: 99999, sx: 5000, sy: -5, sr: 725, sel: 99, weak: 'yes' } }));
  await settle(sh, 300);
  eq(await sh.evaluate(() => { const s = window.rb.state; return [s.object, s.rays, s.angle, s.material, s.box.x, s.box.y, s.slab.c.x, s.slab.c.y, s.slab.angle, s.weak]; }),
    ['slab', 1, 80, 'glass', 50, 550, 840, 60, 5, false], 'out-of-range values are clamped, an unknown material and number of rays fall back');
  await page.evaluate(() => window.rb.preset('tir'));
  const tirLink = await page.evaluate(() => window.simState.payload());
  tirLink.values.sel = 99;
  await sh.goto(URL_PAGE + '?sim=' + await enc(tirLink));
  await settle(sh, 300);
  eq(await sh.evaluate(() => [window.rb.state.sel === window.rb.hits().length - 1, window.rb.hits().length > 1, !!window.rb.selected()]), [true, true, true], 'a selected hit that does not exist falls back to the last one that does');
  await sh.goto(URL_PAGE + '?sim=' + await enc({ schema: 1, values: { object: 'lens', angle: 10 } }));
  await settle(sh, 300);
  eq(await sh.evaluate(() => [window.rb.state.object, window.rb.state.angle, document.getElementById('shareNote').hidden]), ['mirror', 30, false], 'an unknown object is refused and the page says so');
  await sh.goto(URL_PAGE + '?sim=garbage');
  await settle(sh, 300);
  eq(await sh.evaluate(() => window.rb.state.object), 'mirror', 'a junk parameter changes nothing');
  eq(await sh.evaluate(() => Object.keys(localStorage)), [], 'sharing stores nothing');
  eq(sh.__errs, [], 'no page or console errors on the shared pages');
  await sh.close();
  await page.evaluate(() => { window.rb.reset(); window.gate.show('mirror'); });
  await page.click('#share');
  eq(await page.evaluate(() => [!!document.querySelector('.share-sheet[role="dialog"]'), document.getElementById('shareNote').hidden]), [false, false],
    'while a question is up Share opens nothing and the page says why');
  await page.evaluate(() => { window.gate.reveal(); });
  await page.click('#share');
  ok(await page.evaluate(() => !!document.querySelector('.share-sheet[role="dialog"]')), 'after the reveal Share opens the sheet');
  await page.keyboard.press('Escape');
  await page.evaluate(() => { window.gate.close(); window.rb.reset(); });

  /* ── axe both themes; nothing stored; nothing offsite ── */
  await page.selectOption('#preset', 'slab');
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
