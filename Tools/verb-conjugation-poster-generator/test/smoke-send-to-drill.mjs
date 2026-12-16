// smoke-send-to-drill.mjs — WG17 (AI-361): 079's "Send to Vocab & Conjugation Drill" row.
//
//   node Tools/verb-conjugation-poster-generator/test/smoke-send-to-drill.mjs     (port 9831; npm run test:verb-poster-send)
//
// Held here:
//   1. the share sheet has the Send row after the four it always has, and it opens 039 with ?set=;
//   2. the set is a conjugation set whose entries are the poster's panels and whose forms are the poster's, a form
//      the teacher edited and a verb added with "Add a verb" included (nothing is recomputed);
//   3. 039 opens that link: the set is saved under the poster's name, in conjugation mode with the language
//      preset, the forms in its grid and the poster untouched;
//   4. a poster with no verb says so and opens nothing;
//   5. an old saved poster (no verb, lang or tense) still sends by panel name with the forms it has;
//   6. the sheet is axe-clean with the extra row (light and dark).
import { serve, launch, prepPage, settle, a11yScan } from '../../board-check/harness.mjs';

const PORT = 9831;
const BASE = `http://127.0.0.1:${PORT}`;
const SENDER = BASE + '/Tools/079-verb-conjugation-poster-generator.html';
let passed = 0, failed = 0;
const ok = (c, l) => { if (c) { passed++; return true; } failed++; console.log('  FAIL ' + l); return false; };
const eq = (a, b, l) => ok(JSON.stringify(a) === JSON.stringify(b), `${l} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);

const server = await serve(PORT);
const browser = await launch();
const page = await prepPage(browser, BASE, { width: 1400, height: 1000 });
const errors = [];
page.on('pageerror', e => errors.push(String(e)));
page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
page.on('dialog', d => d.accept());
await page.goto(SENDER);
await settle(page);

const rows = async () => {
  await page.click('#shareBtn'); await settle(page, 250);
  return page.$$eval('.share-sheet-rows button', bs => bs.map(b => b.getAttribute('data-share')));
};
const closeSheet = async () => { await page.keyboard.press('Escape'); await settle(page, 150); };
async function sendOnce() {
  return page.evaluate(() => {
    const opened = [];
    window.open = (url, target, features) => { opened.push({ url, target, features }); return {}; };
    document.querySelector('.share-sheet button[data-share="send:vocab-conjugation-drill"]').click();
    return { opened, status: document.querySelector('.share-sheet-status').textContent };
  });
}

// 1-2: a template poster, one edited form, one added verb
await page.selectOption('#templateSelect', 'es_reflexive'); await page.click('#loadTemplateBtn'); await settle(page);
await page.fill('#panelsWrap .panel-block:nth-child(2) [data-idx="0"]', 'me visto (edited)');
await page.selectOption('#addVerbLang', 'es'); await page.selectOption('#addVerbTense', 'present');
await page.fill('#addVerbInf', 'bailar'); await page.fill('#addVerbGloss', 'to dance'); await page.click('#addVerbBtn'); await settle(page);
const posterForms = await page.$$eval('#panelsWrap .panel-block', bs => bs.map(b => Array.from(b.querySelectorAll('[data-idx]')).map(i => i.value)));
const posterPersons = await page.$$eval('#personsWrap input', is => is.map(i => i.value));

const r = await rows();
ok(r.includes('send:vocab-conjugation-drill'), 'the sheet has the Send row: ' + JSON.stringify(r));
ok(r.indexOf('send:vocab-conjugation-drill') > r.indexOf('download'), 'after the four it always has');
eq(await page.textContent('.share-sheet button[data-share="send:vocab-conjugation-drill"] span'), 'Send to Vocab & Conjugation Drill', 'with the entry\'s label');
const sent = await sendOnce();
eq(sent.opened.length, 1, 'one tab opened');
const url = sent.opened[0] && sent.opened[0].url;
ok(url && url.indexOf(BASE + '/Tools/039-vocab-conjugation-drill.html?set=') === 0, 'at 039 with ?set=: ' + url);
eq(sent.opened[0].features, undefined, 'opened plainly: noopener would make window.open return null, and the opener is cut by hand');
const payload = await page.evaluate(u => window.StateLink.decodeState(new URL(u).searchParams.get('set')), url);
eq(payload.mode, 'conjugation', 'a conjugation set');
eq(payload.langPreset, 'spanish', 'Spanish preset');
eq(payload.persons, posterPersons, 'the poster\'s person labels');
eq(payload.conjugations.map(c => c.forms), posterForms, 'the forms are exactly the poster\'s, edit and added verb included');
ok(payload.conjugations[1].forms[0] === 'me visto (edited)', 'the teacher\'s edit rides along, not recomputed');
eq(payload.conjugations.map(c => c.infinitive), ['levantarse', 'vestirse', 'ducharse', 'bailar'], 'infinitives, not panel labels');
eq(payload.conjugations.map(c => c.tense), ['Present', 'Present', 'Present', 'Present'], 'with the tense named');
ok(payload.conjugations.every(c => c.irregular === false && c.id), 'each with an id and irregular off');
await closeSheet();

// 3: 039 takes it
const recv = await prepPage(browser, BASE, { width: 1400, height: 1000 });
recv.on('dialog', d => d.accept());
recv.on('pageerror', e => errors.push('039: ' + e));
await recv.goto(url); await settle(recv, 500);
const got = await recv.evaluate(() => {
  const name = localStorage.getItem('gvb-vocab-conj:current');
  const data = Object.keys(localStorage).filter(k => k.indexOf('gvb-vocab-conj:data:') === 0).map(k => localStorage.getItem(k));
  return { name, data: data.map(d => { try { return JSON.parse(d); } catch (e) { return d; } }), preset: document.getElementById('langPresetSelect').value, note: (document.getElementById('shareNote') || {}).textContent };
});
ok(got.name && /Reflexive Verbs/.test(got.name), '039 filed it under the poster\'s name: ' + got.name);
ok(got.data.length === 1, '039 holds the one set');
const rec = got.data[0] && (got.data[0].data || got.data[0]);
eq(rec.conjugations.map(c => c.forms), posterForms, '039 stored the poster\'s forms');
eq(got.preset, 'spanish', '039 shows the Spanish accent row');
ok(await recv.evaluate(() => Array.from(document.querySelectorAll('input,textarea')).some(i => i.value === 'me visto (edited)')), 'and its editor shows the edited form');
ok(await recv.evaluate(() => document.body.innerText.includes('levantarse')), 'and the verb names');
await recv.close();
ok(await page.evaluate(() => JSON.parse(localStorage.getItem('vcp_poster_v1')).panels.length) === 4, 'the poster here is untouched');

// 4: no verbs
await page.evaluate(() => { const s = JSON.parse(localStorage.getItem('vcp_poster_v1')); s.panels = []; localStorage.setItem('vcp_poster_v1', JSON.stringify(s)); });
await page.reload(); await settle(page);
await rows();
const none = await sendOnce();
eq(none.opened.length, 0, 'an empty poster opens nothing');
ok(/no verbs to send/i.test(none.status), 'and the sheet says so: ' + none.status);
await closeSheet();

// 5: an old poster (no verb / lang / tense)
await page.evaluate(() => localStorage.setItem('vcp_poster_v1', JSON.stringify({ title: 'Old poster', colorPanels: true,
  persons: ['yo', 'tú', 'él', 'nosotros', 'vosotros', 'ellos'], panels: [{ id: 'a', name: 'hablar (to speak)', color: 'auto', forms: ['hablo', 'hablas', 'habla', 'hablamos', 'habláis', 'hablan'] }] })));
await page.reload(); await settle(page);
await rows();
const old = await sendOnce();
const op = old.opened[0] && await page.evaluate(u => window.StateLink.decodeState(new URL(u).searchParams.get('set')), old.opened[0].url);
ok(op && op.conjugations[0].infinitive === 'hablar (to speak)' && op.conjugations[0].forms[0] === 'hablo', 'an old poster sends by panel name with its forms');
eq(op && op.langPreset, 'spanish', 'and the default preset');
await closeSheet();

// 6: axe with the row, both themes
await rows();
eq((await a11yScan(page)).map(h => h.id || h), [], 'axe: sheet with the Send row, light');
await closeSheet();
await page.evaluate(() => document.documentElement.setAttribute('data-theme', 'dark'));
await rows();
eq((await a11yScan(page)).map(h => h.id || h), [], 'axe: sheet with the Send row, dark');
eq(errors, [], 'no console errors');

await browser.close(); server.close();
console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
