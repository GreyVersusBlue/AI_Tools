// tze-model.test.mjs — TZE, the pure side of 151 Time Zone Explorer (wishlist WH09, AI-443).
//
//   node Tools/time-zone-explorer/test/tze-model.test.mjs   (npm run test:tze-model)
//
// Node has full ICU, so these are the real zone rules, not a table of mine. Pins: Tokyo is UTC+9 on 2026-01-15; New York is
// UTC-5 in January and UTC-4 in July; Delhi (Asia/Kolkata) +5:30; Kathmandu +5:45; Kiritimati +14, and at one instant its date is a
// day ahead of Honolulu's with the same clock reading; Sydney and Adelaide swap their offsets between January and July; Phoenix
// never changes; every CITIES zone resolves and its lat/lon are on Earth; nominalBand is round(lon/15) with ±12 the half bands;
// band clocks are UTC plus k; zonedToInstant round-trips a wall reading and flags the hour that spring-forward skips; the
// worksheet rows agree with localParts; spreadPins leaves no two pins closer than the gap; settings junk falls back.
import { MAX_PINS, CITIES, DEFAULT_HOME, DEFAULT_PINS, cityByName, localParts, offsetMinutes, isDaylight, formatOffset,
  zonedToInstant, nominalBand, bandSpan, bandParts, bandLabel, dayDiff, clock12, timeText, dateText, relationText,
  worksheetRows, spreadPins, normalizeSettings, defaultSettings } from '../tze-model.js';

let passed = 0, failed = 0;
const ok = (c, m) => { if (c) passed++; else { failed++; console.log('  FAIL ' + m); } };
const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), `${m} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);
const at = s => new Date(s);
const off = (name, s) => offsetMinutes(at(s), cityByName(name).zone);

// ---- the cases the spec names ----
eq(off('Tokyo', '2026-01-15T12:00:00Z'), 540, 'Tokyo is UTC+9 on 2026-01-15');
eq(off('New York', '2026-01-15T12:00:00Z'), -300, 'New York is UTC-5 in January');
eq(off('New York', '2026-07-15T12:00:00Z'), -240, 'New York is UTC-4 in July');
eq(off('Delhi', '2026-01-15T12:00:00Z'), 330, 'Delhi (Asia/Kolkata) is UTC+5:30');
eq(off('Delhi', '2026-07-15T12:00:00Z'), 330, 'and the same in July');
eq(off('Kiritimati', '2026-01-15T12:00:00Z'), 840, 'Kiritimati is UTC+14');
{
  const t = at('2026-01-15T12:00:00Z');
  const k = localParts(t, 'Pacific/Kiritimati'), h = localParts(t, 'Pacific/Honolulu');
  eq([k.hour, k.minute], [h.hour, h.minute], 'Kiritimati and Honolulu read the same clock time');
  eq(dayDiff(k, h), 1, 'Kiritimati is a day ahead of Honolulu at the same instant');
  eq([h.weekday, k.weekday], ['Thursday', 'Friday'], '2026-01-15 02:00 Honolulu is Thursday, Kiritimati Friday');
}
for (const c of CITIES) {
  let good = true;
  try { localParts(new Date(), c.zone); offsetMinutes(new Date(), c.zone); } catch (e) { good = false; }
  ok(good, `zone resolves: ${c.name} ${c.zone}`);
  ok(Math.abs(c.lat) <= 90 && Math.abs(c.lon) <= 180, `${c.name} is on Earth`);
  ok(c.name && c.country, `${c.name} has a name and a country`);
}
eq(new Set(CITIES.map(c => c.name)).size, CITIES.length, 'city names are unique');
ok(CITIES.length >= 28 && CITIES.length <= 34, 'about 30 cities');
ok(CITIES.every(c => c.zone !== 'UTC'), 'no city uses a bare UTC zone');

// ---- more real zones: half hours, quarter hours, the two hemispheres, no daylight saving ----
eq(off('Kathmandu', '2026-01-15T12:00:00Z'), 345, 'Kathmandu is UTC+5:45');
eq(off('Tehran', '2026-01-15T12:00:00Z'), 210, 'Tehran is UTC+3:30');
eq(off('St. John’s', '2026-01-15T12:00:00Z'), -210, "St. John's is UTC-3:30 in winter");
eq(off('St. John’s', '2026-07-15T12:00:00Z'), -150, "and UTC-2:30 in summer");
eq(off('Adelaide', '2026-01-15T12:00:00Z'), 630, 'Adelaide is UTC+10:30 in January (their summer)');
eq(off('Adelaide', '2026-07-15T12:00:00Z'), 570, 'and UTC+9:30 in July');
eq(off('Sydney', '2026-01-15T12:00:00Z'), 660, 'Sydney is UTC+11 in January');
eq(off('Sydney', '2026-07-15T12:00:00Z'), 600, 'and UTC+10 in July');
eq(off('Phoenix', '2026-01-15T12:00:00Z'), -420, 'Phoenix is UTC-7 in January');
eq(off('Phoenix', '2026-07-15T12:00:00Z'), -420, 'and still UTC-7 in July');
eq(off('Pago Pago', '2026-07-15T12:00:00Z'), -660, 'Pago Pago is UTC-11');
eq(off('London', '2026-01-15T12:00:00Z'), 0, 'London is UTC+0 in January');
eq(off('London', '2026-07-15T12:00:00Z'), 60, 'and UTC+1 in July');
eq(off('Honolulu', '2026-07-15T12:00:00Z'), -600, 'Honolulu is UTC-10 all year');
eq(off('Dubai', '2026-07-15T12:00:00Z'), 240, 'Dubai is UTC+4');
eq(off('Auckland', '2026-01-15T12:00:00Z'), 780, 'Auckland is UTC+13 in January');
// the US switch is on 2026-03-08 at 2 a.m. local: 07:00Z is still EST, 07:00Z + 1 s of the next minute is EDT
eq(off('New York', '2026-03-08T06:59:00Z'), -300, 'New York is still UTC-5 one minute before the spring switch');
eq(off('New York', '2026-03-08T07:00:00Z'), -240, 'and UTC-4 at the switch');
eq(isDaylight(at('2026-07-15T12:00:00Z'), 'America/New_York'), true, 'New York is on daylight time in July');
eq(isDaylight(at('2026-01-15T12:00:00Z'), 'America/New_York'), false, 'and not in January');
eq(isDaylight(at('2026-01-15T12:00:00Z'), 'Australia/Sydney'), true, 'Sydney is on daylight time in January');
eq(isDaylight(at('2026-07-15T12:00:00Z'), 'Australia/Sydney'), false, 'and not in July');
eq(isDaylight(at('2026-07-15T12:00:00Z'), 'Asia/Tokyo'), false, 'Tokyo never is');
eq(isDaylight(at('2026-07-15T12:00:00Z'), 'America/Phoenix'), false, 'Phoenix never is');

// ---- offsets as text ----
eq(formatOffset(540), 'UTC+9', 'UTC+9');
eq(formatOffset(330), 'UTC+5:30', 'UTC+5:30');
eq(formatOffset(345), 'UTC+5:45', 'UTC+5:45');
eq(formatOffset(-300), 'UTC−5', 'UTC-5 with a true minus');
eq(formatOffset(-210), 'UTC−3:30', 'UTC-3:30');
eq(formatOffset(0), 'UTC+0', 'UTC+0');

// ---- bands ----
eq([nominalBand(139.7), nominalBand(-74), nominalBand(0), nominalBand(-0.1), nominalBand(7.4), nominalBand(7.5), nominalBand(-7.5)], [9, -5, 0, 0, 0, 1, 0], 'nominalBand is round(lon/15)');
eq([nominalBand(180), nominalBand(-180), nominalBand(172.4), nominalBand(-172.6)], [12, -12, 11, -12], 'the half bands at the date line');
ok(Object.is(nominalBand(-0.1), 0) && Object.is(nominalBand(-7.5), 0), 'never negative zero');
eq(nominalBand(cityByName('Kiritimati').lon), -10, "Kiritimati's longitude is in band -10 although its clock is UTC+14");
eq(nominalBand(cityByName('Delhi').lon), 5, "Delhi's longitude is in band +5 although its clock is UTC+5:30");
eq(bandSpan(0), { west: -7.5, east: 7.5 }, 'band 0 spans 7.5 W to 7.5 E');
eq(bandSpan(-12), { west: -180, east: -172.5 }, 'band -12 is a half band');
eq(bandSpan(12), { west: 172.5, east: 180 }, 'band +12 is a half band');
{
  let tot = 0, prev = -180, contiguous = true;
  for (let k = -12; k <= 12; k++) { const s = bandSpan(k); tot += s.east - s.west; if (Math.abs(s.west - prev) > 1e-9) contiguous = false; prev = s.east; }
  eq([tot, contiguous], [360, true], 'the 25 spans tile 360 degrees with no gap (the two halves make the 24th band)');
}
eq([bandLabel(9), bandLabel(0), bandLabel(-5)], ['+9', '0', '−5'], 'band labels');
{
  const t = at('2026-01-13T14:00:00Z'); // Tuesday
  const b9 = bandParts(t, 9), b0 = bandParts(t, 0), bm5 = bandParts(t, -5), b12 = bandParts(t, 12), bm12 = bandParts(t, -12);
  eq([b9.hour, b9.weekday], [23, 'Tuesday'], 'UTC+9 at 14:00Z is 23:00 Tuesday');
  eq([b0.hour, b0.weekday], [14, 'Tuesday'], 'UTC+0');
  eq([bm5.hour, bm5.weekday], [9, 'Tuesday'], 'UTC-5 is 9:00 Tuesday');
  eq([b12.hour, b12.weekday, bm12.hour, bm12.weekday], [2, 'Wednesday', 2, 'Tuesday'], 'the two halves of the date-line band: the same 2:00, Wednesday and Tuesday');
  eq(dayDiff(b12, bm12), 1, 'UTC+12 is a day ahead of UTC-12 on the same clock reading');
}
// every band's clock is the New York-style real zone clock in a no-DST zone with the same offset
eq(bandParts(at('2026-07-15T12:00:00Z'), 9).hour, localParts(at('2026-07-15T12:00:00Z'), 'Asia/Tokyo').hour, 'band +9 matches Tokyo');
eq(bandParts(at('2026-07-15T12:00:00Z'), -10).hour, localParts(at('2026-07-15T12:00:00Z'), 'Pacific/Honolulu').hour, 'band -10 matches Honolulu');

// ---- text ----
eq(clock12({ hour: 0, minute: 5 }), { clock: '12:05', ampm: 'a.m.' }, '0:05 is 12:05 a.m.');
eq(clock12({ hour: 12, minute: 0 }), { clock: '12:00', ampm: 'p.m.' }, 'noon is 12:00 p.m.');
eq(clock12({ hour: 13, minute: 30 }), { clock: '1:30', ampm: 'p.m.' }, '13:30 is 1:30 p.m.');
eq(clock12({ hour: 9, minute: 0 }), { clock: '9:00', ampm: 'a.m.' }, '9:00 a.m.');
eq(timeText({ hour: 21, minute: 0 }), '9:00 p.m.', 'timeText');
eq(dateText(localParts(at('2026-01-13T14:00:00Z'), 'UTC')), 'Tuesday, January 13', 'dateText');
eq([relationText(0), relationText(1), relationText(-1), relationText(2)], ['same day', 'a day ahead', 'a day behind', '2 days ahead'], 'relationText');

// ---- zonedToInstant ----
{
  const w = { year: 2026, month: 1, day: 13, hour: 9, minute: 0 };
  const r = zonedToInstant(w, 'America/New_York');
  eq(r.date.toISOString(), '2026-01-13T14:00:00.000Z', '9:00 a.m. January 13 in New York is 14:00Z');
  ok(r.exact, 'and it is exact');
  const j = zonedToInstant({ year: 2026, month: 7, day: 13, hour: 9, minute: 0 }, 'America/New_York');
  eq(j.date.toISOString(), '2026-07-13T13:00:00.000Z', 'in July it is 13:00Z');
  const gap = zonedToInstant({ year: 2026, month: 3, day: 8, hour: 2, minute: 30 }, 'America/New_York');
  eq(gap.exact, false, '2:30 a.m. on 2026-03-08 never happens in New York');
  const gp = localParts(gap.date, 'America/New_York');
  eq([gp.day, gp.hour, gp.minute], [8, 3, 30], 'and the date it gives is 3:30, the same reading an hour on');
  const dup = zonedToInstant({ year: 2026, month: 11, day: 1, hour: 1, minute: 30 }, 'America/New_York');
  eq([dup.exact, dup.date.toISOString()], [true, '2026-11-01T05:30:00.000Z'], '1:30 a.m. on 2026-11-01 happens twice in New York; the first (EDT) is taken');
  // round trip over many wall readings in every zone
  let bad = 0;
  for (const c of CITIES) for (const d of ['2026-01-15', '2026-04-10', '2026-07-15', '2026-10-20', '2026-12-31']) for (const [h, m] of [[0, 0], [9, 0], [12, 30], [23, 59]]) {
    const [y, mo, da] = d.split('-').map(Number);
    const rr = zonedToInstant({ year: y, month: mo, day: da, hour: h, minute: m }, c.zone);
    if (!rr.exact) { bad++; continue; }
    const p = localParts(rr.date, c.zone);
    if (p.year !== y || p.month !== mo || p.day !== da || p.hour !== h || p.minute !== m) bad++;
  }
  eq(bad, 0, 'wall reading -> instant -> wall reading round-trips in every city on 20 readings each');
}

// ---- worksheet ----
{
  const inst = zonedToInstant({ year: 2026, month: 1, day: 13, hour: 9, minute: 0 }, 'America/New_York').date;
  const rows = worksheetRows(inst, 'New York', ['New York', 'Tokyo', 'London', 'Honolulu', 'Nowhere', 'Sydney', 'Kiritimati']);
  eq(rows.map(r => r.name), ['Tokyo', 'London', 'Honolulu', 'Sydney', 'Kiritimati'], 'home and unknown names are left out, order kept');
  const by = Object.fromEntries(rows.map(r => [r.name, r]));
  eq(by.Tokyo.answer, '11:00 p.m. Tuesday', '9 a.m. Tuesday in New York is 11:00 p.m. Tuesday in Tokyo');
  eq(by.London.answer, '2:00 p.m. Tuesday', 'and 2:00 p.m. Tuesday in London');
  eq(by.Honolulu.answer, '4:00 a.m. Tuesday', 'and 4:00 a.m. Tuesday in Honolulu');
  eq(by.Sydney.answer, '1:00 a.m. Wednesday', 'and 1:00 a.m. Wednesday in Sydney (UTC+11 in January)');
  eq(by.Kiritimati.answer, '4:00 a.m. Wednesday', 'and 4:00 a.m. Wednesday in Kiritimati');
  eq([by.Tokyo.diff, by.Sydney.diff, by.Honolulu.diff, by.Tokyo.relation, by.Sydney.relation], [0, 1, 0, 'same day', 'a day ahead'], 'date compared with home');
  eq(by.Tokyo.offsetText, 'UTC+9', 'offset text');
  // every row equals localParts directly, over 24 instants
  let bad = 0;
  for (let h = 0; h < 24; h++) {
    const t = new Date(Date.UTC(2026, 6, 4, h, 17));
    for (const r of worksheetRows(t, 'London', CITIES.map(c => c.name))) {
      const p = localParts(t, r.zone);
      if (r.answer !== timeText(p) + ' ' + p.weekday || r.offset !== offsetMinutes(t, r.zone)) bad++;
    }
  }
  eq(bad, 0, 'worksheet rows equal localParts for every city at 24 instants');
}

// ---- spreadPins ----
{
  const pts = [{ id: 'a', x: 100, y: 100 }, { id: 'b', x: 105, y: 102 }, { id: 'c', x: 98, y: 99 }, { id: 'd', x: 500, y: 300 }];
  const out = spreadPins(pts, 40, { left: 20, right: 1000, top: 20, bottom: 400 });
  let min = Infinity;
  for (let i = 0; i < out.length; i++) for (let j = i + 1; j < out.length; j++) min = Math.min(min, Math.hypot(out[i].px - out[j].px, out[i].py - out[j].py));
  ok(min >= 40 - 1e-6, 'no two pins closer than the gap (' + min + ')');
  eq(out.find(o => o.id === 'd').moved, false, 'a lone pin stays put');
  eq(JSON.stringify(spreadPins(pts, 40)), JSON.stringify(spreadPins(pts, 40)), 'the same input gives the same picture');
  eq(out.map(o => o.id).sort(), ['a', 'b', 'c', 'd'], 'every pin comes back');
  ok(out.every(o => o.px >= 20 && o.px <= 1000 && o.py >= 20 && o.py <= 400), 'pins stay in the box');
  // the real default set on the real map scale never needs moving more than a step
  const X = lon => 45 + (lon + 180) * (1110 / 360), Y = lat => 20 + (74 - lat) * (1110 / 360);
  const real = DEFAULT_PINS.concat([DEFAULT_HOME]).map(n => { const c = cityByName(n); return { id: n, x: X(c.lon), y: Y(c.lat) }; });
  eq(spreadPins(real, 36).filter(o => o.moved).length, 0, 'the default eight and home need no nudging at 36 map units');
}

// ---- settings ----
{
  eq(normalizeSettings(null), defaultSettings(), 'null becomes the defaults');
  eq(normalizeSettings('x'), defaultSettings(), 'a string becomes the defaults');
  eq(defaultSettings().cities.length, MAX_PINS, 'eight default pins');
  ok(defaultSettings().cities.every(n => cityByName(n)) && cityByName(DEFAULT_HOME), 'default names exist');
  const s = normalizeSettings({ home: 'Tokyo', time: { d: '2026-01-13', t: '09:00' }, cities: ['Paris', 'Paris', 'Atlantis', 'Lima'] });
  eq(s, { home: 'Tokyo', time: { d: '2026-01-13', t: '09:00' }, cities: ['Lima', 'Paris'] }, 'good values kept, duplicates and unknown cities dropped, the cities put in CITIES order');
  eq(normalizeSettings({ home: 'Atlantis' }).home, DEFAULT_HOME, 'an unknown home falls back');
  eq(normalizeSettings({ time: { d: '2026-02-30', t: '09:00' } }).time, null, 'a date that does not exist falls back to now');
  eq(normalizeSettings({ time: { d: '2026-02-03', t: '25:00' } }).time, null, 'a bad time falls back to now');
  eq(normalizeSettings({ cities: [] }).cities, [], 'an empty pin list is allowed');
  eq(normalizeSettings({ cities: CITIES.map(c => c.name) }).cities.length, MAX_PINS, 'at most eight pins');
  eq(normalizeSettings({ cities: 'Tokyo' }).cities, defaultSettings().cities, 'a non-array falls back');
  eq(defaultSettings().cities, CITIES.map(c => c.name).filter(n => DEFAULT_PINS.includes(n)), 'the default pins are already in CITIES order');
}

console.log(`tze-model: ${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
