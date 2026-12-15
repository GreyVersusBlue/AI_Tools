// smoke-seasons-tilt.mjs — 142 Seasons & Tilt in a real browser (S11 part 1, AI-236; part 2, AI-264).
//
//   node Tools/seasons-and-tilt/test/smoke-seasons-tilt.mjs   (npm run test:seasons-tilt-smoke)
//
// Part 2 (the daylight chart, the presets, the worksheet): the drawn hours curve and sunlight curve are checked point
// by point against the spec's formulas, worked out here in Node independently of st-model.js, over 15 latitudes x 6
// tilts x all 365 days, and the cursor and its dots against the date; the tilt-0 preset flattens the drawn curve; each
// of the eight presets sets what it names and is announced; the noon readout, the close-up and the description agree
// at a noon height of exactly 0 (tilt 0 at a pole) and over a grid; the angle's label never sits on a ray or an
// arrowhead; the worksheet is one page in the preview and in Chromium's PDF, with the blank chart for the chosen
// latitude, the four dates and the sentence frame, every word of its chart inside the chart and none overlapping.
//
// What it holds, in the spec's words for part 1 (the model, the orbit and close-up views, the date, tilt and latitude
// sliders): the date slider moved by the keyboard updates its aria-valuetext; tilt 0 gives 12 hours everywhere; the distance sentence is always visible
// (at rest, under a question, full screen, at 360 px). And beyond them: the page opens paused on Jun 21 at 40 N with the
// real tilt and every readout at its value; the readouts follow the model for the spec's points; the Southern Hemisphere
// has the opposite season; "Where on Earth" sets the latitude and greys the slider; in the orbit view Earth is on the left
// in June and the right in December, its lit half faces the Sun, and its axis and the Polaris arrow are the same at every
// date; in the close-up the angle drawn between the ray and the ground IS the noon Sun height, and no ray is drawn when
// the Sun is below the horizon; Step is 1 day and Shift 30, wrapping the year; Play goes round; the three predict
// questions veil the picture and readouts (never the distance sentence) and set what they ask about. THE LAYOUT, FOR
// EVERY STATE IN A GRID (8 dates x 4 tilts x 12 places): at 1280x720, 1920x1080 and 1024x768, every SVG text is inside
// its own view of the picture, no two overlap, the side column and the readouts stay in their columns, nothing scrolls
// sideways; at 1280x720 the readouts and every picture text are 24 px or more as drawn (AI-297; other picture text was
// held to 16), and the angle's label is clear of the ground line and the ray it measures. At 360 px wide the page does not scroll sideways. Run it once more with FONTCONFIG_FILE pointing at a
// DejaVu-only fonts.conf (as CI renders). Fullscreen; the snapshot is the whole stage; reduced motion opens paused at
// 1x; axe clean in both themes; nothing stored, nothing offsite. Exits 1 on any failure.
//
// Port 9193.
/* global SeasonsModel, StateLink -- the page's model and the share encoder, read inside page.evaluate() */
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

/* the spec's formulas (science.md "### S11"), written again here so the drawn chart is checked against
   something other than the page's own model */
const D2R = Math.PI / 180, R2D = 180 / Math.PI;
const clampN = (v, lo, hi) => v < lo ? lo : v > hi ? hi : v;
const specDecl = (day, eps) => Math.asin(Math.sin(eps * D2R) * Math.sin(360 * (day - 79.5) / 365.25 * D2R)) * R2D;
const specH = (phi, delta) => Math.acos(clampN(-Math.tan(phi * D2R) * Math.tan(delta * D2R), -1, 1));
const specHours = (phi, delta) => 2 * specH(phi, delta) * 12 / Math.PI;
const specQ = (phi, delta) => {
  const H = specH(phi, delta), p = phi * D2R, d = delta * D2R;
  return Math.max(0, (1361 / Math.PI) * (H * Math.sin(p) * Math.sin(d) + Math.cos(p) * Math.cos(d) * Math.sin(H)));
};
const pdfPageCount = buf => (buf.toString('latin1').match(/\/Type\s*\/Page[^s]/g) || []).length;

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
  eq(await page.evaluate(() => document.getElementById('svg').getAttribute('aria-label')), 'Earth\'s orbit, a close-up at noon and the hours of daylight through the year. Jun 21 at 40° N, tilt 23.44°: 14 h 51 min of daylight; noon Sun 73.4° above the horizon; Earth 152.0 million km from the Sun. Through the year: the most daylight is 14 h 51 min (about Jun 20), and the least is 9 h 9 min (about Dec 19).', 'the picture describes itself');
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
  ok(sep.y > g.OY + 0.35 * g.OR && mar.y < g.OY - 0.35 * g.OR, 'Sep 22 in front (lower), Mar 20 at the back (higher)');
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

  /* ── the daylight chart: every drawn point is the spec's formula for that day ── */
  {
    const CH = await page.evaluate(() => window.st.chart);
    const readCurves = () => page.evaluate(() => {
      const pts = id => { const e = document.getElementById(id); return e ? e.getAttribute('points').trim().split(/\s+/).map(p => p.split(',').map(Number)) : null; };
      return { hours: pts('hoursCurve'), share: pts('shareCurve') };
    });
    const bad = [];
    let states = 0;
    for (const tilt of [0, 10, 23.44, 30, 45, 90]) for (const lat of [-90, -75, -66.56, -50, -40, -23, 0, 10, 23.44, 40, 55, 66.56, 70, 80, 90]) {
      states++;
      await run({ day: 172, tilt, lat, place: 'mine' });
      const c = await readCurves();
      if (!c.hours || c.hours.length !== 365) { bad.push(`${lat}/${tilt}: ${c.hours ? c.hours.length : 'no'} hours points`); continue; }
      const decls = []; for (let d = 1; d <= 365; d++) decls.push(specDecl(d, tilt));
      const qs = decls.map(dl => specQ(lat, dl)), most = Math.max(...qs);
      for (let d = 1; d <= 365; d++) {
        const [x, y] = c.hours[d - 1];
        const day = (x - CH.X0) / (CH.X1 - CH.X0) * 365 + 0.5, hrs = (CH.Y_BOT - y) / (CH.Y_BOT - CH.Y_TOP) * 24;
        if (Math.abs(day - d) > 0.03) { bad.push(`${lat}/${tilt} day ${d}: drawn at day ${day.toFixed(3)}`); break; }
        if (Math.abs(hrs - specHours(lat, decls[d - 1])) > 0.02) { bad.push(`${lat}/${tilt} day ${d}: ${hrs.toFixed(3)} h drawn, ${specHours(lat, decls[d - 1]).toFixed(3)} by the spec`); break; }
      }
      if (most < 1e-6 * 1361) { if (c.share) bad.push(`${lat}/${tilt}: a sunlight curve where there is none all year`); continue; }
      if (!c.share || c.share.length !== 365) { bad.push(`${lat}/${tilt}: no sunlight curve`); continue; }
      for (let d = 1; d <= 365; d++) {
        const [x, y] = c.share[d - 1], want = qs[d - 1] / most;
        const got = (CH.Y_BOT - y) / (CH.Y_BOT - CH.Y_TOP);
        if (Math.abs((x - CH.X0) / (CH.X1 - CH.X0) * 365 + 0.5 - d) > 0.03 || Math.abs(got - want) > 0.002) { bad.push(`${lat}/${tilt} day ${d}: sunlight ${got.toFixed(4)} drawn, ${want.toFixed(4)} by the spec`); break; }
      }
    }
    eq(bad.slice(0, 8), [], `the daylight chart: the hours and sunlight curves are the spec's formulas on every day, at ${states} latitude and tilt pairs`);
    /* the cursor and its dots follow the date */
    const cbad = [];
    for (const [day, lat, tilt] of [[1, 40, 23.44], [79, 40, 23.44], [172, -33, 23.44], [200, 66.56, 45], [355, 70, 23.44], [300, 0, 90], [365, 10, 0]]) {
      await run({ day, lat, tilt, place: 'mine' });
      const g = await page.evaluate(() => { const c = document.getElementById('chartCursor'), h = document.getElementById('hoursDot'), s = document.getElementById('shareDot');
        return { cx: +c.getAttribute('x1'), cx2: +c.getAttribute('x2'), hx: +h.getAttribute('cx'), hy: +h.getAttribute('cy'), sy: s ? +s.getAttribute('cy') : null }; });
      const wantX = CH.X0 + (day - 0.5) / 365 * (CH.X1 - CH.X0), dl = specDecl(day, tilt);
      const qs = []; for (let d = 1; d <= 365; d++) qs.push(specQ(lat, specDecl(d, tilt)));
      const wantHy = CH.Y_BOT - specHours(lat, dl) / 24 * (CH.Y_BOT - CH.Y_TOP), wantSy = CH.Y_BOT - specQ(lat, dl) / Math.max(...qs) * (CH.Y_BOT - CH.Y_TOP);
      if (!near(g.cx, wantX, 0.06) || g.cx !== g.cx2 || !near(g.hx, wantX, 0.06)) cbad.push(`${day}/${lat}/${tilt}: cursor at ${g.cx}, want ${wantX.toFixed(2)}`);
      if (!near(g.hy, wantHy, 0.06)) cbad.push(`${day}/${lat}/${tilt}: hours dot at ${g.hy}, want ${wantHy.toFixed(2)}`);
      if (g.sy === null || !near(g.sy, wantSy, 0.06)) cbad.push(`${day}/${lat}/${tilt}: sunlight dot at ${g.sy}, want ${wantSy.toFixed(2)}`);
    }
    eq(cbad, [], 'the cursor stands at the date, with a dot on each curve at that day\'s value');
    await run({ day: 172, lat: 40, tilt: 23.44, place: 'mine' });
    eq(await page.textContent('#chartTitle'), 'The year at 40° N', 'the chart names its latitude');
    await run({ day: 172, lat: 90, tilt: 23.44, place: 'mine' });
    ok(/Through the year: on some days the Sun does not set, and on some days it does not rise\.$/.test(await page.evaluate(() => document.getElementById('svg').getAttribute('aria-label'))), 'at the pole the description gives no single date for a months-long run of 24 h or 0 h days');
    await run({ day: 172, lat: 0, tilt: 23.44, place: 'mine' });
    ok(/Through the year: 12 h of daylight every day\.$/.test(await page.evaluate(() => document.getElementById('svg').getAttribute('aria-label'))), 'at the equator: 12 h every day');
    await run({ day: 172, lat: 40, tilt: 23.44, place: 'mine' });
    eq(await page.evaluate(() => [...document.querySelectorAll('[data-chart="month"]')].map(t => t.textContent)), ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'], 'the months are along the bottom');
    eq(await page.evaluate(() => [document.getElementById('legendHours').textContent, document.getElementById('legendShare').textContent]), ['Daylight (h)', 'Sunlight (%)'], 'the legend names both curves');
    /* the tilt-0 preset flattens the drawn curve */
    await page.selectOption('#preset', 'tilt0');
    const flat = await readCurves();
    eq([...new Set(flat.hours.map(p => p[1]))], [CH.Y_BOT - 12 / 24 * (CH.Y_BOT - CH.Y_TOP)], 'the tilt-0 preset: the daylight curve is flat, at 12 h');
    eq([...new Set(flat.share.map(p => p[1]))], [CH.Y_TOP], 'and the sunlight curve is flat at the year\'s most');
    ok(/^With no tilt, every place has 12 hours of daylight every day/.test(await page.evaluate(() => window.live.last())), 'the preset is announced');
    eq(await page.inputValue('#preset'), '', 'the preset menu goes back to "A setup…"');
    await run({ place: 'pole' });
    eq(await page.evaluate(() => [!!document.getElementById('shareCurve'), !!document.getElementById('hoursCurve')]), [false, true], 'tilt 0 at the North Pole: no sunlight all year, so no sunlight curve');
  }

  /* ── the eight presets ── */
  {
    const bad = [];
    /* from a made-up tilt, so a preset whose sentence is about the real tilt has to put it back (AI-297: after "tilt 0"
       the June solstice preset still said northern days were longest, and at tilt 45 the Arctic Circle's was false) */
    const start = { day: 120, tilt: 10, lat: 40, place: 'mine' };
    const want = {
      mar: { day: 79, tilt: 23.44, lat: 40 }, jun: { day: 172, tilt: 23.44, lat: 40 }, sep: { day: 265, tilt: 23.44, lat: 40 }, dec: { day: 355, tilt: 23.44, lat: 40 },
      tilt0: { day: 120, tilt: 0, lat: 40 }, tilt45: { day: 120, tilt: 45, lat: 40 }, equator: { day: 120, tilt: 10, lat: 0 }, arctic: { day: 172, tilt: 23.44, lat: 66.56 }
    };
    const opts = await page.evaluate(() => [...document.querySelectorAll('#preset option')].map(o => o.value).filter(Boolean));
    eq(opts, Object.keys(want), 'the eight presets of the spec are offered');
    for (const id of opts) {
      await run(start);
      await page.evaluate(() => window.loop.play());
      await page.selectOption('#preset', id);
      const got = await page.evaluate(() => ({ day: window.st.state.day, tilt: window.st.state.tilt, lat: window.st.lat(), running: window.loop.running,
        slider: +document.querySelector('[data-sim-control="tilt"] input').value, said: window.live.last() }));
      /* a preset that leaves the date alone keeps whatever day Play had reached; every preset stops Play there */
      const dateSet = ['mar', 'jun', 'sep', 'dec', 'arctic'].includes(id);
      if ((dateSet && got.day !== want[id].day) || got.tilt !== want[id].tilt || got.lat !== want[id].lat) bad.push(`${id}: ${JSON.stringify(got)}`);
      if (got.running) bad.push(`${id}: still playing`);
      await page.waitForTimeout(150);
      if (await page.evaluate(() => window.st.state.day) !== got.day) bad.push(`${id}: the date moved on after the preset`);
      if (got.slider !== got.tilt) bad.push(`${id}: the tilt slider says ${got.slider}`);
      if (!got.said || got.said.indexOf(await page.evaluate(id => window.st.presets[id].say, id)) !== 0) bad.push(`${id}: announced "${got.said}"`);
      const r = await readout('date');
      if (r !== await page.evaluate(d => SeasonsModel.dateLabel(d), got.day)) bad.push(`${id}: the date reads ${r}`);
    }
    eq(bad, [], 'each preset sets what it names in one jump (a date and the Arctic Circle put the real tilt back), pauses Play and is announced');
    /* and what each sentence says holds in the state it leaves (AI-297): the equinoxes about 12 h with the Sun within
       2 degrees of overhead at the equator, June long and December short in the north, the Arctic Circle up nearly all
       day on the June solstice */
    const facts = [];
    for (const id of opts) {
      await run(start);
      await page.selectOption('#preset', id);
      const f = await page.evaluate(() => { const n = window.st.now(); return { dec: n.delta, hours: n.hours, eq: SeasonsModel.dayLength(0, n.delta), n40: SeasonsModel.dayLength(40, n.delta) }; });
      if ((id === 'mar' || id === 'sep') && (Math.abs(f.dec) > 2 || Math.abs(f.n40 - 12) > 0.5)) facts.push(id + ': ' + JSON.stringify(f));
      if (id === 'jun' && !(f.n40 > 14.5)) facts.push('jun: ' + JSON.stringify(f));
      if (id === 'dec' && !(f.n40 < 9.5)) facts.push('dec: ' + JSON.stringify(f));
      if (id === 'arctic' && !(f.hours > 23 && f.hours < 24)) facts.push('arctic: ' + JSON.stringify(f));
    }
    eq(facts, [], 'what each preset says is true of the state it leaves, from any tilt');
    await run({ place: 'mine' });
  }

  /* ── the noon readout, the close-up and the description agree (the horizon case included) ── */
  {
    for (const [lat, place] of [[90, 'pole'], [-90, 'mine']]) {
      await run({ day: 172, tilt: 0, lat, place });
      const r = await page.evaluate(() => [window.st.now().noon, document.querySelector('[data-sim-readout="noon"] [data-sim-part="value"]').textContent,
        document.getElementById('belowText') && document.getElementById('belowText').textContent, !!document.getElementById('mainRay'), document.getElementById('svg').getAttribute('aria-label')]);
      eq(r.slice(0, 4), [0, '0.0° (on the horizon)', 'Sun on the horizon', false], `tilt 0 at ${lat}°: the noon Sun is exactly 0, and the readout and the close-up both say on the horizon`);
      ok(/noon Sun 0\.0° \(on the horizon\)/.test(r[4]), 'and so does the description');
    }
    const bad = [];
    for (const tilt of [0, 23.44, 45]) for (const lat of [-90, -70, -40, 0, 40, 66.56, 70, 90]) for (const day of [1, 79, 172, 265, 355]) {
      await run({ day, tilt, lat, place: 'mine' });
      const r = await page.evaluate(() => {
        const n = window.st.now(), v = document.querySelector('[data-sim-readout="noon"] [data-sim-part="value"]').textContent, b = document.getElementById('belowText');
        return { kind: window.st.noonKind(n.noon), v, below: b ? b.textContent : null, ray: !!document.getElementById('mainRay') };
      });
      const shown = /on the horizon/.test(r.v) ? 'horizon' : /^Below/.test(r.v) ? 'below' : 'up';
      const drawn = r.ray ? 'up' : r.below === 'Sun on the horizon' ? 'horizon' : r.below === 'Sun below the horizon' ? 'below' : '?';
      if (shown !== r.kind || drawn !== r.kind) bad.push(`${day}/${lat}/${tilt}: readout ${shown}, picture ${drawn}, model ${r.kind}`);
    }
    eq(bad, [], 'the noon readout and the close-up agree at 120 states');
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
  ok(shot[0] === 1800 && shot[1] >= 1190 && shot[1] <= 1210, 'the snapshot is the whole stage, 1800 by about 1200: ' + shot);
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
        const band = svg.querySelector('[data-view="chart"] .st-divider').getBoundingClientRect().top;
        const texts = [...svg.querySelectorAll('text')].map(t => ({ s: t.textContent, r: t.getBoundingClientRect(), close: !!t.closest('g') && t.closest('svg > g') === svg.children[3], chart: !!t.closest('[data-view="chart"]'), px: parseFloat(getComputedStyle(t).fontSize) * k, big: t.classList.contains('st-angle') || t.classList.contains('st-chart-text') || t.classList.contains('st-chart-title') }));
        const out = [];
        const inside = (a, b, pad) => a.left >= b.left - pad && a.right <= b.right + pad && a.top >= b.top - pad && a.bottom <= b.bottom + pad;
        const hit = (a, b) => a.left < b.right - 0.5 && a.right > b.left + 0.5 && a.top < b.bottom - 0.5 && a.bottom > b.top + 0.5;
        texts.forEach(t => {
          if (!inside(t.r, sr, 0.5)) out.push('outside the picture: ' + t.s);
          if (t.chart) { if (t.r.top < band + 1) out.push('chart text above the chart\'s band: ' + t.s); return; }
          if (t.r.bottom > band - 1) out.push('text below the top band, in the chart: ' + t.s);
          if (t.close && t.r.left < div + 1) out.push('close-up text over the divider: ' + t.s);
          if (!t.close && t.r.right > div - 1) out.push('orbit text over the divider: ' + t.s);
        });
        /* the angle's label is on no ray and no arrowhead */
        const ang = document.getElementById('angleText');
        if (ang) {
          const a = ang.getBoundingClientRect();
          svg.querySelectorAll('.st-ray, .st-ray-head').forEach(r => { if (hit(a, r.getBoundingClientRect())) out.push('the angle label is on a ray: ' + ang.textContent); });
          /* and clear of the ground line and the ray it measures (AI-297: at 40 N near an equinox it sat across the ground) */
          const gl = document.getElementById('ground'), mr = document.getElementById('mainRay');
          if (mr && (() => { const r = mr.getBoundingClientRect(), am = ang.getScreenCTM(), base = am.b * +ang.getAttribute('x') + am.d * +ang.getAttribute('y') + am.f; return hit({ left: a.left, right: a.right, top: base - 21 * am.d, bottom: base + 2 * am.d }, r); })()) out.push('the angle label is on the ray it measures: ' + ang.textContent);
          if (gl) {
            const m = gl.getScreenCTM(), pt = (x, y) => ({ x: m.a * x + m.c * y + m.e, y: m.b * x + m.d * y + m.f });
            const p1 = pt(+gl.getAttribute('x1'), +gl.getAttribute('y1')), p2 = pt(+gl.getAttribute('x2'), +gl.getAttribute('y2'));
            /* the label's ink: digits, a point and a degree sign, 0.75 em above its baseline to just under it */
            const am = ang.getScreenCTM(), base = am.b * +ang.getAttribute('x') + am.d * +ang.getAttribute('y') + am.f, em = 28 * am.d;
            const inkTop = base - 0.75 * em, inkBottom = base + 0.07 * em;
            for (let u = 0; u <= 1.0001; u += 0.02) {
              const x = p1.x + (p2.x - p1.x) * u, y = p1.y + (p2.y - p1.y) * u;
              if (x > a.left && x < a.right && y > inkTop && y < inkBottom) { out.push('the angle label is on the ground line: ' + ang.textContent); break; }
            }
          }
        }
        if (svg.querySelectorAll('.st-ray-head').length < 5) out.push('fewer than five parallel rays are left in the close-up');
        /* the chart's words are clear of its curves' frame: tick labels outside the plot box */
        const frame = svg.querySelector('.st-frame').getBoundingClientRect();
        texts.filter(t => t.chart).forEach(t => { if (hit(t.r, frame)) out.push('chart text inside the plot: ' + t.s); });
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
        m.sizes.filter(s => s.px < 24).forEach(s => bad.push(`1280x720 ${JSON.stringify(set)}: "${s.s}" is ${s.px.toFixed(1)} px as drawn (scale ${m.k.toFixed(3)})`));
        m.outsPx.filter(px => px < 24).forEach(px => bad.push(`1280x720: a readout is ${px} px`));
      }
    }
    eq(bad.slice(0, 12), [], `${w}x${h}: every text inside its view, none overlapping, for all ${states} states` + (bad.length > 12 ? ` (${bad.length} problems, first 12 shown)` : ''));
    const bottom = await page.evaluate(() => document.getElementById('stage').getBoundingClientRect().bottom);
    ok(bottom <= h + 1, `${w}x${h}: the stage is whole on screen (bottom ${Math.round(bottom)})`);
  }

  /* ── the worksheet: the blank year chart, four dates, the sentence frame; one page ── */
  {
    await page.setViewportSize({ width: 1280, height: 720 });
    eq(await page.evaluate(() => document.getElementById('printArea').parentNode === document.body), true, '#printArea is a direct child of <body>');
    for (const set of [{ day: 120, lat: -33, tilt: 30, place: 'mine' }, { day: 172, tilt: 23.44, place: 'arctic' }, { day: 172, tilt: 23.44, lat: 40, place: 'mine' }]) {
      await run(set);
      await page.click('#preview');
      await page.waitForSelector('.pk-preview-status', { timeout: 5000 });
      await page.waitForFunction(() => /^Page 1 of \d+$/.test(document.querySelector('.pk-preview-status').textContent), null, { timeout: 5000 });
      eq(await page.textContent('.pk-preview-status'), 'Page 1 of 1', `the worksheet preview is one page at ${JSON.stringify(set)}`);
      await page.click('.pk-preview-close');
      const sh = await page.evaluate(() => {
        const a = document.getElementById('printArea');
        return { title: a.querySelector('.sim-sheet-title').textContent, chart: a.querySelector('.st-sheet-chart text[font-weight="700"]').textContent,
          rows: [...a.querySelectorAll('.sim-sheet-data tbody tr')].map(tr => [...tr.cells].map(c => c.textContent)),
          cols: [...a.querySelectorAll('.sim-sheet-data thead th')].map(c => c.textContent), frame: [...a.querySelectorAll('.sim-sheet-h')].map(h => h.textContent),
          setup: [...a.querySelectorAll('.sim-sheet-setup td')].map(c => c.textContent), curves: a.querySelectorAll('polyline, path').length };
      });
      const latT = await page.evaluate(() => SeasonsModel.latText(window.st.lat()));
      eq(sh.chart, 'Hours of daylight through the year at ' + latT, 'the blank chart is for the chosen latitude');
      eq(sh.curves, 0, 'and is blank: no curve on it');
      eq(sh.rows, [['Mar 20', '', ''], ['Jun 21', '', ''], ['Sep 22', '', ''], ['Dec 21', '', '']], 'the table has the four dates to fill in');
      eq(sh.cols, ['Date', 'Noon Sun height (degrees)', 'Hours of daylight'], 'with the spec\'s three columns');
      ok(sh.frame.includes('The Sun\'s rays are ________ at the summer solstice (summer in your hemisphere) because ________.'), 'the sentence frame is on the sheet');
      eq(sh.setup[0].indexOf(latT), 0, 'the setup names the latitude');
    }
    /* on paper: the sheet alone, one page; the blank chart's words inside it, none overlapping */
    await page.emulateMedia({ media: 'print' });
    eq(await page.evaluate(() => [getComputedStyle(document.getElementById('printArea')).display, getComputedStyle(document.querySelector('main')).display]), ['block', 'none'], 'on paper: the worksheet alone');
    const pc = await page.evaluate(() => {
      const svgP = document.querySelector('#printArea .st-sheet-chart'), sr = svgP.getBoundingClientRect(), out = [];
      const ts = [...svgP.querySelectorAll('text')].map(t => ({ s: t.textContent, r: t.getBoundingClientRect() }));
      ts.forEach(t => { if (t.r.left < sr.left - 0.5 || t.r.right > sr.right + 0.5 || t.r.top < sr.top - 0.5 || t.r.bottom > sr.bottom + 0.5) out.push('outside the chart: ' + t.s); });
      for (let i = 0; i < ts.length; i++) for (let j = i + 1; j < ts.length; j++) {
        const a = ts[i].r, b = ts[j].r;
        if (a.left < b.right - 0.5 && a.right > b.left + 0.5 && a.top < b.bottom - 0.5 && a.bottom > b.top + 0.5) out.push('overlap: ' + ts[i].s + ' / ' + ts[j].s);
      }
      const pa = document.getElementById('printArea'), pr = pa.getBoundingClientRect();
      const walker = document.createTreeWalker(pa, NodeFilter.SHOW_TEXT);
      for (let n; (n = walker.nextNode());) {
        if (!n.textContent.trim() || n.parentElement.closest('svg')) continue;
        const range = document.createRange(); range.selectNodeContents(n);
        for (const r of range.getClientRects()) if (r.width && (r.left < pr.left - 0.5 || r.right > pr.right + 0.5)) { out.push('sheet text outside the page: ' + n.textContent.trim().slice(0, 30)); break; }
      }
      return out;
    });
    eq(pc, [], 'on paper: every word of the blank chart is inside it, none overlap, and every line of the sheet is on the page');
    eq(pdfPageCount(await page.pdf({ format: 'Letter' })), 1, 'Chromium prints the worksheet on one page, as the preview said');
    await page.emulateMedia({ media: 'screen' });
    await page.evaluate(() => { window.printed = 0; window.__print = window.print; window.print = () => { window.printed++; }; });
    await page.click('#print');
    eq(await page.evaluate(() => window.printed), 1, 'Print builds the worksheet and prints once');
    await page.evaluate(() => { window.print = window.__print; });
    await page.setViewportSize({ width: 1920, height: 1080 });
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

  /* ── share (WS23): a setup rides in ?sim=, round-trips, clamps, refuses junk, and stays shut under a question ── */
  const enc = async payload => page.evaluate(p => StateLink.encodeState(p), payload);
  await page.evaluate(() => localStorage.removeItem('gvb-a11y-prefs'));
  await page.goto(URL_PAGE);
  await settle(page, 300);
  await page.evaluate(() => window.st.setRun({ day: 300, tilt: 31.25, lat: -55, place: 'mine' }));
  const sent = await page.evaluate(() => window.simState.payload());
  eq(sent, { schema: 1, values: { day: 300, tilt: 31.25, lat: -55, place: 'mine' } }, 'the link carries the date, tilt, latitude and place');
  await page.click('#share');
  ok(await page.evaluate(() => !!document.querySelector('.share-sheet[role="dialog"]')), 'Share opens the share sheet');
  await page.keyboard.press('Escape');
  const sh = await prepPage(browser, BASE, { width: 1280, height: 720 });
  await sh.goto(URL_PAGE + '?sim=' + await enc(sent));
  await settle(sh, 300);
  eq(await sh.evaluate(() => { const s = window.st.state; return { day: s.day, tilt: s.tilt, lat: s.slider, place: s.place, run: window.loop.running }; }),
    { day: 300, tilt: 31.25, lat: -55, place: 'mine', run: false }, 'a fresh page opens the same setup, paused');
  eq(await sh.evaluate(() => [document.getElementById('shareNote').hidden, location.search]), [true, ''], 'and the parameter is consumed');
  await sh.goto(URL_PAGE + '?sim=' + await enc({ schema: 1, values: { day: 99999, tilt: -5, lat: 500, place: 'mars' } }));
  await settle(sh, 300);
  eq(await sh.evaluate(() => { const s = window.st.state; return { day: s.day, tilt: s.tilt, lat: s.slider, place: s.place }; }),
    { day: 365, tilt: 0, lat: 90, place: 'mine' }, 'out-of-range values are clamped and an unknown place falls back to my latitude');
  await sh.goto(URL_PAGE + '?sim=' + await enc({ schema: 1, values: { place: 'pole', tilt: 40 } }));
  await settle(sh, 300);
  eq(await sh.evaluate(() => [window.st.state.day, window.st.state.tilt, document.getElementById('shareNote').hidden]), [172, 23.44, false], 'a setup with no date is refused and the page says so');
  await sh.goto(URL_PAGE + '?sim=' + await enc({ schema: 2, values: { day: 10 } }));
  await settle(sh, 300);
  eq(await sh.evaluate(() => [window.st.state.day, document.getElementById('shareNote').hidden]), [172, false], 'another schema is refused');
  await sh.goto(URL_PAGE + '?sim=not-a-link');
  await settle(sh, 300);
  eq(await sh.evaluate(() => window.st.state.day), 172, 'a junk parameter changes nothing');
  eq(await sh.evaluate(() => Object.keys(localStorage)), [], 'sharing stores nothing');
  eq(sh.__errs, [], 'no page or console errors on the shared pages');
  await sh.close();
  /* with a question up the picture is veiled: Share stays shut and says why */
  await page.evaluate(() => { window.gate.show('pole'); });
  await page.click('#share');
  eq(await page.evaluate(() => [!!document.querySelector('.share-sheet[role="dialog"]'), document.getElementById('shareNote').hidden]), [false, false],
    'while a question is up Share opens nothing and the page says why');
  await page.evaluate(() => { window.gate.reveal(); });
  await page.click('#share');
  ok(await page.evaluate(() => !!document.querySelector('.share-sheet[role="dialog"]')), 'after the reveal Share opens again');
  await page.keyboard.press('Escape');
  await page.evaluate(() => { window.gate.close(); });
  /* the extra button does not push the toolbar or the page past the window at 360 px under any font */
  await page.setViewportSize({ width: 360, height: 740 });
  await settle(page, 200);
  ok(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth), 'no sideways scroll at 360 px with the Share button');
  await page.setViewportSize({ width: 1920, height: 1080 });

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
