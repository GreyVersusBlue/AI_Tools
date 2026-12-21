// smoke-packs.mjs — 051's "Classroom objects" packs in ten languages, and lang/dir on label text.
//
//   node Tools/classroom-label-maker/test/smoke-packs.mjs        (port 10599)
//
// Pins: each language fills 30 "target: English" lines, the English is the same 30 objects in every
// language, the button asks before replacing typed words, Arabic labels carry dir="rtl" and every
// label carries the list's lang, the zh/ja readings are shaped as the spec says, the page does not
// scroll sideways at 360 px, and no label text spills out of its box at three sizes.
// Screenshots (zh, ja, ko, ar, ru labels) go to SHOTS when set. Nothing here proves the words are
// right: that is the second-model check recorded in HISTORY.md. Exits 1 on any failure.

import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { SITE, serve, launch, prepPage, settle } from '../../board-check/harness.mjs';

const PORT = 10599;
const BASE = `http://127.0.0.1:${PORT}`;
const SHOTS = process.env.SHOTS || '';
let passed = 0, failed = 0;
const ok = (c, l) => { if (c) { passed++; return true; } failed++; console.log('  FAIL ' + l); return false; };
const eq = (a, b, l) => ok(JSON.stringify(a) === JSON.stringify(b), `${l} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);

const LANGS = ['es-ES', 'fr-FR', 'de-DE', 'it-IT', 'pt-BR', 'zh-CN', 'ja-JP', 'ko-KR', 'ar-SA', 'ru-RU'];
const ctx = {}; ctx.window = ctx;
vm.runInNewContext(fs.readFileSync(path.join(SITE, 'Tools/classroom-label-maker/clm-packs.js'), 'utf8'), ctx);
const P = ctx.ClmPacks;

console.log('Classroom Label Maker: packs');
eq(Object.keys(P.classroom), LANGS, 'ten languages, in the page order');
const en0 = P.classroom['es-ES'].map((r) => r[1]);
LANGS.forEach((l) => {
  const rows = P.classroom[l];
  eq(rows.length, 30, l + ' has 30 entries');
  eq(rows.map((r) => r[1]), en0, l + ' English is the same 30 objects');
  ok(rows.every((r) => r[0] && !r[0].includes(':') && r[0] === r[0].trim()), l + ' targets are non-empty with no colon');
  ok(new Set(rows.map((r) => r[0])).size === 30, l + ' has no duplicate word');
});
ok(P.classroom['zh-CN'].every((r) => /^[一-鿿]+ \([a-zāáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜü]+\)$/.test(r[0])), 'zh: Han characters then pinyin in parentheses');
ok(P.classroom['ja-JP'].every((r) => /^[぀-ヿー]+$/.test(r[0]) || /^[぀-ヿ一-鿿]+ \([ぁ-ゖー]+\)$/.test(r[0])), 'ja: kana only, or kanji word then hiragana reading');
ok(P.classroom['ko-KR'].every((r) => /^[가-힣 ]+$/.test(r[0])), 'ko: Hangul only');
ok(P.classroom['ar-SA'].every((r) => /^[ء-ي ]+$/.test(r[0]) && !/[ً-ٟـ]/.test(r[0])), 'ar: Arabic letters, no vowel marks');
ok(P.classroom['ru-RU'].every((r) => /^[а-яё ]+$/.test(r[0])), 'ru: lower-case Cyrillic, no stress marks');
eq(P.text('classroom', 'xx'), '', 'unknown language gives no text');

const server = await serve(PORT);
const browser = await launch();
const page = await prepPage(browser, BASE, { width: 1280, height: 900 });
let dialogs = [];
page.on('dialog', async (d) => { dialogs.push(d.message()); await d.accept(); });
await page.goto(`${BASE}/Tools/051-classroom-label-maker.html`, { waitUntil: 'networkidle' });
await settle(page, 300);

for (const l of LANGS) {
  await page.selectOption('#langSelect', l);
  dialogs = [];
  await page.click('#packBtn');
  const lines = (await page.inputValue('#wordInput')).split('\n');
  eq(lines.length, 30, l + ' fills 30 lines');
  eq(lines[0], P.classroom[l][0][0] + ': ' + en0[0], l + ' first line');
  await page.click('#saveWordsBtn');
  await settle(page, 150);
  eq(await page.$$eval('#printArea .label-card', (e) => e.length), 30, l + ' prints 30 labels');
  const attrs = await page.$$eval('#printArea .label-card .target', (e) => e.map((x) => [x.getAttribute('lang'), x.getAttribute('dir')]));
  ok(attrs.every((a) => a[0] === l && a[1] === (l === 'ar-SA' ? 'rtl' : null)), l + ' labels carry lang' + (l === 'ar-SA' ? ' and dir=rtl' : ' and no dir'));
  const refAttrs = await page.$$eval('#printArea .ref-sheet tbody tr td:first-child', (e) => e.map((x) => x.getAttribute('lang') + '/' + x.getAttribute('dir')));
  ok(refAttrs.length === 30 && refAttrs.every((a) => a === l + '/' + (l === 'ar-SA' ? 'rtl' : 'null')), l + ' reference sheet carries lang/dir');
  ok(dialogs.length === 1 || l === LANGS[0], l + ' asked before replacing the previous pack');
}

// asking before replacing typed words; Cancel keeps them
await page.selectOption('#langSelect', 'fr-FR');
await page.fill('#wordInput', 'mon mot: my word');
page.removeAllListeners('dialog');
let asked = 0;
page.once('dialog', async (d) => { asked++; await d.dismiss(); });
await page.click('#packBtn');
eq(asked, 1, 'typed words: the button asks');
eq(await page.inputValue('#wordInput'), 'mon mot: my word', 'Cancel keeps the typed words');
await page.fill('#wordInput', '');
page.on('dialog', (d) => { asked++; d.accept(); });
await page.click('#packBtn');
eq(asked, 1, 'an empty box is filled without asking');
eq((await page.inputValue('#wordInput')).split('\n').length, 30, 'empty box filled');

// speech text: a trailing reading is dropped for zh/ja only; the table and label keep it
async function spoken(lang, line) {
  await page.selectOption('#langSelect', lang);
  await page.fill('#wordInput', line);
  await page.click('#saveWordsBtn');
  await settle(page, 100);
  const href = await page.getAttribute('#wordTable a.test-link', 'href');
  return [new URL(href).searchParams.get('text'), await page.textContent('#wordTable td:first-child')];
}
eq(await spoken('zh-CN', '书桌 (shūzhuō): desk'), ['书桌', '书桌 (shūzhuō)'], 'zh speech drops the pinyin, the table keeps it');
eq(await spoken('ja-JP', '机 (つくえ): desk'), ['机', '机 (つくえ)'], 'ja speech drops the reading');
eq(await spoken('ja-JP', 'ボールペン: pen'), ['ボールペン', 'ボールペン'], 'ja kana word unchanged');
eq(await spoken('es-ES', 'la mesa (grande): the big table'), ['la mesa (grande)', 'la mesa (grande)'], 'es speech keeps a parenthetical');
eq(await spoken('zh-CN', '你好 (hello): hi'), ['你好', '你好 (hello)'], 'zh: Latin letters in parentheses after a word are a reading shape and are dropped');

// layout: every label's text stays inside its card, 3 sizes
for (const [w, h] of [[1280, 720], [1920, 1080], [1024, 768]]) {
  await page.setViewportSize({ width: w, height: h });
  for (const l of LANGS) {
    await page.selectOption('#langSelect', l);
    await page.fill('#wordInput', '');
    await page.click('#packBtn');
    await page.click('#saveWordsBtn');
    await settle(page, 100);
    const bad = await page.evaluate(() => {
      const out = [];
      document.querySelectorAll('#wordTable td, #wordTable th').forEach((c) => { if (c.scrollWidth > c.clientWidth + 1) out.push('table:' + c.textContent); });
      const pa = document.getElementById('printArea');
      const prev = [pa.style.cssText]; pa.style.cssText = 'display:block;position:absolute;left:0;top:0;width:7.5in;';
      pa.querySelectorAll('.label-card').forEach((c) => {
        const cr = c.getBoundingClientRect();
        c.querySelectorAll('.target,.english').forEach((t) => {
          const r = t.getBoundingClientRect();
          if (r.right > cr.right + 0.5 || r.left < cr.left - 0.5 || r.bottom > cr.bottom + 0.5 || t.scrollWidth > t.clientWidth + 1) out.push('label:' + t.textContent);
        });
      });
      pa.style.cssText = prev[0];
      return out;
    });
    eq(bad, [], `${l} text inside its box at ${w}x${h}`);
  }
}

// 360 px: no sideways scroll, with the pack loaded
await page.setViewportSize({ width: 360, height: 700 });
await page.selectOption('#langSelect', 'ar-SA');
await page.fill('#wordInput', ''); await page.click('#packBtn'); await page.click('#saveWordsBtn');
await settle(page, 200);
ok(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth), 'no sideways scroll at 360 px');

if (SHOTS) {
  fs.mkdirSync(SHOTS, { recursive: true });
  await page.setViewportSize({ width: 1920, height: 1080 });
  for (const l of ['zh-CN', 'ja-JP', 'ko-KR', 'ar-SA', 'ru-RU']) {
    await page.selectOption('#langSelect', l);
    await page.fill('#wordInput', ''); await page.click('#packBtn'); await page.click('#saveWordsBtn');
    await settle(page, 200);
    await page.screenshot({ path: path.join(SHOTS, `screen-${l}.png`) });
    await page.evaluate(() => { const pa = document.getElementById('printArea'); pa.style.cssText = 'display:block;position:absolute;left:0;top:0;width:8in;background:#fff;z-index:9999;'; });
    await page.screenshot({ path: path.join(SHOTS, `labels-${l}.png`), clip: { x: 0, y: 0, width: 800, height: 700 } });
    await page.evaluate(() => { document.getElementById('printArea').style.cssText = ''; });
  }
}

await browser.close(); server.close();
console.log(`${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
