// smoke-pictures.mjs — 057's specimen pictures (improvement list S21, part 4)
// and the AI-289 verifier's carry-overs.
//
//   node Tools/dichotomous-key-builder/test/smoke-pictures.mjs
//   FONTCONFIG_FILE=<a DejaVu-only fonts.conf> node Tools/dichotomous-key-builder/test/smoke-pictures.mjs
//
// What it holds down:
//   The Specimen pictures card lists every example specimen of the key on
//   screen once; a fresh page and a loaded starter write nothing. A picture
//   added to a starter's specimen saves the starter as a key (the picture as
//   `idb:<hash>` in its `specimenImages`, the Blob in gvb-media under dkb/,
//   downscaled to 640 px), and no other key gains the field. The projected
//   walk shows it on the result screen (keyboard B B A A to Maple), every
//   text at least 24 px and inside its box at 1280x720, 1920x1080 and
//   1024x768, the stage fitting the screen; Escape-free Exit leaves. The
//   printed worksheet and answer key show it 40 px beside the name, drawn
//   before print() is called. A name typed with other spacing or case keeps
//   its picture; Remove takes the field off; a reload shows the picture
//   again; a second tab shows a picture the first one added. A share link
//   carries no picture. A Backup & Restore file carries the picture, and
//   restoring it into an empty browser brings it back on 057. A picture the
//   browser has lost says so. IndexedDB out of room: the teacher is told and
//   nothing is saved. Carry-overs: with storage FULL a refused New key stays
//   in the menu after another key is opened, and is saved once there is
//   room; a refused share arrival never says "saved as". At 360 px the page
//   does not scroll sideways, and the card's texts stay in their boxes at
//   1280x720, 1920x1080 and 1024x768. axe finds nothing serious. No page or
//   console errors.
//
// Exits 1 on any failure.

/* global DkbStarters -- 057's starter keys, read inside page.evaluate() */
import fs from 'node:fs';
import path from 'node:path';
import { serve, launch, prepPage, settle, a11yScan, downloadText } from '../../board-check/harness.mjs';

const PORT = 9405;
const BASE = `http://127.0.0.1:${PORT}`;
const URL_PAGE = BASE + '/Tools/057-dichotomous-key-builder.html';
const URL_009 = BASE + '/Tools/009-backup-restore.html';
const KEY = 'dkb_key_v1';
const SHOTS = process.env.DKB_SHOTS || '';   // a folder: write the spec's screenshots there

let passed = 0, failed = 0;
const ok = (cond, label) => {
  if (cond) { passed++; return true; }
  failed++; console.log('  FAIL ' + label); return false;
};
const eq = (a, b, label) => ok(JSON.stringify(a) === JSON.stringify(b), `${label} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);

const server = await serve(PORT);
const browser = await launch();
const page = await prepPage(browser, BASE, { width: 1280, height: 720 });
page.__replies = [];
const onDialog = p => d => {
  const r = p.__replies && p.__replies.length ? p.__replies.shift() : false;
  if (r === false) d.dismiss(); else d.accept(typeof r === 'string' ? r : undefined);
};
page.on('dialog', onDialog(page));

const library = p => (p || page).evaluate(k => { const v = localStorage.getItem(k); return v ? JSON.parse(v).data : null; }, KEY);
const picRows = p => (p || page).evaluate(() => Array.from(document.querySelectorAll('#picList .pic-item')).map(li => ({
  key: li.getAttribute('data-specimen'),
  name: li.querySelector('.pic-name').textContent,
  img: !!li.querySelector('.pic-thumb img') && li.querySelector('.pic-thumb img').naturalWidth > 0,
  thumb: li.querySelector('.pic-thumb').textContent,
  under: li.querySelector('.pic-under').textContent
})));
const picMsg = p => (p || page).textContent('#picMsg');
const loadStarter = async id => { await page.click(`[data-starter="${id}"] button`); await settle(page, 60); };
const idbRecords = p => (p || page).evaluate(() => new Promise(res => {
  const req = indexedDB.open('gvb-media');
  req.onerror = () => res([]);
  req.onsuccess = () => {
    const db = req.result;
    if (!db.objectStoreNames.contains('blobs')) { db.close(); res([]); return; }
    const all = db.transaction('blobs').objectStore('blobs').getAll();
    all.onsuccess = () => {
      Promise.all(all.result.map(r => new Promise(done => {
        const img = new Image();
        const u = URL.createObjectURL(r.blob);
        img.onload = () => { done({ id: r.id, type: r.type, tool: r.tool, w: img.naturalWidth, h: img.naturalHeight }); URL.revokeObjectURL(u); };
        img.onerror = () => done({ id: r.id, type: r.type, tool: r.tool, w: 0, h: 0 });
        img.src = u;
      }))).then(x => { db.close(); res(x); });
    };
  };
}));
const wipe = async p => {
  await (p || page).evaluate(() => new Promise(res => {
    localStorage.clear();
    const d = indexedDB.deleteDatabase('gvb-media');
    d.onsuccess = d.onerror = d.onblocked = () => res();
  }));
};

/* A test picture, drawn in the page: a 1000 x 700 PNG (two colours, so the
   JPEG it becomes is not blank), and a second one that differs. */
const makePng = async (w, h, colour) => {
  const b64 = await page.evaluate(([w, h, c]) => {
    const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
    const x = cv.getContext('2d'); x.fillStyle = c; x.fillRect(0, 0, w, h);
    x.fillStyle = '#ffffff'; x.fillRect(w / 4, h / 4, w / 2, h / 2);
    return cv.toDataURL('image/png').split(',')[1];
  }, [w, h, colour]);
  return Buffer.from(b64, 'base64');
};
const addPicture = async (key, buffer, p) => {
  p = p || page;
  const [fc] = await Promise.all([
    p.waitForEvent('filechooser'),
    p.click(`#picList [data-specimen="${key}"] [data-pic-add]`)
  ]);
  await fc.setFiles({ name: 'specimen.png', mimeType: 'image/png', buffer });
  await p.waitForFunction(() => !/^Adding/.test(document.getElementById('picMsg').textContent), null, { timeout: 8000 });
  await settle(p, 120);
};

/* The walk stage: text sizes, boxes, the picture inside the stage, fit. */
const measureStage = () => page.evaluate(() => {
  const st = document.getElementById('walkStage');
  const sr = st.getBoundingClientRect();
  const out = { minPx: 999, outside: [], fits: st.scrollHeight <= st.clientHeight + 1, sideways: st.scrollWidth > st.clientWidth + 1, pics: [] };
  const walker = document.createTreeWalker(st, NodeFilter.SHOW_TEXT);
  let n;
  while ((n = walker.nextNode())) {
    if (!n.textContent.trim()) continue;
    const el = n.parentElement;
    if (el.closest('[hidden]') || getComputedStyle(el).display === 'none') continue;
    out.minPx = Math.min(out.minPx, parseFloat(getComputedStyle(el).fontSize));
    const range = document.createRange(); range.selectNodeContents(n);
    const r = range.getBoundingClientRect();
    const box = (el.closest('button, p, h2, figcaption, span.ws-letter') || el).getBoundingClientRect();
    if (r.left < box.left - 1 || r.right > box.right + 1 || r.top < box.top - 1 || r.bottom > box.bottom + 1) out.outside.push(n.textContent.slice(0, 30) + ' (in its box)');
    if (r.left < sr.left - 1 || r.right > sr.right + 1) out.outside.push(n.textContent.slice(0, 30) + ' (in the stage)');
  }
  st.querySelectorAll('.ws-pic img').forEach(img => {
    const r = img.getBoundingClientRect();
    out.pics.push({ alt: img.alt, w: Math.round(r.width), h: Math.round(r.height), loaded: img.naturalWidth > 0,
      inside: r.left >= sr.left - 1 && r.right <= sr.right + 1 && r.top >= sr.top - 1 });
  });
  return out;
});

console.log('Dichotomous Key Builder — specimen pictures' + (process.env.FONTCONFIG_FILE ? ' (FONTCONFIG_FILE set)' : ''));
if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });
const shot = async (name, p) => { if (SHOTS) await (p || page).screenshot({ path: path.join(SHOTS, name) }); };

await page.goto(URL_PAGE, { waitUntil: 'networkidle' });
await wipe();
await page.reload({ waitUntil: 'networkidle' });
await settle(page, 150);

/* ── 1. the card, on the sample key and a starter; nothing written ── */
eq((await picRows()).map(r => r.name), ['Earthworm', 'Jellyfish', 'Dog', 'Whale', 'Snake', 'Robin'], 'the sample key lists its six example specimens');
ok((await picRows()).every(r => r.thumb === 'No picture'), 'none has a picture');
await loadStarter('leaves');
const leafNames = await page.evaluate(() => {
  const seen = {}, out = [];
  DkbStarters.byId('leaves').steps.forEach(s => ['a', 'b'].forEach(L => {
    if (s[L].leadsTo) return;
    s[L].examples.split(',').map(x => x.trim()).filter(Boolean).forEach(n => { if (!seen[n.toLowerCase()]) { seen[n.toLowerCase()] = 1; out.push(n); } });
  }));
  return out;
});
eq((await picRows()).map(r => r.name), leafNames, 'the leaves starter lists every example specimen once, in key order');
eq(await page.evaluate(() => localStorage.length), 0, 'a fresh page and a loaded starter write nothing');

/* ── 2. add a picture to a starter's specimen: it saves the starter ── */
const png1 = await makePng(1000, 700, '#2e7d32');
await addPicture('red maple', png1);
eq(await picMsg(), 'Added the picture of Red maple.', 'the card says the picture was added');
let lib = await library();
ok(lib && lib.list.length === 1 && lib.list[0].name === 'Tree leaves (eastern United States)', 'adding a picture saved the starter as a key named after it');
const ref1 = lib && lib.list[0].specimenImages && lib.list[0].specimenImages['red maple'];
ok(/^idb:h[0-9a-f]{32}$/.test(ref1 || ''), 'the key holds an idb: content-hash reference under the lower-cased name: ' + ref1);
eq(Object.keys(lib.list[0].specimenImages), ['red maple'], 'and nothing else in specimenImages');
let recs = await idbRecords();
eq(recs.map(r => r.id), ['dkb/' + (ref1 || '').slice(4)], 'gvb-media holds the one picture under dkb/');
ok(recs[0] && recs[0].type === 'image/jpeg' && recs[0].tool === 'dichotomous-key-builder', 'as a JPEG owned by this tool');
eq(recs[0] && [recs[0].w, recs[0].h], [640, 448], 'downscaled to 640 px on the long edge');
let row = (await picRows()).find(r => r.key === 'red maple');
ok(row && row.img, 'the card shows the picture beside the name');
ok(/^Change picture$/.test(await page.textContent('#picList [data-specimen="red maple"] [data-pic-add]')), 'and offers to change or remove it');
if (SHOTS) {
  for (const [w, h] of [[1920, 1080], [1280, 720]]) {
    await page.setViewportSize({ width: w, height: h });
    await page.evaluate(() => window.scrollTo(0, 0)); await settle(page, 120);
    await shot(`shelf-${w}.png`);
    await page.evaluate(() => document.getElementById('picCard').scrollIntoView()); await settle(page, 120);
    await shot(`pictures-card-${w}.png`);
  }
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.evaluate(() => window.scrollTo(0, 0)); await settle(page, 80);
}

/* ── 3. the projected walk shows it on the result ── */
const present = async () => {
  await page.click('#presentWalkBtn');
  await page.waitForFunction(() => document.getElementById('walkStage').classList.contains('is-fullscreen'));
  await settle(page, 100);
};
const exitWalk = async () => {
  await page.click('#wsExitBtn');
  await page.waitForFunction(() => !document.getElementById('walkStage').classList.contains('is-fullscreen'));
  await settle(page, 80);
};
for (const [w, h] of [[1280, 720], [1920, 1080], [1024, 768]]) {
  await page.setViewportSize({ width: w, height: h });
  await settle(page, 80);
  await present();
  if (w === 1920) await shot('walk-couplet-1920.png');
  if (w === 1280) await shot('walk-couplet-1280.png');
  for (const k of ['b', 'b', 'a', 'a']) { await page.keyboard.press(k); await settle(page, 30); }
  await settle(page, 200);
  eq(await page.evaluate(() => (document.querySelector('#walkStage .ws-result-name') || {}).textContent), 'Maple', `${w}x${h}: B B A A walks to Maple`);
  const m = await measureStage();
  eq(m.pics.map(p => p.alt), ['Picture of Red maple'], `${w}x${h}: the result shows the picture of Red maple`);
    ok(m.pics.every(p => p.loaded && p.inside && p.h >= 90), `${w}x${h}: drawn, inside the stage, at least 90 px tall (${JSON.stringify(m.pics)})`);
  ok(m.pics.every(p => p.h >= h * 0.36), `${w}x${h}: a lone picture is big on the projected result, at least 36% of the screen height (${m.pics.map(p => p.h + ' of ' + h).join(', ')})`);
  ok(m.minPx >= 24, `${w}x${h}: all stage text at least 24 px (${m.minPx})`);
  eq(m.outside, [], `${w}x${h}: every stage text inside its box`);
  ok(m.fits && !m.sideways, `${w}x${h}: the stage fits the screen`);
  if (w === 1920) await shot('walk-result-picture-1920.png');
  if (w === 1280) await shot('walk-result-picture-1280.png');
  if (w === 1280) {
    /* a result whose specimens have no picture shows none */
    await page.keyboard.press('r'); await settle(page, 30);
    await page.keyboard.press('a'); await settle(page, 60);
    eq((await measureStage()).pics, [], 'a result with no pictures shows none');
  }
  await exitWalk();
}
await page.setViewportSize({ width: 1280, height: 720 });
await settle(page, 100);

/* ── 4. print: 40 px beside the name, drawn before print() ── */
await page.evaluate(() => {
  window.__printed = [];
  window.print = () => {
    const imgs = Array.from(document.querySelectorAll('#printArea img.spec-thumb'));
    window.__printed.push(imgs.map(i => ({ loaded: i.complete && i.naturalWidth > 0, cell: i.parentElement.textContent })));
  };
});
await page.click('#printBtn');
await page.waitForFunction(() => window.__printed.length === 1, null, { timeout: 5000 });
const printed = await page.evaluate(() => window.__printed[0]);
eq(printed.map(p => p.cell), ['Red maple', 'Red maple'], 'the worksheet and the answer key each show the picture beside Red maple');
ok(printed.every(p => p.loaded), 'both drawn before print() was called');
await page.emulateMedia({ media: 'print' });
const printBox = await page.evaluate(() => Array.from(document.querySelectorAll('#printArea img.spec-thumb')).map(i => {
  const r = i.getBoundingClientRect(); return [Math.round(r.width), Math.round(r.height), getComputedStyle(i).visibility];
}));
eq(printBox, [[40, 40, 'visible'], [40, 40, 'visible']], 'on paper each is 40 px square and visible');
const otherRows = await page.evaluate(() => Array.from(document.querySelectorAll('#printArea table.spec-table tbody tr')).filter(tr => !tr.querySelector('img')).length);
ok(otherRows > 0, 'specimens with no picture print as before, name only');
if (SHOTS) await page.screenshot({ path: path.join(SHOTS, 'print-worksheet.png'), fullPage: true });
await page.emulateMedia({ media: 'screen' });
const pdf = await page.pdf({ format: 'Letter' });
ok(pdf.length > 1000, 'Chromium prints it (PDF ' + pdf.length + ' bytes)');

/* ── 5. the name, typed another way, keeps its picture; Remove ── */
await page.evaluate(() => {
  const inp = Array.from(document.querySelectorAll('#stepsWrap input[data-field="examples"]')).find(i => /Red maple/.test(i.value));
  inp.focus(); inp.value = inp.value.replace('Red maple', ' red   MAPLE'); inp.dispatchEvent(new Event('input', { bubbles: true }));
});
await settle(page, 80);
row = (await picRows()).find(r => r.key === 'red maple');
ok(row && row.img && row.name === 'red   MAPLE', 'retyped as " red   MAPLE" it is the same specimen and keeps its picture');
await page.click('#picList [data-specimen="red maple"] [data-pic-remove]');
await settle(page, 80);
lib = await library();
ok(lib && !('specimenImages' in lib.list[0]), 'Remove takes the last picture off and the field with it');
eq(await picMsg(), 'Removed the picture of red   MAPLE.', 'and says so');

/* ── 6. two pictures, a reload, a second tab ── */
const png2 = await makePng(500, 900, '#6d4c41');
await addPicture('red maple', png1);
await addPicture('sugar maple', png2);
lib = await library();
eq(Object.keys(lib.list[0].specimenImages).sort(), ['red maple', 'sugar maple'], 'two pictures on the key');
const ctx = page.context();
const tab2 = await ctx.newPage();
tab2.on('dialog', onDialog(tab2));
await tab2.goto(URL_PAGE, { waitUntil: 'networkidle' });
await settle(tab2, 250);
ok((await picRows(tab2)).filter(r => r.img).map(r => r.key).sort().join() === 'red maple,sugar maple', 'a reload (a second tab) shows both pictures');
await addPicture('white oak', png2, page);
await settle(tab2, 300);
ok((await picRows(tab2)).find(r => r.key === 'white oak').img, 'a picture added in one tab shows in the other');
eq(await picMsg(tab2), 'The pictures of this key were changed in another tab.', 'and that tab says so');
await tab2.close();

/* ── 7. a share link carries no picture ── */
const link = await (async () => {
  await page.click('#shareBtn');
  await settle(page, 250);
  return page.evaluate(() => {
    let captured = null;
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: t => { captured = t; return Promise.resolve(); } } });
    document.querySelector('.share-sheet button[data-share="copy"]').click();
    return new Promise(r => setTimeout(() => { window.Share.close(); r(captured); }, 60));
  });
})();
const payload = await page.evaluate(u => StateLink.decodeState(new URL(u).searchParams.get('key')), link);
eq(Object.keys(payload).sort(), ['steps', 'title'], 'the share link carries title and steps only');
ok(!/idb:|data:image/.test(JSON.stringify(payload)), 'and no picture or reference');

/* ── 8. Backup & Restore round trip ── */
const before = await library();
await page.goto(URL_009, { waitUntil: 'networkidle' });
await settle(page, 400);
const backupText = await downloadText(page, '#downloadBtn');
const backup = JSON.parse(backupText);
ok(backupText.includes('"dkb_key_v1"') && backupText.includes('dkb/' + ref1.slice(4)), 'the backup file holds the key and its pictures');
await wipe();
const file = path.join(process.env.TMPDIR || path.join(process.env.HOME, '.cache'), 'dkb-backup-' + PORT + '.json');
fs.writeFileSync(file, JSON.stringify(backup));
await page.reload({ waitUntil: 'networkidle' });
await settle(page, 300);
await page.setInputFiles('#fileInput', file);
await settle(page, 600);
/* 009 restores a database only when its row is ticked (off by default) */
await page.check('.restore-idb-check[data-db="gvb-media"]');
await page.click('#restoreBtn');
await settle(page, 1200);
fs.unlinkSync(file);
await page.goto(URL_PAGE, { waitUntil: 'networkidle' });
await settle(page, 400);
eq(await library(), before, 'restoring into an empty browser brings the key back as it was');
ok((await picRows()).filter(r => r.img).map(r => r.key).sort().join() === 'red maple,sugar maple,white oak', 'and its three pictures show on 057');

/* ── 9. a picture this browser has lost says so ── */
await page.evaluate(() => new Promise(res => { const d = indexedDB.deleteDatabase('gvb-media'); d.onsuccess = d.onerror = d.onblocked = () => res(); }));
await page.reload({ waitUntil: 'networkidle' });
await settle(page, 300);
row = (await picRows()).find(r => r.key === 'red maple');
ok(row && !row.img && row.thumb === 'Not on this device' && /not in this browser/.test(row.under), 'a lost picture says it is not on this device');
ok((await library()).list[0].specimenImages['red maple'] === ref1, 'and its reference is left alone (nothing deleted by a read)');

/* ── 10. IndexedDB out of room: told, nothing saved ── */
const libBefore = JSON.stringify(await library());
await page.evaluate(() => {
  window.__realPut = IDBObjectStore.prototype.put;
  IDBObjectStore.prototype.put = function () { throw new DOMException('full', 'QuotaExceededError'); };
});
await addPicture('sweetgum', png1);
ok(/no room left/.test(await picMsg()), 'IndexedDB out of room: the card says there is no room: ' + JSON.stringify(await picMsg()));
eq(JSON.stringify(await library()), libBefore, 'and nothing was saved');
await page.evaluate(() => { IDBObjectStore.prototype.put = window.__realPut; });

/* ── 11. carry-overs: storage FULL ── */
await page.evaluate(() => {
  window.__realSetItem = Storage.prototype.setItem;
  Storage.prototype.setItem = function (k, v) {
    if (k === 'dkb_key_v1') { const e = new Error('full'); e.name = 'QuotaExceededError'; e.code = 22; throw e; }
    return window.__realSetItem.call(this, k, v);
  };
});
page.__replies = ['Will not fit'];
await page.click('#newKeyBtn');
await settle(page, 100);
ok(/^Not saved on this device/.test(await page.textContent('#keyMsg')), 'storage full: New says it was not saved');
const firstId = (await library()).list[0].id;
await page.selectOption('#keySelect', firstId);
await settle(page, 100);
let menu = await page.evaluate(() => Array.from(document.querySelectorAll('#keySelect option')).map(o => o.textContent));
ok(menu.includes('Will not fit'), 'the unsaved New key is still in the menu after another key is opened: ' + JSON.stringify(menu));
await page.evaluate(() => { Storage.prototype.setItem = window.__realSetItem; });
await page.fill('#keyTitle', 'Tree leaves, edited');
await settle(page, 100);
eq((await library()).list.map(e => e.name), ['Tree leaves (eastern United States)', 'Will not fit'], 'once there is room, the next write saves it too');
/* a refused share arrival never says "saved as" */
await page.evaluate(() => {
  Storage.prototype.setItem = function (k, v) {
    if (k === 'dkb_key_v1') { const e = new Error('full'); e.name = 'QuotaExceededError'; e.code = 22; throw e; }
    return window.__realSetItem.call(this, k, v);
  };
});
const arrival = await page.evaluate(() => StateLink.buildShareUrl('key', { title: 'Rocks', steps: [{ id: 'q1', a: { text: 'Shiny', leadsTo: '', result: 'Mineral', examples: 'Mica' }, b: { text: 'Dull', leadsTo: '', result: 'Rock', examples: 'Shale' } }] }, { base: location.origin + location.pathname }));
await page.addInitScript(() => {
  const real = Storage.prototype.setItem;
  Storage.prototype.setItem = function (k, v) {
    if (k === 'dkb_key_v1') { const e = new Error('full'); e.name = 'QuotaExceededError'; e.code = 22; throw e; }
    return real.call(this, k, v);
  };
});
await page.goto(arrival, { waitUntil: 'networkidle' });
await settle(page, 200);
const note = await page.textContent('#shareNote');
ok(/^Not saved on this device: the shared key — “Rocks”, 1 couplets is open here as “Rocks”/.test(note) && !/saved as/.test(note), 'a refused arrival says it is open here, not "saved as": ' + JSON.stringify(note));
const pageErrs = page.__errs.slice();
await page.close();

/* ── 12. layout: 360 px, the card at three sizes, axe ── */
const page2 = await prepPage(browser, BASE, { width: 1280, height: 720 });
page2.on('dialog', onDialog(page2));
await page2.goto(URL_PAGE, { waitUntil: 'networkidle' });
await settle(page2, 300);
/* a new browser context: start from the leaves key again, with three pictures */
await page2.click('[data-starter="leaves"] button');
await settle(page2, 60);
for (const k of ['red maple', 'white oak', 'american elm']) await addPicture(k, png1, page2);
ok((await picRows(page2)).filter(r => r.img).length === 3, 'three pictures on the card');
const measureOn = p => p.evaluate(() => {
  const card = document.getElementById('picCard');
  const cr = card.getBoundingClientRect();
  const out = { outside: [], overlaps: [] };
  const walker = document.createTreeWalker(card, NodeFilter.SHOW_TEXT);
  let n;
  while ((n = walker.nextNode())) {
    if (!n.textContent.trim()) continue;
    const el = n.parentElement;
    if (el.closest('[hidden]')) continue;
    const range = document.createRange(); range.selectNodeContents(n);
    const r = range.getBoundingClientRect();
    const box = (el.closest('button, .pic-thumb, .pic-name, .pic-under, p, h2') || el).getBoundingClientRect();
    if (r.left < box.left - 1 || r.right > box.right + 1 || r.top < box.top - 1 || r.bottom > box.bottom + 1) out.outside.push(n.textContent.slice(0, 30));
    if (r.left < cr.left - 1 || r.right > cr.right + 1) out.outside.push(n.textContent.slice(0, 30) + ' (card)');
  }
  const items = Array.from(card.querySelectorAll('.pic-item')).map(li => li.getBoundingClientRect());
  for (let i = 0; i < items.length; i++) for (let j = i + 1; j < items.length; j++) {
    const a = items[i], b = items[j];
    if (a.bottom > b.top + 1 && b.bottom > a.top + 1 && a.right > b.left + 1 && b.right > a.left + 1) out.overlaps.push(i + '/' + j);
  }
  return out;
});
/* the longest name a teacher might type, too */
await page2.evaluate(() => {
  const inp = document.querySelector('#stepsWrap input[data-field="examples"]');
  inp.value = inp.value + ', Northern red oak from the schoolyard fence line by the bus loop';
  inp.dispatchEvent(new Event('input', { bubbles: true }));
});
await settle(page2, 100);
for (const [w, h] of [[1280, 720], [1920, 1080], [1024, 768], [360, 740]]) {
  await page2.setViewportSize({ width: w, height: h });
  await settle(page2, 150);
  const m = await measureOn(page2);
  eq(m.outside, [], `${w}x${h}: every text in the picture card inside its box`);
  eq(m.overlaps, [], `${w}x${h}: no two picture rows overlap`);
  if (w === 360) {
    ok(await page2.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth), '360 px: the page does not scroll sideways');
  }
}
await page2.setViewportSize({ width: 1280, height: 720 });
await settle(page2, 100);
const ax = await a11yScan(page2, { include: '#picCard' });
eq((ax || []).map(v => v.id), [], 'axe: nothing serious in the picture card');
/* AI-306: a description holding & < > " ' comes back from the editor exactly as typed (escapeAttr escapes all five) */
{
  const NASTY = `A & B <i>x</i> "q" 'z' &amp; &#39; </textarea><b>`;
  await page2.evaluate(v => { const i = document.querySelector('input[data-field="text"]'); i.value = v; i.dispatchEvent(new Event('input', { bubbles: true })); i.dispatchEvent(new Event('change', { bubbles: true })); }, NASTY);
  await settle(page2, 300);
  await page2.reload(); await settle(page2, 400);
  eq(await page2.$eval('input[data-field="text"]', i => i.value), NASTY, 'a couplet description with & < > " and \' reads back exactly after a reload');
  eq(await page2.evaluate(() => document.querySelectorAll('#stepsWrap b, #stepsWrap i').length), 0, 'and no markup it carried became an element');
}
eq(pageErrs, [], 'no page or console errors on the first page');
eq(page2.__errs, [], 'no page or console errors on the second page');

await browser.close();
server.close();
console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
