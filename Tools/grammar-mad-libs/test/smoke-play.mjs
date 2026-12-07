// smoke-play.mjs — 063's Play aloud, its print options and the new tags, in a page.
//
//   node Tools/grammar-mad-libs/test/smoke-play.mjs        (port 9153)
//   FONTCONFIG_FILE=<a conf naming only DejaVu> node Tools/grammar-mad-libs/test/smoke-play.mjs
//
// For EVERY story the page offers (the seven that shipped first and any added
// later, since the list is read off MlData):
//   - Play aloud asks for each blank in order ("Blank n of N", "Give me a ...",
//     the hint), takes the typed word on Enter or Next, refuses an empty one,
//     Suggest picks from the bank, Back returns to the word given, and the
//     reveal is the story with the called-out words in place, each one marked;
//   - every text element of the overlay is at least 24px at 1280x720 with the
//     prompt the largest, lies inside the screen, and overlaps no other, at
//     1280x720, 1920x1080 and 1024x768, for each blank with the longest word of
//     its bank typed in and for the reveal filled with the longest words;
//   - nothing is stored (localStorage is byte for byte what it was);
//   - the printed worksheet, with each print option, keeps every blank, label
//     and key row inside its box at those sizes and on a letter page, the key
//     matches the blank order, and Chromium's PDF has one page more with the key; the worksheet is one page
//     inside 0.4in margins too.
// Also the seven new tags in the bank editor, tag chips, the random fill and the
// hyphen fix in a blank's label; every story's preview inside its boxes at those
// sizes and 360px, with no sideways scroll. Run it again under DejaVu Sans (CI's only font).
//
// Exits 1 on any failure.

/* global MlData, MlPlay -- 063's page globals, read inside page.evaluate() */
import { serve, launch, prepPage, settle, a11yScan } from '../../board-check/harness.mjs';

const PORT = 9153;
const BASE = `http://127.0.0.1:${PORT}`;
const PAGE = BASE + '/Tools/063-grammar-mad-libs-generator.html';
const SIZES = [[1280, 720], [1920, 1080], [1024, 768]];

let passed = 0, failed = 0;
const ok = (cond, label) => {
  if (cond) { passed++; return true; }
  failed++; console.log('  FAIL ' + label); return false;
};
const eq = (a, b, label) => ok(JSON.stringify(a) === JSON.stringify(b), `${label} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);

console.log('Grammar Mad Libs: Play aloud, print options, new tags');

const server = await serve(PORT);
const browser = await launch();

async function open(w = 1280, h = 720) {
  const page = await prepPage(browser, BASE, { width: w, height: h });
  await page.addInitScript(() => { window.__printed = 0; window.print = () => { window.__printed++; }; });
  await page.goto(PAGE, { waitUntil: 'networkidle' });
  await settle(page, 200);
  return page;
}
const storage = page => page.evaluate(() => JSON.stringify(Object.keys(localStorage).sort().map(k => [k, localStorage.getItem(k)])));
const texts = page => page.evaluate(() => MlData.TEMPLATES.map(t => t.text));
const longest = (bank) => bank.reduce((a, b) => (b.length > a.length ? b : a), '');

/* Every visible text element of the overlay: measured, never guessed. */
const MEASURE = () => {
  const vw = innerWidth, vh = innerHeight;
  const stage = document.getElementById('playStage');
  const sel = '.play-head, #playPrompt, #playHint, #playInner label, #playInput, #playInner button, #playMsg, #playStory, #playDone';
  const els = [...document.querySelectorAll('#playInner ' + sel.split(', ').map(s => s.replace('#playInner ', '')).join(', #playInner '))]
    .filter(e => e.checkVisibility && e.checkVisibility());
  const rows = els.map(e => {
    const r = e.getBoundingClientRect();
    const cs = getComputedStyle(e);
    return { id: e.id || e.className || e.tagName, text: (e.value !== undefined && e.tagName === 'INPUT' ? e.value : e.textContent).slice(0, 30),
      l: r.left, t: r.top, r: r.right, b: r.bottom, fs: parseFloat(cs.fontSize),
      over: e.scrollWidth > e.clientWidth + 1 };
  });
  const problems = [];
  const stageRect = stage.getBoundingClientRect();
  rows.forEach(a => {
    if (a.l < stageRect.left - 1 || a.r > stageRect.right + 1) problems.push(`${a.id} "${a.text}" leaves the stage sideways (${Math.round(a.l)}..${Math.round(a.r)} of ${Math.round(stageRect.width)})`);
    if (a.over) problems.push(`${a.id} "${a.text}" clips its own text`);
    if (a.fs < 24 - 0.01 && vw === 1280) problems.push(`${a.id} is ${a.fs}px, under 24px`);
    if (a.r - a.l < 1 || a.b - a.t < 1) problems.push(`${a.id} has no size`);
  });
  for (let i = 0; i < rows.length; i++) for (let j = i + 1; j < rows.length; j++) {
    const a = rows[i], b = rows[j];
    const w = Math.min(a.r, b.r) - Math.max(a.l, b.l), h = Math.min(a.b, b.b) - Math.max(a.t, b.t);
    if (w > 1 && h > 1) problems.push(`${a.id} overlaps ${b.id}`);
  }
  const prompt = rows.find(r => r.id === 'playPrompt' || r.id === 'playDone');
  if (prompt && rows.some(r => r !== prompt && r.fs >= prompt.fs)) problems.push('the prompt is not the largest text');
  const scrolls = stage.scrollHeight > stage.clientHeight + 1;
  return { problems, scrolls, n: rows.length, vh, shown: rows.every(r => r.t >= -1) };
};

/* ── 1. Rest state ────────────────────────────────────────────────────── */
{
  const page = await open();
  const T = await texts(page);
  eq(await page.$$eval('#templateSelect option', os => os.length), T.length, 'the story chooser lists every story in MlData');
  ok(await page.$eval('#playInner', e => e.hidden), 'Play aloud is closed at rest');
  ok(await page.$eval('#printKey', e => e.hidden), 'the key page is not shown at rest');
  eq(await page.$eval('#blankLabelMode', e => e.value), 'pos', 'blank labels default to the part of speech');
  eq(await page.$eval('#includeKey', e => e.checked), false, 'the answer key is off by default');
  eq(await page.$$eval('#tagRef .tag-chip', cs => cs.length), 22, 'a tag chip for each of the 22 tags');
  const scan = await a11yScan(page);
  eq(scan.length, 0, 'axe: no serious violation at rest ' + JSON.stringify(scan.map(v => v.id)));
  eq(page.__errs.length, 0, 'no page errors at rest: ' + JSON.stringify(page.__errs.slice(0, 3)));
  eq(page.__blocked.length, 0, 'nothing left the site');
  await page.context().close();
}

/* ── 2. The new tags in the bank editor, the chips and the random fill ─ */
{
  const page = await open();
  const NEW = ['preposition', 'conjunction', 'pronoun-subject', 'pronoun-object', 'verb-ing', 'verb-past', 'comparative'];
  const wb = await page.evaluate(() => MlData.WORD_BANK);
  for (const tag of NEW) {
    await page.selectOption('#bankTagSelect', tag);
    eq(await page.$eval('#bankWordsInput', e => e.placeholder), wb[tag].join(', '), `bank editor: {${tag}} placeholder is its built-in list`);
  }
  // a custom story using all seven: random fill picks a bank word for each, and the print names each by every-hyphen label
  const story = 'We {pronoun-subject} met {pronoun-object} {preposition} the gate, {conjunction} it was {verb-ing}. They {verb-past} and looked {comparative}. {verb-ed}';
  await page.fill('#customText', story);
  await page.click('#useCustomBtn');
  await page.click('#fillRandomBtn');
  const filled = await page.$$eval('#storyPreview .filled', es => es.map(e => e.textContent));
  eq(filled.length, 8, 'random fill fills each of the eight blanks');
  const order = ['pronoun-subject', 'pronoun-object', 'preposition', 'conjunction', 'verb-ing', 'verb-past', 'comparative', 'verb-ed'];
  const wb2 = await page.evaluate(() => MlData.WORD_BANK);
  ok(filled.every((w, i) => wb2[order[i]].includes(w)), 'each random word comes from its own tag\'s bank: ' + JSON.stringify(filled));
  await page.click('#clearFillBtn');
  eq(await page.$$eval('#storyPreview .tag-label', es => es.map(e => e.textContent)),
    ['(subject pronoun)', '(object pronoun)', '(preposition)', '(conjunction)', '(-ing verb)', '(past-tense verb)', '(comparative)', '(past-tense verb (-ed))'],
    'preview labels are the key\'s labels, and tell the two past tags apart');
  // the fix: a tag with two hyphens is spaced at both
  await page.fill('#customText', 'The {very-long-tag} ran.');
  await page.click('#useCustomBtn');
  eq(await page.$eval('#storyPreview .tag-label', e => e.textContent), '(very long tag)', 'every hyphen of a blank\'s label is spaced');
  eq(await page.$eval('#bankBox', e => /Very long tag:/.test(e.textContent)), true, 'and in the word-bank box');
  await page.context().close();
}

/* ── 3. Play aloud: the flow, for every story ─────────────────────────── */
{
  const page = await open();
  const T = await texts(page);
  const before = await storage(page);
  const info = await page.evaluate(() => MlData.TEMPLATES.map(t => ({
    blanks: MlPlay.blanks(t.text).map(b => ({ n: b.n, tag: b.tag, prompt: MlPlay.prompt(b.n, MlPlay.blanks(t.text).length, b.tag) })) })));
  for (let ti = 0; ti < T.length; ti++) {
    await page.selectOption('#templateSelect', String(ti));
    await page.click('#playBtn');
    await page.waitForSelector('#playInner:not([hidden])');
    const N = info[ti].blanks.length;
    const words = [];
    for (let i = 0; i < N; i++) {
      const b = info[ti].blanks[i];
      eq(await page.$eval('#playHead', e => e.textContent), `Blank ${i + 1} of ${N}`, `story ${ti}: blank ${i + 1} header`);
      eq(await page.$eval('#playPrompt', e => e.textContent), b.prompt.ask, `story ${ti}: blank ${i + 1} prompt`);
      eq(await page.$eval('#playHint', e => e.textContent), b.prompt.hint, `story ${ti}: blank ${i + 1} hint`);
      eq(await page.evaluate(() => document.activeElement.id), 'playInput', `story ${ti}: blank ${i + 1}: the box has the focus`);
      if (i === 0) {
        eq(await page.$eval('#playBack', e => e.disabled), true, `story ${ti}: Back is off at the first blank`);
        await page.keyboard.press('Enter');
        ok((await page.$eval('#playMsg', e => e.textContent)).length > 0, `story ${ti}: an empty word is refused with a message`);
        eq(await page.$eval('#playHead', e => e.textContent), `Blank 1 of ${N}`, `story ${ti}: and does not advance`);
      }
      if (i === 1) {
        await page.click('#playSuggest');
        const sug = await page.$eval('#playInput', e => e.value);
        const bank = await page.evaluate(t => MlData.WORD_BANK[t], b.tag);
        ok(bank.includes(sug), `story ${ti}: Suggest gave "${sug}" from the {${b.tag}} bank`);
        await page.click('#playBack');
        eq(await page.$eval('#playHead', e => e.textContent), `Blank 1 of ${N}`, `story ${ti}: Back goes to the first blank`);
        eq(await page.$eval('#playInput', e => e.value), words[0], `story ${ti}: and shows the word given there`);
        await page.keyboard.press('Enter');
      }
      const w = 'w' + (i + 1) + 'x';
      words[i] = w;
      await page.fill('#playInput', w);
      if (i === N - 1) eq(await page.$eval('#playNext', e => e.textContent), 'Reveal the story', `story ${ti}: the last Next says Reveal`);
      await page.keyboard.press('Enter');
    }
    await page.waitForSelector('#playReveal:not([hidden])');
    const shown = await page.$eval('#playStory', e => e.textContent);
    const want = await page.evaluate(([t, ws]) => MlPlay.fillText(t, ws), [T[ti], words]);
    eq(shown, want, `story ${ti}: the reveal is the story with the called-out words`);
    eq(await page.$$eval('#playStory .play-word', es => es.map(e => e.textContent)), words, `story ${ti}: each called-out word is marked, in order`);
    ok(!/[{}]/.test(shown), `story ${ti}: no blank is left in the reveal`);
    // Back from the reveal returns to the last blank with its word
    await page.click('#playRevealBack');
    eq(await page.$eval('#playInput', e => e.value), words[N - 1], `story ${ti}: Back from the reveal shows the last word`);
    await page.keyboard.press('Enter');
    await page.click('#playAgain');
    eq(await page.$eval('#playHead', e => e.textContent), `Blank 1 of ${N}`, `story ${ti}: Start over returns to blank 1`);
    eq(await page.$eval('#playInput', e => e.value), '', `story ${ti}: with an empty box`);
    await page.click('#playClose');
    await settle(page, 60);
    ok(await page.$eval('#playInner', e => e.hidden), `story ${ti}: Close shuts the overlay`);
    eq(await page.$eval('#playStory', e => e.textContent), '', `story ${ti}: and forgets the story`);
    eq(await page.evaluate(() => document.activeElement.id), 'playBtn', `story ${ti}: the focus goes back to Play aloud`);
  }
  eq(await storage(page), before, 'Play aloud stored nothing');
  // Escape closes it, and the f key does not open it
  await page.keyboard.press('f');
  ok(await page.$eval('#playInner', e => e.hidden), 'the f key does not start Play aloud');
  await page.click('#playBtn');
  await page.waitForSelector('#playInner:not([hidden])');
  const fallback = await page.$eval('#playStage', e => e.classList.contains('stage-fallback'));
  if (fallback) {
    await page.locator('body').click({ position: { x: 5, y: 5 } }).catch(() => {});
    await page.keyboard.press('Escape');
    await settle(page, 60);
    ok(await page.$eval('#playInner', e => e.hidden), 'Escape closes the overlay');
  } else {
    await page.click('#playClose');
  }
  eq(page.__errs.length, 0, 'no page errors during play: ' + JSON.stringify(page.__errs.slice(0, 3)));
  eq(page.__blocked.length, 0, 'nothing left the site during play');
  await page.context().close();
}

/* ── 4. Play aloud: every text inside the screen, at three sizes ──────── */
{
  const page = await open();
  const T = await texts(page);
  const data = await page.evaluate(() => ({ banks: MlData.WORD_BANK, blanks: MlData.TEMPLATES.map(t => MlPlay.blanks(t.text).map(b => b.tag)) }));
  let checks = 0;
  for (const [w, h] of SIZES) {
    await page.setViewportSize({ width: w, height: h });
    for (let ti = 0; ti < T.length; ti++) {
      await page.selectOption('#templateSelect', String(ti));
      await page.click('#playBtn');
      await page.waitForSelector('#playInner:not([hidden])');
      await settle(page, 30);
      for (const tag of data.blanks[ti]) {
        await page.fill('#playInput', longest(data.banks[tag]));
        const m = await page.evaluate(MEASURE);
        checks++;
        ok(m.problems.length === 0 && m.n >= 7, `${w}x${h} story ${ti} {${tag}}: ${m.problems.slice(0, 3).join('; ') || m.n + ' text boxes, inside the screen'}`);
        ok(!m.scrolls, `${w}x${h} story ${ti} {${tag}}: the prompt screen needs no scrolling`);
        await page.keyboard.press('Enter');
      }
      await page.waitForSelector('#playReveal:not([hidden])');
      const m = await page.evaluate(MEASURE);
      checks++;
      ok(m.problems.length === 0 && m.n >= 4, `${w}x${h} story ${ti} reveal: ${m.problems.slice(0, 3).join('; ') || m.n + ' text boxes, inside the screen'}`);
      ok(!m.scrolls, `${w}x${h} story ${ti} reveal (shortest words): fits without scrolling`);
      await page.click('#playClose');
      await settle(page, 30);
    }
  }
  // the reveal with the LONGEST word in every blank: nothing leaves the stage sideways, and it fits without scrolling
  for (const [w, h] of SIZES) {
    await page.setViewportSize({ width: w, height: h });
    for (let ti = 0; ti < T.length; ti++) {
      await page.selectOption('#templateSelect', String(ti));
      await page.click('#playBtn');
      await page.waitForSelector('#playInner:not([hidden])');
      for (const tag of data.blanks[ti]) { await page.fill('#playInput', longest(data.banks[tag])); await page.keyboard.press('Enter'); }
      await page.waitForSelector('#playReveal:not([hidden])');
      const m = await page.evaluate(MEASURE);
      checks++;
      ok(m.problems.length === 0, `${w}x${h} story ${ti} reveal with the longest words: ${m.problems.slice(0, 3).join('; ') || 'inside the screen'}`);
      ok(!m.scrolls, `${w}x${h} story ${ti} reveal with the longest words: fits without scrolling`);
      await page.click('#playClose');
      await settle(page, 30);
    }
  }
  ok(checks > 0, `${checks} Play aloud layouts measured`);
  // axe over the open overlay, ask and reveal
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.click('#playBtn');
  await page.waitForSelector('#playInner:not([hidden])');
  eq((await a11yScan(page)).length, 0, 'axe: no serious violation in the prompt screen');
  for (const _tag of data.blanks[0]) { await page.fill('#playInput', 'x'); await page.keyboard.press('Enter'); }
  eq((await a11yScan(page)).length, 0, 'axe: no serious violation in the reveal');
  await page.context().close();
}

/* ── 5. The printed sheet and its key ─────────────────────────────────── */
{
  const page = await open();
  const T = await texts(page);
  const labelsOf = await page.evaluate(() => MlData.TEMPLATES.map(t => MlPlay.keyRows(t.text)));
  const PRINT_SIZES = SIZES.concat([[816, 1056]]);
  const pdfPages = async () => {
    const buf = await page.pdf({ format: 'Letter', printBackground: true });
    return (buf.toString('latin1').match(/\/Type\s*\/Page[^s]/g) || []).length;
  };
  const MODES = [['pos', false], ['pos', true], ['number', false], ['number', true]];
  const base = {};
  for (let ti = 0; ti < T.length; ti++) {
    await page.selectOption('#templateSelect', String(ti));
    for (const [mode, key] of MODES) {
      await page.selectOption('#blankLabelMode', mode);
      await page.setChecked('#includeKey', key);
      await page.click('#printBtn');
      const tag = `story ${ti} ${mode}${key ? '+key' : ''}`;
      const rows = labelsOf[ti];
      const blankTexts = await page.$$eval('#printStory .tag-label', es => es.map(e => e.textContent));
      const wantTexts = rows.map(r => '(' + (mode === 'number' ? r.n : key ? r.n + '. ' + r.label : r.label) + ')');
      eq(blankTexts, wantTexts, `${tag}: the printed blank labels`);
      eq(await page.$eval('#printKey', e => e.hidden), !key, `${tag}: the key page is ${key ? 'on' : 'off'}`);
      if (key) {
        const keyRows = await page.$$eval('#printKey tbody tr', trs => trs.map(tr => [...tr.cells].map(c => c.textContent)));
        eq(keyRows, rows.map(r => [String(r.n), r.label, r.hint]), `${tag}: the key lists each blank's number, label and hint, in reading order`);
        eq(keyRows.length, blankTexts.length, `${tag}: one key row per printed blank`);
      } else {
        eq(await page.$eval('#printKey', e => e.textContent), '', `${tag}: no key text is built`);
      }
      // the page holds the same words as the screen's story
      eq(await page.$eval('#printStory', e => e.textContent.replace(/\([^()]*\)/g, '()').replace(/\s+/g, '')),
        T[ti].replace(/\{[a-z-]+\}/g, '()').replace(/\s+/g, ''), `${tag}: the printed story is the story`);
      // the box check, on paper and at the other sizes
      await page.emulateMedia({ media: 'print' });
      for (const [w, h] of PRINT_SIZES) {
        await page.setViewportSize({ width: w, height: h });
        const probs = await page.evaluate(() => {
          const out = [];
          const area = document.getElementById('printArea').getBoundingClientRect();
          const inside = (inner, outer, what) => {
            if (inner.left < outer.left - 1 || inner.right > outer.right + 1) out.push(what + ' leaves its box sideways');
          };
          const story = document.getElementById('printStory');
          const sr = story.getBoundingClientRect();
          const blanks = [...story.querySelectorAll('.blank')];
          blanks.forEach((b, i) => {
            const br = b.getBoundingClientRect();
            inside(br, sr, 'blank ' + (i + 1));
            const lab = b.querySelector('.tag-label').getBoundingClientRect();
            inside(lab, br, 'label ' + (i + 1));
            if (lab.bottom > br.bottom + 1 + parseFloat(getComputedStyle(b).borderBottomWidth)) out.push('label ' + (i + 1) + ' hangs below its blank');
          });
          // two blanks never overlap
          for (let i = 0; i < blanks.length; i++) for (let j = i + 1; j < blanks.length; j++) {
            const a = blanks[i].getBoundingClientRect(), b = blanks[j].getBoundingClientRect();
            if (Math.min(a.right, b.right) - Math.max(a.left, b.left) > 1 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 1) out.push('blanks ' + (i + 1) + ' and ' + (j + 1) + ' overlap');
          }
          const keyEl = document.getElementById('printKey');
          if (!keyEl.hidden) {
            const kr = keyEl.getBoundingClientRect();
            inside(kr, area, 'the key page');
            keyEl.querySelectorAll('td, th').forEach(c => {
              const cr = c.getBoundingClientRect();
              inside(cr, kr, 'a key cell');
              if (c.scrollWidth > c.clientWidth + 1) out.push('a key cell clips its text');
            });
            const trs = [...keyEl.querySelectorAll('tbody tr')].map(r => r.getBoundingClientRect());
            for (let i = 1; i < trs.length; i++) if (trs[i].top < trs[i - 1].bottom - 1) out.push('key rows ' + i + ' and ' + (i + 1) + ' overlap');
          }
          const bank = document.getElementById('printBank').getBoundingClientRect();
          if (bank.top < sr.bottom - 1) out.push('the word bank overlaps the story');
          inside(bank, area, 'the word bank');
          return out;
        });
        ok(probs.length === 0, `${tag} @${w}x${h} on paper: ${probs.slice(0, 3).join('; ') || 'every blank, label and key row inside its box'}`);
      }
      if (mode === 'pos') {
        const pages = await pdfPages();
        if (!key) { base[ti] = pages; eq(pages, 1, `${tag}: the worksheet is one page in Chromium's PDF`); }
        else eq(pages, base[ti] + 1, `${tag}: the key is exactly one more page`);
        if (!key) {
          const m = await page.pdf({ format: 'Letter', margin: { top: '0.4in', bottom: '0.4in', left: '0.4in', right: '0.4in' } });
          eq((m.toString('latin1').match(/\/Type\s*\/Page[^s]/g) || []).length, 1, `${tag}: still one page inside 0.4in printer margins`);
        }
      }
      await page.emulateMedia({ media: 'screen' });
      await page.setViewportSize({ width: 1280, height: 720 });
    }
  }
  eq(await page.evaluate(() => window.__printed), T.length * 4, 'each Print button press asked the browser to print once');
  // the default print (no options touched) is the worksheet it always was
  const fresh = await open();
  await fresh.click('#printBtn');
  const first = await fresh.$$eval('#printStory .tag-label', es => es.map(e => e.textContent));
  ok(first.every(t => /^\([a-z -]+\)$/.test(t)), 'untouched print options print "(part of speech)" labels, unnumbered');
  eq(await fresh.$eval('#printKey', e => e.hidden), true, 'and no key');
  await fresh.context().close();
  eq(page.__errs.length, 0, 'no page errors while printing: ' + JSON.stringify(page.__errs.slice(0, 3)));
  await page.context().close();
}

/* ── 6. The page itself: every story's preview in its box, and no sideways scroll ── */
{
  const page = await open();
  const T = await texts(page);
  for (const [w, h] of SIZES.concat([[360, 740]])) {
    await page.setViewportSize({ width: w, height: h });
    for (let ti = 0; ti < T.length; ti++) {
      await page.selectOption('#templateSelect', String(ti));
      for (const fill of [false, true]) {
        if (fill) await page.click('#fillRandomBtn');
        const probs = await page.evaluate(() => {
          const out = [];
          const de = document.documentElement;
          if (de.scrollWidth > de.clientWidth) out.push(`the page scrolls sideways (${de.scrollWidth} in ${de.clientWidth})`);
          const inside = (el, box, what) => {
            const a = el.getBoundingClientRect(), b = box.getBoundingClientRect();
            if (a.left < b.left - 1 || a.right > b.right + 1) out.push(what + ' leaves its box sideways');
          };
          const story = document.getElementById('storyPreview');
          const blanks = [...story.querySelectorAll('.blank')];
          blanks.forEach((b, i) => {
            inside(b, story, 'blank ' + (i + 1));
            const lab = b.querySelector('.tag-label');
            if (lab) inside(lab, b, 'label ' + (i + 1));
          });
          for (let i = 0; i < blanks.length; i++) for (let j = i + 1; j < blanks.length; j++) {
            for (const a of blanks[i].getClientRects()) for (const b of blanks[j].getClientRects()) {
              if (Math.min(a.right, b.right) - Math.max(a.left, b.left) > 1 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 1) out.push(`blanks ${i + 1} and ${j + 1} overlap`);
            }
          }
          const bank = document.getElementById('bankBox');
          const groups = [...bank.querySelectorAll('.bank-group')];
          groups.forEach((g, i) => {
            inside(g, bank, 'bank line ' + (i + 1));
            if (g.scrollWidth > g.clientWidth + 1) out.push(`bank line ${i + 1} clips`);
            if (i && g.getBoundingClientRect().top < groups[i - 1].getBoundingClientRect().bottom - 1) out.push(`bank lines ${i} and ${i + 1} overlap`);
          });
          return out;
        });
        ok(probs.length === 0, `${w}x${h} story ${ti} preview${fill ? ' filled' : ''}: ${probs.slice(0, 3).join('; ') || 'inside its boxes'}`);
      }
    }
  }
  eq(page.__errs.length, 0, 'no page errors on the page: ' + JSON.stringify(page.__errs.slice(0, 3)));
  await page.context().close();
}

await browser.close();
server.close();
console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
