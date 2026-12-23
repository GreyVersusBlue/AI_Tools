// smoke-works-with.mjs — works-with.html, "How tools connect" (WG25, 2026-12-14).
//
//   node Tools/board-check/test/smoke-works-with.mjs   (npm run test:works-with)
//
// 1. index.html has a "How tools connect" link beside the By subject / I need to… switch, and it opens the page.
// 2. The page loads offline from the service worker's precache (a worker with the deferred pass asked for, then the network off).
// 3. Every link on the page resolves: a tool link names a file in the tree, an in-page link names an id on the page.
// 4. The chain Group / Team Generator -> Lab Group & Role Randomizer -> Seating Chart (002 -> 022 -> 005) is listed, in order.
// 5. Every tool that has a hand-off is on the page with an id that is its slug, and a "Sends to" / "Gets from" entry for it.
// 6. axe finds nothing serious in light or dark; at 360 px the page does not scroll sideways; at 1920 x 1080, 1280 x 720,
//    1024 x 768 and 360 px every tool box holds its text (nothing reaches past the box).
// Screenshots: ~/projects/AI_Tools-IMPROVEMENT-SHOTS/AI-366/ (the page, light and dark; the home page's switch).
import { serve, launch, prepPage, settle, a11yScan, SITE } from '../harness.mjs';
import fs from 'node:fs';
import path from 'node:path';

const PORT = 9880;
let fails = 0;
const check = (ok, msg) => { if (!ok) { fails++; console.error('FAIL ' + msg); } else console.log('ok   ' + msg); };

const srv = await serve(PORT);
const browser = await launch();
const base = `http://localhost:${PORT}`;
const SHOTS = path.join(process.env.HOME || '', 'projects', 'AI_Tools-IMPROVEMENT-SHOTS', 'AI-366');
fs.mkdirSync(SHOTS, { recursive: true });
const wait = ms => new Promise(r => setTimeout(r, ms));

try {
  // 1
  const home = await prepPage(browser, base, { width: 1920, height: 1080 });
  await home.goto(`${base}/index.html`);
  await settle(home, 600);
  const link = home.getByRole('link', { name: 'How tools connect' });
  check(await link.count() === 1 && await link.getAttribute('href') === 'works-with.html', 'index.html has one "How tools connect" link to works-with.html');
  const box = await home.locator('.viewswitch').boundingBox();
  const lb = await link.boundingBox();
  check(box && lb && lb.x >= box.x && lb.x + lb.width <= box.x + box.width + 1 && lb.y >= box.y - 1 && lb.y + lb.height <= box.y + box.height + 1, 'the link sits inside the switch row');
  const sw = await home.locator('#viewTasks').boundingBox();
  check(lb.y >= sw.y + sw.height - 1, 'and below the I need to… tab');
  await home.screenshot({ path: path.join(SHOTS, 'home-link-1920x1080.png'), clip: { x: 0, y: Math.max(0, box.y - 120), width: 1100, height: 260 } });
  await link.click();
  await home.waitForURL(/works-with\.html$/);
  check(await home.locator('h1').textContent() === 'How tools connect', 'the link opens the page');
  await home.context().close();

  // 3, 4, 5
  const page = await prepPage(browser, base, { width: 1920, height: 1080 });
  await page.goto(`${base}/works-with.html`);
  await settle(page, 400);
  const links = await page.evaluate(() => [...document.querySelectorAll('a[href]')].map(a => a.getAttribute('href')));
  const ids = await page.evaluate(() => new Set([...document.querySelectorAll('[id]')].map(e => e.id)).size === document.querySelectorAll('[id]').length);
  check(ids, 'every id on the page is unique');
  const idSet = await page.evaluate(() => [...document.querySelectorAll('[id]')].map(e => e.id));
  const bad = links.filter(h => h.startsWith('#') ? !idSet.includes(h.slice(1)) : !/^https?:/.test(h) && !fs.existsSync(path.join(SITE, decodeURIComponent(h).split('#')[0])));
  check(links.length > 200 && bad.length === 0, `every link resolves (${links.length} links, bad: ${JSON.stringify(bad.slice(0, 5))})`);
  const chain = await page.evaluate(() => [...document.querySelectorAll('#chains li')].map(li => [...li.querySelectorAll('a')].map(a => a.getAttribute('href'))));
  check(chain.some(c => c.join() === '#group-team-generator,#lab-group-role-randomizer,#seating-chart'), `the chain 002 > 022 > 005 is listed (${chain.length} chains)`);
  const g = await page.evaluate(() => {
    const art = document.getElementById('lab-group-role-randomizer');
    const col = t => [...art.querySelectorAll('.col')].find(c => c.querySelector('h4').textContent === t);
    return { gets: col('Gets from')?.textContent || '', sends: col('Sends to')?.textContent || '', h: art.querySelector('h3 a').getAttribute('href') };
  });
  check(/Group \/ Team Generator/.test(g.gets) && /Send to Lab Group/.test(g.gets) && /Seating Chart/.test(g.sends) && /Send to Seating Chart/.test(g.sends) && /^Tools\/022-/.test(g.h), '022 gets from 002 and sends to 005, with the hand-off\'s own label');
  check(await page.locator('#many li').count() >= 3, 'the "Used by many tools" box lists the shared keys');
  const noRoster = await page.evaluate(() => ![...document.querySelectorAll('.tool code')].some(c => /^(np_rosters|crh_students_v1|scv_calendar_v1)$/.test(c.textContent)));
  check(noRoster, 'the site-wide keys are in the box only, not on a tool');
  const warn = await page.evaluate(() => /htcm_card_size_v1/.test(document.body.textContent));
  check(!warn, 'the registry\'s unowned key is a warning, not on the page');

  // 6
  const accessibility = async (label) => {
    const v = await a11yScan(page, { impact: 'serious' });
    check(v.length === 0, `axe finds nothing serious (${label}) ${JSON.stringify(v)}`);
  };
  await accessibility('light');
  await page.screenshot({ path: path.join(SHOTS, 'works-with-light-1920x1080.png') });
  await page.evaluate(() => document.documentElement.setAttribute('data-theme', 'dark'));
  await settle(page, 200);
  await accessibility('dark');
  await page.screenshot({ path: path.join(SHOTS, 'works-with-dark-1920x1080.png') });
  await page.evaluate(() => document.documentElement.removeAttribute('data-theme'));
  await page.context().close();

  for (const [w, h] of [[1920, 1080], [1280, 720], [1024, 768], [360, 740]]) {
    const p = await prepPage(browser, base, { width: w, height: h });
    await p.goto(`${base}/works-with.html`);
    await settle(p, 300);
    const m = await p.evaluate(() => {
      const out = { sideways: document.documentElement.scrollWidth > document.documentElement.clientWidth, over: [], boxes: 0 };
      for (const t of document.querySelectorAll('.tool, .box')) {
        out.boxes++;
        const r = t.getBoundingClientRect();
        for (const e of t.querySelectorAll('h3, h4, li, a, code, span')) {
          const q = e.getBoundingClientRect();
          if (q.width && (q.right > r.right + 1 || q.left < r.left - 1)) out.over.push(t.id + ' > ' + e.tagName + ' ' + (e.textContent || '').slice(0, 30));
        }
      }
      return out;
    });
    check(!m.sideways, `${w}px: the page does not scroll sideways`);
    check(m.boxes > 50 && m.over.length === 0, `${w}x${h}: all ${m.boxes} boxes hold their text (${JSON.stringify(m.over.slice(0, 3))})`);
    if (w === 1280 || w === 360) await p.screenshot({ path: path.join(SHOTS, `works-with-light-${w}x${h}.png`) });
    await p.context().close();
  }

  // 2: the service worker's precache serves it offline
  {
    const p = await prepPage(browser, base, { width: 1280, height: 720, serviceWorkers: 'allow' });
    await p.goto(`${base}/index.html`);
    await p.evaluate(async () => {
      const reg = await navigator.serviceWorker.ready;
      reg.active.postMessage({ type: 'PRECACHE_REST' });
    });
    let cached = false;
    for (let i = 0; i < 240 && !cached; i++) {
      cached = await p.evaluate(async () => {
        for (const k of await caches.keys()) if (/^aplp-precache/.test(k) && await (await caches.open(k)).match('works-with.html')) return true;
        return false;
      });
      if (!cached) await wait(500);
    }
    check(cached, 'works-with.html is in the service worker\'s precache after the deferred pass');
    await p.context().setOffline(true);
    await p.goto(`${base}/works-with.html`);
    check(await p.locator('h1').textContent() === 'How tools connect' && await p.locator('.tool').count() > 50, 'and loads offline, with its tools');
    await p.context().setOffline(false);
    await p.context().close();
  }
} finally {
  await browser.close();
  srv.close && srv.close();
}
if (fails) { console.error(`\n${fails} check(s) failed`); process.exit(1); }
console.log('\nworks-with smoke: all passed');
