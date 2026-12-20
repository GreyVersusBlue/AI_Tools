// tze-model.js — the pure side of 151 Time Zone Explorer (wishlist WH09, AI-443).
//
// No DOM, no storage, no network, no clock of its own: every function takes the instant (a Date) it is asked about.
// Every real time on the page comes from Intl.DateTimeFormat with an IANA zone name, so the browser's own time-zone
// data supplies each city's offset and its daylight saving for the chosen date. THERE IS NO OFFSET TABLE HERE, and no
// zone outline: the 24 bands are only the idea (15 degrees of longitude = one hour), and each city carries its real
// zone name. A band's own clock is plain arithmetic on the instant: UTC plus k hours.
//
// A "band" k (-12..+12) is centred on 15k degrees east; UTC-12 and UTC+12 are the two half bands either side of the
// 180 degree line, which together make the 24th band (the same clock time, a day apart).

const DAY_MS = 86400000;

export const BAND_MIN = -12;
export const BAND_MAX = 12;
export const MAX_PINS = 8;
export const MINUS = '−';

/* about 30 cities, each with the IANA zone its country uses for that city and its position (to about half a degree).
   Chosen to span every band, plus the cases a teacher wants to ask about: a half-hour zone (Delhi, Tehran, St. John's,
   Adelaide), a quarter-hour zone (Kathmandu), no daylight saving (Phoenix, Honolulu, Dubai), the southern hemisphere's
   opposite season (Sydney, Auckland), and the zones either side of the date line (Pago Pago, UTC-11; Kiritimati,
   UTC+14, an island whose longitude puts it in band -10). */
export const CITIES = [
  { name: 'Pago Pago', country: 'United States (American Samoa)', zone: 'Pacific/Pago_Pago', lat: -14.3, lon: -170.7 },
  { name: 'Honolulu', country: 'United States (Hawaii)', zone: 'Pacific/Honolulu', lat: 21.3, lon: -157.9 },
  { name: 'Anchorage', country: 'United States (Alaska)', zone: 'America/Anchorage', lat: 61.2, lon: -149.9 },
  { name: 'Los Angeles', country: 'United States', zone: 'America/Los_Angeles', lat: 34.1, lon: -118.2 },
  { name: 'Phoenix', country: 'United States (Arizona)', zone: 'America/Phoenix', lat: 33.4, lon: -112.1 },
  { name: 'Denver', country: 'United States', zone: 'America/Denver', lat: 39.7, lon: -105.0 },
  { name: 'Mexico City', country: 'Mexico', zone: 'America/Mexico_City', lat: 19.4, lon: -99.1 },
  { name: 'Chicago', country: 'United States', zone: 'America/Chicago', lat: 41.9, lon: -87.6 },
  { name: 'Lima', country: 'Peru', zone: 'America/Lima', lat: -12.0, lon: -77.0 },
  { name: 'New York', country: 'United States', zone: 'America/New_York', lat: 40.7, lon: -74.0 },
  { name: 'Buenos Aires', country: 'Argentina', zone: 'America/Argentina/Buenos_Aires', lat: -34.6, lon: -58.4 },
  { name: 'St. John’s', country: 'Canada (Newfoundland)', zone: 'America/St_Johns', lat: 47.6, lon: -52.7 },
  { name: 'São Paulo', country: 'Brazil', zone: 'America/Sao_Paulo', lat: -23.6, lon: -46.6 },
  { name: 'Reykjavík', country: 'Iceland', zone: 'Atlantic/Reykjavik', lat: 64.1, lon: -21.9 },
  { name: 'London', country: 'United Kingdom', zone: 'Europe/London', lat: 51.5, lon: -0.1 },
  { name: 'Paris', country: 'France', zone: 'Europe/Paris', lat: 48.9, lon: 2.4 },
  { name: 'Lagos', country: 'Nigeria', zone: 'Africa/Lagos', lat: 6.5, lon: 3.4 },
  { name: 'Johannesburg', country: 'South Africa', zone: 'Africa/Johannesburg', lat: -26.2, lon: 28.0 },
  { name: 'Cairo', country: 'Egypt', zone: 'Africa/Cairo', lat: 30.0, lon: 31.2 },
  { name: 'Nairobi', country: 'Kenya', zone: 'Africa/Nairobi', lat: -1.3, lon: 36.8 },
  { name: 'Moscow', country: 'Russia', zone: 'Europe/Moscow', lat: 55.8, lon: 37.6 },
  { name: 'Tehran', country: 'Iran', zone: 'Asia/Tehran', lat: 35.7, lon: 51.4 },
  { name: 'Dubai', country: 'United Arab Emirates', zone: 'Asia/Dubai', lat: 25.2, lon: 55.3 },
  { name: 'Delhi', country: 'India', zone: 'Asia/Kolkata', lat: 28.6, lon: 77.2 },
  { name: 'Kathmandu', country: 'Nepal', zone: 'Asia/Kathmandu', lat: 27.7, lon: 85.3 },
  { name: 'Dhaka', country: 'Bangladesh', zone: 'Asia/Dhaka', lat: 23.8, lon: 90.4 },
  { name: 'Beijing', country: 'China', zone: 'Asia/Shanghai', lat: 39.9, lon: 116.4 },
  { name: 'Adelaide', country: 'Australia', zone: 'Australia/Adelaide', lat: -34.9, lon: 138.6 },
  { name: 'Tokyo', country: 'Japan', zone: 'Asia/Tokyo', lat: 35.7, lon: 139.7 },
  { name: 'Sydney', country: 'Australia', zone: 'Australia/Sydney', lat: -33.9, lon: 151.2 },
  { name: 'Auckland', country: 'New Zealand', zone: 'Pacific/Auckland', lat: -36.9, lon: 174.8 },
  { name: 'Kiritimati', country: 'Kiribati', zone: 'Pacific/Kiritimati', lat: 1.9, lon: -157.4 },
];

export const DEFAULT_HOME = 'New York';
/* eight cities spread across the map, so the pins do not crowd each other; always kept in the order of CITIES (west to east by longitude, Kiritimati last as the clock furthest ahead), so the pin numbers do not depend on the order they were ticked */
export const DEFAULT_PINS = ['Honolulu', 'Los Angeles', 'London', 'Cairo', 'Dubai', 'Delhi', 'Tokyo', 'Sydney'];

export function cityByName(name) {
  return CITIES.find(c => c.name === name) || null;
}

/* ---------- Intl ---------- */

const fmtCache = new Map();
function formatterFor(zone) {
  let f = fmtCache.get(zone);
  if (!f) {
    f = new Intl.DateTimeFormat('en-US', {
      timeZone: zone, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric',
      hour: 'numeric', minute: 'numeric', weekday: 'long',
    });
    fmtCache.set(zone, f);
  }
  return f;
}

export const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

function partsFromUtcFields(y, mo, d, h, mi) {
  const dow = new Date(Date.UTC(y, mo - 1, d)).getUTCDay();
  return { year: y, month: mo, day: d, hour: h, minute: mi, dow, weekday: WEEKDAYS[dow] };
}

/** The wall-clock reading of `date` in the IANA zone `zone`: { year, month, day, hour, minute, dow, weekday }. */
export function localParts(date, zone) {
  const out = {};
  for (const p of formatterFor(zone).formatToParts(date)) {
    if (p.type !== 'literal') out[p.type] = p.value;
  }
  return partsFromUtcFields(Number(out.year), Number(out.month), Number(out.day), Number(out.hour) % 24, Number(out.minute));
}

/** Minutes the zone is ahead of UTC at that instant (negative when behind), daylight saving included. */
export function offsetMinutes(date, zone) {
  const p = localParts(date, zone);
  const asUtc = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute);
  const floored = Math.floor(date.getTime() / 60000) * 60000;
  return Math.round((asUtc - floored) / 60000);
}

/** Is the zone on daylight time at that instant? Its offset is above the smaller of its January and July offsets that year. */
export function isDaylight(date, zone) {
  const y = date.getUTCFullYear();
  const std = Math.min(offsetMinutes(new Date(Date.UTC(y, 0, 1)), zone), offsetMinutes(new Date(Date.UTC(y, 6, 1)), zone));
  return offsetMinutes(date, zone) > std;
}

/** "UTC+9", "UTC+5:30", "UTC-4" (a true minus sign), "UTC+0". */
export function formatOffset(mins) {
  const sign = mins < 0 ? MINUS : '+';
  const a = Math.abs(mins);
  const h = Math.floor(a / 60), m = a % 60;
  return 'UTC' + sign + h + (m ? ':' + String(m).padStart(2, '0') : '');
}

/** The instant at which `zone`'s wall clock reads { year, month, day, hour, minute }. Returns { date, exact }. When the reading happens twice (clocks fall back) the first is taken. When it never happens (the hour clocks spring over) exact is false and date is the same reading one hour on, in the new offset. */
export function zonedToInstant(w, zone) {
  const guess = Date.UTC(w.year, w.month - 1, w.day, w.hour, w.minute);
  const o1 = offsetMinutes(new Date(guess), zone);
  const o2 = offsetMinutes(new Date(guess - o1 * 60000), zone);
  const cands = [...new Set([guess - o1 * 60000, guess - o2 * 60000])].sort((a, b) => a - b);
  const reads = t => { const p = localParts(new Date(t), zone); return p.year === w.year && p.month === w.month && p.day === w.day && p.hour === w.hour && p.minute === w.minute; };
  const good = cands.filter(reads);
  if (good.length) return { date: new Date(good[0]), exact: true };
  return { date: new Date(cands[cands.length - 1]), exact: false };
}

/* ---------- the bands ---------- */

/** The nominal band of a longitude: round(lon / 15), -12..+12, and never -0. */
export function nominalBand(lon) {
  const k = Math.round(lon / 15);
  return Math.max(BAND_MIN, Math.min(BAND_MAX, k)) || 0;
}

/** Longitude span of band k; UTC-12 and UTC+12 are half bands. */
export function bandSpan(k) {
  return { west: Math.max(-180, 15 * k - 7.5), east: Math.min(180, 15 * k + 7.5) };
}

/** The clock in band k: plain arithmetic, UTC plus k hours. */
export function bandParts(date, k) {
  const d = new Date(date.getTime() + k * 3600000);
  return partsFromUtcFields(d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate(), d.getUTCHours(), d.getUTCMinutes());
}

/** "UTC+9"-style short label for a band: "+9", "0", "-12" (true minus). */
export function bandLabel(k) {
  return k > 0 ? '+' + k : k < 0 ? MINUS + Math.abs(k) : '0';
}

/** Whole calendar days a is ahead of b (negative: behind), from two part records. */
export function dayDiff(a, b) {
  return Math.round((Date.UTC(a.year, a.month - 1, a.day) - Date.UTC(b.year, b.month - 1, b.day)) / DAY_MS);
}

/* ---------- text ---------- */

/** { clock: "9:00", ampm: "a.m." } in 12-hour time: hour 0 is 12 a.m., hour 12 is 12 p.m. */
export function clock12(p) {
  const h = p.hour % 12 === 0 ? 12 : p.hour % 12;
  return { clock: h + ':' + String(p.minute).padStart(2, '0'), ampm: p.hour < 12 ? 'a.m.' : 'p.m.' };
}

/** "9:00 a.m." */
export function timeText(p) {
  const c = clock12(p);
  return c.clock + ' ' + c.ampm;
}

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

/** "Tuesday, January 13" */
export function dateText(p) {
  return p.weekday + ', ' + MONTHS[p.month - 1] + ' ' + p.day;
}

/** "a day ahead", "two days behind"-style words relative to the home date; '' when the same day. */
export function relationText(diff) {
  if (diff === 0) return 'same day';
  const n = Math.abs(diff);
  const w = n === 1 ? 'a day' : n + ' days';
  return w + (diff > 0 ? ' ahead' : ' behind');
}

/* ---------- the worksheet ---------- */

/** One row per pinned city other than home: its real time and day at `instant`, and how its date compares with home's. */
export function worksheetRows(instant, homeName, cityNames) {
  const home = cityByName(homeName);
  if (!home) return [];
  const hp = localParts(instant, home.zone);
  const rows = [];
  for (const name of cityNames) {
    const c = cityByName(name);
    if (!c || c.name === home.name) continue;
    const p = localParts(instant, c.zone);
    const off = offsetMinutes(instant, c.zone);
    const diff = dayDiff(p, hp);
    rows.push({
      name: c.name, country: c.country, zone: c.zone, offset: off, offsetText: formatOffset(off),
      daylight: isDaylight(instant, c.zone), parts: p, time: timeText(p), day: p.weekday, diff,
      relation: relationText(diff), answer: timeText(p) + ' ' + p.weekday,
    });
  }
  return rows;
}

/* ---------- the pins on the map ---------- */

/** Moves overlapping pins apart. Each input { id, x, y } (map units); returns { id, x, y, px, py, moved } with the pin centre (px, py) at least `gap` from every other pin, trying fixed offsets in a fixed order so the same input always gives the same picture. x and y stay where the city is. */
export function spreadPins(points, gap, box) {
  const placed = [];
  const steps = [[0, 0], [0, -1], [0, 1], [1, 0], [-1, 0], [1, -1], [-1, -1], [1, 1], [-1, 1], [0, -2], [0, 2], [2, 0], [-2, 0], [2, -1], [-2, -1], [2, 1], [-2, 1], [0, -3], [0, 3]];
  for (const pt of [...points].sort((a, b) => a.x - b.x || a.y - b.y)) {
    let best = null;
    for (const [sx, sy] of steps) {
      let px = pt.x + sx * gap, py = pt.y + sy * gap;
      if (box) { px = Math.max(box.left, Math.min(box.right, px)); py = Math.max(box.top, Math.min(box.bottom, py)); }
      if (placed.every(q => Math.hypot(q.px - px, q.py - py) >= gap - 1e-9)) { best = { px, py }; break; }
    }
    if (!best) best = { px: pt.x, py: pt.y };
    placed.push({ id: pt.id, x: pt.x, y: pt.y, px: best.px, py: best.py, moved: best.px !== pt.x || best.py !== pt.y });
  }
  return placed;
}

/* ---------- settings (the page stores them under tze_settings_v1: { home, time, cities }) ---------- */

export function defaultSettings() {
  return { home: DEFAULT_HOME, time: null, cities: DEFAULT_PINS.slice() };
}

function validDateString(s) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s);
  if (!m) return false;
  const d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
  return d.getUTCFullYear() === +m[1] && d.getUTCMonth() === +m[2] - 1 && d.getUTCDate() === +m[3];
}
function validTimeString(s) {
  const m = /^(\d{2}):(\d{2})$/.exec(s);
  return !!m && +m[1] < 24 && +m[2] < 60;
}

/** Anything stored becomes a valid settings object; junk falls back field by field. */
export function normalizeSettings(raw) {
  const out = defaultSettings();
  if (!raw || typeof raw !== 'object') return out;
  if (typeof raw.home === 'string' && cityByName(raw.home)) out.home = raw.home;
  if (raw.time && typeof raw.time === 'object' && validDateString(raw.time.d) && validTimeString(raw.time.t)) out.time = { d: raw.time.d, t: raw.time.t };
  if (Array.isArray(raw.cities)) {
    const seen = new Set();
    const ok = raw.cities.filter(n => typeof n === 'string' && cityByName(n) && !seen.has(n) && seen.add(n)).slice(0, MAX_PINS);
    out.cities = CITIES.map(c => c.name).filter(n => ok.includes(n));
  }
  return out;
}
