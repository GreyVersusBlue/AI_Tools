// smoke-debate.mjs — the page of 158 Debate & Speech Round Runner (WE04), driven in Chromium.
//
//   node Tools/debate-round-runner/test/smoke-debate.mjs   (npm run test:debate-round-runner)
//   FONTCONFIG_FILE=~/.cache/selector-scratch/op/dejavu-fonts.conf node ...   (CI renders with DejaVu Sans only: run it both ways)
//
// Pins: a first visit (five formats, the adaptation note, the order and the prep line, names for each side); every format
// builds its own form; a public-forum round is run with names, a prep, Next and Back, and a reload mid-speech and mid-prep puts
// the round back where it was; the clock on a pinned page time (a tab that sleeps ten minutes, a pause, back/next mid-speech,
// prep while a speech is paused, a bank that never goes below 0); the 30-second warning is a word and a dashed border as well as
// a colour and the time-up a word and a double border, and both are announced once; the bell follows the Sound switch; keys; the
// round is stored in drr:round only while it runs and ending it removes it, names are kept only in a setup saved by name, and
// drr_settings_v1 holds the format, the bell and the scoring choice and nothing else; the run view's text is 24 px or more
// and the timer far larger at 1280x720, 1024x768 and 1920x1080 with a long resolution and long names, nothing covers a control
// below 1100 px wide; the three prints (flow sheet, outline cards, scoring sheet with default criteria or a 003 rubric read
// only: 003's keys are byte for byte what they were) and their page counts; no winner, vote or total anywhere; at 360 px nothing
// scrolls sideways; text stays in its box; axe is clean light, dark and on the run view. print() is stubbed.
//
// Port 10652. Exits 1 on any failure.
import { serve, launch, prepPage, settle, a11yScan } from '../../board-check/harness.mjs';

const PORT = 10652;
const BASE = `http://127.0.0.1:${PORT}`;
const URL = `${BASE}/Tools/158-debate-round-runner.html`;
const T0 = Date.parse('2027-01-12T15:00:00Z');

let passed = 0, failed = 0;
const ok = (c, m) => { if (c) { passed++; return true; } failed++; console.log('  FAIL ' + m); return false; };
const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), `${m} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);
const pdfPages = buf => (buf.toString('latin1').match(/\/Type\s*\/Page[^s]/g) || []).length;

const server = await serve(PORT);
const browser = await launch();
// a step that waits on a timer the pinned page clock never fires would hang for good: fail instead
setTimeout(() => { console.log('  FAIL the suite ran past its 9 minutes'); process.exit(1); }, 540000).unref();

// a stand-in for the audio the page rings with: counts the tones started
const FAKE_AUDIO = () => {
  window.__tones = [];
  window.AudioContext = window.webkitAudioContext = class {
    constructor() { this.state = 'running'; this.currentTime = 0; this.destination = {}; }
    resume() { return Promise.resolve(); }
    createOscillator() { const o = { frequency: { value: 0 }, connect() {}, start() { window.__tones.push(o.frequency.value); }, stop() {} }; return o; }
    createGain() { return { gain: { value: 0 }, connect() {} }; }
  };
};

async function open(opts = {}) {
  const page = await prepPage(browser, BASE, { width: opts.width || 1280, height: opts.height || 900 });
  page.on('dialog', d => d.accept());
  await page.addInitScript(FAKE_AUDIO);
  await page.addInitScript(([dark, pairs]) => {
    window.__printCalls = 0; window.print = () => { window.__printCalls++; };
    if (dark) localStorage.setItem('gvb-a11y-prefs', JSON.stringify({ theme: 'dark' }));
    (pairs || []).forEach(([k, v]) => { if (sessionStorage.getItem('seeded:' + k) === null) { localStorage.setItem(k, v); sessionStorage.setItem('seeded:' + k, '1'); } });
  }, [!!opts.dark, opts.store || null]);
  if (opts.clock) { await page.clock.install({ time: T0 }); await page.clock.pauseAt(T0 + 1000); }
  await page.goto(opts.url || URL, { waitUntil: 'load' });
  await settle(page, 200);
  return page;
}
const text = (page, sel) => page.$eval(sel, e => e.textContent.trim());
const state = page => page.$eval('#runClock', e => e.dataset.state);
const lsKeys = page => page.evaluate(() => Object.keys(localStorage).sort());
const ls = (page, k) => page.evaluate(k => localStorage.getItem(k), k);
const active = page => page.$eval('#runStage', e => e.classList.contains('active'));
const PF_NAMES = { '#names-0': 'Ana Reyes\nBo Chen', '#names-1': 'Cy Lund\nDi Stone' };
async function setupPF(page, names = PF_NAMES, topic = 'Resolved: homework should be optional.') {
  await page.selectOption('#fmt', 'pf');
  for (const [sel, v] of Object.entries(names)) await page.fill(sel, v);
  await page.fill('#topic', topic);
}
async function startRound(page, fmt = 'pf') {
  if (fmt === 'pf') await setupPF(page);
  await page.click('#startBtn'); await settle(page, 150);
}

// every text in the run view is 24 px or more; the timer is far larger
const runSizes = page => page.evaluate(() => {
  const root = document.querySelector('#runStage'); const small = [];
  for (const e of root.querySelectorAll('*')) {
    if (e.offsetParent === null && getComputedStyle(e).position !== 'fixed') continue;
    if (![...e.childNodes].some(n => n.nodeType === 3 && n.textContent.trim())) continue;
    const fs = parseFloat(getComputedStyle(e).fontSize);
    if (fs < 24) small.push((e.id || e.className || e.tagName) + ' ' + fs);
  }
  return { small, timer: parseFloat(getComputedStyle(document.querySelector('#runTime')).fontSize) };
});
// nothing in the run view sticks out of it, nothing overlaps its neighbour, no control is covered
const runFit = page => page.evaluate(() => {
  const root = document.querySelector('#runStage'); const rr = root.getBoundingClientRect(); const bad = [];
  const blocks = ['.run-top', '#runTopic', '.run-now', '#runClock', '#runNext', '#runPrep', '.run-controls'].map(s => [s, document.querySelector(s)]).filter(([, e]) => e && !e.hidden);
  for (const [s, e] of blocks) { const r = e.getBoundingClientRect(); if (r.left < rr.left - 1 || r.right > rr.right + 1 || r.top < rr.top - 1 || r.bottom > rr.bottom + 1) bad.push('block ' + s + ' outside the screen'); }
  for (let i = 0; i < blocks.length; i++) for (let j = i + 1; j < blocks.length; j++) {
    const a = blocks[i][1].getBoundingClientRect(), b = blocks[j][1].getBoundingClientRect();
    if (a.height && b.height && a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1) bad.push('overlap ' + blocks[i][0] + ' / ' + blocks[j][0]);
  }
  for (const e of root.querySelectorAll('*')) {
    if (e.offsetParent === null && getComputedStyle(e).position !== 'fixed') continue;
    if (![...e.childNodes].some(n => n.nodeType === 3 && n.textContent.trim())) continue;
    const r = e.getBoundingClientRect(); if (!r.width) continue;
    if (e.id !== 'runTopic' && !e.closest('#runTopic') && e.scrollWidth > e.clientWidth + 2 && getComputedStyle(e).display !== 'inline') bad.push('wide ' + (e.id || e.className));
    if (r.right > rr.right + 1 || r.left < rr.left - 1) bad.push('x ' + (e.id || e.className || e.tagName));
  }
  for (const b of root.querySelectorAll('button')) {
    if (b.offsetParent === null) continue;
    const r = b.getBoundingClientRect();
    if (r.left < 0 || r.top < 0 || r.right > innerWidth + 1 || r.bottom > innerHeight + 1) { bad.push('button off screen ' + b.id + ' ' + b.textContent); continue; }
    const top = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
    if (top !== b && !b.contains(top)) bad.push('button covered ' + b.id + ' ' + b.textContent);
  }
  return bad.slice(0, 8);
});
// every visible text element on a page sits inside its box
const inside = (page, rootSel) => page.evaluate(sel => {
  const root = document.querySelector(sel); const bad = []; const rr = root.getBoundingClientRect();
  for (const e of root.querySelectorAll('*')) {
    if (!e.offsetParent && getComputedStyle(e).position !== 'fixed') continue;
    if (![...e.childNodes].some(n => n.nodeType === 3 && n.textContent.trim())) continue;
    const r = e.getBoundingClientRect(); if (r.width === 0) continue;
    if (r.right > rr.right + 1 || r.left < rr.left - 1) bad.push((e.id || e.className || e.tagName) + ' x ' + Math.round(r.left) + '-' + Math.round(r.right));
    if (e.scrollWidth > e.clientWidth + 2 && getComputedStyle(e).overflowX === 'visible' && e.clientWidth > 0 && !['SELECT', 'OPTION', 'TEXTAREA', 'INPUT'].includes(e.tagName) && getComputedStyle(e).display !== 'inline') bad.push('wide ' + (e.id || e.className || e.tagName));
  }
  return bad.slice(0, 6);
}, rootSel);
const pdfOf = async page => { await page.emulateMedia({ media: null }); return page.pdf({ preferCSSPageSize: true, printBackground: false }); };

const RUBRIC = { name: 'Debate rubric', title: 'Debate rubric', levels: [{ id: 'l1', label: 'Strong', points: 4 }, { id: 'l2', label: 'Solid', points: 3 }, { id: 'l3', label: 'Getting there', points: 2 }, { id: 'l4', label: 'Beginning', points: 1 }],
  criteria: [{ id: 'c1', name: 'Claim and reasons', weight: 1, cells: {} }, { id: 'c2', name: 'Use of evidence', weight: 1, cells: {} }, { id: 'c3', name: 'Answering the other side', weight: 1, cells: {} }, { id: 'c4', name: 'Delivery', weight: 1, cells: {} }] };
const RUBRIC_KEYS = [['gvb-rubric-builder:list', JSON.stringify(['Debate rubric'])], ['gvb-rubric-builder:data:Debate rubric', JSON.stringify(RUBRIC)],
  ['gvb-rubric-builder:scores:Debate rubric', JSON.stringify({ 'Made Up Student': { selections: { c1: 'l1' }, overallComment: 'kept' } })], ['gvb-rubric-builder:current', 'Debate rubric']];
const LONG_RES = 'Resolved: that the governments of every nation, large and small, ought to guarantee that all of their citizens may study in schools that start no earlier than nine in the morning, whatever the cost, because well-rested teenagers learn better and live healthier lives.';
const LONG_NAMES = { '#names-0': 'Bartholomew Montgomery-Featherstonehaugh\nAlexandria Konstantinopoulos-Smythe', '#names-1': 'Maximilian Wolfeschlegelsteinhausenbergerdorff\nCharlotte Dubois-Villeneuve' };

try {
  console.log('158 Debate & Speech Round Runner: setup, formats, a round with prep and reload, the clock, storage, size and fit, prints, 360 px, a11y');

  // ---- a first visit ----
  console.log('  ... a first visit');
  {
    const page = await open();
    eq(await page.$$eval('#fmt option', o => o.map(x => x.textContent.split(' (')[0])), ['Classroom Lincoln-Douglas', 'Public-forum-lite', 'Four-corners debate', 'Impromptu speech', 'Elevator pitch'], 'five formats');
    eq(await page.$eval('#fmt', s => s.value), 'pf', 'public-forum-lite is the first choice');
    ok(/classroom adaptation/i.test(await text(page, '#adapt')) && /not the official rules/i.test(await text(page, '#adapt')), 'the format says it is a classroom adaptation and not official');
    eq(await page.$$eval('#orderList li', l => l.length), 11, 'eleven speeches in public-forum-lite');
    ok((await text(page, '#orderList li')).startsWith('Pro constructive'), 'the order list starts with Pro constructive');
    ok(/Prep bank: 2:00 for each side/.test(await text(page, '#prepLine')), 'the prep line names the bank');
    eq(await page.$$eval('#namesBox textarea', t => t.length), 2, 'a textarea for each team');
    eq(await text(page, '#topicLabel'), 'Resolution', 'the topic label is Resolution');
    ok(!(await page.$eval('#flowBox', e => e.hidden)), 'the flow sheet is offered for a debate format');
    await page.fill('#names-0', 'Ana\nBo');
    ok((await text(page, '#orderList')).includes('Ana (Pro)'), 'typing a name shows it in the order');
    eq(await page.$eval('#resumeCard', e => e.hidden), true, 'no round, no resume card');
    eq(await lsKeys(page), [], 'a first visit writes no key');
    ok(page.__errs.length === 0, 'no page error: ' + page.__errs.join(' | '));
    await page.context().close();
  }

  // ---- every format builds its own form ----
  console.log('  ... every format builds its own form');
  {
    const page = await open();
    await page.selectOption('#fmt', 'ld');
    eq(await page.$$eval('#namesBox textarea', t => t.length), 2, 'LD: a speaker for each side');
    eq(await page.$$eval('#orderList li', l => l.length), 7, 'LD: seven speeches');
    ok(/Prep bank: 3:00/.test(await text(page, '#prepLine')), 'LD: a 3:00 bank');
    await page.selectOption('#fmt', 'corners');
    eq(await page.$$eval('#namesBox textarea', t => t.length), 4, 'four corners: one spokesperson for each corner');
    eq(await text(page, '#topicLabel'), 'Statement', 'four corners: the topic is a statement');
    eq(await text(page, '#prepLine'), 'No prep bank in this format.', 'four corners: no prep bank');
    ok(/nobody is ranked|Nothing is counted/.test(await text(page, '#fmtBlurb')), 'four corners: nothing is counted');
    await page.selectOption('#fmt', 'impromptu');
    eq(await page.$$eval('#namesBox textarea', t => t.length), 1, 'impromptu: one list of speakers');
    ok(!!(await page.$('#speaker-count')), 'impromptu: and a count');
    ok(await page.$eval('#flowBox', e => e.hidden), 'impromptu: no flow sheet button (there is nothing to flow)');
    await page.fill('#speaker-count', '2');
    eq(await page.$$eval('#orderList li', l => l.map(x => x.textContent)), ['Think time — 1:00', 'Speech — 2:00'], 'impromptu: the turn each speaker takes');
    ok(/2 speakers/.test(await text(page, '#prepLine')), 'impromptu: the count of speakers');
    await page.selectOption('#fmt', 'pitch');
    eq(await text(page, '#topicLabel'), 'The idea, book or product (optional)', 'pitch: its topic label');
    eq(await ls(page, 'drr_settings_v1') !== null, true, 'choosing a format saves the setting');
    await page.context().close();
  }

  // ---- a public-forum round: names, topic, clock, prep, Next and Back ----
  console.log('  ... a public-forum round: names, topic, clock, prep, Next and Back');
  {
    const page = await open({ clock: true });
    await startRound(page);
    ok(await active(page), 'Start the round opens the run view');
    eq(await text(page, '#runWho'), 'Ana Reyes (Pro)', 'now speaking: the first Pro speaker, with the side');
    ok((await text(page, '#runWhat')).startsWith('Pro constructive'), 'the speech is named');
    eq(await text(page, '#runTime'), '3:00', 'the clock is 3:00');
    eq(await text(page, '#runCount'), 'Speech 1 of 11', 'speech 1 of 11');
    ok((await text(page, '#runNext')).includes('Cy Lund (Con)') && (await text(page, '#runNext')).includes('Con constructive'), 'next: Cy Lund, Con constructive');
    ok((await text(page, '#runTopic')).includes('homework should be optional'), 'the resolution is on the screen');
    eq(await page.$$eval('.prepbox', b => b.map(x => x.querySelector('.pname').textContent + ' ' + x.querySelector('.ptime').textContent)), ['Pro prep 2:00', 'Con prep 2:00'], 'two banks of 2:00');
    eq(await state(page), 'idle', 'idle before it starts');
    eq(await page.$eval('#backBtn', b => b.disabled), true, 'Back is off on the first speech');
    await page.click('#goBtn');
    eq(await text(page, '#goBtn'), 'Pause', 'the button says Pause while it runs');
    await page.clock.runFor(10000);
    eq(await text(page, '#runTime'), '2:50', 'ten seconds later: 2:50');
    eq(await state(page), 'run', 'running');
    await page.click('#goBtn');
    await page.clock.runFor(60000);
    eq(await text(page, '#runTime'), '2:50', 'paused: a minute later it still says 2:50');
    eq(await [await state(page), await text(page, '#runFlag')], ['paused', 'Paused'], 'a paused speech says Paused');
    // prep while the speech is paused: the speech keeps its time
    await page.click('.prepbox[data-side="Con"] button');
    await page.clock.runFor(20000);
    eq(await text(page, '.prepbox[data-side="Con"] .ptime'), '1:40', 'Con prep drew 20 s: 1:40');
    eq(await text(page, '#runTime'), '2:50', 'the paused speech still has 2:50 during the prep');
    eq(await state(page), 'prep', 'the clock area says prep');
    ok((await text(page, '#runFlag')).includes('Con prep is running'), 'and names whose prep it is');
    eq(await text(page, '.prepbox[data-side="Con"] button'), 'Stop prep', 'the button offers Stop prep');
    await page.click('.prepbox[data-side="Con"] button');
    await page.clock.runFor(30000);
    eq(await text(page, '.prepbox[data-side="Con"] .ptime'), '1:40', 'stopped prep draws nothing more');
    // starting the speech again while a prep is running stops the prep
    await page.click('.prepbox[data-side="Pro"] button');
    await page.clock.runFor(5000);
    await page.click('#goBtn');
    await page.clock.runFor(10000);
    eq(await text(page, '.prepbox[data-side="Pro"] .ptime'), '1:55', 'Start stopped Pro prep after 5 s');
    eq(await text(page, '#runTime'), '2:40', 'and the speech went on from 2:50 for ten seconds');
    // Next mid-speech: the next speech at its full length, stopped, and the banks keep what they have
    await page.click('#nextBtn');
    eq([await text(page, '#runWho'), await text(page, '#runTime'), await state(page), await text(page, '#runCount')], ['Cy Lund (Con)', '3:00', 'idle', 'Speech 2 of 11'], 'Next: the next speaker, 3:00, stopped');
    eq(await text(page, '.prepbox[data-side="Pro"] .ptime'), '1:55', 'the banks are untouched by Next');
    await page.click('#goBtn'); await page.clock.runFor(5000);
    await page.click('#backBtn');
    eq([await text(page, '#runWho'), await text(page, '#runTime'), await state(page)], ['Ana Reyes (Pro)', '3:00', 'idle'], 'Back mid-speech: the one before at its full length, stopped');
    await page.click('#nextBtn'); await page.click('#nextBtn');
    ok((await text(page, '#runWho')).includes('Ana Reyes') && (await text(page, '#runWho')).includes('Cy Lund') && (await text(page, '#runWhat')).startsWith('Crossfire'), 'speech 3 is the first crossfire, with both first speakers');
    // a bank run dry never goes below 0
    await page.click('.prepbox[data-side="Pro"] button');
    await page.clock.runFor(200000);
    eq(await text(page, '.prepbox[data-side="Pro"] .ptime'), '0:00', 'a bank run dry reads 0:00');
    eq([await text(page, '.prepbox[data-side="Pro"] button'), await page.$eval('.prepbox[data-side="Pro"] button', b => b.disabled)], ['Prep used up', true], 'and its button says it is used up and is off');
    ok((await page.evaluate(() => document.querySelector('#srStatus').textContent)).includes('prep time is used up'), 'the end of a bank is announced');
    eq(await page.$eval('#runClock', e => e.dataset.state), 'idle', 'with the prep over, the speech clock is where it was (idle on a new speech)');
    ok(page.__errs.length === 0, 'no page error: ' + page.__errs.join(' | '));
    await page.context().close();
  }

  // ---- the clock: warning, time up, a tab that sleeps ----
  console.log('  ... the clock: warning, time up, a tab that sleeps');
  {
    const page = await open({ clock: true });
    await startRound(page);
    await page.click('#goBtn');
    await page.clock.runFor(149000);
    eq([await state(page), await text(page, '#runTime')], ['run', '0:31'], '31 s left: running, no warning yet');
    await page.clock.runFor(1000);
    eq([await state(page), await text(page, '#runTime'), await text(page, '#runFlag')], ['warn', '0:30', 'Last 30 seconds'], '30 s left: the warning, in words');
    const w = await page.evaluate(() => { const c = getComputedStyle(document.querySelector('#runClock')); return { style: c.borderTopStyle, color: c.borderTopColor, flag: document.querySelector('#runFlag').textContent }; });
    eq(w.style, 'dashed', 'the warning has its own border style, so it is not colour alone');
    eq(await page.evaluate(() => document.querySelector('#srStatus').textContent), '30 seconds left', 'the warning is announced');
    await page.evaluate(() => { document.querySelector('#srStatus').textContent = ''; });
    await page.clock.runFor(20000);
    eq(await page.evaluate(() => document.querySelector('#srStatus').textContent), '', 'and only once');
    await page.clock.runFor(10000);
    const o = await page.evaluate(() => { const c = getComputedStyle(document.querySelector('#runClock')); return { style: c.borderTopStyle, flag: document.querySelector('#runFlag').textContent, time: document.querySelector('#runTime').textContent }; });
    eq([o.style, o.flag, o.time], ['double', 'TIME IS UP', '0:00'], 'time up: a word, a double border and 0:00');
    eq(await state(page), 'over', 'state: over');
    eq(await page.evaluate(() => document.querySelector('#srStatus').textContent), 'Time is up', 'time up is announced');
    await page.clock.runFor(60000);
    eq(await text(page, '#runTime'), '0:00', 'a minute after the end it still says 0:00, never negative');
    eq(await text(page, '#goBtn'), 'Start again', 'the button offers to start the speech again');
    // a tab that sleeps for ten minutes
    await page.click('#nextBtn');
    await page.click('#goBtn');
    await page.clock.fastForward(600000);
    await page.clock.runFor(300);
    eq([await state(page), await text(page, '#runTime')], ['over', '0:00'], 'a tab asleep for ten minutes comes back to time up');
    ok(!(await text(page, '#runStage')).toLowerCase().includes('winner'), 'no winner on the run view');
    await page.context().close();
  }

  // ---- the bell follows the Sound switch ----
  console.log('  ... the bell follows the Sound switch');
  {
    const page = await open({ clock: true });
    await startRound(page);
    await page.click('#goBtn'); await page.clock.runFor(181000);
    eq(await page.evaluate(() => window.__tones.length), 0, 'Sound off: no tone at the warning or at time up');
    ok(!!(await page.evaluate(() => document.querySelector('#srStatus').textContent)), 'and the screen reader still hears it');
    await page.click('#endBtn');
    await page.check('#sound');
    await startRound(page);
    await page.click('#goBtn'); await page.clock.runFor(181000);
    eq(await page.evaluate(() => window.__tones), [660, 880], 'Sound on: a short beep at the warning and the bell at time up');
    ok(JSON.parse(await ls(page, 'drr_settings_v1')).data.sound === true, 'the switch is remembered');
    await page.context().close();
  }

  // ---- a reload puts the round back ----
  console.log('  ... a reload puts the round back');
  {
    const page = await open();
    await startRound(page);
    await page.click('#goBtn'); await settle(page, 1300);
    await page.click('#nextBtn'); await page.click('#goBtn'); await settle(page, 1300);
    await page.click('.prepbox[data-side="Con"] button'); await settle(page, 1200);
    const before = { who: await text(page, '#runWho'), count: await text(page, '#runCount') };
    ok(!!(await ls(page, 'drr:round')), 'the round is saved while it runs');
    await page.reload({ waitUntil: 'load' }); await settle(page, 400);
    ok(await active(page), 'a reload mid-prep puts the run view back');
    eq([await text(page, '#runWho'), await text(page, '#runCount')], [before.who, before.count], 'the same speaker and speech');
    eq(await page.$eval('.prepbox[data-side="Con"]', b => b.classList.contains('on')), true, 'Con\'s prep is still running');
    const l1 = await text(page, '.prepbox[data-side="Con"] .ptime');
    await settle(page, 1300);
    ok((await text(page, '.prepbox[data-side="Con"] .ptime')) !== l1, 'and still drawing down after the reload');
    ok((await text(page, '.prepbox[data-side="Con"] .ptime')).startsWith('1:'), 'it kept the time it had drawn: under 2:00');
    ok((await text(page, '#topicLabel')).length > 0 && (await page.$eval('#names-0', t => t.value)).includes('Ana Reyes'), 'the setup form shows the round\'s names');
    await page.click('.prepbox[data-side="Con"] button');
    await page.click('#goBtn'); await settle(page, 1300);
    await page.reload({ waitUntil: 'load' }); await settle(page, 400);
    eq(await state(page), 'run', 'a reload mid-speech: the speech is still running');
    const t1 = await text(page, '#runTime'); await settle(page, 1300);
    ok((await text(page, '#runTime')) !== t1 && /^[0-2]:\d\d$/.test(await text(page, '#runTime')), 'and counting down (' + t1 + ' then ' + await text(page, '#runTime') + ')');
    eq(await page.evaluate(() => window.__tones.length), 0, 'a reload rings nothing');
    // close the view: the round waits behind a card; resume goes back
    await page.click('#runExit'); await settle(page, 150);
    ok(!(await active(page)) && !(await page.$eval('#resumeCard', e => e.hidden)), 'Close round view shows the resume card');
    ok((await text(page, '#resumeText')).includes('Public-forum-lite') && /speech 2 of 11/.test(await text(page, '#resumeText')), 'which says where the round is');
    await page.reload({ waitUntil: 'load' }); await settle(page, 300);
    ok(!(await active(page)) && !(await page.$eval('#resumeCard', e => e.hidden)), 'a reload while closed keeps it closed with the card');
    await page.click('#resumeBtn'); await settle(page, 150);
    ok(await active(page), 'Back to the round reopens it');
    // end it: its saved copy, and every name, is gone
    await page.click('#endBtn'); await settle(page, 150);
    ok(!(await active(page)), 'End round closes the view');
    eq(await ls(page, 'drr:round'), null, 'and removes the saved round');
    ok(!(await page.evaluate(() => JSON.stringify(Object.entries(localStorage))).then(s => /Ana Reyes|Cy Lund/.test(s))), 'no student name is left in storage');
    await page.reload({ waitUntil: 'load' }); await settle(page, 300);
    eq(await page.$eval('#names-0', t => t.value), '', 'a setup that was typed and not saved is empty after the page closes');
    eq(await page.$eval('#resumeCard', e => e.hidden), true, 'no resume card');
    eq(JSON.parse(await ls(page, 'drr_settings_v1')).data, { formatId: 'pf', sound: false, scoring: '' }, 'settings: the format, the bell and the scoring choice only');
    await page.context().close();
  }

  // ---- saved setups: names are kept only here ----
  console.log('  ... saved setups: names are kept only here');
  {
    const page = await open();
    await setupPF(page);
    await page.click('#saveSetupBtn');
    ok(/Give the setup a name/.test(await text(page, '#note')), 'a setup needs a name');
    await page.fill('#setupName', 'Period 3 practice');
    await page.click('#saveSetupBtn');
    const saved = JSON.parse(await ls(page, 'drr:setups'));
    eq(Object.keys(saved.data), ['Period 3 practice'], 'saved by name in drr:setups');
    eq([saved.data['Period 3 practice'].formatId, saved.data['Period 3 practice'].names.Pro, saved.data['Period 3 practice'].topic], ['pf', ['Ana Reyes', 'Bo Chen'], 'Resolved: homework should be optional.'], 'with the format, the names and the topic');
    await page.reload({ waitUntil: 'load' }); await settle(page, 300);
    eq(await page.$eval('#names-0', t => t.value), '', 'after a reload the form is empty again');
    ok((await page.$$eval('#setupSwitch option', o => o.map(x => x.textContent))).some(t => t.startsWith('Period 3 practice')), 'the saved setup is offered');
    await page.selectOption('#setupSwitch', 'Period 3 practice');
    await page.click('#loadSetupBtn');
    eq([await page.$eval('#names-1', t => t.value), await page.$eval('#topic', t => t.value)], ['Cy Lund\nDi Stone', 'Resolved: homework should be optional.'], 'loading it fills the form');
    await page.selectOption('#fmt', 'impromptu'); await page.fill('#names-speakers', 'Eli\nFay'); await page.fill('#setupName', 'Speeches');
    await page.click('#saveSetupBtn');
    eq(Object.keys(JSON.parse(await ls(page, 'drr:setups')).data).sort(), ['Period 3 practice', 'Speeches'], 'a second setup, in another format');
    await page.selectOption('#setupSwitch', 'Speeches'); await page.click('#delSetupBtn');
    eq(Object.keys(JSON.parse(await ls(page, 'drr:setups')).data), ['Period 3 practice'], 'Delete removes one');
    eq(await lsKeys(page), ['drr:setups', 'drr_settings_v1'], 'only the settings and the setups are stored when no round runs');
    await page.context().close();
  }

  // ---- keys: Space, Right, Left; Space on a focused button is that button's, not the clock's ----
  console.log('  ... keys: Space, Right, Left; Space on a focused button is that buttons, not the clocks');
  {
    const page = await open({ clock: true });
    await startRound(page);
    await page.evaluate(() => document.activeElement && document.activeElement.blur());
    await page.keyboard.press(' '); await page.clock.runFor(5000);
    eq(await text(page, '#runTime'), '2:55', 'Space starts the clock');
    await page.keyboard.press(' ');
    eq(await text(page, '#goBtn'), 'Resume', 'Space pauses it');
    await page.keyboard.press('ArrowRight');
    eq(await text(page, '#runCount'), 'Speech 2 of 11', 'Right arrow is Next');
    await page.keyboard.press('ArrowLeft');
    eq(await text(page, '#runCount'), 'Speech 1 of 11', 'Left arrow is Back');
    await page.focus('#resetBtn'); await page.keyboard.press(' ');
    eq(await text(page, '#goBtn'), 'Start', 'Space on the focused Reset button presses Reset (the clock is back to 3:00 and stopped)');
    eq(await text(page, '#runTime'), '3:00', 'and does not also start the clock');
    await page.context().close();
  }

  // ---- 003's rubric: read only ----
  console.log('  ... 003s rubric: read only');
  {
    const page = await open({ store: RUBRIC_KEYS });
    const before = await page.evaluate(() => Object.fromEntries(Object.keys(localStorage).filter(k => k.startsWith('gvb-rubric-builder:')).map(k => [k, localStorage.getItem(k)])));
    eq(await page.$$eval('#scoring option', o => o.map(x => x.textContent)), ['Default: claim, evidence, rebuttal, delivery, time', 'Rubric from 003: Debate rubric (4 criteria)'], 'the scoring choices: the default and the saved rubric');
    await page.selectOption('#scoring', 'Debate rubric');
    await setupPF(page);
    await page.click('#previewScoreBtn'); await settle(page, 400);
    const sh = await page.evaluate(() => ({ heads: [...document.querySelectorAll('#printArea .drr-sheet th')].map(t => t.textContent), rows: document.querySelectorAll('#printArea .drr-sheet tbody tr').length, text: document.querySelector('#printArea .drr-sheet').textContent }));
    eq(sh.heads, ['Speaker', 'Side', 'Claim and reasons', 'Use of evidence', 'Answering the other side', 'Delivery', 'Notes'], 'the rubric\'s criteria are the columns');
    ok(sh.text.includes('Strong (4)') && sh.text.includes('Beginning (1)'), 'the levels are named in a line above the grid');
    eq(sh.rows, 4, 'a row for each of the four speakers');
    ok(!/winner|total|sum|vote|tally/i.test(sh.text), 'the sheet has no winner, total or tally');
    await page.keyboard.press('Escape'); await settle(page, 200);
    const after = await page.evaluate(() => Object.fromEntries(Object.keys(localStorage).filter(k => k.startsWith('gvb-rubric-builder:')).map(k => [k, localStorage.getItem(k)])));
    eq(after, before, '003\'s keys, scores included, are byte for byte what they were');
    eq(JSON.parse(await ls(page, 'drr_settings_v1')).data.scoring, 'Debate rubric', 'the scoring choice is remembered');
    await page.reload({ waitUntil: 'load' }); await settle(page, 300);
    eq(await page.$eval('#scoring', s => s.value), 'Debate rubric', 'and comes back');
    // a rubric with more than eight criteria is cut with a note
    await page.context().close();
    const many = { ...RUBRIC, criteria: Array.from({ length: 10 }, (_, i) => ({ id: 'c' + i, name: 'Criterion ' + (i + 1) })) };
    const p2 = await open({ store: [['gvb-rubric-builder:list', JSON.stringify(['Big'])], ['gvb-rubric-builder:data:Big', JSON.stringify(many)]] });
    await p2.selectOption('#scoring', 'Big'); await p2.click('#previewScoreBtn'); await settle(p2, 400);
    const big = await p2.evaluate(() => ({ heads: document.querySelectorAll('#printArea .drr-sheet th').length, text: document.querySelector('#printArea .drr-sheet').textContent }));
    ok(big.heads === 11, 'a ten-criteria rubric shows eight (' + big.heads + ' headings)');
    ok(/first 8 are shown/.test(big.text), 'and says so on the sheet');
    await p2.context().close();
  }

  // ---- the verifier's fixes: Ctrl+P after a closed preview, damaged saves, held keys, focus, setup names, a junk rubric ----
  console.log('  ... the fixes of the verifier pass');
  {
    // Ctrl+P after a preview was closed prints what is on the page now
    const page = await open();
    await setupPF(page);
    await page.click('#previewFlowBtn'); await settle(page, 300);
    await page.keyboard.press('Escape'); await settle(page, 200);
    await page.fill('#names-0', 'Zed Quill\nBo Chen');
    await page.evaluate(() => window.dispatchEvent(new Event('beforeprint')));
    const t = await page.evaluate(() => document.querySelector('#printArea').textContent);
    ok(t.includes('Zed Quill') && !t.includes('Ana Reyes'), 'beforeprint after a closed preview prints the new name, not the old one');
    await page.selectOption('#fmt', 'ld'); await page.fill('#names-0', 'Mo Park');
    await page.evaluate(() => window.dispatchEvent(new Event('beforeprint')));
    ok((await page.evaluate(() => document.querySelector('#printArea').textContent)).includes('Mo Park'), 'and after a format change');
    await page.click('#previewFlowBtn'); await settle(page, 300);
    await page.click('dialog.pk-preview button:has-text("Print")'); await settle(page, 200);
    eq(await page.evaluate(() => window.__printCalls), 1, 'the preview\'s own Print still prints once');
    await page.context().close();
  }
  for (const [label, bad] of [['null', 'null'], ['a string', '"x"'], ['a number', '7'], ['an array', '[1]']]) {
    const page = await open({ store: [['drr:setups', JSON.stringify({ v: 1, data: {} }).replace('{}', '{"bad":' + bad + ',"Good one":{"name":"Good one","formatId":"ld","topic":"T","names":{"Aff":["A"],"Neg":["B"]},"speakers":[],"count":3}}')]] });
    ok(page.__errs.length === 0, `a ${label} entry in drr:setups: no page error (${page.__errs.join(' | ')})`);
    eq(await page.$$eval('#setupSwitch option', o => o.map(x => x.value)), ['', 'Good one'], `a ${label} entry in drr:setups is skipped and the good setup is offered`);
    await page.click('#startBtn'); await settle(page, 200);
    ok(await active(page), `a ${label} entry in drr:setups: the page still starts a round`);
    await page.context().close();
  }
  {
    // held keys flip nothing
    const page = await open({ clock: true });
    await startRound(page);
    await page.evaluate(() => document.activeElement && document.activeElement.blur());
    for (let i = 0; i < 6; i++) await page.keyboard.down(' ');
    await page.keyboard.up(' ');
    eq(await text(page, '#goBtn'), 'Pause', 'a held Space starts the clock once and does not flip it back');
    for (let i = 0; i < 6; i++) await page.keyboard.down('ArrowRight');
    await page.keyboard.up('ArrowRight');
    eq(await text(page, '#runCount'), 'Speech 2 of 11', 'a held Right arrow goes to the next speech once');
    for (let i = 0; i < 6; i++) await page.keyboard.down('ArrowLeft');
    await page.keyboard.up('ArrowLeft');
    eq(await text(page, '#runCount'), 'Speech 1 of 11', 'a held Left arrow goes back once');
    // after Next, Back or Reset the focus is on the Go button: Space starts the clock, it does not press Next again
    await page.click('#nextBtn');
    eq(await page.evaluate(() => document.activeElement.id), 'goBtn', 'after Next the focus is on Start');
    await page.keyboard.press(' '); await page.clock.runFor(3000);
    eq([await text(page, '#runCount'), await text(page, '#runTime')], ['Speech 2 of 11', '2:57'], 'Space after Next starts the clock and does not move on');
    await page.click('#backBtn');
    eq(await page.evaluate(() => document.activeElement.id), 'goBtn', 'after Back the focus is on Start');
    await page.click('#resetBtn');
    eq(await page.evaluate(() => document.activeElement.id), 'goBtn', 'after Reset the focus is on Start');
    await page.context().close();
  }
  {
    // setup names: too long, __proto__, and replacing asks first
    const page = await open();
    await setupPF(page);
    await page.fill('#setupName', 'Period 3');
    await page.click('#saveSetupBtn');
    eq(Object.keys(JSON.parse(await ls(page, 'drr:setups')).data), ['Period 3'], 'saved');
    await page.evaluate(() => { document.querySelector('#setupName').removeAttribute('maxlength'); });
    await page.fill('#setupName', 'Period 3' + ' x'.repeat(40));
    await page.click('#saveSetupBtn');
    ok(/at most 60/.test(await text(page, '#note')), 'a name over 60 characters is refused, not cut');
    eq(Object.keys(JSON.parse(await ls(page, 'drr:setups')).data), ['Period 3'], 'and nothing was written or replaced');
    await page.fill('#setupName', '__proto__');
    await page.click('#saveSetupBtn');
    ok(/cannot be used/.test(await text(page, '#note')) && !/Saved/.test(await text(page, '#note')), '__proto__ is refused, never "Saved"');
    eq(Object.keys(JSON.parse(await ls(page, 'drr:setups')).data), ['Period 3'], 'and not written');
    await page.fill('#names-0', 'New One\nBo'); await page.fill('#setupName', 'Period 3');
    page.removeAllListeners('dialog'); page.once('dialog', d => d.dismiss());
    await page.click('#saveSetupBtn');
    eq(JSON.parse(await ls(page, 'drr:setups')).data['Period 3'].names.Pro[0], 'Ana Reyes', 'replacing a saved setup asks first: Cancel leaves it as it was');
    page.once('dialog', d => d.accept());
    await page.click('#saveSetupBtn');
    eq(JSON.parse(await ls(page, 'drr:setups')).data['Period 3'].names.Pro[0], 'New One', 'and OK replaces it');
    ok(/year-end rollover/.test(await text(page, '#setupCard')) && /keep student names out of setup names and topics/.test(await text(page, '#setupCard')), 'the hint says setup names and topics survive the rollover');
    await page.context().close();
  }
  {
    // one junk rubric does not hide the ones after it
    const page = await open({ store: [['gvb-rubric-builder:list', JSON.stringify(['Junk', 'Odd', 'Debate rubric'])], ['gvb-rubric-builder:data:Junk', '{not json'], ['gvb-rubric-builder:data:Odd', '{"criteria":[null,{"name":5}]}'], ['gvb-rubric-builder:data:Debate rubric', JSON.stringify(RUBRIC)]] });
    ok((await page.$$eval('#scoring option', o => o.map(x => x.value))).includes('Debate rubric'), 'a junk rubric before it does not hide a good one');
    ok(page.__errs.length === 0, 'no page error');
    await page.context().close();
  }

  // ---- the prints ----
  console.log('  ... the prints');
  {
    const page = await open();
    await setupPF(page);
    // flow sheet
    await page.click('#previewFlowBtn'); await settle(page, 400);
    const fl = await page.evaluate(() => ({ heads: [...document.querySelectorAll('#printArea .drr-sheet.flow th .sl')].map(t => t.textContent), meta: document.querySelector('#printArea .drr-sheet').textContent }));
    eq(fl.heads, ['Pro constructive', 'Con constructive', 'Pro rebuttal', 'Con rebuttal', 'Pro summary', 'Con summary', 'Pro final focus', 'Con final focus'], 'the flow sheet: a column for each speech, none for a crossfire');
    ok(fl.meta.includes('Pro: Ana Reyes, Bo Chen') && fl.meta.includes('homework should be optional') && fl.meta.includes('classroom adaptation'), 'it names the teams, the resolution and the adaptation');
    ok(!!(await page.$('dialog.pk-preview, iframe.pk-preview-frame')), 'Preview opens the print kit\'s preview');
    await page.keyboard.press('Escape'); await settle(page, 200);
    await page.click('#printFlowBtn'); eq(await page.evaluate(() => window.__printCalls), 1, 'Print flow sheet calls print');
    let pdf = await pdfOf(page); eq(pdfPages(pdf), 1, 'the flow sheet is one landscape page');
    const dims = pdf.toString('latin1').match(/\/MediaBox\s*\[\s*0\s+0\s+([\d.]+)\s+([\d.]+)/);
    ok(dims && +dims[1] > +dims[2], 'and landscape (' + (dims && dims.slice(1, 3).join(' x ')) + ')');
    // cards
    await page.click('#printCardsBtn');
    eq(await page.$$eval('#printArea .drr-card', c => c.length), 8, 'eight outline cards for eight speeches');
    const c0 = await page.evaluate(() => document.querySelector('#printArea .drr-card').textContent);
    ok(c0.includes('Pro constructive') && c0.includes('Pro') && c0.includes('Ana Reyes') && c0.includes('Opening claim') && c0.includes('Closing line'), 'a card names the speech, the side, the speaker and has its sections');
    pdf = await pdfOf(page); eq(pdfPages(pdf), 4, 'two cards to a page: four pages');
    // scoring, default
    await page.click('#printScoreBtn');
    const sc = await page.evaluate(() => ({ heads: [...document.querySelectorAll('#printArea .drr-sheet th')].map(t => t.textContent), rows: [...document.querySelectorAll('#printArea .drr-sheet tbody tr')].map(r => r.children[0].textContent + '/' + r.children[1].textContent), text: document.querySelector('#printArea .drr-sheet').textContent }));
    eq(sc.heads, ['Speaker', 'Side', 'Claim', 'Evidence', 'Rebuttal', 'Delivery', 'Time', 'Notes'], 'the default criteria: claim, evidence, rebuttal, delivery, time');
    eq(sc.rows, ['Ana Reyes/Pro', 'Bo Chen/Pro', 'Cy Lund/Con', 'Di Stone/Con'], 'a row for each speaker');
    ok(/for the teacher only/i.test(sc.text) && !/winner|total|sum|vote|tally/i.test(sc.text), 'teacher only, and no winner, total or tally');
    pdf = await pdfOf(page); eq(pdfPages(pdf), 1, 'the scoring sheet is one page');
    // sideless formats
    await page.selectOption('#fmt', 'pitch'); await page.fill('#names-speakers', 'Eli\nFay\nGus');
    ok(await page.$eval('#flowBox', e => e.hidden), 'no flow sheet button for a pitch');
    await page.click('#printCardsBtn');
    eq(await page.$$eval('#printArea .drr-card', c => c.length), 3, 'a pitch: one card for each speaker (the questions get none)');
    ok((await page.evaluate(() => document.querySelector('#printArea .drr-card').textContent)).includes('The ask'), 'with the pitch\'s own sections');
    await page.click('#printScoreBtn');
    eq(await page.$$eval('#printArea .drr-sheet tbody tr', r => r.map(x => x.children[0].textContent)), ['Eli', 'Fay', 'Gus'], 'a pitch: a scoring row for each speaker');
    // LD and corners
    await page.selectOption('#fmt', 'ld'); await page.click('#printCardsBtn');
    eq(await page.$$eval('#printArea .drr-card', c => c.length), 5, 'LD: five cards');
    await page.click('#printFlowBtn');
    eq(await page.$$eval('#printArea .drr-sheet.flow th .sl', c => c.length), 5, 'LD: five flow columns');
    await page.selectOption('#fmt', 'corners'); await page.click('#printCardsBtn');
    eq(await page.$$eval('#printArea .drr-card', c => c.length), 8, 'four corners: eight cards');
    ok((await page.$$eval('#printArea .drr-card', c => c.map(x => x.textContent))).every(t => /Strongly agree|Agree|Disagree|Strongly disagree/.test(t)), 'each card names its corner');
    // a very long topic and long names stay on one flow page
    await page.selectOption('#fmt', 'pf');
    for (const [sel, v] of Object.entries(LONG_NAMES)) await page.fill(sel, v);
    await page.fill('#topic', LONG_RES);
    await page.click('#printFlowBtn'); pdf = await pdfOf(page); eq(pdfPages(pdf), 1, 'a long resolution and long names still fit one flow page');
    await page.click('#printScoreBtn'); pdf = await pdfOf(page); eq(pdfPages(pdf), 1, 'and one scoring page');
    ok(page.__errs.length === 0, 'no page error: ' + page.__errs.join(' | '));
    await page.context().close();
  }

  // ---- size and fit: the run view at three sizes, a long resolution and long names ----
  console.log('  ... size and fit: the run view at three sizes, a long resolution and long names');
  for (const [w, h] of [[1280, 720], [1024, 768], [1920, 1080]]) {
    const page = await open({ width: w, height: h });
    await setupPF(page, LONG_NAMES, LONG_RES);
    await page.click('#startBtn'); await settle(page, 300);
    await page.click('#goBtn'); await settle(page, 300);
    let z = await runSizes(page);
    eq(z.small, [], `${w}x${h}: every text in the run view is 24 px or more`);
    ok(z.timer >= 100 && z.timer >= 4 * 24, `${w}x${h}: the timer is far larger (${z.timer} px)`);
    eq(await runFit(page), [], `${w}x${h}: nothing sticks out, overlaps or covers a control`);
    ok(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth), `${w}x${h}: no sideways scroll`);
    // every state fits: warning, time up, prep, a crossfire (two long names), the last speech
    for (const step of ['prep', 'crossfire', 'last']) {
      if (step === 'prep') await page.click('.prepbox[data-side="Pro"] button');
      if (step === 'crossfire') { await page.click('.prepbox[data-side="Pro"] button'); await page.click('#nextBtn'); await page.click('#nextBtn'); }
      if (step === 'last') { while (!(await page.$eval('#nextBtn', b => b.disabled))) await page.click('#nextBtn'); }
      await settle(page, 200);
      eq(await runFit(page), [], `${w}x${h}: the ${step} view fits`);
      eq((await runSizes(page)).small, [], `${w}x${h}: the ${step} view keeps 24 px`);
    }
    await page.context().close();
  }
  // below 1100 px wide, and short: nothing covers the controls (AI-455 hit a grid row that collapsed)
  for (const [w, h] of [[1000, 700], [900, 600], [800, 600]]) {
    const page = await open({ width: w, height: h });
    await setupPF(page, LONG_NAMES, LONG_RES);
    await page.click('#startBtn'); await settle(page, 300);
    eq(await runFit(page), [], `${w}x${h}: fullscreen below 1100 px: no control is covered or off screen`);
    await page.context().close();
  }
  // four corners and a pitch fit too
  {
    const page = await open({ width: 1280, height: 720 });
    await page.selectOption('#fmt', 'corners'); await page.fill('#topic', LONG_RES);
    await page.click('#startBtn'); await settle(page, 300);
    eq(await page.$$eval('.prepbox', b => b.length), 0, 'four corners: no prep boxes');
    eq(await page.$eval('#runPrep', e => e.hidden), true, 'and the prep row is hidden');
    eq(await runFit(page), [], 'four corners: fits at 1280x720');
    ok(/Every corner/.test(await text(page, '#runWho')), 'the opening conference is for every corner');
    await page.click('#endBtn');
    await page.selectOption('#fmt', 'impromptu'); await page.fill('#names-speakers', 'Wolfeschlegelsteinhausenbergerdorff Montgomery\nAnn');
    await page.click('#startBtn'); await settle(page, 300);
    eq([await text(page, '#runWhat'), await text(page, '#runTime')], ['Think time · 1:00', '1:00'], 'impromptu: the thinking minute first');
    eq(await runFit(page), [], 'impromptu: a long name fits at 1280x720');
    eq((await runSizes(page)).small, [], 'impromptu: 24 px');
    await page.context().close();
  }

  // ---- the setup page: 360 px, fit, both fonts are covered by the DejaVu run of this file ----
  console.log('  ... the setup page: 360 px, fit, both fonts are covered by the DejaVu run of this file');
  {
    const page = await open({ width: 360, height: 800 });
    await setupPF(page, LONG_NAMES, LONG_RES);
    await page.click('#saveSetupBtn');
    eq(await page.evaluate(() => [document.documentElement.scrollWidth <= document.documentElement.clientWidth, document.documentElement.scrollWidth, document.documentElement.clientWidth]).then(r => r[0]), true, 'at 360 px the page does not scroll sideways');
    for (const f of ['corners', 'impromptu', 'ld']) { await page.selectOption('#fmt', f); ok(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth), `at 360 px, ${f}: no sideways scroll`); }
    await page.context().close();
    for (const [w, h] of [[1280, 720], [1920, 1080], [1024, 768]]) {
      const p = await open({ width: w, height: h });
      await setupPF(p, LONG_NAMES, LONG_RES);
      eq(await inside(p, '.wrap'), [], `${w}x${h}: text stays inside its box on the setup page`);
      await p.click('#printFlowBtn');
      await p.context().close();
    }
  }

  // ---- axe ----
  console.log('  ... axe');
  {
    const page = await open();
    await setupPF(page);
    let v = await a11yScan(page, { impact: 'serious' });
    eq(v.map(x => x.id + ' ' + x.nodes), [], 'axe: the setup page is clean in light');
    await page.click('#startBtn'); await settle(page, 300);
    v = await a11yScan(page, { impact: 'serious' });
    eq(v.map(x => x.id), [], 'axe: the run view is clean');
    await page.context().close();
    const d = await open({ dark: true });
    await setupPF(d);
    v = await a11yScan(d, { impact: 'serious' });
    eq(v.map(x => x.id), [], 'axe: the setup page is clean in dark');
    await d.context().close();
    // the scan runs on real time (axe waits on timers the pinned clock would never fire): the page is first run to the state
    const w = await open({ clock: true });
    await startRound(w); await w.click('#goBtn'); await w.clock.runFor(160000);
    await w.clock.resume();
    v = await a11yScan(w, { impact: 'serious' });
    eq(v.map(x => x.id), [], 'axe: the run view is clean in the warning state');
    await w.context().close();
    const w2 = await open({ clock: true });
    await startRound(w2); await w2.click('#goBtn'); await w2.clock.runFor(181000);
    await w2.clock.resume();
    eq(await state(w2), 'over', 'time up for the scan');
    v = await a11yScan(w2, { impact: 'serious' });
    eq(v.map(x => x.id), [], 'axe: and at time up');
    await w2.context().close();
  }
} finally {
  await browser.close(); server.close();
}
console.log(`smoke-debate: ${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
