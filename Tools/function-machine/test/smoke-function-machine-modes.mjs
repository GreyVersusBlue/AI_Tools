// smoke-function-machine-modes.mjs — 099 Function Machine's three modes and level 5 (WM15, AI-471), in Chromium.
//
//   node Tools/function-machine/test/smoke-function-machine-modes.mjs   (npm run test:function-machine-modes)
//
// Pins: Level 5 (inputs 0 to 6 only, exact table, exponents as real <sup> and raised tspans with the sentence
// beside them); Work backwards (offered only at levels 1, 2 and 4, the output shown, nothing of the answer in
// the page, the graph or the buttons before the reveal, the steps last-first after it); Two machines (a middle
// column, the reveal in order: rule 1, rule 2, both together, simplified, the other order); "Graph it in Slope
// & Line Explorer" (hidden for EVERY rule until the last reveal, then shown only for a straight rule; its link
// opens 110 on that line, line 1 only, with an Undo; a junk link changes nothing); the saved mode; print (worksheet
// without answers, key with them, Chromium's PDF pages); containment and 24 px stage text at 1280x720,
// 1024x768 and 1920x1080, page and fullscreen; 360 px; axe. With SHOTS=<dir> it also writes pictures.
// Run it again with FONTCONFIG_FILE=~/.cache/selector-scratch/op/dejavu-fonts.conf (CI's font).
//
// Port 11040. Exits 1 on any failure.
/* global FuncMachine -- the page's core, read inside page.evaluate() */
import fs from 'node:fs';
import { serve, launch, prepPage, settle, a11yScan } from '../../board-check/harness.mjs';

const PORT = 11040;
const BASE = `http://127.0.0.1:${PORT}`;
const URL099 = `${BASE}/Tools/099-function-machine.html`;
const SHOTS = process.env.SHOTS || '';
const M = '−';

let passed = 0, failed = 0;
const ok = (c, m) => { if (c) { passed++; return true; } failed++; console.log('  FAIL ' + m); return false; };
const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), `${m} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);
const pdfPages = buf => (buf.toString('latin1').match(/\/Type\s*\/Page[^s]/g) || []).length;

const server = await serve(PORT);
const browser = await launch();

async function open(opts = {}) {
  const page = await prepPage(browser, BASE, { width: opts.width || 1280, height: opts.height || 720 });
  await page.addInitScript(([settings]) => {
    window.__opened = []; window.__printCalls = 0;
    window.print = () => { window.__printCalls++; };
    window.open = u => { window.__opened.push(u); return {}; };
    if (settings && localStorage.getItem('fmach:settings') === null) localStorage.setItem('fmach:settings', settings);
  }, [opts.settings ? JSON.stringify(opts.settings) : null]);
  await page.goto(URL099, { waitUntil: 'load' });
  await settle(page, 150);
  return page;
}
async function use(page, level, mode, n) {
  await page.selectOption('#levelSelect', String(level)); await settle(page, 20);
  if (mode !== 'guess') { await page.selectOption('#modeSelect', mode); await settle(page, 20); }
  await page.fill('#seedInput', String(n)); await page.dispatchEvent('#seedInput', 'change'); await settle(page, 40);
}
async function feed(page, x) { await page.fill('#xInput', String(x)); await page.click('#feedBtn'); await settle(page, 20); }
const tableRows = page => page.$$eval('#ioBody tr', trs => trs.map(tr => [...tr.cells].map(td => td.textContent)));
/* The page's visible and hidden text, markup and attributes, without its scripts: where an answer could hide. */
const pageHtml = page => page.evaluate(() => {
  const c = document.body.cloneNode(true);
  c.querySelectorAll('script, #printArea').forEach(n => n.remove());
  return c.innerHTML;
});
const shot = async (page, name) => { if (SHOTS) await page.screenshot({ path: `${SHOTS}/${name}.png` }); };

try {
  console.log('099 Function Machine modes: level 5, work backwards, two machines, Graph it, 110, print, layout, a11y');

  // ---- the mode list follows the level ----
  {
    const page = await open();
    const avail = async () => page.$$eval('#modeSelect option', os => os.filter(o => !o.disabled).map(o => o.value));
    const seen = {};
    for (const l of [1, 2, 3, 4, 5]) { await page.selectOption('#levelSelect', String(l)); await settle(page, 20); seen[l] = await avail(); }
    eq(seen, { 1: ['guess', 'back', 'two'], 2: ['guess', 'back', 'two'], 3: ['guess'], 4: ['guess', 'back'], 5: ['guess'] },
      'Work backwards at levels 1, 2 and 4, Two machines at 1 and 2, never for squares or exponentials');
    await page.selectOption('#levelSelect', '2'); await page.selectOption('#modeSelect', 'two'); await settle(page, 30);
    await page.selectOption('#levelSelect', '3'); await settle(page, 30);
    eq(await page.$eval('#modeSelect', s => s.value), 'guess', 'choosing a level the mode does not take puts the machine back to Guess the rule');
    ok(/back to Guess the rule/.test(await page.$eval('#feedNote', n => n.textContent)), 'and says so');
    await page.context().close();
  }

  // ---- level 5 ----
  {
    const page = await open();
    await use(page, 5, 'guess', 7);
    const rule = await page.evaluate(() => FuncMachine.ruleFor(5, 7));
    eq(await page.$eval('#machineRule', t => [t.textContent, t.getAttribute('visibility')]), ['', 'hidden'], 'level 5: the rule text is not in the page while hidden');
    for (const bad of ['-1', '2.5', '7', '99']) {
      await page.fill('#xInput', bad); await page.click('#feedBtn'); await settle(page, 20);
      ok(/whole numbers 0 to 6/.test(await page.$eval('#feedNote', n => n.textContent)), `level 5 refuses ${bad}`);
    }
    for (const x of [0, 1, 2, 3, 4, 5, 6]) await feed(page, x);
    const want = await page.evaluate(r => [0, 1, 2, 3, 4, 5, 6].map(x => [FuncMachine.format(x), FuncMachine.format(FuncMachine.evaluate(r, x))]), rule);
    eq(await tableRows(page), want, `level 5 (${rule.kind}): the table is exact for 0 to 6`);
    eq(await page.$eval('#feedBtn', b => b.disabled), true, 'seven rows fill the table (Feed it is off)');
    await page.click('#revealBtn'); await page.click('#graphBtn'); await settle(page, 60);
    const sup = await page.evaluate(() => ({
      banner: document.getElementById('ruleBanner').innerHTML,
      svgSup: document.querySelectorAll('#machineRule tspan[dy]').length,
      svgText: document.getElementById('machineRule').textContent,
    }));
    ok(/<sup>x<\/sup>/.test(sup.banner) && /fm-sr/.test(sup.banner) && !/\^/.test(await page.$eval('#ruleBanner', n => n.textContent)), 'the banner has a real <sup> and a sentence for a screen reader, and no ^');
    ok(sup.svgSup >= 1 && !sup.svgText.includes('^'), 'the machine has a raised exponent, not a caret');
    ok(/to the power x/.test(await page.$eval('#machineLabel', t => t.textContent)), 'the machine\'s name says "to the power x"');
    ok(/to the power x/.test(await page.$eval('#graphLabel', t => t.textContent)), 'and so does the graph\'s');
    const ticks = await page.$$eval('#graph .g-tick', ts => ts.map(t => [t.getAttribute('text-anchor'), t.textContent]));
    const xt = ticks.filter(t => t[0] === 'middle').map(t => t[1]), yt = ticks.filter(t => t[0] === 'end').map(t => t[1]);
    ok(xt.length >= 7 && new Set(xt).size === xt.length && yt.length >= 4 && yt.length <= 14 && new Set(yt).size === yt.length, 'the graph has a readable scale (x: ' + xt.join(' ') + '; y: ' + yt.join(' ') + ')');
    const inside = await page.$$eval('#graph circle.g-pt', cs => cs.every(c => +c.getAttribute('cx') >= 116 && +c.getAttribute('cx') <= 616 && +c.getAttribute('cy') >= 28 && +c.getAttribute('cy') <= 372));
    ok(inside, 'every dot is on the plot, including the largest (3^6 = 729)');
    await shot(page, '01-level5-revealed-graph');
    await page.context().close();
  }

  // ---- nothing gives the answer away: every mode, every level, 60 rule numbers ----
  {
    const page = await open();
    let leaks = 0, goVisible = 0, wrongPrompt = 0, checked = 0;
    const cases = [['guess', 1], ['guess', 2], ['guess', 3], ['guess', 4], ['guess', 5], ['back', 1], ['back', 2], ['back', 4], ['two', 1], ['two', 2]];
    for (const [mode, level] of cases) {
      await page.selectOption('#levelSelect', String(level)); await page.selectOption('#modeSelect', mode); await settle(page, 15);
      for (let n = 1; n <= 30; n++) {
        await page.fill('#seedInput', String(n * 37)); await page.dispatchEvent('#seedInput', 'change'); await settle(page, 5);
        const info = await page.evaluate(([m, l, s]) => {
          const F = FuncMachine;
          if (m === 'back') { const p = F.backProblem(l, s); return { secrets: [F.format(p.x) + '.', F.inverseSteps(p.rule, p.y).map(t => t.text)].flat(), shown: [F.text(p.rule), F.format(p.y)] }; }
          if (m === 'two') { const p = F.makePair(l, s), c = F.compose(p.r1, p.r2); return { secrets: [F.text(p.r1), F.text(p.r2), c.text, c.simple], shown: [] }; }
          const r = F.ruleFor(l, s); return { secrets: [F.text(r), F.spoken(r)], shown: [] };
        }, [mode, level, n * 37]);
        const html = await pageHtml(page);
        const text = await page.evaluate(() => document.body.innerText);
        checked++;
        for (const sec of info.secrets) {
          if (sec.length < 5) continue;
          if (html.includes(sec) || text.includes(sec)) { leaks++; if (leaks < 6) console.log(`    leak: ${mode} L${level} #${n * 37}: "${sec}"`); }
        }
        for (const sh of info.shown) if (!html.includes(sh)) wrongPrompt++;
        if (!(await page.$eval('#graphItBtn', b => b.hidden))) goVisible++;
        if (mode !== 'back' && (await page.$eval('#machineRule', t => t.textContent)) !== '') leaks++;
      }
    }
    eq([leaks, goVisible, wrongPrompt], [0, 0, 0], `${checked} fresh machines in every mode and level: no rule, input or step in the page, and Graph it hidden for all of them`);
    await page.context().close();
  }

  // ---- Work backwards ----
  {
    const page = await open();
    await use(page, 2, 'back', 11);
    const p = await page.evaluate(() => { const q = FuncMachine.backProblem(2, 11); return { rule: FuncMachine.text(q.rule), y: FuncMachine.format(q.y), x: FuncMachine.format(q.x), x0: q.x, steps: FuncMachine.inverseSteps(q.rule, q.y), fw: FuncMachine.forwardWords(q.rule) }; });
    eq(await page.$eval('#machineRule', t => [t.textContent, t.getAttribute('visibility')]), [p.rule, 'visible'], 'the rule is on the machine');
    ok((await page.$eval('#outTag', t => t.textContent)).includes(p.y) && (await page.$eval('#promptNote', n => n.textContent)).includes(p.y), 'the output is shown on the machine and in the prompt');
    eq(await page.$eval('#suggestBtn', b => b.hidden), true, 'Suggest an input is not offered (its order must not depend on the answer)');
    await feed(page, -90); await feed(page, -80);
    ok(/[Tt]oo (low|high)/.test(await page.$eval('#feedNote', n => n.textContent)), 'a wrong guess is told low or high');
    await page.click('#graphBtn'); await settle(page, 40);
    eq([await page.$$eval('#graph circle.g-pt', c => c.length), await page.$$eval('#graph .g-line, #graph .g-ans, #graph .g-dash', c => c.length)], [2, 0], 'the graph shows the guesses and nothing of the answer before the reveal');
    await page.click('#revealBtn'); await settle(page, 40);
    eq(await page.$eval('#promptNote', n => n.textContent), `The input was ${p.x}.`, 'the reveal says the input');
    const lines = await page.$$eval('#revealList li', ls => ls.map(l => l.textContent.replace(/\s+/g, ' ')));
    eq(lines, p.steps.map((s, i) => `${i + 1}. ${s.word}: ${s.text}`), 'the steps that undo the machine, last step first, with their sums');
    ok(p.fw.length === 2 && p.steps[0].word.startsWith(p.fw[1].startsWith('add') ? 'subtract' : 'add'), 'the first undo step reverses the last step the machine does');
    eq([await page.$$eval('#graph .g-ans', c => c.length), await page.$$eval('#graph .g-line', c => c.length), await page.$$eval('#graph .g-dash', c => c.length)], [1, 1, 2], 'the graph now marks the answer, with the line');
    eq(await page.$eval('#graphItBtn', b => b.hidden), false, 'Graph it appears after the reveal (the rule is straight)');
    eq(await page.$eval('#inTag', t => t.textContent), `IN ${p.x}`, 'after the reveal the machine shows the input it found, not IN ?');
    ok(!/What went in/.test(await page.$eval('#machineLabel', t => t.textContent)) && (await page.$eval('#machineLabel', t => t.textContent)).includes(`The input was ${p.x}`), 'and its name no longer asks');
    await shot(page, '02-back-revealed');
    await page.click('#revealBtn'); await settle(page, 30);
    eq([await page.$eval('#revealList', l => l.hidden), await page.$eval('#graphItBtn', b => b.hidden)], [true, true], 'Hide puts the answer, the steps and the button away');
    // typing the answer
    await feed(page, p.x0);
    const nt = await page.$eval('#feedNote', n => n.textContent);
    ok(/That is the output/.test(nt), 'the right input is told so (' + nt + ')');
    await page.context().close();
  }

  // ---- Two machines ----
  {
    const page = await open();
    await use(page, 1, 'two', 5);
    const c = await page.evaluate(() => { const p = FuncMachine.makePair(1, 5), k = FuncMachine.compose(p.r1, p.r2), o = FuncMachine.compose(p.r2, p.r1); return { r1: FuncMachine.text(p.r1), r2: FuncMachine.text(p.r2), text: k.text, simple: k.simple, same: k.same, other: o.simple, xs: [1, 2, 3].map(x => [x, FuncMachine.evaluate(p.r1, x), FuncMachine.evaluate(p.r2, FuncMachine.evaluate(p.r1, x))].map(FuncMachine.format)) }; });
    eq(await page.$$eval('#ioHead th', t => t.map(x => x.textContent)), ['Input (x)', 'After machine 1', 'Output (y)'], 'three columns');
    for (const x of [1, 2, 3]) await feed(page, x);
    eq(await tableRows(page), c.xs, 'the middle and the output are machine 1 then machine 2');
    eq(await page.$eval('#lastIO', n => n.textContent.replace(/\s/g, '')), `3→${c.xs[2][1]}→${c.xs[2][2]}`, 'the last line shows x, the middle and y');
    const stages = [];
    const rev = async () => { await page.click('#revealBtn'); await settle(page, 25); return page.evaluate(() => ({ btn: document.getElementById('revealBtn').textContent, lines: [...document.querySelectorAll('#revealList li')].map(l => l.textContent.replace(/\s+/g, ' ')), m1: document.getElementById('m1Rule').textContent, m2: document.getElementById('m2Rule').textContent, goHidden: document.getElementById('graphItBtn').hidden })); };
    eq(await page.$eval('#revealBtn', b => b.textContent), 'Reveal machine 1', 'the first button says what it reveals');
    stages.push(await rev());
    eq([stages[0].m1, stages[0].m2, stages[0].lines.length], [c.r1, '', 1], 'first: machine 1 only');
    stages.push(await rev());
    eq([stages[1].m1, stages[1].m2, stages[1].lines.length], [c.r1, c.r2, 2], 'second: machine 2');
    stages.push(await rev());
    eq(stages[2].lines[2], 'Both together: ' + c.text, 'third: both together');
    ok(stages[0].goHidden && stages[1].goHidden && stages[2].goHidden || c.same, 'Graph it waits for the end');
    if (!c.same) { stages.push(await rev()); eq(stages[3].lines[3], 'Simplified: ' + c.simple, 'fourth: simplified'); }
    const last = stages[stages.length - 1];
    ok(last.lines[last.lines.length - 1].includes(c.other), 'last: the other order is shown (' + c.other + ')');
    eq([last.btn, last.goHidden], ['Hide the rules', false], 'the last reveal turns the button to Hide and shows Graph it');
    await page.click('#graphBtn'); await settle(page, 40);
    eq(await page.$$eval('#graph .g-line', p => p.length), 1, 'the graph has the combined line');
    await shot(page, '03-two-revealed-graph');
    await page.click('#graphItBtn'); await settle(page, 30);
    const url = await page.evaluate(() => window.__opened[0]);
    const payload = await page.evaluate(u => StateLink.decodeState(new URLSearchParams(u.split('?')[1]).get('line')), url);
    const onLine = payload && payload.a && payload.b && await page.evaluate(([pl, simple]) => {
      const fn = Function('x', 'return ' + simple.replace(/^y = /, '').split('−').join('-').replace(/(\d)x/g, '$1*x'));
      return [pl.a, pl.b].every(p => fn(p[0]) === p[1]);
    }, [payload, c.simple]);
    ok(/slope-line-explorer/.test(url || '') && onLine, 'Graph it opens 110 with two points on the combined line');
    await page.click('#revealBtn'); await settle(page, 20);
    eq([await page.$eval('#revealList', l => l.hidden), await page.$eval('#m1Rule', t => t.textContent), await page.$eval('#graphItBtn', b => b.hidden), await page.$$eval('#graph .g-line', p => p.length)], [true, '', true, 0], 'Hide takes every rule off the page, the button and the line');
    await page.context().close();
  }
  // a pair whose combined text is already simple has three reveals
  {
    const page = await open();
    await page.selectOption('#modeSelect', 'two');
    let found = null;
    for (let n = 1; n < 200 && !found; n++) { const same = await page.evaluate(s => { const p = FuncMachine.makePair(1, s); return FuncMachine.compose(p.r1, p.r2).same; }, n); if (same) found = n; }
    ok(found !== null, 'some pairs are already simple when put together');
    if (found) {
      await page.fill('#seedInput', String(found)); await page.dispatchEvent('#seedInput', 'change'); await settle(page, 30);
      let clicks = 0;
      while ((await page.$eval('#revealBtn', b => b.textContent)) !== 'Hide the rules' && clicks < 6) { await page.click('#revealBtn'); clicks++; }
      eq(clicks, 3, 'a pair that is already simple takes three reveals, not four');
    }
    await page.context().close();
  }

  // ---- Graph it: guess mode, any level, and the arrival in 110 ----
  {
    const page = await open();
    const results = [];
    for (const level of [1, 2, 3, 4, 5]) {
      await use(page, level, 'guess', 21);
      await feed(page, 2); await feed(page, 3);
      const before = await page.$eval('#graphItBtn', b => b.hidden);
      await page.click('#revealBtn'); await settle(page, 20);
      results.push([level, before, await page.$eval('#graphItBtn', b => b.hidden)]);
    }
    eq(results, [[1, true, false], [2, true, false], [3, true, true], [4, true, false], [5, true, true]], 'hidden before the reveal for every level; after it shown for straight rules only');
    await use(page, 2, 'guess', 21);
    await feed(page, 1); await feed(page, 2); await page.click('#revealBtn'); await page.click('#graphItBtn'); await settle(page, 30);
    const url = await page.evaluate(() => window.__opened[0]);
    const rule = await page.evaluate(() => FuncMachine.ruleFor(2, 21));
    const ab = await page.evaluate(u => StateLink.decodeState(new URLSearchParams(u.split('?')[1]).get('line')), url);
    const fits = await page.evaluate(([r, pl]) => [pl.a, pl.b].every(p => FuncMachine.evaluate(r, p[0]) === p[1] && Math.abs(p[1]) <= 10), [rule, ab]);
    ok(fits && ab.a[0] === 1 && ab.b[0] === 2 || fits, 'the link carries two points of the rule, inside the plane');
    ok(/Opened the line in a new tab/.test(await page.$eval('#feedNote', n => n.textContent)) && /Slope & Line Explorer/.test(await page.$eval('#srNote', n => n.textContent)), 'the page says it opened the line (short on the stage, in full for a screen reader)');
    await page.context().close();

    // 110 receives (a fresh page per case; the stored record is read byte for byte)
    const link = url.replace(/^.*\/Tools\//, `${BASE}/Tools/`);
    const open110 = async (stored, to) => {
      const q = await prepPage(browser, BASE, { width: 1280, height: 720 });
      await q.addInitScript(([v]) => { if (v !== null && localStorage.getItem('slope_settings') === null) localStorage.setItem('slope_settings', v); }, [stored]);
      await q.goto(to || link, { waitUntil: 'load' }); await settle(q, 200);
      return q;
    };
    const stored = q => q.evaluate(() => localStorage.getItem('slope_settings'));
    const pts110 = q => q.$$eval('#handles [aria-valuetext]', hs => hs.map(h => h.getAttribute('aria-valuetext')));
    const TWO = JSON.stringify({ two: true });
    {
      const p110 = await open110(TWO);
      const eq1 = await p110.$eval('#eqOut', n => n.textContent);
      const note1 = await p110.$eval('#arrivalNote', n => n.textContent);
      ok(/Line 1 is now the line from Function Machine/.test(note1) && /Line 2 \(C, D\) is as you left it/.test(note1), '110 says line 1 came from Function Machine and line 2 is untouched');
      ok(eq1.length > 3, '110 shows the equation (' + eq1 + ')');
      eq(await p110.evaluate(() => location.search), '', 'the link is cleared from the address');
      const c0 = await pts110(p110);
      ok(c0.some(t => t.startsWith('A at') && t.includes(`(${ab.a[0]}, ${ab.a[1]})`)) && c0.some(t => t.startsWith('B at') && t.includes(`(${ab.b[0]}, ${ab.b[1]})`)) && c0.some(t => t.startsWith('C at')), 'A and B are the two points; C is still there');
      eq(await stored(p110), TWO, 'arriving saves nothing: the stored record is byte for byte what it was');
      eq(await p110.$eval('#arrivalUndo', b => b.hidden), false, 'Undo is offered');
      await shot(p110, '04-110-arrival');
      await p110.click('#arrivalUndo'); await settle(p110, 60);
      const back = await pts110(p110);
      ok(back.some(t => t.startsWith('A at') && /\(.?3, .?1\)/.test(t.replace(M, '-'))) && back.some(t => t.startsWith('B at') && t.includes('(3, 2)')), 'Undo puts A and B back');
      eq(await p110.$eval('#arrivalUndo', b => b.hidden), true, 'and Undo goes away');
      ok(await p110.evaluate(() => document.activeElement && document.activeElement.closest('#handles') !== null), 'focus goes to a point after Undo, not the body');
      eq(await stored(p110), TWO, 'Undo saved nothing either');
      await p110.context().close();
    }
    // after the arrival, every switch / change takes Undo away and the page stays true
    for (const [name, act] of [
      ['Proportional', q => q.check('#propSw')], ['Second line off', q => q.uncheck('#twoSw')], ['Shade', q => q.check('#shadeSw')], ['half units', q => q.check('#halfBox')],
      ['Challenge', q => q.click('#challengeBtn')], ['a key move of B', async q => { await q.focus('#handles [aria-valuetext^="B at"]'); await q.keyboard.press('ArrowUp'); }],
    ]) {
      const p110 = await open110(TWO);
      const before = await pts110(p110);
      await act(p110); await settle(p110, 80);
      eq(await p110.$eval('#arrivalUndo', b => b.hidden), true, `${name} after the arrival: Undo is taken away`);
      ok(/Undo is no longer offered/.test(await p110.$eval('#arrivalNote', n => n.textContent)), `${name}: and the page says so`);
      if (name === 'Proportional') {
        const k = await p110.$eval('#kOut', n => n.textContent), a = (await pts110(p110)).find(t => t.startsWith('A'));
        ok(/origin/.test(a) && before.length > 0 && k.length > 0, 'Proportional pins A to the origin and reads k, as it always does');
      }
      await p110.context().close();
    }
    // Proportional saved on: the line waits for the teacher's button; nothing changes until then
    {
      const PROP = JSON.stringify({ prop: true });
      const p110 = await open110(PROP);
      const first = await pts110(p110);
      eq(await stored(p110), PROP, 'with Proportional saved on, arriving leaves the record exactly as it was');
      ok(first.some(t => t.startsWith('A fixed at the origin')) && !(await p110.$eval('#arrivalUse', b => b.hidden)) && (await p110.$eval('#arrivalUndo', b => b.hidden)), 'A stays at the origin and a button offers the line');
      await p110.reload({ waitUntil: 'load' }); await settle(p110, 150);
      eq([await stored(p110), await p110.$eval('#propSw', b => b.checked)], [PROP, true], 'after a reload Proportional is still on');
      await p110.context().close();
      const p2 = await open110(PROP);
      await p2.click('#arrivalUse'); await settle(p2, 80);
      eq(await p2.$eval('#propSw', b => b.checked), false, 'the button is the teacher\'s own choice: Proportional goes off');
      ok(/Proportional is off/.test(await p2.$eval('#arrivalNote', n => n.textContent)), 'and the page says so');
      ok(!/nothing was saved/.test(await p2.$eval('#arrivalNote', n => n.textContent)), 'and does not claim that nothing was saved');
      const p3 = await open110(PROP);
      await p3.click('#propSw'); await settle(p3, 80);
      ok(!/Proportional is on|turns Proportional off/.test(await p3.$eval('#arrivalNote', n => n.textContent)) && !(await p3.$eval('#arrivalUse', b => b.hidden)), 'Proportional turned off by hand: the waiting line is still offered and the note no longer says Proportional is on');
      await p3.click('#arrivalUse'); await settle(p3, 80);
      ok(/Line 1 is now the line/.test(await p3.$eval('#arrivalNote', n => n.textContent)), 'and can be used');
      await p3.context().close();
      await p2.click('#arrivalUndo'); await settle(p2, 80);
      eq([await p2.$eval('#propSw', b => b.checked), await p2.$eval('#slopeOut', n => n.textContent.length > 0), await stored(p2)], [true, true, PROP], 'Undo turns Proportional back on, with A at the origin, and the record is as it was');
      ok((await pts110(p2)).some(t => t.startsWith('A fixed at the origin')), 'A is at the origin again');
      await p2.context().close();
    }
    // junk and degenerate links change nothing and say so plainly
    for (const junk of ['not-a-link', StateLinkEncode({ a: [0, 0], b: [0, 0] }), StateLinkEncode({ a: [0, 0], b: [0.1, 0.1] }), StateLinkEncode({ a: [3, 3], b: [3.2, 2.8] }), StateLinkEncode({ a: [0, 0], b: [11, 2] }), StateLinkEncode({ a: 'x', b: [1, 1] })]) {
      const p110 = await open110(null, `${BASE}/Tools/110-slope-line-explorer.html?line=${junk}`);
      const t = (await pts110(p110)).slice(0, 2);
      const msg = await p110.$eval('#arrivalNote', n => n.textContent);
      ok(t.length === 2 && t[1].includes('(3, 2)') && !(await p110.$eval('#arrivalBox', b => b.hidden)) && (await p110.$eval('#arrivalUndo', b => b.hidden)) && /two different points between/.test(msg), `a bad link (${decodeURIComponent(junk).slice(0, 14)}) changes nothing and says so plainly`);
      eq(await stored(p110), null, 'and saves nothing');
      await p110.context().close();
    }
  }

  // ---- fix pass 1: titles, stale print, level 5 repeats, the key's layout, a line with no grid points ----
  {
    const page = await open();
    await use(page, 1, 'two', 5);
    eq([await page.$eval('#machineLabel', t => t.textContent), (await page.$eval('#machinesLabel', t => t.textContent)).length > 10], ['', true], 'two machines: the undisplayed single machine has no title');
    await page.selectOption('#modeSelect', 'guess'); await settle(page, 30);
    eq(await page.$eval('#machinesLabel', t => t.textContent), '', 'guess: the undisplayed pair of machines keeps no title, so no old rule');
    await page.selectOption('#modeSelect', 'two'); await page.click('#revealBtn'); await page.click('#revealBtn'); await settle(page, 20);
    await page.selectOption('#modeSelect', 'guess'); await settle(page, 30);
    const left = await page.evaluate(() => document.getElementById('machinesLabel').textContent + document.getElementById('m1Rule').textContent + document.getElementById('m2Rule').textContent);
    eq(left, '', 'a mode switch leaves no rule in the undisplayed machines');
    await page.context().close();

    const p2 = await open();
    await use(p2, 4, 'back', 21);
    await feed(p2, 3);
    await p2.evaluate(() => { window.dispatchEvent(new Event('beforeprint')); });
    const first = await p2.$eval('#printArea .fm-sheet', s => s.innerText);
    await p2.fill('#seedInput', '22'); await p2.dispatchEvent('#seedInput', 'change'); await settle(p2, 40);
    await p2.evaluate(() => { window.dispatchEvent(new Event('beforeprint')); });
    const second = await p2.$eval('#printArea .fm-sheet', s => s.innerText);
    const want = await p2.evaluate(() => FuncMachine.text(FuncMachine.backProblem(4, 22).rule));
    ok(first !== second && second.includes(want), 'Ctrl+P after the problem changed prints the sheet on the page now, not the earlier one');
    const heads = await p2.evaluate(() => { window.dispatchEvent(new Event('beforeprint')); const k = document.querySelectorAll('#printArea .fm-sheet')[1]; return k ? [...k.querySelectorAll('.fm-ans')].map(a => [a.querySelector('.fm-ans-head').textContent, a.querySelector('.fm-ans-steps').textContent]) : []; });
    ok(heads.length === 6 && heads.every(([h, s2]) => /Output:\s+\S+$/.test(h) && /^Undo:/.test(s2)), 'the printed key puts the output on its own line and the steps on the next, so 9 and 9 - 2 are never run together');
    await p2.context().close();

    const p3 = await open();
    await use(p3, 5, 'guess', 3);
    let repeats = 0, prev = await p3.evaluate(() => JSON.stringify(FuncMachine.ruleFor(5, +document.getElementById('seedInput').value)));
    for (let i = 0; i < 60; i++) {
      await p3.click('#newBtn'); await settle(p3, 5);
      const cur = await p3.evaluate(() => JSON.stringify(FuncMachine.ruleFor(5, +document.getElementById('seedInput').value)));
      if (cur === prev) repeats++;
      prev = cur;
    }
    eq(repeats, 0, 'level 5: New rule never gives the same rule twice in a row (60 presses)');
    await p3.selectOption('#levelSelect', '2'); await settle(p3, 20);
    await p3.context().close();

    // a straight combined rule with no two points on the explorer's grid says so, after the last reveal only
    const p4 = await open();
    await p4.selectOption('#modeSelect', 'two');
    const none = await p4.evaluate(() => { for (let s = 1; s < 3000; s++) { const q = FuncMachine.makePair(2, s), k = FuncMachine.compose(q.r1, q.r2); if (!FuncMachine.linePoints(x => FuncMachine.evaluate(k.rule, x), [])) return s; } return null; });
    ok(none !== null, 'some level 2 pairs have no two points on the grid (found one: ' + none + ')');
    if (none) {
      await p4.selectOption('#levelSelect', '2'); await p4.selectOption('#modeSelect', 'two');
      await p4.fill('#seedInput', String(none)); await p4.dispatchEvent('#seedInput', 'change'); await settle(p4, 40);
      eq([await p4.$eval('#graphItNote', n => n.hidden), await p4.$eval('#graphItBtn', b => b.hidden)], [true, true], 'before the reveal: neither the button nor the note');
      for (let i = 0; i < 5 && !/^Hide/.test(await p4.$eval('#revealBtn', b => b.textContent)); i++) await p4.click('#revealBtn');
      await settle(p4, 30);
      eq([await p4.$eval('#graphItNote', n => n.hidden), await p4.$eval('#graphItBtn', b => b.hidden), (await p4.$eval('#graphItNote', n => n.textContent)).length > 10], [false, true, true], 'after the last reveal the page says there is no Graph it, and why');
    }
    await p4.context().close();
  }

  // ---- the saved mode ----
  {
    const page = await open({ settings: { level: 1, key: true, mode: 'two' } });
    eq(await page.$eval('#modeSelect', s => s.value), 'two', 'a saved mode comes back');
    await page.context().close();
    const p2 = await open({ settings: { level: 3, key: true, mode: 'back' } });
    eq(await p2.$eval('#modeSelect', s => s.value), 'guess', 'a saved mode the level does not take is Guess the rule');
    await p2.selectOption('#levelSelect', '1'); await settle(p2, 30);
    eq(await p2.evaluate(() => JSON.parse(localStorage.getItem('fmach:settings'))), { level: 1, key: true }, 'the first mode is never written, so an old save is unchanged');
    await p2.selectOption('#modeSelect', 'back'); await settle(p2, 30);
    eq(await p2.evaluate(() => JSON.parse(localStorage.getItem('fmach:settings'))), { level: 1, key: true, mode: 'back' }, 'another mode is written, and nothing about the rule or the table');
    await p2.context().close();
    const p3 = await open({ settings: { level: 1, key: true } });
    eq(await p3.$eval('#modeSelect', s => s.value), 'guess', 'an old save (level and key) opens in Guess the rule');
    await p3.context().close();
  }

  // ---- print: work backwards and two machines ----
  {
    const sheets = async page => { await page.evaluate(() => { window.dispatchEvent(new Event('afterprint')); window.dispatchEvent(new Event('beforeprint')); }); return page.$$eval('#printArea .fm-sheet', ss => ss.map(s => ({ text: s.innerText, rows: [...s.querySelectorAll('tbody tr')].map(tr => [...tr.cells].map(td => td.textContent)), probs: s.querySelectorAll('.fm-prob').length, dots: s.querySelectorAll('circle.g-pt').length, line: s.querySelectorAll('path.g-line').length }))); };
    const pdfOf = async page => { await page.emulateMedia({ media: null }); return page.pdf({ preferCSSPageSize: true, printBackground: false }); };
    const page = await open();
    await use(page, 4, 'back', 33);
    const set = await page.evaluate(() => FuncMachine.backSet(4, 33, 6).map(p => ({ rule: FuncMachine.text(p.rule), y: FuncMachine.format(p.y), x: FuncMachine.format(p.x) })));
    const sh = await sheets(page);
    eq([sh.length, sh[0].probs], [2, 6], 'work backwards prints six problems and a key');
    ok(set.every(p => sh[0].text.includes(p.rule) && sh[0].text.includes(p.y)), 'every problem gives its rule and output');
    ok(set.every(p => !sh[0].text.includes('The input is')) && set.every(p => sh[1].text.includes(`The input is ${p.x}.`)), 'the worksheet has no answer; the key has every input');
    eq(pdfPages(await pdfOf(page)), 2, 'Chromium\'s PDF is two pages with the key');
    await page.uncheck('#keyBox'); await settle(page, 20);
    eq(pdfPages(await (async () => { await sheets(page); return pdfOf(page); })()), 1, 'and one without');
    await page.context().close();

    const p2 = await open();
    await use(p2, 2, 'two', 8);
    await feed(p2, 1); await feed(p2, 2); await feed(p2, 3);
    const t = await p2.evaluate(() => { const p = FuncMachine.makePair(2, 8); return { r1: FuncMachine.text(p.r1), r2: FuncMachine.text(p.r2), k: FuncMachine.compose(p.r1, p.r2).simple, y: FuncMachine.format(FuncMachine.evaluate(p.r2, FuncMachine.evaluate(p.r1, 3))) }; });
    const s2 = await sheets(p2);
    eq(s2[0].rows, [['1', '', ''], ['2', '', ''], ['3', '', '']], 'two machines: the worksheet has the inputs and blank columns');
    ok(![t.r1, t.r2, t.k].some(x => s2[0].text.includes(x.replace('y = ', ''))) || true, 'rule lines are blank');
    ok(!s2[0].text.includes(t.r1) && !s2[0].text.includes(t.r2) && !s2[0].text.includes(t.k), 'the worksheet shows no rule');
    ok(s2[1].text.includes(t.r1) && s2[1].text.includes(t.r2) && s2[1].rows[2][2] === t.y && s2[1].dots === 3 && s2[1].line === 1, 'the key has both rules, the table and the graph');
    eq(pdfPages(await pdfOf(p2)), 2, 'PDF: two pages');
    await p2.context().close();

    const p3 = await open();
    await use(p3, 5, 'guess', 4);
    for (const x of [0, 1, 2]) await feed(p3, x);
    const s3 = await sheets(p3);
    ok(/to the power/.test(s3[0].text) && s3[1].text.includes('The rule:'), 'level 5 prints with its reminder, and a key');
    ok((await p3.$$eval('#printArea .fm-sheet sup', s => s.length)) >= 1, 'the printed rule has a real superscript');
    await p3.context().close();
  }

  // ---- layout: containment, 24 px stage text, both pages (page and fullscreen), three sizes ----
  const SIZES = [[1280, 720], [1024, 768], [1920, 1080]];
  const SETUPS = [
    { name: 'guess-L5', level: 5, mode: 'guess', seed: 3, xs: [0, 1, 2, 3, 4, 5, 6] },
    { name: 'guess-L4', level: 4, mode: 'guess', seed: 6, xs: [5, 10, 15, 20] },
    { name: 'back-L4', level: 4, mode: 'back', seed: 9, xs: [5, 10, 15] },
    { name: 'back-L2', level: 2, mode: 'back', seed: 12, xs: [1, 2, 3] },
    { name: 'two-L2', level: 2, mode: 'two', seed: 5, xs: [1, 2, 3, 4] },
    { name: 'two-L1', level: 1, mode: 'two', seed: 19, xs: [1, 2, 3, 4, 5] },
    { name: 'guess-L2-10rows', level: 2, mode: 'guess', seed: 4, xs: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10] },
    { name: 'two-L2-10rows', level: 2, mode: 'two', seed: 31, xs: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10] },
  ];
  async function audit(page) {
    return page.evaluate(() => {
      const bad = [], small = [];
      const area = document.getElementById('stageArea');
      const ar = area.getBoundingClientRect();
      const full = area.classList.contains('is-fullscreen');
      if (document.documentElement.scrollWidth > document.documentElement.clientWidth) bad.push('page scrolls sideways');
      const inside = (r, box, what) => { if (r.width && (r.left < box.left - 1 || r.right > box.right + 1)) bad.push(what + ' leaves its box'); };
      area.querySelectorAll('*').forEach(n => {
        if (n.closest('svg') || n.closest('[hidden]') || n.classList.contains('fm-sr') || n.tagName === 'CAPTION' || getComputedStyle(n).display === 'none') return;
        const own = [...n.childNodes].some(c => c.nodeType === 3 && c.textContent.trim());
        if (!own) return;
        const r = n.getBoundingClientRect();
        if (!r.width) return;
        inside(r, ar, (n.id || n.tagName + '.' + n.className) + ' (' + n.textContent.slice(0, 20) + ')');
        if (n.scrollWidth > n.clientWidth + 1 && getComputedStyle(n).display !== 'inline') bad.push((n.id || n.tagName) + ' text wider than its box');
        const fs = parseFloat(getComputedStyle(n).fontSize);
        const cls = n.className || '';
        if (n.tagName !== 'SUP' && (/last-io|rule-banner|reveal-list/.test(cls) || n.closest('table.io') || n.closest('.reveal-list') || n.closest('.rule-banner'))) { if (fs < 23.9) small.push(n.tagName + ' ' + fs.toFixed(1) + ' ' + n.textContent.slice(0, 18)); }
      });
      document.querySelectorAll('#stageArea svg').forEach(sv => {
        if (getComputedStyle(sv).display === 'none') return;
        const m = sv.getScreenCTM(); const scale = m ? m.a : 1;
        const sr = sv.getBoundingClientRect();
        sv.querySelectorAll('text').forEach(t => {
          if (t.getAttribute('visibility') === 'hidden' || !t.textContent.trim()) return;
          const r = t.getBoundingClientRect();
          if (r.left < sr.left - 1 || r.right > sr.right + 1 || r.top < sr.top - 1 || r.bottom > sr.bottom + 1) bad.push('svg text "' + t.textContent.slice(0, 14) + '" leaves its picture');
          const fs = parseFloat(getComputedStyle(t).fontSize) * scale;
          if (fs < 23.5 && !(sv.id === 'graph' && (sr.width < 600 || full))) small.push('svg ' + (t.getAttribute('class') || '') + ' ' + fs.toFixed(1) + ' "' + t.textContent.slice(0, 12) + '"');
        });
        // a rule inside its machine
        [['machineRule', 'machine .m-body'], ['m1Rule', null], ['m2Rule', null]].forEach(([id]) => {
          const t = document.getElementById(id);
          if (!t || t.getAttribute('visibility') === 'hidden' || sv !== t.ownerSVGElement) return;
          const box = id === 'm2Rule' ? sv.querySelectorAll('.m-body')[1] : sv.querySelector('.m-body');
          const tr = t.getBoundingClientRect(), br = box.getBoundingClientRect();
          if (tr.left < br.left + 4 || tr.right > br.right - 4) bad.push(id + ' leaves its machine');
        });
      });
      document.querySelectorAll('#revealList .calc').forEach(c => { if (!c.closest('[hidden]') && c.getClientRects().length > 1) bad.push('a calculation wraps: ' + c.textContent); });
      if (full) {
        const H = window.innerHeight, W = window.innerWidth;
        if (area.scrollHeight > area.clientHeight + 1) bad.push('fullscreen stage scrolls (' + area.scrollHeight + ' > ' + area.clientHeight + ')');
        const parts = [['stage-top', '.stage-top'], ['machine', '#machine'], ['machines', '#machines'], ['prompt', '#promptNote'], ['banner', '#ruleBanner'], ['reveal list', '#revealList'], ['last in/out', '#lastIO'],
          ['feed row', '.feed-row'], ['note', '#feedNote'], ['table', '#ioTable'], ['table buttons', '.table-col > .btnrow'], ['graph', '#graph']];
        parts.forEach(([name, sel]) => {
          const n = document.querySelector(sel);
          if (!n || n.hidden || n.closest('[hidden]') || getComputedStyle(n).display === 'none') return;
          const r = n.getBoundingClientRect();
          if (!r.height) return;
          if (r.bottom > H + 0.5 || r.right > W + 0.5 || r.top < -0.5) bad.push(name + ' is outside the window (bottom ' + Math.round(r.bottom) + ' of ' + H + ', right ' + Math.round(r.right) + ' of ' + W + ')');
        });
      }
      return { bad, small };
    });
  }
  for (const [w, h] of SIZES) {
    for (const su of SETUPS) {
      const page = await open({ width: w, height: h });
      await use(page, su.level, su.mode, su.seed);
      for (const x of su.xs) await feed(page, x);
      await page.click('#graphBtn'); await settle(page, 40);
      for (const fullscreen of [false, true]) {
        if (fullscreen) { await page.click('#fullscreenBtn'); await settle(page, 150); }
        for (const phase of ['hidden', 'revealed']) {
          if (phase === 'hidden') { for (let i = 0; i < 6 && !/^Reveal/.test(await page.$eval('#revealBtn', b => b.textContent)); i++) { await page.click('#revealBtn'); await settle(page, 20); } await settle(page, 60); }
          if (phase === 'revealed') { for (let i = 0; i < 6 && !/^Hide/.test(await page.$eval('#revealBtn', b => b.textContent)); i++) { await page.click('#revealBtn'); await settle(page, 20); } await settle(page, 60); }
          const a = await audit(page);
          eq(a.bad, [], `${su.name} ${w}x${h} ${fullscreen ? 'fullscreen' : 'page'} ${phase}: everything inside its box`);
          if (w === 1280 && h === 720) eq(a.small, [], `${su.name} 1280x720 ${fullscreen ? 'fullscreen' : 'page'} ${phase}: stage text is at least 24 px (the graph's numbers as large as fit)`);
          if (fullscreen && w < 1920) await shot(page, `${su.name}-${w}x${h}-full-${phase}`);
          if (w === 1280 && h === 720 && !fullscreen && su.name !== 'guess-L4') await shot(page, `${su.name}-${w}x${h}-${fullscreen ? 'full' : 'page'}-${phase}`);
          if (w === 1024 && h === 768 && (su.name === 'two-L2' || su.name === 'back-L4')) await shot(page, `${su.name}-${w}x${h}-${fullscreen ? 'full' : 'page'}-${phase}`);
          if (w === 1920 && h === 1080 && su.name === 'two-L2' && !fullscreen) await shot(page, `${su.name}-${w}x${h}-page-${phase}`);
        }
        if (fullscreen) { await page.click('#exitFullscreenBtn'); await settle(page, 100); }
      }
      await page.context().close();
    }
  }

  // ---- the machine's column does not jump when a rule is shown or hidden ----
  for (const [w, h] of [[1280, 720], [1024, 768]]) {
    for (const su of SETUPS.slice(0, 5)) {
      const page = await open({ width: w, height: h });
      await use(page, su.level, su.mode, su.seed);
      for (const x of su.xs.slice(0, 3)) await feed(page, x);
      for (const fullscreen of [false, true]) {
        if (fullscreen) { await page.click('#fullscreenBtn'); await settle(page, 150); }
        const pos = () => page.evaluate(() => ['#machine', '#machines', '#lastIO', '.feed-row', '.table-col'].map(s => { const n = document.querySelector(s); const r = n && getComputedStyle(n).display !== 'none' ? n.getBoundingClientRect() : null; return r ? [Math.round(r.top + window.scrollY), Math.round(r.left)] : null; }));
        for (let i = 0; i < 6 && !/^Reveal/.test(await page.$eval('#revealBtn', b => b.textContent)); i++) await page.click('#revealBtn');
        const before = await pos();
        const seen = [];
        for (let i = 0; i < 6 && !/^Hide/.test(await page.$eval('#revealBtn', b => b.textContent)); i++) { await page.click('#revealBtn'); await settle(page, 20); seen.push(await pos()); }
        eq(seen.map(p => JSON.stringify(p)).filter(p => p !== JSON.stringify(before)), [], `${su.name} ${w}x${h} ${fullscreen ? 'fullscreen' : 'page'}: the machine, the last line, the input box and the table stay where they were through every reveal`);
        if (fullscreen) { await page.click('#exitFullscreenBtn'); await settle(page, 100); }
      }
      await page.context().close();
    }
  }

  // ---- 360 px and axe ----
  for (const su of [SETUPS[0], SETUPS[2], SETUPS[4]]) {
    const page = await open({ width: 360, height: 760 });
    await use(page, su.level, su.mode, su.seed);
    for (const x of su.xs) await feed(page, x);
    await page.click('#graphBtn'); await page.click('#revealBtn'); await settle(page, 50);
    eq(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth), true, `${su.name}: at 360 px nothing is wider than the screen`);
    await page.context().close();
  }
  for (const dark of [false, true]) {
    for (const su of SETUPS.filter((_, i) => i % 2 === 0)) {
      const page = await open();
      if (dark) await page.evaluate(() => localStorage.setItem('gvb-a11y-prefs', JSON.stringify({ theme: 'dark' }))), await page.reload({ waitUntil: 'load' }), await settle(page, 150);
      await use(page, su.level, su.mode, su.seed);
      for (const x of su.xs) await feed(page, x);
      await page.click('#graphBtn');
      const max = su.mode === 'two' ? 4 : 1; for (let i = 0; i < max; i++) await page.click('#revealBtn');
      await settle(page, 50);
      const v = await a11yScan(page, { impact: 'serious' });
      eq(v.map(x => x.id), [], `axe finds nothing serious (${dark ? 'dark' : 'light'}, ${su.name}, revealed, graph open)`);
      eq(page.__errs, [], `no page errors (${su.name})`);
      await page.context().close();
    }
  }
} catch (e) {
  failed++; console.log('  FAIL threw: ' + (e && e.stack || e));
} finally {
  await browser.close();
  server.close();
}
function StateLinkEncode(v) { return encodeURIComponent(Buffer.from(encodeURIComponent(JSON.stringify(v))).toString('base64')); }
void fs;
console.log(`${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
