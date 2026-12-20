// smoke-tze.mjs — the page of 151 Time Zone Explorer (wishlist WH09, AI-443), in Chromium.
//
//   node Tools/time-zone-explorer/test/smoke-tze.mjs   (npm run test:tze)
//
// Pins: a first visit stores nothing; picking 9:00 a.m. Tuesday 2026-01-13 in New York makes the headline say so and every one of
// the 25 band clocks READ OFF THE SVG equal UTC plus its hours (worked out here with plain Date arithmetic); the cards for the
// pinned cities equal Intl read directly in this file (Tokyo 11:00 p.m. Tuesday, Sydney 1:00 a.m. Wednesday on daylight time and
// "a day ahead", Delhi 7:30 p.m.); the dashed midnight line is at the band edge where the weekday changes and the note beside
// the headline names the two days; July gives New York UTC-4 on daylight time and Sydney UTC+10 without it; a time New York skips
// (2:30 a.m. on 2026-03-08) is moved an hour on and the page says so; changing the home city in a custom time keeps the same
// reading ("9:00 a.m. here") in the new city; Now follows the clock (page.clock fixed) and +1 hour / -1 hour step a custom time;
// the pin chooser caps at eight, every pinned city has a numbered pin and a card, and Kiritimati (UTC+14) is a day ahead of
// Honolulu at the same clock reading; the date line and the legend are drawn; tze_settings_v1 is written on the first change and a
// reload restores home, time and cities; junk in it falls back to the defaults.
//
// TEXT INSIDE ITS CONTAINER (the Operator's rule): at 1280x720, 1920x1080 and 1024x768, every text in the drawing is inside
// the drawing, each clock's four lines are inside their box, each pin's number inside its circle, and no two texts overlap
// (all measured with getBoundingClientRect); every card's lines are inside the card; at 1280x720 and 1024x768 each text on the
// map is at least 24 px on screen (font size times the SVG's scale), and so are the headline, the note and the cards; with
// all eight pins ticked and again with the eight most crowded cities. Run it under FONTCONFIG_FILE=<a DejaVu-only fontconfig>
// too: CI renders with DejaVu Sans. 360 px has no sideways scroll. axe finds nothing serious in light and dark.
//
// PRINT: Preview pages shows the worksheet and its key (2 pages), "Worksheet only" 1, "Key only" 1; the worksheet lists the
// pinned cities except home with blank time and day cells; the key's times and days equal Intl read here and match the cards;
// every line is inside the page in print media.
//
// Port 10593. Exits 1 on any failure.
import { serve, launch, prepPage, settle, a11yScan } from '../../board-check/harness.mjs';

const PORT = 10593;
const BASE = `http://127.0.0.1:${PORT}`;
const URL = `${BASE}/Tools/151-time-zone-explorer.html`;
const MINUS = '−';

let passed = 0, failed = 0;
const ok = (c, m) => { if (c) { passed++; return true; } failed++; console.log('  FAIL ' + m); return false; };
const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), `${m} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);

const server = await serve(PORT);
const browser = await launch();
const problems = [];

async function open(opts = {}) {
  const page = await prepPage(browser, BASE, { width: opts.width || 1280, height: opts.height || 800 });
  page.on('dialog', d => d.accept());
  page.on('console', m => { if (m.type() === 'error') problems.push('console: ' + m.text()); });
  page.on('pageerror', e => problems.push('pageerror: ' + e.message));
  await page.addInitScript(([dark, seed]) => {
    if (dark) localStorage.setItem('gvb-a11y-prefs', JSON.stringify({ theme: 'dark' }));
    if (seed !== null) localStorage.setItem('tze_settings_v1', seed);
    window.__printCalls = 0; window.print = () => { window.__printCalls++; };
  }, [!!opts.dark, opts.seed === undefined ? null : opts.seed]);
  if (opts.now) await page.clock.setFixedTime(new Date(opts.now));
  await page.goto(URL, { waitUntil: 'load' });
  await page.waitForSelector('body[data-land]');
  await settle(page, 120);
  return page;
}
const stored = page => page.evaluate(() => { const o = {}; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k !== 'gvb-a11y-prefs') o[k] = localStorage.getItem(k); } return o; });
async function setTime(page, d, t) {
  await page.fill('#dateIn', d); await page.fill('#timeIn', t);
  await settle(page, 80);
}
const text = (page, sel) => page.textContent(sel);

// ---- independent expectations (Intl and Date arithmetic written here, not the page's model) ----
const WD3 = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
function bandExpect(iso, k) {
  const d = new Date(Date.parse(iso) + k * 3600000), h = d.getUTCHours(), m = String(d.getUTCMinutes()).padStart(2, '0');
  return [k > 0 ? '+' + k : k < 0 ? MINUS + (-k) : '0', (h % 12 || 12) + ':' + m, h < 12 ? 'a.m.' : 'p.m.', WD3[d.getUTCDay()]];
}
function cityExpect(iso, zone) {
  const parts = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: zone, hour: 'numeric', minute: '2-digit', hour12: true, weekday: 'long', year: 'numeric', month: 'numeric', day: 'numeric' }).formatToParts(new Date(iso)).map(p => [p.type, p.value]));
  return { time: parts.hour + ':' + parts.minute + ' ' + (parts.dayPeriod.toLowerCase() === 'am' ? 'a.m.' : 'p.m.'), day: parts.weekday, ymd: [+parts.year, +parts.month, +parts.day] };
}
const readClocks = page => page.evaluate(() => {
  const out = [];
  for (const r of document.querySelectorAll('#svg rect.box')) {
    const ts = []; let n = r.nextElementSibling;
    while (n && n.tagName === 'text' && ts.length < 4) { ts.push(n.textContent); n = n.nextElementSibling; }
    out.push(ts);
  }
  return out;
});
const readCards = page => page.evaluate(() => [...document.querySelectorAll('#cards .tz-card')].map(c => [...c.querySelectorAll('p')].map(p => p.textContent)));
const pinCount = page => page.evaluate(() => document.querySelectorAll('#svg circle.pin, #svg circle.pin-home').length);

// ---- the layout measurer ----
async function layout(page) {
  return page.evaluate(() => {
    const svg = document.getElementById('svg'), sr = svg.getBoundingClientRect(), out = { outside: [], overlap: [], small: [], badBox: [], badPin: [], cards: [], scale: svg.getScreenCTM().a };
    /* the INK box of a text: left and right from the measured text (getBoundingClientRect), top and bottom from its baseline:
       0.75 em above (capitals, digits, ascenders) to 0.22 em below (descenders, brackets). The browser's own box also covers the
       font's line gap, which is empty, so two lines set one line apart would always "overlap" in it. */
    const ink = t => {
      const r = t.getBoundingClientRect(), m = t.getScreenCTM(), px = parseFloat(getComputedStyle(t).fontSize) * m.a;
      const base = m.f + parseFloat(t.getAttribute('y')) * m.d;
      return { left: r.left, right: r.right, top: base - 0.75 * px, bottom: base + 0.22 * px };
    };
    const texts = [...svg.querySelectorAll('text')], rects = texts.map(ink);
    texts.forEach((t, i) => {
      const r = rects[i];
      if (r.left < sr.left - 1 || r.right > sr.right + 1 || r.top < sr.top - 1 || r.bottom > sr.bottom + 1) out.outside.push(t.textContent);
      const px = parseFloat(getComputedStyle(t).fontSize) * t.getScreenCTM().a;
      if (px < 23.9) out.small.push(t.textContent + ' ' + px.toFixed(1));
    });
    for (let i = 0; i < texts.length; i++) for (let j = i + 1; j < texts.length; j++) {
      const a = rects[i], b = rects[j];
      const ox = Math.min(a.right, b.right) - Math.max(a.left, b.left), oy = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
      if (ox > 0.5 && oy > 0.5) out.overlap.push(texts[i].textContent + ' / ' + texts[j].textContent);
    }
    for (const box of svg.querySelectorAll('rect.box')) {
      const br = box.getBoundingClientRect(); let n = box.nextElementSibling, c = 0;
      while (n && n.tagName === 'text' && c < 4) { const r = ink(n); if (r.left < br.left + 1 || r.right > br.right - 1 || r.top < br.top || r.bottom > br.bottom) out.badBox.push(n.textContent + ' w' + (r.right - r.left).toFixed(1) + ' box' + br.width.toFixed(1)); n = n.nextElementSibling; c++; }
    }
    for (const t of svg.querySelectorAll('text.pin-n')) {
      const c = t.previousElementSibling, cr = c.getBoundingClientRect(), r = ink(t);
      if (r.left < cr.left || r.right > cr.right || r.top < cr.top || r.bottom > cr.bottom) out.badPin.push(t.textContent);
    }
    for (const card of document.querySelectorAll('#cards .tz-card')) {
      const cr = card.getBoundingClientRect();
      for (const p of card.querySelectorAll('p, span')) {
        const r = p.getBoundingClientRect();
        if (r.right > cr.right + 0.5 || r.left < cr.left - 0.5 || r.bottom > cr.bottom + 0.5) out.cards.push(p.textContent);
        if (p.scrollWidth > p.clientWidth + 1 && getComputedStyle(p).display !== 'inline') out.cards.push('scroll ' + p.textContent);
        const fs = parseFloat(getComputedStyle(p).fontSize); if (fs < 23.9) out.cards.push('small ' + fs + ' ' + p.textContent);
      }
    }
    for (const id of ['rule', 'dateNote']) { const fs = parseFloat(getComputedStyle(document.getElementById(id)).fontSize); if (fs < 23.9) out.small.push(id + ' ' + fs); }
    out.noScroll = document.documentElement.scrollWidth <= document.documentElement.clientWidth;
    return out;
  });
}
async function checkLayout(page, label, small24 = true) {
  const r = await layout(page);
  eq([r.outside, r.overlap, r.badBox, r.badPin, r.cards], [[], [], [], [], []], `${label}: every text is inside the drawing, each clock in its box, each pin number in its pin, the cards hold their lines, and no two texts overlap`);
  if (small24) eq(r.small, [], `${label}: every text on the map and the headline are at least 24 px (map scale ${r.scale.toFixed(3)})`);
  ok(r.noScroll, `${label}: no sideways scroll`);
}

// ================= a first visit =================
{
  const page = await open({ now: '2026-01-13T14:00:00Z' });
  eq(await stored(page), {}, 'a first visit stores nothing');
  eq(await text(page, '#rule'), 'It is 9:00 a.m. Tuesday, January 13 in New York (UTC' + MINUS + '5).', 'with the clock fixed at 14:00Z the headline reads 9:00 a.m. Tuesday in New York (Now is the first mode)');
  eq(await page.getAttribute('#nowBtn', 'aria-pressed'), 'true', 'Now is pressed');
  eq(await page.inputValue('#homeSel'), 'New York', 'home is New York');
  eq([await page.inputValue('#dateIn'), await page.inputValue('#timeIn')], ['2026-01-13', '09:00'], 'the day and time boxes show the home reading');
  eq(await pinCount(page), 9, 'eight pinned cities and home are on the map');
  eq((await readCards(page)).length, 9, 'and nine cards');
  await page.close();
}

// ================= picking a time =================
{
  const page = await open({ now: '2026-06-01T00:00:00Z' });
  await setTime(page, '2026-01-13', '09:00');
  const iso = '2026-01-13T14:00:00Z';
  eq(await text(page, '#rule'), 'It is 9:00 a.m. Tuesday, January 13 in New York (UTC' + MINUS + '5).', 'headline for 9:00 a.m. Tuesday');
  eq(await page.getAttribute('#nowBtn', 'aria-pressed'), 'false', 'Now is released once a time is picked');
  const clocks = await readClocks(page);
  eq(clocks.length, 25, '25 clock boxes (UTC-12 .. +12)');
  const want = []; for (let k = -12; k <= 12; k++) want.push(bandExpect(iso, k));
  eq(clocks, want, 'every band clock equals UTC plus its hours');
  eq(await text(page, '#dateNote'), 'Dashed line = midnight. Left of it the date is Tuesday, right of it Wednesday.', 'the date note names the two days');
  const mid = await page.evaluate(() => { const l = document.querySelector('#svg line.midline'); const svg = document.getElementById('svg'); const xs = [...svg.querySelectorAll('rect.stripe-a, rect.stripe-b')].map(r => [+r.getAttribute('x'), +r.getAttribute('width')]); return { x: +l.getAttribute('x1'), xs }; });
  // 14:00Z: UTC+10 reads 0:00 Wednesday, so the line is at the west edge of band +10 (the 23rd of 25 stripes)
  const west10 = mid.xs[22][0];
  ok(Math.abs(mid.x - west10) < 0.01, `the midnight line is at the west edge of band +10 (${mid.x.toFixed(2)} vs ${west10.toFixed(2)})`);
  eq(await page.locator('#svg line.dline').count(), 2, 'a date line at each edge');
  const legend = await page.evaluate(() => [...document.querySelectorAll('#svg text')].map(t => t.textContent).filter(t => /home|ahead|behind/.test(t)));
  eq(legend, ['Tuesday (home’s day)', 'Wednesday (a day ahead)'], 'the legend names the two dates against home');
  const tints = await page.evaluate(() => ({ ahead: document.querySelectorAll('#svg rect.tint1').length, behind: document.querySelectorAll('#svg rect.tint-1').length }));
  eq([tints.ahead, tints.behind], [3, 0], 'bands +10, +11 and +12 are tinted a day ahead');
  // cards
  const cards = await readCards(page), byName = {};
  for (const c of cards) byName[c[0].replace(/^\S+\s*/, '').replace(/^\d+|^H/, '').trim()] = c;
  const nameOf = c => c[0].replace(/^[0-9H]/, '');
  const cardOf = n => cards.find(c => nameOf(c).startsWith(n));
  for (const [n, zone] of [['Tokyo', 'Asia/Tokyo'], ['Sydney', 'Australia/Sydney'], ['Delhi', 'Asia/Kolkata'], ['London', 'Europe/London'], ['Los Angeles', 'America/Los_Angeles'], ['Honolulu', 'Pacific/Honolulu'], ['Cairo', 'Africa/Cairo'], ['Dubai', 'Asia/Dubai']]) {
    const e = cityExpect(iso, zone), c = cardOf(n);
    eq(c[1], e.time + ' ' + e.day, `${n}'s card reads the real time and day`);
  }
  eq(cardOf('Tokyo')[1], '11:00 p.m. Tuesday', 'Tokyo 11:00 p.m. Tuesday');
  eq(cardOf('Tokyo')[2], 'UTC+9, same day', 'Tokyo UTC+9, same day');
  eq(cardOf('Sydney')[1], '1:00 a.m. Wednesday', 'Sydney 1:00 a.m. Wednesday');
  eq(cardOf('Sydney')[2], 'UTC+11, daylight time, a day ahead', 'Sydney is on daylight time and a day ahead');
  eq(cardOf('Delhi')[1], '7:30 p.m. Tuesday', 'Delhi 7:30 p.m. Tuesday');
  eq(cardOf('Delhi')[2], 'UTC+5:30, same day', 'Delhi UTC+5:30');
  eq(cardOf('New York')[2], 'UTC' + MINUS + '5', 'home card has no relation');
  // July
  await setTime(page, '2026-07-13', '09:00');
  eq(await text(page, '#rule'), 'It is 9:00 a.m. Monday, July 13 in New York (UTC' + MINUS + '4, daylight time).', 'July: New York is UTC-4 on daylight time');
  const july = await readCards(page);
  const syd = july.find(c => nameOf(c).startsWith('Sydney')), lon = july.find(c => nameOf(c).startsWith('London'));
  eq(syd[1] + ' | ' + syd[2], '11:00 p.m. Monday | UTC+10, same day', 'July: Sydney is UTC+10 with no daylight time');
  eq(lon[2], 'UTC+1, daylight time, same day', 'July: London is on daylight time');
  eq((await readClocks(page))[12], bandExpect('2026-07-13T13:00:00Z', 0), 'the band clocks follow the new date');
  // a time the clocks skip
  await setTime(page, '2026-03-08', '02:30');
  const st = await text(page, '#status');
  ok(/never happens in New York/.test(st), 'a skipped time says so: ' + st);
  eq(await text(page, '#rule'), 'It is 3:30 a.m. Sunday, March 8 in New York (UTC' + MINUS + '4, daylight time).', 'and the clocks show 3:30 a.m., an hour on');
  await page.close();
}

// ================= the home city, Now, and the hour buttons =================
{
  const page = await open({ now: '2026-01-13T14:00:00Z' });
  await setTime(page, '2026-01-13', '09:00');
  await page.selectOption('#homeSel', 'Tokyo');
  eq(await text(page, '#rule'), 'It is 9:00 a.m. Tuesday, January 13 in Tokyo (UTC+9).', 'a new home in a custom time keeps the same reading, 9:00 a.m. here');
  eq((await readClocks(page))[12 + 9][1], '9:00', 'and band +9 now reads 9:00');
  eq((await readClocks(page))[12], bandExpect('2026-01-13T00:00:00Z', 0), 'and band 0 reads midnight UTC');
  const cards = await readCards(page);
  eq(cards[0][0], 'H' + 'Tokyo (home)', 'the home card is first and says home');
  await page.click('#plusBtn');
  eq(await text(page, '#rule'), 'It is 10:00 a.m. Tuesday, January 13 in Tokyo (UTC+9).', '+1 hour');
  await page.click('#minusBtn'); await page.click('#minusBtn');
  eq(await text(page, '#rule'), 'It is 8:00 a.m. Tuesday, January 13 in Tokyo (UTC+9).', '-1 hour twice');
  await page.click('#nowBtn');
  eq(await text(page, '#rule'), 'It is 11:00 p.m. Tuesday, January 13 in Tokyo (UTC+9).', 'Now follows the fixed clock (14:00Z is 11:00 p.m. in Tokyo)');
  eq(await page.getAttribute('#nowBtn', 'aria-pressed'), 'true', 'Now is pressed again');
  // Kiritimati against Honolulu: same reading, a day ahead
  await page.selectOption('#homeSel', 'Honolulu');
  await page.check('#pin-Kiritimati').catch(() => {});
  await page.close();
}
{
  const page = await open({ now: '2026-01-13T14:00:00Z' });
  await page.selectOption('#homeSel', 'Honolulu');
  await page.click('#pinsBox > summary');
  await page.uncheck('#pin-Honolulu');
  await page.uncheck('#pin-Tokyo');
  await page.check('#pin-Kiritimati');
  const cards = await readCards(page);
  const kir = cards.find(c => c[0].endsWith('Kiritimati')), hon = cards[0];
  eq(kir[1], '4:00 a.m. Wednesday', 'Kiritimati reads 4:00 a.m. Wednesday');
  eq(hon[1], '4:00 a.m. Tuesday', 'while Honolulu reads 4:00 a.m. Tuesday: the same clock reading');
  eq(kir[2], 'UTC+14, a day ahead', 'Kiritimati is UTC+14 and a day ahead of Honolulu');
  await page.close();
}

// ================= the pin chooser =================
{
  const page = await open({ now: '2026-01-13T14:00:00Z' });
  await page.click('#pinsBox > summary');
  eq(await text(page, '#pinsSummary'), 'Pinned cities: 8 of 8 (change)', 'eight pinned to start');
  const dis = await page.evaluate(() => [...document.querySelectorAll('#pinsList input')].filter(i => i.disabled).length);
  eq(dis, 32 - 8, 'with eight pinned every other box is disabled');
  await page.uncheck('#pin-Tokyo');
  eq(await text(page, '#pinsSummary'), 'Pinned cities: 7 of 8 (change)', 'unticking one leaves seven');
  eq([await pinCount(page), (await readCards(page)).length], [8, 8], 'seven pins and home on the map, eight cards');
  await page.check('#pin-Lima');
  eq(await text(page, '#pinsSummary'), 'Pinned cities: 8 of 8 (change)', 'ticking another makes eight');
  const order = (await readCards(page)).map(c => c[0].replace(/^[0-9H]/, '').replace(' (home)', ''));
  eq(order, ['New York', 'Honolulu', 'Los Angeles', 'Lima', 'London', 'Cairo', 'Dubai', 'Delhi', 'Sydney'], 'cards follow the list order of the cities, whatever order they were ticked in');
  const s = JSON.parse((await stored(page)).tze_settings_v1);
  eq(s.data.cities, ['Honolulu', 'Los Angeles', 'Lima', 'London', 'Cairo', 'Dubai', 'Delhi', 'Sydney'], 'the chosen cities are saved (in the list order)');
  eq([s.data.home, s.data.time], ['New York', null], 'home and Now are saved');
  await page.close();
}

// ================= saved settings =================
{
  const page = await open({ now: '2026-06-01T00:00:00Z' });
  await page.selectOption('#homeSel', 'Chicago');
  await setTime(page, '2026-01-13', '09:00');
  eq(JSON.parse((await stored(page)).tze_settings_v1).data, { home: 'Chicago', time: { d: '2026-01-13', t: '09:00' }, cities: ['Honolulu', 'Los Angeles', 'London', 'Cairo', 'Dubai', 'Delhi', 'Tokyo', 'Sydney'] }, 'home, the custom reading and the pins are saved');
  await page.reload({ waitUntil: 'load' }); await page.waitForSelector('body[data-land]'); await settle(page, 100);
  eq(await text(page, '#rule'), 'It is 9:00 a.m. Tuesday, January 13 in Chicago (UTC' + MINUS + '6).', 'a reload brings back home and the time');
  await page.close();
  const junk = await open({ now: '2026-01-13T14:00:00Z', seed: JSON.stringify({ v: 1, data: { home: 'Atlantis', time: { d: 'zzz', t: '99:99' }, cities: 'x' } }) });
  eq(await text(junk, '#rule'), 'It is 9:00 a.m. Tuesday, January 13 in New York (UTC' + MINUS + '5).', 'junk in the saved settings falls back to the defaults');
  await junk.close();
  const notjson = await open({ now: '2026-01-13T14:00:00Z', seed: 'not json' });
  eq(await text(notjson, '#rule'), 'It is 9:00 a.m. Tuesday, January 13 in New York (UTC' + MINUS + '5).', 'text that is not JSON falls back too');
  await notjson.close();
}

// ================= text inside its container, 24 px, 360 px =================
for (const [w, h, small] of [[1280, 720, true], [1024, 768, true], [1920, 1080, true]]) {
  for (const dark of [false, true]) {
    const page = await open({ width: w, height: h, now: '2026-01-13T14:00:00Z', dark });
    await setTime(page, '2026-01-13', '09:00');
    await checkLayout(page, `${w}x${h}${dark ? ' dark' : ''} (default eight)`, small);
    if (!dark) {
      // a different time puts the midnight line elsewhere; a different home moves the home pin
      for (const [home, d, t] of [['Honolulu', '2026-07-04', '23:30'], ['Auckland', '2026-12-31', '00:05'], ['Pago Pago', '2026-03-08', '12:00'], ['Kiritimati', '2026-11-01', '01:30']]) {
        await page.selectOption('#homeSel', home); await setTime(page, d, t);
        await checkLayout(page, `${w}x${h} home ${home} ${d} ${t}`, small);
      }
      // the crowded pins: eight cities close together
      await page.click('#pinsBox > summary');
      for (const n of ['Los Angeles', 'London', 'Cairo', 'Dubai', 'Delhi', 'Tokyo', 'Sydney', 'Honolulu']) await page.uncheck('#pin-' + n.replace(/[^A-Za-z]/g, ''));
      for (const n of ['London', 'Paris', 'Lagos', 'Reykjavík', 'Cairo', 'Moscow', 'Tehran', 'Nairobi']) await page.check('#pin-' + n.replace(/[^A-Za-z]/g, ''));
      await page.selectOption('#homeSel', 'Johannesburg');
      await checkLayout(page, `${w}x${h} crowded pins (Europe and Africa)`, small);
      for (const n of ['London', 'Paris', 'Lagos', 'Reykjavík', 'Cairo', 'Moscow', 'Tehran', 'Nairobi']) await page.uncheck('#pin-' + n.replace(/[^A-Za-z]/g, ''));
      for (const n of ['New York', 'Chicago', 'Denver', 'Phoenix', 'Los Angeles', 'Mexico City', 'Anchorage', 'St. John’s']) await page.check('#pin-' + n.replace(/[^A-Za-z]/g, ''));
      await page.selectOption('#homeSel', 'Lima');
      await checkLayout(page, `${w}x${h} crowded pins (North America)`, small);
      const lead = await page.locator('#svg line.leader').count();
      ok(lead >= 1, `${w}x${h}: crowded pins are nudged apart with a leader line to the true spot (${lead})`);
      const counts = await page.evaluate(() => ({ dots: document.querySelectorAll('#svg circle.dot').length, pins: document.querySelectorAll('#svg circle.pin, #svg circle.pin-home').length }));
      eq(counts.dots, counts.pins, `${w}x${h}: a dot for the true position of every pin`);
    }
    await page.close();
  }
}
{
  const page = await open({ width: 360, height: 740, now: '2026-01-13T14:00:00Z' });
  const m = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, iw: document.documentElement.clientWidth }));
  ok(m.sw <= m.iw, `360 px: no sideways scroll (${m.sw} <= ${m.iw})`);
  await page.close();
}

// ================= fullscreen =================
{
  const page = await open({ width: 1280, height: 720, now: '2026-01-13T14:00:00Z' });
  await page.click('#stageBtn'); await settle(page, 300);
  ok(await page.evaluate(() => document.getElementById('stage').classList.contains('is-fullscreen')), 'Present fullscreen puts the stage on the whole window');
  await checkLayout(page, 'fullscreen 1280x720', true);
  await page.close();
}

// ================= axe =================
for (const dark of [false, true]) {
  const page = await open({ now: '2026-01-13T14:00:00Z', dark });
  await page.click('#pinsBox > summary');
  const v = await a11yScan(page);
  eq(v.map(x => x.id + ' ' + x.nodes.join('|')), [], `axe finds nothing serious${dark ? ' (dark)' : ''}`);
  await page.close();
}

// ================= the worksheet =================
async function sheetOf(page, what) {
  await page.selectOption('#printWhat', what);
  await page.click('#preview');
  await page.waitForSelector('#printArea .pk-page', { state: 'attached' });
  await page.waitForSelector('dialog.pk-preview[open]');
  await page.waitForFunction(() => Number(document.querySelector('dialog.pk-preview[open]').getAttribute('data-pk-pages')) > 0, null, { timeout: 15000 });
  const previewPages = Number(await page.getAttribute('dialog.pk-preview[open]', 'data-pk-pages'));
  const out = await page.evaluate(() => {
    const a = document.getElementById('printArea');
    return {
      pages: a.querySelectorAll('.pk-page').length, titles: [...a.querySelectorAll('h1')].map(h => h.textContent),
      tables: [...a.querySelectorAll('table')].map(t => ({ cls: t.className, head: [...t.querySelectorAll('th')].map(c => c.textContent), rows: [...t.querySelectorAll('tbody tr')].map(tr => [...tr.children].map(c => c.textContent)) })),
      text: a.textContent,
    };
  });
  await page.keyboard.press('Escape');
  await page.waitForSelector('dialog.pk-preview[open]', { state: 'detached' });
  out.previewPages = previewPages;
  return out;
}
{
  const page = await open({ now: '2026-01-13T14:00:00Z' });
  await setTime(page, '2026-01-13', '09:00');
  const iso = '2026-01-13T14:00:00Z';
  const names = [['Honolulu', 'Pacific/Honolulu'], ['Los Angeles', 'America/Los_Angeles'], ['London', 'Europe/London'], ['Cairo', 'Africa/Cairo'], ['Dubai', 'Asia/Dubai'], ['Delhi', 'Asia/Kolkata'], ['Tokyo', 'Asia/Tokyo'], ['Sydney', 'Australia/Sydney']];
  const both = await sheetOf(page, 'both');
  eq([both.pages, both.previewPages], [2, 2], 'Worksheet and key is two pages, and the preview counts two');
  eq(both.titles, ['When it is 9:00 a.m. on Tuesday, January 13, 2026, in New York…', 'Answer key: When it is 9:00 a.m. on Tuesday, January 13, 2026, in New York…'], 'the titles name the time, the date and home');
  const ws = both.tables.find(t => /tz-ws/.test(t.cls)), key = both.tables.find(t => /tz-keyt/.test(t.cls));
  eq(ws.rows.map(r => r[0].split(',')[0]), names.map(n => n[0]), 'the worksheet lists the pinned cities, home left out');
  eq(ws.rows.every(r => r[1] === '' && r[2] === ''), true, 'with the time and day cells blank');
  eq(ws.head, ['City', 'Time there', 'Day there'], 'worksheet columns');
  eq(key.rows.map(r => [r[0], r[1], r[2]]), names.map(([n, z]) => { const e = cityExpect(iso, z); return [n, e.time, e.day]; }), 'the key equals Intl read here, city by city');
  const cardRows = (await readCards(page)).slice(1).map(c => [c[0].replace(/^\d/, ''), c[1]]);
  eq(key.rows.map(r => [r[0], r[1] + ' ' + r[2]]), cardRows, 'and equals the cards on the page');
  const sy = key.rows.find(r => r[0] === 'Sydney');
  eq([sy[3], sy[4]], ['UTC+11 (daylight time)', 'a day ahead'], 'the key gives the offset, daylight time and the date against home');
  ok(/On a different day than New York \(Tuesday\): Sydney \(Wednesday\)\./.test(both.text), 'question 1 of the key names the cities on another day');
  const so = await sheetOf(page, 'sheet'); eq([so.pages, so.previewPages, so.tables.length], [1, 1, 1], 'Worksheet only: one page, one table');
  const ko = await sheetOf(page, 'key'); eq([ko.pages, ko.previewPages, ko.tables.length], [1, 1, 1], 'Key only: one page, one table');
  // the print sheet is inside the page in print media
  await page.selectOption('#printWhat', 'both'); await page.click('#preview'); await page.waitForSelector('#printArea .pk-page', { state: 'attached' });
  await page.emulateMedia({ media: 'print' });
  const fit = await page.evaluate(() => {
    const a = document.getElementById('printArea'), bad = [];
    for (const pg of a.querySelectorAll('.pk-page')) {
      const pr = pg.getBoundingClientRect();
      for (const n of pg.querySelectorAll('p, td, th, h1, table')) { const r = n.getBoundingClientRect(); if (r.width && (r.right > pr.right + 1 || r.left < pr.left - 1)) bad.push(n.tagName + ' ' + n.textContent.slice(0, 30)); }
      if (pg.scrollWidth > pg.clientWidth + 1) bad.push('the page scrolls sideways');
    }
    return bad;
  });
  eq(fit, [], 'every line of the printed sheet is inside its page');
  await page.emulateMedia({ media: 'screen' });
  // a home with nothing else pinned says so
  await page.close();
  const none = await open({ now: '2026-01-13T14:00:00Z', seed: JSON.stringify({ v: 1, data: { home: 'Tokyo', time: null, cities: ['Tokyo'] } }) });
  const empty = await sheetOf(none, 'both');
  ok(/Pin at least one city other than Tokyo/.test(empty.text), 'with only home pinned the sheet says to pin another city');
  await none.close();
}

eq(problems, [], 'no console errors or page errors');
console.log(`tze smoke: ${passed} passed, ${failed} failed`);
await browser.close();
server.close();
process.exit(failed ? 1 : 0);
