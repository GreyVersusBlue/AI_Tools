// smoke-seasons-tilt.mjs — 142 Seasons & Tilt in a real browser (S11 part 1, AI-236).
//
//   node Tools/seasons-and-tilt/test/smoke-seasons-tilt.mjs   (npm run test:seasons-tilt-smoke)
//
// What it holds, in the spec's words for part 1 (the model, the orbit and close-up views, the date, tilt and latitude
// sliders): the date slider moved by the keyboard updates its aria-valuetext; tilt 0 gives 12 hours everywhere (the
// daylight curve itself is part 2, so here every date and latitude reads 12 h); the distance sentence is always visible
// (at rest, under a question, full screen, at 360 px). And beyond them: the page opens paused on Jun 21 at 40 N with the
// real tilt and every readout at its value; the readouts follow the model for the spec's points; the Southern Hemisphere
// has the opposite season; "Where on Earth" sets the latitude and greys the slider; in the orbit view Earth is on the left
// in June and the right in December, its lit half faces the Sun, and its axis and the Polaris arrow are the same at every
// date; in the close-up the angle drawn between the ray and the ground IS the noon Sun height, and no ray is drawn when
// the Sun is below the horizon; Step is 1 day and Shift 30, wrapping the year; Play goes round; the three predict
// questions veil the picture and readouts (never the distance sentence) and set what they ask about. THE LAYOUT, FOR
// EVERY STATE IN A GRID (8 dates x 4 tilts x 12 places): at 1280x720, 1920x1080 and 1024x768, every SVG text is inside
// its own view of the picture, no two overlap, the side column and the readouts stay in their columns, nothing scrolls
// sideways; at 1280x720 the readouts are 24 px or more as drawn, the angle 24 or more and every other picture text 16 or
// more. At 360 px wide the page does not scroll sideways. Run it once more with FONTCONFIG_FILE pointing at a
// DejaVu-only fonts.conf (as CI renders). Fullscreen; the snapshot is the whole stage; reduced motion opens paused at
// 1x; axe clean in both themes; nothing stored, nothing offsite. Exits 1 on any failure.
//
// Port 9193.
/* global SeasonsModel -- the page's model, read inside page.evaluate() */
import { serve, launch, prepPage, settle, a11yScan } from '../../board-check/harness.mjs';

const PORT = 9193;
const BASE = `http://127.0.0.1:${PORT}`;
const URL_PAGE = BASE + '/Tools/142-seasons-and-tilt.html';

let passed = 0, failed = 0;
const ok = (cond, label) => {
  if (cond) { passed++; return true; }
  failed++; console.log('  FAIL ' + label); return false;
};
const eq = (a, b, label) => ok(JSON.stringify(a) === JSON.stringify(b), `${label} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);
const near = (a, b, tol) => Math.abs(a - b) <= tol;

const DAYS = [1, 79, 120, 172, 220, 265, 300, 355];
const TILTS = [0, 23.44, 45, 90];
const PLACES = [[-90], [-60], [-23], [0], [23], [40], [70], [90], ['sydney'], ['arctic'], ['pole'], ['equator']];
const VIEWS = [[1280, 720], [1920, 1080], [1024, 768]];

const server = await serve(PORT);
const browser = await launch();
try {
  const page = await prepPage(browser, BASE, { width: 1920, height: 1080 });
  await page.goto(URL_PAGE);
  await settle(page, 300);
  const readout = id => page.textContent(`[data-sim-readout="${id}"] [data-sim-part="value"]`);
  const IDS = ['date', 'dec', 'noon', 'hours', 'share', 'season', 'dist'];
  const readAll = () => Promise.all(IDS.map(readout));
  const run = o => page.evaluate(o => window.st.setRun(o), o);
  const model = (day, phi, eps) => page.evaluate(([d, p, e]) => SeasonsModel.at(d, p, e), [day, phi, eps]);
  const distVisible = () => page.evaluate(() => {
    const p = document.getElementById('distNote'), r = p.getBoundingClientRect(), cs = getComputedStyle(p);
    return !p.hidden && !p.closest('.sim-veiled') && !p.closest('[aria-hidden="true"]') && r.width > 0 && r.height > 0 && cs.visibility === 'visible' && +cs.opacity === 1 &&
      p.textContent === 'Earth\'s distance from the Sun varies by only 3 percent and is not the cause of the seasons.';
  });

  /* ── opens paused on Jun 21 at 40 N, the real tilt ── */
  eq(await page.evaluate(() => [window.loop.running, window.st.state.day, window.st.state.tilt, window.st.lat()]), [false, 172, 23.44, 40], 'opens paused: Jun 21 (day 172), tilt 23.44, 40 N');
  eq(await readAll(), ['Jun 21', '23.4° N', '73.4°', '14 h 51 min', '100% of the year\'s most', 'Summer (north)', '152.0 million km'], 'the readouts at the start');
  eq(await page.evaluate(() => ['date', 'tilt', 'lat'].map(id => document.querySelector(`[data-sim-control="${id}"] input`).getAttribute('aria-valuetext'))), ['Jun 21', '23.44°', '40° N'], 'the sliders say their values');
  eq(await page.evaluate(() => document.getElementById('svg').getAttribute('aria-label')), 'Earth\'s orbit and a close-up at noon. Jun 21 at 40° N, tilt 23.44°: 14 h 51 min of daylight; noon Sun 73.4° above the horizon; Earth 152.0 million km from the Sun.', 'the picture describes itself');
  ok(await distVisible(), 'the distance sentence is visible at the start');
  eq(await page.textContent('#closeTitle'), 'Noon at 40° N', 'the close-up names the latitude');

  /* ── the spec's points, read out ── */
  const pts = [
    [{ day: 172, lat: 40, tilt: 23.44 }, { hours: '14 h 51 min', noon: '73.4°' }],
    [{ day: 355, lat: 40 }, { hours: '9 h 9 min', noon: '26.6°', season: 'Winter (north)' }],
    [{ day: 79, lat: 0 }, { hours: '12 h', season: 'Spring north, autumn south' }],
    [{ day: 172, lat: 70 }, { hours: '24 h' }],
    [{ day: 355, lat: 70 }, { hours: '0 h', noon: 'Below the horizon (−3.4°)', share: '0% of the year\'s most' }],
    [{ day: 172, lat: -40 }, { hours: '9 h 9 min', season: 'Winter (south)' }],
    [{ day: 3, lat: 40 }, { dist: '147.1 million km', date: 'Jan 3' }],
    [{ day: 185, lat: 40 }, { dist: '152.1 million km', date: 'Jul 4' }]
  ];
  for (const [set, want] of pts) {
    await run(set);
    const got = {};
    for (const k of Object.keys(want)) got[k] = await readout(k);
    eq(got, want, 'readouts at ' + JSON.stringify(set));
  }
  /* the hours readout is the model's, to the minute, over a sweep of the year */
  {
    const bad = [];
    for (const lat of [-66, -40, 0, 23, 40, 60, 66]) for (let d = 1; d <= 365; d += 23) {
      await run({ day: d, lat, tilt: 23.44 });
      const want = await page.evaluate(([d, p]) => SeasonsModel.hoursText(SeasonsModel.at(d, p, 23.44).hours), [d, lat]);
      const got = await readout('hours');
      if (got !== want) bad.push(`${d}/${lat}: ${got} vs ${want}`);
    }
    eq(bad, [], 'the hours of daylight shown are the model\'s at 7 latitudes x 16 dates');
  }

  /* ── the date slider by keyboard ── */
  await run({ day: 172, lat: 40, tilt: 23.44 });
  await page.focus('[data-sim-control="date"] input');
  await page.keyboard.press('ArrowRight');
  eq([await page.getAttribute('[data-sim-control="date"] input', 'aria-valuetext'), await readout('date'), await page.evaluate(() => window.st.state.day)], ['Jun 22', 'Jun 22', 173], 'Right arrow on the date slider: Jun 22, and its aria-valuetext says so');
  await page.keyboard.press('ArrowLeft');
  await page.keyboard.press('ArrowLeft');
  eq(await page.getAttribute('[data-sim-control="date"] input', 'aria-valuetext'), 'Jun 20', 'Left twice: Jun 20');
  await page.keyboard.press('End');
  eq([await page.getAttribute('[data-sim-control="date"] input', 'aria-valuetext'), await readout('season')], ['Dec 31', 'Winter (north)'], 'End: Dec 31, winter');
  await page.keyboard.press('Home');
  eq(await page.getAttribute('[data-sim-control="date"] input', 'aria-valuetext'), 'Jan 1', 'Home: Jan 1');

  /* ── tilt 0: 12 hours everywhere, all year ── */
  await run({ day: 172, lat: 40, tilt: 23.44 });
  await page.focus('[data-sim-control="tilt"] input');
  await page.keyboard.press('Home');
  eq([await page.evaluate(() => window.st.state.tilt), await page.getAttribute('[data-sim-control="tilt"] input', 'aria-valuetext')], [0, '0°'], 'Home on the tilt slider: tilt 0');
  {
    const seen = new Set(), noons = new Set();
    for (const lat of [-80, -40, 0, 40, 66, 80]) for (const day of DAYS) {
      await run({ day, lat });
      seen.add(await readout('hours'));
      if (lat === 40) noons.add(await readout('noon'));
    }
    eq([...seen], ['12 h'], 'tilt 0: 12 h at 6 latitudes on 8 dates (the daylight curve is flat)');
    eq([...noons], ['50.0°'], 'and at 40 N the noon Sun is 50.0° every day');
    eq(await readout('dec'), '0.0° (the equator)', 'the Sun is always over the equator');
  }
  eq(await page.evaluate(() => { const a = document.getElementById('closeAxis'); return Math.abs(+a.getAttribute('x1') - +a.getAttribute('x2')); }), 0, 'tilt 0: the close-up axis is upright');
  await page.keyboard.press('ArrowRight');
  eq(await page.evaluate(() => window.st.state.tilt), 0.01, 'Right arrow: 0.01');

  /* ── Where on Earth ── */
  await run({ day: 355, tilt: 23.44, lat: 40, place: 'mine' });
  await page.check('[data-sim-control="place"] input[value="pole"]');
  eq([await page.evaluate(() => window.st.lat()), await readout('hours'), await readout('noon')], [90, '0 h', 'Below the horizon (−23.4°)'], 'North Pole on Dec 21: 0 h, the Sun 23.4° below the horizon');
  eq(await page.evaluate(() => [!!document.getElementById('belowText'), !!document.getElementById('mainRay'), !!document.getElementById('angleText')]), [true, false, false], 'the close-up draws no ray and says the Sun is below the horizon');
  ok(await page.evaluate(() => document.querySelector('[data-sim-control="lat"] input').disabled), 'the latitude slider is greyed while a place is chosen');
  ok(/Set by Where on Earth: North Pole/.test(await page.textContent('[data-sim-control="lat"]')), 'and says why');
  await page.check('[data-sim-control="place"] input[value="sydney"]');
  await run({ day: 172 });
  eq([await page.evaluate(() => window.st.lat()), await readout('season'), await page.textContent('#closeTitle')], [-33.87, 'Winter (south)', 'Noon at 33.87° S'], 'Sydney on Jun 21: winter');
  await page.check('[data-sim-control="place"] input[value="arctic"]');
  {
    const m = await model(172, 66.56, 23.44);
    ok(m.hours >= 23.7 && m.hours <= 24, 'Arctic Circle on Jun 21: between 23.7 and 24 h (' + m.hours + ')');
    eq(await readout('hours'), await page.evaluate(h => SeasonsModel.hoursText(h), m.hours), 'and the readout shows it');
  }
  await page.check('[data-sim-control="place"] input[value="equator"]');
  eq([await page.textContent('#closeTitle'), await readout('hours'), await readout('season')], ['Noon at 0°', '12 h', 'Summer north, winter south'], 'the equator: 12 h, both seasons named');
  await page.check('[data-sim-control="place"] input[value="mine"]');
  eq([await page.evaluate(() => window.st.lat()), await page.evaluate(() => document.querySelector('[data-sim-control="lat"] input').disabled)], [40, false], 'My latitude gives the slider back');

  /* ── the orbit view ── */
  const orbit = async day => { await run({ day, tilt: 23.44, lat: 40 }); return page.evaluate(() => {
    const e = document.getElementById('earth'), m = /translate\(([-\d.]+) ([-\d.]+)\)/.exec(e.getAttribute('transform'));
    const ax = document.getElementById('earthAxis'), lit = /rotate\(([-\d.]+)\)/.exec(document.getElementById('earthLit').getAttribute('transform'));
    const pol = [...document.querySelectorAll('.st-polaris')].map(l => ['x1', 'y1', 'x2', 'y2'].map(k => l.getAttribute(k)).join(','));
    return { x: +m[1], y: +m[2], axis: ['x1', 'y1', 'x2', 'y2'].map(k => +ax.getAttribute(k)), lit: +lit[1], pol, ring: document.querySelectorAll('#earth [data-part="ring"]').length };
  }); };
  const jun = await orbit(172), sep = await orbit(265), dec = await orbit(355), mar = await orbit(79);
  const g = await page.evaluate(() => window.st.geometry);
  ok(near(jun.x, g.OX - g.OR, 1) && near(jun.y, g.OY, 4), 'Jun 21: Earth on the left of the Sun: ' + jun.x + ',' + jun.y);
  ok(near(dec.x, g.OX + g.OR, 1) && near(dec.y, g.OY, 4), 'Dec 21: Earth on the right: ' + dec.x + ',' + dec.y);
  ok(sep.y > g.OY + 70 && mar.y < g.OY - 70, 'Sep 22 in front (lower), Mar 20 at the back (higher)');
  ok(Math.abs(jun.lit) < 2 && Math.abs(Math.abs(dec.lit) - 180) < 2, 'the lit half faces the Sun: to the right in June, to the left in December (' + jun.lit + ', ' + dec.lit + ')');
  eq([sep.axis, dec.axis, mar.axis], [jun.axis, jun.axis, jun.axis], 'Earth\'s axis is drawn the same way at every date');
  ok(jun.axis[2] > jun.axis[0] && jun.axis[3] < jun.axis[1], 'its north end leans to the right, the Sun\'s side in June: ' + jun.axis);
  eq([sep.pol, dec.pol, mar.pol], [jun.pol, jun.pol, jun.pol], 'the "To Polaris" arrow does not move through the year');
  ok(jun.ring >= 1, 'the latitude ring is drawn on Earth');
  eq(await page.evaluate(() => [...document.querySelectorAll('[data-mark]')].map(t => t.textContent)), ['Jun 21', 'Sep 22', 'Dec 21', 'Mar 20'], 'the solstices and equinoxes are marked');
  ok(await page.evaluate(() => { const e = document.querySelector('ellipse.st-orbit'); return +e.getAttribute('cx') === window.st.geometry.OX && +e.getAttribute('cy') === window.st.geometry.OY; }), 'the Sun is at the centre of the orbit');
  {
    await run({ day: 172, tilt: 45 });
    const steep = await page.evaluate(() => ['x1', 'y1', 'x2', 'y2'].map(k => +document.getElementById('earthAxis').getAttribute(k)));
    ok(Math.abs(steep[2] - steep[0]) > Math.abs(jun.axis[2] - jun.axis[0]), 'a bigger tilt leans the axis further');
  }

  /* ── the close-up: the angle drawn is the noon Sun height ── */
  {
    const bad = [];
    for (const [day, lat, tilt] of [[172, 40, 23.4], [355, 40, 23.4], [79, 0, 23.4], [172, 90, 23.4], [355, -60, 23.4], [172, 23, 23.4], [100, -20, 45], [300, 10, 90], [172, 40, 0]]) {
      await run({ day, lat, tilt, place: 'mine' });
      const m = await model(day, lat, tilt);
      const d = await page.evaluate(() => {
        const gr = document.getElementById('ground'), o = document.getElementById('observer'), ray = document.getElementById('mainRay');
        return { g: ['x1', 'y1', 'x2', 'y2'].map(k => +gr.getAttribute(k)), o: [+o.getAttribute('cx'), +o.getAttribute('cy')], ray: ['x1', 'y1', 'x2', 'y2'].map(k => +ray.getAttribute(k)), text: document.getElementById('angleText').textContent };
      });
      /* the ground's sunward end makes the angle with the way back to the Sun, (-1, 0) */
      const gx = d.g[2] - d.o[0], gy = d.g[3] - d.o[1], ang = Math.acos(-gx / Math.hypot(gx, gy)) * 180 / Math.PI;
      if (!near(ang, m.noon, 0.6)) bad.push(`${day}/${lat}/${tilt}: drawn ${ang.toFixed(2)} vs ${m.noon.toFixed(2)}`);
      if (d.text !== (Math.round(m.noon * 10) / 10).toFixed(1) + '°') bad.push(`${day}/${lat}/${tilt}: label ${d.text}`);
      if (d.ray[1] !== d.ray[3] || !near(d.ray[2], d.o[0], 0.2) || !near(d.ray[3], d.o[1], 0.2)) bad.push(`${day}/${lat}/${tilt}: the ray is not level into the observer`);
    }
    eq(bad, [], 'the close-up: the angle between the level ray and the ground is the noon Sun height, and so is its label');
    await run({ day: 172, lat: 40, tilt: 23.44 });
    const lean = await page.evaluate(() => { const a = document.getElementById('closeAxis'); return Math.atan2(+a.getAttribute('x1') - +a.getAttribute('x2'), +a.getAttribute('y1') - +a.getAttribute('y2')) * 180 / Math.PI; });
    ok(near(lean, 23.43, 0.05), 'Jun 21: the close-up axis leans toward the Sun by the declination (' + lean.toFixed(2) + ')');
  }

  /* ── Step, Play ── */
  await run({ day: 172, lat: 40, tilt: 23.44 });
  await page.click('#step');
  eq(await page.evaluate(() => window.st.state.day), 173, 'Step: 1 day');
  await page.click('#step', { modifiers: ['Shift'] });
  eq([await page.evaluate(() => window.st.state.day), await readout('date')], [203, 'Jul 22'], 'Shift+Step: 30 days');
  await run({ day: 365 });
  await page.click('#step');
  eq(await readout('date'), 'Jan 1', 'Step past Dec 31 wraps to Jan 1');
  ok(/^Jan 1 at 40° N/.test(await page.evaluate(() => window.live.last())), 'Step is announced');
  await run({ day: 172 });
  await page.evaluate(() => window.loop.setSpeed(1));
  await page.click('#play');
  ok(await page.evaluate(() => window.loop.running), 'Play runs');
  await page.waitForTimeout(700);
  await page.click('#play');
  {
    const d = await page.evaluate(() => window.st.state.day);
    ok(d > 177 && d < 210, 'Play goes round at about 30 days a second: ' + d.toFixed(1));
    eq(await readout('date'), await page.evaluate(d => SeasonsModel.dateLabel(d), d), 'the date readout follows');
    eq(await page.evaluate(() => +document.querySelector('[data-sim-control="date"] input').value), Math.round(d), 'and so does the slider');
  }
  ok(/^Paused\./.test(await page.evaluate(() => window.live.last())), 'Pause is announced');

  /* ── the predictions ── */
  await page.evaluate(() => window.loop.reset());
  await page.click('#ask');
  ok(await page.evaluate(() => document.getElementById('svg').classList.contains('sim-veiled') && window.outs.el.classList.contains('sim-veiled')), 'a question veils the picture and the readouts');
  ok(await distVisible(), 'the distance sentence stays visible under a question');
  await page.evaluate(() => { window.gate.choose('farthest'); window.gate.reveal(); });
  eq([await readout('date'), await readout('dist')], ['Jul 4', '152.1 million km'], 'question 1\'s reveal: Jul 4, the farthest, 152.1 million km');
  ok(/Farthest/.test(await page.evaluate(() => window.gate.el.textContent)), 'with the explanation');
  await page.click('#ask');
  eq(await page.evaluate(() => [window.st.state.tilt, window.st.lat()]), [23.44, 40], 'question 2 starts at the real tilt, 40 N');
  await page.evaluate(() => window.gate.reveal());
  eq([await page.evaluate(() => window.st.state.tilt), await readout('hours')], [0, '12 h'], 'its reveal sets tilt 0: 12 h');
  await page.click('#ask');
  await page.evaluate(() => window.gate.reveal());
  eq([await page.evaluate(() => window.st.lat()), await readout('date'), await readout('hours')], [90, 'Dec 21', '0 h'], 'question 3\'s reveal: the North Pole on Dec 21, 0 h');
  await page.evaluate(() => window.gate.close());
  await page.evaluate(() => window.loop.reset());
  eq(await readAll(), ['Jun 21', '23.4° N', '73.4°', '14 h 51 min', '100% of the year\'s most', 'Summer (north)', '152.0 million km'], 'Reset puts everything back');

  /* ── the snapshot is the whole stage; fullscreen ── */
  const shot = await page.evaluate(() => SimKit.snapshot.stage(document.getElementById('stage'), { width: 900 }).then(b => createImageBitmap(b)).then(i => [i.width, i.height]));
  ok(shot[0] === 1800 && shot[1] >= 670 && shot[1] <= 690, 'the snapshot is the whole stage, 1800 by about 680: ' + shot);
  await page.click('#full');
  await settle(page, 300);
  ok(await page.evaluate(() => document.getElementById('simApp').classList.contains('is-fullscreen')), 'Fullscreen puts the stage and its controls full screen');
  ok(await distVisible(), 'the distance sentence is visible in fullscreen');
  await page.keyboard.press('Escape');
  await page.evaluate(() => { if (document.fullscreenElement) return document.exitFullscreen(); if (window.mounted.stage.exit) window.mounted.stage.exit(); });
  await settle(page, 200);

  /* ── the layout, for every state in the grid, at three sizes ── */
  for (const [w, h] of VIEWS) {
    await page.setViewportSize({ width: w, height: h });
    await settle(page, 200);
    const bad = [];
    let states = 0;
    for (const tilt of TILTS) for (const [pl] of PLACES) for (const day of DAYS) {
      states++;
      const set = typeof pl === 'number' ? { day, tilt, lat: pl, place: 'mine' } : { day, tilt, place: pl };
      const m = await page.evaluate(set => {
        window.st.setRun(set);
        const svg = document.getElementById('svg'), sr = svg.getBoundingClientRect(), k = sr.width / 900;
        const div = document.querySelector('.st-divider').getBoundingClientRect().left;
        const texts = [...svg.querySelectorAll('text')].map(t => ({ s: t.textContent, r: t.getBoundingClientRect(), close: !!t.closest('g') && t.closest('svg > g') === svg.children[3], px: parseFloat(getComputedStyle(t).fontSize) * k, big: t.classList.contains('st-angle') }));
        const out = [];
        const inside = (a, b, pad) => a.left >= b.left - pad && a.right <= b.right + pad && a.top >= b.top - pad && a.bottom <= b.bottom + pad;
        const hit = (a, b) => a.left < b.right - 0.5 && a.right > b.left + 0.5 && a.top < b.bottom - 0.5 && a.bottom > b.top + 0.5;
        texts.forEach(t => {
          if (!inside(t.r, sr, 0.5)) out.push('outside the picture: ' + t.s);
          if (t.close && t.r.left < div + 1) out.push('close-up text over the divider: ' + t.s);
          if (!t.close && t.r.right > div - 1) out.push('orbit text over the divider: ' + t.s);
        });
        for (let i = 0; i < texts.length; i++) for (let j = i + 1; j < texts.length; j++) if (hit(texts[i].r, texts[j].r)) out.push('overlap: ' + texts[i].s + ' / ' + texts[j].s);
        const obs = document.getElementById('observer').getBoundingClientRect();
        texts.forEach(t => { if (hit(obs, t.r)) out.push('the observer is under: ' + t.s); });
        const sun = document.getElementById('sun').getBoundingClientRect();
        texts.forEach(t => { if (t.s !== 'Sun' && hit(sun, t.r)) out.push('text on the Sun: ' + t.s); });
        const earth = document.getElementById('earth').getBoundingClientRect();
        texts.forEach(t => { if (hit(earth, t.r)) out.push('text on the orbit Earth: ' + t.s); });
        /* the side column and the readouts: every text node inside its column */
        const col = (rootId) => {
          const root = document.getElementById(rootId), pr = root.getBoundingClientRect();
          if (root.scrollWidth > root.clientWidth + 1) out.push(rootId + ' scrolls sideways');
          const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
          for (let n; (n = walker.nextNode());) {
            const el = n.parentElement;
            if (!n.textContent.trim() || el.closest('[hidden]') || el.closest('.sim-sr') || el.closest('svg')) continue;
            const range = document.createRange(); range.selectNodeContents(n);
            for (const r of range.getClientRects()) if (r.width && !inside(r, pr, 0.5)) { out.push(rootId + ' text outside: ' + n.textContent.trim().slice(0, 30)); break; }
          }
        };
        col('panel'); col('main');
        /* a readout's label and value do not overlap */
        document.querySelectorAll('#outs .sim-readout').forEach(rw => {
          const a = rw.querySelector('dt').getBoundingClientRect(), b = rw.querySelector('dd').getBoundingClientRect();
          if (hit(a, b)) out.push('readout label on its value: ' + rw.textContent);
        });
        if (document.documentElement.scrollWidth > document.documentElement.clientWidth) out.push('the page scrolls sideways');
        const sizes = texts.map(t => ({ s: t.s, px: t.px, big: t.big }));
        const outsPx = [...document.querySelectorAll('#outs dt, #outs dd')].map(e => parseFloat(getComputedStyle(e).fontSize));
        return { out, sizes, outsPx, k };
      }, set);
      m.out.forEach(o => bad.push(`${w}x${h} ${JSON.stringify(set)}: ${o}`));
      if (w === 1280) {
        m.sizes.filter(s => s.px < (s.big ? 24 : 16)).forEach(s => bad.push(`1280x720 ${JSON.stringify(set)}: "${s.s}" is ${s.px.toFixed(1)} px as drawn (scale ${m.k.toFixed(3)})`));
        m.outsPx.filter(px => px < 24).forEach(px => bad.push(`1280x720: a readout is ${px} px`));
      }
    }
    eq(bad.slice(0, 12), [], `${w}x${h}: every text inside its view, none overlapping, for all ${states} states` + (bad.length > 12 ? ` (${bad.length} problems, first 12 shown)` : ''));
    const bottom = await page.evaluate(() => document.getElementById('stage').getBoundingClientRect().bottom);
    ok(bottom <= h + 1, `${w}x${h}: the stage is whole on screen (bottom ${Math.round(bottom)})`);
  }

  /* ── 360 px wide: nothing scrolls sideways ── */
  await page.setViewportSize({ width: 360, height: 740 });
  await settle(page, 200);
  for (const set of [{ day: 172, lat: 40, tilt: 23.44, place: 'mine' }, { day: 355, place: 'pole' }, { day: 79, tilt: 90, place: 'sydney' }]) {
    await run(set);
    const sw = await page.evaluate(() => [document.documentElement.scrollWidth, document.documentElement.clientWidth]);
    ok(sw[0] <= sw[1], `360 px: the page does not scroll sideways at ${JSON.stringify(set)} (${sw})`);
  }
  ok(await distVisible(), 'the distance sentence is visible at 360 px');
  await page.setViewportSize({ width: 1920, height: 1080 });
  await run({ day: 172, lat: 40, tilt: 23.44, place: 'mine' });

  /* ── axe both themes; nothing stored; nothing offsite ── */
  const scanLight = await a11yScan(page);
  eq(scanLight.map(v => v.id + ': ' + v.nodes.join(', ')), [], 'axe is clean (light)');
  eq(await page.evaluate(() => Object.keys(localStorage)), [], 'the page has stored nothing');
  eq(page.__errs, [], 'no page or console errors');
  eq(page.__blocked, [], 'no offsite request');
  await page.evaluate(() => localStorage.setItem('gvb-a11y-prefs', JSON.stringify({ theme: 'dark' })));
  await page.reload();
  await settle(page, 300);
  eq(await page.evaluate(() => document.documentElement.getAttribute('data-theme')), 'dark', 'the page is in the dark theme');
  await page.evaluate(() => window.st.setRun({ day: 355, place: 'pole' }));
  const scanDark = await a11yScan(page);
  eq(scanDark.map(v => v.id + ': ' + v.nodes.join(', ')), [], 'axe is clean (dark)');
  eq(page.__errs, [], 'no page or console errors in the dark theme');
  await page.evaluate(() => localStorage.removeItem('gvb-a11y-prefs'));

  /* ── reduced motion: opens paused, speed held to 1x, Step still reaches every date ── */
  const rp = await prepPage(browser, BASE, { width: 1280, height: 720 });
  await rp.emulateMedia({ reducedMotion: 'reduce' });
  await rp.goto(URL_PAGE);
  await settle(rp, 300);
  eq(await rp.evaluate(() => [window.loop.running, window.st.state.day]), [false, 172], 'under reduced motion the page opens paused on Jun 21');
  await rp.evaluate(() => window.loop.setSpeed(4));
  eq(await rp.evaluate(() => window.loop.speed), 1, 'and the speed is held to 1x');
  await rp.click('#step', { modifiers: ['Shift'] });
  eq(await rp.evaluate(() => window.st.state.day), 202, 'Shift+Step moves 30 days at once');
  eq(rp.__errs, [], 'no page or console errors under reduced motion');
  await rp.close();
} finally {
  await browser.close();
  server.close();
}

console.log(failed ? `smoke-seasons-tilt: ${passed} passed, ${failed} FAILED` : `smoke-seasons-tilt: ${passed} passed`);
process.exit(failed ? 1 : 0);
