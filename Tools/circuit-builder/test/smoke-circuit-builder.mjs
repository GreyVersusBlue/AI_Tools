// smoke-circuit-builder.mjs — 149 Circuit Builder in a real browser: the seven preset circuits (S07 part 1, AI-285).
// Building on the board is smoke-circuit-build.mjs.
//
//   node Tools/circuit-builder/test/smoke-circuit-builder.mjs   (npm run test:circuit-builder-smoke)
//
// What it holds, for part 1: the page opens on two bulbs in series (0.150 A, 0.450 W, 20 ohm) with nothing stored;
// EVERY PRESET LOADS and shows its numbers (one bulb 0.450 A; parallel 0.600 A and 5 ohm; the mix 0.300 A with bulb A
// at 3.00 V and B and C at 1.50 V; the switch open with the "Open circuit" banner; the short with its banner, a
// warning sign on the battery, no arrows and no huge number anywhere; the meters reading 0.225 A and 4.50 V); a bulb
// in parallel is drawn brighter than a bulb in series, and its brightness is a number too; the current arrows go out
// of the battery's + terminal; a part is chosen by pointer and by keyboard alone (Tab to it, Enter) and the readouts
// follow; the switch closes and opens by pointer and by Enter, keeping focus; the numbers and the schematic symbols
// switch on. THE LAYOUT, FOR EVERY STATE IT DRAWS (seven presets, the switch both ways, numbers on and off, pictures
// and schematic symbols): at 1280x720, 1920x1080 and 1024x768 every stage text is inside the picture, no two texts
// overlap, no label lies on a part or a wire, each meter's letter is inside its circle, and the side column's text
// is inside the column; at 1280x720 every stage text is 24 px or more as drawn, and the readouts 24 px or more. At
// 360 px wide the page does not scroll sideways. Snapshot, fullscreen, axe clean in both themes, nothing stored,
// nothing offsite. Run it again with FONTCONFIG_FILE pointing at a DejaVu-only fonts.conf (as CI). Exits 1 on any
// failure.
//
// Port 9384.
import { serve, launch, prepPage, settle, a11yScan } from '../../board-check/harness.mjs';

const PORT = 9384;
const BASE = `http://127.0.0.1:${PORT}`;
const URL_PAGE = BASE + '/Tools/149-circuit-builder.html';

let passed = 0, failed = 0;
const ok = (cond, label) => {
  if (cond) { passed++; return true; }
  failed++; console.log('  FAIL ' + label); return false;
};
const eq = (a, b, label) => ok(JSON.stringify(a) === JSON.stringify(b), `${label} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);

const VIEWS = [[1280, 720], [1920, 1080], [1024, 768]];
const CIRCUIT = ['current', 'power', 'req'];
const PART = ['sel', 'v', 'i', 'r', 'p', 'glow'];
const PRESETS = ['one', 'series', 'parallel', 'mix', 'switch', 'short', 'meters'];

const server = await serve(PORT);
const browser = await launch();
try {
  const page = await prepPage(browser, BASE, { width: 1920, height: 1080 });
  await page.goto(URL_PAGE);
  await settle(page, 300);
  const readout = id => page.textContent(`[data-sim-readout="${id}"] [data-sim-part="value"]`);
  const read = ids => Promise.all(ids.map(readout));
  const last = () => page.evaluate(() => window.live.last());
  const labels = () => page.evaluate(() => Object.fromEntries([...document.querySelectorAll('#labels text')].map(t => [t.getAttribute('data-label'), [...t.querySelectorAll('tspan')].map(s => s.textContent)])));
  const glow = id => page.evaluate(id => { const g = document.querySelector(`[data-part="${id}"] [data-glow]`); return g ? Number(g.getAttribute('data-glow')) : 0; }, id);
  const choose = id => page.selectOption('#circuit', id);
  const banner = () => page.getAttribute('#svg', 'data-banner');

  /* ── opens on two bulbs in series ── */
  eq(await page.inputValue('#circuit'), 'series', 'opens on two bulbs in series');
  eq(await page.evaluate(() => [...document.querySelectorAll('#circuit option')].map(o => o.textContent)), ['One bulb', 'Two bulbs in series', 'Two bulbs in parallel', 'Series and parallel mix', 'Switch in series', 'Short circuit (what not to do)', 'Meters practice', 'Empty board'], 'the seven presets, by name, and an empty board');
  eq(await read(CIRCUIT), ['0.150 A', '0.450 W', '20 Ω'], 'series: 0.150 A, 0.450 W, 20 ohm');
  eq(await read(PART), ['None: click a part', '—', '—', '—', '—', '—'], 'no part chosen yet');
  eq(await labels(), { battery: ['Battery', '3.00 V'], A: ['Bulb A'], B: ['Bulb B'] }, 'the stage names the parts and the battery’s voltage');
  eq(await banner(), '', 'no banner');
  ok(/^Two bulbs in series share the battery’s 3\.00 V: 1\.50 V across each/.test(await page.textContent('#what')), 'the side says what the circuit shows');
  eq(await page.getAttribute('#svg', 'aria-label'), 'Two bulbs in series. Battery current 0.150 amperes, total power 0.450 watts.', 'the picture describes itself');
  eq(await page.evaluate(() => document.querySelectorAll('#rules li').length), 4, 'the four rules');
  const gSeries = await glow('A');
  ok(Math.abs(gSeries - 1 / 3) < 1e-3 && Math.abs(await glow('B') - 1 / 3) < 1e-3, `each series bulb is drawn at a third (${gSeries})`);
  eq(await page.evaluate(() => document.querySelectorAll('#dots circle').length), 180, 'the board is 18 by 10 points');

  /* ── every preset loads ── */
  const WANT = {
    one: ['0.450 A', '2.025 W', '10 Ω'], series: ['0.150 A', '0.450 W', '20 Ω'], parallel: ['0.600 A', '1.800 W', '5 Ω'],
    mix: ['0.300 A', '1.350 W', '15 Ω'], switch: ['0.000 A', '0.000 W', 'Infinite: no complete loop'],
    short: ['Too large to show', '—', 'Almost 0 Ω'], meters: ['0.225 A', '1.013 W', '20 Ω']
  };
  for (const id of PRESETS) {
    await choose(id);
    eq(await read(CIRCUIT), WANT[id], `${id}: battery current, total power, equivalent resistance`);
    eq(await banner(), id === 'switch' ? 'open' : id === 'short' ? 'short' : '', `${id}: the banner`);
    const arrows = await page.evaluate(() => document.querySelectorAll('[data-arrow]').length);
    ok(id === 'switch' || id === 'short' ? arrows === 0 : arrows > 10, `${id}: ${id === 'switch' || id === 'short' ? 'no arrows' : 'arrows on the wires'} (${arrows})`);
    ok((await last()).startsWith(await page.evaluate(() => window.cb.state.net.name)), `${id}: choosing it is announced`);
  }
  await choose('one');
  eq(await glow('A'), 1, 'one bulb on 4.5 V is at full brightness');
  /* the arrows go out of + : on the top rail (left of the bulb) they point right, on the bottom rail left */
  const dirs = await page.evaluate(() => {
    const out = { top: new Set(), bottom: new Set(), up: new Set() };
    document.querySelectorAll('[data-arrow]').forEach(a => {
      const pts = a.getAttribute('points').split(' ').map(p => p.split(',').map(Number)), tip = pts[0], notch = pts[2];
      const d = Math.abs(tip[0] - notch[0]) > 1 ? (tip[0] > notch[0] ? 'right' : 'left') : (tip[1] > notch[1] ? 'down' : 'up');
      if (Math.abs(notch[1] - 125) < 6 && Math.abs(tip[1] - 125) < 1) out.top.add(d);
      if (Math.abs(tip[1] - 475) < 1) out.bottom.add(d);
      if (Math.abs(tip[0] - 175) < 1 && tip[1] < 275) out.up.add(d);
    });
    return { top: [...out.top], bottom: [...out.bottom], up: [...out.up] };
  });
  eq(dirs, { top: ['right'], bottom: ['left'], up: ['up'] }, 'conventional current: up out of the battery’s + terminal, right along the top, back along the bottom');
  await choose('parallel');
  const gPar = await glow('A');
  ok(gPar > gSeries * 1.9 && Math.abs(gPar - 2 / 3) < 1e-3, `a bulb in parallel is drawn brighter than one in series (${gPar} against ${gSeries})`);
  await choose('mix');
  await page.click('[data-sim-control="numbers"] input');
  eq(await labels(), { battery: ['Battery', '4.50 V', '0.300 A', '1.350 W'], A: ['Bulb A', '3.00 V', '0.300 A', '10 Ω', '0.900 W'], B: ['Bulb B', '1.50 V', '0.150 A', '10 Ω', '0.225 W'], C: ['Bulb C', '1.50 V', '0.150 A', '10 Ω', '0.225 W'] }, 'the mix with the numbers on every part');
  await choose('meters');
  eq(await labels(), { battery: ['Battery', '4.50 V', '0.225 A', '1.013 W'], AM: ['Ammeter', '0.225 A'], R: ['Resistor', '4.50 V', '0.225 A', '20 Ω', '1.013 W'], VM: ['Voltmeter', '4.50 V'] }, 'the meters read 0.225 A and 4.50 V');
  eq(await page.evaluate(() => [...document.querySelectorAll('[data-text="letter"]')].map(t => t.textContent)), ['A', 'V'], 'the ammeter is marked A and the voltmeter V');
  await page.click('[data-sim-control="numbers"] input');
  eq(await labels(), { battery: ['Battery', '4.50 V'], AM: ['Ammeter', '0.225 A'], R: ['Resistor', '20 Ω'], VM: ['Voltmeter', '4.50 V'] }, 'numbers off: the meters still read');

  /* ── the short ── */
  await choose('short');
  eq(await labels(), { battery: ['Battery', '4.50 V', 'shorted'], A: ['Bulb A'] }, 'the short: the battery says shorted');
  ok(await page.evaluate(() => !!document.querySelector('[data-short-mark="battery"]')), 'and carries a warning sign');
  eq(await page.evaluate(() => document.querySelector('[data-text="banner"]').textContent), 'Short circuit: the battery would overheat', 'the banner says so');
  eq(await glow('A'), 0, 'the bulb is dark');
  await page.click('[data-part="battery"]');
  eq(await read(PART), ['Battery', '—', 'Too large to show', '—', '—', '—'], 'the shorted battery: no number for its current or its voltage');
  ok(!/\d{4,}|e\+|Infinity|NaN/.test(await page.evaluate(() => document.body.innerText + [...document.querySelectorAll('#svg [aria-label]')].map(e => e.getAttribute('aria-label')).join(' '))), 'no huge number, Infinity or NaN anywhere on the page');

  /* ── choosing a part: by pointer, then by keyboard alone ── */
  await choose('mix');
  await page.click('[data-part="A"]');
  eq(await read(PART), ['Bulb A', '3.00 V', '0.300 A', '10 Ω', '0.900 W', '67%'], 'click bulb A: 3.00 V, 0.300 A, 10 ohm, 0.900 W, drawn at 67%');
  ok(await page.evaluate(() => document.querySelector('[data-part="A"]').classList.contains('is-selected')), 'and it is ringed');
  eq(await last(), 'Bulb A: 3.00 volts, 0.300 amperes, 0.900 watts, drawn at 67% brightness.', 'and announced');
  await page.focus('[data-part="B"]');
  await page.keyboard.press('Enter');
  eq(await read(PART), ['Bulb B', '1.50 V', '0.150 A', '10 Ω', '0.225 W', '33%'], 'Enter on bulb B: 1.50 V, 0.150 A, 0.225 W, drawn at 33%');
  eq(await page.evaluate(() => document.activeElement.getAttribute('data-part')), 'B', 'focus stays on it');
  await page.focus('[data-part="battery"]');
  await page.keyboard.press(' ');
  eq(await read(PART), ['Battery', '4.50 V', '0.300 A', '—', '1.350 W delivered', '—'], 'Space on the battery: 4.50 V, 0.300 A, 1.350 W delivered');
  ok(await page.evaluate(() => [...document.querySelectorAll('[data-part]')].every(g => g.getAttribute('tabindex') === '0' && g.getAttribute('role') === 'button' && g.getAttribute('aria-label'))), 'every part is a named button in the tab order');
  await choose('meters');
  await page.click('[data-part="AM"]');
  eq(await read(PART), ['Ammeter', '0.00 V', '0.225 A', '0 Ω', '0.000 W', '—'], 'the ammeter: 0.225 A through it, nothing across it');
  await page.click('[data-part="VM"]');
  eq(await read(PART), ['Voltmeter', '4.50 V', '0.000 A', '10 MΩ', '0.000 W', '—'], 'the voltmeter: 4.50 V across it, next to no current through it');
  await page.click('[data-part="R"]');
  eq(await read(PART), ['Resistor', '4.50 V', '0.225 A', '20 Ω', '1.013 W', '—'], 'the resistor: 4.50 V, 0.225 A, 20 ohm');

  /* ── the switch: pointer, then keyboard ── */
  await choose('switch');
  eq(await labels(), { battery: ['Battery', '4.50 V'], S: ['Switch', 'open'], A: ['Bulb A'] }, 'the switch starts open');
  eq(await page.evaluate(() => document.querySelector('[data-text="banner"]').textContent), 'Open circuit: no complete loop', 'the banner says open');
  eq(await glow('A'), 0, 'the bulb is dark');
  await page.click('[data-part="S"]');
  eq([await read(CIRCUIT), await banner(), await glow('A'), (await labels()).S], [['0.450 A', '2.025 W', '10 Ω'], '', 1, ['Switch', 'closed']], 'click the switch: closed, 0.450 A, the bulb at full brightness, no banner');
  eq(await last(), 'Switch closed. Battery current 0.450 amperes, total power 2.025 watts.', 'and it is announced');
  eq(await page.getAttribute('[data-part="S"]', 'aria-pressed'), 'true', 'the switch says it is pressed');
  eq(await read(PART), ['Switch', '0.00 V', '0.450 A', '0 Ω (closed)', '0.000 W', '—'], 'the closed switch: the whole current, nothing across it');
  await page.focus('[data-part="S"]');
  await page.keyboard.press('Enter');
  eq([await read(CIRCUIT), await banner(), await glow('A')], [['0.000 A', '0.000 W', 'Infinite: no complete loop'], 'open', 0], 'Enter on the switch opens it: no current');
  eq(await read(PART), ['Switch', '4.50 V', '0.000 A', 'A break (open)', '0.000 W', '—'], 'the open switch has the battery’s whole voltage across it');
  eq(await page.evaluate(() => document.activeElement.getAttribute('data-part')), 'S', 'focus stays on the switch');
  await page.keyboard.press('Enter');
  eq(await banner(), '', 'Enter again closes it');
  await choose('one');
  await choose('switch');
  eq((await labels()).S, ['Switch', 'open'], 'choosing the preset again puts the switch back open');

  /* ── schematic symbols ── */
  await choose('meters');
  eq(await page.evaluate(() => [document.querySelectorAll('#parts .cb-zigzag').length, document.querySelectorAll('#parts .cb-plate').length, document.querySelectorAll('#parts .cb-resistor').length, document.querySelectorAll('#tray .cb-zigzag').length]), [0, 0, 1, 0], 'pictures first');
  await page.click('[data-sim-control="schematic"] input');
  eq(await page.evaluate(() => [document.querySelectorAll('#parts .cb-zigzag').length, document.querySelectorAll('#parts .cb-plate').length, document.querySelectorAll('#parts .cb-resistor').length, document.querySelectorAll('#tray .cb-zigzag').length]), [1, 2, 0, 1], 'schematic: a zigzag resistor and a two-plate battery, on the board and in the tray');
  ok(await page.evaluate(() => { const [long, short] = [...document.querySelectorAll('.cb-plate')].map(l => Math.abs(l.y2.baseVal.value - l.y1.baseVal.value)); return long > short && document.querySelectorAll('.cb-plate')[0].x1.baseVal.value < 0; }), 'the long plate is the + terminal');
  await page.click('#reset');
  eq([await page.inputValue('#circuit'), await page.evaluate(() => window.panel.values())], ['series', { volts: '3', ohms: '10', numbers: false, schematic: false }], 'Reset: back to the series pair, pictures, numbers off');

  /* ── snapshot, fullscreen ── */
  const shot = await page.evaluate(() => SimKit.snapshot.stage(document.getElementById('stage'), { width: 900 }).then(b => createImageBitmap(b)).then(i => [i.width, i.height]));
  ok(shot[0] === 1800 && shot[1] >= 1190 && shot[1] <= 1210, 'the snapshot is the whole stage, 1800 by about 1200: ' + shot);
  await page.click('#full');
  await settle(page, 300);
  ok(await page.evaluate(() => document.getElementById('simApp').classList.contains('is-fullscreen')), 'Fullscreen puts the stage and its controls full screen');
  ok(await page.evaluate(() => { const r = document.getElementById('circuit').getBoundingClientRect(); return r.width > 0 && r.top >= 0 && r.bottom <= innerHeight; }), 'with the circuit menu still on screen');
  await page.evaluate(() => { if (document.fullscreenElement) return document.exitFullscreen(); if (window.mounted.stage.exit) window.mounted.stage.exit(); });
  await settle(page, 200);

  /* ── the layout holds, for every state it draws ── */
  const STATES = [];
  for (const id of PRESETS) for (const closed of id === 'switch' ? [false, true] : [null]) for (const numbers of [false, true]) for (const schematic of [false, true]) STATES.push({ id, closed, numbers, schematic });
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
        window.cb.load(st.id);
        window.panel.setValues({ numbers: st.numbers, schematic: st.schematic });
        if (st.closed) window.cb.act('S');
        const ids = [null].concat(window.cb.state.net.parts.map(p => p.id).filter(id => id !== 'S'));
        for (const sel of ids) {
          if (sel) window.cb.act(sel);
          checked++;
          const tag = `${st.id}${st.closed ? ' closed' : ''}${st.numbers ? ' numbers' : ''}${st.schematic ? ' schematic' : ''}${sel ? ' sel ' + sel : ''}`;
          const sr = svg.getBoundingClientRect(), k = sr.width / 900;
          /* a label is measured line by line (its lines are of different widths) */
          const texts = [];
          svg.querySelectorAll('text').forEach(t => {
            const spans = t.querySelectorAll('tspan');
            (spans.length ? [...spans] : [t]).forEach(e => { if (e.textContent.trim()) texts.push({ own: t, s: e.textContent, r: e.getBoundingClientRect(), px: parseFloat(getComputedStyle(e).fontSize) * k }); });
          });
          texts.forEach(x => {
            if (!inside(x.r, sr, 0.5)) bad.push(tag + ': outside the picture: ' + x.s);
            if (w === 1280 && x.px < 24) bad.push(tag + `: "${x.s}" is ${x.px.toFixed(1)} px as drawn`);
          });
          for (let i = 0; i < texts.length; i++) for (let j = i + 1; j < texts.length; j++) if (texts[i].own !== texts[j].own && hit(texts[i].r, texts[j].r)) bad.push(tag + ': overlap: ' + texts[i].s + ' / ' + texts[j].s);
          /* no label on a part, a wire or the short's warning sign; each meter's letter inside its circle */
          const labels = texts.filter(x => x.own.hasAttribute('data-label') || x.own.getAttribute('data-text') === 'banner');
          const solid = [...svg.querySelectorAll('[data-part] .cb-hit, [data-wire], [data-short-mark]')].map(e => e.getBoundingClientRect());
          labels.forEach(x => { if (solid.some(r => hit(x.r, r))) bad.push(tag + ': a label lies on a part or a wire: ' + x.s); });
          svg.querySelectorAll('[data-text="letter"]').forEach(t => {
            const c = t.parentNode.querySelector('.cb-body').getBoundingClientRect(), r = t.getBBox ? t.getBoundingClientRect() : null;
            const cx = (r.left + r.right) / 2, cy = (r.top + r.bottom) / 2;
            if (Math.abs(cx - (c.left + c.right) / 2) > 2 * k || Math.abs(cy - (c.top + c.bottom) / 2) > 3 * k || r.width > c.width - 6 * k) bad.push(tag + ': the letter ' + t.textContent + ' is not centred inside its meter');
          });
          /* the side column */
          if (side.scrollWidth > side.clientWidth + 1) bad.push(tag + ': the side column scrolls sideways');
          const pr = side.getBoundingClientRect();
          const walker = document.createTreeWalker(side, NodeFilter.SHOW_TEXT);
          for (let nd; (nd = walker.nextNode());) {
            const pe = nd.parentElement;
            if (!nd.textContent.trim() || pe.closest('[hidden]') || pe.closest('.sim-sr') || pe.closest('option')) continue;
            const range = document.createRange(); range.selectNodeContents(nd);
            for (const r of range.getClientRects()) if (r.width && !inside(r, pr, 0.5)) { bad.push(tag + ': side text outside the column: ' + nd.textContent.trim().slice(0, 30)); break; }
          }
          const sel2 = document.getElementById('circuit').getBoundingClientRect();
          if (!inside(sel2, pr, 0.5)) bad.push(tag + ': the circuit menu leaves the column');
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
    eq(res.bad.slice(0, 12), [], `${w}x${h}: every text inside the picture, none overlapping, no label on a part or a wire, the side text inside its column, for all ${res.checked} states (${res.bad.length} problems)`);
    await page.evaluate(() => window.cb.reset());
    const bottom = await page.evaluate(() => document.getElementById('stage').getBoundingClientRect().bottom);
    ok(bottom <= h + 1, `${w}x${h}: the stage is whole on screen (bottom ${Math.round(bottom)})`);
  }
  await page.setViewportSize({ width: 1920, height: 1080 });

  /* ── the part 1 verifier's three: the menu shows its longest name, the "Aa" button covers no text in the side
     column, and the battery's voltage is written one way everywhere ── */
  for (const [w, h] of VIEWS) {
    await page.setViewportSize({ width: w, height: h });
    await settle(page, 200);
    const menu = await page.evaluate(() => {
      const sel = document.getElementById('circuit'), cs = getComputedStyle(sel);
      const c = document.createElement('canvas').getContext('2d'); c.font = cs.font;
      const longest = Math.max(...[...sel.options].map(o => c.measureText(o.textContent).width));
      /* what the text has: the box, less its padding and the 24 px the arrow takes */
      return [Math.ceil(longest), Math.floor(sel.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight) - 24)];
    });
    ok(menu[0] <= menu[1], `${w}x${h}: the circuit menu shows its longest name whole (${menu[0]} px of text in ${menu[1]})`);
    for (const id of ['mix', 'meters']) {
      await page.evaluate(id => { window.cb.load(id); window.cb.act(window.cb.state.net.parts[1].id); }, id);
      const under = await page.evaluate(async () => {
        const aa = document.querySelector('.a11y-toggle'), side = document.getElementById('panel'), bad = [];
        if (!aa) return ['no Aa button'];
        for (const top of [0, document.documentElement.scrollHeight]) {
          window.scrollTo(0, top);
          await new Promise(r => requestAnimationFrame(() => r()));
          const b = aa.getBoundingClientRect();
          const walker = document.createTreeWalker(side, NodeFilter.SHOW_TEXT);
          for (let nd; (nd = walker.nextNode());) {
            if (!nd.textContent.trim() || nd.parentElement.closest('[hidden], .sim-sr, option')) continue;
            const range = document.createRange(); range.selectNodeContents(nd);
            for (const r of range.getClientRects()) if (r.width && r.left < b.right && r.right > b.left && r.top < b.bottom && r.bottom > b.top) { bad.push(nd.textContent.trim().slice(0, 30)); break; }
          }
          side.querySelectorAll('button, select, input').forEach(e => { const r = e.getBoundingClientRect(); if (r.width && r.left < b.right && r.right > b.left && r.top < b.bottom && r.bottom > b.top) bad.push(e.id || e.tagName); });
        }
        window.scrollTo(0, 0);
        return bad;
      });
      eq(under, [], `${w}x${h}, ${id}: the "Aa" button covers no text or control in the side column, at the top or scrolled to the end`);
    }
  }
  await page.setViewportSize({ width: 1920, height: 1080 });
  for (const id of ['one', 'mix']) {
    const seen = await page.evaluate(id => {
      window.cb.load(id);
      const line = () => document.querySelector('[data-label="battery"]').querySelectorAll('tspan')[1].textContent;
      window.panel.setValues({ numbers: false }); const off = line();
      window.panel.setValues({ numbers: true }); const on = line();
      window.cb.act('battery');
      const read = document.querySelector('[data-sim-readout="v"] [data-sim-part="value"]').textContent;
      const said = /(\d\.\d+) volts/.exec(window.live.last())[1] + ' V';
      const choice = document.querySelector('[data-sim-control="volts"] input:checked').parentElement.textContent.trim();
      window.panel.setValues({ numbers: false });
      return [off, on, read, said, choice];
    }, id);
    eq(seen, Array(5).fill('4.50 V'), `${id}: the battery’s voltage reads 4.50 V on its label (numbers off and on), in the readout, aloud and in the choice`);
  }
  ok(!/\d\.\d V\b/.test(await page.evaluate(() => window.CircuitPresets.list.map(p => p.say).join(' ') + document.getElementById('model').textContent)), 'no sentence on the page writes a voltage to one decimal place');
  await page.evaluate(() => window.cb.reset());

  /* ── 360 px wide: no sideways scroll ── */
  await page.setViewportSize({ width: 360, height: 740 });
  await settle(page, 200);
  for (const id of PRESETS) {
    await page.evaluate(id => { window.cb.load(id); window.panel.setValues({ numbers: true, schematic: false }); window.cb.act(window.cb.state.net.parts[1].id); }, id);
    const sw = await page.evaluate(() => [document.documentElement.scrollWidth, document.documentElement.clientWidth]);
    ok(sw[0] <= sw[1], `360 px wide, ${id}: the page does not scroll sideways (${sw[0]} <= ${sw[1]})`);
  }
  await page.setViewportSize({ width: 1920, height: 1080 });
  await page.evaluate(() => window.cb.reset());

  /* ── axe both themes; nothing stored; nothing offsite ── */
  await choose('meters');
  await page.click('[data-sim-control="numbers"] input');
  const scanLight = await a11yScan(page);
  eq(scanLight.map(v => v.id + ': ' + v.nodes.join(', ')), [], 'axe is clean (light)');
  await choose('short');
  eq((await a11yScan(page)).map(v => v.id + ': ' + v.nodes.join(', ')), [], 'axe is clean with the short’s banner (light)');
  eq(await page.evaluate(() => Object.keys(localStorage)), [], 'the page has stored nothing');
  const words = await page.evaluate(() => document.body.innerText + ' ' + document.title + ' ' + document.querySelector('meta[name=description]').content);
  ok(!/used up|uses up|electrons?\b|NGSS|MS-PS/i.test(words), 'no text says current is used up, draws electrons, or cites a standard code');
  eq(page.__errs, [], 'no page or console errors');
  eq(page.__blocked, [], 'no offsite request');
  await page.evaluate(() => localStorage.setItem('gvb-a11y-prefs', JSON.stringify({ theme: 'dark' })));
  await page.reload();
  await settle(page, 300);
  eq(await page.evaluate(() => document.documentElement.getAttribute('data-theme')), 'dark', 'the page is in the dark theme');
  for (const id of ['mix', 'short', 'meters']) {
    await page.evaluate(id => { window.cb.load(id); window.panel.setValues({ numbers: true }); }, id);
    eq((await a11yScan(page)).map(v => v.id + ': ' + v.nodes.join(', ')), [], `axe is clean (dark, ${id})`);
  }
  eq(page.__errs, [], 'no page or console errors in the dark theme');
  await page.evaluate(() => localStorage.removeItem('gvb-a11y-prefs'));
} finally {
  await browser.close();
  server.close();
}

console.log(failed ? `smoke-circuit-builder: ${passed} passed, ${failed} FAILED` : `smoke-circuit-builder: ${passed} passed`);
process.exit(failed ? 1 : 0);
