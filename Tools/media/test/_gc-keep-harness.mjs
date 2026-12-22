// _gc-keep-harness.mjs — one shared runner for the "a stored picture is never
// deleted while a saved record still refers to it" suites (AI-464).
//
// Twelve pages (005, 015, 018, 019, 028, 030, 041, 042, 057, 064, 071 and 035's
// trace images) keep pictures in IndexedDB (_shared/media-db.js, `gvb-media`)
// and hold an `idb:<id>` reference in a saved record. On load each page deletes
// every stored picture nothing refers to (MediaDB.images().gc(keep)). The
// fault this runner reproduces: when the keep-list was built from the LIST of
// saved names, or from records that PARSE, a record that is stored but not in
// the list, one that is damaged, or a list that is unreadable made every
// picture it held look unreferenced, and the page deleted them for good.
//
// Each page's own suite (Tools/<page>/test/smoke-gc-keep.mjs) calls
// runGcKeep(config) and says only what is page-specific: where to load, which
// media namespace, which saved shape holds a reference. The runner does the
// rest in a real browser with a real IndexedDB:
//
//   0 the baseline            a listed good record keeps its picture; a picture
//                             nothing refers to, aged past the grace period,
//                             STILL goes; a picture saved a minute ago stays
//   1 not in the list         a record stored under its own key but missing from
//                             the list keeps its picture            (list pages)
//   2 a damaged record        a record cut off mid-text, beside a good one, keeps
//                             the picture its text names
//   3 the list unreadable     the list is bad JSON / null / the wrong shape: the
//                             records behind it keep their pictures (list pages);
//                             a single-record page's own record is torn instead
//   4 storage that throws     reading the keys throws: NOTHING is deleted
//   5 two tabs                a picture another tab saved a minute ago and no
//                             record names yet is spared (in every scenario)
//
// Pictures are written straight into IndexedDB with a savedAt an hour old
// (MediaDB.put stamps "now"), and the page is loaded cold, so what is asserted
// is what is left in the store after the page's own boot pass. A page that
// never reaches its settled flag fails.
//
// config = {
//   code, port, url,            '015', 10851, '/Tools/015-timeline-builder.html'
//   ns,                         the media namespace the page deletes from
//   flag,                       window.__xxxSettled, set when the boot pass ends
//   good(ref),                  entries { key: value } of ONE valid saved record
//                               that refers to `ref` (and the list/current keys)
//   unlisted(ref),              entries of a record stored under its own key but
//                               not named in the list              (list pages)
//   torn(ref),                  entries of a record cut off after `ref` appears
//                               in its text; on a single-record page it uses
//                               the same key as good()
//   listKey, single             the list's key; or single:true for one record
//   readThrows,                 optional: 'key' (default) or 'getItem'
// }
// A value that is not a string is JSON-stringified.

import { serve, launch, prepPage } from '../../board-check/harness.mjs';

const PNG = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR4nGO4o6HxHwAFPAIsDsQvxQAAAABJRU5ErkJggg==';
const id = c => 'h' + c.repeat(32);
const ROLE = { A: id('a'), B: id('b'), C: id('c'), D: id('d'), E: id('e') };
const ref = r => 'idb:' + ROLE[r];

export async function runGcKeep(cfg) {
  const BASE = `http://127.0.0.1:${cfg.port}`;
  let passed = 0, failed = 0;
  const ok = (cond, label) => {
    if (cond) { passed++; return true; }
    failed++; console.log('  FAIL ' + label); return false;
  };

  const server = await serve(cfg.port);
  const browser = await launch();
  const page = await prepPage(browser, BASE, { width: 1280, height: 800 });
  page.on('dialog', d => d.dismiss());
  const throwOn = cfg.readThrows || process.env.GC_THROW || 'key';   // GC_THROW=getItem: the read itself throws
  /* Storage that throws is simulated per load: the flag lives in sessionStorage,
     so it survives the reload and the patch is inert without it. */
  await page.addInitScript(mode => {
    const flag = Storage.prototype.getItem.call(window.sessionStorage, '__gcThrow');
    if (flag !== '1') return;
    const real = Storage.prototype[mode];
    Storage.prototype[mode] = function () {
      if (this === window.localStorage) throw new Error('storage is blocked');
      return real.apply(this, arguments);
    };
  }, throwOn);

  const blank = () => page.goto(BASE + '/robots.txt', { waitUntil: 'load' });
  const reset = () => page.evaluate(async ([ns]) => {
    localStorage.clear(); sessionStorage.clear();
    await new Promise((res, rej) => {
      const req = indexedDB.open('gvb-media', 1);
      req.onupgradeneeded = () => { if (!req.result.objectStoreNames.contains('blobs')) req.result.createObjectStore('blobs', { keyPath: 'id' }); };
      req.onsuccess = () => {
        const db = req.result, t = db.transaction('blobs', 'readwrite'), s = t.objectStore('blobs');
        const all = s.getAllKeys();
        all.onsuccess = () => all.result.filter(k => String(k).indexOf(ns + '/') === 0).forEach(k => s['delete'](k));
        t.oncomplete = () => { db.close(); res(); };
        t.onerror = () => rej(t.error);
      };
      req.onerror = () => rej(req.error);
    });
  }, [cfg.ns]);
  const putBlob = (role, ageMs) => page.evaluate(async ([ns, bid, age, b64]) => {
    const bin = atob(b64), bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    const blob = new Blob([bytes], { type: 'image/png' });
    await new Promise((res, rej) => {
      const req = indexedDB.open('gvb-media', 1);
      req.onsuccess = () => {
        const db = req.result, t = db.transaction('blobs', 'readwrite');
        t.objectStore('blobs').put({ id: ns + '/' + bid, blob, size: blob.size, type: 'image/png', savedAt: Date.now() - age });
        t.oncomplete = () => { db.close(); res(); };
        t.onerror = () => rej(t.error);
      };
      req.onerror = () => rej(req.error);
    });
  }, [cfg.ns, ROLE[role], ageMs, PNG]);
  const setEntries = entries => page.evaluate(e => {
    Object.keys(e).forEach(k => localStorage.setItem(k, e[k]));
  }, Object.fromEntries(Object.entries(entries).map(([k, v]) => [k, typeof v === 'string' ? v : JSON.stringify(v)])));
  const remaining = () => page.evaluate(ns => new Promise((res, rej) => {
    const req = indexedDB.open('gvb-media', 1);
    req.onsuccess = () => {
      const db = req.result, t = db.transaction('blobs', 'readonly');
      const all = t.objectStore('blobs').getAllKeys();
      all.onsuccess = () => { db.close(); res(all.result.filter(k => String(k).indexOf(ns + '/') === 0).map(k => String(k).slice(ns.length + 1))); };
      all.onerror = () => rej(all.error);
    };
    req.onerror = () => rej(req.error);
  }), cfg.ns);
  const roleOf = bid => Object.keys(ROLE).find(r => ROLE[r] === bid) || bid;

  /* One scenario: seed cold, load, wait for the page's own boot pass, read what is left. */
  const only = process.env.GC_ONLY ? process.env.GC_ONLY.split(',') : null;   // GC_ONLY=4: run just that case
  async function scenario(label, { entries, throws = false, expectKept, expectGone }) {
    if (only && !only.includes(label[0])) return;
    console.log(label);
    await blank();
    await reset();
    for (const r of ['A', 'B', 'C', 'D']) await putBlob(r, 3600e3);   // an hour old: past the grace period
    await putBlob('E', 60e3);                                         // a minute old: another tab's
    await setEntries(entries);
    if (throws) await page.evaluate(() => sessionStorage.setItem('__gcThrow', '1'));
    await page.goto(BASE + cfg.url, { waitUntil: 'load' });
    let settled = true;
    try { await page.waitForFunction(f => window[f] === true, cfg.flag, { timeout: 12000 }); }
    catch (e) { settled = false; }
    await page.waitForTimeout(400);
    ok(settled, `${label}: the page finished its boot pass (${cfg.flag})`);
    await blank();
    const left = (await remaining()).map(roleOf).sort().join('');
    expectKept.forEach(r => ok(left.includes(r), `${label}: picture ${r} is still stored (left: "${left}")`));
    expectGone.forEach(r => ok(!left.includes(r), `${label}: picture ${r} nothing refers to is deleted (left: "${left}")`));
  }

  const GONE = ['D'];

  await scenario('0 a listed good record', {
    entries: cfg.good(ref('A')), expectKept: ['A', 'E'], expectGone: GONE,
  });
  if (cfg.unlisted) {
    await scenario('1 a record stored but not in the list', {
      entries: { ...cfg.good(ref('A')), ...cfg.unlisted(ref('B')) },
      expectKept: ['A', 'B', 'E'], expectGone: GONE,
    });
  }
  await scenario('2 a damaged record', {
    entries: cfg.single ? cfg.torn(ref('C')) : { ...cfg.good(ref('A')), ...cfg.torn(ref('C')) },
    expectKept: cfg.single ? ['C', 'E'] : ['A', 'C', 'E'], expectGone: GONE,
  });
  if (!cfg.single) {
    for (const [what, text] of [['bad JSON', 'not json {'], ['null', 'null'], ['the wrong shape', '[1,null,{},["A"]]']]) {
      await scenario(`3 the list is ${what}`, {
        entries: { ...cfg.good(ref('A')), ...cfg.unlisted(ref('B')), [cfg.listKey]: text },
        expectKept: ['A', 'B', 'E'], expectGone: GONE,
      });
    }
  }
  await scenario('4 storage that throws on read', {
    entries: cfg.good(ref('A')), throws: true, expectKept: ['A', 'D', 'E'], expectGone: [],
  });

  await browser.close();
  server.close();
  console.log(`\n${cfg.code}: ${passed} passed, ${failed} failed`);
  if (failed) process.exit(1);
}
