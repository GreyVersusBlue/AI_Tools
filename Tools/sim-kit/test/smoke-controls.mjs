// smoke-controls.mjs — SimKit part (a) in a real browser: drag() and controls().
//
//   node Tools/sim-kit/test/smoke-controls.mjs   (npm run test:sim-kit-controls)
//
// sim-kit.test.mjs runs the kit against a stand-in document, which cannot say what a browser
// does. This drives Tools/sim-kit/test/fixture-controls.html with a real mouse and keyboard:
// a dot dragged inside an svg that is drawn smaller than its 900x600 viewBox (so svg units and
// screen pixels differ), Escape putting it back, the arrow keys, a one-axis handle that is a
// slider and snaps, native range inputs moved by keys, the stepper, toggle, choice and button,
// disable with its reason, the sizes the spec asks of a projector (label 1.1rem, a 28px thumb),
// both themes, reduced motion read from the emulated OS setting, and axe.
//
// Part (c) of S01 adds smoke-sim-kit.mjs and the pendulum fixture for the whole kit.
// Exits 1 on any failure.

import { serve, launch, prepPage, settle, a11yScan } from '../../board-check/harness.mjs';

const PORT = 8801;
const BASE = `http://127.0.0.1:${PORT}`;
const URL_PAGE = BASE + '/Tools/sim-kit/test/fixture-controls.html';

let passed = 0, failed = 0;
const ok = (cond, label) => {
  if (cond) { passed++; return true; }
  failed++; console.log('  FAIL ' + label); return false;
};
const eq = (a, b, label) => ok(JSON.stringify(a) === JSON.stringify(b), `${label} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);

const server = await serve(PORT);
const browser = await launch();
try {
  const page = await prepPage(browser, BASE, { width: 1280, height: 720 });
  await page.goto(URL_PAGE);
  await settle(page);

  /* where a point in svg units is on screen */
  const toClient = (x, y) => page.evaluate(([x, y]) => {
    const svg = document.getElementById('svg');
    const m = svg.getScreenCTM();
    return { x: m.a * x + m.e, y: m.d * y + m.f, scale: m.a };
  }, [x, y]);
  const bobAt = () => page.evaluate(() => [Number(document.getElementById('bob').getAttribute('cx')), Number(document.getElementById('bob').getAttribute('cy'))]);
  const attr = (sel, name) => page.getAttribute(sel, name);

  /* ── the dot: a two-axis drag in svg units ── */
  const c0 = await toClient(300, 200);
  ok(Math.abs(c0.scale - 1) > 0.02, 'the svg is not drawn 1:1, so the test tells svg units from pixels (scale ' + c0.scale.toFixed(3) + ')');
  eq(await attr('#bob', 'role'), 'button', 'the dot is a button');
  eq(await attr('#bob', 'aria-roledescription'), 'draggable', 'described as draggable');
  eq(await attr('#bob', 'tabindex'), '0', 'in the tab order');
  eq(await attr('#bob', 'aria-label'), 'Dot: 300 across, 200 down', 'named with where it is');
  const noteId = await attr('#bob', 'aria-describedby');
  ok(/arrow keys/i.test(await page.evaluate(id => document.getElementById(id).textContent, noteId)), 'its description names the keys');
  eq(await page.evaluate(() => getComputedStyle(document.getElementById('bob')).touchAction), 'none', 'touch-action is none');
  eq(await page.evaluate(() => getComputedStyle(document.getElementById('bob')).cursor), 'grab', 'the cursor is grab');

  // grab it 10 svg units off centre and move 200 right, 100 down (in svg units)
  const g = await toClient(310, 205);
  const t = await toClient(510, 305);
  await page.mouse.move(g.x, g.y);
  await page.mouse.down();
  eq(await page.evaluate(() => window.bobDrag.dragging), true, 'dragging is true while the button is down');
  ok(await page.evaluate(() => document.getElementById('bob').matches('.sim-dragging')), 'class sim-dragging while held');
  await page.mouse.move((g.x + t.x) / 2, (g.y + t.y) / 2);
  await page.mouse.move(t.x, t.y);
  eq(await bobAt(), [500, 300], 'the dot followed in svg units, keeping the grab offset');
  // far outside the svg: the pointer is captured and the bounds hold
  await page.mouse.move(t.x + 3000, t.y + 3000);
  eq(await bobAt(), [872, 572], 'outside the svg the pointer is still followed (capture) and the bounds hold');
  await page.mouse.move(t.x, t.y);
  await page.mouse.up();
  eq(await bobAt(), [500, 300], 'released at 500, 300');
  eq(await page.evaluate(() => window.simLog), ['start', 'end'], 'onStart and onEnd, once each');
  eq(await attr('#bob', 'aria-label'), 'Dot: 500 across, 300 down', 'the name follows');
  ok(await page.evaluate(() => document.activeElement === document.getElementById('bob')), 'the dot has focus after a drag');

  // Escape mid-drag
  const a = await toClient(500, 300), b = await toClient(700, 100);
  await page.mouse.move(a.x, a.y);
  await page.mouse.down();
  await page.mouse.move(b.x, b.y);
  eq(await bobAt(), [700, 100], 'dragged to 700, 100');
  await page.keyboard.press('Escape');
  eq(await bobAt(), [500, 300], 'Escape puts it back');
  await page.mouse.move(a.x + 50, a.y);
  eq(await bobAt(), [500, 300], 'and the drag is over though the button is still down');
  await page.mouse.up();
  eq(await page.evaluate(() => window.simLog.slice(-2)), ['start', 'cancel'], 'onCancel, and no onEnd');

  // keys
  await page.focus('#bob');
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('ArrowDown');
  eq(await bobAt(), [510, 310], 'ArrowRight and ArrowDown move 10 each');
  await page.keyboard.press('Shift+ArrowLeft');
  await page.keyboard.press('Shift+ArrowUp');
  eq(await bobAt(), [460, 260], 'Shift moves 50');
  await page.keyboard.press('PageDown');
  eq(await bobAt(), [460, 310], 'PageDown moves 50 down');
  await page.keyboard.press('End');
  eq(await bobAt(), [872, 310], 'End goes to the right edge');
  await page.keyboard.press('Home');
  eq(await bobAt(), [28, 310], 'Home goes to the left edge');
  const scrollBefore = await page.evaluate(() => window.scrollY);
  for (let i = 0; i < 40; i++) await page.keyboard.press('Shift+ArrowDown');
  eq(await bobAt(), [28, 572], 'the keys stop at the bounds');
  eq(await page.evaluate(() => window.scrollY), scrollBefore, 'the arrow keys do not scroll the page');

  /* ── the knob: one axis, snapped, a slider ── */
  eq(await attr('#knob', 'role'), 'slider', 'the knob is a slider');
  eq([await attr('#knob', 'aria-valuemin'), await attr('#knob', 'aria-valuemax'), await attr('#knob', 'aria-valuenow')], ['100', '800', '100'], 'aria-valuemin, max, now');
  eq(await attr('#knob', 'aria-valuetext'), '0 m', 'aria-valuetext');
  eq(await attr('#knob', 'aria-orientation'), 'horizontal', 'aria-orientation');
  const k0 = await toClient(100, 520), k1 = await toClient(330, 300);
  await page.mouse.move(k0.x, k0.y);
  await page.mouse.down();
  await page.mouse.move(k1.x, k1.y);
  await page.mouse.up();
  const knobAt = () => page.evaluate(() => [Number(document.getElementById('knob').getAttribute('cx')), Number(document.getElementById('knob').getAttribute('cy'))]);
  eq(await knobAt(), [350, 520], 'dragged to x 330 it snaps to 350, and y does not move');
  eq(await attr('#knob', 'aria-valuenow'), '350', 'aria-valuenow follows');
  eq(await attr('#knob', 'aria-valuetext'), '2.5 m', 'aria-valuetext follows');
  eq(await page.evaluate(() => window.panel.get('rail')), 350, 'the sim set the matching slider (silently)');
  eq(await page.evaluate(() => window.changes.length), 0, 'a silent set told no listener');
  await page.focus('#knob');
  await page.keyboard.press('ArrowUp');
  eq(await knobAt(), [400, 520], 'ArrowUp on an x-only handle moves it right one step');
  await page.keyboard.press('End');
  eq(await knobAt(), [800, 520], 'End goes to the far end of the rail');

  /* ── the controls panel ── */
  const part = (id, p) => `[data-sim-control="${id}"] [data-sim-part="${p}"]`;
  eq(await page.locator('[data-sim-control]').evaluateAll(ns => ns.map(n => n.getAttribute('data-sim-control'))), ['rail', 'length', 'bobs', 'trail', 'planet', 'home'], 'six controls, in order');
  eq(await page.evaluate(() => document.querySelector('.sim-controls').tagName + ':' + document.querySelector('.sim-controls > legend').textContent), 'FIELDSET:Controls', 'the panel is a fieldset with its legend');
  eq(await page.inputValue(part('length', 'input')), '1', 'the length slider opens at 1');
  eq(await attr(part('length', 'input'), 'aria-valuetext'), '1.00 m', 'aria-valuetext is the formatted value and unit');
  eq(await page.textContent(part('length', 'output')), '1.00 m', 'and so is the output');
  await page.focus(part('length', 'input'));
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('ArrowRight');
  eq(await page.evaluate(() => window.panel.get('length')), 1.1, 'two ArrowRights on the native range are two steps: 1.1, not 1.1000000000000001');
  eq(await attr(part('length', 'input'), 'aria-valuetext'), '1.10 m', 'aria-valuetext follows the keys');
  eq(await page.textContent(part('length', 'output')), '1.10 m', 'the output follows the keys');
  await page.keyboard.press('End');
  eq(await page.evaluate(() => window.panel.get('length')), 2, 'End goes to max');
  eq(await page.evaluate(() => window.changes), ['length=1.05', 'length=1.1', 'length=2'], 'onChange heard each change');
  // the rail slider moves the knob (the sim's own wiring), and tells the drag where it is
  await page.focus(part('rail', 'input'));
  await page.keyboard.press('Home');
  eq(await knobAt(), [100, 520], 'the rail slider moves the knob');
  eq(await attr('#knob', 'aria-valuenow'), '100', 'setPosition keeps the knob\'s aria-valuenow true');
  const hintId = await attr(part('rail', 'input'), 'aria-describedby');
  eq(await page.evaluate(id => document.getElementById(id).textContent, hintId), 'The same value as the knob on the rail.', 'aria-describedby is the hint');
  eq(await page.evaluate(() => document.querySelector('[data-sim-control="rail"] input').labels[0].textContent), 'Rail position', 'the label is the input\'s label');
  // stepper
  ok(await page.isDisabled(part('bobs', 'minus')), 'the stepper opens with minus disabled at min');
  await page.click(part('bobs', 'plus'));
  await page.click(part('bobs', 'plus'));
  eq(await page.textContent(part('bobs', 'output')), '3', 'two presses of plus: 3');
  ok(await page.isDisabled(part('bobs', 'plus')), 'plus is disabled at max');
  eq(await attr(part('bobs', 'plus'), 'aria-label'), 'Increase Bobs', 'plus is named');
  // toggle and choice
  await page.click('[data-sim-control="trail"] label');
  eq(await page.evaluate(() => window.panel.get('trail')), false, 'clicking the toggle\'s label turns it off');
  await page.check('[data-sim-control="planet"] input[value="1.62"]');
  eq(await page.evaluate(() => window.panel.get('planet')), 1.62, 'the choice gives the option\'s number, not a string');
  await page.focus('[data-sim-control="planet"] input[value="1.62"]');
  await page.keyboard.press('ArrowUp');
  eq(await page.evaluate(() => window.panel.get('planet')), 9.81, 'the radio group moves with the arrow keys');
  // button
  await page.click(part('home', 'button'));
  eq(await bobAt(), [300, 200], 'the button calls onClick');
  eq(await page.evaluate(() => window.panel.values()), { rail: 100, length: 2, bobs: 3, trail: false, planet: 9.81 }, 'values() has every control but the button');
  // disable with a reason
  await page.evaluate(() => window.panel.disable(['length', 'bobs'], true, 'Pause to change this.'));
  ok(await page.isDisabled(part('length', 'input')), 'disable() disables the slider');
  ok(await page.isDisabled(part('bobs', 'minus')) && await page.isDisabled(part('bobs', 'plus')), 'and both stepper buttons');
  ok(await page.isVisible('[data-sim-control="length"] .sim-why'), 'the reason is on screen');
  eq(await page.evaluate(() => (document.querySelector('[data-sim-control="length"] input').getAttribute('aria-describedby') || '').split(' ').map(id => document.getElementById(id).textContent).join('|')), 'Pause to change this.', 'and is what aria-describedby reads');
  const scanOff = await a11yScan(page);
  eq(scanOff.map(v => v.id), [], 'axe is clean with controls disabled');
  await page.evaluate(() => window.panel.disable(['length', 'bobs'], false));
  ok(!(await page.isDisabled(part('length', 'input'))) && !(await page.isVisible('[data-sim-control="length"] .sim-why')), 'enabling takes the reason away');

  /* ── projector sizes ── */
  const sizes = await page.evaluate(() => {
    const rem = parseFloat(getComputedStyle(document.documentElement).fontSize);
    const px = sel => parseFloat(getComputedStyle(document.querySelector(sel)).fontSize);
    const input = document.querySelector('[data-sim-control="length"] input');
    const thumb = getComputedStyle(input, '::-webkit-slider-thumb');
    const box = sel => { const r = document.querySelector(sel).getBoundingClientRect(); return [Math.round(r.width), Math.round(r.height)]; };
    return {
      rem, label: px('[data-sim-control="length"] .sim-label'), value: px('[data-sim-control="length"] .sim-value'),
      legend: px('.sim-controls > legend'), choice: px('.sim-choice-option'), toggle: px('.sim-toggle-label'),
      thumbW: parseFloat(thumb.width), thumbH: parseFloat(thumb.height),
      range: box('[data-sim-control="length"] input'), plus: box('[data-sim-control="bobs"] [data-sim-part="plus"]'),
      check: box('[data-sim-control="trail"] input'), btn: box('[data-sim-control="home"] button')
    };
  });
  const min = sizes.rem * 1.1 - 0.01;
  ok(sizes.label >= min && sizes.value >= min && sizes.legend >= min && sizes.choice >= min && sizes.toggle >= min, 'labels, values and legends are at least 1.1rem: ' + JSON.stringify(sizes));
  ok(sizes.thumbW >= 28 && sizes.thumbH >= 28, 'the slider thumb is at least 28px: ' + sizes.thumbW + ' x ' + sizes.thumbH);
  ok(sizes.range[1] >= 44 && sizes.plus[0] >= 44 && sizes.plus[1] >= 44 && sizes.btn[1] >= 44 && sizes.check[0] >= 28, 'pressable things are 44px tall and the checkbox 28px');
  ok(await page.evaluate(() => document.querySelector('.sim-controls').scrollWidth <= document.getElementById('side').clientWidth + 1), 'the panel fits a 320px side column');

  /* ── the visually-hidden class and [hidden] ── */
  eq(await page.evaluate(() => {
    const s = document.createElement('span'); s.className = 'sim-sr'; s.textContent = 'x'; document.body.appendChild(s);
    const r = s.getBoundingClientRect(); s.remove(); return [r.width <= 1, r.height <= 1];
  }), [true, true], '.sim-sr takes no room');
  eq(await page.evaluate(() => {
    const d = document.createElement('div'); d.className = 'sim-controls'; d.hidden = true; document.body.appendChild(d);
    const v = getComputedStyle(d).display; d.remove(); return v;
  }), 'none', 'a hidden .sim-controls is display none');

  /* ── themes: the panel follows the page, a control on the paper sheet stays light ── */
  const scanLight = await a11yScan(page);
  eq(scanLight.map(v => v.id + ': ' + v.nodes.join(', ')), [], 'axe is clean (light)');
  const lum = c => { const m = c.match(/\d+/g).map(Number); return (m[0] * 299 + m[1] * 587 + m[2] * 114) / 1000; };
  const inkLight = await page.evaluate(() => getComputedStyle(document.querySelector('.sim-label')).color);
  // a11y.js owns data-theme; ask it the way a teacher's saved preference does
  await page.evaluate(() => localStorage.setItem('gvb-a11y-prefs', JSON.stringify({ theme: 'dark' })));
  await page.reload();
  await settle(page);
  const dark = await page.evaluate(() => document.documentElement.getAttribute('data-theme'));
  eq(dark, 'dark', 'the page is in the dark theme');
  const inkDark = await page.evaluate(() => getComputedStyle(document.querySelector('.sim-label')).color);
  ok(lum(inkLight) < 90 && lum(inkDark) > 160, 'the panel\'s text is dark on light and light on dark: ' + inkLight + ' / ' + inkDark);
  ok(lum(await page.evaluate(() => getComputedStyle(document.getElementById('where')).fill)) < 90, 'text on the paper sheet stays dark ink in the dark theme');
  const scanDark = await a11yScan(page);
  eq(scanDark.map(v => v.id + ': ' + v.nodes.join(', ')), [], 'axe is clean (dark)');

  /* ── reduced motion, from the emulated OS setting ── */
  eq(await page.evaluate(() => SimKit.motion.reduced()), false, 'motion.reduced() is false by default');
  await page.evaluate(() => { window.motionSeen = []; SimKit.motion.onChange(v => window.motionSeen.push(v)); });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  eq(await page.evaluate(() => SimKit.motion.reduced()), true, 'motion.reduced() reads the OS setting live');
  await settle(page);   // the media query's change event arrives with the next frame
  eq(await page.evaluate(() => window.motionSeen), [true], 'and onChange hears it');
  await page.evaluate(() => SimKit.motion._force(false));
  eq(await page.evaluate(() => SimKit.motion.reduced()), false, '_force(false) wins in a suite');
  await page.evaluate(() => SimKit.motion._force(null));
  eq(await page.evaluate(() => SimKit.motion.reduced()), true, '_force(null) gives the OS back');

  /* ── destroy ── */
  await page.evaluate(() => { window.bobDrag.destroy(); window.panel.destroy(); });
  eq(await page.locator('.sim-controls').count(), 0, 'panel.destroy() removes the panel');
  const before = await bobAt();
  const z = await toClient(before[0], before[1]);
  await page.mouse.move(z.x, z.y); await page.mouse.down(); await page.mouse.move(z.x + 80, z.y); await page.mouse.up();
  eq(await bobAt(), before, 'a destroyed drag no longer moves the dot');

  eq(page.__errs, [], 'no page or console errors');
  eq(page.__blocked, [], 'no offsite request');
} finally {
  await browser.close();
  server.close();
}

console.log(`${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
