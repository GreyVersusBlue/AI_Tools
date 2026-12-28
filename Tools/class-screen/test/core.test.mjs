// core.test.mjs — pure-logic tests for Tools/class-screen/cs-core.js.
//
//   node Tools/class-screen/test/core.test.mjs
//
// cs-core.js is a classic script that publishes window.ClassScreenCore, so it
// runs here in a vm context with a stand-in `window`. No browser. Exits 1 on
// any failure.

import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const src = fs.readFileSync(path.join(here, '..', 'cs-core.js'), 'utf8');
const countdown = fs.readFileSync(path.join(here, '..', '..', '..', '_shared', 'countdown.js'), 'utf8');
const grouping = fs.readFileSync(path.join(here, '..', '..', '..', '_shared', 'grouping.js'), 'utf8');   // makeGroups() calls it
const ctx = { window: {}, URL };
vm.createContext(ctx);
vm.runInContext(countdown, ctx);
vm.runInContext(grouping, ctx);
vm.runInContext(src, ctx);
const C = ctx.window.ClassScreenCore;

let passed = 0, failed = 0;
const ok = (cond, label) => { if (cond) passed++; else { failed++; console.log('  FAIL ' + label); } };
const eq = (a, b, label) => ok(JSON.stringify(a) === JSON.stringify(b), `${label} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);

console.log('Class Screen — core logic');

// ── YouTube links ────────────────────────────────────────────────────
const ID = 'dQw4w9WgXcQ';
eq(C.parseYouTube(`https://www.youtube.com/watch?v=${ID}`), { id: ID, list: '', start: 0 }, 'watch link');
eq(C.parseYouTube(`https://youtu.be/${ID}?t=90`), { id: ID, list: '', start: 90 }, 'youtu.be with t=90');
eq(C.parseYouTube(`youtu.be/${ID}?t=1m30s`), { id: ID, list: '', start: 90 }, 'no scheme, t=1m30s');
eq(C.parseYouTube(`https://m.youtube.com/watch?v=${ID}&t=2h`), { id: ID, list: '', start: 7200 }, 'mobile host, hours');
eq(C.parseYouTube(`https://www.youtube.com/shorts/${ID}`).id, ID, 'shorts link');
eq(C.parseYouTube(`https://www.youtube.com/live/${ID}`).id, ID, 'live link');
eq(C.parseYouTube(`https://www.youtube-nocookie.com/embed/${ID}?start=5`), { id: ID, list: '', start: 5 }, 'embed link with start');
eq(C.parseYouTube(ID), { id: ID, list: '', start: 0 }, 'bare id');
eq(C.parseYouTube('https://www.youtube.com/playlist?list=PLx0sYbCqOb8TBPRdmBHs5Iftvv9TPboYG'),
   { id: '', list: 'PLx0sYbCqOb8TBPRdmBHs5Iftvv9TPboYG', start: 0 }, 'playlist link');
eq(C.parseYouTube(`https://www.youtube.com/watch?v=${ID}&list=PLx0sYbCqOb8TBPRdmBHs5Iftvv9TPboYG`).list,
   'PLx0sYbCqOb8TBPRdmBHs5Iftvv9TPboYG', 'video inside a playlist keeps the list');

for (const bad of [
  '', '   ', 'hello', 'https://vimeo.com/123456', `https://evil.example/watch?v=${ID}`,
  `https://youtube.com.evil.example/watch?v=${ID}`, 'javascript:alert(1)', `https://www.youtube.com/watch?v=short`,
  'https://www.youtube.com/@somechannel', `https://www.youtube.com/watch?v=${ID}"><script>`,
  `ftp://youtube.com/watch?v=${ID}`, null, 42,
]) ok(C.parseYouTube(bad) === null, `rejects ${JSON.stringify(bad)}`);

eq(C.embedUrl(C.parseYouTube(`https://youtu.be/${ID}?t=90`)),
   `https://www.youtube-nocookie.com/embed/${ID}?rel=0&modestbranding=1&start=90`, 'embed url for a video');
eq(C.embedUrl(C.parseYouTube('https://www.youtube.com/playlist?list=PLx0sYbCqOb8TBPRdmBHs5Iftvv9TPboYG')),
   'https://www.youtube-nocookie.com/embed/videoseries?rel=0&modestbranding=1&list=PLx0sYbCqOb8TBPRdmBHs5Iftvv9TPboYG',
   'embed url for a playlist');
eq(C.embedUrl(null), '', 'embed url for nothing');

// ── durations ────────────────────────────────────────────────────────
eq(C.parseDuration('5'), 300, '"5" is minutes');
eq(C.parseDuration('4:30'), 270, 'm:ss');
eq(C.parseDuration('1:00:00'), 3600, 'h:mm:ss');
eq(C.parseDuration('90s'), 90, 'seconds suffix');
eq(C.parseDuration('0.5'), 30, 'half a minute');
for (const bad of ['', '0', '4:75', 'abc', '-3', '25:00:00', '1:2:3:4']) ok(C.parseDuration(bad) === null, `duration rejects ${bad}`);
eq(C.formatClock(0), '0:00', 'clock 0');
eq(C.formatClock(65000), '1:05', 'clock 1:05');
eq(C.formatClock(64001), '1:05', 'clock rounds up so 0:00 only shows at zero');
eq(C.formatClock(3723000), '1:02:03', 'clock with hours');

// ── geometry ─────────────────────────────────────────────────────────
eq(C.clampRect({ x: 0.9, y: 0.9, w: 0.3, h: 0.3 }), { x: 0.7, y: 0.7, w: 0.3, h: 0.3 }, 'pulled back onto the board');
eq(C.clampRect({ x: -1, y: -1, w: 0.01, h: 5 }), { x: 0, y: 0, w: C.MIN_W, h: 1 }, 'min and max size');
eq(C.clampRect({ x: NaN, y: 'a', w: null, h: undefined }), { x: 0, y: 0, w: 0.25, h: 0.25 }, 'garbage becomes a default');
const a = C.placeNew('timer', []);
const b = C.placeNew('timer', [a]);
ok(a.x !== b.x || a.y !== b.y, 'a second new widget does not land on the first');
// P1's eight fit on one board with no overlap. The fourteen P2 has do not
// (their default areas sum to ~125% of the board), so for those the property
// is weaker: every widget placed before the board is full has a free spot.
const P1_TYPES = ['text', 'timer', 'stopwatch', 'clock', 'youtube', 'traffic', 'names', 'dice'];
const placed = [];
for (const t of P1_TYPES) placed.push(C.placeNew(t, placed));
const hit = (p, q) => Math.min(p.x + p.w, q.x + q.w) - Math.max(p.x, q.x) > 1e-9 && Math.min(p.y + p.h, q.y + q.h) - Math.max(p.y, q.y) > 1e-9;
ok(placed.every((p, i) => placed.every((q, j) => i === j || !hit(p, q))), 'one of each P1 widget fits on an empty board with no overlap');
const all = [];
let firstOverlap = -1;
for (const t of C.TYPES) {
  const r = C.placeNew(t, all);
  if (firstOverlap === -1 && all.some((q) => hit(r, q))) firstOverlap = all.length;
  all.push(r);
}
ok(firstOverlap === -1 || firstOverlap >= 9, `one of each of the ${C.TYPES.length}: at least nine place before any overlap (first overlap at ${firstOverlap})`);
const full = Array.from({ length: 20 }, () => C.placeNew('youtube', []));
ok(full.every((r) => r.x >= 0 && r.y >= 0 && r.x + r.w <= 1 && r.y + r.h <= 1), 'placement on a crowded board stays on the board');

// ── state normalisation ──────────────────────────────────────────────
const blank = C.normalizeState(null);
ok(blank.screens.length === 1 && blank.current === blank.screens[0].id, 'nothing saved gives one empty screen');
ok(C.normalizeState('junk').screens.length === 1, 'a string gives one empty screen');

const messy = C.normalizeState({
  current: 's2',
  screens: [
    { id: 's1', name: 'Period 1', widgets: [
      { id: 'a', type: 'text', x: 0.1, y: 0.1, w: 0.3, h: 0.3, z: 2, data: { text: 'Hello', size: 3 } },
      { id: 'a', type: 'clock', x: 0.5, y: 0.5, w: 0.2, h: 0.2, z: 1 },
      { id: 'b', type: 'iframe', data: { src: 'https://evil.example' } },
      { id: 'c', type: 'youtube', data: { url: 'https://evil.example/x' } },
      { id: 'd', type: 'dice', data: { count: 9, values: [7, 3, 'x'] } },
      { id: 'e', type: 'traffic', data: { light: 'purple' } },
      { id: 'f', type: 'timer', data: { duration: -5, sound: 'yes' } },
      'nonsense',
    ] },
    { id: 's2', name: '', widgets: 'no' },
    null,
  ],
});
eq(messy.current, 's2', 'current screen kept');
eq(messy.screens.length, 2, 'the null screen is dropped, the rest kept');
eq(messy.screens[1].name, 'Screen 2', 'an empty name gets a default');
eq(messy.screens[1].widgets.length, 0, 'a non-array widget list is empty');
const ws = messy.screens[0].widgets;
eq(ws.map((w) => w.type), ['text', 'clock', 'youtube', 'dice', 'traffic', 'timer'], 'unknown types dropped');
ok(ws[0].id !== ws[1].id, 'a duplicate widget id is renamed');
eq(ws[0].data, { text: 'Hello', size: 3 }, 'text data kept');
eq(ws[2].data.url, '', 'a non-YouTube url is emptied');
eq(ws[3].data.count, 6, 'dice count capped');
eq(ws[3].data.values, [1, 3, 1, 1, 1, 1], 'bad die faces become 1');
eq(ws[4].data.light, 'green', 'an unknown light resets');
eq(ws[5].data.duration, 1, 'a negative duration is clamped');
eq(ws[5].data.sound, true, 'a non-boolean sound flag defaults on');
eq(C.normalizeState({ current: 'missing', screens: [{ id: 'x', name: 'X', widgets: [] }] }).current, 'x', 'a missing current falls back to the first screen');

const many = { screens: [{ id: 's', name: 'S', widgets: Array.from({ length: 60 }, (_, i) => ({ type: 'clock', id: 'w' + i })) }] };
eq(C.normalizeState(many).screens[0].widgets.length, C.MAX_WIDGETS, 'widgets per screen capped');
const round = C.normalizeState(JSON.parse(JSON.stringify(messy)));
eq(round, messy, 'normalising twice changes nothing');

// ── P2: new widget data ──────────────────────────────────────────────
eq(C.normalizeWidget({ type: 'symbols', data: { mode: 'shout' } }).data, { mode: 'silent' }, 'an unknown symbol resets');
eq(C.normalizeWidget({ type: 'symbols', data: { mode: 'ask3' } }).data, { mode: 'ask3' }, 'a known symbol survives');
eq(C.normalizeWidget({ type: 'noise', data: { sensitivity: 40, limit: 3 } }).data, { sensitivity: 10, limit: 10 }, 'noise settings clamped');
eq(C.normalizeWidget({ type: 'image', data: { mediaId: '../../etc', alt: 5, fit: 'stretch' } }).data, { mediaId: '', alt: '', fit: 'contain' }, 'a bad media id, alt and fit are dropped');
eq(C.normalizeWidget({ type: 'image', data: { mediaId: 'img123', alt: 'Map', fit: 'cover' } }).data, { mediaId: 'img123', alt: 'Map', fit: 'cover' }, 'a good image survives');
eq(C.normalizeWidget({ type: 'qr', data: { text: 'x'.repeat(900) } }).data.text.length, 500, 'QR text capped');
eq(C.normalizeWidget({ type: 'groups', data: { roster: 'P3', by: 'count', n: 99 } }).data, { roster: 'P3', by: 'count', n: 12 }, 'group count clamped');
eq(C.normalizeWidget({ type: 'groups', data: { by: 'weird', n: 'x' } }).data, { roster: '', by: 'size', n: 4 }, 'bad group settings reset');

// strokes
eq(C.normalizeStrokes([{ c: 'purple', s: 3, p: [0.5, 0.5, 2, -1] }]), [{ c: 'ink', s: 4, p: [0.5, 0.5, 1, 0] }], 'unknown pen and size reset; points clamped');
eq(C.normalizeStrokes([{ c: 'red', s: 8, p: [0.1, 0.2, 'x', 0.3, 0.4, 0.5] }]), [{ c: 'red', s: 8, p: [0.1, 0.2] }], 'a bad point ends the stroke');
eq(C.normalizeStrokes([{ p: [] }, 'x', null, { p: [0.1] }]), [], 'empty and broken strokes dropped');
eq(C.normalizeStrokes([{ p: [0.12345, 0.98765] }])[0].p, [0.123, 0.988], 'points rounded to 3 places');
const big = Array.from({ length: 5 }, () => ({ c: 'ink', s: 2, p: Array.from({ length: 2 * 3000 }, () => 0.5) }));
const capped = C.normalizeStrokes(big);
ok(C.strokePoints(capped) <= C.MAX_POINTS, `points capped (${C.strokePoints(capped)})`);
eq(capped.length, 2, 'the strokes past the cap are the ones dropped');

// groups
let seed = 7;
const rng = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
const ten = Array.from({ length: 10 }, (_, i) => 'N' + i);
const sizes = (g) => g.map((x) => x.length);
eq(sizes(C.makeGroups(ten, 'size', 4, rng)), [4, 3, 3], 'ten in fours: a remainder of 2 makes its own group');
eq(sizes(C.makeGroups(ten.slice(0, 9), 'size', 4, rng)), [5, 4], 'nine in fours: a remainder of 1 joins a group');
eq(sizes(C.makeGroups(ten, 'count', 3, rng)), [4, 3, 3], 'ten into three groups');
eq(sizes(C.makeGroups(ten.slice(0, 2), 'count', 5, rng)), [1, 1], 'never more groups than names');
eq(sizes(C.makeGroups(ten.slice(0, 3), 'size', 4, rng)), [3], 'fewer names than a group');
eq(C.makeGroups([], 'size', 4, rng), [], 'no names, no groups');
const everyone = C.makeGroups(ten, 'size', 3, rng).flat().sort();
eq(everyone, [...ten].sort(), 'every name lands in exactly one group');

// backgrounds and media ids
const bgs = C.normalizeState({ screens: [{ id: 'a', bg: 'grid', bgImage: 'img1', widgets: [] }, { id: 'b', bg: 'neon', bgImage: 'bad id!', widgets: [] }] }).screens;
eq([bgs[0].bg, bgs[0].bgImage], ['grid', 'img1'], 'a known background survives');
eq([bgs[1].bg, bgs[1].bgImage], ['dots', ''], 'an unknown background and bad image id reset');
eq(C.blankScreen('X').bg, 'dots', 'a new screen starts on dots');
eq(C.mediaIds({ screens: [
  { bgImage: 'bg1', widgets: [{ type: 'image', data: { mediaId: 'img1' } }, { type: 'text', data: {} }] },
  { bgImage: '', widgets: [{ type: 'image', data: { mediaId: 'img1' } }, { type: 'image', data: { mediaId: '' } }] }
] }), ['bg1', 'img1'], 'media ids: backgrounds and images, each once');
// The count is derived, not typed: each new widget row adds its type here
// and in the page's dock, and neither assertion has to change with it.
eq(C.TYPES.length, new Set(C.TYPES).size, `${C.TYPES.length} widget types, none named twice`);
eq(Object.keys(C.DEFAULT_SIZE).sort(), C.TYPES.slice().sort(), 'a default size for every type and none for a type that does not exist');
C.TYPES.forEach((t) => ok(C.DEFAULT_SIZE[t], `a default size for ${t}`));

// ── P3: periods, starters, files ─────────────────────────────────────
const bell = C.readPeriods({ periods: [
  { id: 'p2', label: 'Period 2', start: '08:55', end: '09:45' },
  { id: 'p1', label: 'Period 1', start: '08:00', end: '08:50' },
  { id: 'p1', label: 'Duplicate', start: '10:00', end: '10:30' },
  { id: 'bad id', label: 'X', start: '11:00', end: '11:30' },
  { id: 'p9', label: 'Backwards', start: '12:00', end: '11:00' },
  { id: 'p8', label: 'Nonsense', start: '25:00', end: '26:00' },
  { id: 'lunch', label: '', start: '11:35', end: '12:10' },
  'junk', null
] });
eq(bell.map((p) => p.id), ['p1', 'p2', 'lunch'], 'bell periods: sorted, junk and duplicates dropped');
eq(bell[2].label, 'lunch', 'a blank label falls back to the id');
eq(C.readPeriods(null), [], 'no settings, no periods');
eq(C.readPeriods({ periods: 'x' }), [], 'a bad periods value, no periods');
eq(C.periodAt(bell, 8 * 60).current.id, 'p1', 'the start minute is inside a period');
eq(C.periodAt(bell, 8 * 60 + 50).current, null, 'the end minute is not');
eq(C.periodAt(bell, 8 * 60 + 50).next.id, 'p2', 'between bells, the next period is known');
eq(C.periodAt(bell, 9 * 60 + 10).current.id, 'p2', 'mid-period');
eq(C.periodAt([], 600), { current: null, next: null }, 'no schedule, no period');
eq(C.normalizeState({ follow: 'yes', screens: [] }).follow, false, 'follow must be a boolean');
eq(C.normalizeState({ follow: true, screens: [] }).follow, true, 'follow survives');
const linked = C.normalizeState({ screens: [{ id: 'a', period: 'p1', widgets: [] }, { id: 'b', period: 'no good!', widgets: [] }] });
eq(linked.screens.map((x) => x.period), ['p1', ''], 'a bad period id is dropped');
eq(C.screenForPeriod(linked, 'p1').id, 'a', 'screen for a period');
eq(C.screenForPeriod(linked, 'p2'), null, 'no screen for an unlinked period');
eq(C.screenForPeriod(linked, ''), null, 'no period, no screen');

eq(C.TEMPLATES.length, 6, 'six starter screens');
for (const t of C.TEMPLATES) {
  const sc = C.fromTemplate(t.id);
  ok(sc && sc.name === t.name && sc.widgets.length >= 4, `starter ${t.id} builds`);
  eq(C.normalizeState({ screens: [sc] }).screens[0], sc, `starter ${t.id} is already normal`);
  const hitAny = sc.widgets.some((p, i) => sc.widgets.some((q, j) => i !== j && hit(p, q)));
  ok(!hitAny, `starter ${t.id} has no overlapping widgets`);
}
eq(C.fromTemplate('nope'), null, 'unknown starter');
ok(C.fromTemplate('donow').id !== C.fromTemplate('donow').id, 'each starter gets a fresh id');

const PNG = 'data:image/png;base64,iVBORw0KGgo=';
const orig = C.normalizeState({ screens: [{ id: 's1', name: 'Mine', period: 'p1', bg: 'image', bgImage: 'imgBG', widgets: [
  { id: 'w1', type: 'image', data: { mediaId: 'imgA', alt: 'A' } },
  { id: 'w2', type: 'image', data: { mediaId: 'imgGone' } },
  { id: 'w3', type: 'text', data: { text: 'hi' } }
] }] }).screens[0];
const file = C.exportScreen(orig, { imgA: PNG, imgBG: PNG, unrelated: PNG });
eq(file.kind, C.EXPORT_KIND, 'export kind');
eq(Object.keys(file.media).sort(), ['imgA', 'imgBG'], 'export carries only the pictures the screen uses');
eq(file.screen.period, '', 'export drops the period link');
eq(orig.period, 'p1', 'and does not touch the screen it copied');
const back = C.readImport(JSON.parse(JSON.stringify(file)));
ok(!back.error, 'the export reads back');
ok(back.screen.id !== 's1' && back.screen.widgets.every((w) => !/^w[123]$/.test(w.id)), 'import gets fresh ids');
const newA = back.screen.widgets[0].data.mediaId;
ok(newA && newA !== 'imgA' && back.media[newA] === PNG, 'picture ids are remapped with their data');
ok(back.screen.bgImage && back.media[back.screen.bgImage] === PNG, 'background picture remapped');
eq(back.screen.widgets[1].data.mediaId, '', 'a picture missing from the file is emptied');
eq(back.dropped, 1, 'and counted');
eq(back.screen.widgets[2].data.text, 'hi', 'other widgets come through');
eq(C.readImport({ kind: 'other' }).error, 'That file is not a Class Screen export.', 'wrong kind refused');
eq(C.readImport({ kind: C.EXPORT_KIND, version: 2, screen: {} }).error, 'That file was made by a newer version of Class Screen.', 'newer version refused');
eq(C.readImport({ kind: C.EXPORT_KIND, version: 1, screen: 'x' }).error, 'That file has no screen in it.', 'no screen refused');
const evil = C.readImport({ kind: C.EXPORT_KIND, version: 1, screen: { name: 'E', bg: 'image', bgImage: 'b', widgets: [{ type: 'image', data: { mediaId: 'a' } }] },
  media: { a: 'javascript:alert(1)', b: 'data:text/html;base64,PGI+' } });
eq(Object.keys(evil.media), [], 'only image data URLs are accepted');
eq([evil.screen.bg, evil.screen.bgImage], ['dots', ''], 'a refused background falls back to dots');

// ── P4: phone-remote commands ────────────────────────────────────────
eq(C.readCommand({ cmd: 'timer', action: 'toggle' }), { cmd: 'timer', action: 'toggle' }, 'timer toggle');
eq(C.readCommand({ cmd: 'timer', action: 'explode' }), null, 'unknown timer action refused');
eq(C.readCommand({ cmd: 'screen', id: 's_abc-1' }), { cmd: 'screen', id: 's_abc-1' }, 'screen switch');
eq(C.readCommand({ cmd: 'screen', id: '<img src=x>' }), null, 'a bad screen id refused');
eq(C.readCommand({ cmd: 'light', color: 'purple' }), null, 'unknown light refused');

// ── a timer's links (Path 22 P8) ─────────────────────────────────────
const tl = (link) => C.normalizeWidget({ type: 'timer', data: { duration: 60, link } }).data;
eq(tl(undefined).link, undefined, 'a timer with no link has no link field (older saves are unchanged)');
eq(Object.keys(tl(undefined)).sort(), ['duration', 'endsAt', 'remaining', 'sound'], 'and keeps its four old fields');
eq(tl({ flash: false, light: '', agenda: false }).link, undefined, 'a link with everything off is dropped');
eq(tl({ flash: true }).link, { flash: true, light: '', agenda: false }, 'flash alone');
eq(tl({ light: 'red' }).link, { flash: false, light: 'red', agenda: false }, 'a light alone');
eq(tl({ agenda: true }).link, { flash: false, light: '', agenda: true }, 'an agenda tick alone is kept, with no agenda widget needed');
eq(tl({ flash: true, light: 'purple' }).link, { flash: true, light: '', agenda: false }, 'an unknown light colour is dropped');
eq(tl({ flash: 'yes', light: 5, agenda: 1 }).link, undefined, 'non-boolean flags are not truthy');
eq(tl('flash').link, undefined, 'a string is not a link');
eq(tl({ flash: true, extra: '<img>' }).link, { flash: true, light: '', agenda: false }, 'unknown link fields are dropped');
eq(C.defaultData('timer'), { duration: 300, endsAt: 0, remaining: 300, sound: true }, 'a new timer has no link');
eq(C.normalizeWidget({ type: 'text', data: { text: 'x', link: { flash: true } } }).data.link, undefined, 'only a timer carries a link');

// ── keyboard and clicker shortcuts ───────────────────────────────────
eq(C.readKey({ key: ' ' }, {}), { act: 'timer' }, 'Space runs the timer');
eq(C.readKey({ key: 'n' }, {}), { act: 'pick' }, 'n picks a name');
eq(C.readKey({ key: 'N' }, {}), { act: 'pick' }, 'N picks a name');
eq(C.readKey({ key: 'ArrowRight' }, {}), { act: 'next' }, 'Right is the next screen');
eq(C.readKey({ key: 'PageDown' }, {}), { act: 'next' }, 'a clicker\'s PageDown is the next screen');
eq(C.readKey({ key: 'ArrowLeft' }, {}), { act: 'prev' }, 'Left is the previous screen');
eq(C.readKey({ key: 'PageUp' }, {}), { act: 'prev' }, 'a clicker\'s PageUp is the previous screen');
eq(C.readKey({ key: '?' }, {}), { act: 'help' }, '? opens the list');
for (const k of [' ', 'n', 'N', 'ArrowRight', 'ArrowLeft', 'PageDown', 'PageUp', '?']) {
  eq(C.readKey({ key: k }, { typing: true }), null, `${JSON.stringify(k)} types into a field and is not a shortcut`);
}
eq(C.readKey({ key: ' ' }, { control: true }), null, 'Space on a focused button presses the button');
eq(C.readKey({ key: 'n' }, { control: true }), { act: 'pick' }, 'n works with a button focused');
eq(C.readKey({ key: 'n', ctrlKey: true }, {}), null, 'Ctrl+N stays the browser\'s');
eq(C.readKey({ key: 'ArrowRight', altKey: true }, {}), null, 'Alt+Right stays the browser\'s');
eq(C.readKey({ key: 'n', metaKey: true }, {}), null, 'Cmd+N stays the browser\'s');
eq(C.readKey({ key: 'z', ctrlKey: true }, {}), { act: 'undo' }, 'Ctrl+Z is undo (Path 22 P10)');
eq(C.readKey({ key: 'Z', metaKey: true }, {}), { act: 'undo' }, 'Cmd+Z is undo');
eq(C.readKey({ key: 'z', ctrlKey: true, shiftKey: true }, {}), null, 'Ctrl+Shift+Z (redo) is not ours');
eq(C.readKey({ key: 'z', ctrlKey: true, repeat: true }, {}), null, 'a held Ctrl+Z does not run away');
eq(C.readKey({ key: 'z', ctrlKey: true }, { typing: true }), null, 'typing in a box keeps its own undo');
eq(C.readKey({ key: 'z', ctrlKey: true, altKey: true }, {}), null, 'Ctrl+Alt+Z is not ours');
eq(C.readKey({ key: 'z' }, {}), null, 'a bare z does nothing');
eq(C.readKey({ key: ' ', repeat: true }, {}), null, 'a held Space does not flip the timer');
eq(C.readKey({ key: 'n', repeat: true }, {}), null, 'a held n does not pick again');
eq(C.readKey({ key: 'ArrowRight', shiftKey: true }, {}), null, 'Shift+Right is a resize, not a screen');
eq(C.readKey({ key: 'q' }, {}), null, 'other keys are left alone');
eq(C.readKey(null, {}), null, 'no event');
eq(C.readKey({ key: 5 }, {}), null, 'a malformed event');
eq(C.readCommand({ cmd: 'light', color: 'red', extra: 1 }), { cmd: 'light', color: 'red' }, 'extra fields dropped');
eq(C.readCommand({ cmd: 'symbol', mode: 'ask3' }), { cmd: 'symbol', mode: 'ask3' }, 'symbol');
eq(C.readCommand({ cmd: 'stopwatch', action: 'add' }), null, 'stopwatch has no add');
for (const c of ['pick', 'groups', 'roll', 'hello']) eq(C.readCommand({ cmd: c }), { cmd: c }, c);
for (const bad of [null, 'pick', [], { cmd: 5 }, { cmd: 'eval' }, { cmd: '__proto__' }]) eq(C.readCommand(bad), null, 'refused: ' + JSON.stringify(bad));

// ── agenda (Path 22 P9) ──────────────────────────────────────────────
{
  const ag = (items) => C.normalizeWidget({ type: 'agenda', x: 0, y: 0, w: 0.3, h: 0.4, data: { items } }).data.items;
  eq(C.defaultData('agenda'), { items: [] }, 'a new agenda is empty');
  eq(ag([{ t: ' Warm-up ', done: true }, { t: '', done: false }, { t: 'Notes' }, 'junk', null]), [{ t: 'Warm-up', done: true }, { t: 'Notes', done: false }], 'agenda items are trimmed, blanks and junk dropped');
  eq(ag(Array.from({ length: 30 }, (_, i) => ({ t: 'Item ' + i }))).length, C.MAX_AGENDA, 'an agenda holds at most MAX_AGENDA lines');
  eq(ag([{ t: 'x'.repeat(500) }])[0].t.length, C.MAX_AGENDA_ITEM, 'a long line is cut');
  eq(ag('nope'), [], 'a non-list reads as empty');
  // WG03: the optional follow tick round-trips and is present only when true
  const agd = (data) => C.normalizeWidget({ type: 'agenda', x: 0, y: 0, w: 0.3, h: 0.4, data }).data;
  eq(agd({ items: [{ t: 'a' }], follow: true }), { items: [{ t: 'a', done: false }], follow: true }, 'an agenda keeps follow:true');
  eq(agd({ items: [{ t: 'a' }], follow: false }), { items: [{ t: 'a', done: false }] }, 'follow:false is not stored');
  eq(agd({ items: [], follow: 'yes' }), { items: [] }, 'only a real true counts as follow');
  eq(agd(agd({ items: [{ t: 'a', done: true }], follow: true })), { items: [{ t: 'a', done: true }], follow: true }, 'follow round-trips through normalize twice');
  eq(C.defaultData('agenda'), { items: [] }, 'a new agenda still has no follow field');
}

// ── pie timer (Path 22 P9) ───────────────────────────────────────────
{
  const pw = (data) => C.normalizeWidget({ type: 'pie', x: 0, y: 0, w: 0.26, h: 0.46, data }).data;
  eq(C.defaultData('pie'), C.defaultData('timer'), 'a new pie timer starts as a 5:00 timer');
  eq(pw({ duration: 90, remaining: 30, endsAt: 0, sound: false, link: { flash: true } }), { duration: 90, endsAt: 0, remaining: 30, sound: false, link: { flash: true, light: '', agenda: false } }, 'a pie timer keeps the timer shape, link included');
  eq(pw({ duration: -5 }).duration, 1, 'its duration is clamped like a timer\'s');
}

// ── sequence timer (Path 22 P9) ──────────────────────────────────────
{
  eq(C.parseSequence('Think 1:00, Pair 2:00, Share 3:00'), { steps: [{ label: 'Think', sec: 60 }, { label: 'Pair', sec: 120 }, { label: 'Share', sec: 180 }], error: '' }, 'the classic think/pair/share parses');
  eq(C.parseSequence('Quick write 90s\nTalk it over 2 -> Report back 1:30').steps, [{ label: 'Quick write', sec: 90 }, { label: 'Talk it over', sec: 120 }, { label: 'Report back', sec: 90 }], 'names may hold spaces; commas, new lines and arrows all split');
  ok(C.parseSequence('Think').error.includes('Step 1'), 'a part with no time is refused, naming the step');
  ok(C.parseSequence('Think 1:00, Pair soon').error.includes('Step 2'), 'a bad time is refused, naming the step');
  ok(C.parseSequence('').steps.length === 0 && C.parseSequence('').error !== '', 'an empty box is refused');
  ok(C.parseSequence(Array.from({ length: 9 }, (_, i) => 'S' + i + ' 1:00').join(', ')).error.includes('at most'), 'nine steps is too many');
  eq(C.formatSequence([{ label: 'Think', sec: 60 }, { label: 'Pair', sec: 125 }]), 'Think 1:00, Pair 2:05', 'steps print back in the form they are typed');
  const sq = (data) => C.normalizeWidget({ type: 'sequence', x: 0, y: 0, w: 0.34, h: 0.42, data }).data;
  eq(sq({}).steps.map((x) => x.label), ['Think', 'Pair', 'Share'], 'a new sequence is think / pair / share');
  eq(sq({ steps: [{ label: 'A', sec: 30 }, { label: '', sec: 5 }, { label: 'B', sec: 0 }, 7], i: 9 }), { steps: [{ label: 'A', sec: 30 }], i: 0, endsAt: 0, remaining: 30 }, 'bad steps are dropped and the position is clamped');
  eq(sq({ steps: [{ label: 'A', sec: 30 }, { label: 'B', sec: 40 }], i: 1, remaining: 12, link: { flash: true } }).i, 1, 'a position inside the list is kept');
  ok('link' in sq({ link: { flash: true } }) && !('link' in sq({})), 'a sequence has a link only once one is on');
}

// ── countdown to the bell (Path 22 P9) ───────────────────────────────
{
  const bell = C.readPeriods({ periods: [
    { id: 'p1', label: 'Period 1', start: '09:30', end: '10:20' },
    { id: 'p2', label: 'Period 2', start: '10:25', end: '11:15' }] });
  eq(C.untilBell(bell, 10 * 60), { kind: 'ends', label: 'Period 1', secs: 20 * 60 }, 'inside a period: time until it ends');
  eq(C.untilBell(bell, 10 * 60 + 20.5), { kind: 'starts', label: 'Period 2', secs: 270 }, 'between periods: time until the next starts');
  eq(C.untilBell(bell, 9 * 60), { kind: 'starts', label: 'Period 1', secs: 30 * 60 }, 'before the first: time until it starts');
  eq(C.untilBell(bell, 11 * 60 + 15), { kind: 'none', label: '', secs: 0 }, 'at the last end: no more bells (end is outside the period)');
  eq(C.untilBell(bell, 9 * 60 + 30), { kind: 'ends', label: 'Period 1', secs: 50 * 60 }, 'at a start: that period is on');
  eq(C.untilBell(bell, 10 * 60 + 19 + 59.9 / 60).secs, 1, 'seconds round up, so it never reads 0:00 with time left');
  eq(C.untilBell([], 600), { kind: 'none', label: '', secs: 0 }, 'no schedule: none');
  eq(C.untilBell(null, 600).kind, 'none', 'a missing list is none, not a crash');
  eq(C.defaultData('bell'), {}, 'the bell widget saves nothing');
}

// ── team scoreboard (Path 22 P9) ─────────────────────────────────────
{
  const sc = (data) => C.normalizeWidget({ type: 'score', x: 0, y: 0, w: 0.4, h: 0.4, data }).data.teams;
  eq(sc({}).map((t) => t.name), ['Team 1', 'Team 2', 'Team 3', 'Team 4'], 'a new scoreboard has four teams at zero');
  eq(sc({ teams: [{ name: ' Table A ', score: 3.6 }, { name: '', score: -2 }, { score: 'x' }, 'junk'] }), [{ name: 'Table A', score: 4 }, { name: 'Team 2', score: -2 }, { name: 'Team 3', score: 0 }], 'names are trimmed, blanks named, scores whole numbers, junk dropped');
  eq(sc({ teams: [{ name: 'A', score: 99999 }, { name: 'B', score: -99999 }] }).map((t) => t.score), [C.MAX_SCORE, -C.MAX_SCORE], 'scores are clamped');
  eq(sc({ teams: Array.from({ length: 20 }, (_, i) => ({ name: 'T' + i })) }).length, C.MAX_TEAMS, 'at most eight teams');
  eq(sc({ teams: [] }), [], 'no teams is a state a teacher can leave it in');
  eq(sc({ teams: 'x' }).length, 4, 'a non-list falls back to the starting four');
}

// ── class goal / marble jar (G08) ────────────────────────────────────
{
  const jar = (data) => C.normalizeWidget({ type: 'jar', x: 0, y: 0, w: 0.28, h: 0.46, data }).data;
  ok(C.TYPES.includes('jar'), 'the jar is a widget type');
  eq(C.DEFAULT_SIZE.jar, { w: 0.28, h: 0.46 }, 'its default size');
  eq(C.defaultData('jar'), { label: 'Class goal', goal: 50, count: 0, marks: [] }, 'a new jar: Class goal, 0 of 50, no milestones');
  eq(jar({}), C.defaultData('jar'), 'an empty record normalizes to the default');
  eq(jar({ label: '  Kindness jar ', goal: 30.4, count: 12.6, marks: [] }), { label: 'Kindness jar', goal: 30, count: 13, marks: [] }, 'label trimmed, numbers made whole');
  eq(jar({ label: 'x'.repeat(200) }).label.length, 60, 'the label stops at 60 characters');
  eq(jar({ label: '   ' }).label, 'Class goal', 'a blank label is named again');
  eq([jar({ goal: 0 }).goal, jar({ goal: 5000 }).goal, jar({ goal: -3 }).goal, jar({ goal: 'ten' }).goal, jar({ goal: NaN }).goal], [1, C.MAX_GOAL, 1, 50, 50], 'the goal is held to 1..999, junk is the default');
  eq([jar({ count: -4 }).count, jar({ count: 123456 }).count, jar({ count: '7' }).count, jar({ goal: 10, count: 25 }).count], [0, C.MAX_JAR, 0, 25], 'the count is 0..9999 and may pass the goal');
  eq(jar({ goal: 50, marks: [{ at: 25, t: 'Pick a game' }, { at: 10, t: 'Extra recess' }, { at: 10, t: 'Second ten' }, { at: 0, t: 'zero' }, { at: 51, t: 'past' }, { at: 'x', t: 'bad' }, 'junk', null, { at: 50, t: 'Pizza party' }] }).marks,
    [{ at: 10, t: 'Extra recess' }, { at: 25, t: 'Pick a game' }, { at: 50, t: 'Pizza party' }], 'milestones: sorted, one per number (the first kept), out-of-range and junk dropped');
  eq(jar({ goal: 100, marks: Array.from({ length: 9 }, (_, i) => ({ at: (i + 1) * 10, t: 'M' + i })) }).marks.length, C.MAX_MARKS, 'at most five milestones');
  eq(jar({ goal: 20, marks: [{ at: 5, t: 'y'.repeat(100) }] }).marks[0].t.length, C.MAX_MARK_LABEL, 'a milestone label stops at 40 characters');
  eq(jar({ goal: 20, marks: [{ at: 5.4 }] }).marks, [{ at: 5, t: '' }], 'a milestone with no label is kept, unnamed');
  eq(jar({ goal: 20, marks: 'not a list' }).marks, [], 'a non-list is no milestones');
  eq(Object.keys(jar({ goal: 20, extra: '<img src=x onerror=alert(1)>', __proto__: { polluted: 1 } })).sort(), ['count', 'goal', 'label', 'marks'], 'only the four fields are kept');
  // the typed list
  const typed = '10 Extra recess\n25 Pick a game\n\n50 Pizza party';
  const pm = C.parseMarks(typed, 50);
  eq(pm, { marks: [{ at: 10, t: 'Extra recess' }, { at: 25, t: 'Pick a game' }, { at: 50, t: 'Pizza party' }], error: '' }, 'typed milestones parse, blank lines skipped');
  eq(C.formatMarks(pm.marks), '10 Extra recess\n25 Pick a game\n50 Pizza party', 'and format back one per line');
  eq(C.parseMarks(C.formatMarks(pm.marks), 50).marks, pm.marks, 'the round trip is exact');
  eq(C.parseMarks('  30   Movie day  \n5', 50).marks, [{ at: 5, t: '' }, { at: 30, t: 'Movie day' }], 'spaces trimmed, a bare number is an unnamed milestone, sorted');
  eq(C.formatMarks([{ at: 5, t: '' }]), '5', 'an unnamed milestone formats as its number');
  ok(C.parseMarks('Extra recess 10', 50).error.includes('Line 1'), 'a line that does not start with a number is refused, naming it');
  ok(C.parseMarks('10 A\n60 B', 50).error.includes('Line 2'), 'a number past the goal is refused, naming the line');
  ok(C.parseMarks('0 Nothing', 50).error !== '', 'zero is refused');
  ok(C.parseMarks('10 A\n10 B', 50).error.includes('already'), 'a repeated number is refused');
  ok(C.parseMarks('1 a\n2 b\n3 c\n4 d\n5 e\n6 f', 50).error.includes('at most'), 'a sixth milestone is refused');
  eq(C.parseMarks('1 a\n2 b\n3 c\n4 d\n5 e', 50).marks.length, 5, 'five is allowed');
  eq(C.parseMarks('', 50), { marks: [], error: '' }, 'an empty box clears the milestones');
  eq(C.parseMarks(null, 50), { marks: [], error: '' }, 'a non-string is no milestones, not a crash');
  ok(C.parseMarks('-5 Minus', 50).error !== '' && C.parseMarks('5.5 Half', 50).error !== '', 'negative and fractional numbers are refused');
  eq(C.parseMarks('10 ' + 'z'.repeat(80), 50).marks[0].t.length, C.MAX_MARK_LABEL, 'a long typed label is cut to 40');
  eq(C.parseMarks('10 <b>x</b>', 50).marks[0].t, '<b>x</b>', 'markup in a label is kept as text (the page writes it with textContent)');
  eq(C.normalizeWidget({ type: 'jar', data: { goal: 50, marks: C.parseMarks(typed, 50).marks } }).data.marks.length, 3, 'parsed milestones survive normalizing');
}

// ── spinner wheel (Path 22 P9) ───────────────────────────────────────
{
  const wh = (data) => C.normalizeWidget({ type: 'wheel', x: 0, y: 0, w: 0.34, h: 0.5, data }).data.items;
  eq(wh({}).length, 4, 'a new wheel has four choices');
  eq(wh({ items: [' A ', '', 'B', 5, null] }), ['A', 'B'], 'entries are trimmed and blanks dropped');
  eq(wh({ items: Array.from({ length: 40 }, (_, i) => 'x' + i) }).length, C.MAX_WHEEL, 'at most 24 segments');
  eq(wh({ items: [] }), [], 'an empty list is allowed (the wheel then says so)');
  eq(wh({ items: 'nope' }).length, 4, 'a non-list falls back to the starting four');
  // spinTo: always forward, always inside the chosen segment, for every n and many draws
  let bad = 0, back = 0, edge = 0, seed = 12345;
  const rng = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x80000000; };
  for (let n = 1; n <= C.MAX_WHEEL; n++) {
    let cur = 0;
    for (let k = 0; k < 200; k++) {
      const r = C.spinTo(n, cur, rng, 5);
      if (C.wheelAt(n, r.angle) !== r.index) bad++;
      if (r.angle < cur + 5 * 360) back++;
      const seg = 360 / n, frac = ((((-r.angle) % 360) + 360) % 360) / seg - r.index;
      if (frac < 0.09 || frac > 0.91) edge++;
      cur = r.angle;
    }
  }
  eq([bad, back, edge], [0, 0, 0], 'across 24 wheel sizes x 200 spins: the stop is always in the chosen segment, off its edges, and at least five turns on');
  const pick = new Set();
  for (let k = 0; k < 400; k++) pick.add(C.spinTo(6, 0, rng).index);
  eq(pick.size, 6, 'every one of six segments gets picked in 400 spins');
  eq(C.spinTo(1, 0, () => 0.5).index, 0, 'a one-segment wheel picks it');
  eq(C.spinTo(4, 0, () => 0.9999).index, 3, 'a draw just under one picks the last segment, not past it');
}

// ── the wheel's ready-made lists (G10) ───────────────────────────────
{
  const L = C.wheelLists();
  const need = { 'brain-breaks': 24, 'would-you-rather': 24, 'partner-talk': 20 };
  eq(L.map((l) => l.id), Object.keys(need), 'the lists offered, in order: brain breaks, would you rather, partner talk starters');
  eq(new Set(L.map((l) => l.id)).size, L.length, 'list ids are unique');
  ok(L.every((l) => typeof l.title === 'string' && l.title.trim()), 'every list has a title');
  for (const l of L) {
    eq(l.items.length, need[l.id], `${l.id}: exactly ${need[l.id]} items`);
    ok(l.items.length <= C.MAX_WHEEL, `${l.id}: no more than the wheel holds`);
    eq(l.items.filter((t) => typeof t !== 'string' || !t.trim() || t !== t.trim()), [], `${l.id}: no empty or untrimmed item`);
    eq(l.items.filter((t) => t.length > C.MAX_WHEEL_ITEM), [], `${l.id}: every item within ${C.MAX_WHEEL_ITEM} characters`);
    const lower = l.items.map((t) => t.toLowerCase());
    eq(lower.filter((t, i) => lower.indexOf(t) !== i), [], `${l.id}: no repeats, case-insensitively`);
    const head = lower.map((t) => t.slice(0, 15));
    eq(head.filter((t, i) => head.indexOf(t) !== i), [], `${l.id}: the first 15 characters (what the wheel shows) differ`);
    const w = C.normalizeWidget({ type: 'wheel', x: 0, y: 0, w: 0.34, h: 0.5, data: { items: l.items } }).data.items;
    eq(w, l.items, `${l.id}: the list survives the wheel's own normalizer unchanged`);
  }
  eq(L.find((l) => l.id === 'would-you-rather').items.filter((t) => !/^\S.* or .+\?$/.test(t)), [], 'every "would you rather" item reads "A or B?"');
  L[0].items.length = 0;
  eq(C.wheelLists()[0].items.length, 24, 'wheelLists() hands out copies: changing one leaves the lists alone');
}

// ── P11: snap, minimize, colour, the page-wide switches ──────────────
{
  const st = C.SNAP_STEP;
  const onGrid = (v) => Math.abs(v / st - Math.round(v / st)) < 1e-6;
  const mv = C.snapRect({ x: 0.113, y: 0.287, w: 0.3, h: 0.2 }, 'move');
  ok(onGrid(mv.x) && onGrid(mv.y) && mv.w === 0.3 && mv.h === 0.2, 'a snapped move puts the top-left on the grid and keeps the size');
  const rz = C.snapRect({ x: 0.1, y: 0.1, w: 0.313, h: 0.207 }, 'resize');
  ok(onGrid(rz.x + rz.w) && onGrid(rz.y + rz.h) && rz.x === 0.1 && rz.y === 0.1, 'a snapped resize puts the far corner on the grid and leaves the near one');
  const tiny = C.snapRect({ x: 0.5, y: 0.5, w: 0.081, h: 0.081 }, 'resize');
  ok(tiny.w >= C.MIN_W - 1e-9 && tiny.h >= C.MIN_H - 1e-9, 'a snapped resize never goes under the minimum size');
  const edge = C.snapRect({ x: 0.99, y: 0.99, w: 0.3, h: 0.3 }, 'move');
  ok(edge.x + edge.w <= 1 + 1e-9 && edge.y + edge.h <= 1 + 1e-9, 'a snapped move stays on the board');
  eq(C.snapRect({ x: NaN, y: 'a' }, 'move'), { x: 0, y: 0, w: 0.25, h: 0.25 }, 'garbage snaps to the default rect');
  eq(C.snapRect({ x: 0.1, y: 0.1, w: 0.3, h: 0.3 }, 'move', 0.1).x, 0.1, 'a step can be passed');

  const bare = C.normalizeWidget({ id: 'p', type: 'text', x: 0.1, y: 0.1, w: 0.3, h: 0.3, z: 1 });
  ok(!('min' in bare) && !('color' in bare), 'a widget that never used the comforts has neither field');
  const dressed = C.normalizeWidget({ id: 'q', type: 'text', x: 0.1, y: 0.1, w: 0.3, h: 0.3, z: 1, min: true, color: 'warm' });
  ok(dressed.min === true && dressed.color === 'warm', 'minimized and colour are kept');
  const odd = C.normalizeWidget({ id: 'r', type: 'text', min: 'yes', color: 'url(x)' });
  ok(!('min' in odd) && !('color' in odd), 'a bad flag or colour is dropped, not kept as a string');
  C.COLORS.forEach((c) => ok(C.normalizeWidget({ type: 'text', color: c }).color === c, `colour ${c} is accepted`));

  // An old board (written before P11) opens exactly as before.
  const oldBoard = { current: 's1', follow: false, screens: [{ id: 's1', name: 'Old', bg: 'dots', bgImage: '', period: '', widgets: [
    { id: 'a', type: 'timer', x: 0.1, y: 0.1, w: 0.26, h: 0.34, z: 1, data: { duration: 300, endsAt: 0, remaining: 300, sound: true } }] }] };
  eq(C.normalizeState(JSON.parse(JSON.stringify(oldBoard))), oldBoard, 'a board saved before P11 opens unchanged, with no new field added');
  const on = C.normalizeState({ screens: [], snap: true, projector: true });
  ok(on.snap === true && on.projector === true, 'snap and the projector theme are kept when on');
  const off = C.normalizeState({ screens: [], snap: 'true', projector: 1 });
  ok(!('snap' in off) && !('projector' in off), 'a non-boolean switch is dropped');
  const rt = C.readImport(C.exportScreen(C.normalizeState({ screens: [{ id: 's', name: 'X', widgets: [{ id: 'a', type: 'text', min: true, color: 'blue' }] }] }).screens[0], {}));
  ok(rt.screen.widgets[0].min === true && rt.screen.widgets[0].color === 'blue', 'minimized and colour survive an export and import');
}

// ── P12: another site tool in a frame ────────────────────────────────
{
  eq(C.FRAME_TOOLS.map((t) => t.id), ['024', '055', '066', '067', '080', '081', '092', '094', '095', '096', '097', '098', '099', '100', '101', '102', '103', '104', '105', '106', '107', '110', '111', '112', '113', '114', '115', '118', '120', '121', '122', '125', '126', '127', '128', '129', '130', '131', '132', '133', '135', '136', '137', '138', '139', '140', '141', '142', '143', '144', '145', '146', '147', '148', '149', '150', '151', '152', '155', '156', '157', '158', '159', '160', '161', '162', '163', '164'], 'sixty-eight tools can be framed (G11, 107 since G28, 110 since M26, 106-149 since WF04, 092 since WE21, 096 and 115 since WH24, 155-160 since AI-481, 150-152, 161 and 162 since AI-486, 163 and 164 since AI-502), in id order');
  C.FRAME_TOOLS.forEach((t) => ok(/^\d{3}-[\w-]+\.html$/.test(t.file) && !/[/:\\]/.test(t.file), `${t.id}'s file is a bare file name in Tools/ (${t.file})`));
  eq(C.frameTool('024').file, '024-number-talks-board.html', 'a known id gives its file');
  eq(C.frameTool('https://evil.example/'), null, 'a URL is not an id');
  eq(C.frameTool('001'), null, 'a tool that is not on the list gives null');
  eq(C.frameTool('__proto__'), null, 'and so does a name from Object.prototype');
  eq(C.defaultData('frame'), { tool: '' }, 'a new frame has no tool chosen');
  const bad = ['https://evil.example', '//evil.example', 'javascript:alert(1)', '../index.html', '001', 5, null, {}, ['024']];
  bad.forEach((v) => eq(C.normalizeWidget({ type: 'frame', data: { tool: v } }).data, { tool: '' }, `a saved tool of ${JSON.stringify(v)} becomes "choose one"`));
  eq(C.normalizeWidget({ type: 'frame', data: { tool: '080', src: 'https://evil.example', url: 'x' } }).data, { tool: '080' }, 'a good id is kept and nothing else is');
  const two = C.normalizeState({ screens: [{ id: 's', widgets: [
    { id: 'a', type: 'frame', data: { tool: '024' } }, { id: 'b', type: 'frame', data: { tool: '024' } }, { id: 'c', type: 'frame', data: { tool: '080' } }] }] });
  eq(two.screens[0].widgets.map((w) => w.data.tool), ['024', '', '080'], 'two frames of one tool on a screen: the second must choose again');
  const dup = C.readImport(C.exportScreen(two.screens[0], {}));
  eq(dup.screen.widgets.map((w) => w.data.tool), ['024', '', '080'], 'and an imported file is held to the same list');
}

// ── teacher-entered poll / four corners (G09) ─────────────────────────
{
  const poll = (data) => C.normalizeWidget({ type: 'poll', x: 0, y: 0, w: 0.4, h: 0.44, data }).data;
  ok(C.TYPES.includes('poll'), 'the poll is a widget type');
  eq(C.DEFAULT_SIZE.poll, { w: 0.40, h: 0.44 }, 'its default size');
  eq(C.defaultData('poll'), { q: '', opts: [{ t: 'Agree', n: 0 }, { t: 'Disagree', n: 0 }] }, 'a new poll: no question, Agree and Disagree at 0');
  eq(poll({}), C.defaultData('poll'), 'an empty record normalizes to the default');
  eq(poll({ q: 'q'.repeat(300) }).q.length, C.MAX_POLL_Q, 'the question stops at 120 characters');
  eq(poll({ q: 5 }).q, '', 'a non-string question is blank');
  eq(poll({ opts: [{ t: '  Yes ', n: 3.6 }, { t: 'No', n: -2 }, { t: 'Maybe', n: 5000 }, { t: 'Huh', n: '4' }] }).opts,
    [{ t: 'Yes', n: 4 }, { t: 'No', n: 0 }, { t: 'Maybe', n: C.MAX_POLL_N }, { t: 'Huh', n: 0 }], 'labels trimmed; counts whole, 0..999, junk is 0');
  eq(poll({ opts: [{ t: 'z'.repeat(80), n: 1 }, { t: 'B', n: 0 }] }).opts[0].t.length, C.MAX_POLL_OPT, 'an option label stops at 30 characters');
  eq(poll({ opts: Array.from({ length: 9 }, (_, i) => ({ t: 'O' + i, n: i })) }).opts.length, C.MAX_POLL, 'at most six options');
  eq(poll({ opts: [{ t: 'A', n: 1 }, 'junk', null, { n: 4 }, { t: '   ', n: 2 }, { t: 7, n: 1 }, ['x'], { t: 'B', n: 2 }] }).opts,
    [{ t: 'A', n: 1 }, { t: 'B', n: 2 }], 'malformed options are dropped');
  eq(poll({ opts: [{ t: 'Only one', n: 5 }] }).opts, C.defaultData('poll').opts, 'fewer than two options restores the default');
  eq(poll({ opts: 'not a list' }).opts, C.defaultData('poll').opts, 'a non-list restores the default');
  eq(Object.keys(poll({ q: 'x', voters: ['Ana'], extra: '<img src=x onerror=alert(1)>' })).sort(), ['opts', 'q'], 'only the question and the options are kept');
  eq(Object.keys(poll({ opts: [{ t: 'A', n: 1, who: 'Ana' }, { t: 'B', n: 0 }] }).opts[0]).sort(), ['n', 't'], 'an option keeps only its label and count');

  eq(C.POLL_PRESETS.map((p) => p.title), ['Four corners', 'Yes / No', 'A B C D'], 'three presets');
  eq(C.pollPreset('corners'), ['Strongly agree', 'Agree', 'Disagree', 'Strongly disagree'].map((t) => ({ t, n: 0 })), 'Four corners: four options at 0');
  eq(C.pollPreset('nope'), null, 'an unknown preset is null');
  eq(C.pollPreset('__proto__'), null, 'and so is a name from Object.prototype');
  C.POLL_PRESETS[0].opts.push('mutated');
  eq(C.pollPreset('corners').length, 4, 'the exported list is a copy');
  C.POLL_PRESETS.forEach((p) => eq(poll({ opts: C.pollPreset(p.id) }).opts, C.pollPreset(p.id), `the ${p.title} preset survives normalizing`));

  const sh = (ns) => C.pollShares(ns.map((n, i) => ({ t: 'o' + i, n })));
  eq(sh([0, 0, 0, 0]), { total: 0, shares: [0, 0, 0, 0].map(() => ({ frac: 0, pct: 0 })) }, 'a total of 0 draws nothing, with no NaN');
  eq(sh([3, 1, 0, 0]).shares.map((s) => s.frac), [0.75, 0.25, 0, 0], '3, 1, 0, 0 is 75%, 25%, 0, 0 of the bar');
  eq(sh([3, 1, 0, 0]).shares.map((s) => s.pct), [75, 25, 0, 0], 'and the percents say so');
  eq(sh([1, 1, 1]).shares.map((s) => s.pct), [34, 33, 33], 'thirds add up to 100');
  for (const ns of [[1, 1, 1], [2, 2, 2, 1, 1, 1], [7, 3, 5, 9, 11, 2], [1, 0, 0, 0, 0, 998], [5, 5]]) {
    const r = sh(ns);
    eq(r.shares.reduce((a, s) => a + s.pct, 0), 100, `percents of ${ns.join(', ')} add to 100`);
    eq(r.total, ns.reduce((a, b) => a + b, 0), `the total of ${ns.join(', ')}`);
  }
  eq(C.pollShares(null), { total: 0, shares: [] }, 'no list is no shares');
}

// ── coin flip (G07) ──────────────────────────────────────────────────
{
  const coin = (data) => C.normalizeWidget({ type: 'coin', x: 0, y: 0, w: 0.22, h: 0.3, data }).data;
  ok(C.TYPES.includes('coin'), 'the coin is a widget type');
  eq(C.DEFAULT_SIZE.coin, { w: 0.22, h: 0.30 }, 'its default size');
  eq(C.defaultData('coin'), { side: 'heads', heads: 0, tails: 0 }, 'a new coin: heads, an empty tally');
  eq(coin({}), C.defaultData('coin'), 'an empty record normalizes to the default');
  eq(coin({ side: 'tails', heads: 3, tails: 2 }), { side: 'tails', heads: 3, tails: 2 }, 'a good record is kept');
  eq([coin({ side: 'edge' }).side, coin({ side: 'TAILS' }).side, coin({ side: 1 }).side], ['heads', 'heads', 'heads'], 'a side is heads or tails, anything else heads');
  eq([coin({ heads: -4 }).heads, coin({ heads: 123456 }).heads, coin({ heads: '7' }).heads, coin({ heads: 2.6 }).heads, coin({ tails: NaN }).tails, coin({ tails: Infinity }).tails],
    [0, C.MAX_TALLY, 0, 3, 0, 0], 'a tally is a whole number 0..9999, junk is 0');
  eq(C.MAX_TALLY, 9999, 'the tally cap');
  eq(Object.keys(coin({ side: 'tails', extra: '<img src=x onerror=alert(1)>', names: ['Ana'] })).sort(), ['heads', 'side', 'tails'], 'only the three fields are kept');
}

// ── stations (WG11) ──────────────────────────────────────────────────
{
  const stn = (data) => C.normalizeWidget({ type: 'stations', x: 0, y: 0, w: 0.56, h: 0.5, data }).data;
  ok(C.TYPES.includes('stations'), 'stations is a widget type');
  eq(C.DEFAULT_SIZE.stations, { w: 0.56, h: 0.5 }, 'its default size');
  eq(C.defaultData('stations'), { stations: ['Station 1', 'Station 2', 'Station 3', 'Station 4'], groups: [], source: 'typed', minutes: 5, seconds: 0, rotation: { count: 0, running: false, paused: false, endAt: null, remainingMs: null } }, 'a new one: four stations, no groups, 5:00, count 0');
  eq(stn({}), C.defaultData('stations'), 'an empty record normalizes to the default');
  eq(stn(C.defaultData('stations')), C.defaultData('stations'), 'the default is stable');
  eq(stn({ stations: ['Only one'] }).stations, C.defaultData('stations').stations, 'fewer than two stations: the default four');
  eq(stn({ stations: ['A', 'B'] }).stations, ['A', 'B'], 'two stations are kept');
  eq(stn({ stations: Array.from({ length: 12 }, (_, i) => 'S' + i) }).stations.length, 8, 'at most eight stations');
  eq(stn({ stations: ['  A  ', '', 'x'.repeat(80)] }).stations, ['A', 'Station 2', 'x'.repeat(30)], 'trimmed; a blank is "Station N"; 30 characters each');
  eq(stn({ stations: ['A', 7, null, 'B'] }).stations, ['A', 'B'], 'non-strings are dropped');
  eq(stn({ groups: ['Red', ' ', 'Blue', 'y'.repeat(60), 3] }).groups, ['Red', 'Blue', 'y'.repeat(30)], 'groups are labels: blanks and junk dropped, 30 characters');
  eq(stn({ groups: Array.from({ length: 20 }, (_, i) => 'G' + i) }).groups.length, 8, 'at most eight groups');
  eq(stn({ groups: [{ label: 'Red', members: ['Ana'] }] }).groups, [], 'a group record with members is not a label and is dropped');
  eq([stn({ source: 'screen' }).source, stn({ source: 'x' }).source], ['screen', 'typed'], 'source is screen or typed');
  eq([stn({ minutes: 3, seconds: 30 }).minutes, stn({ minutes: 3, seconds: 30 }).seconds], [3, 30], 'a rotation length is kept');
  eq([stn({ minutes: 999, seconds: 99 }).minutes, stn({ minutes: 999, seconds: 99 }).seconds], [120, 59], 'clamped to 120 minutes and 59 seconds');
  eq([stn({ minutes: 0, seconds: 0 }).minutes, stn({ minutes: 0, seconds: 0 }).seconds], [5, 0], 'a zero length is the default 5:00');
  eq([stn({ minutes: 0, seconds: 45 }).minutes, stn({ minutes: 0, seconds: 45 }).seconds], [0, 45], '0:45 is allowed');
  eq(stn({ minutes: 'x', seconds: NaN }).minutes, 5, 'junk numbers fall back');
  const rot = (r, extra) => stn(Object.assign({ minutes: 5, seconds: 0, rotation: r }, extra)).rotation;
  eq(rot({ count: 2.6 }).count, 3, 'count is rounded');
  eq(rot({ count: -4 }).count, 0, 'a negative count is 0');
  eq(rot({ count: 'x' }).count, 0, 'a junk count is 0');
  eq(rot({ count: 1, running: true, endAt: 5000 }), { count: 1, running: true, paused: false, endAt: 5000, remainingMs: null }, 'a running clock keeps its endAt');
  eq(rot({ running: true }), { count: 0, running: false, paused: false, endAt: null, remainingMs: null }, 'running with no endAt is stopped');
  eq(rot({ running: true, endAt: 'x' }).running, false, 'running with a junk endAt is stopped');
  eq(rot({ running: true, paused: true, endAt: 5000, remainingMs: 100 }), { count: 0, running: true, paused: false, endAt: 5000, remainingMs: null }, 'running and paused together: running wins');
  eq(rot({ paused: true, remainingMs: 90000 }), { count: 0, running: false, paused: true, endAt: null, remainingMs: 90000 }, 'a paused clock keeps its time left');
  eq(rot({ paused: true, remainingMs: 9e9 }).remainingMs, 300000, 'time left is capped at one rotation');
  eq(rot({ paused: true }).paused, false, 'paused with no time left is stopped');
  eq(rot({ paused: true, remainingMs: -5 }).paused, false, 'a negative time left is dropped');
  eq(rot({ endAt: 9999, remainingMs: 5 }), { count: 0, running: false, paused: false, endAt: null, remainingMs: null }, 'stray endAt / remainingMs on a stopped clock are cleared');
  eq(rot('junk'), C.defaultData('stations').rotation, 'a junk rotation is the default');
  eq(Object.keys(stn({ extra: '<img src=x onerror=alert(1)>', members: ['Ana'] })).sort(), ['groups', 'minutes', 'rotation', 'seconds', 'source', 'stations'], 'only the six fields are kept');
}

// ── days until (G07) ─────────────────────────────────────────────────
{
  const until = (data) => C.normalizeWidget({ type: 'until', x: 0, y: 0, w: 0.26, h: 0.28, data }).data;
  ok(C.TYPES.includes('until'), 'days until is a widget type');
  eq(C.DEFAULT_SIZE.until, { w: 0.26, h: 0.28 }, 'its default size');
  eq(C.defaultData('until'), { label: 'Days until…', date: '' }, 'a new one: "Days until…", no date');
  eq(until({}), C.defaultData('until'), 'an empty record normalizes to the default');
  eq(until({ label: 'Spring concert', date: '2027-04-10' }), { label: 'Spring concert', date: '2027-04-10' }, 'a good record is kept');
  eq(until({ label: 'x'.repeat(200) }).label.length, 60, 'the label stops at 60 characters');
  for (const bad of ['2026-02-30', '2026-13-01', '2026-00-10', '2026-4-1', '04/10/2026', '2026-04-10T00:00', ' 2026-04-10', '0000-01-01', '0099-01-01', 20260410, null, {}]) {
    eq(until({ date: bad }).date, '', `a bad date (${JSON.stringify(bad)}) is dropped`);
  }
  eq(until({ date: '2028-02-29' }).date, '2028-02-29', 'a leap day in a leap year is kept');
  eq(Object.keys(until({ label: 'a', date: '', extra: '<img src=x onerror=alert(1)>' })).sort(), ['date', 'label'], 'only the two fields are kept');

  eq([C.isIsoDate('2026-03-10'), C.isIsoDate('2026-02-29'), C.isIsoDate('')], [true, false, false], 'isIsoDate');
  eq(C.daysBetween('2026-03-10', '2026-03-11'), 1, 'tomorrow is 1');
  eq(C.daysBetween('2026-03-10', '2026-03-10'), 0, 'today is 0');
  eq(C.daysBetween('2026-03-10', '2026-03-07'), -3, 'three days back is -3');
  eq(C.daysBetween('2026-03-01', '2026-03-31'), 30, 'across the March clock change: whole days');
  eq(C.daysBetween('2026-10-31', '2026-11-02'), 2, 'across the November clock change: whole days');
  eq(C.daysBetween('2027-12-31', '2028-03-01'), 61, 'across a leap February');
  eq(C.daysBetween('2026-03-10', 'nope'), null, 'a bad date is null');

  eq(C.untilWords(null), { big: '–', words: 'Choose a date', said: 'No date chosen' }, 'no date asks for one');
  eq(C.untilWords(0).big, 'Today', 'today');
  eq(C.untilWords(1), { big: 'Tomorrow', words: '', said: 'Tomorrow' }, 'tomorrow says Tomorrow, as today says Today');
  eq([C.untilWords(31).big, C.untilWords(31).words], ['31', 'days to go'], 'days to go');
  eq([C.untilWords(-1).big, C.untilWords(-1).words], ['1', 'day ago'], 'one day ago');
  eq([C.untilWords(-3).big, C.untilWords(-3).words, C.untilWords(-3).said], ['3', 'days ago', '3 days ago'], 'days ago');

  const weekdays = (iso) => { const d = new Date(iso + 'T12:00:00Z').getUTCDay(); return d !== 0 && d !== 6; };
  eq(C.countSchoolDays('2026-03-09', '2026-03-16', weekdays), 5, 'a Monday to the next Monday is 5 weekdays (the day itself not counted)');
  eq(C.countSchoolDays('2026-03-10', '2026-03-11', weekdays), 1, 'tomorrow is 1 school day (today counted)');
  eq(C.countSchoolDays('2026-03-10', '2026-03-10', weekdays), null, 'today has no count');
  eq(C.countSchoolDays('2026-03-10', '2026-03-01', weekdays), null, 'the past has no count');
  eq(C.daysBetween('2026-01-01', '2027-02-05'), 400, '(1 Jan 2026 to 5 Feb 2027 is 400 days)');
  eq(C.countSchoolDays('2026-01-01', '2027-02-06', weekdays), null, 'more than 400 days ahead has no count');
  ok(C.countSchoolDays('2026-01-01', '2027-02-05', weekdays) !== null, 'exactly 400 days ahead is counted');
  let calls = 0;
  C.countSchoolDays('2026-01-01', '2027-02-05', () => { calls++; return true; });
  eq(calls, 400, 'the loop looks at no more than 400 days');
  eq(C.countSchoolDays('2026-03-10', '2026-03-20', 'not a function'), null, 'no rule, no count');
}

/* ── groups sent from 002 (G12) ─────────────────────────────────────── */
{
  const G = [{ label: 'Red', members: ['Ada Quill', '  ', 'Bram Sorrel'] }, { label: '', members: ['Cleo Varga'] }, { label: 'Empty', members: [] }];
  const r = C.fromGroups({ v: 1, name: 'Period 3', groups: G });
  ok(!r.error && r.screen, 'fromGroups: a good payload makes a screen');
  eq(r.screen.name, 'Period 3 (groups)', 'fromGroups: the screen is "<name> (groups)"');
  eq(r.screen.widgets.map(w => w.type), ['groups', 'score'], 'fromGroups: a group display and a scoreboard');
  eq(r.screen.widgets[0].data.fixed, [{ label: 'Red', members: ['Ada Quill', 'Bram Sorrel'] }, { label: '', members: ['Cleo Varga'] }],
    'fromGroups: exactly the groups, a blank name and an empty group dropped');
  eq(r.screen.widgets[1].data.teams, [{ name: 'Red', score: 0 }, { name: 'Group 2', score: 0 }], 'fromGroups: one team per group, a blank label as "Group N"');
  eq(r.notes, [], 'fromGroups: no note under 8 groups');
  eq(C.normalizeWidget(JSON.parse(JSON.stringify(r.screen.widgets[0]))), r.screen.widgets[0], 'fromGroups: the group display survives a save and load');

  const nine = Array.from({ length: 9 }, (_, i) => ({ label: 'T' + (i + 1), members: ['P' + i] }));
  const r9 = C.fromGroups({ v: 1, name: 'Big', groups: nine });
  eq(r9.screen.widgets[0].data.fixed.length, 9, 'fromGroups: nine groups all shown');
  eq(r9.screen.widgets[1].data.teams.map(t => t.name), nine.slice(0, 8).map(g => g.label), 'fromGroups: the scoreboard takes the first 8');
  eq(r9.notes, ['Showing 8 of 9 groups on the scoreboard.'], 'fromGroups: and says so');

  ok(C.fromGroups({ v: 1, groups: Array.from({ length: C.MAX_FIXED + 1 }, () => ({ label: 'x', members: ['a'] })) }).error, 'fromGroups: more than MAX_FIXED groups is refused whole');
  ok(C.fromGroups({ v: 1, groups: [{ label: 'x', members: Array.from({ length: C.MAX_FIXED_MEMBERS + 1 }, (_, i) => 'N' + i) }] }).error, 'fromGroups: a group over MAX_FIXED_MEMBERS is refused whole');
  ok(C.fromGroups({ v: 1, groups: Array.from({ length: C.MAX_FIXED }, () => ({ label: 'x', members: Array(C.MAX_FIXED_MEMBERS).fill('a') })) }).screen, 'fromGroups: exactly at both limits is fine');
  for (const bad of [null, 42, 'groups', [], { v: 2, groups: [] }, { v: 1 }, { v: 1, groups: 'x' }, { v: 1, groups: [] }, { v: 1, groups: [{ label: 'a', members: [] }] }, { v: 1, groups: [{ label: 'a', members: [7, null] }] }]) {
    ok(C.fromGroups(bad).error, 'fromGroups: refuses ' + JSON.stringify(bad));
  }
  const long = C.fromGroups({ v: 1, name: 'N'.repeat(300), groups: [{ label: 'L'.repeat(100), members: ['M'.repeat(100)] }] });
  ok(long.screen.name.length <= 60 - 3 && /\(groups\)$/.test(long.screen.name), 'fromGroups: a long name is clipped, leaving room for " 2"');
  eq(long.screen.widgets[0].data.fixed[0].label.length, C.MAX_FIXED_LABEL, 'fromGroups: a label is clipped to MAX_FIXED_LABEL');
  eq(long.screen.widgets[0].data.fixed[0].members[0].length, C.MAX_NAME, 'fromGroups: a name is clipped to MAX_NAME');
  eq(long.screen.widgets[1].data.teams[0].name.length, C.MAX_TEAM_NAME, 'fromGroups: a team name fits the scoreboard');
  ok(C.fromGroups({ v: 1, groups: G }).screen.name === 'Groups (groups)', 'fromGroups: an untitled payload still names the screen');

  eq(C.normalizeWidget({ id: 'w1', type: 'groups', x: 0, y: 0, w: 0.4, h: 0.4, data: { roster: 'P3', by: 'size', n: 4 } }).data,
    { roster: 'P3', by: 'size', n: 4 }, 'fixed: a group display never sent groups has no fixed field');
  eq(C.normalizeWidget({ id: 'w1', type: 'groups', x: 0, y: 0, w: 0.4, h: 0.4, data: { fixed: [{ label: 'a', members: [' '] }, 'x'] } }).data.fixed, undefined,
    'fixed: a fixed list with nobody in it is dropped');
  const capped = C.normalizeWidget({ id: 'w1', type: 'groups', x: 0, y: 0, w: 0.4, h: 0.4, data: { fixed: Array.from({ length: 30 }, () => ({ label: 'x', members: Array(20).fill('a') })) } }).data.fixed;
  eq([capped.length, capped[0].members.length], [C.MAX_FIXED, C.MAX_FIXED_MEMBERS], 'fixed: stored groups are capped at 20 of 12');
  ok(!C.normalizeState({ screens: [r.screen] }).screens[0].widgets[1].data.fixed, 'fixed: the scoreboard carries no names');
}

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
