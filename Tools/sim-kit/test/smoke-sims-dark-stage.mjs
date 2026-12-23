// smoke-sims-dark-stage.mjs — a sim's stage is readable in the dark theme (AI-462).
//
//   node Tools/sim-kit/test/smoke-sims-dark-stage.mjs   (npm run test:sims-dark-stage)
//
// Every sim stage is a `.paper-sheet`: white in the dark theme too (_shared/ink-paper.css resets the tokens on it). A page
// that kept a `[data-theme="dark"] #svg { ... }` set of colours for its picture drew light blues, dark-theme greys and
// dark tile fills on that white sheet: 152 at 1.9 to 2.6 to 1 (AI-458), and 106, 126, 139, 141, 142, 143, 144, 145, 147
// down to 1.0 to 1 (a dark glass with dark numbers on it, "Solid" in dark ink on a dark yellow) until AI-462.
//
// This opens every page with a `sim-app` in the dark theme at 1280x720 and, in its first screen and in up to ten states
// that its own controls reach (each select's other options, radios, checkboxes), holds:
//   1. text: every <text> on the stage is at least 4.5 to 1 against what is really behind it (read off a screenshot taken
//      with the stage's text hidden), or 3 to 1 when it is 24 px or more as drawn (18.66 px bold), as WCAG 1.4.3 counts it;
//   2. lines: every line or outline 2.5 px or more thick that is drawn straight on the white sheet is at least 3 to 1 against
//      it (WCAG 1.4.11), except the few named in PALE below, which are pale in the light theme too;
//   3. the picture does not change with the theme: every element on the stage has the same fill, stroke, colour and
//      background in the dark theme as in the light one, in the first screen. (Light mode is the reference; it did not change.)
// Run it twice: as it stands, and with FONTCONFIG_FILE pointing at a DejaVu-only fonts.conf (as CI renders).
// Exits 1 on any failure. Port 10750.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { serve, launch, prepPage, settle } from '../../board-check/harness.mjs';

const PORT = 10750;
const BASE = `http://127.0.0.1:${PORT}`;
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
const TOOLS = path.join(ROOT, 'Tools');
const only = (() => { const i = process.argv.indexOf('--only'); return i > 0 ? process.argv[i + 1] : null; })();
const PAGES = fs.readdirSync(TOOLS)
  .filter(f => /^\d{3}-.*\.html$/.test(f) && /class="sim-app/.test(fs.readFileSync(path.join(TOOLS, f), 'utf8')))
  .filter(f => !only || f.startsWith(only))
  .sort();

/* Lines that sit on the white sheet below 3 to 1 in the light theme as well, so are not a dark-mode fault; the light theme
   was not to change (AI-462). Page id, class. Each is a stroke that is a second cue, not the only one: the sunlight share is
   also the second curve in the legend with a dash, the ray's arrowhead and length carry the direction, the density track
   is the pale bar behind the scale's ticks and names. */
const PALE = ['142 st-share', '142 st-ray', '142 st-ray-main', '142 st-dot-share', '126 db-track', '147 lb-glass-line'];
/* Text that is below 4.5 to 1 in the light theme as well: 126's "uneven scale" note (muted grey at 16.6 px, 3.6 to 1). */
const PALE_TEXT = ['126 db-dim'];
/* The pages AI-462 fixed, 152 (AI-458) and 095, 102, 127, 146, 148 (AI-467) are held to all three rules and must show at
   least 3 texts. OPEN is for a sim found by this suite in the same state (a stage palette that changes with the theme, a
   dimmed label at 4.1 to 1, a pale line) whose row has not landed: it is read and reported but not held; take a page out
   of the list when its row lands. A new sim is held from its first day. */
const HELD = ['095', '102', '106', '126', '127', '146', '148', '139', '140', '141', '142', '143', '144', '145', '147', '152'];
const OPEN = [];   // empty since AI-467: 095, 102, 127, 146 and 148 are held like the rest
/* A page that draws a new random run each time it opens (146's moths: Grouping.newSeed()) has the same elements in the
   dark and the light load but not in the same order, so its two paint lists are compared as sorted lists. */
const RANDOM_RUN = ['146'];

let passed = 0, failed = 0;
const ok = (cond, label) => { if (cond) { passed++; return true; } failed++; console.log('  FAIL ' + label); return false; };

if (PAGES.length < (only ? 1 : 20)) { console.log('  FAIL found only ' + PAGES.length + ' sim pages'); process.exit(1); }
console.log(`  ${PAGES.length} sim pages: ${PAGES.map(f => f.slice(0, 3)).join(' ')}`);

/* the in-page reader: contrast of every text and every thick line on the stage; `shot` is the stage with its text hidden */
function readStage({ shot, rect }) {
  const parse = s => { const m = /rgba?\(([^)]+)\)/.exec(s || ''); if (!m) return null; const p = m[1].split(/[ ,/]+/).filter(Boolean).map(Number); return { r: p[0], g: p[1], b: p[2], a: p.length > 3 ? p[3] : 1 }; };
  const lin = v => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
  const lum = c => 0.2126 * lin(c.r) + 0.7152 * lin(c.g) + 0.0722 * lin(c.b);
  const cr = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
  const over = (f, b) => ({ r: f.r * f.a + b.r * (1 - f.a), g: f.g * f.a + b.g * (1 - f.a), b: f.b * f.a + b.b * (1 - f.a), a: 1 });
  const hex = c => '#' + [c.r, c.g, c.b].map(v => Math.round(v).toString(16).padStart(2, '0')).join('');
  const opacity = el => { let o = 1; for (let n = el; n && n.nodeType === 1; n = n.parentElement) o *= parseFloat(getComputedStyle(n).opacity); return o; };
  const shown = el => { for (let n = el; n && n.nodeType === 1; n = n.parentElement) { const c = getComputedStyle(n); if (c.display === 'none' || n.hasAttribute('hidden') || (n === el && c.visibility === 'hidden')) return false; } return opacity(el) > 0.02; };
  const stage = document.querySelector('.sim-stage');
  return new Promise(resolve => {
    const img = new Image();
    img.onload = () => {
      const cv = document.createElement('canvas'); cv.width = img.width; cv.height = img.height;
      const cx = cv.getContext('2d', { willReadFrequently: true }); cx.drawImage(img, 0, 0);
      const out = { text: [], lines: [] };
      for (const t of stage.querySelectorAll('svg text')) {
        if (!t.textContent.trim() || !shown(t)) continue;
        const cs = getComputedStyle(t), fill = parse(cs.fill); if (!fill) continue;
        fill.a *= parseFloat(cs.fillOpacity) * opacity(t);
        const r = t.getBoundingClientRect(); if (r.width < 1 || r.height < 1) continue;
        const m = t.getScreenCTM(), px = parseFloat(cs.fontSize) * (m ? Math.hypot(m.a, m.b) : 1);
        const need = px >= 24 || (parseInt(cs.fontWeight, 10) >= 700 && px >= 18.66) ? 3 : 4.5;
        const st = parse(cs.stroke), halo = st && cs.stroke !== 'none' && parseFloat(cs.strokeWidth) >= 2 && st.a > 0.5 ? st : null;
        const x0 = Math.max(0, Math.floor(r.x - rect.x)), y0 = Math.max(0, Math.floor(r.y - rect.y));
        const w = Math.min(cv.width - x0, Math.ceil(r.width)), h = Math.min(cv.height - y0, Math.ceil(r.height));
        if (w < 1 || h < 1) continue;
        const d = cx.getImageData(x0, y0, w, h).data, bins = new Map();
        for (let i = 0; i < d.length; i += 4) { const k = (d[i] >> 3) + ',' + (d[i + 1] >> 3) + ',' + (d[i + 2] >> 3); const e = bins.get(k) || { n: 0, r: d[i], g: d[i + 1], b: d[i + 2] }; e.n++; bins.set(k, e); }
        let worst = 99, wc = '';
        for (const e of bins.values()) {
          if (e.n / (w * h) < 0.18) continue;
          const px0 = { r: e.r, g: e.g, b: e.b, a: 1 }, bg = halo ? over(halo, px0) : px0;
          const c = cr(over(fill, bg), bg); if (c < worst) { worst = c; wc = hex(px0); }
        }
        out.text.push({ t: t.textContent.trim().slice(0, 30), cls: t.getAttribute('class') || '', cr: worst, need, px, bg: wc, fg: hex(over(fill, { r: 255, g: 255, b: 255, a: 1 })) });
      }
      /* lines drawn straight on the sheet: nothing painted under any of the sampled points */
      const style = document.createElement('style'); style.textContent = '.sim-stage svg * { pointer-events: visiblePainted !important }'; document.head.appendChild(style);
      const SHAPES = /^(path|rect|circle|ellipse|polygon|polyline|line)$/;
      let base = { r: 255, g: 255, b: 255, a: 1 };
      for (let n = stage; n; n = n.parentElement) { const c = parse(getComputedStyle(n).backgroundColor); if (c && c.a > 0.99) { base = c; break; } }
      const all = [...stage.querySelectorAll('svg *')], rank = new Map(all.map((e, i) => [e, i]));
      for (const el of stage.querySelectorAll('svg path, svg line, svg polyline, svg circle, svg rect, svg ellipse, svg polygon')) {
        if (!shown(el) || el.closest('defs, pattern, clipPath, mask, marker, symbol')) continue;
        const cs = getComputedStyle(el), s = parse(cs.stroke), sw = parseFloat(cs.strokeWidth);
        if (cs.stroke === 'none' || !s || sw < 2.5 || !el.getTotalLength) continue;
        const col = { r: s.r, g: s.g, b: s.b, a: s.a * parseFloat(cs.strokeOpacity) * opacity(el) };
        let len = 0; try { len = el.getTotalLength(); } catch (e) { continue; }
        const m = el.getScreenCTM(); if (!(len > 0) || !m) continue;
        const crs = [];
        for (let k = 0; k < 7; k++) {
          const p = el.getPointAtLength(len * (k + 0.5) / 7), x = m.a * p.x + m.c * p.y + m.e, y = m.b * p.x + m.d * p.y + m.f;
          if (x < 0 || y < 0 || x >= innerWidth || y >= innerHeight) continue;
          const list = document.elementsFromPoint(x, y), i = list.indexOf(el); if (i < 0) continue;
          const under = list.slice(i + 1).filter(e => rank.has(e) && SHAPES.test(e.tagName.toLowerCase()));
          if (under.some(e => { const c = getComputedStyle(e); return e.tagName.toLowerCase() !== 'line' && c.fill !== 'none' && parseFloat(c.fillOpacity) * opacity(e) > 0.05; })) continue;
          const c0 = cr(over(col, base), base); if (c0 > 1.05) crs.push(c0); /* white on white is a hit area or a focus ring that is not showing */
        }
        if (crs.length) { crs.sort((a, b) => a - b); out.lines.push({ cls: el.getAttribute('class') || el.tagName.toLowerCase(), cr: crs[Math.floor((crs.length - 1) / 2)], sw, col: hex(over(col, base)) }); }
      }
      style.remove();
      resolve(out);
    };
    img.src = 'data:image/png;base64,' + shot;
  });
}

/* every element of the stage's computed paint, in document order, for the dark/light comparison */
const paintMap = page => page.evaluate(() => [...document.querySelector('.sim-stage').querySelectorAll('*')].map(e => {
  const c = getComputedStyle(e);
  return (e.getAttribute('class') || e.tagName) + '|' + c.color + '|' + c.fill + '|' + c.stroke + '|' + c.backgroundColor + '|' + c.fillOpacity + '|' + c.opacity;
}));

async function openPage(browser, file, theme) {
  const page = await prepPage(browser, BASE, { width: 1280, height: 720 });
  await page.context().addInitScript(t => { try { localStorage.setItem('gvb-a11y-prefs', JSON.stringify({ theme: t, textScale: 100, dyslexic: false })); } catch (e) {} }, theme);
  await page.goto(`${BASE}/Tools/${encodeURI(file)}`);
  await settle(page, 500);
  return page;
}

async function measure(page) {
  await page.evaluate(() => scrollTo(0, 0));
  const rect = await page.evaluate(() => { const r = document.querySelector('.sim-stage').getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height, ih: innerHeight }; });
  const fits = rect.y >= 0 && rect.y + rect.h <= rect.ih + 1;
  const hide = await page.addStyleTag({ content: '.sim-stage text, .sim-stage tspan { visibility: hidden !important }' });
  const buf = await page.screenshot({ fullPage: !fits, clip: { x: rect.x, y: rect.y, width: rect.w, height: rect.h } });
  await hide.evaluate(n => n.remove());
  return page.evaluate(readStage, { shot: buf.toString('base64'), rect });
}

/* the states the page's own controls reach: each select's other options, then radios and checkboxes, at most eight */
const actions = page => page.evaluate(() => {
  const app = document.querySelector('main') || document.body, list = [];
  const live = e => !e.disabled && !e.closest('[hidden]') && e.offsetParent !== null;
  app.querySelectorAll('select').forEach((s, si) => { if (live(s)) [1, s.options.length - 1].forEach(oi => { if (oi > 0 && oi < s.options.length) list.push(['select', si, oi]); }); });
  app.querySelectorAll('input[type=radio]').forEach((e, i) => { if (live(e) && !e.checked) list.push(['radio', i, 0]); });
  app.querySelectorAll('input[type=checkbox]').forEach((e, i) => { if (live(e)) list.push(['check', i, 0]); });
  /* a thing on the stage that takes a press (141's species: taking one out is a state of its own) */
  document.querySelectorAll('.sim-stage g[tabindex], .sim-stage [role=button][tabindex]').forEach((e, i) => { if (i < 2) list.push(['press', i, 0]); });
  /* then Step, where the page has one: the ripple, the heating curve, the orbit move on */
  if (document.getElementById('step') && !document.getElementById('step').disabled) list.push(['id', 'step', 0], ['id', 'step', 0]);
  return list;
});
const act = (page, [kind, i, o]) => page.evaluate(([kind, i, o]) => {
  const app = document.querySelector('main') || document.body;
  if (kind === 'press') { const e = document.querySelectorAll('.sim-stage g[tabindex], .sim-stage [role=button][tabindex]')[i]; if (!e) return; for (const t of ['pointerdown', 'mousedown', 'pointerup', 'mouseup', 'click']) e.dispatchEvent(new (t.startsWith('pointer') ? PointerEvent : MouseEvent)(t, { bubbles: true })); return; }
  if (kind === 'id') { const b = document.getElementById(i); if (b && !b.disabled) b.click(); return; }
  if (kind === 'select') { const s = app.querySelectorAll('select')[i]; s.selectedIndex = o; s.dispatchEvent(new Event('change', { bubbles: true })); }
  else { const e = app.querySelectorAll(kind === 'radio' ? 'input[type=radio]' : 'input[type=checkbox]')[i]; e.click(); }
}, [kind, i, o]);

const server = await serve(PORT);
const browser = await launch();
try {
  for (const file of PAGES) {
    const id = file.slice(0, 3), held = !OPEN.includes(id), open = [];
    const page = await openPage(browser, file, 'dark');
    const errs = []; page.on('pageerror', e => errs.push(String(e)));
    const dark0 = await paintMap(page);
    let stages = 0, texts = 0, lines = 0, worstT = 99, worstL = 99, worstTN = 0;
    const check = async label => {
      const r = await measure(page);
      stages++;
      for (const t of r.text) {
        texts++; if (t.cr / t.need < worstT / (worstTN || 1)) { worstT = t.cr; worstTN = t.need; }
        if (PALE_TEXT.includes(id + ' ' + t.cls)) continue;
        ok(held ? t.cr >= t.need : (t.cr >= t.need || (open.push(1), true)), `${id} ${label}: "${t.t}" (${t.cls}) is ${t.cr.toFixed(2)} to 1, needs ${t.need} (${t.px.toFixed(1)} px, ${t.fg} on ${t.bg})`);
      }
      for (const l of r.lines) {
        if (PALE.includes(id + ' ' + l.cls)) continue;
        lines++; worstL = Math.min(worstL, l.cr);
        ok(held ? l.cr >= 3 : (l.cr >= 3 || (open.push(1), true)), `${id} ${label}: the line ${l.cls} (${l.sw} px, ${l.col}) is ${l.cr.toFixed(2)} to 1 on the sheet, needs 3`);
      }
    };
    await check('first screen');
    const list = (await actions(page)).slice(0, 10);
    for (let n = 0; n < list.length; n++) {
      await act(page, list[n]); await settle(page, 150);
      await page.keyboard.press('Escape');
      await check(`state ${n + 1} (${list[n].join(' ')})`);
    }
    ok(!errs.length, `${id}: no page error (${errs[0] || ''})`);
    await page.close();

    const lightPage = await openPage(browser, file, 'light');
    const light0 = await paintMap(lightPage);
    await lightPage.close();
    if (RANDOM_RUN.includes(id)) { dark0.sort(); light0.sort(); }
    const diff = []; for (let i = 0; i < Math.max(dark0.length, light0.length); i++) if (dark0[i] !== light0[i]) diff.push(i);
    if (!held && diff.length) open.push(1);
    ok(!held || (dark0.length === light0.length && !diff.length), `${id}: the stage is the same in the dark and light themes (${diff.length} of ${light0.length} elements differ, first: dark ${dark0[diff[0]]} / light ${light0[diff[0]]})`);
    if (!held) console.log(`  open ${id}: not held yet (${open.length} readings or differences below the rules; see OPEN in this file)`);
    ok(!HELD.includes(id) || texts >= 3, `${id}: read ${stages} stages, ${texts} texts, ${lines} lines (worst text ${worstT.toFixed(2)} to 1 against ${worstTN || '-'}, worst line ${worstL.toFixed(2)} to 1 against 3)`);
    console.log(`  ${id}: ${stages} stages, ${texts} texts (worst ${worstT.toFixed(2)}, limit ${worstTN || '-'}), ${lines} lines (worst ${worstL.toFixed(2)}, limit 3)`);
  }
} finally {
  await browser.close();
  server.close?.();
}
console.log(failed ? `sims-dark-stage: ${failed} FAILED, ${passed} passed` : `sims-dark-stage: all ${passed} passed`);
process.exit(failed ? 1 : 0);
