// smoke-seminar.mjs — 084's projected speaker queue in a real browser (G21 part A, AI-240).
//
//   node Tools/socratic-seminar-prep-organizer/test/smoke-seminar.mjs   (npm run test:seminar)
//
// What it holds: "Project the queue" opens a full-screen view with the question, the current speaker and the
// next two in the speaking order, for a plain seminar and a fishbowl (inner circle only); Next, Back, Right,
// Left and Space work, also with a button focused, and a held key moves once; the countdown reaches 0:00 and
// says "Time"; the turn length is saved on the seminar only when it is not 90; "Count each turn as a
// contribution" is off by default, and when on Next adds one Contributed and Back takes it back; whose turn it
// is and the timer are never stored; Esc and Close exit; no name is on the view that is not on the roster, and a
// name with markup in it is text. THE LAYOUT, FOR EVERY SPEAKER of a roster with 30-character names (and with
// the dyslexia font on): at 1280x720, 1920x1080 and 1024x768 every text is 24 px or more, inside the screen,
// unclipped, and no two overlap. At 360 px the page does not scroll sideways. axe clean in both themes.
// Run it again with FONTCONFIG_FILE pointing at a DejaVu-only fonts.conf (as CI renders). SHOTS=<dir> saves
// screenshots. Exits 1 on any failure.
//
// Port 9220.
import { serve, launch, prepPage, settle, a11yScan } from '../../board-check/harness.mjs';

const PORT = 9220;
const BASE = `http://127.0.0.1:${PORT}`;
const URL_PAGE = BASE + '/Tools/084-socratic-seminar-prep-organizer.html';
const KEY = 'socsem:data:Rivers';

let passed = 0, failed = 0;
const ok = (cond, label) => {
  if (cond) { passed++; return true; }
  failed++; console.log('  FAIL ' + label); return false;
};
const eq = (a, b, label) => ok(JSON.stringify(a) === JSON.stringify(b), `${label} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);

const VIEWS = [[1280, 720], [1920, 1080], [1024, 768]];
const SHORT = ['Ava Chen', 'Ben Ortiz', 'Cy Park', 'Dee Walker', 'Eli Brooks'];
// 30 characters and more; one has no space to wrap at
const LONG = ['Maximiliana Featherstonehaughe', 'Bartholomew Oyelaran-Whitfield', 'Wwwwwwwwwwwwwwwwwwwwwwwwwwwwww',
  'Konstantinos Papadimitrakopoulos', 'Al', 'Guadalupe Villanueva de la Cruz', '<img src=x onerror=alert(1)> M'];
const QUESTION = 'Who should decide how a river that crosses three states is shared in a drought year, and what should they weigh first?';

function seminar(names, over = {}) {
  const roster = names.map((name, i) => ({ id: 's' + (i + 1), name }));
  return Object.assign({
    name: 'Rivers', question: QUESTION, sourceTitle: '', date: '', roster, order: roster.map(r => r.id),
    fishbowl: false, groups: {}, tallies: Object.fromEntries(roster.map(r => [r.id, { c: 0, b: 0, e: 0 }]))
  }, over);
}

const server = await serve(PORT);
const browser = await launch();
try {
  const page = await prepPage(browser, BASE, { width: 1280, height: 720 });
  const dialogs = [];
  page.on('dialog', d => { dialogs.push(d.message()); d.dismiss(); });
  await page.clock.install({ time: new Date('2026-10-06T10:00:00') });
  await page.goto(URL_PAGE);

  const load = async doc => {
    await page.evaluate(d => {
      localStorage.clear();
      localStorage.setItem('socsem:list', JSON.stringify([d.name]));
      localStorage.setItem('socsem:current', d.name);
      localStorage.setItem('socsem:data:' + d.name, JSON.stringify(d));
    }, doc);
    await page.reload();
    await page.waitForFunction(() => window.SSQueue && window.Stage);
  };
  const stored = () => page.evaluate(k => JSON.parse(localStorage.getItem(k)), KEY);
  const storage = () => page.evaluate(() => JSON.stringify([Object.entries(localStorage).sort(), Object.entries(sessionStorage)]));
  const shown = () => page.isVisible('#queueStage');
  const view = () => page.evaluate(() => ({
    name: document.getElementById('qName').textContent,
    next: [...document.querySelectorAll('#qNext span')].map(s => s.textContent),
    label: document.getElementById('qLabel').textContent
  }));
  const clock = () => page.textContent('#qClock');
  const state = () => page.textContent('#qState');
  const open = async () => {
    await page.click('#projectBtn');
    await page.waitForFunction(() => document.getElementById('queueStage').classList.contains('is-fullscreen'));
  };
  const closedNow = () => page.waitForFunction(() => document.getElementById('queueStage').hidden);
  const pass = async ms => { await page.clock.runFor(ms); };

  /* ── no roster ── */
  await load(seminar([]));
  await page.click('#projectBtn');
  eq([await shown(), (await page.textContent('#shareNote')).includes('Load a roster first')], [false, true], 'with no roster the button says so and opens nothing');

  /* ── a plain seminar ── */
  await load(seminar(SHORT, { order: ['s3', 's1', 's5', 's2', 's4'] }));
  eq(await shown(), false, 'the queue is not on the page until asked for');
  await page.keyboard.press('Space');
  eq([await shown(), await page.textContent('#qClock')], [false, ''], 'Space does nothing while the queue is closed');
  const before = await storage();
  await open();
  eq(await view(), { name: 'Cy Park', next: ['Ava Chen', 'Eli Brooks'], label: 'Speaking now (1 of 5)' }, 'opens on the first in the speaking order, with the next two');
  eq([await page.textContent('#qQuestion'), await clock(), await state(), await page.isChecked('#qCount'), await page.inputValue('#qLength')],
    [QUESTION, '1:30', 'Space starts the timer', false, '90'], 'the question, 1:30 stopped, counting off');
  eq(await page.evaluate(() => document.fullscreenElement && document.fullscreenElement.id), 'queueStage', 'it is full screen');

  /* the timer */
  await page.keyboard.press('Space');           // the focus is on Start: one toggle, not two
  await pass(10000);
  eq([await clock(), await state(), await page.textContent('#qStartBtn')], ['1:20', '', 'Pause timer'], 'Space starts the countdown, once');
  await page.keyboard.press('Space');
  await pass(5000);
  eq([await clock(), await state()], ['1:20', 'Paused'], 'Space again pauses');
  await page.click('#qStartBtn');
  await pass(79500);
  eq(await clock(), '0:01', 'a running countdown never shows 0:00 early');
  await pass(1000);
  eq([await clock(), await state()], ['0:00', 'Time'], 'it reaches 0:00 and says Time');
  eq(await page.evaluate(() => document.getElementById('queueStage').classList.contains('time-up')), true, 'and the view is marked time-up');
  eq(await page.evaluate(() => getComputedStyle(document.getElementById('qState')).animationName), 'q-flash', 'it flashes');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  eq(await page.evaluate(() => getComputedStyle(document.getElementById('qState')).animationName), 'none', 'not with reduced motion: the word alone');
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.keyboard.press('Space');
  eq([await clock(), await state()], ['1:30', ''], 'Space after Time starts a fresh turn');

  /* Next and Back */
  await page.keyboard.press('ArrowRight');
  eq([(await view()).name, await clock(), await state()], ['Ava Chen', '1:30', 'Space starts the timer'], 'Right: the next speaker, with a full timer, stopped');
  await page.click('#qNextBtn');
  eq(await view(), { name: 'Eli Brooks', next: ['Ben Ortiz', 'Dee Walker'], label: 'Speaking now (3 of 5)' }, 'Next button');
  await page.keyboard.press('Space');           // Next has the focus: Space must work the timer, not press Next
  eq([(await view()).name, await page.textContent('#qStartBtn')], ['Eli Brooks', 'Pause timer'], 'Space with Next focused starts the timer and does not advance');
  await page.keyboard.press('ArrowLeft');
  eq((await view()).name, 'Ava Chen', 'Left: back');
  await page.click('#qBackBtn');
  await page.click('#qBackBtn');
  eq((await view()).name, 'Dee Walker', 'Back goes round from the first to the last');
  await page.click('#qNextBtn');
  await page.keyboard.down('ArrowRight');
  await page.keyboard.down('ArrowRight');
  await page.keyboard.down('ArrowRight');
  await page.keyboard.up('ArrowRight');
  eq((await view()).name, 'Ava Chen', 'a held Right moves one turn');
  eq(await storage(), before, 'all of that stored nothing: not the speaker, not the timer, no tally');

  /* counting turns */
  await page.click('#qCount');
  await page.keyboard.press('ArrowRight');      // the box was clicked; the arrows still work the queue
  eq([(await view()).name, (await stored()).tallies.s1], ['Eli Brooks', { c: 1, b: 0, e: 0 }], 'ticked: Next adds one Contributed to the speaker who finished');
  await page.click('#qNextBtn');
  eq((await stored()).tallies.s5.c, 1, 'and the next one');
  await page.click('#qBackBtn');
  eq([(await view()).name, (await stored()).tallies.s5.c, (await stored()).tallies.s1.c], ['Eli Brooks', 0, 1], 'Back takes back the count that Next added');
  await page.click('#qBackBtn');
  await page.click('#qBackBtn');
  eq([(await stored()).tallies.s1.c, (await stored()).tallies.s3.c], [0, 0], 'Back never takes a count it did not add');
  await page.click('#qNextBtn');
  eq((await stored()).tallies.s3.c, 1, 'counted again on the way forward');

  /* turn length */
  await page.selectOption('#qLength', '60');
  eq([await clock(), (await stored()).speakSeconds], ['1:00', 60], '60 seconds: shown and saved on the seminar');
  await page.selectOption('#qLength', '180');
  eq([await clock(), (await stored()).speakSeconds], ['3:00', 180], '3 minutes');
  await page.selectOption('#qLength', '90');
  eq([await clock(), 'speakSeconds' in (await stored())], ['1:30', false], '90 is not stored');
  await page.selectOption('#qLength', '120');
  eq(Object.keys(await stored()).sort(), ['date', 'fishbowl', 'groups', 'name', 'order', 'question', 'roster', 'sourceTitle', 'speakSeconds', 'tallies'], 'no other field was added to the record');

  /* Esc, Close, and what the tracker shows */
  await page.keyboard.press('Space');
  await pass(20000);
  await page.keyboard.press('Escape');
  await closedNow();
  eq([await shown(), await page.evaluate(() => document.fullscreenElement), await page.evaluate(() => document.activeElement.id), await page.evaluate(() => document.querySelector('.wrap').inert)],
    [false, null, 'projectBtn', false], 'Esc exits, back to the button');
  eq(await page.evaluate(() => [...document.querySelectorAll('#orderWrap .orow')].map(r => r.querySelector('.tally b').textContent)), ['1', '0', '0', '0', '0'], 'the tracker shows the counted turn');
  await pass(30000);
  await open();
  eq([(await view()).name, await clock(), await state()], ['Ava Chen', '1:40', 'Paused'], 'reopened in the same visit: same speaker, timer paused where it was');
  await page.click('#qCloseBtn');
  await closedNow();
  eq(await shown(), false, 'Close exits');
  await open();
  await page.keyboard.press('f');
  await page.keyboard.press('Shift+F');
  await settle(page, 200);
  eq([await shown(), await page.evaluate(() => document.fullscreenElement && document.fullscreenElement.id), (await view()).name],
    [true, 'queueStage', 'Ava Chen'], 'a stray F does nothing: the queue stays up');
  await page.keyboard.press('Escape');
  await closedNow();
  await page.reload();
  await open();
  eq([(await view()).name, await clock(), await page.inputValue('#qLength'), await page.isChecked('#qCount')], ['Cy Park', '2:00', '120', false], 'after a reload: first speaker, a full turn at the saved length, counting off');
  await page.keyboard.press('Escape');
  await closedNow();

  /* ── a fishbowl ── */
  await load(seminar(SHORT, { fishbowl: true, groups: { s1: 'inner', s2: 'outer', s3: 'inner', s4: 'outer', s5: 'inner' } }));
  await open();
  const seen = [];
  for (let i = 0; i < 4; i++) { seen.push((await view()).name); await page.keyboard.press('ArrowRight'); }
  eq(seen, ['Ava Chen', 'Cy Park', 'Eli Brooks', 'Ava Chen'], 'fishbowl: the inner circle only, in order, round');
  const allText = await page.textContent('#queueStage .q-body');
  eq([allText.includes('Ben Ortiz'), allText.includes('Dee Walker')], [false, false], 'no outer-circle name on the view');
  await page.keyboard.press('Escape');
  await closedNow();
  await load(seminar(SHORT, { fishbowl: true, groups: { s1: 'outer', s2: 'outer', s3: 'outer', s4: 'outer', s5: 'outer' } }));
  await open();
  eq([(await view()).name, (await view()).next], ['No one is in the inner circle', []], 'an empty inner circle says so');
  await page.keyboard.press('ArrowRight');
  eq((await view()).name, 'No one is in the inner circle', 'and Next does nothing');
  await page.keyboard.press('Escape');
  await closedNow();

  /* ── a new roster starts again; only roster names ── */
  await load(seminar(SHORT));
  await open();
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('Escape');
  await closedNow();
  await page.fill('#rosterText', 'Noor Haddad\n<b>Sam</b> Roe');
  await page.click('#applyNamesBtn');
  await open();
  eq(await view(), { name: 'Noor Haddad', next: ['<b>Sam</b> Roe'], label: 'Speaking now (1 of 2)' }, 'new names: from the top, markup shown as text');
  eq(await page.evaluate(() => document.querySelectorAll('#queueStage b, #queueStage img').length), 0, 'no element was made from a name');
  await page.keyboard.press('Escape');
  await closedNow();

  /* ── an entry with no name is left out, never shown as "undefined" ── */
  const damaged = seminar(SHORT);
  delete damaged.roster[1].name;
  damaged.roster[2].name = '   ';
  await load(damaged);
  await open();
  eq(await view(), { name: 'Ava Chen', next: ['Dee Walker', 'Eli Brooks'], label: 'Speaking now (1 of 3)' }, 'a nameless entry is not in the queue');
  eq((await page.textContent('#queueStage')).includes('undefined'), false, 'and "undefined" is nowhere on it');
  await page.keyboard.press('Escape');
  await closedNow();

  /* ── the layout, every speaker ── */
  const measure = () => page.evaluate(() => {
    const stage = document.getElementById('queueStage');
    const W = innerWidth, H = innerHeight;
    const bad = [];
    const boxes = [];
    for (const el of stage.querySelectorAll('p, button, select, label')) {
      if (!el.offsetParent && getComputedStyle(el).position !== 'fixed') continue;
      if (!el.textContent.trim()) continue;
      const px = parseFloat(getComputedStyle(el).fontSize);
      const id = el.id || el.textContent.trim().slice(0, 20);
      if (px < 24) bad.push(`${id}: ${px}px`);
      const r = el.getBoundingClientRect();
      if (r.left < -0.5 || r.top < -0.5 || r.right > W + 0.5 || r.bottom > H + 0.5) bad.push(`${id}: off the screen ${Math.round(r.right)}x${Math.round(r.bottom)}`);
      if (el.tagName === 'P') {
        // every line of text inside its own box
        const range = document.createRange(); range.selectNodeContents(el);
        for (const q of range.getClientRects()) if (q.width && (q.left < r.left - 1 || q.right > r.right + 1)) bad.push(`${id}: text wider than its box`);
        const m = document.getElementById('qMain').getBoundingClientRect();
        if (r.top < m.top - 1 || r.bottom > m.bottom + 1) bad.push(`${id}: outside the main area`);
      }
      if (el.tagName === 'BUTTON' && el.scrollWidth > el.clientWidth + 1) bad.push(`${id}: button text clipped`);
      const top = document.elementFromPoint((r.left + r.right) / 2, (r.top + r.bottom) / 2);
      if (!top || !stage.contains(top)) bad.push(`${id}: something is over it`);
      boxes.push({ el, id, r });
    }
    for (let i = 0; i < boxes.length; i++) for (let j = i + 1; j < boxes.length; j++) {
      const a = boxes[i], b = boxes[j];
      if (a.el.contains(b.el) || b.el.contains(a.el)) continue;
      if (Math.min(a.r.right, b.r.right) - Math.max(a.r.left, b.r.left) > 1 && Math.min(a.r.bottom, b.r.bottom) - Math.max(a.r.top, b.r.top) > 1) bad.push(`${a.id} over ${b.id}`);
    }
    const m = document.getElementById('qMain');
    if (m.scrollHeight > m.clientHeight + 1 || m.scrollWidth > m.clientWidth + 1) bad.push('the turn does not fit the screen');
    return { bad, count: boxes.length, name: parseFloat(getComputedStyle(document.getElementById('qName')).fontSize) / W };
  });

  await load(seminar(LONG));
  for (const dys of [false, true]) {
    await page.evaluate(on => document.documentElement.classList.toggle('a11y-dyslexic', on), dys);
    for (const [w, h] of VIEWS) {
      await page.setViewportSize({ width: w, height: h });
      await open();
      for (let i = 0; i < LONG.length; i++) {
        const where = `${w}x${h}${dys ? ' dyslexia font' : ''} speaker ${i + 1}`;
        const m = await measure();
        ok(m.bad.length === 0 && m.count >= 10, `${where}: ${m.bad.join('; ') || m.count + ' texts'}`);
        if (!dys) ok(m.name > 0.045, `${where}: the name is large (${(m.name * 100).toFixed(1)}vw)`);
        if (i === 0) {
          await page.click('#qStartBtn'); await pass(91000);
          const t = await measure();
          ok(t.bad.length === 0 && await state() === 'Time', `${where} at Time: ${t.bad.join('; ')}`);
          if (process.env.SHOTS && !dys) await page.screenshot({ path: `${process.env.SHOTS}/084-queue-time-${w}x${h}.png` });
        }
        await page.keyboard.press('ArrowRight');
      }
      await page.keyboard.press('Escape');
      await closedNow();
    }
  }
  await page.evaluate(() => document.documentElement.classList.remove('a11y-dyslexic'));
  eq(dialogs, [], 'no name ran as script');

  if (process.env.SHOTS) {
    await load(seminar(['Ava Chen', 'Marcus Lee', 'Priya Natarajan', 'Diego Alvarez', 'Hannah Kim'], { question: 'Was the New Deal ultimately a success?' }));
    for (const [w, h] of [[1280, 720], [1920, 1080]]) {
      await page.setViewportSize({ width: w, height: h });
      await open();
      await page.keyboard.press('Space');
      await pass(23000);
      await page.screenshot({ path: `${process.env.SHOTS}/084-queue-${w}x${h}.png` });
      await page.keyboard.press('Escape');
      await closedNow();
    }
  }

  /* ── axe on the queue, both themes ── */
  // reduced motion, so the scan does not read "Time" part-way through a flash
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.setViewportSize({ width: 1280, height: 720 });
  for (const theme of ['light', 'dark']) {
    await page.evaluate(t => localStorage.setItem('gvb-a11y-prefs', JSON.stringify({ theme: t })), theme);
    await page.reload();
    await open();
    const v = await a11yScan(page, { include: '#queueStage' });
    eq(v.map(x => `${x.id} ${x.nodes}`), [], `axe: the queue, ${theme}`);
    await page.click('#qStartBtn');
    await pass(200000);
    const v2 = await a11yScan(page, { include: '#queueStage' });
    eq(v2.map(x => `${x.id} ${x.nodes}`), [], `axe: the queue at Time, ${theme}`);
    await page.keyboard.press('Escape');
    await closedNow();
  }

  /* ── 360 px: no sideways scroll ── */
  await page.setViewportSize({ width: 360, height: 740 });
  await load(seminar(LONG, { fishbowl: true }));
  await settle(page, 200);
  const sideways = () => page.evaluate(() => [document.documentElement.scrollWidth, document.documentElement.clientWidth]);
  let [sw, cw] = await sideways();
  ok(sw <= cw, `360 px: the page does not scroll sideways (${sw} > ${cw})`);
  await open();
  [sw, cw] = await sideways();
  ok(sw <= cw && await page.evaluate(() => { const s = document.getElementById('queueStage'); return s.scrollWidth <= s.clientWidth; }), '360 px: nor with the queue open');

  eq(page.__blocked, [], 'nothing offsite was asked for');
  eq(page.__errs, [], 'no page errors');
} finally {
  await browser.close();
  server.close();
}

console.log(`smoke-seminar: ${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
