// smoke-coord-battleship-games.mjs — 116 Coordinates Battleship: random full games (AI-322).
//
//   node Tools/coordinates-battleship/test/smoke-coord-battleship-games.mjs   (npm run test:coord-battleship-games)
//
// The AI-313 verifier played random games on every map at three screen sizes and found shot tags
// on each other, on the axis labels and outside the map: when no clear place was found, the page
// put the short form beside the crossing anyway. This suite plays many seeded games (every map,
// every grid step in turn, 2 to 4 teams, 10 to 40 shots walking round a few crossings, some fired
// at one crossing again) at 1920 x 1080, 1280 x 720 and 1024 x 768, off stage and on stage, and
// holds, for every game:
//   - no two pieces of text touch: axis labels, shot tags and the notes under the map;
//   - every shot tag is inside the map's frame, and none covers another crossing's marker;
//   - no leader line runs through another tag;
//   - every shot is named: its tag is on the map, or its crossing has a line in the notes;
//   - on stage every label, tag and note is at least 24 px and on the screen;
//   - nothing scrolls sideways, and there are no page errors.
// Then, on an empty board for each map and size: on stage the map takes at least 60% of the room
// the controls leave (70% is the target; HISTORY has each map's figure), and the full-screen
// button's words stay on one line.
// GAMES=n sets the games per map and size (default 3); SEED=n the seed (each game's own seed comes
// from it, its map, its size and its number, so ONLY_SIZE=1024 or ONLY_MAP=oceania replays the same
// games alone); a game with a failure prints its shots as REPRO.
// OLD_PAGE=<file> serves that file as the page (to show the suite fails on an older copy).
// Run it under both fonts (FONTCONFIG_FILE pointing at a DejaVu-only config is CI's). Exits 1 on any failure.
import fs from 'node:fs';
import { serve, launch, prepPage, settle } from '../../board-check/harness.mjs';

const PORT = 9495;
const BASE = `http://127.0.0.1:${PORT}`;
const URL_PAGE = BASE + '/Tools/116-coordinates-battleship.html';
const GAMES = Number(process.env.GAMES || 3);
const OLD = process.env.OLD_PAGE ? fs.readFileSync(process.env.OLD_PAGE, 'utf8') : null;
const MAPS = ['world', 'north-america', 'south-america', 'europe', 'asia', 'africa', 'oceania'];
const SIZES = [[1920, 1080], [1280, 720], [1024, 768]];

let passed = 0, failed = 0;
const ok = (cond, label) => {
  if (cond) { passed++; return true; }
  failed++; console.log('  FAIL ' + label); return false;
};

const SEED = Number(process.env.SEED || 20261212);
let seed = SEED;
const rnd = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;

async function open(browser, w, h) {
  const page = await prepPage(browser, BASE, { width: w, height: h });
  page.on('dialog', d => d.accept());
  page.__errs = [];
  page.on('pageerror', e => page.__errs.push(e.message));
  if (OLD) await page.route('**/116-coordinates-battleship.html', r => r.fulfill({ status: 200, contentType: 'text/html', body: OLD }));
  await page.goto(URL_PAGE);
  await page.waitForSelector('#board .cb-land');
  await settle(page, 200);
  return page;
}

/** Everything the checks need, read off the page as drawn. */
const measure = page => page.evaluate(() => {
  const svg = document.getElementById('board'), r = svg.getBoundingClientRect(), vb = svg.viewBox.baseVal;
  const scale = Math.min(r.width / vb.width, r.height / vb.height);
  const px = el => parseFloat(getComputedStyle(el).fontSize) * scale;
  const shown = el => el.getAttribute('display') !== 'none' && getComputedStyle(el).display !== 'none' && el.getBoundingClientRect().width > 0;
  const ov = (a, b) => a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1;
  const axis = [...svg.querySelectorAll('.cb-axis')].filter(shown);
  const tags = [...svg.querySelectorAll('.cb-tag')].filter(shown);
  const notes = [...svg.querySelectorAll('.cb-note')].filter(shown);
  const all = axis.concat(tags, notes), box = all.map(t => t.getBoundingClientRect());
  const touching = [];
  box.forEach((a, i) => box.forEach((b, j) => { if (j > i && ov(a, b)) touching.push(all[i].textContent + ' | ' + all[j].textContent); }));
  const fr = svg.querySelector('.cb-frame').getBoundingClientRect();
  const tagBox = tags.map(t => t.getBoundingClientRect());
  const outFrame = tags.filter((t, i) => { const b = tagBox[i]; return b.left < fr.left - 1 || b.right > fr.right + 1 || b.top < fr.top - 1 || b.bottom > fr.bottom + 1; }).map(t => t.textContent);
  const marks = [...svg.querySelectorAll('#shots circle:not(.cb-last)')].map(c => ({ at: c.parentNode.dataset.at, r: c.getBoundingClientRect() }));
  const overMark = [];
  tags.forEach((t, i) => marks.forEach(m => { if (m.at !== t.parentNode.dataset.at && ov(tagBox[i], m.r)) overMark.push(t.textContent + ' @ ' + m.at); }));
  // leader lines: sampled along their length, against every tag of another crossing
  const leadCross = [];
  const ctm = svg.getScreenCTM();
  svg.querySelectorAll('.cb-lead').forEach(l => {
    const at = l.parentNode.dataset.at;
    const p = (x, y) => { const q = svg.createSVGPoint(); q.x = x; q.y = y; return q.matrixTransform(ctm); };
    const a = p(+l.getAttribute('x1'), +l.getAttribute('y1')), b = p(+l.getAttribute('x2'), +l.getAttribute('y2'));
    tags.forEach((t, i) => {
      if (t.parentNode.dataset.at === at) return;
      const bb = tagBox[i];
      for (let k = 1; k < 20; k++) {
        const x = a.x + (b.x - a.x) * k / 20, y = a.y + (b.y - a.y) * k / 20;
        if (x > bb.left + 1 && x < bb.right - 1 && y > bb.top + 1 && y < bb.bottom - 1) { leadCross.push(t.textContent + ' @ ' + at); break; }
      }
    });
  });
  // every shot named: its tag on the map, or its crossing in the notes
  const fmt = k => { const [lat, lon] = k.split(',').map(Number);
    const la = lat === 0 ? '0°' : Math.abs(lat) + '° ' + (lat > 0 ? 'N' : 'S'), lo = lon === 0 || Math.abs(lon) === 180 ? Math.abs(lon) + '°' : Math.abs(lon) + '° ' + (lon > 0 ? 'E' : 'W');
    return la + ', ' + lo + ':'; };
  const noteText = notes.map(n => n.textContent);
  const unnamed = [...svg.querySelectorAll('#shots [data-shot]')].filter(g => {
    const t = g.querySelector('.cb-tag');
    if (shown(t)) return false;
    return !noteText.some(n => n.startsWith(fmt(g.dataset.at)) && n.includes(t.dataset.full));
  }).map(g => g.dataset.at);
  const offScreen = all.filter((t, i) => { const b = box[i]; return b.left < -1 || b.top < -1 || b.right > innerWidth + 1 || b.bottom > innerHeight + 1; })
    .map(t => { const b = t.getBoundingClientRect(); return t.textContent + ' [' + [b.left, b.top, b.right, b.bottom].map(Math.round).join(',') + ']'; });
  const sizes = all.map(px);
  return { touching, outFrame, overMark, leadCross, unnamed, offScreen, minPx: sizes.length ? Math.min(...sizes) : 99,
    ntags: tags.length, nnotes: notes.length ? notes.length - 1 : 0, nshots: svg.querySelectorAll('#shots [data-shot]').length,
    svg: [r.left, r.top, r.right, r.bottom].map(Math.round).join(',') + ' vb ' + [vb.x, vb.y, vb.width, vb.height].map(Math.round).join(','),
    sideways: document.documentElement.scrollWidth - document.documentElement.clientWidth };
});

const server = await serve(PORT);
const browser = await launch();
let games = 0, listedGames = 0;
try {
  for (const [w, h] of SIZES) {
    if (process.env.ONLY_SIZE && String(w) !== process.env.ONLY_SIZE) continue;
    const page = await open(browser, w, h);
    for (const map of MAPS) {
      if (process.env.ONLY_MAP && map !== process.env.ONLY_MAP) continue;
      for (let gi = 0; gi < GAMES; gi++) {
        seed = (SEED + w * 7 + h * 13 + MAPS.indexOf(map) * 1009 + gi * 100003) % 2147483648;
        const failedBefore = failed;
        // a stored game: map, step, teams, shots walking round the grid
        await page.selectOption('#mapSel', map);
        await settle(page, 300);
        const steps = await page.evaluate(() => [...document.querySelectorAll('#stepSel option')].map(o => o.value));
        await page.selectOption('#stepSel', steps[gi % steps.length]);
        await settle(page, 300);
        const teams = 2 + Math.floor(rnd() * 3);
        await page.selectOption('#teamCount', String(teams));
        await settle(page, 300);
        const grid = await page.evaluate(() => {
          const num = s => { const m = s.match(/(\d+)/); if (!m) return 0; let v = Number(m[1]); if (/[SW]/.test(s)) v = -v; return v; };
          const svg = document.getElementById('board');
          return { lats: [...svg.querySelectorAll('.cb-axis[data-edge="l"]')].map(t => num(t.textContent)),
            lons: [...svg.querySelectorAll('.cb-axis[data-edge="t"]')].map(t => num(t.textContent)) };
        });
        const n = 10 + Math.floor(rnd() * 31), shots = [];
        let ci = Math.floor(rnd() * grid.lats.length), cj = Math.floor(rnd() * grid.lons.length);
        for (let s = 0; s < n; s++) {
          const u = rnd();
          if (u < 0.25) { /* the same crossing again */ } else if (u < 0.85) {
            ci = Math.max(0, Math.min(grid.lats.length - 1, ci + Math.floor(rnd() * 3) - 1));
            cj = Math.max(0, Math.min(grid.lons.length - 1, cj + Math.floor(rnd() * 3) - 1));
          } else { ci = Math.floor(rnd() * grid.lats.length); cj = Math.floor(rnd() * grid.lons.length); }
          const rr = rnd();
          shots.push({ lat: grid.lats[ci], lon: grid.lons[cj], by: s % teams, at: (s + 1) % teams, result: rr < 0.45 ? 'hit' : rr < 0.9 ? 'miss' : null });
        }
        await page.evaluate(sh => { const g = window.Store.get('cb_game_v1', { default: null }); g.shots = sh; g.turn = 0; window.Store.set('cb_game_v1', g); }, shots);
        await page.reload();
        await page.waitForSelector('#board .cb-land');
        await settle(page, 250);
        const step = steps[gi % steps.length];
        const tag = `${map} ${step}° ${w}x${h} (${n} shots, ${teams} teams)`;
        games++;
        for (const stage of [false, true]) {
          if (stage) { await page.click('#fsBtn'); await settle(page, 450); }
          const where = tag + (stage ? ' on stage' : ' off stage');
          const m = await measure(page);
          ok(m.nshots === n, `${where}: all ${n} shots are drawn (${m.nshots})`);
          ok(!m.touching.length, `${where}: no two labels, tags or notes touch (${m.touching.slice(0, 4).join('; ')})`);
          ok(!m.outFrame.length, `${where}: every shot tag is inside the map (${m.outFrame.slice(0, 4).join(', ')})`);
          ok(!m.overMark.length, `${where}: no tag covers another crossing's shot (${m.overMark.slice(0, 4).join(', ')})`);
          ok(!m.leadCross.length, `${where}: no leader line runs through another tag (${m.leadCross.slice(0, 4).join(', ')})`);
          ok(!m.unnamed.length, `${where}: every shot is named on the map or in the notes (${m.unnamed.slice(0, 4).join(' ')})`);
          ok(m.sideways <= 0, `${where}: no sideways scroll (${m.sideways})`);
          if (stage) {
            ok(m.minPx >= 23.9, `${where}: every label, tag and note is at least 24 px (${m.minPx.toFixed(1)})`);
            ok(!m.offScreen.length, `${where}: every label, tag and note is on the screen (${m.offScreen.slice(0, 4).join('; ')}; svg ${m.svg})`);
            if (m.nnotes) listedGames++;
          }
        }
        await page.click('#fsBtn');
        await settle(page, 300);
        ok(!page.__errs.length, `${tag}: no page errors (${page.__errs.join('; ')})`);
        if (failed > failedBefore) console.log('  REPRO ' + JSON.stringify({ map, step, teams, w, h, shots }));
      }
    }
    // an empty board on each map: the map fills the room on stage, the button on one line
    for (const map of MAPS) {
      await page.selectOption('#mapSel', map);
      await settle(page, 300);
      await page.click('#fsBtn');
      await settle(page, 450);
      const f = await page.evaluate(() => {
        const fr = document.querySelector('#board .cb-frame').getBoundingClientRect(), box = document.querySelector('.cb-mapbox').getBoundingClientRect();
        const b = document.getElementById('fsBtn'), cs = getComputedStyle(b);
        const lines = Math.round((b.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom)) / parseFloat(cs.lineHeight === 'normal' ? parseFloat(cs.fontSize) * 1.2 : cs.lineHeight));
        const range = document.createRange(); range.selectNodeContents(b);
        return { fill: fr.width * fr.height / (box.width * box.height), frame: [Math.round(fr.width), Math.round(fr.height)], rects: [...range.getClientRects()].length, lines,
          text: b.textContent, onScreen: box.bottom <= innerHeight + 1 && box.right <= innerWidth + 1 };
      });
      const where = `${map} ${w}x${h} on stage, empty`;
      ok(f.fill >= 0.6, `${where}: the map takes at least 60% of the room the controls leave (${(f.fill * 100).toFixed(0)}%, ${f.frame.join('x')})`);
      ok(f.rects === 1, `${where}: "${f.text}" is on one line (${f.rects} line boxes)`);
      ok(f.onScreen, `${where}: the map's box is on the screen`);
      console.log(`  fill ${where}: ${(f.fill * 100).toFixed(0)}% (${f.frame.join('x')})`);
      await page.click('#fsBtn');
      await settle(page, 300);
    }
    await page.context().close();
  }
  console.log(`  ${games} games; on stage ${listedGames} needed the notes under the map`);
} catch (err) {
  failed++;
  console.log('  FAIL threw: ' + (err && err.stack || err));
} finally {
  await browser.close();
  server.close();
}
console.log(`smoke-coord-battleship-games: ${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
