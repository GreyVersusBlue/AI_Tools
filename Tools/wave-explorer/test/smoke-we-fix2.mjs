// smoke-we-fix2.mjs — 114 Wave Explorer, the second fix pass (AI-496, 2026-12-25): each block is red without its fix.
//
//   node Tools/wave-explorer/test/smoke-we-fix2.mjs      (npm run test:we-fix2)
//   FONTCONFIG_FILE=~/.cache/selector-scratch/op/dejavu-fonts.conf node ...      the same under DejaVu (GitHub's fonts)
//
// 1. the answer key's sums are the sums of the printed parts, every pair, every row, read from the printed sheet's text;
//    the dot's readouts add up the same way; 2. a control that changes what an open question is about closes it;
//    3. nothing that leaves the page carries an answer while a question is open (every button and hand-off is walked);
//    4. the red refusal goes with the question; 5. the step is said from one number; 6. Two pulses opens at a moment
//    when both pulses are in the picture; 7. the standing-wave sheet leaves its answers blank; 8. words for the pulses
//    there are; 9. American spelling; 10. a refusal pressed again is announced again; 11. Traveling is as on main;
//    12. stage text 24 px at 1024x768. Exits 1 on any failure.
import { serve, launch, prepPage, settle } from '../../board-check/harness.mjs';

const PORT = 11595;
const BASE = `http://127.0.0.1:${PORT}`;
const URL_PAGE = BASE + '/Tools/114-wave-explorer.html';

let passed = 0, failed = 0;
const ok = (cond, label) => {
  if (cond) { passed++; return true; }
  failed++; console.log('  FAIL ' + label); return false;
};
const eq = (a, b, label) => ok(JSON.stringify(a) === JSON.stringify(b), `${label} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);
const only = process.env.ONLY ? new Set(process.env.ONLY.split(',')) : null;
const want = n => !only || only.has(String(n));

const server = await serve(PORT);
const browser = await launch();
try {
  const page = await prepPage(browser, BASE, { width: 1920, height: 1080 });
  await page.goto(URL_PAGE);
  await settle(page, 300);
  const preset = async id => { await page.selectOption('#preset', id); await settle(page, 60); };
  const fresh = async () => { await page.goto(URL_PAGE); await settle(page, 250); };

  /* ── 1. THE ANSWER KEY'S SUMS ── */
  if (want(1)) {
    const vals = [-2, -1.5, -1, -0.5, 0, 0.5, 1, 1.5, 2];
    const res = await page.evaluate(vals => {
      const tenths = s => Math.round(parseFloat(s.replace('−', '-')) * 10);
      const out = { rows: 0, wrong: [], negZero: [], studentSums: 0, sentence: [] };
      window.we.apply(window.we.setup({ scene: 'pulses' }));
      for (const p1 of vals) for (const p2 of vals) {
        window.we.apply(window.we.setup({ p1, p2 }));
        window.sheet.render();
        const a = document.getElementById('printArea');
        const key = a.querySelector('.we-key');
        [...key.querySelectorAll('tbody tr')].forEach(tr => {
          const c = [...tr.children].map(td => td.textContent.trim());
          out.rows++;
          if (tenths(c[1]) + tenths(c[2]) !== tenths(c[3])) out.wrong.push([p1, p2, c.join(' | ')]);
        });
        if (/-0\.0|−0\.0/.test(a.textContent)) out.negZero.push([p1, p2]);
        const st = [...a.querySelectorAll('.sim-sheet-data')][0];
        out.studentSums += [...st.querySelectorAll('tbody tr')].filter(tr => tr.children[3].textContent.trim() !== '').length;
        const m = /it is (\S+) \+ \((\S+)\) = (\S+) units/.exec(key.textContent);
        if (m && tenths(m[1]) + tenths(m[2]) !== tenths(m[3])) out.sentence.push([p1, p2, m[0]]);
      }
      return out;
    }, vals);
    eq(res.rows, 324, '1. 81 pulse pairs x 4 rows are checked');
    eq(res.wrong, [], '1. in every row of every answer key the printed sum is the sum of the two printed parts');
    eq(res.negZero, [], '1. no "-0.0" anywhere on a sheet');
    eq(res.studentSums, 0, '1. the student\'s sum column stays blank');
    eq(res.sentence, [], '1. the key\'s sentence adds up too');
    /* the marked dot's three readouts, from the page's own text */
    const bad = await page.evaluate(vals => {
      const cents = s => Math.round(parseFloat(s.replace('−', '-').replace(' units', '')) * 100);
      const bad = []; let n = 0;
      window.we.apply(window.we.setup({ scene: 'pulses' }));
      const txt = id => document.querySelector('[data-sim-readout="' + id + '"] [data-sim-part="value"]').textContent;
      for (const p1 of vals) for (const p2 of vals) for (const mark of [24, 27, 30, 33, 36]) {
        window.we.apply(window.we.setup({ p1, p2, mark }));
        for (let f = 0.3; f <= 0.7001; f += 0.02) {
          window.we.moment(f); n++;
          const a = txt('m1'), b = txt('m2'), s = txt('ms');
          if (cents(a) + cents(b) !== cents(s) || /[-−]0\.00/.test(a + b + s)) bad.push([p1, p2, mark, f.toFixed(2), a, b, s]);
        }
      }
      return { bad: bad.slice(0, 5), n, count: bad.length };
    }, vals);
    ok(bad.n > 8000, '1. the dot\'s readouts: ' + bad.n + ' states looked at');
    eq(bad.bad, [], '1. the dot\'s three readouts add up as shown (' + bad.count + ' states do not)');
  }

  /* ── 2. A CONTROL CHANGED WHILE A QUESTION IS OPEN ── */
  if (want(2)) {
    const PREMISE = `({
      pAdd: s => s.scene === 'pulses' && s.p1 === 2 && s.p2 === 2,
      pCancel: s => s.scene === 'pulses' && s.p1 === 2 && s.p2 === -2,
      pAfter: s => s.scene === 'pulses' && s.p1 === 2 && s.p2 === -2,
      wFlip: s => s.scene === 'wall' && s.wmode === 'pulse' && s.w1 > 0,
      wLoops: s => s.scene === 'wall' && s.wmode === 'standing' && s.harm === 3,
      wFreq: s => s.scene === 'wall' && s.wmode === 'standing' && s.harm === 2,
      sAdd: s => s.scene === 'sources',
      sCancel: s => s.scene === 'sources',
      sCount: s => s.scene === 'sources' && s.sd === 2.4 && s.sl === 0.8,
      eLong: s => s.scene === 'spectrum',
      eTenth: s => s.scene === 'spectrum',
      eNot: s => s.scene === 'spectrum'
    })`;
    const ANTI = { wLoops: 3, wFreq: 2 };
    let looked = 0, openAfter = 0, closedAfter = 0;
    for (const q of ['pAdd', 'pCancel', 'pAfter', 'wFlip', 'wLoops', 'wFreq', 'sAdd', 'sCancel', 'sCount', 'eLong', 'eTenth', 'eNot']) {
      await fresh();
      await page.evaluate(() => { window.__calls = []; const o = window.live.announce; window.live.announce = function (t, a) { window.__calls.push(t); return o.call(window.live, t, a); }; });
      await page.evaluate(i => window.gate.show(i), q);
      const ctrls = await page.evaluate(() => [...document.querySelectorAll('#panel [data-sim-control]')].filter(c => !c.hidden).map(c => c.getAttribute('data-sim-control')));
      const actions = [];
      for (const c of ctrls) {
        if (c === 'wmode' || c === 'harm') for (const v of (c === 'harm' ? ['1', '2', '3', '4'] : ['pulse', 'standing'])) actions.push([c, 'pick', v]);
        else if (c === 'parts' || c === 'bands') actions.push([c, 'click']);
        else for (const k of ['ArrowRight', 'ArrowLeft', 'End', 'Home']) actions.push([c, 'key', k]);
      }
      /* Light and its relatives has no clock: Play, Step and the speed are hidden there (a hidden button is not pressed) */
      if (q.startsWith('e')) actions.push(['mark', 'key', 'ArrowRight'], ['reset', 'click']);
      else actions.push(['mark', 'key', 'ArrowRight'], ['reset', 'click'], ['step', 'click'], ['play', 'click'], ['slower', 'click']);
      for (const [c, how, v] of actions) {
        await page.evaluate(i => { window.gate.close(); window.gate.show(i); window.__calls.length = 0; }, q);
        const before = await page.evaluate(() => JSON.stringify([window.we.state.p1, window.we.state.p2, window.we.state.w1, window.we.state.wmode, window.we.state.harm]));
        if (how === 'pick') await page.check(`[data-sim-control="${c}"] input[value="${v}"]`, { force: true }).catch(() => {});
        else if (how === 'click' && (c === 'parts' || c === 'bands')) await page.click(`[data-sim-control="${c}"] input`);
        else if (how === 'click') await page.click('#' + c);
        else if (c === 'mark') { await page.focus(q.startsWith('e') ? '#markerS' : q.startsWith('s') ? '#markerP' : '#marker'); await page.keyboard.press(v); }
        else { await page.focus(`[data-sim-control="${c}"] input`); await page.keyboard.press(v); }
        await page.evaluate(() => { if (window.loop.running) window.loop.pause('user'); });
        const r = await page.evaluate(({ q, PREMISE }) => {
          const g = window.gate, s = window.we.state, prem = eval(PREMISE)[q];
          const calls = window.__calls.slice();
          const out = { open: g.open !== null && !g.revealed, calls, state: [s.p1, s.p2, s.w1, s.wmode, s.harm], premise: prem(s) };
          if (out.open) { const b = [...document.querySelectorAll('.sim-predict-actions button')].find(x => /Reveal/.test(x.textContent)); b.click(); out.anti = document.querySelectorAll('#svg [data-mark=antinode]').length; out.shown = document.querySelector('.sim-predict-answer, [data-sim-part="answer"]') ? document.querySelector('.sim-predict-answer, [data-sim-part="answer"]').textContent : ''; }
          return out;
        }, { q, PREMISE });
        looked++;
        const label = `2. ${q}, ${c} ${how} ${v || ''}`;
        if (r.open) {
          openAfter++;
          ok(r.premise, `${label}: left the question open, so its answer must still be true of the picture (state ${r.state}, was ${before})`);
          if (ANTI[q]) eq(r.anti, ANTI[q], `${label}: the answer's antinodes are in the picture`);
        } else {
          closedAfter++;
          ok(r.calls.filter(t => /open question was closed/.test(t)).length === 1 && r.calls.length === 1, `${label}: closed with one announcement (${JSON.stringify(r.calls)})`);
        }
      }
    }
    ok(looked > 60 && openAfter > 10 && closedAfter > 20, `2. ${looked} control changes looked at: ${closedAfter} closed it, ${openAfter} left it open with its answer true`);
  }

  /* ── 3, 4, 10, 11. WHAT LEAVES THE PAGE WHILE A QUESTION IS OPEN; THE RED REASON; A REFUSAL PRESSED AGAIN; TRAVELING AS ON MAIN ── */
  const REASON = 'A question is open: reveal the answer first.';
  const spies = () => page.evaluate(() => {
    window.__out = []; window.__calls = []; window.__acks = [];
    window.Handoffs.open = (e, p) => { window.__out.push('handoff ' + JSON.stringify(p)); return { ok: true, message: 'Sent.' }; };
    if (navigator.clipboard) navigator.clipboard.writeText = t => { window.__out.push('clipboard ' + t); return Promise.resolve(); };
    window.open = (u) => { window.__out.push('open ' + u); return null; };
    window.print = () => { window.__out.push('print'); };
    SimKit.snapshot.save = (el, o) => { window.__out.push('snapshot ' + JSON.stringify(o.caption)); return Promise.resolve(); };
    const o = window.live.announce;
    window.live.announce = function (t, a) { const r = o.call(window.live, t, a); window.__calls.push(t); window.__acks.push(r); return r; };
  });
  const noteNow = () => page.evaluate(() => { const n = document.getElementById('shareNote'); return n.hidden ? '' : n.textContent; });
  if (want(3)) {
    const SECRET = { pAdd: /twice|4\.0 units|double/i, pCancel: /flat|zero|0\.00 units/i, pAfter: /same shape|carry on|keeps moving/i, wFlip: /upside|trough/i,
      wLoops: /3 antinodes|antinodes? (is|are|:)? ?3|four nodes|4 nodes/i, wFreq: /0\.50|0\.5 ?hertz|0\.5 Hz|twice the/i,
      /* Two sources (AI-498): what the answers say; the kit's announcement of the question itself is not counted */
      sAdd: /\badds?\b|moves the most|0\.00 m|same distance/i, sCancel: /cancel|stays still|0\.50 wavelengths|half a wavelength/i, sCount: /fewer|\b(7|3) lines|\b(7|3) wavelengths/i,
      /* Light and its relatives (AI-500): the longest, tenfold, and what is not on the strip */
      eLong: /longest|longer wavelength|a meter to many kilomet/i, eTenth: /10 times higher|\bhigher\b|100 GHz|3 mm/i, eNot: /not on the strip|sound is not|needs a material/i };
    const WALKED = [];
    for (const q of Object.keys(SECRET)) {
      await fresh(); await spies();
      await page.evaluate(i => window.gate.show(i), q);
      /* the hint under "Show each part" names no answer */
      const hint = await page.evaluate(() => { const h = document.querySelector('[data-sim-control="parts"] .sim-hint'); return h ? h.textContent : null; });
      if (hint !== null) ok(!/added|two parts/i.test(hint) && !SECRET[q].test(hint), `3. ${q}: the Show each part hint is neutral while it is open: "${hint}"`);
      /* the hint and the label of the lines' toggle name neither add nor cancel while a question is open */
      const bl = await page.evaluate(() => { const c = document.querySelector('[data-sim-control="bands"]'); return c ? c.textContent : null; });
      if (bl !== null) ok(!/add|cancel/i.test(bl) && !SECRET[q].test(bl), `3. ${q}: the lines' toggle names neither add nor cancel while it is open: "${bl}"`);
      /* walk every button: the toolbar's, the menus' that open, the phone's, the sheet builder, the link */
      const buttons = ['shot', 'print', 'preview', 'words', 'plan', 'data', 'share', 'full', 'ask'];
      const refusedNow = {};
      for (const id of buttons) {
        if (id === 'full') continue;
        await page.evaluate(() => { const n = document.getElementById('shareNote'); n.hidden = true; n.textContent = ''; });
        await page.evaluate(id => { const b = document.getElementById(id); if (b && !b.hidden && !b.disabled) b.click(); }, id);
        await settle(page, 30);
        refusedNow[id] = (await noteNow()) === REASON;
        /* any menu it opened: press every button in it */
        await page.evaluate(() => { document.querySelectorAll('button').forEach(b => { if (!b.disabled && b.offsetParent && /^(Copy link|Show QR|Download file|Copy|Send)/.test(b.textContent.trim())) b.click(); }); });
        await page.evaluate(() => { const c = document.querySelector('.share-sheet-close'); if (c) c.click(); });
        await page.keyboard.press('Escape');
        WALKED.push(q + ':' + id + (refusedNow[id] ? ':refused' : ''));
      }
      for (const id of ['shot', 'print', 'preview', 'words']) ok(refusedNow[id], `3. ${q}: the ${id} button is refused with the reason`);
      const sheetText = await page.evaluate(() => { window.sheet.render(); return document.getElementById('printArea').textContent; });
      ok(!SECRET[q].test(sheetText) && /A question is open/.test(sheetText), `3. ${q}: a sheet built now (Ctrl+P) is the notice`);
      const out = (await page.evaluate(() => window.__out)).join(' | ') + ' ' + JSON.stringify(await page.evaluate(() => window.simState.payload())) + ' ' + JSON.stringify(await page.evaluate(() => window.phone && window.phone.state ? window.phone.state() : ''));
      ok(!SECRET[q].test(out), `3. ${q}: nothing sent, copied, saved, shared or printed carries the answer (${out.slice(0, 200)})`);
      ok(!/handoff|snapshot|^print|open /.test((await page.evaluate(() => window.__out)).filter(t => !/^clipboard/.test(t)).join(' ')), `3. ${q}: no hand-off, snapshot or print went out at all (${(await page.evaluate(() => window.__out)).join(' | ').slice(0, 120)})`);
      const said = (await page.evaluate(() => window.__calls)).filter(t => !/^Prediction:/.test(t)).join(' | ');
      ok(!SECRET[q].test(said), `3. ${q}: nothing said gives the answer (${said.slice(0, 150)})`);
      /* the phone's Start from is the same select and closes the question (the kit refuses it on the phone itself) */
      await page.click('.sim-predict-actions button >> text=Reveal');
      const hint2 = await page.evaluate(() => { const h = document.querySelector('[data-sim-control="parts"] .sim-hint'); return h ? h.textContent : null; });
      if (hint2 !== null) ok(/added/.test(hint2), `3. ${q}: after the reveal the hint is the full one again`);
    }
    ok(WALKED.length === 12 * 8, '3. every button was walked for every question: ' + WALKED.length);
    console.log('  3. the list: shot, print, preview, words refused; data disabled by the kit; plan hidden in the scenes; share and the phone carry the setup only (no answer); ' + WALKED.filter(w => /refused/.test(w)).length + ' refusals seen');
  }
  if (want(4)) {
    /* the red reason goes with the question: revealed, closed, a new preset */
    for (const how of ['reveal', 'close', 'preset']) {
      await fresh();
      await preset('h2');
      await page.evaluate(() => window.we.ask()); await settle(page, 40);
      await page.click('#shot');
      eq(await noteNow(), REASON, `4. (${how}) the reason shows while the question is open`);
      eq(await page.evaluate(() => document.getElementById('shareNote').classList.contains('error')), true, `4. (${how}) in red`);
      if (how === 'reveal') await page.click('.sim-predict-actions button >> text=Reveal');
      else if (how === 'close') await page.click('.sim-predict-actions button >> text=Close');
      else await preset('pt');
      await settle(page, 60);
      eq(await noteNow(), '', `4. (${how}) it is gone with the question`);
      eq(await page.evaluate(() => document.getElementById('shareNote').classList.contains('error')), false, `4. (${how}) and no longer red`);
    }
    /* a different note (a share, a plan) is not wiped by a question closing */
    await fresh();
    await page.evaluate(() => { const n = document.getElementById('shareNote'); n.hidden = false; n.textContent = 'Link copied.'; });
    await preset('h2'); await page.evaluate(() => window.we.ask()); await page.click('.sim-predict-actions button >> text=Reveal'); await settle(page, 40);
    eq(await noteNow(), 'Link copied.', '4. another message is left alone');
  }
  if (want(10)) {
    await fresh(); await spies();
    await preset('h2'); await page.evaluate(() => window.we.ask());
    for (const id of ['shot', 'words', 'print']) {
      await page.evaluate(() => { window.__calls.length = 0; window.__acks.length = 0; });
      await page.click('#' + id); await page.click('#' + id);
      eq(await page.evaluate(() => [window.__calls.filter(t => t === 'A question is open: reveal the answer first.').length, window.__acks.slice()]), [2, [true, true]], `10. ${id}: pressed twice, the reason is announced twice`);
    }
  }
  if (want(11)) {
    /* TRAVELING AS ON MAIN: nothing refused there while a question is open */
    for (const q of ['energy', 'medium', 'long']) {
      await fresh(); await spies();
      await page.evaluate(i => window.gate.show(i), q);
      for (const id of ['shot', 'words', 'print']) {
        await page.evaluate(id => document.getElementById(id).click(), id); await settle(page, 30);
      }
      await page.click('#preview'); await settle(page, 200);
      ok((await noteNow()) !== REASON, `11. ${q}: Snapshot, Flashcards, Print and Preview are not refused in Traveling`);
      const out = await page.evaluate(() => window.__out.map(t => t.slice(0, 40)));
      ok(out.some(t => /^snapshot/.test(t)) && out.some(t => /^handoff/.test(t)) && out.some(t => /^print/.test(t)), `11. ${q}: they ran (${out.join(' | ')})`);
      ok(await page.evaluate(() => !!document.querySelector('.pk-preview-status')), `11. ${q}: the preview opened`);
      await page.keyboard.press('Escape'); await page.evaluate(() => { const c = document.querySelector('.pk-preview-close'); if (c) c.click(); });
      const title = await page.evaluate(() => { window.sheet.render(); return document.querySelector('#printArea .sim-sheet-title').textContent; });
      eq(title, 'Waves: observation sheet', `11. ${q}: and the sheet is the traveling wave's own`);
    }
    /* in a new scene they are refused */
    await fresh(); await spies(); await preset('pt'); await page.evaluate(() => window.we.ask());
    await page.click('#shot');
    eq(await noteNow(), REASON, '11. in a new scene they still are refused');
  }

  /* ── 5. THE STEP, FROM ONE NUMBER ── */
  if (want(5)) {
    for (const id of ['gentle', 'pp', 'pt', 'pu', 'wp', 'h1', 'h2', 'h3', 'h4', 's1', 's2', 's5']) {
      await fresh(); await spies(); await preset(id);
      const label = await page.textContent('#step');
      const c0 = await page.evaluate(() => window.we.cycles());
      await page.evaluate(() => { window.__calls.length = 0; });
      await page.click('#step');
      const r = await page.evaluate(() => ({ dc: window.we.cycles(), say: window.__calls.join(' | '), run: window.sceneRun ? 0 : 0 }));
      const dc = r.dc - c0;
      const m = /^Step ([\d.]+) s$/.exec(label);
      if (m) {
        const run = await page.evaluate(() => window.WaveModel.sceneSeconds(window.we.state.scene, window.we.state.wmode, window.we.state.harm));
        ok(Math.abs(dc * run - +m[1]) < 1e-9, `5. ${id}: the button says ${label}, and a press moves the clock ${(dc * run).toFixed(3)} s`);
        ok(r.say.startsWith(m[1] + ' seconds later.'), `5. ${id}: the announcement says the same number: "${r.say}"`);
      } else {
        eq(label, 'Step 1/8 cycle', `5. ${id}: the label`);
        ok(Math.abs(dc - 0.125) < 1e-9 && r.say.startsWith('An eighth of a cycle later.'), `5. ${id}: an eighth of a cycle, said so: "${r.say}"`);
      }
    }
  }

  /* ── 6. TWO PULSES OPENS WITH SOMETHING TO SEE ── */
  if (want(6)) {
    const inPicture = () => page.evaluate(() => {
      const s = window.we.state, t = (window.we.cycles() % 1) * window.WaveModel.PULSES.run;
      let outside = 0, apart = Infinity, seen = 0;
      for (let x = -3; x <= 9.0001; x += 0.05) {
        const q = window.WaveModel.pulsePartsAt(x, t, s.p1, s.p2);
        if (x < -0.5 || x > 6.5) outside = Math.max(outside, Math.abs(q.a), Math.abs(q.b)); else seen = Math.max(seen, Math.abs(q.a), Math.abs(q.b));
        if (x >= -0.5 && x <= 6.5) apart = Math.min(apart, Math.min(Math.abs(q.a), Math.abs(q.b)) / 2 > 0 ? 0 : 1);
      }
      let both = 0;
      for (let x = -0.5; x <= 6.5; x += 0.05) { const q = window.WaveModel.pulsePartsAt(x, t, s.p1, s.p2); both = Math.max(both, Math.min(Math.abs(q.a), Math.abs(q.b))); }
      return { t, outside, seen, both, running: window.loop.running, phase: document.querySelector('[data-sim-control="phase"] input').value, simT: window.rec.data().slice(-1)[0].t };
    });
    const opened = async label => {
      const r = await inPicture();
      ok(r.outside < 0.03 * 2, `6. ${label}: both pulses are wholly in the picture (${r.outside.toFixed(3)} outside)`);
      ok(r.seen > 1.9, `6. ${label}: they are there to see (largest ${r.seen.toFixed(2)})`);
      ok(r.both < 0.02, `6. ${label}: and apart (the two overlap by ${r.both.toFixed(3)})`);
      eq([r.running, +r.phase, Math.round(r.t * 1000) / 1000, Math.round(r.simT * 1000) / 1000], [false, 0.25, 1.6, 1.6], `6. ${label}: paused, the Moment slider, the moment and the graph's clock all say 1.6 s (a quarter of the 6.4 s run)`);
    };
    for (const id of ['pp', 'pt', 'pu']) { await fresh(); await preset(id); await opened('preset ' + id); }
    await fresh(); await page.check('[data-sim-control="scene"] input[value="pulses"]'); await settle(page, 60); await opened('the Scene choice');
    await page.evaluate(() => window.we.setCycles(0.8)); await page.click('#reset'); await settle(page, 60); await opened('Reset');
    await page.goto(URL_PAGE + '?sim=' + await page.evaluate(() => StateLink.encodeState({ schema: 1, values: { scene: 'pulses', p1: 2, p2: -1, mark: 30 } }))); await settle(page, 300);
    await opened('an arriving link');
    /* played through the end the run goes round with no jump: both pulses are outside the picture at the wrap */
    await page.evaluate(() => window.we.setCycles(0.99999)); const a = await page.evaluate(() => [...document.querySelectorAll('#dots circle')].map(c => +c.getAttribute('cy')));
    await page.evaluate(() => window.we.setCycles(1.00001)); const b = await page.evaluate(() => [...document.querySelectorAll('#dots circle')].map(c => +c.getAttribute('cy')));
    ok(a.every((y, i) => Math.abs(y - b[i]) < 0.5), '6. no jump at the end of the run');
    /* the questions show the opening picture under the veil, not an empty string */
    await fresh(); await page.evaluate(() => window.gate.show('pAdd'));
    eq(Math.round((await page.evaluate(() => window.we.cycles())) * 1000) / 1000, 0.25, '6. the first question sets the string at the opening moment');
  }

  /* ── 7. THE STANDING-WAVE SHEET LEAVES ITS ANSWERS TO THE STUDENT ── */
  if (want(7)) {
    for (const h of [1, 2, 3, 4]) {
      await fresh(); await preset('h' + h);
      const r = await page.evaluate(() => {
        window.sheet.render();
        const a = document.getElementById('printArea'), key = a.querySelector('.we-key');
        const student = [...a.querySelectorAll('.sim-sheet-data')].filter(t => !key.contains(t))[0];
        const rows = [...student.querySelectorAll('tbody tr')].map(tr => [...tr.children].map(td => td.textContent.trim()));
        const prompt = [...a.querySelectorAll('.sim-sheet-prompt')].map(p => p.textContent)[0];
        const kr = [...key.querySelectorAll('tbody tr')].map(tr => [...tr.children].map(td => td.textContent.trim()));
        return { rows, prompt, kr, cap: student.querySelector('caption').textContent };
      });
      const row = r.rows[h - 1];
      eq([row[1], row[2], row[3]], ['', '', ''], `7. harmonic ${h}: the student's loops, nodes and antinodes cells are blank (the prompt asks them: "${r.prompt.slice(0, 60)}")`);
      ok(row[4] !== '' && row[5] !== '', `7. harmonic ${h}: its wavelength and frequency are filled in`);
      ok(r.rows.every(x => x[1] === '' && x[2] === '' && x[3] === ''), `7. harmonic ${h}: every row's three cells are blank for the student`);
      eq(r.kr[h - 1].slice(0, 4), [String(h), String(h), String(h + 1), String(h)], `7. harmonic ${h}: the key has loops, nodes and antinodes`);
      ok(r.kr.every(x => x.every(c => c !== '')), `7. harmonic ${h}: and the key's table is full`);
      ok(/count its loops, nodes and antinodes, then do the others/.test(r.cap), `7. harmonic ${h}: the caption says what to fill in, all four rows`);
      eq(r.kr.map(x => x.slice(4)), [1, 2, 3, 4].map(n => [(12 / n).toFixed(2), (n * 0.25).toFixed(2), '3.00']), `7. harmonic ${h}: the key's wavelengths, frequencies and speeds are right (12 / n, n / 4, 3)`);
    }
  }

  /* ── 8. WORDS FOR THE PULSES THERE ARE ── */
  if (want(8)) {
    await fresh(); await preset('wp');
    await page.evaluate(() => window.we.apply(window.we.setup({ w1: 0 })));
    let k = await page.evaluate(() => { window.sheet.render(); return document.querySelector('#printArea .we-key').textContent; });
    ok(!/returns as a crest|comes back upside down|reflected/.test(k) && /No pulse is set/.test(k), `8. the wall key with no pulse does not say a trough returns as a crest`);
    await page.evaluate(() => window.we.apply(window.we.setup({ w1: 1.5 })));
    k = await page.evaluate(() => { window.sheet.render(); return document.querySelector('#printArea .we-key').textContent; });
    ok(/a crest returns as a trough/.test(k), '8. with a crest it still says a crest returns as a trough');
    await page.evaluate(() => window.we.apply(window.we.setup({ w1: -1.5 })));
    k = await page.evaluate(() => { window.sheet.render(); return document.querySelector('#printArea .we-key').textContent; });
    ok(/a trough returns as a crest/.test(k), '8. with a trough it says a trough returns as a crest');
    for (const [p1, p2, want_] of [[2, 0, /one pulse/], [0, -1.5, /one pulse/], [0, 0, /No pulse is set/], [2, -1, /where they meet/]]) {
      await page.evaluate(([a, b]) => window.we.apply(window.we.setup({ scene: 'pulses', p1: a, p2: b })), [p1, p2]);
      const t = await page.evaluate(() => { window.sheet.render(); return document.querySelector('#printArea').textContent; });
      const kt = await page.evaluate(() => document.querySelector('#printArea .we-key').textContent);
      ok(want_.test(kt), `8. pulses ${p1}, ${p2}: the key says ${want_}`);
      if (p1 === 0 || p2 === 0) ok(!/where they meet|the two pulses overlap|they overlap|each pulse has the same/.test(kt) && !/the two pulses overlap/.test(t), `8. pulses ${p1}, ${p2}: no words for a second pulse that is not there`);
      if (p1 === 0 && p2 === 0) ok(!/one pulse|passes along/.test(kt), `8. no pulse at all: the key does not go on about one pulse`);
    }
  }

  /* ── 9. AMERICAN SPELLING ── */
  if (want(9)) {
    const BRIT = /cancell|travell|Travell|metre|colour|centre\b|behaviour|neighbour|analys(e|ing)|favour|grey\b|licence\b|towards/;
    const fs = await import('node:fs');
    const readme = fs.readFileSync(new URL('../../../README.md', import.meta.url), 'utf8').split('\n').filter(l => l.includes('`Tools/114-wave-explorer.html`'));
    ok(readme.length === 1 && !BRIT.test(readme[0]), '9. the README row for 114 uses American spelling' + (BRIT.test(readme[0]) ? ': ' + readme[0].match(BRIT)[0] : ''));
    const seen = [];
    for (const q of ['pAdd', 'pCancel', 'pAfter', 'wFlip', 'wLoops', 'wFreq', 'sAdd', 'sCancel', 'sCount', 'eLong', 'eTenth', 'eNot']) {
      await fresh();
      await page.evaluate(i => window.gate.show(i), q);
      seen.push(await page.evaluate(() => document.querySelector('.sim-predict').textContent));
      await page.click('.sim-predict-actions button >> text=Reveal');
      seen.push(await page.evaluate(() => document.querySelector('.sim-predict').textContent));
    }
    await fresh();
    for (const id of ['gentle', 'pp', 'pt', 'pu', 'wp', 'h1', 'h2', 'h3', 'h4', 's1', 's2', 's3', 's4', 's5', 'e1', 'e2', 'e3', 'e4']) {
      await preset(id);
      seen.push(await page.evaluate(() => { window.sheet.render(); return document.getElementById('bar').innerText + ' ' + document.getElementById('simApp').innerText + ' ' + document.getElementById('printArea').textContent + ' ' + [...document.querySelectorAll('#bar [aria-label], #simApp [aria-label], #bar option')].map(e => e.getAttribute('aria-label') + ' ' + e.textContent).join(' '); }));
    }
    const bad = seen.join(' ').match(new RegExp('.{0,25}(' + BRIT.source + ').{0,15}'));
    ok(!bad, '9. no British spelling on the page, in a question, a choice, an explanation or a sheet' + (bad ? ': ' + bad[0] : ''));
  }

  /* ── 12. STAGE TEXT ON THE PAGE, 24 PX AT 1024 x 768 AND 1280 x 720 ── */
  if (want(12)) {
    for (const [w, h] of [[1024, 768], [1280, 720], [1920, 1080]]) {
      const pp = await prepPage(browser, BASE, { width: w, height: h });
      await pp.goto(URL_PAGE); await settle(pp, 300);
      for (const id of ['pp', 'pt', 'pu', 'wp', 'h1', 'h2', 'h3', 'h4', 's1', 's3', 's4', 'e1', 'e3']) {
        await pp.selectOption('#preset', id); await settle(pp, 60);
        await pp.evaluate(() => window.we.moment(0.5));
        const r = await pp.evaluate(() => {
          const sc = document.getElementById('svg').getBoundingClientRect().width / 900;
          const texts = [...document.querySelectorAll('#svg text.we-s')].map(t => { const b = t.getBoundingClientRect(); return { s: t.textContent, px: parseFloat(getComputedStyle(t).fontSize) * sc, r: [b.left, b.top, b.right, b.bottom] }; });
          const sv = document.getElementById('svg').getBoundingClientRect();
          const bad = [];
          texts.forEach(t => { if (t.r[0] < sv.left - 0.5 || t.r[2] > sv.right + 0.5 || t.r[1] < sv.top - 0.5 || t.r[3] > sv.bottom + 0.5) bad.push('outside: ' + t.s); });
          for (let i = 0; i < texts.length; i++) for (let j = i + 1; j < texts.length; j++) { const a = texts[i].r, b = texts[j].r; if (a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3]) bad.push('overlap: ' + texts[i].s + ' / ' + texts[j].s); }
          return { min: Math.min(...texts.map(t => t.px)), n: texts.length, bad, width: sv.width };
        });
        ok(r.n > 0 && r.min >= 24, `12. the page at ${w}x${h}, ${id}: stage text is ${r.min.toFixed(2)} px (stage ${Math.round(r.width)} px wide), 24 or more`);
        eq(r.bad, [], `12. the page at ${w}x${h}, ${id}: every text inside the picture, none on another`);
      }
      await pp.close();
    }
  }

  /* ── 13. (found by looking) the graph of a dot that nothing has reached yet is flat at 0, not at 1e-12 with a scale to match ── */
  if (want(13)) {
    for (const id of ['pp', 'pu', 'h2']) {
      await fresh(); await preset(id);
      const r = await page.evaluate(() => { const d = window.rec.data().map(x => x.vals.y); return { n: d.length, max: Math.max(...d.map(Math.abs)) }; });
      ok(r.max === 0 || r.max > 1e-3, `13. ${id}: the graph at the opening holds ${r.n} points, none a speck of ${r.max.toExponential(1)} that rescales the axis`);
    }
  }
} finally {
  await browser.close();
  server.close();
}

console.log(failed ? `smoke-we-fix2: ${passed} passed, ${failed} FAILED` : `smoke-we-fix2: ${passed} passed`);
process.exit(failed ? 1 : 0);
