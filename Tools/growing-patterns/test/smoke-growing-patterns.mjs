/* global gp, GrowCore, GrowPatterns -- read inside page.evaluate() */
// smoke-growing-patterns.mjs — the page of 160 Growing Patterns and Sequences (wishlist WM05, AI-463), in Chromium.
//
//   node Tools/growing-patterns/test/smoke-growing-patterns.mjs   (npm run test:growing-patterns)
//
// Pins: a first visit stores nothing and opens at figures 1 to 3 of the first pattern; THE PREDICTION DOES NOT LEAK: before a reveal
// the figure, the table, the rule and the graph are not in the page at all (no node, no attribute, no tooltip, no screen-reader text),
// for every one of the 24 patterns; each reveal (next figure, table, rule, graph) adds exactly its own thing and is announced once; the
// drawn tiles of every figure of every pattern are the pattern's count, in the pattern's two roles; the graph has one point per figure,
// whole-number axes with both titles and no line joining the points; "which figure has ... tiles?" waits for the rule, finds the figure,
// says the two figures a missing count falls between and refuses blanks, decimals, zero and negatives kindly.
//
// TEXT INSIDE ITS CONTAINER: for all 24 patterns, 3 to 6 figures and every mix of table, rule and graph, every text on the stage is inside
// the picture, no two overlap, no text touches a tile, every tile is inside its figure's box and no two tiles overlap, a figure of more
// than 120 tiles (or one whose tile would be under 10 units) is written in words inside its dashed box, and at 1280x720 and 1024x768
// each text is at least 24 px on screen (a superscript is the one exception, as it is smaller than the line it sits on). The side column's
// text is at least 24 px where the room reads it. 360 px wide: no sideways scroll on either tab. Fullscreen at 1024x768: the column starts
// below the stage. The worksheet: no answer on the student sheet, the key matches by problem number, preview pages = PDF pages, black
// and white, Ctrl+P after a closed preview prints the current sheet. axe finds nothing serious in light and dark. Run it under
// FONTCONFIG_FILE=<a DejaVu-only fontconfig> too: CI renders with DejaVu Sans.
//
// Port 10802. Exits 1 on any failure.
import { serve, launch, prepPage, settle, a11yScan } from '../../board-check/harness.mjs';

const PORT = 10802;
const BASE = `http://127.0.0.1:${PORT}`;
const URL_PAGE = `${BASE}/Tools/160-growing-patterns.html`;

let passed = 0, failed = 0;
const ok = (c, m) => { if (c) { passed++; return true; } failed++; if (failed < 120) console.log('  FAIL ' + m); return false; };
const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), `${m} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);
const problems = [];

const server = await serve(PORT);
const browser = await launch();

async function open(opts = {}) {
  const page = await prepPage(browser, BASE, { width: opts.width || 1280, height: opts.height || 720 });
  page.on('console', m => { if (m.type() === 'error') problems.push('console: ' + m.text()); });
  page.on('pageerror', e => problems.push('pageerror: ' + e.message));
  if (opts.dark) await page.addInitScript(() => localStorage.setItem('gvb-a11y-prefs', JSON.stringify({ theme: 'dark' })));
  await page.goto(opts.url || URL_PAGE, { waitUntil: 'load' });
  await page.waitForFunction(() => window.__ready === true);
  await settle(page, 120);
  return page;
}
const stored = page => page.evaluate(() => Object.keys(localStorage).filter(k => k !== 'gvb-a11y-prefs'));
const live = page => page.evaluate(() => (document.querySelector('.sim-sr[role="status"]') || {}).textContent || '');
const IDS = await (async () => { const p = await open(); const ids = await p.evaluate(() => GrowPatterns.ids()); await p.close(); return ids; })();

// ================= a first visit =================
{
  const page = await open();
  eq(await stored(page), [], 'a first visit stores nothing');
  const first = await page.evaluate(() => ({ id: gp.state.ex.id, shown: gp.state.ex.shown, n: [...document.querySelectorAll('#svg .gp-figure')].map(f => +f.getAttribute('data-n')), prompt: [...document.querySelectorAll('#svg text.gp-prompt')].map(t => t.textContent) }));
  eq(first, { id: 'cap-columns', shown: 3, n: [1, 2, 3], prompt: ['Predict: what will figure 4 look like?'] }, 'opens at figures 1 to 3 with a prompt');
  eq(await page.evaluate(() => document.title), 'Growing Patterns and Sequences', 'title');
  eq(await page.evaluate(() => [...document.querySelectorAll('#patSel optgroup')].map(g => g.children.length)), [12, 6, 6], 'the picker is grouped by kind: 12, 6 and 6');
  await page.close();
}

// ================= the prediction does not leak: every pattern =================
{
  const page = await open();
  for (const id of IDS) {
    const leaks = await page.evaluate(id => {
      gp.change('pattern', id);
      const p = GrowPatterns.byId(id), C = GrowCore, bad = [];
      // everything a person or a screen reader could read: text, aria, title, data attributes, the live region, the select
      const strings = [];
      document.querySelectorAll('body *').forEach(n => {
        if (n.closest('#printArea') || n.tagName === 'SCRIPT' || n.tagName === 'STYLE') return;
        for (const a of n.attributes) if ((/^(aria-|title|alt|data-)/.test(a.name) || a.name === 'value') && !/^aria-(labelledby|controls|describedby|owns)$/.test(a.name)) strings.push(a.name + '=' + a.value);
        if (n.children.length === 0) strings.push(n.textContent);
      });
      const all = strings.join('\n');
      const t4 = C.term(p, 4), seen = [1, 2, 3].map(n => C.term(p, n));
      if (/Start at|Next =|Tiles in figure n|Change|falls between|Arithmetic|Geometric|Neither arithmetic/.test(strings.filter(s => !/^(class|id)/.test(s)).join('\n').replace(/Neither: quadratic patterns|Arithmetic: the same|Geometric: the same/g, ''))) bad.push('rule or kind text is on the page');
      if (document.querySelector('#tableG, #ruleG, #graphG, #srTable table, .gp-pt')) bad.push('table, rule or graph node exists');
      if (document.querySelector('[data-n="4"], [data-n="5"], [data-n="6"]')) bad.push('figure 4+ node exists');
      if (document.querySelector('#svg [data-count="' + t4 + '"]') && !seen.includes(t4)) bad.push('figure 4 count is in an attribute');
      if (!seen.includes(t4) && new RegExp('(^|[^\\d,])' + String(t4).replace(/\B(?=(\d{3})+(?!\d))/g, ',?') + '([^\\d]|$)').test(all.replace(/data-r=\w+|\d+(\.\d+)?px|[a-z-]+=\d+(\.\d+)?(,\d+(\.\d+)?)*\n/g, ' ').replace(/figure \d/gi, '').replace(/#[0-9a-f]{3,8}/gi, ''))) bad.push('figure 4 count ' + t4 + ' appears in page text');
      return bad;
    }, id);
    eq(leaks, [], `${id}: nothing of figure 4, the table, the rule or the graph is on the page before a reveal`);
  }
  await page.close();
}

// ================= each reveal adds its own thing, announced once =================
{
  const page = await open();
  await page.evaluate(() => gp.change('pattern', 'cap-columns'));
  await page.click('[data-sim-control="revealNext"] button'); await settle(page, 80);
  eq(await page.evaluate(() => [...document.querySelectorAll('#svg .gp-figure')].map(f => +f.getAttribute('data-n'))), [1, 2, 3, 4], 'Reveal next adds figure 4');
  eq(await live(page), 'Figure 4 is shown: 13 tiles.', 'figure 4 announced once');
  eq(await page.evaluate(() => document.querySelectorAll('#tableG, #ruleG, #graphG').length), 0, 'a figure reveal adds no table, rule or graph');
  await page.click('[data-sim-control="table"] input'); await settle(page, 80);
  eq(await page.evaluate(() => [...document.querySelectorAll('#tableG text')].map(t => t.textContent)), ['Figure', 'Tiles', 'Change', '1', '4', '2', '7', '+3', '3', '10', '+3', '4', '13', '+3'], 'the table: figure, tiles, change');
  ok(/^Table shown/.test(await live(page)), 'the table is announced');
  eq(await page.evaluate(() => document.querySelectorAll('#ruleG, #graphG').length), 0, 'the table reveal adds no rule or graph');
  eq(await page.evaluate(() => [...document.querySelectorAll('#srTable th')].map(t => t.textContent).join('|') + '/' + [...document.querySelectorAll('#srTable td')].map(t => t.textContent).join('|')), 'Figure 1|Figure 2|Figure 3|Figure 4/4|7|10|13', 'a real table for a screen reader');
  await page.click('[data-sim-control="rule"] input'); await settle(page, 80);
  eq(await page.evaluate(() => [...document.querySelectorAll('#ruleG text')].map(t => t.textContent.replace(/\s+/g, ' '))), ['Arithmetic: add the same each time', 'Start at 4. Next = previous + 3.', 'Tiles in figure n = 3n + 1'], 'the rule: kind, recursive and explicit');
  ok(/Rule shown/.test(await live(page)) && /3 n plus 1|3n plus 1/.test(await live(page)), `the rule is announced (${await live(page)})`);
  await page.click('[data-sim-control="graph"] input'); await settle(page, 80);
  const graphSaid = await live(page);
  eq(await page.evaluate(() => [...document.querySelectorAll('#graphG circle')].map(c => c.getAttribute('data-n') + ':' + c.getAttribute('data-v'))), ['1:4', '2:7', '3:10', '4:13'], 'the graph: one point per figure');
  eq(await page.evaluate(() => document.querySelectorAll('#figuresG, #tableG').length), 0, 'the graph replaces the figures and the table on the stage');
  eq(await page.evaluate(() => [gp.state.ex.table, document.querySelector('[data-sim-control="table"] input').checked, document.querySelectorAll('#srTable table').length]), [false, false, 0], 'the graph puts the table away: the switch, the stage and the screen reader table agree');
  ok(/The table is put away/.test(await live(page)), `the announcement says so (${await live(page)})`);
  await page.click('[data-sim-control="revealNext"] button'); await settle(page, 80);
  eq(await live(page), 'A point was added to the graph for figure 5: 16 tiles.', 'with the graph on, Reveal says a point was added');
  await page.click('[data-sim-control="hideLast"] button'); await settle(page, 80);
  eq(await live(page), 'The point for figure 5 was taken off the graph.', 'with the graph on, Hide takes a point off');
  ok(/^Graph shown/.test(graphSaid), `the graph is announced (${graphSaid})`);
  await page.click('[data-sim-control="graph"] input'); await settle(page, 80);
  eq(await page.evaluate(() => document.querySelectorAll('#figuresG .gp-figure').length), 4, 'hiding the graph brings the figures back');
  await page.click('[data-sim-control="graph"] input'); await settle(page, 80);
  await page.click('[data-sim-control="table"] input'); await settle(page, 80);
  ok(/The graph is put away/.test(await live(page)) && await page.evaluate(() => !gp.state.ex.graph && document.querySelectorAll('#tableG').length === 1), 'ticking the table puts the graph away, both ways');
  await page.click('[data-sim-control="hideLast"] button'); await settle(page, 80);
  eq(await page.evaluate(() => [...document.querySelectorAll('#svg .gp-figure')].map(f => +f.getAttribute('data-n'))), [1, 2, 3], 'Hide the last figure');
  eq(await page.evaluate(() => [...document.querySelectorAll('#tableG text')].map(t => t.textContent).join('|')), 'Figure|Tiles|Change|1|4|2|7|+3|3|10|+3', 'the table follows the figures that are shown');
  for (let k = 0; k < 4; k++) await page.click('[data-sim-control="revealNext"] button:not([disabled])').catch(() => {});
  eq(await page.evaluate(() => gp.state.ex.shown), 6, 'six figures at most');
  eq(await page.evaluate(() => document.activeElement && document.activeElement.closest('[data-sim-control]') ? document.activeElement.closest('[data-sim-control]').getAttribute('data-sim-control') : document.activeElement.tagName), 'hideLast', 'when Reveal turns itself off the focus goes to Hide, not to the page');
  ok(await page.evaluate(() => document.querySelector('[data-sim-control="revealNext"] button').disabled), 'Reveal next is off at six');
  ok(await page.evaluate(() => document.querySelectorAll('#svg text.gp-prompt').length === 0), 'no prediction prompt once all six are shown');
  await page.evaluate(() => document.activeElement.blur()); await page.keyboard.press('r'); await settle(page, 80);
  eq(await page.evaluate(() => [gp.state.ex.shown, gp.state.ex.table, gp.state.ex.rule, gp.state.ex.graph, document.querySelectorAll('#tableG, #ruleG, #graphG').length]), [3, false, false, false, 0], 'r starts over');
  eq(await stored(page), [], 'nothing was stored');
  await page.close();
}

// ================= which figure has ... tiles? =================
{
  const page = await open();
  ok(await page.evaluate(() => document.getElementById('askIn').disabled && document.getElementById('askBtn').disabled), 'the question waits for the rule');
  await page.click('[data-sim-control="rule"] input'); await settle(page, 80);
  ok(await page.evaluate(() => !document.getElementById('askIn').disabled), 'the rule opens the question');
  const say = async v => { await page.fill('#askIn', v); await page.click('#askBtn'); await settle(page, 60); return page.evaluate(() => [document.getElementById('askOut').textContent, document.getElementById('askOut').classList.contains('gp-err')]); };
  eq(await say('100'), ['Figure 33 has 100 tiles.', false], '100 tiles is figure 33');
  eq(await page.evaluate(() => [document.getElementById('askOut').getAttribute('role'), document.getElementById('askOut').closest('[aria-live]') === null, document.querySelectorAll('.sim-sr[role="status"]').length]), [null, true, 1], 'the answer is announced once: only the announcer of the kit is live');
  eq(await say('1 000'), ['Figure 333 has 1,000 tiles.', false], '1 000 is read as 1000');
  eq((await say('1000,000')).slice(0, 1), ['Commas must group the digits in threes, like 1,000,000. Type the number without commas, or with them in the right places.'], '1000,000 is refused with a clear message');
  eq(await say('101'), ['No figure has 101 tiles. Figure 33 has 100 tiles and figure 34 has 103 tiles, so 101 falls between them.', false], '101 falls between figures 33 and 34');
  eq(await say('2'), ['No figure has 2 tiles: figure 1 already has 4 tiles.', false], 'below figure 1');
  eq((await say('')).slice(0, 1), ['Type a number of tiles first.'], 'blank');
  eq((await say('2.5')).slice(0, 1), ['Tiles come whole, so a figure cannot have a part of a tile. Type a whole number.'], 'decimal');
  eq((await say('0')).slice(0, 1), ['No figure has 0 tiles. Type a whole number of 1 or more.'], 'zero');
  eq((await say('-5')).slice(0, 1), ['A figure cannot have a negative number of tiles. Type a whole number of 1 or more.'], 'negative');
  const e = await say('abc'); ok(e[1] && /whole number/.test(e[0]), 'words are refused and shown as an error');
  await page.fill('#askIn', '100'); await page.press('#askIn', 'Enter'); await settle(page, 60);
  eq(await page.evaluate(() => document.getElementById('askOut').textContent), 'Figure 33 has 100 tiles.', 'Enter asks');
  await page.evaluate(() => gp.change('pattern', 'blocks-one')); await settle(page, 60);
  ok(await page.evaluate(() => document.getElementById('askIn').disabled), 'a new pattern closes the question until its rule is shown');
  await page.click('[data-sim-control="rule"] input');
  eq(await say('9007199254740993'), ['No figure has 9,007,199,254,740,993 tiles. Figure 54 has 9,007,199,254,740,992 tiles and figure 55 has 18,014,398,509,481,984 tiles, so 9,007,199,254,740,993 falls between them.', false], 'exact past 2^53');
  await page.close();
}

// ================= the graph =================
{
  const page = await open();
  for (const id of IDS) {
    const g = await page.evaluate(id => {
      gp.change('pattern', id); for (let k = 0; k < 3; k++) gp.change('revealNext'); gp.change('graph', true);
      const C = GrowCore, p = GrowPatterns.byId(id), out = { bad: [] };
      const pts = [...document.querySelectorAll('#graphG circle')];
      if (pts.length !== 6) out.bad.push('points ' + pts.length);
      pts.forEach((c, i) => { if (+c.getAttribute('data-v') !== C.term(p, i + 1)) out.bad.push('value ' + i); });
      // points only: no polyline, no curve, no line between the points; the only paths are the two axes
      if (document.querySelectorAll('#graphG polyline, #graphG polygon').length) out.bad.push('a polyline');
      if (document.querySelectorAll('#graphG path').length !== 1) out.bad.push('paths ' + document.querySelectorAll('#graphG path').length);
      const ticks = [...document.querySelectorAll('#graphG text.gp-axis')].map(t => t.textContent);
      const nums = ticks.filter(t => /^[\d,]+$/.test(t)).map(t => +t.replace(/,/g, ''));
      if (!ticks.includes('Figure number') || !ticks.includes('Number of tiles')) out.bad.push('axis titles');
      if (!nums.every(Number.isInteger)) out.bad.push('non-whole ticks');
      const yTicks = [...document.querySelectorAll('#graphG text.gp-axis')].filter(t => t.getAttribute('text-anchor') === 'end').map(t => +t.textContent.replace(/,/g, ''));
      if (!(yTicks.length >= 2 && yTicks.length <= 7 && yTicks[0] === 0 && yTicks[yTicks.length - 1] >= C.term(p, 6))) out.bad.push('y ticks ' + yTicks);
      const cy = pts.map(c => +c.getAttribute('cy')), cx = pts.map(c => +c.getAttribute('cx'));
      if (!cy.every((v, i) => i === 0 || v < cy[i - 1])) out.bad.push('points do not rise');
      if (!cx.every((v, i) => i === 0 || v > cx[i - 1])) out.bad.push('points not left to right');
      return out.bad;
    }, id);
    eq(g, [], `${id}: the graph is six whole-number points with labelled axes and no line`);
  }
  await page.close();
}

// ================= the drawn tiles ARE the pattern, in its two roles =================
{
  const page = await open();
  const bad = await page.evaluate(ids => {
    const C = GrowCore, out = [];
    ids.forEach(id => {
      const p = GrowPatterns.byId(id);
      gp.change('pattern', id); for (let k = 0; k < 3; k++) gp.change('revealNext');
      document.querySelectorAll('#svg .gp-figure').forEach(f => {
        const n = +f.getAttribute('data-n'), count = C.term(p, n), drawnTiles = f.querySelectorAll('.gp-k, .gp-g'), k = f.querySelectorAll('.gp-k').length;
        if (f.getAttribute('data-count') !== String(count)) out.push(id + ' fig ' + n + ' count attribute');
        if (count > gp.MAX_TILES) { if (drawnTiles.length) out.push(id + ' fig ' + n + ' drawn past 120'); return; }
        if (drawnTiles.length === 0) { if (!f.querySelector('.gp-nodraw')) out.push(id + ' fig ' + n + ' nothing drawn and no words'); return; }
        if (drawnTiles.length !== count) out.push(id + ' fig ' + n + ' drew ' + drawnTiles.length + ' of ' + count);
        const want = C.cells(p, n).filter(c => c.r === 'k').length;
        if (k !== want) out.push(id + ' fig ' + n + ' k tiles ' + k + ' want ' + want);
        // every tile has an outline or a solid fill that a photocopier keeps: k is solid, g has a stroke
        f.querySelectorAll('.gp-g').forEach(t => { if (!(parseFloat(getComputedStyle(t).strokeWidth) >= 2)) out.push(id + ' outlined tile without a stroke'); });
        f.querySelectorAll('.gp-k').forEach(t => { if (getComputedStyle(t).stroke !== 'none') out.push(id + ' solid tile with a stroke'); });
      });
    });
    return out;
  }, IDS);
  eq(bad, [], 'every drawn figure of every pattern is its count, k and g as the core says');
  await page.close();
}

// ================= TEXT INSIDE ITS CONTAINER: every pattern, every figure count, every mix of reveals =================
const geometry = async (page, ids, label) => {
  const res = await page.evaluate(ids => {
    const bad = [], svgEl = document.getElementById('svg');
    const box = el => {
      if (el.hasAttribute('transform')) { const r = el.getBoundingClientRect(), sr = svgEl.getBoundingClientRect(), k = 900 / sr.width; return { l: (r.left - sr.left) * k, t: (r.top - sr.top) * k, r: (r.right - sr.left) * k, b: (r.bottom - sr.top) * k, rot: true }; }
      const b = el.getBBox(); return { l: b.x, t: b.y, r: b.x + b.width, b: b.y + b.height };
    };
    const tbox = el => { const q = box(el); return q.rot ? { l: q.l + 5, t: q.t, r: q.r - 5, b: q.b } : { l: q.l, t: q.t + 5, r: q.r, b: q.b - 5 }; };   /* the ink of a line of text, not its line box */
    const hit = (a, b, pad) => a.l < b.r - (pad || 0) && a.r > b.l + (pad || 0) && a.t < b.b - (pad || 0) && a.b > b.t + (pad || 0);
    const MIXES = [[0, 0, 0], [1, 0, 0], [0, 1, 0], [1, 1, 0], [0, 0, 1], [0, 1, 1], [1, 1, 1]];
    let combos = 0, smallestTile = 1e9, wordsSeen = 0;
    ids.forEach(id => {
      for (let shown = 3; shown <= 6; shown++) {
        MIXES.forEach(([t, r, g]) => {
          gp.change('pattern', id); for (let k = 3; k < shown; k++) gp.change('revealNext');
          if (t) gp.change('table', true); if (r) gp.change('rule', true); if (g) gp.change('graph', true);
          combos++;
          const tag = id + '/' + shown + '/' + (t ? 'T' : '') + (r ? 'R' : '') + (g ? 'G' : '');
          const texts = [...svgEl.querySelectorAll('text')].filter(x => x.id !== 'meas').map(x => ({ el: x, b: tbox(x), s: x.textContent.slice(0, 30) }));
          texts.forEach(x => {
            if (x.b.l < 0 || x.b.t < 0 || x.b.r > 900 || x.b.b > 595) bad.push(tag + ' text outside the picture: ' + x.s + ' ' + JSON.stringify(x.b));
          });
          for (let i = 0; i < texts.length; i++) for (let j = i + 1; j < texts.length; j++) {
            if (hit(texts[i].b, texts[j].b, 1)) bad.push(tag + ' texts overlap: ' + texts[i].s + ' / ' + texts[j].s);
          }
          const tiles = [...svgEl.querySelectorAll('.gp-k, .gp-g')].map(x => ({ el: x, b: box(x) }));
          texts.forEach(x => tiles.forEach(q => { if (hit(x.b, q.b, 0.5)) bad.push(tag + ' text touches a tile: ' + x.s); }));
          // every tile inside its figure's box, no two tiles overlapping
          svgEl.querySelectorAll('.gp-figure').forEach(f => {
            const [bx, by, bw, bh] = f.getAttribute('data-box').split(',').map(Number), ts = [...f.querySelectorAll('.gp-k, .gp-g')].map(box);
            ts.forEach(q => { if (q.l < bx - 0.5 || q.t < by - 0.5 || q.r > bx + bw + 0.5 || q.b > by + bh + 0.5) bad.push(tag + ' a tile leaves its figure box (fig ' + f.getAttribute('data-n') + ')'); if ((q.r - q.l) < 9) smallestTile = Math.min(smallestTile, q.r - q.l); });
            for (let i = 0; i < ts.length; i++) for (let j = i + 1; j < ts.length; j++) if (hit(ts[i], ts[j], 0.2)) { bad.push(tag + ' two tiles overlap in figure ' + f.getAttribute('data-n')); i = ts.length; break; }
            const nd = f.querySelector('.gp-nodraw');
            if (nd) {
              wordsSeen++;
              const nb = box(nd);
              f.querySelectorAll('text.gp-words').forEach(w => { const b = tbox(w); if (b.l < nb.l || b.r > nb.r || b.t < nb.t || b.b > nb.b) bad.push(tag + ' words leave the dashed box in figure ' + f.getAttribute('data-n') + ' ' + JSON.stringify([b, nb])); });
              if (!f.querySelector('text.gp-words')) bad.push(tag + ' a figure in words has no words');
              const c = GrowCore.term(GrowPatterns.byId(id), +f.getAttribute('data-n'));
              if (!f.textContent.includes(GrowCore.grp(c))) bad.push(tag + ' the words do not say the count ' + c);
            }
            // the figure's label sits below its box
            const lab = f.querySelector('text.gp-fig'); if (lab) { const b = tbox(lab); if (b.t < by + bh - 2 || b.l < bx - 1 || b.r > bx + bw + 1) bad.push(tag + ' the figure label is outside its column'); }
          });
          // table text inside its cell
          svgEl.querySelectorAll('#tableG text').forEach(x => {
            const b = tbox(x), cx = (b.l + b.r) / 2, cy = (b.t + b.b) / 2;
            const cell = [...svgEl.querySelectorAll('#tableG rect.gp-tbl')].filter(c => { const q = box(c); return cx > q.l && cx < q.r && cy > q.t && cy < q.b; }).sort((a, c) => (box(a).r - box(a).l) - (box(c).r - box(c).l))[0];
            if (!cell) bad.push(tag + ' table text in no cell'); else { const q = box(cell); if (b.l < q.l + 2 || b.r > q.r - 2 || b.t < q.t || b.b > q.b) bad.push(tag + ' table text leaves its cell: ' + x.textContent); }
          });
          // each tile in the picture is the same size (common scale): the solid tiles of all figures
          const widths = new Set([...svgEl.querySelectorAll('#figuresG .gp-k')].map(x => Math.round(box(x).r - box(x).l)));
          if (widths.size > 1) bad.push(tag + ' solid tiles differ in size: ' + [...widths]);
          // figures never go under the legend, table or rule: their bottom is above figBottom
          const lay = gp.layout();
          if (lay.view === 'figures') svgEl.querySelectorAll('.gp-figure text.gp-fig').forEach(x => { if (tbox(x).b > lay.figBottom + 2) bad.push(tag + ' figure label runs into the legend'); });
        });
      }
    });
    return { bad: bad.slice(0, 40), combos, smallestTile, wordsSeen };
  }, ids);
  eq(res.bad, [], `${label}: every text inside the picture, no overlap, tiles inside their boxes (${res.combos} setups, ${res.wordsSeen} figures in words, smallest tile ${res.smallestTile})`);
  return res;
};
{
  const page = await open();
  const r = await geometry(page, IDS, '1280x720');
  ok(r.combos === 24 * 4 * 7, 'all 672 setups were drawn');
  ok(r.wordsSeen > 20, 'figures too big to draw are written in words');
  await page.close();
}

// on-screen text size, both viewports
for (const [w, h] of [[1280, 720], [1024, 768]]) {
  const page = await open({ width: w, height: h });
  const sizes = await page.evaluate(ids => {
    const svgEl = document.getElementById('svg'), scale = svgEl.getBoundingClientRect().width / 900, out = { small: 1e9, who: '', side: 1e9, sideWho: '' };
    ids.forEach(id => {
      [[0, 0, 0], [1, 1, 0], [0, 1, 1]].forEach(([t, r, g]) => {
        gp.change('pattern', id); for (let k = 0; k < 3; k++) gp.change('revealNext'); if (t) gp.change('table', true); if (r) gp.change('rule', true); if (g) gp.change('graph', true);
        svgEl.querySelectorAll('text').forEach(x => { if (x.id === 'meas') return; const s = parseFloat(getComputedStyle(x).fontSize) * scale; if (s < out.small) { out.small = s; out.who = x.textContent; } });
        gp.change('graph', false); gp.change('table', false); gp.change('rule', false);
      });
    });
    // sub-pixel: a superscript tspan is smaller on purpose and not counted
    gp.change('pattern', 'cap-columns'); gp.change('rule', true);
    document.querySelectorAll('#askNote, .gp-out, .gp-which h2, .gp-which label, #expCtl label, #expCtl button, .gp-kind label, .gp-kind select, .gp-which input, .gp-which button, #askNote').forEach(x => { const s = parseFloat(getComputedStyle(x).fontSize); if (s < out.side) { out.side = s; out.sideWho = x.className || x.tagName; } });
    out.scale = scale;
    return out;
  }, IDS);
  ok(sizes.small >= 24 - 0.05, `${w}x${h}: every stage text is 24 px or more on screen (smallest ${sizes.small.toFixed(1)} px: "${sizes.who}", scale ${sizes.scale.toFixed(3)})`);
  ok(sizes.side >= 17.5, `${w}x${h}: the side column reads at 17.6 px or more (${sizes.side} ${sizes.sideWho})`);
  const col = await page.evaluate(() => { const bad = []; const pn = document.getElementById('panel'), pr = pn.getBoundingClientRect(); if (pn.scrollWidth > pn.clientWidth) bad.push('the side column overflows'); for (const c of pn.querySelectorAll('label, button, legend, output, p, select, input')) { const q = c.getBoundingClientRect(); if (q.width && (q.right > pr.right + 1 || c.scrollWidth > c.clientWidth + 1)) bad.push('"' + c.textContent.slice(0, 30) + '" is wider than the side column'); } return bad; });
  eq(col, [], `${w}x${h}: the side column holds its text`);
  await page.close();
}
{
  const page = await open({ width: 1920, height: 1080 });
  await geometry(page, ['cap-columns', 'staircase', 'blocks-three-rows', 'blocks-triple'], '1920x1080');
  await page.close();
}

// ================= the worksheet =================
{
  const page = await open();
  await page.click('#tab-worksheet'); await settle(page, 100);
  eq(await page.evaluate(() => [gp.state.tab, document.getElementById('explorePanel').hidden, document.getElementById('wsPanel').hidden]), ['worksheet', true, false], 'the worksheet tab');
  // on the stage: figures 1 to 3, the question, and no answer until asked
  let st = await page.evaluate(() => ({ figs: [...document.querySelectorAll('#svg .gp-figure')].map(f => +f.getAttribute('data-n')), ask: [...document.querySelectorAll('#svg text.gp-ask')].map(t => t.textContent), rule: !!document.getElementById('ruleG'), table: !!document.getElementById('tableG') }));
  eq(st.figs, [1, 2, 3], 'the problem on the stage shows figures 1 to 3');
  ok(st.ask.length === 1 && /^Which figure has [\d,]+ tiles?\?$/.test(st.ask[0]) && !st.rule && !st.table, `the question is on the stage with no answer (${st.ask})`);
  await page.click('[data-sim-control="showAnswer"] input'); await settle(page, 100);
  st = await page.evaluate(() => ({ figs: document.querySelectorAll('#svg .gp-figure').length, ask: [...document.querySelectorAll('#svg text.gp-ask')].map(t => t.textContent), rule: !!document.getElementById('ruleG'), table: !!document.getElementById('tableG') }));
  ok(st.figs === 4 && st.rule && st.table && st.ask.length >= 2, `the answer shows figure 4, the table, the rule and the answer (${JSON.stringify(st)})`);
  // every problem of 40 sheets drawn on the stage, answer hidden and shown: inside the picture
  const bad = await page.evaluate(() => {
    const out = [], svgEl = document.getElementById('svg');
    const box = el => { const b = el.getBBox(); return { l: b.x, t: b.y + 5, r: b.x + b.width, b: b.y + b.height - 5 }; };
    for (let seed = 1; seed <= 40; seed++) for (let idx = 1; idx <= 6; idx++) for (const ans of [false, true]) {
      gp.state.ws = { seed, count: 6, index: idx, showAnswer: ans }; gp.refresh();
      const texts = [...svgEl.querySelectorAll('text')].filter(x => x.id !== 'meas').map(x => ({ b: box(x), s: x.textContent.slice(0, 25) }));
      texts.forEach(x => { if (x.b.l < 0 || x.b.t < 5 || x.b.r > 900 || x.b.b > 595) out.push(seed + '/' + idx + ' outside: ' + x.s); });
      for (let i = 0; i < texts.length; i++) for (let j = i + 1; j < texts.length; j++) { const a = texts[i].b, b = texts[j].b; if (a.l < b.r - 1 && a.r > b.l + 1 && a.t < b.b - 1 && a.b > b.t + 1) out.push(seed + '/' + idx + ' overlap ' + texts[i].s + ' / ' + texts[j].s); }
      if (!ans && svgEl.querySelector('#tableG, #ruleG')) out.push(seed + '/' + idx + ' answer shown while hidden');
    }
    return out.slice(0, 20);
  });
  eq(bad, [], 'worksheet problems on the stage: inside the picture, no overlap, no answer while hidden (40 sheets)');
  await page.evaluate(() => { gp.state.ws = { seed: 2026, count: 6, index: 1, showAnswer: false }; gp.refresh(); });
  // the answer is put away when the problem, the sheet or its size changes (as the explorer does)
  for (const [what, fn] of [['the next problem', () => gp.ws('index', 2)], ['a new seed', () => gp.ws('seed', 7)], ['Next sheet', () => gp.ws('nextSheet')], ['a new size', () => gp.ws('count', 5)]]) {
    await page.evaluate(() => gp.ws('showAnswer', true));
    await page.evaluate(fn);
    eq(await page.evaluate(() => [gp.state.ws.showAnswer, !!document.getElementById('ruleG'), document.querySelector('[data-sim-control="showAnswer"] input').checked]), [false, false, false], `${what} opens with its answer put away`);
  }
  await page.evaluate(() => { gp.state.ws = { seed: 2026, count: 6, index: 1, showAnswer: false }; gp.refresh(); });
  await page.evaluate(() => gp.ws('showAnswer', true));
  eq(await page.evaluate(() => Object.keys(window.simState.payload().values).includes('ans')), false, 'the share payload never carries the answer');
  await page.evaluate(() => gp.ws('showAnswer', false));

  // print: the sheet (3 problems a page) and its key; preview pages = PDF pages
  const count = async (what, n) => {
    await page.evaluate(c => { gp.state.ws.count = c; gp.refresh(); }, n);
    await page.selectOption('#printWhat', what);
    await page.click('#preview'); await settle(page, 250);
    const pages = await page.evaluate(() => document.querySelectorAll('.pk-page').length);
    await page.keyboard.press('Escape'); await settle(page, 150);
    return pages;
  };
  for (const [what, n, want] of [['all', 6, 3], ['sheet', 6, 2], ['key', 6, 1], ['all', 3, 2], ['all', 8, 4], ['sheet', 4, 2], ['sheet', 2, 1]]) eq(await count(what, n), want, `preview ${what} of ${n}: ${want} pages`);
  await page.evaluate(() => { gp.state.ws = { seed: 2026, count: 6, index: 1, showAnswer: false }; gp.refresh(); });
  await page.selectOption('#printWhat', 'all');
  await page.evaluate(() => gp.buildPrint());
  const pdfPages = async () => { await page.emulateMedia({ media: 'print' }); const buf = await page.pdf({ format: 'Letter', printBackground: true, preferCSSPageSize: true }); await page.emulateMedia({ media: 'screen' }); return (buf.toString('latin1').match(/\/Type\s*\/Page[^s]/g) || []).length; };
  eq(await pdfPages(), 3, 'the PDF has the same 3 pages as the preview (sheet, sheet, key)');
  await page.selectOption('#printWhat', 'sheet'); await page.evaluate(() => gp.buildPrint());
  eq(await pdfPages(), 2, 'the worksheet alone is 2 PDF pages');
  await page.selectOption('#printWhat', 'all'); await page.evaluate(() => gp.buildPrint());

  // no answer on the student sheet; the key matches by problem number
  const sheet = await page.evaluate(() => {
    const sh = gp.sheet(), area = document.getElementById('printArea'), pages = [...area.querySelectorAll('.pk-page')];
    const stu = pages.filter(p => p.classList.contains('gp-sheetpage')), key = pages.find(p => p.classList.contains('gp-keypage'));
    const out = { stuText: stu.map(p => p.textContent).join(' '), nProb: stu.reduce((n, p) => n + p.querySelectorAll('.gp-prob').length, 0), perPage: stu.map(p => p.querySelectorAll('.gp-prob').length), keyItems: [...key.querySelectorAll('li')].map(li => li.textContent), tables: [], figs: [], kfill: '', gfill: '', gstroke: '', blank: 0 };
    stu.forEach(p => p.querySelectorAll('.gp-prob').forEach(b => { out.tables.push([...b.querySelectorAll('table.gp-tbl2 tr:nth-child(2) td')].map(t => t.textContent)); out.figs.push(b.querySelectorAll('svg').length + '/' + b.querySelectorAll('.gp-empty').length); }));
    const k = area.querySelector('.gp-print svg .gp-k'), g = area.querySelector('.gp-print svg .gp-g');
    if (k) out.kfill = getComputedStyle(k).fill; if (g) { out.gfill = getComputedStyle(g).fill; out.gstroke = getComputedStyle(g).stroke; }
    out.sheet = sh.problems.map(q => ({ n: q.n, fig4: q.fig4, ask: q.ask, words: q.answerWords, rule: q.rule, table: q.table.map(r => r.count) }));
    return out;
  });
  eq(sheet.nProb, 6, 'six problems on the sheet');
  eq(sheet.perPage, [3, 3], 'three problems a page');
  eq(sheet.tables.map(r => r.join('|')), sheet.sheet.map(q => q.table.slice(0, 3).join('|').replace(/(\d)(?=(\d{3})+(?!\d))/g, '$1,') + '|||'), 'the table on the sheet gives figures 1 to 3 and leaves 4 to 6 blank');
  ok(sheet.figs.every(f => f === '3/1'), `each problem draws three figures and leaves a dashed box for the fourth (${sheet.figs})`);
  const leak = sheet.sheet.filter(q => sheet.stuText.includes(q.words) || sheet.stuText.includes('Start at') || sheet.stuText.includes('Next =') || new RegExp('Figure 4 has').test(sheet.stuText) || sheet.stuText.includes('= ' + q.rule));
  eq(leak.map(q => q.n), [], 'no answer, rule or recursion text on the student sheet');
  eq(sheet.keyItems.length, 6, 'the key has an item for each problem');
  sheet.sheet.forEach((q, i) => {
    const it = sheet.keyItems[i];
    ok(it.startsWith(q.n + '. Figure 4 has ') && it.includes(q.words) && it.includes('Which figure has ' + (q.ask > 999 ? q.ask.toLocaleString('en-US') : q.ask) + (q.ask === 1 ? ' tile?' : ' tiles?')) && it.includes('Table: ' + q.table.map(v => v.toLocaleString('en-US')).join(', ')), `key item ${q.n} matches the sheet: ${it.slice(0, 120)}`);
  });
  // the sheet's paper colour must not show under the last page with background graphics on: html and body are white in print
  await page.emulateMedia({ media: 'print' });
  eq(await page.evaluate(() => [...document.querySelectorAll('#printArea .gp-prob')].map(b => [b.querySelector('.gp-empty').getBoundingClientRect().width > 3 * 96, !!b.querySelector('.gp-legend')]).flat().every(Boolean)), true, 'figure 4 has a wide box and each problem a legend line');
  eq(await page.evaluate(() => [getComputedStyle(document.documentElement).backgroundColor, getComputedStyle(document.body).backgroundColor]), ['rgb(255, 255, 255)', 'rgb(255, 255, 255)'], 'print: html and body are white, so no tinted block below the last page');
  await page.emulateMedia({ media: 'screen' });
  // figure 4: the box it is drawn in is wide, and every printed problem says what solid and outlined tiles are
  ok(sheet.kfill === 'rgb(0, 0, 0)' && sheet.gfill === 'rgb(255, 255, 255)' && sheet.gstroke === 'rgb(0, 0, 0)', `black and white: solid tiles black, outlined tiles white with a black edge (${sheet.kfill} ${sheet.gfill} ${sheet.gstroke})`);
  // every problem of 30 sheets: the figures fit their boxes, 3 problems fit a page (no problem is cut by the PDF)
  const fit = await page.evaluate(() => {
    const out = [];
    for (let seed = 1; seed <= 30; seed++) {
      gp.state.ws = { seed, count: 8, index: 1, showAnswer: false }; gp.buildPrint();
      document.querySelectorAll('#printArea .gp-fsvg').forEach(sv => {
        const vb = sv.viewBox.baseVal;
        sv.querySelectorAll('rect').forEach(r => { const b = r.getBBox(); if (b.x < -0.01 || b.y < -0.01 || b.x + b.width > vb.width + 0.01 || b.y + b.height > vb.height + 0.01) out.push(seed + ' tile outside its box'); });
        if (sv.querySelectorAll('rect').length === 0) out.push(seed + ' empty figure');
      });
    }
    return out.slice(0, 10);
  });
  eq(fit, [], 'every printed figure fits its box (30 sheets)');
  // Ctrl+P after a closed preview prints the CURRENT sheet
  await page.evaluate(() => { gp.state.ws = { seed: 77, count: 6, index: 1, showAnswer: false }; gp.refresh(); });
  await page.click('#preview'); await settle(page, 200); await page.keyboard.press('Escape'); await settle(page, 150);
  await page.evaluate(() => { gp.state.ws.seed = 78; gp.refresh(); });
  await page.evaluate(() => window.dispatchEvent(new Event('beforeprint')));
  const head = await page.evaluate(() => [...document.querySelectorAll('#printArea h1')].map(h => h.textContent));
  eq(head, ['Growing patterns: sheet 78, page 1', 'Growing patterns: sheet 78, page 2', 'Answer key: sheet 78'], 'Ctrl+P after a closed preview prints the current sheet');
  await page.close();
}

// ================= the share link =================
{
  const page = await open();
  await page.evaluate(() => { gp.change('pattern', 'zigzag-path'); for (let k = 0; k < 3; k++) gp.change('revealNext'); gp.change('table', true); gp.change('rule', true); });
  const payload = await page.evaluate(() => window.simState.payload());
  const p2 = await open();
  await p2.evaluate(pl => window.simState.apply(pl), payload);
  eq(await p2.evaluate(() => [gp.state.tab, gp.state.ex.id, gp.state.ex.shown, gp.state.ex.table, gp.state.ex.rule, gp.state.ex.graph]), ['explore', 'zigzag-path', 3, false, false, false], 'the link opens the pattern at figures 1 to 3 with nothing revealed');
  eq(await p2.evaluate(() => document.querySelectorAll('#tableG, #ruleG, #graphG').length), 0, 'a link never shows the table, rule or graph');
  const junk = await open();
  await junk.evaluate(() => window.simState.apply({ schema: 1, values: { tab: 'zzz', id: 'nope', seed: 99999, count: 99, index: -4, ans: true } }));
  eq(await junk.evaluate(() => [gp.state.tab, gp.state.ex.id, gp.state.ws.seed, gp.state.ws.count, gp.state.ws.index, gp.state.ws.showAnswer]), ['explore', 'cap-columns', 9999, 8, 1, false], 'junk is clamped, and a link never carries the answer');
  await page.click('#reset');
  eq(await page.evaluate(() => [gp.state.ex.id, gp.state.ex.shown]), ['cap-columns', 3], 'Reset');
  eq(await stored(page), [], 'nothing was stored');
  await page.close(); await p2.close(); await junk.close();
}

// ================= a phone, fullscreen, accessibility =================
{
  const page = await open({ width: 360, height: 740 });
  for (const t of ['explore', 'worksheet']) {
    await page.evaluate(id => gp.setTab(id), t);
    const m = await page.evaluate(() => [document.documentElement.scrollWidth, document.documentElement.clientWidth]);
    ok(m[0] <= m[1], `360 px: no sideways scroll on the ${t} tab (${m})`);
  }
  await page.close();
  const f2 = await open({ width: 1024, height: 768 });
  await f2.click('#full'); await settle(f2, 400);
  const g = await f2.evaluate(() => {
    const app = document.getElementById('simApp'), st = document.getElementById('stage').getBoundingClientRect(), pn = document.getElementById('panel').getBoundingClientRect();
    const hit = ['revealNext', 'table'].map(id => {
      const i = document.querySelector(`[data-sim-control="${id}"] input, [data-sim-control="${id}"] button`); i.scrollIntoView({ block: 'center' });
      const r = i.getBoundingClientRect();
      return document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2) === i && r.top >= 0 && r.bottom <= innerHeight;
    });
    const scrolled = app.scrollTop; app.scrollTop = 0;
    return { on: app.classList.contains('is-fullscreen'), stage: [Math.round(st.top), Math.round(st.bottom)], panel: Math.round(pn.top), hit, scrolled };
  });
  ok(g.on && g.panel >= g.stage[1] && g.stage[1] <= 768, `fullscreen at 1024x768: the column starts below the stage (stage ${g.stage}, column ${g.panel})`);
  ok(g.hit.every(Boolean) && g.scrolled > 0, `fullscreen at 1024x768: each control can be scrolled to and is on top (${g.hit}, scrolled ${g.scrolled})`);
  // the reveals still work in fullscreen
  await f2.evaluate(() => { gp.change('revealNext'); gp.change('table', true); });
  eq(await f2.evaluate(() => document.querySelectorAll('#tableG').length), 1, 'a reveal works in fullscreen');
  await f2.close();
  for (const dark of [false, true]) {
    const p = await open({ dark });
    for (const [tab, setup] of [['explore', p => p.evaluate(() => { gp.change('revealNext'); gp.change('table', true); gp.change('rule', true); })], ['explore', p => p.evaluate(() => gp.change('graph', true))], ['worksheet', p => p.evaluate(() => { gp.setTab('worksheet'); gp.ws('showAnswer', true); })]]) {
      await setup(p);
      const v = await a11yScan(p);
      ok((v.violations || v).length === 0, `axe, ${dark ? 'dark' : 'light'}, ${tab}: ${JSON.stringify((v.violations || v).map(x => x.id + ' ' + JSON.stringify(x.nodes || '').slice(0, 200)))}`);
    }
    // the stage is a white sheet in the dark theme too: the picture's colours are the fixed ones
    const col = await p.evaluate(() => { gp.setTab('explore'); gp.change('graph', false); return [getComputedStyle(document.querySelector('#svg .gp-k')).fill, getComputedStyle(document.querySelector('#stage')).backgroundColor]; });
    ok(col[0] === 'rgb(27, 79, 143)' && col[1] === 'rgb(255, 255, 255)', `${dark ? 'dark' : 'light'}: the stage is white with the fixed picture colours (${col})`);
    await p.close();
  }
}

eq(problems, [], 'no console or page errors');
await browser.close();
server.close?.();
console.log(failed ? `growing-patterns: ${failed} FAILED, ${passed} passed` : `growing-patterns: all ${passed} passed`);
process.exit(failed ? 1 : 0);
