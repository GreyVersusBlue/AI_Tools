// smoke-seen-records.mjs — 133 Figurative Language Lab and 135 Context Clues keep a seen record (WE12 part B, AI-483).
//
//   node Tools/ela-warmup/test/smoke-seen-records.mjs   (npm run test:ela-warmup-seen; port 11293)
//
// fll_seen_v1 and ccp_seen_v1 take the shape of 055's deg_seen_v1 ({ ids, cycles }, ids only). A built-in sentence is
// seen once Reveal is pressed on it or the teacher moves on from it (Next, Previous, Shuffle); a sentence merely on
// show is not. What each tool SHOWS never changes because of it: the sentences come in the same order with no record,
// with a record that holds the first ten, and with a damaged one. Nothing else is written, the other tabs write
// nothing, and a blocked or failing save is dropped without a word (these pages claim no save). Exits 1 on any failure.
import { serve, launch, prepPage, settle } from '../../board-check/harness.mjs';

const PORT = 11293;
const BASE = `http://127.0.0.1:${PORT}`;
let passed = 0, failed = 0;
const ok = (c, m) => { if (c) { passed++; return true; } failed++; console.log('  FAIL ' + m); return false; };
const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), `${m} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);

const TOOLS = [
  { name: '133', url: '/Tools/133-figurative-language-lab.html', key: 'fll_seen_v1', sel: '#view [data-id]', tab: 'name' },
  { name: '135', url: '/Tools/135-context-clues-practice.html', key: 'ccp_seen_v1', sel: '#view [data-id]', tab: 'clue' }
];
const server = await serve(PORT);
const browser = await launch();
async function open(t, { store = null, failWrites = false } = {}) {
  /* t is a tool row, or { url } for another page */
  const page = await prepPage(browser, BASE, { width: 1280, height: 900 });
  await page.addInitScript(([st, fail]) => {
    if (st && !sessionStorage.getItem('seeded')) { sessionStorage.setItem('seeded', '1'); for (const [k, v] of st) localStorage.setItem(k, v); }
    if (fail) { const real = Storage.prototype.setItem; Storage.prototype.setItem = function (k, v) { if (/_seen_v1/.test(k)) throw new DOMException('full', 'QuotaExceededError'); return real.call(this, k, v); }; }
  }, [store, failWrites]);
  await page.goto(BASE + t.url, { waitUntil: 'load' });
  await settle(page, 400);
  return page;
}
const shown = page => page.$eval('#view [data-id]', n => n.dataset.id);
const seen = (page, key) => page.evaluate(k => JSON.parse(localStorage.getItem(k) || 'null'), key);
const keys = page => page.evaluate(() => Object.keys(localStorage).filter(k => k !== 'gvb-a11y-prefs').sort());

try {
  for (const t of TOOLS) {
    // the order shown with nothing stored
    let page = await open(t);
    const order = [];
    for (let i = 0; i < 6; i++) { order.push(await shown(page)); await page.click('#nextBtn'); }
    await page.close();

    page = await open(t);
    eq(await seen(page, t.key), null, `${t.name}: opening writes no seen record`);
    const first = await shown(page);
    eq(first, order[0], `${t.name}: the first sentence is the same`);
    await page.click('#revealBtn');
    eq(await seen(page, t.key), { ids: [first], cycles: 0 }, `${t.name}: Reveal marks the sentence seen, in 055's shape`);
    await page.click('#revealBtn');
    eq((await seen(page, t.key)).ids.length, 1, `${t.name}: Hide marks nothing more`);
    await page.click('#nextBtn');
    const second = await shown(page);
    eq(second, order[1], `${t.name}: Next shows the same second sentence`);
    eq((await seen(page, t.key)).ids, [first], `${t.name}: a sentence on show and not revealed is not seen yet`);
    await page.click('#nextBtn');
    eq((await seen(page, t.key)).ids, [first, second], `${t.name}: moving on from it marks it`);
    await page.click('#prevBtn');
    eq(await shown(page), second, `${t.name}: Previous goes back`);
    eq((await seen(page, t.key)).ids, [first, second, order[2]], `${t.name}: and marks the one it left`);
    await page.click('#nextBtn'); await page.click('#nextBtn');
    eq(await shown(page), order[3], `${t.name}: two Nexts on from there`);
    await page.click('#shuffleBtn');
    eq((await seen(page, t.key)).ids, [first, second, order[2], order[3]], `${t.name}: Shuffle marks the one it left`);
    const s = await seen(page, t.key);
    ok(s.ids.every((id, i) => s.ids.indexOf(id) === i), `${t.name}: no id twice`);
    eq(Object.keys(s).sort(), ['cycles', 'ids'], `${t.name}: ids and cycles only`);
    eq((await keys(page)).filter(k => k.endsWith('_seen_v1')), [t.key], `${t.name}: the seen record is the only key added`);
    eq(page.__errs, [], `${t.name}: no errors`);
    // other tabs leave it alone
    const before = JSON.stringify(await seen(page, t.key));
    for (const tab of ['sort', 'sheet', 'bank']) { await page.evaluate(x => { const b = document.querySelector('[data-tab="' + x + '"]'); if (b) b.click(); }, tab); await settle(page, 80); }
    eq(JSON.stringify(await seen(page, t.key)), before, `${t.name}: the other tabs write nothing to it`);
    await page.close();

    // a record that holds the first ten does not change what is shown, or in what order
    const ten = order.slice(0, 6);
    page = await open(t, { store: [[t.key, JSON.stringify({ ids: ten, cycles: 2 })]] });
    const again = [];
    for (let i = 0; i < 6; i++) { again.push(await shown(page)); await page.click('#nextBtn'); }
    eq(again, order, `${t.name}: with sentences already seen the same sentences come in the same order`);
    eq((await seen(page, t.key)).cycles, 2, `${t.name}: the cycle count is kept`);
    await page.close();

    // damaged, and a save that fails
    page = await open(t, { store: [[t.key, '{"ids":"junk"']] });
    eq(await shown(page), order[0], `${t.name}: a damaged record changes nothing shown`);
    await page.click('#revealBtn');
    eq((await seen(page, t.key)), { ids: [order[0]], cycles: 0 }, `${t.name}: and is replaced by a good one`);
    await page.close();
    page = await open(t, { failWrites: true });
    await page.click('#revealBtn'); await page.click('#nextBtn');
    eq(await shown(page), order[1], `${t.name}: a save that fails does not stop the page`);
    eq(page.__errs, [], `${t.name}: and throws nothing`);
    await page.close();
  }
  {
    // 055 left open in one tab while 162 (or a second 055) marks sentences in another: the stored mark survives 055's next write
    const page = await open({ url: '/Tools/055-daily-editing-warmup-generator.html' });
    await page.waitForSelector('#nextBtn');
    await page.evaluate(() => localStorage.setItem('deg_seen_v1', JSON.stringify({ ids: ['b200', 'b201'], cycles: 0 })));
    await page.click('#nextBtn'); await settle(page, 150);
    const s = await seen(page, 'deg_seen_v1');
    ok(s && s.ids.includes('b200') && s.ids.includes('b201') && s.ids.length === 3, `055: another tab's marks stay when this tab writes its own: ${JSON.stringify(s)}`);
    // one tab alone: the bytes are what they always were (only the shown sentence)
    const alone = await open({ url: '/Tools/055-daily-editing-warmup-generator.html' });
    await alone.waitForSelector('#nextBtn');
    await alone.click('#nextBtn'); await settle(alone, 150);
    const s1 = await seen(alone, 'deg_seen_v1');
    ok(s1 && s1.ids.length === 1 && s1.cycles === 0 && Object.keys(s1).sort().join() === 'cycles,ids', `055 alone: one id and the old shape: ${JSON.stringify(s1)}`);
    // a cycle that has moved on in another tab wins over this tab's stale copy
    await page.evaluate(() => localStorage.setItem('deg_seen_v1', JSON.stringify({ ids: ['b5'], cycles: 3 })));
    await page.click('#nextBtn'); await settle(page, 150);
    const s2 = await seen(page, 'deg_seen_v1');
    eq(s2.cycles, 3, '055: a cycle that moved on elsewhere is not written back to the old count');
    await alone.close(); await page.close();
  }
} finally {
  await browser.close();
  server.close && server.close();
}
console.log(`\nela-warmup-seen: ${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
