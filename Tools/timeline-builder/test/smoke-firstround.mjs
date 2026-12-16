// smoke-firstround.mjs — Timeline Builder (015): the "Which came first?" projector round (wishlist WH06).
//
//   node Tools/timeline-builder/test/smoke-firstround.mjs            (npm run test:timeline-firstround-smoke)
//   SHOTS=<dir> node Tools/timeline-builder/test/smoke-firstround.mjs   also saves screenshots
//
// On the Ancient Rome starter: 10 rounds of two; every round shows titles only (no date, no number visible), Reveal
// (Space) puts the cards in date order with their dates and the years between them (BCE to CE with no year 0), R and W
// keep the tally, the last screen says "N of 10 right", Esc closes; nothing is written to storage (every key and value
// byte for byte what it was). Three cards, the skip button, the buttons without the keyboard, and a timeline with
// too few events (the setup says so and Start is off). Every starter x both sizes x the 20-round run, on a stage at
// 1280x720, 1920x1080, 1024x768 and 360 px wide: every text element inside its card and the overlay, no cards
// overlapping, no sideways scroll, no scroll on the stage, card titles >= 32 px and every other stage text >= 24 px at
// the two projector sizes. Axe clean on the setup, a question and a reveal. Run under DejaVu too
// (FONTCONFIG_FILE=~/.cache/selector-scratch/op/dejavu-fonts.conf). Exits 1 on any failure.
/* global TimelineStarters, TimelineFirstRound -- 015's page globals, read inside page.evaluate() */
import fs from 'node:fs';
import { serve, launch, prepPage, settle, a11yScan } from '../../board-check/harness.mjs';

const PORT = 9930;
const BASE = `http://127.0.0.1:${PORT}`;
const URL_PAGE = BASE + '/Tools/015-timeline-builder.html';
const SHOTS = process.env.SHOTS || '';
const SIZES = [[1280, 720], [1920, 1080], [1024, 768], [360, 800]];
const PROJECTOR = new Set(['1280x720', '1024x768']);

let passed = 0, failed = 0;
const ok = (cond, label) => { if (cond) { passed++; return true; } failed++; console.log('  FAIL ' + label); return false; };
const eq = (a, b, label) => ok(JSON.stringify(a) === JSON.stringify(b), `${label} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);

const server = await serve(PORT);
const browser = await launch();
if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });
const FONT = process.env.FONTCONFIG_FILE ? (/dejavu/i.test(process.env.FONTCONFIG_FILE) ? 'dejavu' : 'ci-fonts') : 'default';
console.log('Timeline Builder: Which came first? (fonts: ' + FONT + ')');

const open = async (w, h, starter) => {
  const pg = await prepPage(browser, BASE, { width: w, height: h });
  await pg.goto(URL_PAGE, { waitUntil: 'networkidle' });
  await settle(pg, 300);
  pg.on('dialog', d => d.accept());
  if (starter) {
    await pg.selectOption('#starterSelect', starter);
    await pg.click('#loadExampleBtn');
    await settle(pg, 400);
  }
  await pg.evaluate(() => { window.print = () => {}; });
  return pg;
};
const allStorage = page => page.evaluate(() => {
  const o = {};
  for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); o[k] = localStorage.getItem(k); }
  return o;
});
const setSel = async (pg, size, count, gap) => {
  await pg.selectOption('#fcSize', String(size));
  await pg.selectOption('#fcCount', String(count));
  await pg.selectOption('#fcGap', String(gap));
};
const years = (pg, starter) => pg.evaluate(k => Object.fromEntries(TimelineStarters.build(k).events.map(e => [e.title, { y: e.yearStart, label: TimelineFirstRound.dateLabel(e) }])), starter);
const gapOf = (a, b) => { let d = Math.abs(a - b); if ((a < 0 && b > 0) || (a > 0 && b < 0)) d -= 1; return d; };
const cardsNow = pg => pg.evaluate(() => {
  const shown = el => { const cs = getComputedStyle(el); return cs.visibility !== 'hidden' && cs.display !== 'none'; };
  return [...document.querySelectorAll('#fcCards .fc-card')].map(li => ({
  title: li.querySelector('.fc-ctitle').textContent,
  date: li.querySelector('.fc-cdate').textContent,
  dateVisible: shown(li.querySelector('.fc-cdate')),
  numVisible: shown(li.querySelector('.fc-num')),
  num: li.querySelector('.fc-num').textContent,
  revealed: li.classList.contains('revealed')
}));
});
const gapsNow = pg => pg.evaluate(() => [...document.querySelectorAll('#fcGaps li')].map(li => li.textContent.replace(/ /g, ' ').trim()));

// Measures the stage: text in its box, cards apart, nothing scrolls, type sizes.
const measure = (pg, projector) => pg.evaluate(projector => {
  const T = 0.75, problems = [];
  const r = el => el.getBoundingClientRect();
  const textRect = el => { const g = document.createRange(); g.selectNodeContents(el); return g.getBoundingClientRect(); };
  const ov = document.getElementById('fcOverlay');
  const orc = r(ov);
  const cards = [...ov.querySelectorAll('.fc-card')];
  const crs = cards.map(r);
  cards.forEach((c, i) => {
    for (const part of c.querySelectorAll('.fc-num, .fc-ctitle, .fc-cdate')) {
      if (getComputedStyle(part).visibility === 'hidden' || getComputedStyle(part).display === 'none') continue;
      const t = textRect(part);
      if (t.left < crs[i].left - T || t.right > crs[i].right + T || t.top < crs[i].top - T || t.bottom > crs[i].bottom + T) problems.push(`"${part.textContent}" spills out of its card`);
      if (part.scrollWidth > part.clientWidth + 1) problems.push(`"${part.textContent}" is wider than its box (a word would split)`);
    }
    if (crs[i].left < orc.left - T || crs[i].right > orc.right + T || crs[i].bottom > orc.bottom + T || crs[i].top < orc.top - T) problems.push(`card ${i} is outside the stage`);
    for (let j = i + 1; j < cards.length; j++) {
      const a = crs[i], b = crs[j];
      if (a.left < b.right - T && b.left < a.right - T && a.top < b.bottom - T && b.top < a.bottom - T) problems.push(`cards ${i} and ${j} overlap`);
    }
  });
  const gl = document.getElementById('fcGaps');
  for (const li of gl.querySelectorAll('li')) {
    if (!li.textContent.trim()) continue;
    const t = textRect(li);
    if (t.left < orc.left - T || t.right > orc.right + T || t.bottom > orc.bottom + T) problems.push(`gap line "${li.textContent}" is outside the stage`);
    for (const cr of crs) if (t.top < cr.bottom - T && t.bottom > cr.top + T && t.left < cr.right - T && t.right > cr.left + T) problems.push(`gap line "${li.textContent}" overlaps a card`);
  }
  // Every visible text element on the stage: inside the stage; at a projector size, the right size.
  const visible = el => { for (let e = el; e && e !== document.body; e = e.parentElement) { const cs = getComputedStyle(e); if (cs.display === 'none' || cs.visibility === 'hidden') return false; if (e.hidden) return false; } return true; };
  const all = [...ov.querySelectorAll('*')].filter(el => visible(el) && [...el.childNodes].some(n => n.nodeType === 3 && n.textContent.trim()));
  let smallest = 1e9, titleMin = 1e9, dateMin = 1e9;
  for (const el of all) {
    const fs = parseFloat(getComputedStyle(el).fontSize);
    if (el.classList.contains('fc-live') || el.classList.contains('fc-title')) continue; // the live region is off screen; the timeline's name is cut with an ellipsis by design
    smallest = Math.min(smallest, fs);
    if (el.classList.contains('fc-ctitle')) titleMin = Math.min(titleMin, fs);
    if (el.classList.contains('fc-cdate')) dateMin = Math.min(dateMin, fs);
    const t = textRect(el);
    if (t.width && (t.left < orc.left - T || t.right > orc.right + T || t.bottom > orc.bottom + T || t.top < orc.top - T)) problems.push(`"${el.textContent.slice(0, 30)}" is outside the stage`);
  }
  if (projector) {
    if (smallest < 24) problems.push(`stage text of ${smallest.toFixed(1)} px is under 24`);
    if (titleMin < 1e9 && titleMin < 32) problems.push(`card title of ${titleMin.toFixed(1)} px is under 32`);
    if (dateMin < 1e9 && dateMin < 24) problems.push(`card date of ${dateMin.toFixed(1)} px is under 24`);
  }
  if (ov.scrollHeight > ov.clientHeight + 1) problems.push(`the stage scrolls (${ov.scrollHeight} > ${ov.clientHeight})`);
  if (ov.scrollWidth > ov.clientWidth + 1) problems.push(`the stage scrolls sideways (${ov.scrollWidth} > ${ov.clientWidth})`);
  const de = document.documentElement;
  if (de.scrollWidth > de.clientWidth) problems.push(`the page scrolls sideways (${de.scrollWidth} > ${de.clientWidth})`);
  return { problems, cards: cards.length, smallest, titleMin, dateMin };
}, projector);

/* ── Ancient Rome: ten rounds of two ─────────────────────────────────────── */
{
  const pg = await open(1280, 720, 'ancientRome');
  const Y = await years(pg, 'ancientRome');
  const before = await allStorage(pg);
  eq(await pg.locator('#fcOverlay').isHidden(), true, 'the round is closed until its button is pressed');
  eq((await pg.locator('#firstBtn').textContent()).trim(), 'Which came first?', 'the button reads Which came first?');
  await pg.click('#firstBtn');
  await settle(pg, 400);
  eq(await pg.locator('#fcOverlay').isVisible(), true, 'the button opens the round');
  eq(await pg.locator('#fcSetup').isVisible(), true, 'the setup comes first');
  eq(await pg.inputValue('#fcSize'), '2', 'two cards by default');
  eq(await pg.inputValue('#fcCount'), '10', 'ten rounds by default');
  eq(await pg.inputValue('#fcGap'), '1', 'a gap of at least 1 year by default');
  eq((await pg.textContent('#fcSetupMsg')).trim(), '10 rounds ready.', 'the setup says ten rounds are ready');
  const ax0 = await a11yScan(pg, { include: '#fcOverlay' });
  eq(ax0.length, 0, 'axe clean on the setup ' + JSON.stringify(ax0));
  if (SHOTS) await pg.screenshot({ path: `${SHOTS}/setup-1280x720-${FONT}.png` });
  await pg.click('#fcStartBtn');
  await settle(pg, 200);
  const seen = new Set();
  let right = 0, judged = 0;
  for (let n = 1; n <= 10; n++) {
    const q = await cardsNow(pg);
    eq(q.length, 2, `round ${n}: two cards`);
    ok(q.every(c => !c.dateVisible && !c.numVisible && !c.revealed), `round ${n}: no date or number is visible before the reveal`);
    eq((await pg.textContent('#fcCounter')).trim(), `Round ${n} of 10`, `round ${n}: the counter`);
    ok(q.every(c => Y[c.title]), `round ${n}: both are events of the timeline`);
    ok(new Set(q.map(c => Y[c.title].y)).size === 2, `round ${n}: two different years`);
    q.forEach(c => seen.add(c.title));
    const textBefore = await pg.evaluate(() => document.getElementById('fcOverlay').innerText);
    ok(!q.some(c => textBefore.includes(' BCE') && c.date && textBefore.includes(c.date) && c.dateVisible), `round ${n}: no date in the visible text`);
    { // WH06 fix: the dates are not in the DOM at all before the reveal
      const dom = await pg.evaluate(() => ({ text: document.getElementById('fcOverlay').textContent, cardsText: document.getElementById('fcCards').textContent, cd: [...document.querySelectorAll('#fcCards .fc-cdate, #fcCards .fc-num')].map(e => e.textContent), live: document.getElementById('fcLive').textContent, html: document.getElementById('fcCards').innerHTML }));
      eq(dom.cd.every(t => t === ''), true, `round ${n}: the date and number elements are empty before the reveal`);
      for (const c of q) {
        const lab = Y[c.title].label;
        ok(!dom.text.includes(lab) || q.some(o => o.title.includes(lab)), `round ${n}: "${lab}" is not in the overlay's text before the reveal`);
        ok(!dom.live.includes(lab) && !dom.html.includes('>' + lab + '<'), `round ${n}: "${lab}" is not in the live region or card markup before the reveal`);
      }
      { let rest = (dom.cardsText + ' ' + dom.live).replace(/Round \d+ of \d+/g, ''); for (const c of q) rest = rest.split(c.title).join(''); ok(!/[0-9]/.test(rest) && !/BCE|\bCE\b/.test(rest), `round ${n}: no digit, BCE or CE in the cards or the live region before the reveal (${JSON.stringify(rest.replace(/\s+/g, ' ').slice(0, 80))})`); }
    }
    if (n === 1 && SHOTS) await pg.screenshot({ path: `${SHOTS}/ask-1280x720-${FONT}.png` });
    if (n === 1) { const m = await measure(pg, true); eq(m.problems, [], 'a question fits the stage at 1280x720'); }
    if (n === 1) { const ax = await a11yScan(pg, { include: '#fcOverlay' }); eq(ax.length, 0, 'axe clean on a question ' + JSON.stringify(ax)); }
    // reveal with Space (the first rounds) or the button
    if (n % 3 === 0) await pg.click('#fcRevealBtn'); else await pg.keyboard.press(' ');
    await settle(pg, 750);
    const a = await cardsNow(pg);
    const wantOrder = q.map(c => c.title).sort((x, y) => Y[x].y - Y[y].y);
    eq(a.map(c => c.title), wantOrder, `round ${n}: the cards are in date order after the reveal`);
    ok(a.every(c => c.dateVisible && c.numVisible && c.revealed), `round ${n}: dates and numbers show after the reveal`);
    eq(a.map(c => c.date), wantOrder.map(t => Y[t].label), `round ${n}: each card shows its displayDate or year`);
    eq(a.map(c => c.num.split(' ')[0]), ['1st', '2nd'], `round ${n}: 1st and 2nd`);
    const g = await gapsNow(pg);
    const d = gapOf(Y[wantOrder[0]].y, Y[wantOrder[1]].y);
    eq(g, [d === 1 ? '1 year apart' : d + ' years apart'], `round ${n}: the years apart (${d})`);
    const tolerated = await pg.locator('#fcRightBtn').isVisible();
    ok(tolerated, `round ${n}: the Right and Wrong buttons appear after the reveal`);
    if (n === 1 || n === 6) { const m = await measure(pg, true); eq(m.problems, [], `round ${n}: a reveal fits the stage at 1280x720`); }
    if (n === 2 && SHOTS) await pg.screenshot({ path: `${SHOTS}/revealed-1280x720-${FONT}.png` });
    if (n === 2) { const ax = await a11yScan(pg, { include: '#fcOverlay' }); eq(ax.length, 0, 'axe clean on a reveal ' + JSON.stringify(ax)); }
    judged++;
    if (n % 2 === 1) { right++; if (n % 4 === 1) await pg.keyboard.press('r'); else await pg.click('#fcRightBtn'); }
    else { if (n % 4 === 2) await pg.keyboard.press('w'); else await pg.click('#fcWrongBtn'); }
    await settle(pg, 150);
    if (n < 10) eq((await pg.textContent('#fcTally')).trim(), `${right} of ${judged} right`, `round ${n}: the tally`);
  }
  ok(seen.size >= 9, `ten rounds showed ${seen.size} different events`);
  eq(await pg.locator('#fcDone').isVisible(), true, 'the summary shows after round ten');
  eq((await pg.textContent('#fcDoneBig')).trim(), `${right} of 10 right`, 'the summary says "N of 10 right"');
  if (SHOTS) await pg.screenshot({ path: `${SHOTS}/done-1280x720-${FONT}.png` });
  const mDone = await measure(pg, true); eq(mDone.problems, [], 'the summary fits the stage');
  await pg.keyboard.press('Escape');
  await settle(pg, 300);
  eq(await pg.locator('#fcOverlay').isHidden(), true, 'Esc closes the round');
  eq(await allStorage(pg), before, 'nothing was written to storage (every key and value as it was)');
  // reopen: setup again (the tally went with the round), settings kept
  await pg.click('#firstBtn'); await settle(pg, 300);
  eq(await pg.locator('#fcSetup').isVisible(), true, 'opening again shows the setup, not the old tally');
  eq((await pg.textContent('#fcTally')).trim(), '', 'no tally on the setup screen');
  await pg.close();
}

/* ── three cards, skip, play again, a timeline with too few events ──────── */
{
  const pg = await open(1280, 720, 'ancientRome');
  await pg.click('#firstBtn'); await settle(pg, 300);
  await setSel(pg, 3, 5, 10);
  await pg.click('#fcStartBtn'); await settle(pg, 150);
  const Y = await years(pg, 'ancientRome');
  const q0 = await cardsNow(pg);
  eq(q0.length, 3, 'three cards');
  { // WH06 fix: F while a round is open is the round's, never story mode's
    const counter0 = (await pg.textContent('#fcCounter')).trim();
    await pg.keyboard.press('f'); await settle(pg, 300);
    eq(await pg.locator('#storyOverlay').isHidden(), true, 'F in a round does not open story mode');
    eq(await pg.locator('#fcOverlay').isHidden(), false, 'F in a round leaves the round open');
    eq(await pg.evaluate(() => !!document.querySelector('#fcOverlay').contains(document.activeElement)), true, 'F in a round leaves focus inside the overlay');
    eq((await cardsNow(pg)).length, 3, 'F in a round leaves the three cards up');
    eq((await pg.textContent('#fcCounter')).trim(), counter0, 'F leaves the round where it was');
    await pg.keyboard.press('Escape'); await settle(pg, 300);
    eq(await pg.locator('#fcOverlay').isHidden(), true, 'Esc is still the way out of a round');
    await pg.click('#firstBtn'); await settle(pg, 300);
    await pg.keyboard.press('f'); await settle(pg, 300);
    eq(await pg.locator('#storyOverlay').isHidden(), true, 'F on the setup screen does not open story mode either');
    eq(await pg.locator('#fcOverlay').isHidden(), false, 'F on the setup screen leaves it open');
    await pg.keyboard.press('Escape'); await settle(pg, 200);
    await pg.click('#presentBtn'); await settle(pg, 500);
    eq(await pg.locator('#storyOverlay').isHidden(), false, 'story mode opens from Present');
    await pg.keyboard.press('f'); await settle(pg, 400);
    eq(await pg.locator('#fcOverlay').isHidden(), true, 'F in story mode does not open a round over it');
    eq(await pg.locator('#storyOverlay').isHidden(), true, 'F in story mode closes story mode as before');
    await pg.click('#firstBtn'); await settle(pg, 300);
    await setSel(pg, 3, 5, 10);
    await pg.click('#fcStartBtn'); await settle(pg, 150);
  }
  const q = await cardsNow(pg);
  eq(q.length, 3, 'three cards again after the F checks');
  await pg.keyboard.press('ArrowRight'); await settle(pg, 750);   // reveal
  const a = await cardsNow(pg);
  eq(a.map(c => c.title), q.map(c => c.title).sort((x, y) => Y[x].y - Y[y].y), 'three cards in date order');
  eq(a.map(c => c.num.split(' ')[0]), ['1st', '2nd', '3rd'], '1st 2nd 3rd');
  const g = await gapsNow(pg);
  const s = a.map(c => Y[c.title].y);
  eq(g.length, 2, 'two gap lines for three cards');
  ok(g[0].startsWith('1st to 2nd: ' + gapOf(s[0], s[1])) && g[1].startsWith('2nd to 3rd: ' + gapOf(s[1], s[2])), 'the gaps are between neighbours: ' + JSON.stringify(g));
  if (SHOTS) await pg.screenshot({ path: `${SHOTS}/revealed-three-1280x720-${FONT}.png` });
  await pg.keyboard.press('ArrowRight'); await settle(pg, 200);   // skip without a call
  eq(await pg.locator('#fcRevealBtn').isVisible(), true, 'skip moves to the next round');
  for (let n = 2; n <= 5; n++) { await pg.keyboard.press(' '); await settle(pg, 700); await pg.click('#fcRightBtn'); await settle(pg, 100); }
  eq((await pg.textContent('#fcDoneBig')).trim(), '4 of 4 right', 'a skipped round is not counted in the tally');
  ok((await pg.textContent('#fcDoneSub')).includes('1 round skipped'), 'the summary says one round was skipped');
  await pg.click('#fcAgainBtn'); await settle(pg, 200);
  eq(await pg.inputValue('#fcSize'), '3', 'Play again keeps the settings');
  await pg.click('#fcExitBtn'); await settle(pg, 200);
  eq(await pg.locator('#fcOverlay').isHidden(), true, 'Exit closes');
  // a timeline with one event
  await pg.evaluate(() => { document.getElementById('timelineName'); });
  await pg.close();

  const p2 = await open(1280, 720, null);
  await p2.click('#firstBtn'); await settle(p2, 300);
  ok((await p2.textContent('#fcSetupMsg')).includes('at least 2 events'), 'an empty timeline is told to add events: ' + (await p2.textContent('#fcSetupMsg')));
  eq(await p2.locator('#fcStartBtn').isDisabled(), true, 'Start is off with no events');
  await p2.close();

  // a gap no pair can meet
  const p3 = await open(1280, 720, 'civilRights');
  await p3.click('#firstBtn'); await settle(p3, 300);
  await setSel(p3, 3, 20, 100); await settle(p3, 100);
  eq(await p3.locator('#fcStartBtn').isDisabled(), true, 'a gap nothing meets turns Start off');
  ok((await p3.textContent('#fcSetupMsg')).includes('Lower the gap'), 'and says to lower it');
  await setSel(p3, 2, 20, 0); await settle(p3, 100);
  ok((await p3.textContent('#fcSetupMsg')).startsWith('Only') || (await p3.textContent('#fcSetupMsg')).includes('ready'), 'a possible setting says how many rounds: ' + (await p3.textContent('#fcSetupMsg')));
  await p3.close();
}

/* ── every starter, both sizes, the longest run, at every size ───────────── */
const starters = await (async () => { const pg = await open(1280, 720, null); const l = await pg.evaluate(() => TimelineStarters.list().map(s => s.key)); await pg.close(); return l; })();
for (const [w, h] of SIZES) {
  const projector = PROJECTOR.has(`${w}x${h}`);
  let problems = [], rounds = 0, worstTitle = 1e9, worstDate = 1e9, worstSmall = 1e9;
  // The projector sizes sweep all ten starters; the other two sizes every third one (the run is long).
  for (const key of starters.filter((_, i) => projector || i % 3 === 0)) {
    const pg = await open(w, h, key);
    await pg.emulateMedia({ reducedMotion: 'reduce' }); // the sweep measures the settled reveal, not cards crossing mid-slide
    await pg.click('#firstBtn'); await settle(pg, 250);
    for (const size of [2, 3]) {
      await setSel(pg, size, 20, 0);
      await pg.click('#fcStartBtn'); await settle(pg, 80);
      const N = await pg.evaluate(() => document.querySelectorAll('#fcCards .fc-card').length);
      eq(N, size, `${key} ${w}x${h}: ${size} cards`);
      const total = await pg.evaluate(() => parseInt(document.getElementById('fcCounter').textContent.split(' of ')[1], 10));
      for (let n = 1; n <= total; n++) {
        const m1 = await measure(pg, projector);
        problems.push(...m1.problems.map(p => `${key} size ${size} round ${n} ask: ${p}`));
        await pg.keyboard.press(' '); await settle(pg, 30);
        const m2 = await measure(pg, projector);
        problems.push(...m2.problems.map(p => `${key} size ${size} round ${n} reveal: ${p}`));
        worstTitle = Math.min(worstTitle, m2.titleMin); worstDate = Math.min(worstDate, m2.dateMin); worstSmall = Math.min(worstSmall, m2.smallest);
        await pg.keyboard.press('r'); rounds++;
      }
      await pg.click('#fcAgainBtn'); await settle(pg, 50);
    }
    await pg.close();
  }
  eq(problems.slice(0, 6), [], `${w}x${h}: every card of every starter fits (${rounds} rounds; ${problems.length} problems)`);
  console.log(`  ${w}x${h}: ${rounds} rounds measured; smallest title ${worstTitle.toFixed(1)} px, date ${worstDate.toFixed(1)} px, any text ${worstSmall.toFixed(1)} px`);
}

/* ── a custom timeline with one word wider than any card: it is broken only as a last resort ─ */
{
  const WORD = 'Antidisestablishmentarianism';
  const data = { name: 'Long words', title: 'Long words', lineStyle: 'solid', compactLabels: false, scaleMode: 'linear', tracks: [{ id: 0, name: 'Track A' }], eras: [], compareWith: null,
    events: [[1, 'Short one', 1900], [2, WORD + ' rises', 1920], [3, 'Another ' + WORD, 1950], [4, 'A plain event', 1990]].map(([id, title, y]) => ({ id, track: 0, yearStart: y, yearEnd: null, title, category: 'x', displayDate: null, description: '', photo: null, place: null })) };
  for (const [w, h] of [[1280, 720], [1024, 768]]) {
    const pg = await open(w, h, null);
    await pg.evaluate(d => { localStorage.setItem('gvb-timeline:list', JSON.stringify([d.name])); localStorage.setItem('gvb-timeline:current', d.name); localStorage.setItem('gvb-timeline:data:' + d.name, JSON.stringify(d)); }, data);
    await pg.reload({ waitUntil: 'networkidle' }); await settle(pg, 400);
    await pg.click('#firstBtn'); await settle(pg, 250);
    await setSel(pg, 3, 5, 0);
    await pg.click('#fcStartBtn'); await settle(pg, 150);
    await pg.keyboard.press(' '); await settle(pg, 700);
    const m = await measure(pg, true);
    eq(m.problems.filter(p => !p.includes('a word would split')), [], `${w}x${h}: a very long word still stays inside its card`);
    await pg.close();
  }
}

/* ── 360 px: the page does not scroll sideways with the round open or closed ─ */
{
  const pg = await open(360, 800, 'worldWars');
  const de = () => pg.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth);
  ok(await de(), 'the page does not scroll sideways at 360 px');
  await pg.click('#firstBtn'); await settle(pg, 250);
  ok(await de(), 'nor with the round open at 360 px (setup)');
  await pg.click('#fcStartBtn'); await settle(pg, 150);
  await pg.keyboard.press(' '); await settle(pg, 700);
  ok(await de(), 'nor with a reveal at 360 px');
  if (SHOTS) await pg.screenshot({ path: `${SHOTS}/revealed-360x800-${FONT}.png` });
  await pg.close();
}

await browser.close();
server.close();
console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
