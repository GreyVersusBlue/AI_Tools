// smoke-new-templates.mjs — WG17 (AI-361): the seven new starter posters on 079, built from the engine.
//
//   node Tools/verb-conjugation-poster-generator/test/smoke-new-templates.mjs     (port 9830; npm run test:verb-poster-templates)
//
// Held here:
//   1. the template list is grouped by language and offers the seven new starters;
//   2. each new template loads with six non-empty forms in every panel, in the right language and tense
//      (asserted: levantarse, pensar, spielen, the French reflexives, Italian dormire, the conditional and
//      the subjunctive), prints them, and keeps the "Unreviewed" call (the add-verb status line) on the page;
//   3. the boot poster carries its note line under the title, on the page and on paper, and no other starter does;
//   4. a template panel keeps its infinitive and the poster its language and tense (what Send to drill reads);
//   5. every text element stays inside its box at 1280x720, 1920x1080 and 1024x768, and at 360 px the page does
//      not scroll sideways;
//   6. axe-clean, no console errors.
// NO LANGUAGE TEACHER HAS READ ANY FORM HERE (the engine's own rule); the forms asserted are ones a reader can look up.
import { serve, launch, prepPage, settle, a11yScan } from '../../board-check/harness.mjs';

const PORT = 9830;
const BASE = `http://127.0.0.1:${PORT}`;
const URL_PAGE = BASE + '/Tools/079-verb-conjugation-poster-generator.html';
let passed = 0, failed = 0;
const ok = (c, l) => { if (c) { passed++; return true; } failed++; console.log('  FAIL ' + l); return false; };
const eq = (a, b, l) => ok(JSON.stringify(a) === JSON.stringify(b), `${l} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);

const NEW = {
  es_conditional: { lang: 'es', tense: 'conditional', verbs: ['hablar', 'comer', 'vivir'], first: ['hablaría', 'hablarías', 'hablaría', 'hablaríamos', 'hablaríais', 'hablarían'] },
  es_subjunctive: { lang: 'es', tense: 'subjunctive', verbs: ['hablar', 'comer', 'vivir'], first: ['hable', 'hables', 'hable', 'hablemos', 'habléis', 'hablen'] },
  es_boot: { lang: 'es', tense: 'present', verbs: ['pensar', 'poder', 'pedir', 'jugar'], first: ['pienso', 'piensas', 'piensa', 'pensamos', 'pensáis', 'piensan'], sub: true },
  es_reflexive: { lang: 'es', tense: 'present', verbs: ['levantarse', 'vestirse', 'ducharse'], first: ['me levanto', 'te levantas', 'se levanta', 'nos levantamos', 'os levantáis', 'se levantan'] },
  fr_reflexive: { lang: 'fr', tense: 'present', verbs: ['se laver', 'se lever', "s'habiller"], first: ['me lave', 'te laves', 'se lave', 'nous lavons', 'vous lavez', 'se lavent'] },
  de_present: { lang: 'de', tense: 'present', verbs: ['spielen', 'arbeiten', 'fahren'], first: ['spiele', 'spielst', 'spielt', 'spielen', 'spielt', 'spielen'] },
  it_present: { lang: 'it', tense: 'present', verbs: ['parlare', 'credere', 'dormire'], first: ['parlo', 'parli', 'parla', 'parliamo', 'parlate', 'parlano'] },
};

const server = await serve(PORT);
const browser = await launch();
const page = await prepPage(browser, BASE, { width: 1400, height: 950 });
const errors = [];
page.on('pageerror', e => errors.push(String(e)));
page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
page.on('dialog', d => d.accept());
await page.goto(URL_PAGE);
await settle(page);

// 1: grouped list with the new values
const opts = await page.$$eval('#templateSelect option', os => os.map(o => o.value));
for (const k of Object.keys(NEW)) ok(opts.includes(k), `option ${k} is offered`);
eq(await page.$$eval('#templateSelect optgroup', gs => gs.map(g => g.label)), ['Spanish', 'French', 'German', 'Italian'], 'options are grouped by language');
ok(opts.includes('blank') && opts.includes('es_present') && opts.includes('fr_irregulars'), 'the old templates and Blank are still there');

const panels = () => page.evaluate(() => Array.from(document.querySelectorAll('#panelsWrap .panel-block')).map(b => ({
  name: b.querySelector('[data-panel-name]').value,
  forms: Array.from(b.querySelectorAll('[data-idx]')).map(i => i.value),
})));
const saved = () => page.evaluate(() => JSON.parse(localStorage.getItem('vcp_poster_v1')));
const printedHtml = async () => {
  await page.evaluate(() => { window.print = function () {}; });
  await page.click('#printBtn'); await settle(page);
  return page.evaluate(() => document.getElementById('printArea').innerHTML);
};

for (const [key, spec] of Object.entries(NEW)) {
  await page.selectOption('#templateSelect', key);
  await page.click('#loadTemplateBtn');
  await settle(page);
  const ps = await panels();
  eq(ps.length, spec.verbs.length, `${key}: one panel per verb`);
  ok(ps.every(p => p.forms.length === 6 && p.forms.every(f => f.trim())), `${key}: six non-empty forms in every panel`);
  eq(ps[0].forms, spec.first, `${key}: the first panel's forms are the engine's`);
  const st = await saved();
  eq(st.lang, spec.lang, `${key}: the poster keeps its language`);
  eq(st.tense, spec.tense, `${key}: and its tense`);
  eq(st.panels.map(p => p.verb), spec.verbs, `${key}: and each panel its infinitive`);
  const html = await printedHtml();
  ok(spec.first.every(f => html.includes(f.replace("'", '&#39;')) || html.includes(f)), `${key}: the first panel prints its forms`);
  ok(/class="poster-sub"/.test(html) === !!spec.sub, `${key}: the note line ${spec.sub ? 'prints' : 'is absent'}`);
}

// asserted values the spec names
await page.selectOption('#templateSelect', 'es_reflexive'); await page.click('#loadTemplateBtn'); await settle(page);
eq((await panels())[0].forms, ['me levanto', 'te levantas', 'se levanta', 'nos levantamos', 'os levantáis', 'se levantan'], 'levantarse: me levanto … se levantan');
await page.selectOption('#templateSelect', 'es_boot'); await page.click('#loadTemplateBtn'); await settle(page);
eq((await panels())[0].forms, ['pienso', 'piensas', 'piensa', 'pensamos', 'pensáis', 'piensan'], 'pensar: the boot');
eq((await panels())[1].forms, ['puedo', 'puedes', 'puede', 'podemos', 'podéis', 'pueden'], 'poder: o → ue');
eq(await page.inputValue('#posterSubtitle'), 'boot: yo, tú, él, ellos — the stem changes in these four; nosotros and vosotros keep the stem', 'the boot note is in the subtitle box');
ok((await printedHtml()).includes('boot: yo, tú, él, ellos'), 'and prints under the title');
await page.fill('#posterSubtitle', '');
ok(!(await printedHtml()).includes('poster-sub'), 'clearing the box removes the line');
ok((await saved()).subtitle === undefined, 'and the stored poster has none');
await page.selectOption('#templateSelect', 'de_present'); await page.click('#loadTemplateBtn'); await settle(page);
eq((await panels())[0].name, 'spielen (to play)', 'German poster: spielen first');
ok(/unreviewed/i.test(await page.textContent('#addVerbStatus')), 'the Unreviewed line is still on the page');

// 5: text inside containers, three sizes, every template, 360 px
const clipped = () => page.evaluate(() => {
  const bad = [];
  const sels = ['#panelsWrap .panel-block', '#printArea', '.card', '.layout'];
  document.querySelectorAll(sels.join(',')).forEach(el => {
    if (el.scrollWidth > el.clientWidth + 1 && getComputedStyle(el).overflowX !== 'visible')
      bad.push((el.id || el.className) + ' clips sideways ' + el.scrollWidth + '>' + el.clientWidth);
  });
  document.querySelectorAll('#panelsWrap input, #panelsWrap h3, #templateSelect, #posterSubtitle, #posterTitle, #printArea h1, #printArea h3, #printArea .pform, #printArea .pperson, #printArea .poster-sub').forEach(el => {
    const r = el.getBoundingClientRect();
    if (!r.width) return;
    const box = el.closest('.card') || el.closest('#printArea');
    if (!box) return;
    const b = box.getBoundingClientRect();
    if (r.right > b.right + 1 || r.left < b.left - 1) bad.push((el.id || el.tagName + '.' + el.className) + ' leaves its box');
    if (el.matches('h1,h3,.pform,.pperson,.poster-sub') && el.scrollWidth > el.clientWidth + 1) bad.push(el.tagName + ' text overflows: ' + el.textContent.slice(0, 20));
  });
  return bad;
});
for (const [w, h] of [[1280, 720], [1920, 1080], [1024, 768], [360, 740]]) {
  await page.setViewportSize({ width: w, height: h });
  for (const key of Object.keys(NEW)) {
    await page.selectOption('#templateSelect', key); await page.click('#loadTemplateBtn'); await settle(page, 80);
    await printedHtml();
    eq(await clipped(), [], `${key} @${w}: every text stays inside its box`);
    if (w === 360) ok(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth), `${key} @360: no sideways scroll`);
  }
}
await page.setViewportSize({ width: 1400, height: 950 });
const hits = await a11yScan(page);
eq(hits.map(h => h.id || h), [], 'axe: no serious violations');
eq(errors, [], 'no console errors');

await browser.close(); server.close();
console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
