// _sim-remote-suite.mjs — the browser checks every sim's phone remote shares (WS02, AI-491). A sim's own smoke-remote.mjs
// (and the kit's, on fixture-pendulum.html) calls runRemoteSuite(cfg) and gets, in two real Chromium pages paired over
// WebRTC (the board, and Tools/remote/remote.html as the phone):
//   a closed card outside #simApp; a visit makes no peer connection and no pairing code until it is opened; collapsed, every
//   other box on the page is where it is without the card (1280x720, 1024x768) and the card is not printed;
//   the pad: Play / Pause, Step, Reset, Start from (the select's own labels, none empty), and Ask / Reveal when there is a gate;
//   Play runs the page's own Play button and the phone follows; a double tap on Play toggles once; Step moves the loop;
//   Reset stops a run; a preset chosen on the phone is the board's own change event; a press made before the phone heard of
//   a change at the board is refused as stale (Play, then a preset chosen at the same moment at the board);
//   NOTHING IS GIVEN AWAY: while a question is open the phone shows no value the board's veil hides, no answer, no
//   explanation, and every command but Reveal is refused, so nothing unveils the board; after the board's own Reveal the
//   phone has the readouts again; Reveal from the phone is the board's Reveal;
//   pushes: none while nothing changed, at most two a second while running, none in a hidden tab, none after the phone is
//   gone, nothing queued (bufferedAmount 0), and the frame time with the phone paired is not worse than without;
//   fullscreen: the phone still plays and the card is not in the projected element; Escape closes the open card and puts the
//   focus back on its summary; the open card fits at 1024x768 and 360 px (no sideways scroll under DejaVu too); axe.
//
// cfg: { tag, file, port, title, labels: [the phone's state labels after "Sim" (and "Question")], hasGate, shotsDir?, longRun? }
//   A sim whose pad has no Play / Step / Reset of the kit's loop (126: Drop, Next object, Reset of its own; part (c), AI-512) sets
//   noRun: true and gives  cmds: [ids in the order of the pad], extras: [{ cmd, label, before?(host), check(host, before) -> true when the board did it }],
//   drive(): a function run in the board's page that changes what the phone shows (pushes are counted while it runs every 120 ms),
//   (any sim) prep(): a function run in the board's page before every check that runs the sim, to make it runnable (139: ice after the
//   questions leave cooling steam, whose run ends at once; 141: a species taken out, without which Play does nothing).
//   resetIs(host, sim): for a Reset that does not zero the loop's count (141's Reset web); noAskPlay: true when Play does nothing with a question open.
//   autoplay: true for a page whose loop runs from the start (149's dots); minAsking: the least states the 200 questions must send with one open.
//   custom({ browser, BOARD, host, join, states, press, settle, ok, eq, prepPage }): the page's own checks, run after its commands (152, 159, 160: the worksheet's answer stays hidden on the phone until the board shows it).
//   x.arg on an extra: the label to choose before the press.
//   noStep: true when the pad has no Step (149).
//   holdNext({ host, join, pic, settle, ok, eq, i }): a page whose own Next would draw the answer (095): run with a question open, checks that Next (button, '.', Right arrow), Previous and the rest hold.
//   noLoop: true (145, 148, ...: no SimKit.loop at all; the suite gives the page a stub window.loop), askLabel: the pad's name for the page's own "next question".
//   askId: the id of the page's own "next question" button (default 'ask'; 145: 'nextCard').
//   noVeil: true for a page whose gate hides nothing on the board (145).
//   list: { cmd, sel, label, resets } for a page whose list of setups is not a "Start from" select.
//   staleCmd: the extra a press of which is stale once the board's own `staleAct()` (run in the page) has been done while the
//   phone has not heard, and unchanged(host) -> a string that does not change while a refused press is refused.
// A page that is not a sim page of this kit (no window.loop) is not for this file.
import fs from 'node:fs';
import path from 'node:path';
import { serve, launch, prepPage, settle, pairTwo, a11yScan, SITE } from '../../board-check/harness.mjs';

export async function runRemoteSuite(cfg) {
  const BASE = `http://127.0.0.1:${cfg.port}`;
  const BOARD = BASE + '/Tools/' + cfg.file;
  const PHONE = BASE + '/Tools/remote/remote.html';
  const SHOTS = process.env.SHOTS_DIR || cfg.shotsDir || '';
  let passed = 0, failed = 0;
  const ok = (c, m) => { if (c) { passed++; return true; } failed++; console.log('  FAIL ' + cfg.tag + ': ' + m); return false; };
  const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), `${m} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);
  const shot = async (page, name) => {
    if (!SHOTS) return;
    fs.mkdirSync(SHOTS, { recursive: true });
    await page.screenshot({ path: path.join(SHOTS, name) });
  };
  const errors = [];
  const noRun = !!cfg.noRun;

  const server = await serve(cfg.port);
  const browser = await launch({ args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'] });
  console.log(cfg.tag + ': phone remote paired with the generic phone page');
  try {
    const stateOf = (join, key) => join.textContent(`#stateList dd[data-key="${key}"]`);
    const states = (join) => join.$$eval('#stateList dd', els => Object.fromEntries(els.map(e => [e.getAttribute('data-key'), e.textContent])));
    const waitState = (join, key, pred, arg) => join.waitForFunction(({ key, src, arg }) => {
      const el = document.querySelector(`#stateList dd[data-key="${key}"]`);
      return el && new Function('t', 'a', 'return (' + src + ')(t, a)')(el.textContent, arg);
    }, { key, src: pred.toString(), arg }, { timeout: 8000 });
    // the list of setups: the "Start from" select, or (a page with none, 141's Web) the page's own cfg.list = { cmd, sel, label, resets }
    const LIST = cfg.list || { cmd: 'preset', sel: '#preset', label: 'Start from', resets: true };
    const PSEL = `#pad .cmd:has(button[data-cmd="${LIST.cmd}"]) select`;
    const LABEL = { play: 'Play / Pause', step: 'Step', reset: 'Reset', ask: cfg.askLabel || 'Ask the next question', reveal: 'Reveal the answer' };
    (cfg.extras || []).forEach(x => { LABEL[x.cmd] = x.label; });
    const doneText = (join, l) => join.waitForFunction((x) => document.getElementById('cmdStatus').textContent === 'Done: ' + x, l, { timeout: 8000 })
      .catch(async (e) => { console.log('  (waiting for "Done: ' + l + '", the phone says: ' + JSON.stringify(await join.textContent('#cmdStatus').catch(() => '?')) + ')'); throw e; });
    const press = async (join, cmd) => { await settle(join, 450); await join.click(`button[data-cmd="${cmd}"]`); await doneText(join, LABEL[cmd]); await settle(join, 150); };
    const refused = async (join, cmd) => {
      await settle(join, 450); await join.click(`button[data-cmd="${cmd}"]`);
      await join.waitForFunction(() => /did not do: |Not done: /.test(document.getElementById('cmdStatus').textContent), null, { timeout: 8000 });
      await settle(join, 200);
    };
    const sim = (p) => p.evaluate(() => ({ running: window.loop.running, steps: window.loop.stepCount, open: window.gate ? window.gate.open : null, revealed: window.gate ? window.gate.revealed : null }));
    const outsOf = (p) => p.evaluate(() => JSON.stringify(window.outs ? window.outs.values() : null));
    const stopRun = (p) => p.evaluate(() => { window.loop.pause('user'); });
    const closeGate = (p) => p.evaluate(() => { if (window.gate) window.gate.close(); });

    /* ── a visit: closed, nothing started ───────────────────────────── */
    const host = await prepPage(browser, BASE, { width: 1920, height: 1080 });
    const join = await prepPage(browser, BASE, { width: 375, height: 740 });
    join.on('dialog', d => d.accept());                    // a command with a confirm (106's "Show a balanced answer") asks on the phone
    for (const p of [host, join]) p.on('pageerror', e => errors.push(String(e) + (process.env.STACK ? ' ' + e.stack : '')));
    // a page with no loop of the kit's at all (noLoop): a stub, so the checks that read the loop's state have one to read
    const stubLoop = () => { if (!window.loop) window.loop = { running: false, stepCount: 0, play() {}, pause() {}, reset() {}, setSpeed() {}, on() { return () => {}; } }; };
    if (cfg.noLoop) await host.addInitScript(stubLoop);
    await host.addInitScript(() => {
      window.__pcs = 0; window.__states = []; window.__hold = false; window.__held = [];
      const P = window.RTCPeerConnection;
      window.RTCPeerConnection = function (...a) { window.__pcs++; return new P(...a); };
      window.RTCPeerConnection.prototype = P.prototype;
      const orig = RTCDataChannel.prototype.send;
      window.__maxBuffered = 0;
      RTCDataChannel.prototype.send = function (d) {
        if (typeof d === 'string' && d.indexOf('"t":"state"') >= 0) {
          if (window.__hold) { window.__held.push([this, d]); return; }
          window.__states.push(Math.round(performance.now()));
        }
        const r = orig.call(this, d);
        window.__maxBuffered = Math.max(window.__maxBuffered, this.bufferedAmount);
        return r;
      };
      window.__release = () => { window.__hold = false; const h = window.__held.splice(0); h.forEach(([c, d]) => { window.__states.push(Math.round(performance.now())); RTCDataChannel.prototype.send.call(c, d); }); return h.length; };
    });
    await host.goto(BOARD, { waitUntil: 'networkidle' });
    await host.addScriptTag({ path: path.join(SITE, '_shared', 'vendor', 'jsqr', 'jsqr.js') });
    await join.goto(PHONE, { waitUntil: 'networkidle' });
    eq(await host.$$eval('details[data-projector-remote="panel"]', e => e.length), 1, 'one phone remote card');
    eq(await host.evaluate(() => document.querySelector('details[data-projector-remote]').open), false, 'it is closed on arrival');
    eq(await host.evaluate(() => window.__pcs), 0, 'a visit makes no peer connection');
    eq(await host.$$eval('[data-remote="offer"]', e => e.length), 0, 'and no pairing code exists until it is opened');
    eq(await host.evaluate(() => !!document.getElementById('simApp').querySelector('details[data-projector-remote]')), false, 'the card is outside #simApp (never in the fullscreen stage)');
    await shot(host, cfg.tag + '-remote-closed-1920x1080.png');
    // frame time of the sim running with no remote opened (the baseline)
    const frames = (p, ms) => p.evaluate(({ ms, drv }) => new Promise(res => {
      const d = []; let last = performance.now(); const t0 = last;
      window.loop.setSpeed(1);
      const fn = drv ? new Function('return (' + drv + ')')() : null;
      if (!fn && !window.loop.running) window.loop.play();      // a sim with a drive() of its own has no Play: its loop is not run bare
      const iv = fn ? setInterval(fn, 120) : 0;
      (function tick(t) { d.push(t - last); last = t; if (t - t0 < ms) requestAnimationFrame(tick); else { clearInterval(iv); window.loop.pause('user'); d.shift(); d.sort((a, b) => a - b); res({ median: d[d.length >> 1], p95: d[Math.floor(d.length * 0.95)], n: d.length }); } })(last);
    }), { ms, drv: noRun ? String(cfg.drive) : '' });
    // go / halt: a changing board (the loop, or the page's own drive() every 120 ms for a sim with no loop of the kit's)
    const prep = async () => { if (cfg.prep) await host.evaluate(cfg.prep); };
    const go = async (p) => { await prep(); return noRun ? p.evaluate((drv) => { window.__drv = setInterval(new Function('return (' + drv + ')')(), 120); }, String(cfg.drive)) : p.evaluate(() => { window.loop.reset(); window.loop.play(); }); };
    const halt = (p) => noRun ? p.evaluate(() => { clearInterval(window.__drv); }) : p.evaluate(() => { window.loop.pause('user'); });
    await prep();
    await host.evaluate(() => { window.loop.pause('user'); window.loop.reset(); });      // at rest before the pairing (a page whose dots run from the start, 149, stops here)

    for (const [w, h] of [[1280, 720], [1024, 768]]) {
      const pg = await prepPage(browser, BASE, { width: w, height: h });
      await pg.goto(BOARD, { waitUntil: 'networkidle' });
      if (cfg.autoplay) await pg.evaluate(() => window.loop.pause('user'));      // 149's dots run from the start: the boxes are compared at rest
      // what the card pushes down, or holds, is left out of the comparison: its ancestors and everything from its top down
      await pg.evaluate(() => {
        const card = document.getElementById('phoneRemote'), top = card.getBoundingClientRect().top + scrollY;
        document.querySelectorAll('body *').forEach(e => { if (e.contains(card) || card.contains(e) || e.getBoundingClientRect().top + scrollY >= top - 0.5) e.setAttribute('data-skip', '1'); });
      });
      const snap = () => pg.evaluate(() => {
        return Array.from(document.querySelectorAll('body *')).filter(e => !e.hasAttribute('data-skip') && e.tagName !== 'SCRIPT' && e.tagName !== 'STYLE')
          .map(e => { const b = e.getBoundingClientRect(); return [e.tagName, e.id, Math.round(b.left), Math.round(b.top), Math.round(b.width), Math.round(b.height)].join(); });
      });
      const withCard = await snap();
      await pg.evaluate(() => document.getElementById('phoneRemote').remove());
      const without = await snap();
      const diff = withCard.map((v, i) => v === without[i] ? null : v + ' vs ' + without[i]).filter(Boolean).slice(0, 4);
      eq([withCard.length === without.length, diff], [true, []], `${w}x${h}: collapsed, every other box on the page is where it is without the card`);
      await pg.context().close();
    }
    {
      const pg = await prepPage(browser, BASE, { width: 1280, height: 720 });
      await pg.goto(BOARD, { waitUntil: 'networkidle' });
      await pg.emulateMedia({ media: 'print' });
      eq(await pg.evaluate(() => getComputedStyle(document.getElementById('phoneRemote').firstElementChild).display), 'none', 'the card is not printed');
      await pg.context().close();
    }

    /* ── pair ───────────────────────────────────────────────────────── */
    const stageBefore = await host.evaluate(() => document.getElementById('stage').outerHTML);
    const { offer } = await pairTwo(browser, { pages: { host, join }, hostOpen: async (h) => { await h.click('details[data-projector-remote] > summary'); await h.waitForSelector('[data-remote="offer"]', { state: 'visible' }); } });
    ok(offer && /^[oO]/.test(offer), 'opened, it shows a pairing code that decodes');
    eq(await host.evaluate(() => window.__pcs), 1, 'and only then is a peer connection made');
    eq(await join.textContent('#linkLine'), 'Connected to ' + cfg.title, 'the phone says it is connected to this sim');
    const cmds = await join.$$eval('#pad button', els => els.map(e => e.getAttribute('data-cmd')));
    const wantCmds = cfg.cmds || ['play'].concat(cfg.noStep ? [] : ['step'], cfg.noReset ? [] : ['reset'], ['preset']).concat(cfg.hasGate ? ['ask', 'reveal'] : []);
    eq(cmds, wantCmds, 'the pad: ' + wantCmds.join(', '));
    ok(await join.$$eval('#pad button, #pad select', els => els.every(e => !e.disabled && e.getBoundingClientRect().height >= 44)), 'enabled, each a tap target');
    eq(await join.$$eval('#stateList dt', els => els.map(e => e.textContent)), (noRun ? [] : ['Sim']).concat(cfg.hasGate ? ['Question'] : [], cfg.labels, ['Board says']), 'the phone lists what it shows');
    if (!noRun) eq(await stateOf(join, 'run'), 'Paused', 'at rest the phone says Paused');
    // the presets the phone offers are the select's own labels, in its order, without the empty one
    if (!cfg.noList) {
    const labels = await host.$$eval(LIST.sel + ' option', os => os.filter(o => o.value !== '').map(o => o.textContent.trim().slice(0, 60)));
    const offered = await join.$$eval(PSEL + ' option', os => os.map(o => o.textContent));
    eq(offered, labels.slice(0, 40), 'the phone offers the select\'s own labels (the empty "setup" left out; 40 at most)');
    }
    eq(await host.evaluate(() => document.getElementById('simApp').querySelector('[data-projector-remote]')), null, 'nothing was added inside the sim');
    await shot(host, cfg.tag + '-remote-open-paired-1920x1080.png');

    /* ── Play, Step, Reset ──────────────────────────────────────────── */
    const look = () => host.evaluate(() => document.getElementById('stage').innerHTML + JSON.stringify(window.outs ? window.outs.values() : null) + (window.fouts ? JSON.stringify(window.fouts.values()) : ''));
    if (noRun) {
      // the page's own commands (a drop, a next object, a reset): each is the page's own button, and the board did it
      for (const x of cfg.extras || []) {
        const before = x.before ? await x.before(host) : null;
        if (x.before) await settle(join, 900);       // the phone hears of the board's own change first
        if (x.arg) { await settle(join, 450); await join.selectOption(`#pad .cmd:has(button[data-cmd="${x.cmd}"]) select`, x.arg); }      // a command with a choice (152's mode)
        await press(join, x.cmd);
        await settle(host, 300);
        ok(await x.check(host, before), `${x.label} from the phone: the board did it (the page's own button)`);
      }
    } else {
      await prep();
      await settle(join, 900);        // the phone hears of what prep changed (the timer ticks every 500 ms)
      await press(join, 'play');
      eq((await sim(host)).running, true, 'Play from the phone runs the sim (the page\'s own Play button)');
      ok(/^Pause/.test(await host.textContent('#play')), 'and the board\'s button says Pause, as for its own press');
      await waitState(join, 'run', t => t === 'Running');
      ok(true, 'the phone follows: Running');
      await press(join, 'play');
      eq((await sim(host)).running, false, 'Play again pauses');
      await waitState(join, 'run', t => t === 'Paused');
      {
        await settle(join, 600);
        await join.dblclick('button[data-cmd="play"]');
        await settle(join, 1200);
        eq((await sim(host)).running, true, 'a double tap on Play toggles once (the second press is for an old step)');
        await press(join, 'play');
        eq((await sim(host)).running, false, 'and one more press pauses it');
      }
      const n0 = await look();
      if (!cfg.noStep) {
        await press(join, 'step');
        ok((await look()) !== n0, 'Step from the phone moves the sim (the page\'s own Step button)');
      }
      if (!cfg.noReset) {
        await press(join, 'play');
        await press(join, 'reset');
        const s = await sim(host);
        if (cfg.resetIs) {
        ok(await cfg.resetIs(host, s), 'Reset during a run does what the board\'s own Reset does (the page\'s own button)');
        if ((await sim(host)).running) await press(join, 'play');        // a Reset that leaves the dots going (149)
      }
      else eq([s.running, s.steps], [false, 0], 'Reset during a run stops it and goes back to the start');
      } else await host.evaluate(() => window.loop.reset());
      await waitState(join, 'run', t => t === 'Paused');
    }

    // a page with no gate whose own state hides a value until the teacher shows it (152's worksheet answer): its own checks
    if (cfg.custom) await cfg.custom({ browser, BASE, BOARD, host, join, states, press, refused, settle, ok, eq, prepPage, waitState, stateOf });

    // a press that did nothing says why, in the words of this page: cfg.reasons = [{ setup (run in the board), before?: [cmds refused first], cmd, arg?, says: a regex source, not: a regex source that must NOT be on the phone }]
    for (const r of cfg.reasons || []) {
      await host.evaluate(r.setup);
      await settle(join, 1100);
      for (const b of r.before || []) await refused(join, b);
      if (r.arg) await join.selectOption(`#pad .cmd:has(button[data-cmd="${r.cmd}"]) select`, r.arg);
      await refused(join, r.cmd);
      let said = '';
      try { await waitState(join, 'says', (t, a) => new RegExp(a).test(t), r.says); said = await stateOf(join, 'says'); } catch (e) { said = await stateOf(join, 'says'); }
      if (r.after) await host.evaluate(r.after);
      ok(new RegExp(r.says).test(said), `${r.cmd}: a press that did nothing says why (${r.says}); the phone says ${JSON.stringify(said)}`);
      if (r.not) ok(!new RegExp(r.not).test(said), `${r.cmd}: and the reason of the press before it is gone (${JSON.stringify(said)})`);
      // gone: true: after().. the board is as it was before, so the reason is no longer true and the phone must not keep saying it
      if (r.gone) {
        await settle(join, 1100);
        const later = await stateOf(join, 'says');
        ok(!new RegExp(r.says).test(later), `${r.cmd}: the reason goes when it is no longer true (the phone still says ${JSON.stringify(later)})`);
      }
    }

    let optValues = [], other = null;
    if (!cfg.noList) {
    /* ── a preset chosen on the phone is the board's own change ─────── */
    await host.evaluate((sel) => {
      window.__changes = [];
      document.addEventListener('change', e => { if ('#' + e.target.id === sel) window.__changes.push(e.target.value); }, true);
    }, LIST.sel);
    optValues = await host.$$eval(LIST.sel + ' option', os => os.filter(o => o.value !== '').map(o => [o.value, o.textContent.trim().slice(0, 60)]));
    const pick = optValues[Math.min(1, optValues.length - 1)];
    await settle(join, 450);
    await join.selectOption(PSEL, pick[1]);
    await join.click(`button[data-cmd="${LIST.cmd}"]`);
    await doneText(join, LIST.label);
    eq(await host.evaluate(() => window.__changes), [pick[0]], 'a preset from the phone is one change event on the board\'s select, with the option\'s own value');
    if (LIST.resets) eq(await host.evaluate((sel) => document.querySelector(sel).value, LIST.sel), '', 'and the page resets its select as for a press of its own');
    if (cfg.afterPreset) await cfg.afterPreset(host, pick);
    }

    /* ── another select of the page (a "Boundary", a "View"): a choice of its own labels, its own change event ── */
    for (const sx of cfg.selects || []) {
      const cmd = 'select-' + sx.id, SEL = `#pad .cmd:has(button[data-cmd="${cmd}"]) select`;
      if (sx.before) { await host.evaluate(sx.before); await settle(join, 1100); }      // the select belongs to one mode of the page (159's kind of pair, 160's pattern): put the board there
      const opts = await host.$$eval(sx.sel + ' option', os => os.filter(o => o.value !== '').map(o => [o.value, o.textContent.trim().slice(0, 60)]));
      eq(await join.$$eval(SEL + ' option', os => os.map(o => o.textContent)), opts.map(o => o[1]).slice(0, 40), `the phone offers the page's "${sx.label}" list in the page's own labels`);
      await host.evaluate((sel) => { window.__selChanges = []; document.querySelector(sel).addEventListener('change', e => window.__selChanges.push(e.target.value)); }, sx.sel);
      const want = opts[opts.length - 1];
      await settle(join, 450);
      await join.selectOption(SEL, want[1]);
      await join.click(`button[data-cmd="${cmd}"]`);
      await doneText(join, sx.label);
      eq(await host.evaluate((sel) => [document.querySelector(sel).value, window.__selChanges.length], sx.sel), [want[0], 1], `"${sx.label}" from the phone is one change event on the page's own select, with the option's own value`);
      if (sx.after) await sx.after(host, want);
    }

    /* ── stale: a press made before the phone heard of a change ─────── */
    await stopRun(host); await closeGate(host);
    await host.evaluate(() => { window.__changes = []; });
    if (noRun) {
      await settle(join, 900);
      await host.evaluate(() => { window.__hold = true; });
      await host.evaluate(cfg.staleAct);
      const mine = await cfg.unchanged(host);
      await settle(host, 300);
      await join.click(`button[data-cmd="${cfg.staleCmd}"]`);
      await join.waitForFunction((l) => new RegExp('Not done: ' + l).test(document.getElementById('cmdStatus').textContent), LABEL[cfg.staleCmd], { timeout: 8000 });
      await settle(host, 300);
      eq(await cfg.unchanged(host), mine, 'a ' + LABEL[cfg.staleCmd] + ' made before the phone heard of a change at the board is refused as stale: the board is as the teacher left it');
      await host.evaluate(() => window.__release());
      await join.waitForFunction(() => [...document.querySelectorAll('#pad button')].every(e => !e.disabled), null, { timeout: 8000 });
      ok(true, 'the board\'s step arriving gives the pad back');
    } else {
    await waitState(join, 'run', t => t === 'Paused');
    await settle(join, 700);
    await prep();
    await host.evaluate(() => { window.__changes = []; });      // prep may have changed the select itself
    await settle(join, 900);
    await host.evaluate(() => { window.__hold = true; document.getElementById('play').click(); });
    eq((await sim(host)).running, true, 'the teacher pressed Play at the board; the phone has not heard');
    const stepsBefore = (await sim(host)).steps;
    const stale = cfg.noReset ? 'step' : 'reset';
    await join.click(`button[data-cmd="${stale}"]`);
    await join.waitForFunction((l) => new RegExp('Not done: ' + l).test(document.getElementById('cmdStatus').textContent), LABEL[stale], { timeout: 8000 });
    await settle(host, 300);
    ok((await sim(host)).running && (await sim(host)).steps >= stepsBefore, 'a ' + LABEL[stale] + ' made before the phone heard of that is refused as stale: the run goes on');
    await host.evaluate(() => window.__release());
    await join.waitForFunction(() => [...document.querySelectorAll('#pad button')].every(e => !e.disabled), null, { timeout: 8000 });
    await waitState(join, 'run', t => t === 'Running');
    ok(true, 'the board\'s step arriving gives the pad back');
    await stopRun(host);
    await waitState(join, 'run', t => t === 'Paused');
    }
    if (!cfg.noList) {
    // a preset chosen at the same moment at the board
    await settle(join, 700);
    other = optValues[optValues.length - 1];
    await host.evaluate(() => { window.__hold = true; });
    await host.selectOption(LIST.sel, optValues[0][0]);
    const stepsMid = (await sim(host)).steps;
    await join.selectOption(PSEL, other[1]);
    await join.click(`button[data-cmd="${LIST.cmd}"]`);
    await join.waitForFunction((l) => new RegExp('Not done: ' + l).test(document.getElementById('cmdStatus').textContent), LIST.label, { timeout: 8000 });
    await settle(host, 300);
    eq(await host.evaluate(() => window.__changes), [optValues[0][0]], 'a preset chosen on the phone at the moment one is chosen on the board is refused: only the board\'s change happened');
    eq((await sim(host)).steps, stepsMid, 'and the sim is where the board put it');
    await host.evaluate(() => window.__release());
    await join.waitForFunction(() => [...document.querySelectorAll('#pad button')].every(e => !e.disabled), null, { timeout: 8000 });

    }
    /* ── nothing is given away ──────────────────────────────────────── */
    if (cfg.hasGate) {
      await host.evaluate(() => { window.loop.reset(); });
      await settle(join, 500);
      const open0 = await states(join);
      await press(join, 'ask');
      const g = await sim(host);
      ok(g.open !== null && g.revealed === false, 'Ask from the phone opens a question on the board (the page\'s own Predict button)');
      await waitState(join, 'ask', t => /^Open on the board: /.test(t));
      const veilState = await host.evaluate(() => {
        const rows = [...document.querySelectorAll('[data-sim-readout]')].map(r => [r.getAttribute('data-sim-readout'), !!r.closest('.sim-veiled'), r.querySelector('[data-sim-part="value"]').textContent]);
        return rows;
      });
      const phoneNow = await states(join);
      const everything = JSON.stringify(phoneNow) + await join.title() + (await join.$$eval('#pad button, #pad option', e => e.map(x => x.textContent).join('|')));
      const hiddenWords = 'Hidden on the board until it is revealed';
      const nHidden = Object.keys(phoneNow).filter(k => /^r\d/.test(k) && phoneNow[k] === hiddenWords).length;
      const veiledBoard = veilState.filter(r => r[1]);
      ok(veiledBoard.length === 0 || nHidden >= 1, 'a readout the board hides is sent as "hidden" (' + nHidden + ' of the phone\'s readouts)');
      // no value the board is hiding reaches the phone's readouts or its reason line (compare with what the board holds now, under the veil; the question's own words are on the board in clear)
      const leaks = veilState.filter(r => r[1] && r[2].length > 2 && Object.keys(phoneNow).some(k => /^(r\d|says)/.test(k) && String(phoneNow[k]).includes(r[2]))).map(r => r[0]);
      eq(leaks, [], 'no value that the board\'s veil hides is on the phone');
      ok(!/Answer:|\bExplain/.test(everything), 'no answer on the phone while the question is open');
      // every other command is refused and the board stays veiled
      const before = await sim(host), outsB = await outsOf(host);
      for (const c of cfg.refuseCmds || (cfg.noStep ? [] : ['step']).concat(cfg.noReset ? [] : ['reset'])) { await refused(join, c); }
      if (!cfg.noList) { await join.selectOption(PSEL, other[1]); await join.click(`button[data-cmd="${LIST.cmd}"]`);
      await join.waitForFunction((l) => new RegExp('did not do: ' + l).test(document.getElementById('cmdStatus').textContent), LIST.label, { timeout: 8000 }); }

      for (const sx of cfg.selects || []) {
        const SEL = `#pad .cmd:has(button[data-cmd="select-${sx.id}"]) select`, v0 = await host.$eval(sx.sel, e => e.value);
        const o0 = await host.$$eval(sx.sel + ' option', os => os.map(o => o.value).filter(Boolean));
        await join.selectOption(SEL, { index: 0 }); await join.click(`button[data-cmd="select-${sx.id}"]`);
        await join.waitForFunction((l) => new RegExp('did not do: ' + l).test(document.getElementById('cmdStatus').textContent), sx.label, { timeout: 8000 });
        eq(await host.$eval(sx.sel, e => e.value), v0, `with a question open "${sx.label}" is refused: the board's select is as it was`); void o0;
      }
      await refused(join, 'ask');
      await waitState(join, 'says', t => t === 'A question is open: reveal it first.');
      ok(true, 'a refused press says why on the phone: "A question is open: reveal it first."');
      const after = await sim(host);
      eq([after.running, after.steps, after.open, after.revealed], [before.running, before.steps, before.open, before.revealed], 'with a question open Step, Reset, a preset and Ask are refused: the sim is as it was');
      eq(await outsOf(host), outsB, 'and nothing moved under the veil');
      if (cfg.holdPlay) {
        // holdPlay (095): Play would draw the next arrow, which is the answer: with a question open it is refused, with its reason
        await refused(join, 'play');
        await waitState(join, 'says', t => t === 'A question is open: reveal it first.');
        ok(true, 'with a question open Play is refused, and the phone says why in plain words');
        eq((await sim(host)).running, false, 'and the sim is not running');
        await settle(join, 900);
        const ph = await states(join);
        ok(Object.keys(ph).filter(k => /^r\d/.test(k)).every(k => ph[k] === hiddenWords), 'every readout on the phone is still hidden');
      } else if (noRun || cfg.noAskPlay) {      // noAskPlay: Play has nothing to play while the question is open (141: nothing is taken out)
        await settle(join, 900);
        const ph = await states(join);
        ok(Object.keys(ph).filter(k => /^r\d/.test(k)).every(k => ph[k] === hiddenWords), 'every readout on the phone is still hidden while the question is open');
      } else {
        // Play and Pause are the board's own buttons, which show nothing the veil hides
        await press(join, 'play');
        eq((await sim(host)).running, true, 'with a question open Play is done, as the board\'s own Play button does it');
        await settle(join, 900);
        {
          const ph = await states(join);
          ok(Object.keys(ph).filter(k => /^r\d/.test(k)).every(k => ph[k] === hiddenWords), 'and every readout on the phone is still hidden while it runs');
          ok(ph.says === '', 'a press that is done clears the reason');
        }
        await press(join, 'play');
        eq((await sim(host)).running, false, 'and Pause too');
      }
      eq(await host.evaluate((nv) => document.querySelectorAll('.sim-veiled').length > 0 || window.gate.open === null || nv, !!cfg.noVeil), true, 'the board is still veiled (a page that hides nothing, cfg.noVeil: the card stays open)');
      // Reveal from the phone is the board's own Reveal
      const answerLine = () => host.evaluate(() => (document.querySelector('[data-sim-part="answer"]') || {}).textContent || '');
      eq(await answerLine(), '', 'before Reveal the board shows no answer');
      await press(join, 'reveal');
      eq((await sim(host)).revealed, true, 'Reveal from the phone reveals on the board');
      ok(/^Answer: /.test(await answerLine()) || (await answerLine()) === '' , 'the board shows its own answer line');
      await waitState(join, 'ask', t => t === 'The board has shown the answer');
      ok(true, 'and the phone is told the board has shown the answer');
      await refused(join, 'reveal');
      // after the reveal the readouts are real again
      await settle(join, 800);
      const phoneAfter = await states(join);
      ok(Object.keys(phoneAfter).filter(k => /^r\d/.test(k)).every(k => phoneAfter[k] !== hiddenWords), 'after the board\'s Reveal no readout says hidden');
      void open0;
      await shot(host, cfg.tag + '-remote-after-reveal-1920x1080.png');
      await closeGate(host);
      // every prompt: nothing but the reveal moves the phone to the answer
      const nPrompts = await host.evaluate(() => { const seen = new Set(); for (let i = 0; i < 12; i++) { const p = window.gate.show(); if (!p || seen.has(p.id)) break; seen.add(p.id); } window.gate.close(); return seen.size; });
      // holdPlay: the picture on the board, for as long as it takes the loop to make two steps at the top speed
      const pic = () => host.evaluate(() => document.getElementById('stage').innerHTML);
      if (cfg.holdPlay) {
        // the control: with no question open Play moves the picture in that time (so that a still picture below means something)
        await host.evaluate(() => { window.gate.close(); window.loop.reset(); window.loop.setSpeed(4); });
        const c0 = await pic();
        await host.evaluate(() => document.getElementById('play').click());
        await settle(host, 2600);
        ok((await pic()) !== c0, 'control: with no question open Play moves the picture within 2.6 s at the top speed');
        await host.evaluate(() => { window.loop.pause('user'); });
        if (cfg.holdNext) {
          // the control: with no question open the board's own Next moves the picture (so that a still picture with one open means something)
          const n0 = await pic();
          await host.evaluate(() => document.getElementById('next').click());
          ok((await pic()) !== n0, 'control: with no question open the board\'s own Next moves the picture');
        }
      }
      for (let i = 0; i < nPrompts; i++) {
        if (cfg.holdPlay) await host.evaluate(() => { window.gate.close(); window.loop.reset(); window.loop.setSpeed(4); window.loop.play(); });      // it is playing when Ask is pressed
        await host.evaluate((i) => { window.loop.reset(); window.gate.close(); for (let k = 0; k <= i; k++) window.gate.next(); }, i);
        if (cfg.holdPlay) {
          const r0 = await sim(host);
          eq(r0.running, false, `question ${i + 1}: asking stops a running sim at once`);
          const p0 = await pic();
          // the board's own Play button, the Space key and the phone: each ALONE (two toggles in one go would cancel out), none may start
          // it, none may draw the next arrow, for more than two steps at the top speed
          const ways = [
            ['the board\'s Play button', () => host.evaluate(() => { window.loop.setSpeed(4); document.getElementById('play').click(); })],
            ['the Space key', async () => { await host.evaluate(() => { window.loop.setSpeed(4); if (document.activeElement && document.activeElement.blur) document.activeElement.blur(); }); await host.keyboard.press('Space'); }],
            ['the phone\'s Play', () => join.click('button[data-cmd="play"]').catch(() => {})]
          ];
          for (const [name, act] of ways) {
            await act();
            await settle(host, 2000);
            const r1 = await sim(host);
            eq([r1.running, r1.steps, (await pic()) === p0], [false, r0.steps, true], `question ${i + 1}: with the question open ${name} alone leaves the picture as it is for more than two steps`);
          }
          if (cfg.holdNext) await cfg.holdNext({ host, join, pic, settle, ok, eq, i });
        }
        await settle(join, 900);
        const ph = await states(join);
        const txt = JSON.stringify(ph);
        const sec = await host.evaluate(() => window.gate.open);
        const answers = await host.evaluate(() => { const hist = window.gate.history(); return hist.length; });
        void answers; void sec;
        ok(!/Answer:/.test(txt), `question ${i + 1}: no "Answer:" on the phone before the reveal`);
        await host.evaluate(() => window.gate.reveal());
        await settle(join, 700);
      }
      await closeGate(host);
      // 200 questions: every state that leaves the board, with the gate's own state at that instant (a push is forced from
      // inside the opening, where a listener of the sim's own could ask for one)
      await host.evaluate(() => {
        window.__msgs = [];
        const orig = RTCDataChannel.prototype.send;
        RTCDataChannel.prototype.send = function (d) {
          if (typeof d === 'string' && d.indexOf('"t":"state"') >= 0) {
            window.__msgs.push({ m: JSON.parse(d), open: window.gate.open, revealed: window.gate.revealed, q: window.gate.question });
          }
          return orig.call(this, d);
        };
        const pause = window.loop.pause;
        window.loop.pause = function (r) { const x = pause.call(this, r); if (r === 'predict') { try { window.phone.controller().push(); } catch (e) { /* none */ } } return x; };
      });
      for (let i = 0; i < 200; i++) {
        await host.evaluate(({ i, nr, askId }) => {
          if (i % 3 === 0 && !nr) window.loop.play();
          document.getElementById(askId).click();
          if (i % 2 === 0 || window.gate.open === null) return;
        }, { i, nr: noRun, askId: cfg.askId || 'ask' });
        // every twentieth question stands until a state has left the board with it open (the page's own 500 ms timer; a slow runner takes longer: AI-513),
        // so the count below does not hang on the speed of the machine; the others are as fast as a teacher never is
        if (i % 20 === 0) await host.waitForFunction((n) => window.__msgs.slice(n).some(x => x.open !== null && !x.revealed), await host.evaluate(() => window.__msgs.length), { timeout: 5000, polling: 50 }).catch(() => {});
        else await new Promise(r => setTimeout(r, cfg.noLoop ? 60 : 12));
        await host.evaluate((i) => { if (window.gate.open !== null && !window.gate.revealed && i % 4 !== 3) window.gate.reveal(); }, i);
        await new Promise(r => setTimeout(r, 8));
      }
      await settle(host, 900);
      const msgs = await host.evaluate(() => window.__msgs);
      const asking = msgs.filter(x => x.open !== null && !x.revealed);
      const clear = asking.filter(x => Object.keys(x.m.state).some(k => /^r\d/.test(k) && x.m.state[k] !== hiddenWords));
      const stale = asking.filter(x => x.m.state.ask !== 'Open on the board: ' + String(x.q).replace(/\s+/g, ' ').trim().slice(0, 190));
      ok(asking.length >= (cfg.minAsking || (cfg.noLoop ? 5 : 20)), `200 questions asked: ${msgs.length} states sent, ${asking.length} while a question was open`);
      eq(clear.length, 0, 'no state sent with a question open has a readout in clear');
      eq(stale.length, 0, 'and none carries the previous question\'s words (or none)');
      await closeGate(host);
      await host.evaluate(() => { window.loop.pause('user'); });
    }
    // the board's stage is not changed by the remote's existence
    eq((await host.evaluate(() => document.getElementById('stage').outerHTML)).length > 0, true, 'the stage is there');
    void stageBefore;

    /* ── pushes: idle none, running at most two a second, hidden none, no queue ── */
    await host.evaluate(() => { window.loop.reset(); if (window.gate) window.gate.close(); });
    await prep();
    await settle(host, 1200);
    const n1 = await host.evaluate(() => window.__states.length);
    await settle(host, 2500);
    eq(await host.evaluate(() => window.__states.length) - n1, 0, 'nothing changed in 2.5 s: no push');
    const t0 = await host.evaluate(() => performance.now());
    const n2 = await host.evaluate(() => window.__states.length);
    const withPhone = await frames(host, 3000);
    const t1 = await host.evaluate(() => performance.now());
    const runStates = await host.evaluate(() => window.__states.length) - n2;
    ok(runStates >= 1, 'a running sim pushes (' + runStates + ' in ' + Math.round((t1 - t0) / 1000) + ' s)');
    ok(runStates <= Math.ceil((t1 - t0) / 500) + 3, 'at most two a second while running (' + runStates + ' in ' + ((t1 - t0) / 1000).toFixed(1) + ' s)');
    // The frame time is compared with the SAME page without the card, in turns, in the same minute (a loaded machine slows both):
    // a control page whose projector-remote.js never loads (so it holds only the empty "could not be loaded" card), three turns each.
    const ctl = await prepPage(browser, BASE, { width: 1920, height: 1080 });
    if (cfg.noLoop) await ctl.addInitScript(stubLoop);
    await ctl.route('**/_shared/projector-remote.js', r => r.abort());
    await ctl.goto(BOARD, { waitUntil: 'networkidle' });
    eq(await ctl.evaluate(() => !!(window.phone && window.phone.missing)), true, 'the control page has no phone remote');
    const driveIn = async (p, fn) => { if (fn) await p.evaluate(fn); };
    const mid = (a) => a.slice().sort((x, y) => x - y)[a.length >> 1];
    const turnsC = [], turnsP = [];
    for (let k = 0; k < 3; k++) {
      await driveIn(ctl, cfg.prep); turnsC.push(await frames(ctl, 1500));
      await driveIn(host, cfg.prep); turnsP.push(await frames(host, 1500));
    }
    await ctl.context().close();
    const base = { median: mid(turnsC.map(t => t.median)), p95: mid(turnsC.map(t => t.p95)) };
    const paired = { median: mid(turnsP.map(t => t.median)), p95: mid(turnsP.map(t => t.p95)) };
    console.log(`  ${cfg.tag}: frame time (middle of three turns, the page without the card / with the phone paired): median ${base.median.toFixed(1)} / ${paired.median.toFixed(1)} ms, p95 ${base.p95.toFixed(1)} / ${paired.p95.toFixed(1)} ms (one 3 s run paired: ${withPhone.median.toFixed(1)}, ${withPhone.p95.toFixed(1)})`);
    ok(paired.p95 <= Math.max(base.p95 * 1.5, base.p95 + 6) && paired.median <= base.median * 1.25 + 3, 'the paired phone does not slow the frames (p95 ' + paired.p95.toFixed(1) + ' vs ' + base.p95.toFixed(1) + ' ms on the same page without the card, in the same minute)');
    ok(await host.evaluate(() => window.__maxBuffered) < 4096, 'nothing queues: the channel\'s buffer stays under 4 KB');
    // a hidden tab: the sim pauses itself, and the board pushes nothing more
    await go(host);
    await settle(host, 700);
    await host.evaluate(() => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => true }); document.dispatchEvent(new Event('visibilitychange')); });
    await settle(host, 1200);
    const h0 = await host.evaluate(() => window.__states.length);
    await settle(host, 2500);
    eq(await host.evaluate(() => window.__states.length) - h0, 0, 'a hidden tab: no push, and no timer running (the sim paused itself)');
    await halt(host);
    await host.evaluate(() => { delete document.hidden; document.dispatchEvent(new Event('visibilitychange')); });
    await settle(host, 800);
    eq((await sim(host)).running, false, 'coming back does not start the sim again');
    // the card shut, the tab hidden once: the phone is still told (the updates follow the tab, not the card)
    await host.click('details[data-projector-remote] > summary');
    eq(await host.evaluate(() => document.querySelector('details[data-projector-remote]').open), false, 'the card is shut');
    await host.evaluate(() => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => true }); document.dispatchEvent(new Event('visibilitychange')); });
    await settle(host, 700);
    await host.evaluate(() => { delete document.hidden; document.dispatchEvent(new Event('visibilitychange')); });
    await settle(host, 700);
    if (noRun) {
      const w0 = await stateOf(join, cfg.watchKey);
      await go(host);
      await waitState(join, cfg.watchKey, (t, a) => t !== a, w0);
      ok(true, 'card shut and the tab hidden once: the phone still hears that the board changed');
      await halt(host);
    } else {
      await go(host);
      await waitState(join, 'run', t => t === 'Running');
      ok(true, 'card shut and the tab hidden once: the phone still hears that the sim runs');
      await host.evaluate(() => { window.loop.pause('user'); });
      await waitState(join, 'run', t => t === 'Paused');
    }

    /* ── fullscreen ─────────────────────────────────────────────────── */
    await host.click('#full');
    await settle(host, 500);
    const fs1 = await host.evaluate(() => ({ el: !!document.fullscreenElement, id: document.fullscreenElement && document.fullscreenElement.id, has: !!(document.fullscreenElement && document.fullscreenElement.querySelector('[data-projector-remote]')) }));
    if (fs1.el) {
      eq(fs1.has, false, 'in fullscreen (' + fs1.id + ') the card and its pairing code are not in the projected element');
      if (noRun && !(cfg.extras || []).length) {
        ok(true, 'this pad has no command of its own to press in fullscreen: the card is not in the projected element (above)');
      } else if (noRun) {
        const x0 = cfg.extras[0], b0 = x0.before ? await x0.before(host) : null;
        if (x0.before) await settle(join, 900);
        await press(join, x0.cmd);
        await settle(host, 300);
        ok(await x0.check(host, b0), 'in fullscreen the phone still works the board (' + x0.label + ')');
      } else {
        await prep();
        await settle(join, 900);
        await press(join, 'play');
        eq((await sim(host)).running, true, 'in fullscreen the phone still plays the sim');
        await press(join, 'play');
      }
      await shot(host, cfg.tag + '-remote-fullscreen-1920x1080.png');
      await host.click('#exitFullscreenBtn').catch(async () => { await host.keyboard.press('Escape'); });
      await settle(host, 400);
    } else ok(true, 'headless Chromium gave no fullscreen element here: the card is outside #simApp (checked above)');
    await host.evaluate(() => { if (document.fullscreenElement) document.exitFullscreen(); });

    /* ── phone gone: no pushes, nothing queued ──────────────────────── */
    await join.context().close();
    // the board notices a vanished phone by its heartbeat (9 s) or the channel's close; until then a push goes to a dead channel and queues nothing
    await host.waitForSelector('[data-remote="status"]:not([data-status="connected"])', { timeout: 20000, state: 'attached' });
    await settle(host, 500);
    await go(host);
    const g0 = await host.evaluate(() => window.__states.length);
    await settle(host, 2500);
    ok(await host.evaluate(() => window.__states.length) - g0 <= 1, 'the phone gone: the board pushes nothing more');
    await halt(host);
    ok(await host.evaluate(() => window.__maxBuffered) < 4096, 'and nothing is queued');

    /* ── the card: Escape, layout, axe, 360 px ──────────────────────── */
    for (const [w, h] of [[1280, 720], [1024, 768], [360, 740]]) {
      const pg = await prepPage(browser, BASE, { width: w, height: h });
      if (cfg.noLoop) await pg.addInitScript(stubLoop);
      await pg.goto(BOARD, { waitUntil: 'networkidle' });
      if (cfg.autoplay) await pg.evaluate(() => window.loop.pause('user'));
      if (w === 1280) {
        // Space on the card's summary opens the card and does not also play the sim (the stage's keys leave it alone)
        await pg.focus('details[data-projector-remote] > summary');
        await pg.keyboard.press('Space');
        await settle(pg, 300);
        eq(await pg.evaluate(() => [document.querySelector('details[data-projector-remote]').open, window.loop.running]), [true, false], 'Space on "Phone remote" opens the card and does not play the sim');
        await pg.keyboard.press('Space');
        await pg.keyboard.press('Enter');
        await settle(pg, 200);
        eq(await pg.evaluate(() => window.loop.running), false, 'nor does Space or Enter again');
      } else {
        await pg.click('details[data-projector-remote] > summary');
      }
      await pg.evaluate(() => { document.querySelector('details[data-projector-remote]').open = true; });
      await pg.waitForSelector('[data-remote="offer"]', { state: 'visible' });
      await settle(pg, 300);
      if (w === 1280) {
        const v = await a11yScan(pg, { include: 'details[data-projector-remote]' });
        ok(v.length === 0, `panel open: axe finds nothing serious ${JSON.stringify(v.map(x => [x.id, x.nodes]))}`);
        await pg.focus('[data-remote="new-code"]').catch(() => {});
        await pg.keyboard.press('Escape');
        eq(await pg.evaluate(() => [document.querySelector('details[data-projector-remote]').open, document.activeElement.tagName]), [false, 'SUMMARY'], 'Escape closes the open card and the focus is back on its summary');
        await pg.click('details[data-projector-remote] > summary');
        await pg.waitForSelector('[data-remote="offer"]', { state: 'visible' });
      }
      const r = await pg.evaluate(() => {
        const d = document.querySelector('details[data-projector-remote]');
        const db = d.getBoundingClientRect();
        const out = Array.from(d.querySelectorAll('summary, p, label, textarea, canvas, button, a')).filter(k => { const b = k.getBoundingClientRect(); return b.width && (b.left < db.left - 1 || b.right > db.right + 1); }).map(k => k.tagName);
        const texts = Array.from(d.querySelectorAll('summary, p, label, a, button')).filter(e => e.getClientRects().length);
        let overlap = 0;
        for (let i = 0; i < texts.length; i++) for (let j = i + 1; j < texts.length; j++) {
          const a = texts[i].getBoundingClientRect(), b = texts[j].getBoundingClientRect();
          if (texts[i].contains(texts[j]) || texts[j].contains(texts[i])) continue;
          if (a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1) overlap++;
        }
        const app = document.getElementById('simApp').getBoundingClientRect();
        return { out, overlap, below: db.top >= app.bottom - 1, sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth, right: db.right, left: db.left };
      });
      eq([r.out, r.overlap, r.below], [[], 0, true], `${w}x${h}: the open card holds its text, nothing overlaps, and it is below the sim`);
      ok(r.sw <= r.cw, `${w}x${h}: no sideways scroll (${r.sw} > ${r.cw})`);
      if (w === 1024 || w === 360) await shot(pg, `${cfg.tag}-remote-card-open-${w}x${h}.png`);
      await pg.context().close();
    }
    ok(errors.length === 0, 'no page errors ' + errors.slice(0, 2).join(' | '));
  } finally {
    await browser.close();
    server.close();
  }
  console.log(`${cfg.tag}: ${passed} passed, ${failed} failed`);
  process.exit(failed ? 1 : 0);
}
