// smoke-atom-views.mjs — 143 Atom Builder's Table and Valence views in a real browser (wishlist WS15, AI-493).
//
//   node Tools/atom-builder/test/smoke-atom-views.mjs   (npm run test:atom-views)
//
// What it holds. THE BUILDER IS AS IT WAS with the new views unopened (its stage and column shown, the new stage and row
// hidden, one view button pressed; an old link, which has no view, opens it with the atom it carries). THE TABLE: 118
// tiles, each where the data puts it (checked against the page's own geometry), the two markers in group 3 of periods 6
// and 7, one tab stop, arrow keys moving over the table (and choosing), Home and End, names spoken once (the tile's
// aria-label, its texts hidden from a screen reader), a ring on the chosen one and "Build it" for 1 to 36 only, with the
// reason for the rest on the page. THE TRENDS: each of the five opens, its key lists the step labels, every tile's fill
// is the one the data gives, "no value" tiles wear their own pattern, the text on every tile has contrast 4.5:1 or more,
// and the sentence under it is the one the data holds. THE VALENCE VIEW: Z 1 to 20 in group columns, each cell with as many
// dots as its outer shell in ab-data.js, placed one on each side before any pair, helium a pair with "full at 2".
// THE LINK carries the view, the trend and the chosen element; the snapshot saves the table. FITS: at 1280x720, 1024x768
// and 1920x1080 every text of the table is inside its tile and clear of the others, a symbol is 24 px or more as drawn
// (1280x720 and 1024x768) and the two heading lines too; in fullscreen the stage and the control row are inside the window
// with nothing to scroll, before and after a trend and an element with the longest name. At 360 px wide the page does
// not scroll sideways (the table scrolls in its own box). A question that is open keeps the other views shut. axe clean in
// both themes. Run it again with FONTCONFIG_FILE pointing at a DejaVu-only fonts.conf (as CI renders).
// Exits 1 on any failure.
//
// Port 11531.
/* global AtomData, PeriodicTable -- the page's own globals, read inside page.evaluate() */
import { serve, launch, prepPage, settle, a11yScan } from '../../board-check/harness.mjs';

const PORT = 11531;
const BASE = `http://127.0.0.1:${PORT}`;
const URL_PAGE = BASE + '/Tools/143-atom-builder.html';

let passed = 0, failed = 0;
const ok = (cond, label) => {
  if (cond) { passed++; return true; }
  failed++; console.log('  FAIL ' + label); return false;
};
const eq = (a, b, label) => ok(JSON.stringify(a) === JSON.stringify(b), `${label} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);

const TRENDS = ['family', 'radius', 'en', 'ie', 'metallic'];

/* the page's own measurements, run inside it */
const MEASURE = () => {
  const out = { problems: [] };
  const view = window.abv.V.view;
  const svg = document.getElementById(view === 'valence' ? 'vsvg' : 'tsvg');
  const r = svg.getBoundingClientRect();
  const scale = Math.min(r.width / 1000, r.height / 600);   /* the picture keeps its shape inside its box */
  out.scale = scale;
  const px = el => parseFloat(getComputedStyle(el).fontSize) * scale;
  out.sizeSym = Math.min(...[...svg.querySelectorAll('.abt-sym')].map(px));
  out.sizeHead = Math.min(...[...svg.querySelectorAll('.abt-h')].map(px));
  const inside = (b, o, pad = 0) => b.x >= o.x - pad && b.y >= o.y - pad && b.x + b.width <= o.x + o.width + pad && b.y + b.height <= o.y + o.height + pad;
  /* where a text's ink is: measured with the canvas from its own font, anchored as the SVG anchors it (not the line box getBBox gives) */
  const cv = document.createElement('canvas').getContext('2d');
  const box = e => {
    if (e.tagName.toLowerCase() !== 'text') { const b = e.getBBox(); return { x: b.x, y: b.y, width: b.width, height: b.height }; }
    const cs = getComputedStyle(e);
    cv.font = `${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
    const m = cv.measureText(e.textContent), x = +e.getAttribute('x'), y = +e.getAttribute('y');
    const w = e.getComputedTextLength(), a = e.getAttribute('text-anchor');
    const x0 = a === 'middle' ? x - w / 2 : a === 'end' ? x - w : x;
    return { x: x0 - Math.min(0, m.actualBoundingBoxLeft), y: y - m.actualBoundingBoxAscent, width: Math.max(w, m.actualBoundingBoxRight), height: m.actualBoundingBoxAscent + m.actualBoundingBoxDescent };
  };
  const hit = (a, b) => a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;
  svg.querySelectorAll('.abt-tile').forEach(t => {
    const bb = box(t.querySelector('.abt-bg'));
    const texts = [...t.querySelectorAll('text')].filter(x => x.textContent);
    texts.forEach(x => { if (!inside(box(x), bb, 0.5)) out.problems.push(`tile ${t.dataset.z} text "${x.textContent}" outside its tile`); });
    for (let i = 0; i < texts.length; i++) for (let j = i + 1; j < texts.length; j++) if (hit(box(texts[i]), box(texts[j]))) out.problems.push(`tile ${t.dataset.z} "${texts[i].textContent}" overlaps "${texts[j].textContent}"`);
    t.querySelectorAll('.abv-dot').forEach(d => {
      const c = { x: +d.getAttribute('cx') - 6, y: +d.getAttribute('cy') - 6, width: 12, height: 12 };
      if (!inside(c, bb)) out.problems.push(`tile ${t.dataset.z} dot outside`);
      texts.forEach(x => { if (hit(c, box(x))) out.problems.push(`tile ${t.dataset.z} dot hits "${x.textContent}"`); });
    });
  });
  const loose = [...svg.querySelectorAll('text')].filter(x => !x.closest('.abt-tile') && x.textContent);
  loose.forEach(x => { const b = box(x); if (b.x < 0 || b.x + b.width > 1000 || b.y < 0 || b.y + b.height > 600) out.problems.push(`text "${x.textContent.slice(0, 20)}" outside the picture`); });
  for (let i = 0; i < loose.length; i++) for (let j = i + 1; j < loose.length; j++) if (hit(box(loose[i]), box(loose[j]))) out.problems.push(`"${loose[i].textContent.slice(0, 18)}" overlaps "${loose[j].textContent.slice(0, 18)}"`);
  const tiles = [...svg.querySelectorAll('.abt-tile .abt-bg')].map(box);
  loose.forEach(x => { tiles.forEach(t => { if (hit(box(x), t)) out.problems.push(`"${x.textContent.slice(0, 18)}" runs over a tile`); }); });
  /* the two markers and the two labels below the table keep room (3 px or more) from their box and from the tile beside them */
  svg.querySelectorAll('.abt-markbox').forEach(mb => {
    const b = box(mb);
    [...svg.querySelectorAll('.abt-mark, .abt-marksub')].forEach(x => {
      const tb = box(x);
      if (Math.abs(tb.y - b.y) < b.height && tb.x >= b.x - 1 && tb.x <= b.x + b.width && (tb.x < b.x + 3 || tb.x + tb.width > b.x + b.width - 3)) out.problems.push(`marker text "${x.textContent}" is within 3 px of its box (text ${Math.round(tb.x * 10) / 10}..${Math.round((tb.x + tb.width) * 10) / 10}, box ${Math.round(b.x * 10) / 10}..${Math.round((b.x + b.width) * 10) / 10}, font ${getComputedStyle(x).fontSize})`);
    });
  });
  svg.querySelectorAll('.abt-stub').forEach(x => {
    const tb = box(x), la = svg.querySelector('.abt-tile[data-z="57"] .abt-bg');
    if (la && tb.y < box(la).y + box(la).height && tb.y + tb.height > box(la).y && tb.x + tb.width > box(la).x - 6) out.problems.push(`label "${x.textContent}" is within 6 px of the first tile`);
  });
  /* the dots note in period 1's gap: every line whole inside the gap's own box (row 1, columns 2 to 7), measured by its own ink */
  svg.querySelectorAll('.abt-note').forEach(x => {
    const b = box(x);
    if (b.x < 52 + 118 || b.x + b.width > 52 + 7 * 118 || b.y < 124 || b.y + b.height > 124 + 112 - 2) out.problems.push(`the note line "${x.textContent.slice(0, 20)}" is not whole inside its gap (${Math.round(b.x)},${Math.round(b.y)} ${Math.round(b.width)}x${Math.round(b.height)})`);
  });
  /* the chosen tile's ring covers no text of the tile */
  const ring = svg.querySelector('.abt-ring');
  if (ring && ring.getAttribute('visibility') === 'visible') {
    const rx = +ring.getAttribute('x') + 1.75, ry = +ring.getAttribute('y') + 1.75, rw = +ring.getAttribute('width') - 3.5, rh = +ring.getAttribute('height') - 3.5;
    svg.querySelectorAll('.abt-tile').forEach(g => {
      const bb = box(g.querySelector('.abt-bg'));
      if (Math.abs(bb.x - (+ring.getAttribute('x') + 1)) > 0.6 || Math.abs(bb.y - (+ring.getAttribute('y') + 1)) > 0.6) return;
      g.querySelectorAll('text').forEach(x => { if (!x.textContent) return; const tb = box(x); if (tb.x < rx || tb.y < ry || tb.x + tb.width > rx + rw || tb.y + tb.height > ry + rh) out.problems.push(`the ring covers "${x.textContent}"`); });
    });
  }
  return out;
};
const FITS = () => {
  const app = document.getElementById('simApp'), vh = innerHeight, vw = innerWidth;
  const q = id => document.getElementById(id).getBoundingClientRect();
  const st = q('tstage'), pn = q('tpanel');
  return { fits: st.top >= -0.5 && st.bottom <= vh + 0.5 && pn.bottom <= vh + 0.5 && st.right <= vw + 0.5 && pn.right <= vw + 0.5 && app.scrollHeight <= app.clientHeight + 1 && app.scrollWidth <= app.clientWidth + 1,
    stage: [st.left, st.top, st.right, st.bottom].map(Math.round), panel: [pn.left, pn.top, pn.right, pn.bottom].map(Math.round), win: [vw, vh], scroll: [app.scrollWidth, app.clientWidth, app.scrollHeight, app.clientHeight] };
};

const server = await serve(PORT);
const browser = await launch();
try {
  const page = await prepPage(browser, BASE, { width: 1920, height: 1080 });
  await page.goto(URL_PAGE);
  await settle(page, 300);
  const view = v => page.evaluate(x => window.abv.setView(x), v);
  const trend = t => page.evaluate(x => window.abv.setTrend(x, true), t);
  const choose = z => page.evaluate(x => window.abv.choose(x, false), z);
  const V = () => page.evaluate(() => JSON.parse(JSON.stringify(window.abv.V)));
  const vis = sel => page.evaluate(s => { const e = document.querySelector(s); return !!e && !e.hidden && e.getClientRects().length > 0; }, sel);
  const text = sel => page.textContent(sel);

  /* ── the Builder is as it was, with the new views unopened ── */
  eq(await V(), { view: 'builder', trend: 'family', sel: 6 }, 'opens in the Builder');
  ok(await vis('#stage') && await vis('#panel') && !await vis('#tstage') && !await vis('#tpanel') && !await vis('#tAbout'), 'the Builder shows its stage and column; the table stage, row and sources are hidden');
  eq(await page.evaluate(() => document.querySelectorAll('#table .ab-tile').length), 36, 'the Builder still has its 36 tiles');
  eq(await page.evaluate(() => { const a = window.ab.atom; return [a.p, a.n, a.e]; }), [6, 6, 6], 'carbon-12 at the start');
  ok(await vis('#ask') && await vis('#preset'), 'Predict and Start from are there');
  eq(await page.evaluate(() => [...document.querySelectorAll('#viewsHead button')].map(b => b.textContent + ':' + b.getAttribute('aria-pressed'))), ['Builder:true', 'Table:false', 'Valence:false'], 'the header has the three views, Builder pressed');
  ok(await page.evaluate(() => window.live !== undefined && window.ab && !window.ab.atom.view), 'the atom itself holds no view');
  eq(await page.evaluate(() => Object.keys(window.simState.payload().values)), ['p', 'n', 'e', 'shells', 'highlight'], 'the Builder\'s own link holds what it always did');
  /* an old link, with no view in it, opens the Builder with its atom */
  const oldOk = await page.evaluate(() => window.simState.apply({ schema: 1, values: { p: 11, n: 12, e: 10, shells: true, highlight: 'alkali' } }));
  ok(oldOk, 'an old link is accepted');
  eq(await V(), { view: 'builder', trend: 'family', sel: 6 }, 'an old link opens the Builder');
  eq(await page.evaluate(() => { const a = window.ab.atom; return [a.p, a.n, a.e, a.highlight]; }), [11, 12, 10, 'alkali'], 'with the atom and the highlight it carried');
  await page.evaluate(() => window.ab.setAtom({ p: 6, n: 6, e: 6 }, '', true));

  /* ── the Table ── */
  await view('table'); await settle(page, 200);
  ok(await vis('#tstage') && await vis('#tsvg') && !await vis('#vsvg') && !await vis('#stage') && !await vis('#panel') && await vis('#tpanel') && await vis('#tAbout'), 'Table shows its stage, row and sources; the Builder is hidden');
  ok(!await vis('#ask') && !await vis('#preset'), 'Predict and Start from give way in the Table');
  eq(await page.evaluate(() => document.querySelectorAll('#tsvg .abt-tile').length), 118, '118 tiles');
  const places = await page.evaluate(() => {
    const bad = [];
    document.querySelectorAll('#tsvg .abt-tile').forEach(t => {
      const z = +t.dataset.z, e = PeriodicTable.byZ(z), b = t.querySelector('.abt-bg');
      const x = +b.getAttribute('x'), y = +b.getAttribute('y');
      if (x !== window.abv.tcol(e.col) || y !== window.abv.trow(e.row)) bad.push(z);
    });
    return bad;
  });
  eq(places, [], 'every tile where its row and column put it');
  const spread = await page.evaluate(() => {
    const ys = {}; document.querySelectorAll('#tsvg .abt-tile .abt-bg').forEach(b => { const y = b.getAttribute('y'); ys[y] = (ys[y] || 0) + 1; });
    return Object.keys(ys).map(Number).sort((a, b) => a - b).map(y => ys[y]);
  });
  eq(spread, [2, 8, 8, 18, 18, 17, 17, 15, 15], 'nine rows of 2, 8, 8, 18, 18, 17, 17, 15, 15');
  eq(await page.evaluate(() => document.querySelectorAll('#tsvg .abt-markbox').length), 2, 'two markers in the gap of group 3');
  eq(await page.evaluate(() => [...document.querySelectorAll('#tsvg .abt-mark')].map(t => t.textContent)), ['57–71', '89–103'], 'markers read 57-71 and 89-103');
  /* names once: the tile's label, its texts hidden */
  const labels = await page.evaluate(() => [...document.querySelectorAll('#tsvg .abt-tile')].map(t => t.getAttribute('aria-label')));
  eq(labels[25], 'Iron, 26, transition metal', 'Iron is spoken as "Iron, 26, transition metal"');
  ok(labels.every(l => /^[A-Z][a-z]+, \d+, [a-z -]+$/.test(l)), 'every label is name, number, family');
  ok(await page.evaluate(() => [...document.querySelectorAll('#tsvg .abt-tile text')].every(t => t.getAttribute('aria-hidden') === 'true')), 'the texts inside a tile are hidden from a screen reader (the name is said once)');
  eq(await page.evaluate(() => document.querySelectorAll('#tsvg .abt-tile[tabindex="0"]').length), 1, 'one tab stop');
  eq(await page.evaluate(() => +document.querySelector('#tsvg .abt-tile[tabindex="0"]').dataset.z), 6, 'it is the chosen element, carbon');
  /* keys */
  await choose(26);
  await page.focus('#tsvg .abt-tile[data-z="26"]');
  const key = async k => { await page.keyboard.press(k); return page.evaluate(() => +document.activeElement.dataset.z); };
  eq(await key('ArrowRight'), 27, 'Right from iron is cobalt');
  eq(await key('ArrowLeft'), 26, 'Left is iron again');
  eq(await key('ArrowDown'), 44, 'Down from iron is ruthenium');
  eq(await key('ArrowUp'), 26, 'Up is iron');
  eq(await key('Home'), 19, 'Home is the first of the row, potassium');
  eq(await key('End'), 36, 'End is the last, krypton');
  eq((await V()).sel, 36, 'arrow keys choose');
  await page.focus('#tsvg .abt-tile[data-z="56"]');
  eq(await key('ArrowDown'), 88, 'Down from barium is radium');
  eq(await key('ArrowDown'), 57, 'Down from radium is lanthanum');
  eq(await key('ArrowUp'), 88, 'Up from lanthanum is radium');
  await page.focus('#tsvg .abt-tile[data-z="71"]');
  eq(await key('ArrowDown'), 103, 'Down from lutetium is lawrencium');
  eq(await key('ArrowRight'), 103, 'nothing to the right of lawrencium: stays');
  eq(await page.evaluate(() => document.querySelectorAll('#tsvg .abt-tile[tabindex="0"]').length), 1, 'still one tab stop');
  eq(await page.evaluate(() => getComputedStyle(document.querySelector('#tsvg .abt-tile[data-z="103"] .abt-focus')).stroke !== 'rgba(0, 0, 0, 0)'), true, 'the focus ring shows');
  eq(await page.evaluate(() => { const r = document.getElementById('tring'), b = document.querySelector('#tsvg .abt-tile[data-z="103"] .abt-bg'); return [r.getAttribute('visibility'), +r.getAttribute('x') + 1 === +b.getAttribute('x'), +r.getAttribute('y') + 1 === +b.getAttribute('y')]; }), ['visible', true, true], 'the chosen tile is ringed, the ring just outside it');
  eq(await page.evaluate(() => document.querySelectorAll('#tsvg .abt-ring').length), 1, 'one ring');
  ok(/Lawrencium, 103/.test(await text('#tHead1')), 'the heading names it');
  ok(/\[266\]/.test(await text('#tHead2')) && /longest-lived/.test(await text('#tHead2')), 'and says what the bracketed mass is');
  /* click */
  await page.click('#tsvg .abt-tile[data-z="79"]');
  eq((await V()).sel, 79, 'a click chooses gold');
  /* Build it */
  await choose(26);
  ok(await page.evaluate(() => !document.getElementById('buildIt').disabled), 'Build it is on for iron');
  await choose(37);
  ok(await page.evaluate(() => document.getElementById('buildIt').disabled), 'Build it is off for rubidium');
  eq(await text('#buildWhy'), 'The Builder stops at krypton (36).', 'and the page says why, with no shell count');
  await choose(118);
  ok(await page.evaluate(() => document.getElementById('buildIt').disabled), 'off for oganesson too');
  await choose(26);
  await page.click('#buildIt'); await settle(page, 200);
  eq(await V().then(v => v.view), 'builder', 'Build it goes to the Builder');
  eq(await page.evaluate(() => { const a = window.ab.atom; return [a.p, a.n, a.e]; }), [26, 30, 26], 'with iron-56, neutral');
  /* hotkeys */
  await page.evaluate(() => document.activeElement && document.activeElement.blur());
  await page.keyboard.press('t'); await settle(page, 150);
  eq((await V()).view, 'table', 'T opens the Table');
  await page.keyboard.press('v'); await settle(page, 150);
  eq((await V()).view, 'valence', 'V opens Valence');
  await page.keyboard.press('b'); await settle(page, 150);
  eq((await V()).view, 'builder', 'B returns to the Builder');
  eq(await page.evaluate(() => { const a = window.ab.atom; return [a.p, a.n, a.e]; }), [26, 30, 26], 'the atom is still iron');
  await page.keyboard.press('r'); await settle(page, 100);
  eq(await page.evaluate(() => { const a = window.ab.atom; return [a.p, a.n, a.e]; }), [6, 6, 6], 'R still resets in the Builder');

  /* ── the trends ── */
  await view('table'); await settle(page, 150);
  eq(await page.evaluate(() => [...document.querySelectorAll('#trendSel option')].map(o => o.value)), TRENDS, 'five ways to colour');
  for (const tr of TRENDS) {
    await page.selectOption('#trendSel', tr); await settle(page, 150);
    eq((await V()).trend, tr, tr + ': chosen');
    const info = await page.evaluate(() => {
      const P = PeriodicTable, t = window.abv.V.trend, bad = [], worst = [99];
      const rgb = s => s.match(/\d+(\.\d+)?/g).slice(0, 3).map(Number);
      const lum = c => { const a = c.map(v => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }); return 0.2126 * a[0] + 0.7152 * a[1] + 0.0722 * a[2]; };
      const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
      document.querySelectorAll('#tsvg .abt-tile').forEach(g => {
        const e = P.byZ(+g.dataset.z), bg = getComputedStyle(g.querySelector('.abt-bg')).fill, tx = getComputedStyle(g.querySelector('.abt-sym')).fill;
        if (rgb(bg).join() !== hex(P.fillFor(e, t)).join()) bad.push('fill ' + e.z);
        const a = lum(rgb(bg)), b = lum(rgb(tx)), c = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
        worst[0] = Math.min(worst[0], c);
        const hatch = g.querySelector('.abt-hatch').getAttribute('fill');
        const v = P.valueOf(e, t);
        if (t !== 'family' && v === null && hatch !== 'url(#abt-unknown)') bad.push('no-value pattern ' + e.z);
        if ((t === 'radius' || t === 'en' || t === 'ie') && v !== null && hatch !== 'none') bad.push('hatch on a value ' + e.z);
        if (t === 'family' && hatch !== 'url(#abt-' + e.family + ')') bad.push('family pattern ' + e.z);
        const shown = g.querySelector('.abt-val').textContent;
        const want = t === 'family' ? P.massShort(e) : t === 'metallic' ? '' : v === null ? '—' : P.formatValue(t, v);
        if (shown !== want) bad.push('value text ' + e.z + ' ' + shown + ' vs ' + want);
        if (g.getAttribute('aria-label') !== P.spoken(e, t)) bad.push('label ' + e.z);
      });
      const keyTexts = [...document.querySelectorAll('#tkey text')].map(x => x.textContent);
      return { bad, worst: worst[0], keyTexts, note: document.getElementById('vNote').textContent, head2: document.getElementById('tHead2').textContent, patterns: new Set([...document.querySelectorAll('#tsvg pattern')].map(p => p.id)).size };
    });
    eq(info.bad, [], tr + ': every tile\'s fill, pattern, value and label are the data\'s');
    ok(info.worst >= 4.5, tr + ': text on every tile 4.5:1 or more (worst ' + info.worst.toFixed(2) + ')');
    const exp = await page.evaluate(t => { const P = PeriodicTable, tr = P.trend(t); return tr.kind === 'family' ? P.FAMILIES.map(f => f.name) : tr.kind === 'number' ? tr.labels.concat(['no value']) : tr.cats.concat(['no value']); }, tr);
    ok(exp.every(l => info.keyTexts.some(k => k.indexOf(l) === 0 || k === l)), tr + ': the key lists ' + exp.length + ' entries');
    ok(info.keyTexts.length === (tr === 'family' ? 11 : 1 + exp.length), tr + ': and nothing else (' + info.keyTexts.length + ' texts)');
    eq(info.note, await page.evaluate(t => PeriodicTable.SHORT[t], tr), tr + ': the short sentence under the table');
    eq(await text('#tFull'), await page.evaluate(t => PeriodicTable.SENTENCES[t], tr), tr + ': the whole sentence on the page');
    if (tr !== 'family') ok(info.patterns >= 13, tr + ': patterns are defined');
  }
  /* the chosen value, large, in the second heading line */
  await trend('en'); await choose(26);
  eq(await text('#tHead2'), 'Electronegativity: 1.83', 'en: Iron\'s value in the heading');
  await choose(2); eq(await text('#tHead2'), 'Electronegativity: no value', 'en: helium has no value, said');
  await trend('ie'); await choose(26); eq(await text('#tHead2'), 'First ionization energy: 762 kJ/mol', 'ie: iron');
  await choose(59); ok(/NIST estimate/.test(await text('#tHead2')), 'ie: praseodymium says it is an estimate');
  await trend('radius'); await choose(26); eq(await text('#tHead2'), 'Covalent radius: 132 pm', 'radius: iron');
  await trend('metallic'); await choose(26); eq(await text('#tHead2'), 'Class: metal', 'metallic: iron');
  await choose(118); eq(await text('#tHead2'), 'Class: not known', 'metallic: oganesson is not known');
  eq(await page.evaluate(() => document.querySelector('#tsvg .abt-tile[data-z="118"]').getAttribute('aria-label')), 'Oganesson, 118, family not known, no class known', 'and it is spoken so');
  await trend('family'); await choose(26);
  /* the values on the page are the data: every tile's text for en, ie, radius */
  /* no ask/reveal in the other views */
  /* ── the link carries the view, the trend and the chosen element ── */
  await trend('ie'); await choose(79);
  const pay = await page.evaluate(() => window.simState.payload());
  eq([pay.values.view, pay.values.trend, pay.values.sel], ['table', 'ie', 79], 'the link holds view, trend and element');
  const enc = await page.evaluate(p => StateLink.encodeState(p), pay);
  const p2 = await prepPage(browser, BASE, { width: 1280, height: 720 });
  await p2.goto(URL_PAGE + '?sim=' + encodeURIComponent(enc)); await settle(p2, 400);
  eq(await p2.evaluate(() => JSON.parse(JSON.stringify(window.abv.V))), { view: 'table', trend: 'ie', sel: 79 }, 'a new link opens the Table with that trend and element');
  ok(await p2.evaluate(() => !document.getElementById('tsvg').hidden && document.getElementById('tHead2').textContent === 'First ionization energy: 890 kJ/mol'), 'and draws it (gold, 890)');
  const bad = await p2.evaluate(() => window.simState.apply({ schema: 1, values: { p: 6, n: 6, e: 6, view: 'nope', trend: 'x', sel: 500 } }));
  ok(bad, 'junk view, trend and element are clamped, not refused');
  eq(await p2.evaluate(() => JSON.parse(JSON.stringify(window.abv.V))), { view: 'builder', trend: 'family', sel: 6 }, 'to the Builder, family, carbon');
  eq(p2.__errs, [], 'no errors from a link');
  await p2.close();
  /* the snapshot */
  await view('table');
  const [dl] = await Promise.all([page.waitForEvent('download', { timeout: 15000 }), page.click('#shot')]);
  ok(/^periodic-table-table-gold\.png$/.test(dl.suggestedFilename()), 'the snapshot of the Table is named ' + dl.suggestedFilename());

  /* ── Valence ── */
  await view('valence'); await settle(page, 200);
  ok(await vis('#vsvg') && !await vis('#tsvg') && await vis('#tpanel') && !await vis('#trendSel'), 'Valence shows its picture; no colouring choice');
  eq(await page.evaluate(() => document.querySelectorAll('#vsvg .abt-tile').length), 20, '20 cells');
  const val = await page.evaluate(() => {
    const out = { counts: [], shells: [], sides: [], pos: [], words: [] };
    document.querySelectorAll('#vsvg .abt-tile').forEach(g => {
      const z = +g.dataset.z, e = AtomData.byZ(z), s = e.shells[e.shells.length - 1];
      const dots = [...g.querySelectorAll('.abv-dot')];
      out.counts.push(dots.length); out.shells.push(s);
      const bg = g.querySelector('.abt-bg'), cellCx = +bg.getAttribute('x') + (+bg.getAttribute('width')) / 2;
      const cy = +bg.getAttribute('y') + (+bg.getAttribute('height')) / 2 + 2;
      const sides = [0, 0, 0, 0];
      dots.forEach(d => { const dx = +d.getAttribute('cx') - cellCx, dy = +d.getAttribute('cy') - cy; if (Math.abs(dy) > Math.abs(dx)) sides[dy < 0 ? 0 : 2]++; else sides[dx > 0 ? 1 : 3]++; });
      out.sides.push(sides);
      const col = { 1: 1, 2: 2, 13: 3, 14: 4, 15: 5, 16: 6, 17: 7, 18: 8 }[e.group], row = e.period;
      out.pos.push(Math.abs(+bg.getAttribute('x') - (52 + (col - 1) * 118 + 1)) < 0.5 && Math.abs(+bg.getAttribute('y') - (124 + (row - 1) * 112 + 1)) < 0.5);
      out.words.push(g.getAttribute('aria-label'));
    });
    return out;
  });
  eq(val.counts, val.shells, 'each cell has as many dots as its outer shell in ab-data.js');
  eq(val.counts, [1, 2, 1, 2, 3, 4, 5, 6, 7, 8, 1, 2, 3, 4, 5, 6, 7, 8, 1, 2], 'which is 1 2 1 2 3 4 5 6 7 8 1 2 3 4 5 6 7 8 1 2');
  ok(val.pos.every(Boolean), 'each in its group column and period row');
  const wantSides = await page.evaluate(() => Array.from({ length: 20 }, (_, i) => PeriodicTable.dotsFor(PeriodicTable.valenceOf(i + 1), i + 1)));
  eq(val.sides, wantSides, 'dots are on the sides the rule puts them: one on each before any pair');
  eq(val.sides[1], [2, 0, 0, 0], 'helium: one pair');
  ok(val.sides.slice(2).every((s, i) => { const n = val.counts[i + 2]; return n > 4 ? s.every(x => x >= 1) : s.every(x => x <= 1); }), 'and no side is paired while another is empty');
  ok(/its only shell is full at 2/.test(val.words[1]) && val.words[1].indexOf('Helium, 2, group 18') === 0, 'helium is spoken with its group and its full shell');
  ok(await page.evaluate(() => [...document.querySelectorAll('#vsvg .abt-only')].map(t => t.textContent).join() === 'full at 2'), 'helium wears the words "full at 2"');
  const heads = await page.evaluate(() => [...document.querySelectorAll('#vsvg .abt-gs')].map(t => t.textContent));
  eq(heads, ['1 dot', '2 dots', '3 dots', '4 dots', '5 dots', '6 dots', '7 dots', '8 dots (He 2)', 'Period'], 'column heads count the dots');
  ok(/drawing rule/.test(await page.evaluate(() => [...document.querySelectorAll('#vsvg .abt-note')].map(t => t.textContent).join(' '))), 'the page says dot placement is a drawing rule');
  ok(/outer-shell/.test(await text('#vNote')) && /not hydrogen/.test(await text('#vNote')) && /main group/.test(await text('#vNote')), 'with a sentence on valence electrons, main groups and hydrogen');
  await choose(15);
  eq(await text('#vHead1'), 'Phosphorus, 15, group 15', 'phosphorus');
  eq(await text('#vHead2'), '5 valence electrons, drawn as 5 dots', 'five dots');
  await choose(2); ok(/only shell is full at 2/.test(await text('#vHead2')), 'helium in the heading');
  eq(await page.evaluate(() => document.querySelectorAll('#vsvg .abt-tile[tabindex="0"]').length), 1, 'one tab stop in Valence');
  await page.focus('#vsvg .abt-tile[data-z="11"]');
  const vkey = async k => { await page.keyboard.press(k); return page.evaluate(() => +document.activeElement.dataset.z); };
  eq(await vkey('ArrowRight'), 12, 'Right from sodium is magnesium');
  eq(await vkey('ArrowRight'), 13, 'then aluminum (the gap is skipped)');
  eq(await vkey('ArrowDown'), 20, 'Down from aluminum: period 4 has only K and Ca here, so the nearest, calcium');
  eq(await vkey('ArrowUp'), 12, 'Up from calcium is magnesium');
  eq(await vkey('End'), 18, 'End is argon');
  await choose(26);
  ok(await page.evaluate(() => document.getElementById('buildIt').disabled === true) && await text('#vHead1') === 'Choose an element' && /hydrogen to calcium/.test(await text('#buildWhy')), 'iron chosen in Valence: the heading and Build it agree (choose an element)');
  await choose(15);
  await page.click('#buildIt'); await settle(page, 150);
  eq(await page.evaluate(() => [window.abv.V.view, window.ab.atom.p, window.ab.atom.n, window.ab.atom.e]), ['builder', 15, 16, 15], 'Build it from Valence: phosphorus-31');
  await page.evaluate(() => window.ab.setAtom({ p: 6, n: 6, e: 6 }, '', true));

  /* ── a question that is open keeps the other views shut ── */
  await page.click('#ask'); await settle(page, 150);
  await page.evaluate(() => window.abv.setView('table')); await settle(page, 100);
  eq((await V()).view, 'builder', 'with a question open, Table does not open');
  ok(/prediction is open/.test(await text('#shareNote')), 'and says why');
  await page.keyboard.press('t'); eq((await V()).view, 'builder', 'nor does T');
  await page.evaluate(() => window.gate.close ? window.gate.close() : null);

  /* ── fix pass 1: spelling, decimals, focus, announcements, wording ── */
  await view('table'); await trend('en'); await settle(page, 100);
  eq(await page.evaluate(() => [...document.querySelectorAll('#tsvg .abt-tile .abt-val')].map(t => t.textContent).filter(x => !/^\d\.\d\d$/.test(x) && x !== '—')), [], 'electronegativity: every tile has two decimals (or the dash for no value)');
  await choose(43); eq(await text('#tHead2'), 'Electronegativity: 1.90', 'and the heading says 1.90 for technetium, as the tile does');
  eq(await page.evaluate(() => document.querySelector('#tsvg .abt-tile[data-z="43"] .abt-val').textContent), '1.90', 'the tile says 1.90');
  for (const v of ['builder', 'table', 'valence']) {
    await view(v); await settle(page, 80);
    for (const tr of (v === 'table' ? TRENDS : ['family'])) {
      if (v === 'table') await trend(tr);
      const seen = await page.evaluate(() => [document.body.innerText, ...[...document.querySelectorAll('[aria-label],[title]')].map(e => (e.getAttribute('aria-label') || '') + ' ' + (e.getAttribute('title') || '')), ...[...document.querySelectorAll('#tsvg text, #vsvg text')].map(t => t.textContent), document.title].join(' '));
      ok(!/colou?r/i.test(seen.replace(/color/gi, '')), `${v}/${tr}: American spelling everywhere the user reads or hears`);
    }
  }
  eq(await page.evaluate(() => document.querySelector('label[for="trendSel"]').textContent), 'Color by', 'the label reads Color by');
  await view('valence'); await choose(1);
  eq(await page.evaluate(() => window.abv.describeView()), 'Valence dots. Chosen: Hydrogen, 1 valence electron.', 'the snapshot caption: one valence electron, singular');
  eq(await text('#vHead2'), '1 valence electron, drawn as 1 dot', 'and the heading');
  ok(await page.evaluate(() => ['preview', 'print'].every(id => document.getElementById(id).hidden)), 'Valence: Print worksheet and Preview pages are left out (they print the Builder\'s sheet)');
  await view('table');
  ok(await page.evaluate(() => ['preview', 'print'].every(id => document.getElementById(id).hidden)), 'Table: the same');
  await view('builder');
  ok(await page.evaluate(() => ['preview', 'print'].every(id => !document.getElementById(id).hidden)), 'Builder: both there');
  /* the announcement on reopening with a trend on */
  await view('table'); await trend('ie'); await view('builder'); await settle(page, 50);
  await page.evaluate(() => window.abv.setView('table')); await settle(page, 450);
  ok(/first ionization energy/i.test(await page.evaluate(() => [...document.querySelectorAll('[aria-live]')].map(e => e.textContent).join(' '))) && !/by family/i.test(await page.evaluate(() => [...document.querySelectorAll('[aria-live]')].map(e => e.textContent).join(' '))), 'reopening the Table with a trend on announces that trend, not "by family"');
  await trend('family');
  /* focus: after Build it and after the row's Builder button it is on the Builder's first control, never nowhere */
  await view('table'); await choose(26);
  await page.click('#buildIt'); await settle(page, 100);
  eq(await page.evaluate(() => { const a = document.activeElement; return a && a !== document.body && a.closest('#panel') !== null; }), true, 'after Build it focus is in the Builder\'s column');
  await view('table');
  await page.click('#viewsPanel button[data-view="builder"]'); await settle(page, 100);
  eq(await page.evaluate(() => { const a = document.activeElement; return a && a !== document.body && a.closest('#panel') !== null; }), true, 'after the row\'s Builder button focus is in the Builder\'s column');
  await page.click('#viewsHead button[data-view="table"]'); await settle(page, 100);
  eq(await page.evaluate(() => document.activeElement && document.activeElement.classList.contains('abt-tile')), true, 'a view button hands focus to the chosen tile');
  await view('builder');
  /* a question has the fullscreen column to itself (the window is sized before it goes fullscreen: it cannot be after) */
  const oldSize = page.viewportSize();
  for (const [w, h] of [[1024, 768], [1280, 720]]) {
    await page.setViewportSize({ width: w, height: h }); await settle(page, 200);
    await page.click('#full'); await settle(page, 500);
    const side = () => page.evaluate(() => document.getElementById('viewsSide').getBoundingClientRect().height);
    const before = await side();
    await page.evaluate(() => { window.gate.next(); }); await settle(page, 250);
    eq(await side(), 0, w + 'x' + h + ': an open question has the column to itself (no view buttons)');
    await page.evaluate(() => { window.gate.choose('n'); window.gate.reveal(); }); await settle(page, 250);
    eq(await side(), 0, w + 'x' + h + ': and so has its answer');
    await page.evaluate(() => { window.gate.close(); }); await settle(page, 250);
    ok(before > 0 && await side() === before, w + 'x' + h + ': the view buttons are back when the question is closed (' + before + ')');
    await page.evaluate(() => window.mounted.stage.exit()); await settle(page, 300);
  }
  await page.setViewportSize(oldSize); await settle(page, 200);
  /* the Builder fullscreen has the view buttons too */
  await page.click('#full'); await settle(page, 500);
  ok(await page.evaluate(() => { const b = document.querySelector('#viewsSide button[data-view="table"]'); const r = b.getBoundingClientRect(); return r.width > 0 && r.bottom <= innerHeight; }), 'the Builder fullscreen has the view buttons in the window');
  await page.click('#viewsSide button[data-view="table"]'); await settle(page, 300);
  eq((await V()).view, 'table', 'and they work (Table opens from the fullscreen Builder)');
  ok(await page.evaluate(() => document.getElementById('tstage').getBoundingClientRect().bottom <= innerHeight + 1), 'still fullscreen, the table inside the window');
  await page.evaluate(() => window.mounted.stage.exit()); await settle(page, 300);
  await view('builder');

  /* the header's view buttons lie on nothing, at any width from 360 to 1920, in both fonts' run */
  for (const w of [360, 480, 640, 800, 1024, 1280, 1600, 1920]) {
    const pw = await prepPage(browser, BASE, { width: w, height: 800 });
    await pw.goto(URL_PAGE); await settle(pw, 200);
    for (const v of ['builder', 'table', 'valence']) {
      await pw.evaluate(x => window.abv.setView(x), v); await settle(pw, 100);
      const hit = await pw.evaluate(() => {
        const sw = document.getElementById('viewsHead').getBoundingClientRect(), bad = [];
        document.querySelectorAll('.app-header .back-link, .app-header h1, .app-header .sub').forEach(e => {
          const rg = document.createRange(); rg.selectNodeContents(e);
          [...rg.getClientRects()].forEach(r => { if (r.width > 0 && r.left < sw.right && r.right > sw.left && r.top < sw.bottom && r.bottom > sw.top) bad.push(e.className || e.tagName); });
        });
        return { bad, sideways: document.documentElement.scrollWidth - document.documentElement.clientWidth };
      });
      eq(hit.bad, [], `${w}px ${v}: the header's view buttons cover no text`);
      ok(hit.sideways <= 0, `${w}px ${v}: no sideways scroll`);
    }
    await pw.close();
  }

  /* ── sizes, fonts, fullscreen ── */
  for (const [w, h] of [[1280, 720], [1024, 768], [1920, 1080]]) {
    const pg = await prepPage(browser, BASE, { width: w, height: h });
    await pg.goto(URL_PAGE); await settle(pg, 300);
    for (const v of ['table', 'valence']) {
      await pg.evaluate(x => window.abv.setView(x), v); await settle(pg, 200);
      for (const tr of (v === 'table' ? TRENDS : ['family'])) {
        if (v === 'table') await pg.evaluate(t => window.abv.setTrend(t, true), tr);
        for (const z of [26, 74, 118, 59, 13]) {
          if (v === 'valence' && z > 20) continue;
          await pg.evaluate(x => window.abv.choose(x, false), z);
          const m = await pg.evaluate(MEASURE);
          eq(m.problems.slice(0, 4), [], `${w}x${h} ${v}/${tr}/${z}: every text inside its tile or place, nothing overlapping`);
          if (w < 1920) { ok(m.sizeSym >= 24, `${w}x${h} ${v}/${tr}: symbols are ${m.sizeSym.toFixed(1)} px as drawn (24 or more)`); ok(m.sizeHead >= 24, `${w}x${h} ${v}/${tr}: heading lines ${m.sizeHead.toFixed(1)} px (24 or more)`); }
        }
      }
      ok(await pg.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth), `${w}x${h} ${v}: no sideways scroll`);
      const fonts = await pg.evaluate(() => ({ note: parseFloat(getComputedStyle(document.getElementById('vNote')).fontSize), why: parseFloat(getComputedStyle(document.getElementById('buildWhy')).fontSize), sel: document.getElementById('trendSel').hidden ? 0 : document.getElementById('trendSel').getBoundingClientRect().bottom, btn: document.getElementById('buildIt').getBoundingClientRect().bottom }));
      ok(fonts.note >= 24 && fonts.why >= 24, `${w}x${h} ${v}: the sentence under the table and the Build it reason are ${fonts.note} and ${fonts.why} px (24 or more)`);
      if (w < 1920) ok(fonts.btn <= h && fonts.sel <= h, `${w}x${h} ${v}: the control row (Color by, Build it) is in the window without a scroll`);
      /* fullscreen: everything the class needs inside the window, before and after a trend and the longest name */
      await pg.click('#full'); await settle(pg, 600);
      for (const step of v === 'table' ? [['family', 6], ['en', 105], ['metallic', 118], ['ie', 59]] : [['family', 12], ['family', 15]]) {
        if (v === 'table') await pg.evaluate(t => window.abv.setTrend(t, true), step[0]);
        await pg.evaluate(x => window.abv.choose(x, false), step[1]);
        await settle(pg, 150);
        const f = await pg.evaluate(FITS), m = await pg.evaluate(MEASURE);
        ok(f.fits, `${w}x${h} ${v} fullscreen ${step.join('/')}: stage and row inside the window, nothing to scroll ${JSON.stringify(f)}`);
        eq(m.problems.slice(0, 4), [], `${w}x${h} ${v} fullscreen ${step.join('/')}: texts inside`);
        if (w < 1920) ok(m.sizeSym >= 24 && m.sizeHead >= 24, `${w}x${h} ${v} fullscreen: symbols ${m.sizeSym.toFixed(1)}, headings ${m.sizeHead.toFixed(1)} px`);
      }
      await pg.evaluate(() => window.mounted.stage.exit()); await settle(pg, 400);
    }
    eq(pg.__errs, [], `${w}x${h}: no page or console errors`);
    await pg.close();
  }
  /* 360 px: the page does not scroll sideways; the table scrolls in its own box */
  const ph = await prepPage(browser, BASE, { width: 360, height: 740 });
  await ph.goto(URL_PAGE); await settle(ph, 300);
  for (const v of ['builder', 'table', 'valence']) {
    await ph.evaluate(x => window.abv.setView(x), v); await settle(ph, 200);
    ok(await ph.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth), `360 px ${v}: the page does not scroll sideways`);
  }
  await ph.evaluate(() => window.abv.setView('table')); await settle(ph, 100);
  ok(await ph.evaluate(() => { const s = document.getElementById('tstage'); return s.scrollWidth > s.clientWidth && getComputedStyle(s).overflowX === 'auto'; }), '360 px: the table scrolls in its own box');
  await ph.close();

  /* ── axe in both themes, in both new views ── */
  for (const theme of ['light', 'dark']) {
    const pg = await prepPage(browser, BASE, { width: 1280, height: 720 });
    if (theme === 'dark') await pg.addInitScript(() => localStorage.setItem('gvb-a11y-prefs', JSON.stringify({ theme: 'dark' })));
    await pg.goto(URL_PAGE); await settle(pg, 300);
    for (const v of ['table', 'valence']) {
      await pg.evaluate(x => window.abv.setView(x), v); await settle(pg, 200);
      const scan = await a11yScan(pg);
      eq(scan.map(x => x.id + ' ' + x.nodes.join(' | ')), [], `${theme} ${v}: axe finds nothing serious`);
    }
    eq(pg.__errs, [], `${theme}: no page or console errors`);
    await pg.close();
  }
  eq(page.__errs, [], 'no page or console errors');
  eq(page.__blocked, [], 'nothing asked of another site');
} finally {
  await browser.close();
  server.close();
}
console.log(`\nsmoke-atom-views: ${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
