// smoke-frame.mjs — 087 Class Screen, Path 22 P12 (another site tool as a widget).
//
//   node Tools/class-screen/test/smoke-frame.mjs
//
// A "Site tool" widget shows one of cs-core's FRAME_TOOLS (024 Number Talks and
// 080 Virtual Manipulatives first, seventeen since G11, sixty-eight since AI-502) in a same-origin frame.
// Every row is checked here: its file exists, is precached or (a heavy tool) open-once,
// and its page loads in the board's frame with no console error and no serious
// axe violation inside the frame, takes one click, and comes back after a reload. The list is fixed: the widget saves an id and the address
// is built from the list, so no stored value, file or link can point the frame
// elsewhere. This drives the real pages in the frame, then the new widget through
// present mode, spotlight, undo, the shortcuts and P11's comforts. Nothing here
// uses a real student's name.
//
// Exits 1 on any failure.

/* global __classScreen -- the page's read-only test hook */
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { serve, launch, prepPage, settle, a11yScan, SITE } from '../../board-check/harness.mjs';

const PORT = 8653;
const BASE = `http://127.0.0.1:${PORT}`;
const URL_PAGE = BASE + '/Tools/087-class-screen.html';
const KEY = 'cls-screen:state';

let passed = 0, failed = 0;
const fails = [];
const ok = (cond, label) => {
  if (cond) { passed++; return true; }
  failed++; fails.push(label); console.log('  FAIL ' + label); return false;
};
const eq = (a, b, label) => ok(JSON.stringify(a) === JSON.stringify(b), `${label} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);

console.log('Class Screen — a site tool in a frame');

// ── the site's frame rules, read first ───────────────────────────────
console.log(' frame and CSP rules');
{
  const tools = path.join(SITE, 'Tools');
  const pages = fs.readdirSync(tools).filter((f) => f.endsWith('.html'));
  const rule = /Content-Security-Policy|frame-ancestors|X-Frame-Options/i;
  const withRule = pages.filter((f) => rule.test(fs.readFileSync(path.join(tools, f), 'utf8')));
  eq(withRule, [], 'no tool page sets a CSP or a frame rule (if one does, check the Site tool widget before shipping it)');
  ok(!fs.existsSync(path.join(SITE, '_headers')), 'no _headers file sets one for the host');
  const busting = pages.filter((f) => /window\.top\b|top\.location|self\s*!==\s*top|window\.parent\b/.test(fs.readFileSync(path.join(tools, f), 'utf8')));
  eq(busting, [], 'no tool page looks at its parent or tries to break out of a frame');
}

// ── every row of FRAME_TOOLS, read from cs-core.js itself ────────────
console.log(' the list');
const coreCtx = { window: {}, URL };
vm.createContext(coreCtx);
['_shared/countdown.js', '_shared/grouping.js', 'Tools/class-screen/cs-core.js'].forEach((f) => vm.runInContext(fs.readFileSync(path.join(SITE, f), 'utf8'), coreCtx));
const FRAME_TOOLS = coreCtx.window.ClassScreenCore.FRAME_TOOLS.map((t) => ({ id: t.id, title: t.title, file: t.file }));
{
  const sw = fs.readFileSync(path.join(SITE, 'sw.js'), 'utf8');
  const block = (name, open, close) => { const a = sw.indexOf(name); return sw.slice(a, sw.indexOf(close, a)); };
  const precached = new Set(JSON.parse(block('const PRECACHE_URLS = [', '[', '\n];').replace(/^[^[]*/, '').replace(/\/\/.*$/gm, '').replace(/,\s*$/, '') + ']'));
  // A page is open-once when it is a member of an OPEN_ONCE list (a file fetched on its first open),
  // not when it is only a map key: 115 has an entry for its map data but is itself precached (WH24).
  const onceText = block('const OPEN_ONCE = {', '{', '\n};').replace(/"[^"\n]+"\s*:\s*\[/g, '[');
  ok(FRAME_TOOLS.length >= 6, `the list has its tools (${FRAME_TOOLS.length})`);
  eq(FRAME_TOOLS.map((t) => t.id), [...new Set(FRAME_TOOLS.map((t) => t.id))].sort(), 'ids are unique and in order');
  eq(FRAME_TOOLS.filter((t) => ['004', '007', '010'].includes(t.id)).map((t) => t.id), [], 'not 004, 007 or 010, which are Class Screen widgets already');
  FRAME_TOOLS.forEach((t) => {
    ok(t.file.startsWith(t.id + '-') && fs.existsSync(path.join(SITE, 'Tools', t.file)), `${t.id}: ${t.file} exists in Tools/`);
    // A heavy tool (over the 200 KB line, check:precache) is open-once, not precached (AI-439, Devon 12-13
    // "defaults"): the frame's own navigation warms it, and the widget shows its "not saved for offline use"
    // note until then (the offline step below). So each row is precached, or open-once and listed by its own key.
    const once = onceText.includes('"Tools/' + t.file + '"');
    ok(precached.has('Tools/' + t.file) || (once && new RegExp('"Tools/' + t.file.replace(/\./g, '\\.') + '"\\s*:').test(sw)), `${t.id}: precached, or open-once and saved by its first open, so its frame works offline`);
    ok(t.title && t.title.length <= 40, `${t.id}: a short title (${t.title})`);
  });
}

const server = await serve(PORT);
const browser = await launch();
const page = await prepPage(browser, BASE, { width: 1400, height: 900 });

await page.goto(URL_PAGE);
await page.evaluate(() => localStorage.clear());
await page.reload();
await settle(page, 400);

const st = () => page.evaluate(() => __classScreen.state());
const cur = async () => { const s = await st(); return s.screens.find((x) => x.id === s.current); };
const frames = async () => (await cur()).widgets.filter((w) => w.type === 'frame');
const widgetNode = (id) => page.locator(`#board .w[data-id="${id}"]`);
const add = async () => { await page.click('#dock button[data-add="frame"]'); await settle(page, 450); };
const stored = () => page.evaluate((k) => JSON.parse(localStorage.getItem(k)).data, KEY);

// ── the chooser ──────────────────────────────────────────────────────
console.log(' choosing a tool');
await add();
let w1 = (await frames())[0];
eq(w1.data, { tool: '' }, 'a new Site tool has nothing chosen');
const n1 = widgetNode(w1.id);
eq(await n1.locator('iframe').count(), 0, 'and no frame yet');
eq(await n1.locator('button[data-tool]').allTextContents(), FRAME_TOOLS.map((t) => t.id + ' ' + t.title), 'it offers every tool on the list, as buttons, not a box to type an address in');
{
  const bodyBox = await n1.locator('.w-body').boundingBox();
  const last = await n1.locator('button[data-tool]').last();
  await last.scrollIntoViewIfNeeded();
  const lb = await last.boundingBox();
  ok(lb && lb.y + lb.height <= bodyBox.y + bodyBox.height + 1, 'the whole list can be reached inside a new widget (it scrolls when it does not fit)');
}
{
  // every title in the chooser stays inside its button and inside the widget body (WF04: 55 buttons now)
  const over = await n1.evaluate((n) => {
    const body = n.querySelector('.w-body').getBoundingClientRect();
    return [...n.querySelectorAll('button[data-tool]')].filter((b) => { const r = b.getBoundingClientRect(); return b.scrollWidth > b.clientWidth + 1 || r.left < body.left - 1 || r.right > body.right + 1; }).map((b) => b.dataset.tool);
  });
  eq(over, [], 'no tool title spills out of its button or past the widget');
}
eq(await n1.locator('input, textarea').count(), 0, 'there is no field to type an address into');
await n1.locator('button[data-tool="024"]').click();
await settle(page, 1500);
eq((await frames())[0].data, { tool: '024' }, 'the widget saves the tool\'s id and nothing else');
const f1 = n1.locator('iframe');
eq(await f1.count(), 1, 'a frame appears');
eq(await f1.getAttribute('src'), '024-number-talks-board.html', 'at the list\'s file, a bare relative name');
const sandbox = (await f1.getAttribute('sandbox')).split(/\s+/).sort();
eq(sandbox, ['allow-downloads', 'allow-modals', 'allow-same-origin', 'allow-scripts'], 'sandboxed with scripts, its own storage, dialogs and downloads, and nothing else');
ok(!sandbox.some((t) => /top-navigation|popups|forms|pointer-lock|presentation/.test(t)), 'no top navigation, popups, forms or pointer lock');
eq(await f1.getAttribute('referrerpolicy'), 'no-referrer', 'sends no referrer');
ok(/Number Talks/.test(await f1.getAttribute('title')), 'the frame has a title for a screen reader');
const inner = page.frames().find((fr) => /024-number-talks-board/.test(fr.url()));
ok(!!inner, 'the tool loaded in the frame');
eq(new URL(inner.url()).origin, new URL(BASE).origin, 'from this site\'s own origin');
eq(await inner.title(), 'Number Talks / Mental Math Routine Board', 'with its own title');
ok(await inner.locator('#modeStringsBtn').isVisible(), 'and its page is there to use');
await inner.locator('#modeDotsBtn').click();
await settle(page, 300);
ok(await inner.locator('#modeDotsBtn').evaluate((b) => b.classList.contains('active')), 'a click inside the frame reaches the tool');

// a second tool, and the one-per-tool rule
await add();
const w2 = (await frames())[1];
const n2 = widgetNode(w2.id);
ok(await n2.locator('button[data-tool="024"]').isDisabled(), 'a tool already on this screen cannot be chosen twice');
ok(/already on this screen/.test(await n2.locator('button[data-tool="024"]').textContent()), 'and says why');
await n2.locator('button[data-tool="080"]').click();
await settle(page, 1500);
const inner2 = page.frames().find((fr) => /080-virtual-manipulatives/.test(fr.url()));
ok(!!inner2, 'the second tool loads');
await inner2.locator('button[data-add="hundred"]').click();
await settle(page, 1500);
const vmb = await page.evaluate(() => localStorage.getItem('vmb_working_v1'));
ok(vmb && /hundred/.test(vmb), 'work done inside the frame is saved under the tool\'s own key, as it is on its own page');
const saved = JSON.stringify(await stored());
ok(!/hundred|vmb_/.test(saved), 'and none of it is in Class Screen\'s board');
ok(!/https?:|\/\//.test(saved), 'which holds no address at all');

// ── a reload, and a state that tries to point the frame elsewhere ─────
console.log(' hostile saved values');
await settle(page, 600);
await page.reload(); await settle(page, 1500);
eq(await page.locator('#board iframe').count(), 2, 'a reload brings both frames back');
const hostile = await stored();
hostile.screens[0].widgets.find((w) => w.id === w1.id).data = { tool: 'https://evil.example/x', src: 'https://evil.example/y' };
hostile.screens[0].widgets.find((w) => w.id === w2.id).data = { tool: '../index.html' };
await page.evaluate(([k, d]) => localStorage.setItem(k, JSON.stringify({ v: 1, data: d })), [KEY, hostile]);
await page.reload(); await settle(page, 800);
eq(await page.locator('#board iframe').count(), 0, 'a stored address or path opens no frame');
eq(await page.locator('#board button[data-tool]').count(), 2 * FRAME_TOOLS.length, 'both widgets are back at the chooser');
eq(page.frames().filter((fr) => fr !== page.mainFrame()).map((fr) => fr.url()), [], 'and nothing else was loaded');
// and the guard against a frame that wandered
await page.locator('#board button[data-tool="024"]').first().click();
await settle(page, 1500);
const wander = page.frames().find((fr) => /024-number-talks-board/.test(fr.url()));
await wander.locator('a.back-link').click();
await settle(page, 2500);
const where = page.frames().filter((fr) => fr !== page.mainFrame()).map((fr) => new URL(fr.url()).pathname);
eq(where, ['/Tools/024-number-talks-board.html'], 'a frame that follows a link out of its tool is sent back to it');

// ── through P6-P11: present, spotlight, undo, shortcuts, comforts ─────
console.log(' present, spotlight, undo, shortcuts, comforts');
const live = (await frames())[0];
const ln = widgetNode(live.id);
await page.click('#dock button[data-add="timer"]');
await settle(page, 400);
const timer = (await cur()).widgets.find((w) => w.type === 'timer');
const tn = widgetNode(timer.id);
await tn.locator('.w-min').click();                // a chip, so it does not sit over the frame
await page.waitForTimeout(1600);
// clicking inside a frame raises its widget
const zBefore = (await cur()).widgets.find((w) => w.id === live.id).z;
const topZ = Math.max(...(await cur()).widgets.map((w) => w.z));
ok(zBefore < topZ, 'the frame widget is not on top to begin with');
// on its heading: what stands at a fixed point depends on the font (in CI's it was the tool's own Fullscreen button)
await ln.locator('iframe').contentFrame().locator('h1').first().click();
await settle(page, 300);
const zAfter = (await cur()).widgets.find((w) => w.id === live.id).z;
ok(zAfter > topZ - 1 && zAfter >= topZ, `a click inside the frame brings its widget to the front (z ${zBefore} → ${zAfter})`);
// the page's shortcuts belong to the page, not the frame
await page.mouse.click(5, 450);                    // focus back on the board
await page.keyboard.press('Space');
await settle(page, 300);
ok((await cur()).widgets.find((w) => w.id === timer.id).data.endsAt > 0, 'Space still starts the timer on top while a frame is on the board');
await page.keyboard.press('Space');
// colour, minimize and snap work on a frame widget, and undo them
await ln.locator('.w-hue').click();
eq((await cur()).widgets.find((w) => w.id === live.id).color, 'blue', 'a frame widget takes a colour');
await page.waitForTimeout(1600);
await ln.locator('.w-min').click();
await settle(page, 200);
ok(await ln.evaluate((n) => n.classList.contains('is-min')), 'and minimizes to a chip');
ok(!(await ln.locator('iframe').isVisible()), 'the frame is out of sight');
await page.keyboard.press('Control+z');
await settle(page, 200);
ok(await ln.locator('iframe').isVisible(), 'Ctrl+Z brings it back');
ok(await ln.locator('iframe').evaluate((f) => f.contentDocument && f.contentDocument.readyState === 'complete'), 'with the tool still loaded');
await page.check('#snapToggle');
await page.check('#projectorToggle');
await settle(page, 300);
// spotlight
await ln.locator('.w-fill').click();
await settle(page, 300);
const fb = await ln.boundingBox(), bb = await page.locator('#board').boundingBox();
ok(fb.width > bb.width * 0.95 && fb.height > bb.height * 0.9, 'spotlight fills the board with the frame');
const ib = await ln.locator('iframe').boundingBox();
ok(ib.width > bb.width * 0.9 && ib.height > bb.height * 0.7, 'and the tool inside grows with it');
await page.keyboard.press('Escape');
await settle(page, 200);
ok(!(await ln.evaluate((n) => n.classList.contains('spot'))), 'Esc steps back out');
// present mode
await page.click('#presentBtn');
await settle(page, 300);
ok(await ln.locator('iframe').isVisible(), 'present mode shows the frame');
ok(await ln.locator('.frame-foot').isHidden(), 'without its Reload and Change tool buttons');
ok(await ln.locator('.w-bar').isHidden(), 'or its title bar');
const v1 = await a11yScan(page);
eq(v1.map((x) => x.id + ' ' + x.nodes.join('|')), [], 'axe: no serious violations in present mode with a frame');
await page.click('#presentExit');
await settle(page, 200);
// change tool, reload
await ln.locator('.frame-foot button', { hasText: 'Change tool' }).click();
await settle(page, 200);
eq(await ln.locator('iframe').count(), 0, 'Change tool goes back to the list');
eq((await cur()).widgets.find((w) => w.id === live.id).data.tool, '024', 'and keeps the choice until another is made');
await ln.locator('button[data-tool="024"]').click();
await settle(page, 1200);
ok(await ln.locator('iframe').count() === 1, 'choosing again shows it');

// ── offline: a tool the worker has not stored shows a note, not an error page ──
console.log(' offline');
await page.context().setOffline(true);
await ln.locator('.frame-foot button', { hasText: 'Change tool' }).click();    // a frame already on show is left alone when the line drops; choosing again asks the question
await ln.locator('button[data-tool="024"]').click();
await settle(page, 600);
ok(/not saved for offline use/.test(await ln.textContent()), 'offline and not cached: a note says to open it once online');
eq(await ln.locator('iframe').count(), 0, 'and there is no broken frame');
await page.evaluate(async () => { const c = await caches.open('aplp-test'); await c.put(new URL('024-number-talks-board.html', location.href).href, new Response('<title>x</title>')); });
await page.evaluate(() => window.dispatchEvent(new Event('offline')));
await settle(page, 600);
ok(!/not saved for offline use/.test(await ln.textContent()), 'with the page cached the not-saved note goes');
ok(await ln.locator('.site-frame').count() === 1 || /could not be shown/.test(await ln.textContent()), 'and the widget tries the frame');
await page.context().setOffline(false);
await page.evaluate(() => caches.delete('aplp-test'));
await page.evaluate(() => window.dispatchEvent(new Event('online')));
await settle(page, 1200);

// ── every tool on the list, in the board's frame ─────────────────────
// One frame on a fresh board for each row: chosen from the chooser, its own page
// and heading, a click that changes it, no console error, axe clean inside the
// frame, and still there after a reload. A new row needs a line in CLICK.
console.log(' every tool in a frame');
const CLICK = {
  '024': '#modeDotsBtn', '055': '#revealBtn', '066': '#revealBtn', '067': '#pitchTabBtn',
  '080': 'button[data-add="hundred"]', '081': '#revealBtn', '094': '#newSeedBtn', '095': '#next',
  '097': async (fr) => {                          // made-up names, typed in as a new class
    const opts = await fr.locator('#rosterPick option').evaluateAll((os) => os.map((o) => o.value));
    await fr.locator('#rosterPick').selectOption(opts[opts.length - 1]);
    await fr.locator('#manualName').fill('Test class', { timeout: 5000 });
    await fr.locator('#manualNames').fill('Test One\nTest Two\nTest Three');
    await fr.locator('#manualUseBtn').click({ timeout: 5000 });
  }, '098': '#tabSheet', '099': '#revealBtn', '100': '#tab-change',
  '101': '#tab-gcf', '102': '#step', '103': '#make20', '104': '#ask', '105': 'button:has-text("Load a sample character")',
  '107': '#addItemBtn', '110': '#challengeBtn',
  '106': '#answer', '114': '#step', '126': '#drop', '127': '#step', '128': '#step',
  '139': '#step', '140': '#step', '141': '#tabPyr', '142': '#step', '143': 'button:has-text("Common isotope")',
  '144': '#step', '145': '#nextCard', '146': '#step', '147': '#next', '148': '#ask', '149': '#play', '150': '#tabNets', '151': '#plusBtn', '152': '#tab-worksheet',
  '111': 'button:has-text("Load a sample paragraph")', '112': 'button:has-text("Load a sample poem")', '113': '#makeBtn',
  '118': '#revealBtn', '120': '#exampleBtn', '121': 'button:has-text("Run 10")', '122': '#exampleBtn', '125': '#revealBtn',
  '129': '#sampleBtn', '130': '#revealBtn', '131': '#revealBtn', '132': '#tab-browse', '133': '#revealBtn',
  '135': '#revealBtn', '136': '#tab-pov', '137': '#newBtn', '138': '#exampleBtn',
  '092': '#previewTeacherBtn', '096': 'label:has(#viewBlank)', '115': '#clearMap',
  '155': '#startBtn', '156': '#chNew', '157': async (fr) => {                          // a thesis typed in, then the Present view shows it
    await fr.locator('#boxes textarea').first().fill('Test thesis: recess helps learning.', { timeout: 5000 });
    await fr.locator('#presentBtn').click({ timeout: 5000 });
    await fr.locator('#presentContent').getByText('recess helps learning').first().waitFor({ timeout: 5000 });
  }, '158': '#startBtn', '159': '#tab-triangle', '160': '#tab-worksheet', '161': '#makeBtn', '162': '.ew-rev', '163': '[data-plan="B"]', '164': '#presentBtn'
};
eq(FRAME_TOOLS.filter((t) => !CLICK[t.id]).map((t) => t.id), [], 'every row has a click to try');
{
  const lp = await prepPage(browser, BASE, { width: 1920, height: 1080 });
  await lp.goto(URL_PAGE);
  for (const t of FRAME_TOOLS) {
    if (process.env.FRAME_ONLY && !process.env.FRAME_ONLY.split(',').includes(t.id)) continue;   // a quick run of a few rows
    const pageTitle = (fs.readFileSync(path.join(SITE, 'Tools', t.file), 'utf8').match(/<title>([^<]*)<\/title>/) || [])[1]
      .replace(/&amp;/g, '&').replace(/&ldquo;|&rdquo;/g, '"').replace(/&quot;/g, '"').trim();
    await lp.evaluate(() => localStorage.clear());
    await lp.evaluate(([k, d]) => localStorage.setItem(k, JSON.stringify({ v: 1, data: d })), [KEY, { current: 's', screens: [{ id: 's', name: 'Frames', widgets: [{ id: 'f', type: 'frame', x: 0.02, y: 0.02, w: 0.96, h: 0.94, z: 1, data: { tool: '' } }] }] }]);
    await lp.reload(); await settle(lp, 400);
    const errsBefore = lp.__errs.length;
    const node = lp.locator('#board .w[data-id="f"]');
    await node.locator(`button[data-tool="${t.id}"]`).click();
    await lp.waitForFunction((file) => { const f = document.querySelector('#board iframe'); return f && f.contentDocument && f.contentDocument.readyState === 'complete' && f.contentWindow.location.pathname.endsWith('/' + file); }, t.file, { timeout: 15000 }).catch(() => {});
    await settle(lp, 1500);
    const fr = lp.frames().find((x) => x.url().endsWith('/Tools/' + t.file));
    if (!ok(!!fr, `${t.id}: ${t.file} loads in the frame`)) continue;
    eq((await fr.title()).replace(/\s+/g, ' ').trim(), pageTitle.replace(/\s+/g, ' '), `${t.id}: with its own title`);
    ok(await fr.locator('h1').first().isVisible(), `${t.id}: its heading is there`);
    const sig = () => fr.evaluate(() => document.body.innerText + '|' + [...document.querySelectorAll('[aria-selected],[aria-pressed],[aria-expanded]')].map((n) => n.getAttribute('aria-selected') + n.getAttribute('aria-pressed') + n.getAttribute('aria-expanded')).join('') + '|' + document.body.innerHTML.length);
    const before = await sig();
    const act = CLICK[t.id];
    await (typeof act === 'function' ? act(fr) : fr.locator(act).first().click({ timeout: 5000 })).catch((e) => ok(false, `${t.id}: the click on ${act} could not be made (${String(e).split('\n')[0]})`));
    await settle(lp, 600);
    if (await fr.locator('dialog[open]').count()) { await lp.keyboard.press('Escape'); await settle(lp, 300); }
    ok((await sig()) !== before, `${t.id}: a click (${typeof act === 'function' ? 'a class typed in' : act}) inside the frame changes the tool`);
    const stage = await fr.evaluate(() => typeof window.Stage);
    if (stage !== 'undefined') ok(await fr.evaluate(() => !!document.querySelector('h1') && document.readyState === 'complete'), `${t.id}: its Stage script is loaded and the page still stands`);
    const v = await a11yScan(fr);
    eq(v.map((x) => x.id + ' ' + x.nodes.join('|')), [], `${t.id}: axe, no serious violations inside the frame`);
    await settle(lp, 600);
    await lp.reload(); await settle(lp, 1500);
    ok(!!lp.frames().find((x) => x.url().endsWith('/Tools/' + t.file)), `${t.id}: a reload keeps the widget and its tool`);
    eq(lp.__errs.slice(errsBefore), [], `${t.id}: no page or console errors, in the board or the frame`);
  }
  await lp.context().close();
}

// ── from a folder (the offline copy) there is no origin to frame ──────
console.log(' file://');
{
  const fp = await browser.newPage();
  const ferrs = []; fp.on('pageerror', (e) => ferrs.push(String(e)));
  const fileUrl = 'file://' + path.join(SITE, 'Tools', '087-class-screen.html');
  await fp.goto(fileUrl);
  await fp.evaluate(([k, d]) => localStorage.setItem(k, JSON.stringify({ v: 1, data: d })), [KEY, { current: 's', screens: [{ id: 's', name: 'X', widgets: [{ id: 'f', type: 'frame', x: 0.1, y: 0.1, w: 0.5, h: 0.6, z: 1, data: { tool: '024' } }] }] }]);
  await fp.reload();
  await fp.waitForTimeout(1200);
  eq(await fp.locator('iframe').count(), 0, 'opened from a file, the widget shows no frame (each file is its own origin there)');
  ok(/from the website or the installed app/.test(await fp.locator('.w-body').first().textContent()), 'and says where it does work');
  eq(ferrs, [], 'without an error');
  await fp.close();
}

// ── the chooser with every tool on it: by keyboard, and at 360 px (AI-481) ──
console.log(' chooser by keyboard, and at 360 px');
{
  const cp = await prepPage(browser, BASE, { width: 360, height: 740 });
  await cp.goto(URL_PAGE);
  await cp.evaluate(([k, d]) => localStorage.setItem(k, JSON.stringify({ v: 1, data: d })), [KEY, { current: 's', screens: [{ id: 's', name: 'Chooser', widgets: [{ id: 'f', type: 'frame', x: 0.02, y: 0.02, w: 0.96, h: 0.94, z: 1, data: { tool: '' } }] }] }]);
  await cp.reload(); await settle(cp, 500);
  const cnode = cp.locator('#board .w[data-id="f"]');
  eq(await cnode.locator('button[data-tool]').count(), FRAME_TOOLS.length, 'the chooser has a button for every tool (360 px)');
  ok(await cp.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth), 'the chooser does not scroll the page sideways at 360 px');
  const clip = await cnode.evaluate((n) => {
    const body = n.querySelector('.w-body').getBoundingClientRect();
    return [...n.querySelectorAll('button[data-tool]')].filter((b) => { const r = b.getBoundingClientRect(); return b.scrollWidth > b.clientWidth + 1 || r.left < body.left - 1 || r.right > body.right + 1; }).map((b) => b.dataset.tool);
  });
  eq(clip, [], 'no title is cut off or past the widget at 360 px');
  // Tab from the first button to the last: every button takes focus, in id order, and Enter on the last one opens it
  await cnode.locator('button[data-tool]').first().focus();
  const seen = [await cp.evaluate(() => document.activeElement.dataset.tool)];
  for (let i = 1; i < FRAME_TOOLS.length; i++) { await cp.keyboard.press('Tab'); seen.push(await cp.evaluate(() => document.activeElement.dataset.tool)); }
  eq(seen, FRAME_TOOLS.map((t) => t.id), 'Tab walks every button in the list, in order');
  const lastBox = await cp.evaluate(() => { const r = document.activeElement.getBoundingClientRect(); const b = document.querySelector('#board .w[data-id="f"] .w-body').getBoundingClientRect(); return r.top >= b.top - 1 && r.bottom <= b.bottom + 1; });
  ok(lastBox, 'the last button has been scrolled into view inside the widget');
  await cp.keyboard.press('Enter');
  await cp.waitForFunction((f) => { const i = document.querySelector('#board iframe'); return i && i.getAttribute('src') === f; }, FRAME_TOOLS[FRAME_TOOLS.length - 1].file, { timeout: 10000 }).catch(() => {});
  eq(await cp.locator('#board iframe').getAttribute('src'), FRAME_TOOLS[FRAME_TOOLS.length - 1].file, 'Enter on the last button opens that tool');
  eq(cp.__errs.filter((e) => !/ERR_INTERNET_DISCONNECTED/.test(e)), [], 'no errors in the chooser run');
  await cp.context().close();
}

// ── 360px and no errors ──────────────────────────────────────────────
await page.setViewportSize({ width: 360, height: 740 });
await settle(page, 300);
ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), 'no horizontal scroll at 360px');
const v2 = await a11yScan(page);
eq(v2.map((x) => x.id + ' ' + x.nodes.join('|')), [], 'axe: no serious violations at 360px');
eq(page.__errs.filter((e) => !/ERR_INTERNET_DISCONNECTED/.test(e)), [], 'no page or console errors, in the board or in the frames (apart from the requests the offline step cut on purpose)');

await browser.close();
server.close();
console.log(`\n${passed} passed, ${failed} failed`);
if (failed) { console.log('Failures:\n  ' + fails.join('\n  ')); process.exit(1); }
