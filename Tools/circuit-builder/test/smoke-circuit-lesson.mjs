// smoke-circuit-lesson.mjs — 149 Circuit Builder in a real browser: S07 part 3 (AI-304). The presets are
// smoke-circuit-builder.mjs and building is smoke-circuit-build.mjs.
//
//   node Tools/circuit-builder/test/smoke-circuit-lesson.mjs   (npm run test:circuit-lesson)
//
// What it holds.
//   - THE DOTS: the page opens with them playing, one on every piece of wire that carries current and none on a
//     short or an open circuit; they move the way the arrows point (out of the battery's +), at 200 px a second for
//     each ampere and never over 300; while they play the arrows are not shown, and paused (the button, Space) the
//     arrows are and the dots are not; a snapshot shows the arrows; Space on the board places a part and leaves the
//     dots alone.
//   - REDUCED MOTION: the page opens paused, with an arrow on each wire, the current on each part's label and a
//     bulb's brightness as a number; Play is off (no flowing dots at all, S07 item 11: the button is disabled, Space
//     says why, the side column says why); turning the setting off takes the numbers off the labels and turns Play
//     back on. EVERY PRESET and twelve seeded random boards, at 1280x720, 1920x1080 and 1024x768: each part's label
//     is drawn with its current (a bulb's with its brightness too), or is counted in the side column's note, never
//     cut to its name in silence (AI-310: the AI-304 verifier found parallel's and the mix's bulbs cut to "Bulb A").
//   - A BLOWN BULB is drawn (smoked glass, a crack, "blown"), the banner says "A bulb has blown" (or how many), and
//     it STAYS blown when the voltage is lowered; Replace bulbs lights it again, says so, and says when the new bulb
//     blows too; Undo; the button is off when no bulb has blown.
//   - PREDICT: the three questions in turn (the button, the P key), each with the stage veiled until Reveal, the
//     answer and the board that shows it; Undo brings the teacher's board back.
//   - THE SHEET: one page (the preview's count is Chromium's PDF's), the 18 by 10 blank board, seven parts with
//     their symbols, the four-column table, two sentences with a blank each; every piece of it inside the page.
//   - THE LINK: a board built BY POINTER and a board built BY KEYBOARD each ride in ?circuit= and open as the same
//     board with the same numbers; an unchanged preset opens as that preset, a closed switch and a blown bulb
//     travel, the two toggles travel; CRAFTED LINKS ARE INERT (junk, another schema, markup, two parts on one edge,
//     a forty-first part: the page stays at its default, says the link was refused, and runs nothing); the Share
//     sheet opens; nothing is stored.
//   - THE LAYOUT for every state above at 1280x720, 1920x1080 and 1024x768 (_layout.mjs: stage text inside the
//     picture, none overlapping, none on a part or a wire, 24 px or more at 1280x720, side text inside its column);
//     360 px wide does not scroll sideways; axe clean in both themes. Run it again with FONTCONFIG_FILE pointing at
//     a DejaVu-only fonts.conf (as CI). Exits 1 on any failure.
//
// Port 9441.
/* global CircuitBoard, CircuitPresets -- the page's own modules, read inside page.evaluate() */
import { serve, launch, prepPage, settle, a11yScan } from '../../board-check/harness.mjs';
import { layoutProblems } from './_layout.mjs';

const PORT = 9441;
const BASE = `http://127.0.0.1:${PORT}`;
const URL_PAGE = BASE + '/Tools/149-circuit-builder.html';

let passed = 0, failed = 0;
const ok = (cond, label) => {
  if (cond) { passed++; return true; }
  failed++; console.log('  FAIL ' + label); return false;
};
const eq = (a, b, label) => ok(JSON.stringify(a) === JSON.stringify(b), `${label} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);
const pdfPageCount = buf => (buf.toString('latin1').match(/\/Type\s*\/Page[^s]/g) || []).length;

const VIEWS = [[1280, 720], [1920, 1080], [1024, 768]];
const CIRCUIT = ['current', 'power', 'req'];
const N = (c, r) => r * 18 + c;

const server = await serve(PORT);
const browser = await launch();
try {
  const page = await prepPage(browser, BASE, { width: 1920, height: 1080 });
  await page.addInitScript(() => { window.__printCalls = 0; window.print = () => { window.__printCalls++; }; });
  await page.goto(URL_PAGE);
  await settle(page, 300);
  const helpers = p => {
    const readout = id => p.textContent(`[data-sim-readout="${id}"] [data-sim-part="value"]`);
    return {
      readout, read: ids => Promise.all(ids.map(readout)),
      last: () => p.evaluate(() => window.live.last()),
      banner: () => p.getAttribute('#svg', 'data-banner'),
      net: () => p.evaluate(() => ({ preset: window.cb.state.preset, parts: window.cb.state.net.parts.map(q => [q.type, q.name, q.a, q.b, q.value]), wires: window.cb.state.net.wires.map(w => [Math.min(w[0], w[1]), Math.max(w[0], w[1])]) })),
      labels: () => p.evaluate(() => Object.fromEntries([...document.querySelectorAll('#labels text')].map(t => [t.getAttribute('data-label'), [...t.querySelectorAll('tspan')].map(s => s.textContent)]))),
      shown: sel => p.evaluate(sel => getComputedStyle(document.querySelector(sel)).display !== 'none', sel),
    };
  };
  const { readout, read, last, banner, net, labels, shown } = helpers(page);
  const at = (x, y) => page.evaluate(([x, y]) => { const r = document.getElementById('svg').getBoundingClientRect(), k = r.width / 900; return [r.left + x * k, r.top + y * k]; }, [x, y]);
  const dot = (c, r) => at(25 + 50 * c, 25 + 50 * r);
  const tile = name => page.evaluate(name => { const r = document.querySelector(`[data-tile="${name}"] .cb-tile-box`).getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 3]; }, name);
  const dragTile = async (name, c, r) => {
    await page.evaluate(() => scrollTo(0, 0));
    const from = await tile(name), to = await at(50 + 50 * c, 25 + 50 * r);
    await page.mouse.move(from[0], from[1]);
    await page.mouse.down();
    await page.mouse.move((from[0] + to[0]) / 2, (from[1] + to[1]) / 2, { steps: 4 });
    await page.mouse.move(to[0], to[1], { steps: 4 });
    await page.mouse.up();
  };
  const dragWire = async (...dots) => {
    await page.evaluate(() => scrollTo(0, 0));
    const first = await dot(...dots[0]);
    await page.mouse.move(first[0], first[1]);
    await page.mouse.down();
    for (const d of dots.slice(1)) { const p = await dot(...d); await page.mouse.move(p[0], p[1], { steps: 12 }); }
    await page.mouse.up();
  };
  const press = async (key, times = 1) => { for (let k = 0; k < times; k++) await page.keyboard.press(key); };
  const tabTo = async (want, back) => {
    for (let k = 0; k < 90; k++) {
      await page.keyboard.press(back ? 'Shift+Tab' : 'Tab');
      const here = await page.evaluate(() => { const e = document.activeElement; return { id: e.id, tile: e.getAttribute('data-tile') }; });
      if ((want.id && here.id === want.id) || (want.tile && here.tile === want.tile)) return true;
    }
    return false;
  };
  /* every dot: which wire it is on, where it is, and the speed it moves at */
  const flow = () => page.evaluate(() => window.cb.flow().map(d => ({ k: Number(d.el.getAttribute('data-flow')), x: Number(d.el.getAttribute('cx')), y: Number(d.el.getAttribute('cy')), ux: d.ux, uy: d.uy, speed: d.speed })));
  const speeds = async () => [...new Set((await flow()).map(d => Math.round(d.speed * 1000) / 1000))].sort((a, b) => a - b);

  /* ── the toolbar and the dots ── */
  eq(await page.evaluate(() => [...document.querySelectorAll('#bar button')].map(b => b.textContent)), ['Reset', 'Pause dots', 'Predict', 'Snapshot', 'Share', 'Fullscreen'], 'the toolbar: Reset, the dots, Predict, Snapshot, Share, Fullscreen');
  eq(await page.evaluate(() => [window.loop.running, document.getElementById('svg').classList.contains('is-flowing')]), [true, true], 'the page opens with the dots playing');
  eq([await shown('#flow'), await shown('#arrows')], [true, false], 'while they play the dots are shown and the arrows are not');
  const arrows0 = await page.evaluate(() => document.querySelectorAll('[data-arrow]').length);
  eq([(await flow()).length, arrows0 > 10], [arrows0, true], 'one dot on every piece of wire that has an arrow (' + arrows0 + ')');
  eq(await speeds(), [30], 'two bulbs in series, 0.150 A: every dot moves at 30 px a second (200 a second for each ampere)');
  const a0 = await flow();
  await settle(page, 400);
  const a1 = await flow();
  const moved = a0.map((d, i) => ({ dx: ((a1[i].x - d.x) * d.ux + 50) % 50, dy: ((a1[i].y - d.y) * d.uy + 50) % 50, d }));
  ok(moved.every(m => (m.d.ux ? m.dx : m.dy) > 2 && (m.d.ux ? m.dx : m.dy) < 40), 'in 0.4 s every dot has moved forward along its wire (' + JSON.stringify(moved.slice(0, 2).map(m => [m.dx, m.dy])) + ')');
  ok(a1.filter(d => Math.abs(d.y - 125) < 0.01).every(d => d.ux === 1) && a1.filter(d => Math.abs(d.y - 475) < 0.01).every(d => d.ux === -1) && a1.filter(d => Math.abs(d.x - 175) < 0.01 && d.y < 275).every(d => d.uy === -1), 'conventional current: up out of the battery’s + terminal, right along the top, back along the bottom');
  ok(a1.every(d => d.x >= 24 && d.x <= 876 && d.y >= 24 && d.y <= 476), 'every dot is on the board');
  /* dots a wire's length apart on a run of wire: an even stream, with no jump from one piece to the next */
  const top = a1.filter(d => Math.abs(d.y - 125) < 0.01 && d.x > 380 && d.x < 570).map(d => d.x).sort((a, b) => a - b);
  ok(top.length >= 3 && top.slice(1).every((x, i) => Math.abs(x - top[i] - 50) < 0.6), 'along a run of wire the dots are 50 px apart (' + top.join(', ') + ')');
  await page.evaluate(() => window.cb.load('parallel'));
  eq(await speeds(), [60, 120], 'in parallel the battery’s 0.600 A moves its dots at 120 px a second and each 0.300 A branch at 60');
  await page.evaluate(() => {
    window.cb.load('empty');
    const B = window.CircuitBoard, n = window.cb.state.net, N = (c, r) => r * 18 + c;
    B.place(n, 'battery', N(3, 4), 1, { V: 9 });
    [7, 10, 13].forEach(c => { B.place(n, 'resistor', N(c, 4), 1, { R: 5 }); B.lay(n, N(c, 2), N(c, 4)); B.lay(n, N(c, 5), N(c, 7)); });
    B.lay(n, N(3, 4), N(3, 2)); B.lay(n, N(3, 2), N(13, 2)); B.lay(n, N(3, 5), N(3, 7)); B.lay(n, N(3, 7), N(13, 7));
    window.cb.refresh();
  });
  eq([await readout('current'), (await speeds()).pop()], ['5.400 A', 300], '5.400 A: the dots move at 300 px a second, the most they do');
  for (const id of ['short', 'switch']) {
    await page.evaluate(id => window.cb.load(id), id);
    eq([(await flow()).length, await page.evaluate(() => document.querySelectorAll('[data-arrow]').length)], [0, 0], `${id}: no dots and no arrows`);
  }
  await page.evaluate(() => window.cb.load('series'));
  await page.click('#play');
  eq([await page.textContent('#play'), await page.evaluate(() => window.loop.running), await shown('#flow'), await shown('#arrows'), await last()], ['Play dots', false, false, true, 'Dots paused. An arrow on each piece of wire that carries current shows its direction.'], 'the button pauses them: the arrows are shown instead, and it is said');
  const p0 = await flow();
  await settle(page, 200);
  eq(await flow(), p0, 'paused, nothing moves');
  await page.evaluate(() => document.activeElement.blur());
  await page.keyboard.press(' ');
  eq([await page.textContent('#play'), await page.evaluate(() => window.loop.running), await last()], ['Pause dots', true, 'Dots playing.'], 'Space plays them again');
  await page.focus('#board');
  const before = (await net()).parts.length;
  await page.keyboard.press(' ');
  eq([(await net()).parts.length, await page.evaluate(() => window.loop.running)], [before + 1, true], 'Space on the board places the chosen part and leaves the dots playing');
  await page.click('#undo');
  eq(await page.evaluate(() => { const s = document.getElementById('svg'); s.classList.add('is-shooting'); const out = [getComputedStyle(document.getElementById('flow')).display, getComputedStyle(document.getElementById('arrows')).display]; s.classList.remove('is-shooting'); return out; }), ['none', 'inline'], 'a snapshot shows the arrows, not the dots, so the picture says which way the current goes');
  ok(/Dots on the wires move the way conventional current flows: from the battery’s \+ terminal round to −/.test(await page.textContent('#arrowKey')), 'the key says the dots are conventional current, out of +');

  /* ── a blown bulb ── */
  await page.evaluate(() => window.cb.load('one'));
  eq([await page.isDisabled('#replace'), await page.evaluate(() => document.querySelectorAll('[data-blown]').length)], [true, 0], 'no bulb has blown: Replace bulbs is off');
  await page.click('[data-part="battery"]');
  await page.click('[data-sim-control="volts"] input[value="9"]');
  eq([await banner(), await page.evaluate(() => document.querySelector('[data-text="banner"]').textContent), await last()], ['blown', 'A bulb has blown', 'Battery is now 9.00 volts. A bulb has blown. Open circuit: no complete loop, so no current.'], '9.00 V on one bulb: the banner says “A bulb has blown”, and it is announced');
  eq(await page.evaluate(() => { const g = document.querySelector('[data-part="A"]'); return [g.querySelectorAll('[data-blown]').length, g.querySelector('.cb-glass').classList.contains('is-blown'), g.querySelectorAll('[data-glow]').length, g.querySelectorAll('.cb-filament').length]; }), [1, true, 0, 2], 'the bulb is drawn blown: smoked glass, a crack, the filament in two pieces, no glow');
  eq([(await labels()).A, await page.getAttribute('#svg', 'aria-label'), await page.isDisabled('#replace')], [['Bulb A', 'blown'], 'Your own circuit. A bulb has blown. Open circuit: no complete loop, so no current.', false], 'its label and the picture’s description say so, and Replace bulbs is on');
  await page.click('[data-sim-control="volts"] input[value="3"]');
  eq([await banner(), await read(CIRCUIT), (await labels()).A, (await net()).parts[1][4]], ['blown', ['0.000 A', '0.000 W', 'Infinite: no complete loop'], ['Bulb A', 'blown'], { blown: true }], 'lower the battery to 3.00 V: the bulb STAYS blown (part 2 lit it again here)');
  await page.evaluate(() => window.panel.setValues({ schematic: true }));
  eq(await page.evaluate(() => { const g = document.querySelector('[data-part="A"]'); return [g.querySelectorAll('[data-blown]').length, g.querySelectorAll('.cb-filament').length]; }), [1, 4], 'as a schematic symbol it is drawn blown too (the cross in pieces, a crack)');
  await page.evaluate(() => window.panel.setValues({ schematic: false }));
  await page.click('#replace');
  eq([await banner(), await read(CIRCUIT), await last(), await page.isDisabled('#replace'), (await net()).parts[1][4]], ['', ['0.300 A', '0.900 W', '10 Ω'], '1 bulb replaced. Battery current 0.300 amperes, total power 0.900 watts.', true, {}], 'Replace bulbs: a new bulb lights at 0.300 A, it is said, and the button is off again');
  await page.click('#undo');
  eq([await banner(), (await labels()).A], ['blown', ['Bulb A', 'blown']], 'Undo: the blown bulb is back');
  await page.click('[data-part="battery"]');
  await page.click('[data-sim-control="volts"] input[value="9"]');
  await page.click('#replace');
  eq([await banner(), await last()], ['blown', '1 bulb replaced. A bulb has blown: more than 6.75 volts is across it. Lower the battery voltage, then replace again. Open circuit: no complete loop, so no current.'], 'Replace bulbs with 9.00 V still on: the new bulb blows too, and the page says what to do');
  const blownBoards = {
    'one bulb blown': () => { window.cb.load('one'); const B = window.CircuitBoard, n = window.cb.state.net; B.setValue(n, 'battery', { V: 9 }); },
    'two bulbs blown in parallel': () => { window.cb.load('parallel'); const B = window.CircuitBoard, n = window.cb.state.net; B.setValue(n, 'battery', { V: 9 }); },
    'the mix on 9.00 V': () => { window.cb.load('mix'); const B = window.CircuitBoard, n = window.cb.state.net; B.setValue(n, 'battery', { V: 9 }); },
    'a series pair on 9.00 V': () => { window.cb.load('series'); const B = window.CircuitBoard, n = window.cb.state.net; B.setValue(n, 'battery', { V: 9 }); }
  };
  await page.evaluate(blownBoards['two bulbs blown in parallel']); await page.evaluate(() => window.cb.refresh());
  eq([await banner(), await page.evaluate(() => document.querySelector('[data-text="banner"]').textContent), await page.evaluate(() => document.querySelectorAll('[data-blown]').length)], ['blown', '2 bulbs have blown', 2], 'two bulbs in parallel on 9.00 V: “2 bulbs have blown”, both drawn blown');
  await page.evaluate(blownBoards['a series pair on 9.00 V']); await page.evaluate(() => window.cb.refresh());
  eq([await banner(), await read(CIRCUIT)], ['', ['0.450 A', '4.050 W', '20 Ω']], 'two bulbs in series on 9.00 V have 4.50 V each: neither blows');
  await page.evaluate(blownBoards['the mix on 9.00 V']); await page.evaluate(() => window.cb.refresh());
  eq([await banner(), await page.evaluate(() => window.cb.state.sol.blown)], ['', []], 'the mix on 9.00 V: bulb A has 6.00 V, under 6.75, and none blows');
  await page.click('#reset');
  eq([await banner(), await page.isDisabled('#replace'), await page.inputValue('#circuit')], ['', true, 'series'], 'Reset: no blown bulb');

  /* ── predict ── */
  await dragTile('resistor', 8, 6);
  const mine = await net();
  const depth = await page.evaluate(() => window.cb.undoDepth());
  const gate = () => page.evaluate(() => { const r = document.querySelector('.sim-predict'); const t = s => { const e = r.querySelector(`[data-sim-part="${s}"]`); return e && !e.hidden ? e.textContent : null; }; return { open: !r.hidden, q: t('question'), choices: [...r.querySelectorAll('.sim-predict-choice')].map(b => b.textContent), answer: t('answer'), explain: t('explain'), veiled: document.getElementById('svg').classList.contains('sim-veiled') && document.querySelector('#outs .sim-readouts').classList.contains('sim-veiled') && document.getElementById('what').classList.contains('sim-veiled') }; });
  eq((await gate()).open, false, 'no question is shown until Predict is pressed');
  await page.click('#predict');
  let g = await gate();
  eq([g.open, g.q, g.choices, g.answer, g.veiled], [true, 'Two identical bulbs on a 3 V battery, first in series, then in parallel. Which pair is brighter?', ['The pair in series', 'The pair in parallel', 'The same'], null, true], 'Predict asks the first question, with the stage, the readouts and the description veiled');
  eq((await net()).preset, 'parallel', 'behind the veil, the board is the parallel pair');
  await page.click('.sim-predict-choice >> nth=0');
  eq(await page.textContent('[data-sim-part="chosen"]'), 'Class chose: The pair in series', 'the teacher records what the class chose');
  await page.click('[data-sim-part="reveal"]');
  g = await gate();
  eq([g.answer, g.veiled, await read(CIRCUIT)], ['Answer: The pair in parallel', false, ['0.600 A', '1.800 W', '5 Ω']], 'Reveal: the answer, and the parallel pair on the stage (0.600 A)');
  ok(/0\.900 W/.test(g.explain) && /0\.225 W/.test(g.explain) && /a quarter as much, so it is drawn half as bright/.test(g.explain), 'the explanation gives both powers: 0.900 W each in parallel, 0.225 W each in series, a quarter');
  await page.evaluate(() => document.activeElement.blur());
  await page.keyboard.press('p');
  g = await gate();
  eq([g.q, g.choices, g.veiled, g.answer], ['Two bulbs are lit in a series circuit. One bulb is removed. The other bulb:', ['Stays lit', 'Goes out'], true, null], 'the P key asks the second question');
  await page.click('[data-sim-part="reveal"]');
  g = await gate();
  eq([g.answer, await banner(), (await net()).parts.map(p => p[1]), await read(CIRCUIT)], ['Answer: Goes out', 'open', ['Battery', 'Bulb A'], ['0.000 A', '0.000 W', 'Infinite: no complete loop']], 'Reveal: it goes out; the board is the series pair with bulb B taken out, open, bulb A dark');
  ok(/In a parallel circuit .* the other bulb would stay lit/.test(g.explain), 'and the explanation says a parallel bulb would stay lit');
  await page.click('#predict');
  g = await gate();
  eq([g.q, g.choices], ['An ammeter before a bulb reads 0.300 A. A second ammeter, after the bulb, reads:', ['Less', 'The same', 'More']], 'the third question');
  await page.click('[data-sim-part="reveal"]');
  g = await gate();
  eq([g.answer, await labels()], ['Answer: The same', { p1: ['Battery', '3.00 V'], p2: ['Ammeter', '0.300 A'], p3: ['Bulb A'], p4: ['Ammeter 2', '0.300 A'] }], 'Reveal: the same; the board has an ammeter each side of the bulb, both reading 0.300 A');
  const said = await page.evaluate(() => document.body.innerText);
  ok(!/used up|uses up|electrons?\b|NGSS|MS-PS|score|points\b/i.test(said), 'no text says current is used up, draws electrons, cites a standard code or keeps a score');
  await page.click('#predict');
  eq((await gate()).q, 'Two identical bulbs on a 3 V battery, first in series, then in parallel. Which pair is brighter?', 'a fourth press goes round to the first question');
  await page.click('[data-sim-part="close"]');
  eq((await gate()).open, false, 'Close puts the question away');
  await press('Control+z', await page.evaluate(() => window.cb.undoDepth()) - depth);
  eq(await net(), mine, 'Undo, once for each board a question put up, brings the teacher’s own board back');

  /* ── the layout: the blown boards, the predict boards and the open question, reduced motion's labels ── */
  for (const reduce of [false, true]) {
    await page.emulateMedia({ reducedMotion: reduce ? 'reduce' : 'no-preference' });
    for (const [w, h] of VIEWS) {
      await page.setViewportSize({ width: w, height: h });
      await settle(page, 200);
      const bad = [];
      let checked = 0;
      const states = Object.entries(blownBoards).map(([name, fn]) => [name, fn]);
      ['one', 'series', 'parallel', 'mix', 'switch', 'short', 'meters'].forEach(id => states.push(['preset ' + id, id]));
      for (const [name, how] of states) for (const numbers of [false, true]) for (const schematic of [false, true]) {
        if (typeof how === 'string') await page.evaluate(id => window.cb.load(id), how); else await page.evaluate(how);
        await page.evaluate(({ numbers, schematic }) => { window.panel.setValues({ numbers, schematic }); window.cb.refresh(); }, { numbers, schematic });
        bad.push(...await page.evaluate(layoutProblems, { tag: `${name}${numbers ? ' numbers' : ''}${schematic ? ' schematic' : ''}${reduce ? ' reduced' : ''}`, w }));
        checked++;
      }
      await page.evaluate(() => { window.panel.setValues({ numbers: false, schematic: false }); window.cb.reset(); });
      for (let q = 0; q < 3; q++) {
        await page.click('#predict');
        bad.push(...await page.evaluate(layoutProblems, { tag: `question ${q + 1}${reduce ? ' reduced' : ''}`, w }));
        const box = await page.evaluate(() => { const r = document.querySelector('.sim-predict').getBoundingClientRect(), p = document.getElementById('panel').getBoundingClientRect(), b = document.querySelector('[data-sim-part="reveal"]').getBoundingClientRect(); return [r.left >= p.left - 1 && r.right <= p.right + 1, b.bottom <= innerHeight, [...document.querySelectorAll('.sim-predict button')].every(e => e.scrollWidth <= e.clientWidth + 1)]; });
        eq(box, [true, true, true], `${w}x${h}${reduce ? ' reduced' : ''}, question ${q + 1}: the question is inside the side column, its Reveal button on screen, every choice inside its button`);
        await page.click('[data-sim-part="reveal"]');
        bad.push(...await page.evaluate(layoutProblems, { tag: `answer ${q + 1}${reduce ? ' reduced' : ''}`, w }));
        checked += 2;
      }
      await page.click('[data-sim-part="close"]');
      eq(bad.slice(0, 12), [], `${w}x${h}${reduce ? ', reduced motion' : ''}: every stage text inside the picture, none overlapping, none on a part or a wire, side text inside its column, for all ${checked} states (${bad.length} problems)`);
      const bar = await page.evaluate(() => { const b = [...document.querySelectorAll('#bar button')].map(e => e.getBoundingClientRect()); return [b.every(r => r.right <= innerWidth && r.left >= 0), b.every((r, i) => !i || r.left >= b[i - 1].right - 0.5 || r.top >= b[i - 1].bottom - 0.5), [...document.querySelectorAll('#bar button, .cb-tools button')].every(e => e.scrollWidth <= e.clientWidth + 1)]; });
      eq(bar, [true, true, true], `${w}x${h}${reduce ? ' reduced' : ''}: the toolbar’s buttons are on screen, do not overlap, and hold their words`);
      await page.evaluate(() => window.cb.reset());
      const bottom = await page.evaluate(() => document.getElementById('stage').getBoundingClientRect().bottom);
      ok(bottom <= h + 1, `${w}x${h}${reduce ? ' reduced' : ''}: the stage, tray included, is whole on screen (bottom ${Math.round(bottom)})`);
    }
  }
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.setViewportSize({ width: 1920, height: 1080 });

  /* ── reduced motion: the page opens paused, with arrows and the current on every label ── */
  const rp = await prepPage(browser, BASE, { width: 1280, height: 720 });
  await rp.emulateMedia({ reducedMotion: 'reduce' });
  await rp.goto(URL_PAGE);
  await settle(rp, 300);
  const R = helpers(rp);
  eq([await rp.evaluate(() => window.loop.running), await rp.textContent('#play'), await R.shown('#arrows'), await R.shown('#flow')], [false, 'Play dots', true, false], 'reduced motion: the page opens paused, with an arrow on each wire and no dots');
  eq(await R.labels(), { battery: ['Battery', '3.00 V', '0.150 A'], A: ['Bulb A', '0.150 A', '33% bright'], B: ['Bulb B', '0.150 A', '33% bright'] }, 'each part’s label carries its current, and a bulb’s its brightness as a number');
  await rp.evaluate(() => window.cb.load('meters'));
  eq(await R.labels(), { battery: ['Battery', '4.50 V', '0.225 A'], AM: ['Ammeter', '0.225 A'], R: ['Resistor', '20 Ω', '0.225 A'], VM: ['Voltmeter, 4.50 V', '0.000 A'] }, 'the meters practice: the resistor’s and the voltmeter’s labels carry their current (the voltmeter’s on two lines, which is where it has room)');
  await rp.evaluate(() => window.cb.load('switch'));
  eq((await R.labels()).S, ['Switch', 'open', '0.000 A'], 'an open switch: 0.000 A');
  await rp.evaluate(() => window.cb.load('parallel'));
  eq(await R.labels(), { battery: ['Battery', '3.00 V', '0.600 A'], A: ['Bulb A', '0.300 A', '67% bright'], B: ['Bulb B', '0.300 A', '67% bright'] }, 'two bulbs in parallel: both bulbs’ labels carry their current and brightness (the AI-304 verifier saw "Bulb A" and "Bulb B" alone)');
  await rp.evaluate(() => window.cb.load('mix'));
  eq(await R.labels(), { battery: ['Battery', '4.50 V', '0.300 A'], A: ['Bulb A', '0.300 A', '67% bright'], B: ['Bulb B', '0.150 A', '33% bright'], C: ['Bulb C', '0.150 A', '33% bright'] }, 'the mix: B’s and C’s labels carry their current and brightness too');
  await rp.evaluate(() => window.cb.load('series'));
  eq([await rp.isDisabled('#play'), await rp.isHidden('#motionNote')], [true, false], 'Play is off under reduced motion, and the side column says why');
  await rp.click('#play', { force: true });
  await rp.focus('#svg'); await rp.keyboard.press(' ');
  await settle(rp, 300);
  eq([await rp.evaluate(() => window.loop.running), await R.shown('#flow'), await R.shown('#arrows'), await R.last()], [false, false, true, 'Reduced motion is on, so no moving dots are shown. An arrow on each piece of wire that carries current shows its direction, and each label carries its current.'], 'neither the button nor Space starts the dots under reduced motion: the arrows stay, and Space says why');
  await rp.emulateMedia({ reducedMotion: 'no-preference' });
  await settle(rp, 300);
  eq(await R.labels(), { battery: ['Battery', '3.00 V'], A: ['Bulb A'], B: ['Bulb B'] }, 'the setting turned off while the page is open: the labels stop carrying the current');
  eq([await rp.isDisabled('#play'), await rp.isHidden('#motionNote')], [false, true], 'and Play is on again, the note gone');
  await rp.click('#play');
  eq([await rp.evaluate(() => window.loop.running), await R.shown('#flow')], [true, true], 'Play plays the dots');
  const r0 = await rp.evaluate(() => window.cb.flow()[0].el.getAttribute('cy'));
  await settle(rp, 300);
  ok(await rp.evaluate(() => window.cb.flow()[0].el.getAttribute('cy')) !== r0, 'and they move');
  await rp.emulateMedia({ reducedMotion: 'reduce' });
  await settle(rp, 300);
  eq([await rp.evaluate(() => window.loop.running), (await R.labels()).A, await R.last()], [false, ['Bulb A', '0.150 A', '33% bright'], 'Dots paused: reduced motion is on. An arrow on each piece of wire that carries current shows its direction.'], 'turned on while the dots play: they pause, the labels carry the current, and it is said');

  /* every preset and twelve seeded random boards: each label carries the current, or is counted (AI-310) */
  const RANDOM = 12;
  for (const [w, h] of VIEWS) {
    await rp.setViewportSize({ width: w, height: h });
    await settle(rp, 200);
    const boards = ['one', 'series', 'parallel', 'mix', 'switch', 'short', 'meters'].map(id => ['preset ' + id, id]);
    for (let k = 0; k < RANDOM; k++) boards.push(['random board ' + (k + 1), k + 1]);
    const bad = [];
    let randomParts = 0, randomCarry = 0;
    for (const [name, how] of boards) {
      const seen = await rp.evaluate(how => {
        if (typeof how === 'string') window.cb.load(how);
        else {
          /* a small seeded generator: the same twelve boards on every run */
          let x = how * 2654435761 % 4294967296 || 1;
          const rnd = n => { x ^= x << 13; x >>>= 0; x ^= x >>> 17; x ^= x << 5; x >>>= 0; return x % n; };
          window.cb.load('empty');
          const B = window.CircuitBoard, n = window.cb.state.net, T = B.TYPES, N = (c, r) => r * 18 + c;
          const parts = 3 + rnd(6), at = [];
          for (let q = 0; q < parts; q++) {
            const type = q === 0 ? 'battery' : T[1 + rnd(T.length - 1)];
            const res = B.place(n, type, N(1 + rnd(16), rnd(10)), rnd(4), { V: [1.5, 3, 4.5][rnd(3)], R: 10, closed: rnd(2) === 1 });
            if (res.ok) at.push([res.part.a, res.part.b]);
          }
          /* wire each part's far end to the next part's near end, round the loop */
          for (let q = 0; q < at.length; q++) B.lay(n, at[q][1], at[(q + 1) % at.length][0]);
        }
        window.cb.refresh();
        const S = window.cb.state, labels = {};
        document.querySelectorAll('#labels text').forEach(t => { labels[t.getAttribute('data-label')] = [...t.querySelectorAll('tspan')].map(s => s.textContent); });
        const note = document.getElementById('hiddenNote').hidden ? '' : document.getElementById('hiddenNote').textContent;
        return { parts: S.net.parts.map(p => ({ id: p.id, type: p.type, blown: !!(p.value && p.value.blown) })), labels, hidden: S.hidden, cut: S.cut || 0, note };
      }, how);
      const tag = `${w}x${h}, ${name}`;
      let short = 0;
      for (const p of seen.parts) {
        const l = seen.labels[p.id];
        if (!l) continue;
        const text = l.join(' | ');
        const current = /\d A\b|shorted|too large|blown/.test(text), bright = p.type !== 'bulb' || /\d+% bright|brightness \d+%|blown/.test(text);
        if (!current || !bright) short++;
      }
      if (seen.parts.length - Object.keys(seen.labels).length !== seen.hidden) bad.push(`${tag}: ${seen.parts.length - Object.keys(seen.labels).length} labels missing, ${seen.hidden} counted`);
      if (short !== seen.cut) bad.push(`${tag}: ${short} labels without their current or brightness, ${seen.cut} counted (${JSON.stringify(seen.labels)})`);
      const wantNote = (seen.hidden ? (seen.hidden === 1 ? '1 label is not drawn' : seen.hidden + ' labels are not drawn') : '') + (seen.cut ? (seen.cut === 1 ? '1 label is shortened' : seen.cut + ' labels are shortened') : '');
      if ((seen.hidden || seen.cut) ? !(seen.note.replace(/: [^.]*\. ?/g, '').startsWith(wantNote) && seen.note.endsWith('Click a part to read it here.')) : seen.note !== '') bad.push(`${tag}: the note says "${seen.note}"`);
      if (typeof how === 'string' && (seen.hidden || seen.cut)) bad.push(`${tag}: a preset with a label not drawn in full`);
      if (typeof how !== 'string') { randomParts += seen.parts.length; randomCarry += seen.parts.length - seen.hidden - short; }
      bad.push(...await rp.evaluate(layoutProblems, { tag: name + ' reduced', w }));
    }
    ok(randomParts >= RANDOM * 3 && randomCarry >= randomParts / 2, `${w}x${h}: the random boards are real boards (${randomParts} parts, ${randomCarry} labels drawn with their current)`);
    eq(bad.slice(0, 12), [], `${w}x${h}, reduced motion: every preset and ${RANDOM} random boards: each label is drawn with its current (a bulb’s with its brightness), or counted in the side column’s note; no preset loses one; the layout holds (${bad.length} problems)`);
  }
  eq(rp.__errs, [], 'no page or console errors under reduced motion');
  await rp.close();

  /* ── the sheet ── */
  await page.setViewportSize({ width: 1100, height: 900 });
  await page.click('#preview');
  await page.waitForSelector('dialog.pk-preview[data-pk-pages]', { timeout: 30000 });
  await settle(page, 100);
  eq(Number(await page.getAttribute('dialog.pk-preview', 'data-pk-pages')), 1, 'Preview pages: the worksheet is one page');
  eq(await page.evaluate(() => { const a = document.getElementById('printArea'); return [a.querySelectorAll('.cb-sheet-board circle').length, [...a.querySelectorAll('.cb-sheet-parts li')].map(li => li.textContent), [...a.querySelectorAll('.sim-sheet-data th')].map(t => t.textContent), [...a.querySelectorAll('.sim-sheet-data tbody tr')].map(tr => [tr.children.length, tr.children[0].textContent]), [...a.querySelectorAll('.cb-sheet-line')].map(l => [l.textContent, l.querySelectorAll('.sim-sheet-blank').length])]; }),
    [180, ['Battery (long line: +)', 'Bulb', 'Resistor', 'Switch (open)', 'AAmmeter', 'VVoltmeter', 'Wire'], ['Circuit', 'Predicted brightness of each bulb', 'Measured battery current (A)', 'Measured voltage across one bulb (V)'],
      [[4, 'One bulb, 4.5 V battery'], [4, 'Two bulbs in series, 3.0 V battery'], [4, 'Two bulbs in parallel, 3.0 V battery'], [4, 'My own circuit']],
      [['In series the current is  everywhere.', 1], ['In parallel the voltage across each branch is .', 1]]],
    'the sheet: a blank board of 180 dots, seven parts with their symbols, the four-column table with a row for each circuit, two sentences with a blank each');
  ok(await page.evaluate(() => [...document.querySelectorAll('#printArea .cb-sheet-parts svg')].every(s => s.children.length > 0)), 'every part on the sheet has its symbol drawn');
  await page.click('.pk-preview-print');
  await page.waitForFunction(() => window.__printCalls > 0, null, { timeout: 15000 });
  eq(pdfPageCount(await page.pdf({ preferCSSPageSize: true })), 1, 'and Chromium’s PDF is one page');
  await page.emulateMedia({ media: 'print' });
  const paper = await page.evaluate(() => {
    const a = document.getElementById('printArea'), ar = a.getBoundingClientRect(), bad = [];
    const inside = (r, o) => r.left >= o.left - 0.5 && r.right <= o.right + 0.5 && r.top >= o.top - 0.5 && r.bottom <= o.bottom + 0.5;
    a.querySelectorAll('h1, h2, p, caption, th, td, li, .cb-sheet-board, .sim-sheet-data, .cb-sheet-parts svg').forEach(e => {
      const r = e.getBoundingClientRect();
      if (!inside(r, ar)) bad.push('outside the page: ' + (e.textContent || e.className.baseVal || e.tagName).slice(0, 30));
      if (e.scrollWidth > e.clientWidth + 1 && e.tagName !== 'svg' && getComputedStyle(e).display !== 'inline') bad.push('wider than its box: ' + e.textContent.slice(0, 30));
    });
    const walker = document.createTreeWalker(a, NodeFilter.SHOW_TEXT);
    for (let nd; (nd = walker.nextNode());) {
      if (!nd.textContent.trim() || nd.parentElement.closest('svg')) continue;
      const own = nd.parentElement.closest('td, th, li, p, h1, h2, caption').getBoundingClientRect(), range = document.createRange();
      range.selectNodeContents(nd);
      /* sideways only: a line's own box is taller than a heading's tight line-height, which is not text leaving its cell */
      for (const r of range.getClientRects()) if (r.width && (r.left < own.left - 0.5 || r.right > own.right + 0.5)) { bad.push('text outside its own box: ' + nd.textContent.trim().slice(0, 30)); break; }
    }
    const list = a.querySelector('.cb-sheet-list').getBoundingClientRect(), board = a.querySelector('.cb-sheet-draw').getBoundingClientRect(), table = a.querySelector('.sim-sheet-data').getBoundingClientRect();
    if (list.left < board.right) bad.push('the parts list lies on the board');
    if (table.top < Math.max(list.bottom, board.bottom)) bad.push('the table lies on the board or the parts list');
    const lis = [...a.querySelectorAll('.cb-sheet-parts li')].map(e => e.getBoundingClientRect());
    lis.forEach((r, i) => { if (i && r.top < lis[i - 1].bottom - 0.5) bad.push('two parts overlap'); });
    return bad;
  });
  eq(paper, [], 'on paper every heading, cell, part and sentence is inside the page and its own box, and nothing overlaps');
  await page.emulateMedia({ media: 'screen' });
  if (await page.evaluate(() => { const d = document.querySelector('dialog.pk-preview'); return !!(d && d.open); })) await page.click('.pk-preview-close');
  await page.evaluate(() => { window.__printCalls = 0; });
  await page.click('#print');
  eq(await page.evaluate(() => [window.__printCalls, document.querySelectorAll('#printArea .cb-sheet-board').length]), [1, 1], 'Print worksheet builds the sheet and prints');
  await page.setViewportSize({ width: 1920, height: 1080 });

  /* ── the link: a board built by pointer ── */
  /* the link the share sheet would make (it escapes the + and / of the base64, which a hand-made address would not) */
  const linkFor = p => page.evaluate(p => StateLink.buildShareUrl('circuit', p), p);
  const sp = await prepPage(browser, BASE, { width: 1280, height: 720 });
  const SP = helpers(sp);
  const arrive = async payload => { await sp.goto(await linkFor(payload)); await settle(sp, 300); };
  const sameBoard = (a, b) => JSON.stringify([a.parts.map(p => p.slice(0, 5)), a.wires.slice().sort()]) === JSON.stringify([b.parts.map(p => p.slice(0, 5)), b.wires.slice().sort()]);
  await page.selectOption('#circuit', 'empty');
  await dragTile('battery', 3, 5);
  await page.click('#rotate');
  await page.click('[data-sim-control="volts"] input[value="4.5"]');
  await dragTile('bulb', 6, 2);
  await dragTile('resistor', 10, 2);
  await page.click('[data-sim-control="ohms"] input[value="20"]');
  await dragTile('switch', 13, 2);
  await page.click('[data-part="p4"]');
  await page.click('[data-tile="wire"]');
  await dragWire([3, 5], [3, 2], [6, 2]);
  await dragWire([7, 2], [10, 2]);
  await dragWire([11, 2], [13, 2]);
  await dragWire([14, 2], [15, 2], [15, 9], [3, 9], [3, 6]);
  await page.click('[data-tile="wire"]');
  eq([await read(CIRCUIT), (await net()).parts.map(p => [p[0], p[4]])], [['0.150 A', '0.675 W', '30 Ω'], [['battery', { V: 4.5 }], ['bulb', {}], ['resistor', { R: 20 }], ['switch', { closed: true }]]], 'built by pointer: a 4.50 V battery, a bulb, a 20 ohm resistor and a closed switch in series, 0.150 A');
  const byPointer = await net();
  let pay = await page.evaluate(() => window.simState.payload());
  eq([Object.keys(pay.values), typeof pay.values.net, /^[0-9a-z_-]+$/.test(pay.values.net), pay.values.preset], [['net', 'preset', 'numbers', 'schematic'], 'string', true, 'own'], 'the link carries the board as one short string, the preset’s id and the two toggles');
  const url = await page.evaluate(p => StateLink.buildShareUrl('circuit', p), pay);
  ok(url.length < 600, 'that link is ' + url.length + ' characters');
  await arrive(pay);
  ok(sameBoard(await SP.net(), byPointer), 'opened from its link, the pointer-built board is the same board: every part, place, value and name, every wire');
  eq([await SP.read(CIRCUIT), await sp.inputValue('#circuit'), await sp.evaluate(() => location.search)], [['0.150 A', '0.675 W', '30 Ω'], 'own', ''], 'with the same numbers, as the teacher’s own circuit, and the address is clean again');
  eq(await sp.textContent('#shareNote'), 'Opened a shared circuit with 4 parts and 34 pieces of wire. Nothing is stored on this device.', 'and the page says what it opened');
  eq(await SP.last(), 'Opened a shared circuit. Your own circuit. Battery current 0.150 amperes, total power 0.675 watts.', 'and announces it');
  eq(await sp.evaluate(() => window.cb.undoDepth()), 0, 'with nothing to undo');

  /* ── the link: a board built by keyboard alone ── */
  await page.focus('#circuit');
  await page.selectOption('#circuit', 'empty');
  ok(await tabTo({ id: 'board' }, true), 'the keyboard reaches the board');
  await page.keyboard.press('Home'); await press('ArrowUp', 9);
  await press('ArrowRight', 3); await press('ArrowDown', 5);
  ok(await tabTo({ tile: 'battery' }), 'and the Battery tile');
  await page.keyboard.press('Enter');
  await page.keyboard.press('r');
  ok(await tabTo({ id: 'board' }, true), 'back to the board');
  await press('ArrowUp', 3); await press('ArrowRight', 3);
  ok(await tabTo({ tile: 'bulb' }), 'the Bulb tile');
  await page.keyboard.press('Enter');
  ok(await tabTo({ id: 'board' }, true), 'the board again');
  await page.keyboard.press('w');
  await press('ArrowLeft', 3); await press('ArrowDown', 3);
  await page.keyboard.press('w');
  await press('ArrowDown', 1);
  await page.keyboard.press('w');
  await press('ArrowDown', 3); await press('ArrowRight', 4); await press('ArrowUp', 7);
  await page.keyboard.press('w');
  eq([await read(CIRCUIT), (await net()).parts.map(p => p.slice(0, 4)), (await net()).wires.length], [['0.450 A', '2.025 W', '10 Ω'], [['battery', 'Battery', N(3, 5), N(3, 6)], ['bulb', 'Bulb A', N(6, 2), N(7, 2)]], 20], 'built by keyboard alone: a 4.50 V battery and one bulb in a loop of 20 pieces of wire, 0.450 A');
  const byKeys = await net();
  await page.evaluate(() => window.panel.setValues({ numbers: true, schematic: true }));
  await arrive(await page.evaluate(() => window.simState.payload()));
  ok(sameBoard(await SP.net(), byKeys), 'opened from its link, the keyboard-built board is the same board');
  eq([await SP.read(CIRCUIT), await sp.evaluate(() => window.panel.values())], [['0.450 A', '2.025 W', '10 Ω'], { volts: '3', ohms: '10', numbers: true, schematic: true }], 'with the same numbers, and the two toggles as they were sent');
  await page.evaluate(() => window.panel.setValues({ numbers: false, schematic: false }));

  /* ── the link: presets, a closed switch, a blown bulb, an empty board ── */
  await page.evaluate(() => window.cb.load('mix'));
  await arrive(await page.evaluate(() => window.simState.payload()));
  eq([await sp.inputValue('#circuit'), await SP.labels(), await sp.textContent('#what') === await page.textContent('#what')], ['mix', await labels(), true], 'an unchanged preset opens as that preset: its name in the menu, its labels where the preset puts them, its own words');
  await page.evaluate(() => window.cb.load('switch'));
  await page.click('[data-part="S"]');
  await arrive(await page.evaluate(() => window.simState.payload()));
  eq([await sp.inputValue('#circuit'), (await SP.labels()).S, await SP.read(CIRCUIT)], ['switch', ['Switch', 'closed'], ['0.450 A', '2.025 W', '10 Ω']], 'the switch preset with its switch closed opens as the preset, closed, 0.450 A');
  await page.evaluate(() => window.cb.load('one'));
  await page.click('[data-part="battery"]');
  await page.click('[data-sim-control="volts"] input[value="9"]');
  await page.click('[data-sim-control="volts"] input[value="3"]');
  await arrive(await page.evaluate(() => window.simState.payload()));
  eq([await sp.inputValue('#circuit'), await SP.banner(), (await SP.net()).parts.map(p => p[4]), await sp.isDisabled('#replace')], ['own', 'blown', [{ V: 3 }, { blown: true }], false], 'a blown bulb travels: the board opens with it blown on a 3.00 V battery, and Replace bulbs on');
  await sp.click('#replace');
  eq(await SP.read(CIRCUIT), ['0.300 A', '0.900 W', '10 Ω'], 'and replacing it there lights it');
  await page.evaluate(() => window.cb.load('empty'));
  await arrive(await page.evaluate(() => window.simState.payload()));
  eq([await sp.inputValue('#circuit'), (await SP.net()).parts.length], ['empty', 0], 'an empty board opens as Empty board');

  /* ── crafted links are inert ── */
  const series = await page.evaluate(() => CircuitBoard.pack(CircuitPresets.get('series')));
  const fortyOne = await page.evaluate(() => { const B = CircuitBoard, n = { parts: [], wires: [] }; for (let k = 0; k < 40; k++) B.place(n, 'bulb', (k % 9) * 2 + Math.floor(k / 9) * 36, 0); return B.pack(n).replace('-', 'l4y000-'); });
  const CRAFTED = [
    ['another schema', { schema: 2, values: { net: series } }],
    ['no values', { schema: 1 }],
    ['a board that is not a string', { schema: 1, values: { net: { parts: [{ type: 'bulb', a: 0, b: 1 }], wires: [] } } }],
    ['markup for a board', { schema: 1, values: { net: '<img src=x onerror="window.__pwned=1">' } }],
    ['a board cut short', { schema: 1, values: { net: series.slice(0, -1) } }],
    ['two parts on one edge', { schema: 1, values: { net: '1l00000l00001-' } }],
    ['a part off the board', { schema: 1, values: { net: '1l0h000-' } }],
    ['a battery of 12 V', { schema: 1, values: { net: '1b00050-' } }],
    ['a forty-first part', { schema: 1, values: { net: fortyOne } }],
    ['a wire laid twice', { schema: 1, values: { net: '1-000000' } }]
  ];
  for (const [why, payload] of CRAFTED) {
    await arrive(payload);
    eq([await sp.inputValue('#circuit'), (await SP.net()).parts.map(p => p[1]), await sp.evaluate(() => { const n = document.getElementById('shareNote'); return !n.hidden && n.classList.contains('error') && n.textContent.length > 10; }), await sp.evaluate(() => [!!window.__pwned, document.querySelectorAll('img[src="x"]').length])],
      ['series', ['Battery', 'Bulb A', 'Bulb B'], true, [false, 0]], `a link with ${why} is refused: the page stays at its default, says so, and runs nothing`);
  }
  await sp.goto(URL_PAGE + '?circuit=%3Cscript%3Ealert(1)%3C/script%3E');
  await settle(sp, 300);
  eq([await sp.inputValue('#circuit'), await sp.evaluate(() => !!window.__pwned)], ['series', false], 'junk in the address is refused too');
  await arrive({ schema: 1, values: { net: series, preset: '<img src=x onerror="window.__pwned=1">', numbers: 'yes', schematic: 1, evil: '<b>x</b>' } });
  eq([await sp.inputValue('#circuit'), (await SP.net()).parts.map(p => p[1]), await sp.evaluate(() => window.panel.values()), await sp.evaluate(() => [!!window.__pwned, document.querySelectorAll('img[src="x"]').length, /<img|<b>/.test(document.getElementById('panel').innerHTML)])],
    ['own', ['Battery', 'Bulb A', 'Bulb B'], { volts: '3', ohms: '10', numbers: false, schematic: false }, [false, 0, false]], 'a good board with markup for a preset and junk for the toggles opens as the teacher’s own circuit, toggles off, markup inert');
  await arrive({ schema: 1, values: { net: series.replace('b', 'b').replace(/^1b(..)(.)1/, '1b$1$24'), preset: 'series' } });
  eq([await sp.inputValue('#circuit'), (await SP.net()).parts[0][4], await SP.banner()], ['own', { V: 9 }, ''], 'the series preset’s board with a 9.00 V battery is not the preset: it opens as the teacher’s own circuit');
  eq(await sp.evaluate(() => Object.keys(localStorage)), [], 'opening links stores nothing');
  eq(sp.__errs, [], 'no page or console errors on the shared page');
  eq(sp.__blocked, [], 'no offsite request on the shared page');
  await sp.close();

  /* the Share sheet */
  await page.evaluate(() => window.cb.reset());
  await page.click('#share');
  await page.waitForSelector('.share-sheet', { timeout: 5000 });
  ok(/Share this circuit/.test(await page.textContent('.share-sheet')) && /Nothing is stored on this device/.test(await page.textContent('.share-sheet')), 'Share opens the share sheet, which says what travels');
  eq((await a11yScan(page)).map(v => v.id + ': ' + v.nodes.join(', ')), [], 'axe is clean with the share sheet open');
  await page.click('.share-sheet-close');

  /* ── 360 px wide; fullscreen ── */
  await page.setViewportSize({ width: 360, height: 740 });
  await settle(page, 200);
  for (const [name, how] of [['a blown bulb', blownBoards['two bulbs blown in parallel']], ['a question', null], ['a shared board', null]]) {
    if (how) { await page.evaluate(how); await page.evaluate(() => window.cb.refresh()); }
    if (name === 'a question') { await page.click('#predict'); await page.click('[data-sim-part="reveal"]'); }
    if (name === 'a shared board') await page.evaluate(() => window.simState.apply(window.simState.payload()));
    const sw = await page.evaluate(() => [document.documentElement.scrollWidth, document.documentElement.clientWidth]);
    ok(sw[0] <= sw[1], `360 px wide, ${name}: the page does not scroll sideways (${sw[0]} <= ${sw[1]})`);
  }
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.evaluate(() => window.cb.reset());
  await page.click('#full');
  await settle(page, 300);
  await page.evaluate(() => document.activeElement.blur());
  await page.keyboard.press('p');
  ok(await page.evaluate(() => { const r = document.querySelector('.sim-predict'), b = document.querySelector('[data-sim-part="reveal"]').getBoundingClientRect(); return !r.hidden && document.getElementById('simApp').contains(r) && b.top >= 0 && b.bottom <= innerHeight && document.getElementById('replace').getBoundingClientRect().width > 0; }), 'in fullscreen at 1280x720 the P key asks a question, with its Reveal button on screen, and Replace bulbs is there');
  await page.click('[data-sim-part="reveal"]');
  ok(await page.evaluate(() => document.querySelector('[data-tile="wire"]').getBoundingClientRect().bottom <= innerHeight + 1), 'and the stage, tray included, is still whole');
  await page.click('[data-sim-part="close"]');
  await page.evaluate(() => { if (document.fullscreenElement) return document.exitFullscreen(); if (window.mounted.stage.exit) window.mounted.stage.exit(); });
  await settle(page, 200);

  /* ── axe in both themes; nothing stored; nothing offsite ── */
  await page.evaluate(blownBoards['two bulbs blown in parallel']); await page.evaluate(() => window.cb.refresh());
  eq((await a11yScan(page)).map(v => v.id + ': ' + v.nodes.join(', ')), [], 'axe is clean with blown bulbs and their banner (light)');
  await page.click('#predict');
  eq((await a11yScan(page)).map(v => v.id + ': ' + v.nodes.join(', ')), [], 'axe is clean with a question up and the stage veiled (light)');
  await page.click('[data-sim-part="reveal"]');
  eq((await a11yScan(page)).map(v => v.id + ': ' + v.nodes.join(', ')), [], 'axe is clean with the answer shown (light)');
  await page.click('[data-sim-part="close"]');
  await page.evaluate(() => window.simState.apply(window.simState.payload()));
  eq((await a11yScan(page)).map(v => v.id + ': ' + v.nodes.join(', ')), [], 'axe is clean with the shared-circuit note shown (light)');
  eq(await page.evaluate(() => Object.keys(localStorage)), [], 'the page has stored nothing');
  eq(page.__errs, [], 'no page or console errors');
  eq(page.__blocked, [], 'no offsite request');
  await page.evaluate(() => localStorage.setItem('gvb-a11y-prefs', JSON.stringify({ theme: 'dark' })));
  await page.reload();
  await settle(page, 300);
  eq(await page.evaluate(() => document.documentElement.getAttribute('data-theme')), 'dark', 'the page is in the dark theme');
  await page.evaluate(blownBoards['two bulbs blown in parallel']); await page.evaluate(() => window.cb.refresh());
  eq((await a11yScan(page)).map(v => v.id + ': ' + v.nodes.join(', ')), [], 'axe is clean with blown bulbs (dark)');
  await page.click('#predict');
  await page.click('[data-sim-part="reveal"]');
  eq((await a11yScan(page)).map(v => v.id + ': ' + v.nodes.join(', ')), [], 'axe is clean with an answer shown (dark)');
  await page.click('[data-sim-part="close"]');
  await page.evaluate(() => window.simState.apply({ schema: 3, values: {} }));
  await page.evaluate(() => window.simState.apply(window.simState.payload()));
  eq((await a11yScan(page)).map(v => v.id + ': ' + v.nodes.join(', ')), [], 'axe is clean with the shared-circuit note shown (dark)');
  eq(page.__errs, [], 'no page or console errors in the dark theme');
  await page.evaluate(() => localStorage.removeItem('gvb-a11y-prefs'));
} finally {
  await browser.close();
  server.close();
}

console.log(failed ? `smoke-circuit-lesson: ${passed} passed, ${failed} FAILED` : `smoke-circuit-lesson: ${passed} passed`);
process.exit(failed ? 1 : 0);
