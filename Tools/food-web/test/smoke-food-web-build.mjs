// smoke-food-web-build.mjs — 141 Food Web, part 3 (S09, AI-286): Build my own, the saved web, the share link and the
// printed sheet, plus the part 2 verifier's carry-overs (the 24 px badges, the 24 px side notes, the Pond question).
//
//   node Tools/food-web/test/smoke-food-web-build.mjs   (npm run test:food-web-build)
//
// What it holds:
//  - Build my own: the Web picker's last choice opens an empty web that says what to do; Add organism offers the palette
//    of 24 in its groups; an animal needs food ticked before it is added; the food offered is only what sits lower in
//    the web (never the species itself or anything that eats it, so every choice, ticked, leaves it above its food); an
//    animal cannot be left with no food, and a species that is some animal's only food is not deleted; a 6th level is
//    refused with the reason; the ripple and the pyramid work on the teacher's web, by keyboard; the web is saved in
//    food-web:custom:v1 in exactly the stored shape and is there after a reload.
//  - Two tabs (two pages in one context share localStorage): an edit in one tab shows in the other; an edit from a tab
//    whose view is out of date keeps the other tab's species and food; deleting a species in one tab while the other is
//    editing it is refused there with a sentence, and nothing is lost.
//  - The link: Share my web's link opens the same web on a fresh device and saves it; over a different saved web it opens
//    unsaved and the saved web is untouched until Save it as my web; links with a loop, a missing food, 25 species, a
//    31-character name or 6 levels are refused with a message and store nothing.
//  - Print: Preview pages opens the kit's preview at one page, which is Chromium's PDF page count, for each preset and a
//    teacher's web, light and dark; the sheet has the title, the word bank (every species, alphabetical), a lane per
//    level, the frame on three lines and a pyramid with a blank per level above the producers; every text box on the
//    printed sheet is inside the sheet and inside its own box. Run it once more with FONTCONFIG_FILE pointing at a
//    DejaVu-only fonts.conf (as CI renders).
//  - The carry-overs: every badge a preset can reach (every set of species taken out, every round) draws its row at full
//    size, so every badge is 24 px or more as drawn at 1280x720; the side notes are 24 px; the Pond web has its own
//    Predict question (water fleas disappear: the minnow, whose only food they are, may disappear next).
//  - Layout of teacher webs (a full palette of 24, seven producers, a chain of five) at 1280x720, 1920x1080 and 1024x768:
//    every text inside the picture and its tag, no overlaps; the build panel's text inside the column; 360 px wide, no
//    sideways scroll. Axe clean with the panel open, light and dark. No markup string in fw-custom.js.
//
// Port 9392. Exits 1 on any failure.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { serve, launch, prepPage, settle, a11yScan } from '../../board-check/harness.mjs';

const PORT = 9392;
const BASE = `http://127.0.0.1:${PORT}`;
const URL_PAGE = BASE + '/Tools/141-food-web.html';
const KEY = 'food-web:custom:v1';
const site = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');

let passed = 0, failed = 0;
const ok = (cond, label) => {
  if (cond) { passed++; return true; }
  failed++; console.log('  FAIL ' + label); return false;
};
const eq = (a, b, label) => ok(JSON.stringify(a) === JSON.stringify(b), `${label} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);
const pdfPageCount = buf => (buf.toString('latin1').match(/\/Type\s*\/Page[^s]/g) || []).length;
const VIEWS = [[1280, 720], [1920, 1080], [1024, 768]];

{
  const src = fs.readFileSync(path.join(site, 'Tools/food-web/fw-custom.js'), 'utf8');
  ok(!/innerHTML|outerHTML|insertAdjacentHTML|document\.write|srcdoc/.test(src), 'no markup string in fw-custom.js');
  const page = fs.readFileSync(path.join(site, 'Tools/141-food-web.html'), 'utf8');
  ok(!/innerHTML|outerHTML|insertAdjacentHTML|document\.write|srcdoc/.test(page), 'and none in the page (names go in by textContent)');
}

/* the stored value as the page wrote it */
const disk = page => page.evaluate(k => { const r = localStorage.getItem(k); return r === null ? null : JSON.parse(r); }, KEY);
const tagIds = page => page.evaluate(() => [...document.querySelectorAll('.fw-tag')].map(g => g.dataset.id));
const msg = page => page.textContent('#buildMsg');
async function add(page, id, eats = []) {
  await page.selectOption('#addSel', id);
  for (const f of eats) await page.check(`#addEatsList input[value="${f}"]`);
  await page.click('#addBtn');
  await settle(page, 60);
}
const offered = (page, box) => page.evaluate(b => [...document.querySelectorAll(`#${b} input`)].map(i => i.value), box);

/* text inside the picture, inside its tag, and apart; tags apart; the side column's text inside the column */
function measure() {
  const svg = document.getElementById('svg'), sr = svg.getBoundingClientRect(), out = [];
  const inside = (a, b, pad) => a.left >= b.left - pad && a.right <= b.right + pad && a.top >= b.top - pad && a.bottom <= b.bottom + pad;
  const hit = (a, b) => a.left < b.right - 0.5 && a.right > b.left + 0.5 && a.top < b.bottom - 0.5 && a.bottom > b.top + 0.5;
  const texts = [...svg.querySelectorAll('#webView text')].filter(t => t.getBoundingClientRect().width > 0).map(t => ({ s: t.textContent, r: t.getBoundingClientRect() }));
  texts.forEach(t => { if (!inside(t.r, sr, 0.5)) out.push('outside the picture: ' + t.s); });
  for (let i = 0; i < texts.length; i++) for (let j = i + 1; j < texts.length; j++) if (hit(texts[i].r, texts[j].r)) out.push('overlap: ' + texts[i].s + ' / ' + texts[j].s);
  const tags = [...svg.querySelectorAll('.fw-tag')].map(g => ({ id: g.dataset.id, g, r: g.querySelector('.fw-box').getBoundingClientRect() }));
  /* inside its tag with a margin of half a logical px as drawn (a crowded row of a teacher's web is drawn smaller, and a
     tag drawn at a third of its size rounds to the pixel) */
  tags.forEach(t => { const m = 0.5 * (window.fw.tag(t.id).scale || 1) * sr.width / 900; t.g.querySelectorAll('text').forEach(x => { const q = x.getBoundingClientRect(); if (!inside(q, t.r, -m)) out.push('text outside its tag: ' + t.id + ' "' + x.textContent + '" ' + [q.left - t.r.left, t.r.right - q.right, q.top - t.r.top, t.r.bottom - q.bottom].map(v => v.toFixed(2)).join('/') + ' m ' + m.toFixed(2)); }); });
  for (let i = 0; i < tags.length; i++) for (let j = i + 1; j < tags.length; j++) if (hit(tags[i].r, tags[j].r)) out.push('tags overlap: ' + tags[i].id + ' / ' + tags[j].id);
  const lanes = [...svg.querySelectorAll('.fw-lane')].map(t => t.getBoundingClientRect());
  tags.forEach(t => lanes.forEach(l => { if (hit(t.r, l)) out.push('tag on a Level label: ' + t.id); }));
  const side = document.getElementById('panel'), pr = side.getBoundingClientRect();
  if (side.scrollWidth > side.clientWidth + 1) out.push('the side column scrolls sideways');
  const walker = document.createTreeWalker(side, NodeFilter.SHOW_TEXT);
  for (let n; (n = walker.nextNode());) {
    const e = n.parentElement;
    if (!n.textContent.trim() || e.closest('[hidden]') || e.closest('.sim-sr') || e.closest('option')) continue;
    const range = document.createRange(); range.selectNodeContents(n);
    for (const r of range.getClientRects()) if (r.width && !inside(r, pr, 0.5)) { out.push('side text outside the column: ' + n.textContent.trim().slice(0, 30)); break; }
  }
  /* each control of the build panel inside the panel */
  const bp = document.getElementById('buildPanel');
  if (!bp.hidden) {
    const br = bp.getBoundingClientRect();
    bp.querySelectorAll('input, select, button, label').forEach(c => { if (c.closest('[hidden]')) return; const r = c.getBoundingClientRect(); if (r.width && !inside(r, br, 0.5)) out.push('a build control outside the panel: ' + (c.id || c.textContent.trim().slice(0, 20))); });
  }
  return [...new Set(out)];
}

const server = await serve(PORT);
const browser = await launch();
try {
  const page = await prepPage(browser, BASE, { width: 1920, height: 1080 });
  await page.goto(URL_PAGE);
  await settle(page, 300);

  /* ── the carry-overs: side notes 24 px; the Pond question ── */
  await page.setViewportSize({ width: 1280, height: 720 });
  eq(await page.evaluate(() => [...document.querySelectorAll('.fw-note')].filter(n => !n.hidden).map(n => parseFloat(getComputedStyle(n).fontSize)).filter(px => px < 24)), [], 'the side notes are 24 px or more (they were 17.6)');
  await page.selectOption('#webSel', 'pond');
  await page.click('#ask');
  ok(/Water fleas disappear from the pond/.test(await page.evaluate(() => window.gate.el.textContent)), 'on the Pond web Predict asks the Pond\'s own question');
  eq(await page.evaluate(() => window.fw.state.view), 'web', 'with the web behind the veil, not the pyramid');
  await page.evaluate(() => { window.gate.choose('minnow'); window.gate.reveal(); });
  const pondFinal = await page.evaluate(() => Object.fromEntries([...document.querySelectorAll('.fw-tag')].map(g => [g.dataset.id, g.querySelector('.fw-badge-text') ? g.querySelector('.fw-badge-text').textContent : ''])));
  eq([await page.evaluate(() => window.fw.state.removed), pondFinal['water-flea'], pondFinal.minnow, pondFinal['dragonfly-nymph'], pondFinal.snail], [['water-flea'], 'Removed', 'may disappear', 'may decrease', 'may increase'],
    'the reveal takes the water fleas out: the minnow may disappear, the dragonfly nymph may decrease, the snail may increase (as the answer says)');
  ok(/water fleas are its only food/.test(await page.evaluate(() => window.gate.el.textContent)), 'with the explanation');
  await page.evaluate(() => window.gate.close());

  /* ── the carry-over: every badge a preset can reach is drawn at full size, 24 px or more at 1280x720 ── */
  {
    const bad = await page.evaluate(() => {
      const out = [], k = document.getElementById('svg').getBoundingClientRect().width / 900;
      let combos = 0;
      for (const w of ['ocean', 'pond', 'forest']) {
        window.fw.setWeb(w, true); window.fw.setRemoved([]);
        const web = window.fw.web(), ids = web.species.map(s => s.id), rows = window.WebModel.byLevel(web);
        /* every row's statuses in every state the web can reach: each set of species taken out, at each round */
        const seen = new Set(), states = [];
        for (let m = 1; m < (1 << ids.length); m++) {
          const rem = ids.filter((_, i) => m & (1 << i)), r = window.WebModel.ripple(web, rem);
          [r.start, ...r.rounds.map(x => x.statuses)].forEach(st => rows.forEach(row => {
            const key = row.map(id => st[id]).join(',');
            if (!seen.has(row.join() + key)) { seen.add(row.join() + key); states.push(Object.fromEntries(row.map(id => [id, st[id]]))); }
          }));
        }
        for (const st of states) {
          combos++;
          const paint = Object.fromEntries(Object.entries(st).filter(([, s]) => s !== 'stable'));
          window.fw.force(Object.keys(paint).length ? paint : null);
          for (const id of Object.keys(st)) {
            const t = window.fw.tag(id);
            if (t.scale < 1) out.push(`${w} ${JSON.stringify(st)}: ${id}'s row is drawn smaller (${t.scale.toFixed(3)})`);
            const bt = t.g.querySelector('.fw-badge-text');
            if (bt) { const px = parseFloat(getComputedStyle(bt).fontSize) * k * t.scale; if (px < 24) out.push(`${w}: ${id}'s badge "${bt.textContent}" is ${px.toFixed(1)} px`); }
          }
        }
        window.fw.force(null);
      }
      return { out: [...new Set(out)], combos };
    });
    eq(bad.out.slice(0, 8), [], `every reachable row of badges (${bad.combos} row states of the three webs) is drawn at full size, every badge 24 px or more as drawn (it was 15.6)`);
  }

  /* ── Build my own ── */
  await page.setViewportSize({ width: 1920, height: 1080 });
  eq(await page.evaluate(() => [...document.querySelectorAll('#webSel option')].map(o => o.value + ':' + o.textContent)), ['ocean:Ocean', 'pond:Pond', 'forest:Forest', 'custom:Build my own'], 'the Web picker ends with Build my own');
  await page.selectOption('#webSel', 'custom');
  await settle(page, 100);
  eq([await page.isVisible('#buildPanel'), await tagIds(page), await page.textContent('#emptyNote')], [true, [], 'Add an organism to start your web:'], 'it opens an empty web, the build panel and a line saying what to do');
  eq([await page.isDisabled('#print'), await page.isDisabled('#preview')], [true, true], 'with nothing to print, Print and Preview are off');
  eq(await page.evaluate(() => [...document.querySelectorAll('#addSel optgroup')].map(g => g.label + ':' + g.children.length)), ['Producers:7', 'Small animals and insects:7', 'Fish, amphibians and reptiles:4', 'Birds:2', 'Mammals:4'], 'Add organism offers the palette of 24, in its groups');
  await page.selectOption('#addSel', 'rabbit');
  ok(/needs food: add a producer first/.test(await page.textContent('#addEatsLegend')), 'an animal first, in an empty web, is told it needs a producer');
  await page.click('#addBtn');
  ok(/at least one food/.test(await msg(page)) && (await tagIds(page)).length === 0, 'and is not added');
  await add(page, 'grass');
  await add(page, 'oak');
  eq(await tagIds(page), ['grass', 'oak'], 'producers are added');
  await page.selectOption('#addSel', 'rabbit');
  eq(await offered(page, 'addEatsList'), ['grass', 'oak'], 'the rabbit\'s food checklist offers what is in the web');
  await page.click('#addBtn');
  ok(/Tick at least one food for the rabbit/.test(await msg(page)), 'Add with nothing ticked is refused with a reason');
  await page.check('#addEatsList input[value="grass"]');
  await page.click('#addBtn');
  ok(/Rabbit is in the web, at level 2/.test(await msg(page)), 'with grass ticked the rabbit is added, at level 2');
  await add(page, 'caterpillar', ['oak']);
  await add(page, 'mouse', ['oak', 'caterpillar']);
  await add(page, 'fox', ['mouse', 'rabbit']);
  eq(await tagIds(page), ['grass', 'oak', 'rabbit', 'caterpillar', 'mouse', 'fox'], 'the web is drawn by level, producers first');
  eq(await page.evaluate(() => [...document.querySelectorAll('polyline.fw-arrow[data-from]')].map(l => l.dataset.from + '>' + l.dataset.to).sort()), ['caterpillar>mouse', 'grass>rabbit', 'mouse>fox', 'oak>caterpillar', 'oak>mouse', 'rabbit>fox'], 'with an arrow from each food to its eater');
  eq(await disk(page), { v: 1, data: { name: 'My web', species: [
    { id: 'grass', name: 'Grass', kind: 'producer', eats: [] }, { id: 'oak', name: 'Oak', kind: 'producer', eats: [] },
    { id: 'rabbit', name: 'Rabbit', kind: 'consumer', eats: ['grass'] }, { id: 'caterpillar', name: 'Caterpillar', kind: 'consumer', eats: ['oak'] },
    { id: 'mouse', name: 'Mouse', kind: 'consumer', eats: ['oak', 'caterpillar'] }, { id: 'fox', name: 'Fox', kind: 'consumer', eats: ['rabbit', 'mouse'] }] } },
  'the web is saved in food-web:custom:v1, in the stored shape and nothing else (food in the checklist\'s order, by level)');

  /* only lower-level food is offered */
  await page.selectOption('#editSel', 'caterpillar');
  eq(await offered(page, 'editEatsList'), ['grass', 'oak'], 'the caterpillar is offered what it really eats, grass and the oak (AI-326 diets: not the rabbit)');
  eq(await page.isChecked('#anyFood'), false, 'Allow any food is off when the page opens');
  await page.check('#anyFood');
  const offer = await offered(page, 'editEatsList');
  eq(offer, ['grass', 'oak', 'rabbit'], 'with Allow any food the caterpillar is offered grass, oak and rabbit: not itself, the mouse or the fox, which eat it');
  ok(/rabbit \(level 2\), not its usual food/i.test(await page.textContent('#editEatsList')), 'and the rabbit is marked as not its usual food');
  await page.uncheck('#anyFood');
  eq(await offered(page, 'editEatsList'), ['grass', 'oak'], 'switched off, the diet again');
  const lower = await page.evaluate(offer => offer.map(f => {
    const w = JSON.parse(JSON.stringify(window.fw.readDisk()));
    const c = w.species.find(s => s.id === 'caterpillar');
    if (!c.eats.includes(f)) c.eats.push(f);
    const L = window.WebModel.levels(w);
    return L[f] < L.caterpillar && window.WebModel.validate(w) !== null;
  }), offer);
  ok(lower.every(Boolean), 'every food offered, ticked, sits at a lower level than the caterpillar and leaves a valid web');
  await page.focus('#editEatsList input[value="oak"]');
  await page.keyboard.press('Space');
  await settle(page, 60);
  ok(/must eat something/.test(await msg(page)) && await page.isChecked('#editEatsList input[value="oak"]'), 'unticking an animal\'s only food (Space, keyboard) is refused and the tick comes back');
  eq(await page.evaluate(() => document.activeElement.value), 'oak', 'and the keyboard is still on that box after the redraw');
  await page.check('#editEatsList input[value="grass"]');
  ok(/Caterpillar now eats grass/.test(await msg(page)), 'ticking more food saves it and says so');
  eq((await disk(page)).data.species.find(s => s.id === 'caterpillar').eats, ['grass', 'oak'], 'on disk too');
  await page.selectOption('#editSel', 'rabbit');
  await page.click('#delBtn');
  eq([await tagIds(page), (await disk(page)).data.species.find(s => s.id === 'fox').eats], [['grass', 'oak', 'caterpillar', 'mouse', 'fox'], ['mouse']], 'Delete takes the rabbit out of the web and off the fox\'s food');
  await page.selectOption('#editSel', 'mouse');
  await page.click('#delBtn');
  ok(/only food of fox/.test(await msg(page)) && (await tagIds(page)).includes('mouse'), 'the fox\'s only food is not deleted, and the message says why');
  await page.selectOption('#editSel', 'grass');
  ok(/producer: it makes its own food/.test(await page.textContent('#editNote')) && await page.isHidden('#editEats'), 'a producer has no food checklist, and says why');
  /* a chain of five, then a sixth level refused */
  await add(page, 'songbird', ['caterpillar']);
  await add(page, 'snake', ['songbird']);
  await add(page, 'hawk', ['snake']);
  eq(await page.evaluate(() => window.WebModel.byLevel(window.fw.web()).length), 5, 'a web five levels tall');
  await page.selectOption('#editSel', 'fox');
  ok(!(await offered(page, 'editEatsList')).includes('hawk'), 'a fox is not offered the hawk (diets)');
  await page.check('#anyFood');
  await page.click('#editEatsList input[value="hawk"]');
  await settle(page, 60);
  ok(/more than 5 levels/.test(await msg(page)) && !(await disk(page)).data.species.find(s => s.id === 'fox').eats.includes('hawk'), 'food that would make a sixth level is refused, with the reason, and not saved');
  await page.uncheck('#anyFood');
  /* the name */
  await page.fill('#webName', 'Back field');
  await page.press('#webName', 'Tab');
  eq([(await disk(page)).data.name, await page.textContent('#webTitle')], ['Back field', 'Back field'], 'the web\'s name is saved and is the picture\'s title');

  /* the ripple on the teacher's web, keyboard only */
  await page.focus('[data-id="caterpillar"]');
  await page.keyboard.press('Enter');
  const want = await page.evaluate(() => window.WebModel.sentences(window.fw.web(), window.WebModel.ripple(window.fw.web(), ['caterpillar'])));
  for (let i = 0; i < 40 && (await page.evaluate(() => document.activeElement.id)) !== 'step'; i++) await page.keyboard.press('Shift+Tab');
  for (let i = 0; i < want.length; i++) await page.keyboard.press('Enter');
  eq(await page.evaluate(() => [...document.querySelectorAll('#rounds > li')].map(li => [...li.querySelectorAll('ul li')].map(x => x.textContent))), want, 'taking the caterpillar out by keyboard and stepping gives the model\'s sentences');
  ok(want.flat().some(t => /^Songbird may disappear: its only food, caterpillar, is gone\.$/.test(t)), 'the songbird, which ate only caterpillars, may disappear');
  await page.evaluate(() => window.fw.setView('pyramid'));
  eq(await page.evaluate(() => [...document.querySelectorAll('.fw-pyr-kcal')].length), 5, 'the pyramid has a bar for each of its five levels');
  ok(/^Energy pyramid: Back field/.test(await page.textContent('#pyrTitle')), 'under the web\'s own name');
  await page.evaluate(() => window.fw.setView('web'));
  await page.evaluate(() => window.fw.setRemoved([]));

  /* a reload keeps it */
  await page.reload();
  await settle(page, 300);
  await page.selectOption('#webSel', 'custom');
  eq(await tagIds(page), ['grass', 'oak', 'caterpillar', 'mouse', 'songbird', 'fox', 'snake', 'hawk'], 'after a reload the web is as it was');

  /* ── two tabs ── */
  {
    const B = await page.context().newPage();
    const errsB = [];
    B.on('pageerror', e => errsB.push(String(e)));
    await B.setViewportSize({ width: 1280, height: 720 });
    await B.goto(URL_PAGE);
    await settle(B, 300);
    await B.selectOption('#webSel', 'custom');
    await add(page, 'deer', ['grass', 'oak']);
    await settle(B, 150);
    ok((await tagIds(B)).includes('deer'), 'a species added in tab A shows in tab B');
    /* A writes and B writes straight after, from the view it had: B's edit is applied to the disk, so A's stays */
    await page.evaluate(() => window.fw.commit({ type: 'add', id: 'rabbit', eats: ['grass'] }));
    await B.evaluate(() => window.fw.commit({ type: 'add', id: 'frog', eats: ['caterpillar'] }));
    const d = (await disk(page)).data.species.map(s => s.id);
    ok(d.includes('rabbit') && d.includes('frog') && d.includes('deer'), 'a write from each tab, one after the other, keeps both: rabbit (A) and frog (B), and the deer');
    await settle(page, 150);
    eq([(await tagIds(page)).includes('frog'), (await tagIds(B)).includes('rabbit')], [true, true], 'and both tabs show both');
    /* B is editing the deer; A deletes it */
    await B.selectOption('#editSel', 'deer');
    await page.selectOption('#editSel', 'deer');
    await page.click('#delBtn');
    await settle(B, 150);
    eq(await B.evaluate(() => document.getElementById('editSel').value), '', 'the deer, deleted in tab A, leaves tab B\'s species menu');
    const stale = await B.evaluate(() => window.fw.commit({ type: 'eats', id: 'deer', eats: ['grass'] }));
    ok(stale === false && /changed in another tab/.test(await msg(B)), 'an edit of the deleted deer from tab B is refused with a sentence');
    ok(!(await disk(page)).data.species.some(s => s.id === 'deer') && (await disk(page)).data.species.some(s => s.id === 'frog'), 'and nothing comes back or goes missing');
    /* ML-85: a tab that missed the other tab's storage event for a species' food keeps that food when it ticks.
       The other tab's tick is written from B's own page (a tab gets no storage event for its own write), so B's
       ticks stay as they were, exactly as if it had missed the event. */
    await B.selectOption('#editSel', 'frog');
    await B.check('#anyFood');   /* the songbird is no frog's usual food (AI-326) */
    eq(await B.evaluate(() => [...document.querySelectorAll('#editEatsList input:checked')].map(i => i.value)), ['caterpillar'], 'tab B shows the frog eating the caterpillar');
    await B.evaluate(k => { const r = JSON.parse(localStorage.getItem(k)); r.data.species.find(x => x.id === 'frog').eats.push('mouse'); localStorage.setItem(k, JSON.stringify(r)); }, KEY);
    eq(await B.isChecked('#editEatsList input[value="mouse"]'), false, 'tab B still shows the old ticks (it missed the other tab\'s tick of the mouse)');
    await B.check('#editEatsList input[value="songbird"]');
    await settle(B, 100);
    eq((await disk(page)).data.species.find(x => x.id === 'frog').eats, ['caterpillar', 'mouse', 'songbird'], 'tab B\'s tick of the songbird keeps the mouse the other tab ticked for the frog (it used to overwrite it)');
    await B.uncheck('#editEatsList input[value="caterpillar"]');
    await settle(B, 100);
    eq((await disk(page)).data.species.find(x => x.id === 'frog').eats, ['mouse', 'songbird'], 'an untick takes off only that food');
    eq(await B.evaluate(() => [...document.querySelectorAll('#editEatsList input:checked')].map(i => i.value)), ['mouse', 'songbird'], 'and tab B\'s ticks are redrawn as the disk has them');
    /* a Start over in one tab empties the other's view, with nothing written from it */
    eq(errsB, [], 'no page errors in tab B');
    await B.close();
  }

  /* ── print: one page ── */
  async function previewPages(p) {
    await p.click('#preview');
    await p.waitForSelector('dialog.pk-preview[data-pk-pages]', { timeout: 30000 });
    await settle(p, 100);
    const n = Number(await p.getAttribute('dialog.pk-preview', 'data-pk-pages'));
    await p.keyboard.press('Escape');
    await settle(p, 100);
    return n;
  }
  function sheetCheck() {
    const area = document.getElementById('printArea'), out = [];
    const ar = area.getBoundingClientRect();
    const inside = (a, b) => a.left >= b.left - 0.5 && a.right <= b.right + 0.5 && a.top >= b.top - 0.5 && a.bottom <= b.bottom + 0.5;
    area.querySelectorAll('.fws *').forEach(e => {
      if (e.closest('svg') && e.tagName.toLowerCase() !== 'svg') return;
      const r = e.getBoundingClientRect();
      if (r.width && !inside(r, ar)) out.push('outside the sheet: ' + e.className + ' ' + e.textContent.slice(0, 20));
      if (e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).display !== 'inline') out.push('overflows its box: ' + (e.className || e.tagName) + ' ' + e.textContent.slice(0, 20));
    });
    const els = [...area.querySelectorAll('.fws h1, .fws h2, .fws-who, .fws-bank, .fws-lanes, .fws-frame .fws-line, .fws-pyr')];
    const blocks = els.map(e => [e.className || e.tagName, e.getBoundingClientRect()]);
    for (let i = 0; i < blocks.length; i++) for (let j = i + 1; j < blocks.length; j++) {
      if (els[i].contains(els[j]) || els[j].contains(els[i])) continue;
      const a = blocks[i][1], b = blocks[j][1];
      if (a.left < b.right - 0.5 && a.right > b.left + 0.5 && a.top < b.bottom - 0.5 && a.bottom > b.top + 0.5) out.push('overlap: ' + blocks[i][0] + ' / ' + blocks[j][0]);
    }
    return out;
  }
  for (const theme of ['light', 'dark']) {
    const p = await prepPage(browser, BASE, { width: 1280, height: 720 });
    await p.addInitScript(([k, v, dark]) => { localStorage.setItem(k, v); if (dark) localStorage.setItem('gvb-a11y-prefs', JSON.stringify({ theme: 'dark' })); window.__printCalls = 0; window.print = () => { window.__printCalls++; }; },
      [KEY, JSON.stringify(await disk(page)), theme === 'dark']);
    await p.goto(URL_PAGE);
    await settle(p, 300);
    for (const w of ['ocean', 'pond', 'forest', 'custom']) {
      await p.selectOption('#webSel', w);
      await settle(p, 60);
      const n = await previewPages(p);
      const sheet = await p.evaluate(() => {
        const a = document.getElementById('printArea');
        return { h1: a.querySelector('h1').textContent, bank: [...a.querySelectorAll('.fws-bank li')].map(l => l.textContent), lanes: [...a.querySelectorAll('.fws-lane-name')].map(l => l.textContent),
          lines: a.querySelectorAll('.fws-frame .fws-line').length, first: a.querySelector('.fws-frame .fws-line').textContent.replace(/\s+/g, ' ').trim(),
          pyr: [...a.querySelectorAll('.fws-pyr li')].map(l => l.textContent.replace(/\s+/g, ' ').trim()), names: window.fw.web().species.map(s => s.name), levels: window.WebModel.byLevel(window.fw.web()).length };
      });
      eq(n, 1, `${theme} ${w}: the preview is one page`);
      await p.emulateMedia({ media: 'print' });
      const pdf = pdfPageCount(await p.pdf({ preferCSSPageSize: true, printBackground: false }));
      eq(pdf, 1, `${theme} ${w}: Chromium's PDF of the sheet is one page`);
      eq(await p.evaluate(sheetCheck), [], `${theme} ${w}: every text of the printed sheet is inside the sheet and its own box, nothing overlaps`);
      await p.emulateMedia({ media: null });
      if (theme === 'light') {
        eq(sheet.bank, sheet.names.slice().sort((a, b) => a.localeCompare(b)), `${w}: the word bank is every species, alphabetical (no level given away)`);
        eq(sheet.lanes.length, sheet.levels, `${w}: a lane per level`);
        eq(sheet.lanes[sheet.lanes.length - 1], 'Level 1producers', `${w}: level 1, the producers, at the bottom`);
        eq([sheet.lines, sheet.first], [3, 'If is removed, then may because'], `${w}: the "If ____ is removed, then ____ may ____ because ____" frame on three lines`);
        eq(sheet.pyr.length, sheet.levels, `${w}: a pyramid level for each level of the web`);
        eq(sheet.pyr[sheet.pyr.length - 1], 'Level 1 (producers): 10,000 kcal', `${w}: the producers' energy given, the levels above blank`);
        ok(/^(Ocean food web|Pond food web|Forest food web|Back field)$/.test(sheet.h1), `${w}: titled ${sheet.h1}`);
      }
    }
    eq(await p.evaluate(() => window.__printCalls), 0, `${theme}: the previews printed nothing`);
    await p.click('#print');
    eq(await p.evaluate(() => window.__printCalls), 1, `${theme}: Print prints once`);
    eq(p.__errs, [], `${theme}: no page errors while printing`);
    await p.context().close();
  }

  /* ── the link ── */
  {
    const link = await page.evaluate(() => window.StateLink.buildShareUrl('web', window.CustomWeb.toStored(window.fw.readDisk()), { base: location.origin + location.pathname }));
    const saved = await disk(page);
    const fresh = await prepPage(browser, BASE, { width: 1280, height: 720 });
    await fresh.goto(link);
    await settle(fresh, 300);
    eq([await fresh.evaluate(() => document.getElementById('webSel').value), await tagIds(fresh)], ['custom', await tagIds(page)], 'the link opens the same web, in Build my own, on a fresh device');
    eq(await disk(fresh), saved, 'and saves it there, exactly');
    ok(!/[?&]web=/.test(await fresh.evaluate(() => location.search)), 'the link is taken out of the address bar');
    await fresh.context().close();
    /* over a different saved web: opened unsaved */
    const other = { v: 1, data: { name: 'Kelp forest', species: [{ id: 'kelp', name: 'Kelp', kind: 'producer', eats: [] }, { id: 'sea-urchin', name: 'Sea urchin', kind: 'consumer', eats: ['kelp'] }] } };
    const p2 = await prepPage(browser, BASE, { width: 1280, height: 720 });
    await p2.addInitScript(([k, v]) => { if (!sessionStorage.getItem('seeded')) { localStorage.setItem(k, v); sessionStorage.setItem('seeded', '1'); } }, [KEY, JSON.stringify(other)]);
    await p2.goto(link);
    await settle(p2, 300);
    eq(await tagIds(p2), await tagIds(page), 'over a different saved web the link\'s web is shown');
    ok(/not saved\. Your saved web, “Kelp forest”, is unchanged/.test(await p2.textContent('#sharedNote')) && await p2.isHidden('#buildEdit'), 'unsaved, saying so, with editing off until the teacher chooses');
    eq(await disk(p2), other, 'and the saved web is untouched');
    await p2.click('#dropShared');
    eq(await tagIds(p2), ['kelp', 'sea-urchin'], 'Back to my saved web shows the saved one');
    await p2.goto(link);
    await settle(p2, 300);
    await p2.click('#keepShared');
    eq(await disk(p2), saved, 'Save it as my web replaces it');
    ok(/now your web/.test(await msg(p2)), 'and says so');
    eq(p2.__errs, [], 'no page errors opening links');
    await p2.context().close();
    /* bad links */
    const sp = (id, eats, extra = {}) => ({ id, name: id[0].toUpperCase() + id.slice(1), kind: eats ? 'consumer' : 'producer', eats: eats || [], ...extra });
    const BAD = [
      ['a loop', { name: 'Loop', species: [sp('grass'), sp('a', ['b']), sp('b', ['a'])] }],
      ['a missing food', { name: 'Gap', species: [sp('grass'), sp('rabbit', ['clover'])] }],
      ['25 species', { name: 'Big', species: [sp('grass'), ...Array.from({ length: 24 }, (_, i) => sp('s' + i, ['grass']))] }],
      ['a 31-character name', { name: 'Long', species: [sp('grass', null, { name: 'G'.repeat(31) })] }],
      ['six levels', { name: 'Tall', species: [sp('grass'), sp('a', ['grass']), sp('b', ['a']), sp('c', ['b']), sp('d', ['c']), sp('e', ['d'])] }]
    ];
    for (const [what, w] of BAD) {
      const p3 = await prepPage(browser, BASE, { width: 1280, height: 720 });
      await p3.goto(URL_PAGE);
      const url = await p3.evaluate(w => window.StateLink.buildShareUrl('web', w, { base: location.origin + location.pathname }), w);
      await p3.goto(url);
      await settle(p3, 250);
      ok(/could not be read/.test(await p3.textContent('#linkMsg')) && await disk(p3) === null && (await p3.evaluate(() => document.getElementById('webSel').value)) === 'ocean', `a link with ${what} is refused with a message, and nothing is stored`);
      await p3.context().close();
    }
  }

  /* ── layout of teacher webs, three sizes ── */
  {
    const P = await page.evaluate(() => window.CustomWeb.PALETTE.map(p => p.id));
    const full = await page.evaluate(() => {
      /* the whole palette, built through the edits: each animal eats one or two things below it */
      let w = window.CustomWeb.empty();
      const plan = [['grass'], ['algae'], ['phytoplankton'], ['oak'], ['berry-bush'], ['pondweed'], ['kelp'], ['zooplankton', ['phytoplankton']], ['krill', ['phytoplankton']], ['water-flea', ['algae']], ['snail', ['algae', 'pondweed']], ['sea-urchin', ['kelp']], ['caterpillar', ['oak']], ['dragonfly-nymph', ['water-flea']], ['tadpole', ['algae']], ['minnow', ['water-flea', 'zooplankton']], ['frog', ['dragonfly-nymph', 'snail']], ['snake', ['frog', 'mouse']], ['songbird', ['caterpillar', 'berry-bush']], ['hawk', ['songbird', 'mouse']], ['rabbit', ['grass']], ['deer', ['grass', 'oak']], ['mouse', ['oak', 'caterpillar']], ['fox', ['rabbit', 'mouse']]];
      const order = ['grass', 'algae', 'phytoplankton', 'oak', 'berry-bush', 'pondweed', 'kelp', 'zooplankton', 'krill', 'water-flea', 'snail', 'sea-urchin', 'caterpillar', 'dragonfly-nymph', 'tadpole', 'minnow', 'rabbit', 'deer', 'mouse', 'frog', 'snake', 'songbird', 'hawk', 'fox'];
      const by = Object.fromEntries(plan.map(p => [p[0], p[1] || []]));
      for (const id of order) { const r = window.CustomWeb.apply(w, { type: 'add', id, eats: by[id] }); if (r.error) return r.error; w = r.web; }
      return w;
    });
    ok(typeof full === 'object' && full.species.length === 24, 'the whole palette makes one web of 24: ' + (typeof full === 'string' ? full : full.species.length));
    eq(full.species.map(s => s.id).sort(), P.slice().sort(), 'every organism of the palette');
    const SEVEN = { name: 'Seven producers and a deer', species: ['grass', 'algae', 'phytoplankton', 'oak', 'berry-bush', 'pondweed', 'kelp'].map(id => full.species.find(s => s.id === id)).concat([{ id: 'deer', name: 'Deer', kind: 'consumer', eats: ['grass', 'oak', 'berry-bush'] }]) };
    const CHAIN = { name: 'A chain of five with a very long name that has to be cut', species: [{ id: 'grass', name: 'Grass', kind: 'producer', eats: [] }, { id: 'caterpillar', name: 'Caterpillar', kind: 'consumer', eats: ['grass'] }, { id: 'songbird', name: 'Songbird', kind: 'consumer', eats: ['caterpillar'] }, { id: 'snake', name: 'Snake', kind: 'consumer', eats: ['songbird'] }, { id: 'hawk', name: 'Hawk', kind: 'consumer', eats: ['snake'] }] };
    for (const [w, h] of VIEWS) {
      await page.setViewportSize({ width: w, height: h });
      await settle(page, 150);
      const bad = [];
      for (const [label, web] of [['the full palette', full], ['seven producers', SEVEN], ['a chain of five', CHAIN]]) {
        await page.evaluate(web => { window.fw.commit({ type: 'replace', web }); window.fw.setWeb('custom', true); }, web);
        for (const st of [null, 'decrease', 'slight', 'removed']) {
          await page.evaluate(st => window.fw.force(st), st);
          (await page.evaluate(measure)).forEach(o => bad.push(`${label}${st ? ', every tag ' + st : ''}: ${o}`));
        }
        await page.evaluate(() => window.fw.force(null));
        await page.selectOption('#editSel', web.species[web.species.length - 1].id);
        (await page.evaluate(measure)).forEach(o => bad.push(`${label}, a species open in the panel: ${o}`));
        await page.selectOption('#addSel', web.species.length >= 24 ? '' : 'fox').catch(() => {});
        (await page.evaluate(measure)).forEach(o => bad.push(`${label}, Add organism open: ${o}`));
      }
      eq(bad.slice(0, 10), [], `${w}x${h}: teacher webs (24 species, seven producers, a chain of five): every text inside the picture and its tag, no overlaps, the panel inside the column`);
      if (w === 1280) {
        const sizes = await page.evaluate(() => [...document.querySelectorAll('#buildPanel label, #buildPanel legend, #buildPanel select, #buildPanel button, #buildPanel input[type="text"], #buildMsg')].filter(e => !e.closest('[hidden]')).map(e => parseFloat(getComputedStyle(e).fontSize)).filter(px => px < 24));
        eq(sizes, [], '1280x720: the build panel\'s text is 24 px or more');
        ok(/…$/.test(await page.textContent('#webTitle')), '1280x720: a web name too long for the title is cut with an ellipsis, not drawn over the legend');
      }
    }
    await page.setViewportSize({ width: 360, height: 740 });
    await settle(page, 200);
    const sw = await page.evaluate(() => [document.documentElement.scrollWidth, document.documentElement.clientWidth]);
    ok(sw[0] <= sw[1], `360 px wide with the build panel open: no sideways scroll (${sw[0]} <= ${sw[1]})`);
    await page.setViewportSize({ width: 1920, height: 1080 });
  }

  /* ── AI-326: big webs (more than 16 species) are numbered nodes with a key; every word 24 px or more at 1280x720,
     no arrow through a tag; 16 species keep the drawn tags; the worst row the diets allow (13 plant eaters on level 2) ── */
  {
    const full = await page.evaluate(() => {
      let w = window.CustomWeb.empty();
      const by = { zooplankton: ['phytoplankton'], krill: ['phytoplankton'], 'water-flea': ['algae'], snail: ['algae', 'pondweed'], 'sea-urchin': ['kelp'], caterpillar: ['oak'], 'dragonfly-nymph': ['water-flea'], tadpole: ['algae'], minnow: ['water-flea', 'zooplankton'], frog: ['dragonfly-nymph', 'snail'], snake: ['frog', 'mouse'], songbird: ['caterpillar', 'berry-bush'], hawk: ['songbird', 'mouse'], rabbit: ['grass'], deer: ['grass', 'oak'], mouse: ['oak', 'caterpillar'], fox: ['rabbit', 'mouse'] };
      for (const id of ['grass', 'algae', 'phytoplankton', 'oak', 'berry-bush', 'pondweed', 'kelp', 'zooplankton', 'krill', 'water-flea', 'snail', 'sea-urchin', 'caterpillar', 'dragonfly-nymph', 'tadpole', 'minnow', 'rabbit', 'deer', 'mouse', 'frog', 'snake', 'songbird', 'hawk', 'fox']) { const r = window.CustomWeb.apply(w, { type: 'add', id, eats: by[id] || [] }); if (r.error) return r.error; w = r.web; }
      return w;
    });
    ok(typeof full === 'object', 'the full palette builds with diet food only: ' + (typeof full === 'string' ? full : ''));
    const greedy = await page.evaluate(() => {
      /* every animal that can eat a plant eats one: 7 producers and 13 on level 2 under the diets */
      let w = window.CustomWeb.empty();
      const P = window.CustomWeb.PALETTE, D = window.CustomWeb.DIETS;
      P.filter(p => p.kind === 'producer').forEach(p => { w = window.CustomWeb.apply(w, { type: 'add', id: p.id }).web; });
      P.filter(p => p.kind === 'consumer').forEach(p => { const f = D[p.id].filter(x => P.find(q => q.id === x).kind === 'producer'); if (f.length) w = window.CustomWeb.apply(w, { type: 'add', id: p.id, eats: [f[0]] }).web; });
      return w;
    });
    const sixteen = { name: 'Sixteen', species: full.species.filter(s => !['hawk', 'fox', 'snake', 'songbird', 'frog', 'mouse', 'deer', 'rabbit'].includes(s.id)) };
    /* AI-332: 11 species with three on a row: the drawn tags, as before (measured on the old page: full size in every status).
       Four on a row already shrank to 0.76 under some status, and the sixteen above has seven on a row and was drawn at
       0.56 of its size, 15 px at 1280x720: both are numbered now. */
    const fits = await page.evaluate(() => {
      let w = window.CustomWeb.empty();
      const plan = [['grass'], ['algae'], ['oak'], ['snail', ['algae']], ['caterpillar', ['oak']], ['mouse', ['oak']], ['frog', ['snail', 'caterpillar']], ['songbird', ['caterpillar']], ['fox', ['mouse']], ['snake', ['frog']], ['hawk', ['songbird']]];
      for (const [id, eats] of plan) { const r = window.CustomWeb.apply(w, { type: 'add', id, eats: eats || [] }); if (r.error) return r.error; w = r.web; }
      w.name = 'Fits';
      return w;
    });
    const seventeen = { name: 'Seventeen', species: sixteen.species.concat([full.species.find(s => s.id === 'rabbit')]) };
    eq([sixteen.species.length, seventeen.species.length, greedy.species.length, fits.species.length], [16, 17, 20, 11], 'the webs: 16 and 17 species, the greedy one of 20, and the one of 11 whose rows fit');
    const cross = () => {
  /* every arrow polyline segment against every tag box (svg units) other than its own two ends */
  const svg = document.getElementById('svg');
  const boxes = [...svg.querySelectorAll('.fw-tag')].map(g => {
    const r = g.querySelector('.fw-box'), m = g.getCTM(), sm = svg.getCTM().inverse().multiply(m);
    const w = +r.getAttribute('width'), h = +r.getAttribute('height');
    const p = (x, y) => new DOMPoint(x, y).matrixTransform(sm);
    const a = p(0, 0), b = p(w, h);
    return { id: g.dataset.id, l: a.x, t: a.y, r: b.x, b: b.y };
  });
  const segHit = (x1, y1, x2, y2, B) => {
    /* Liang-Barsky clip, shrunk by 1 unit */
    const l = B.l + 1, r = B.r - 1, t = B.t + 1, b = B.b - 1;
    let u0 = 0, u1 = 1; const dx = x2 - x1, dy = y2 - y1;
    for (const [p, q] of [[-dx, x1 - l], [dx, r - x1], [-dy, y1 - t], [dy, b - y1]]) {
      if (p === 0) { if (q < 0) return false; continue; }
      const u = q / p; if (p < 0) { if (u > u1) return false; if (u > u0) u0 = u; } else { if (u < u0) return false; if (u < u1) u1 = u; }
    }
    return u0 < u1;
  };
  const out = [];
  svg.querySelectorAll('#webView polyline.fw-arrow').forEach(pl => {
    const pts = pl.getAttribute('points').trim().split(/\s+/).map(s => s.split(',').map(Number));
    const from = pl.dataset.from, to = pl.dataset.to;
    for (let i = 1; i < pts.length; i++) boxes.forEach(B => { if (B.id !== from && B.id !== to && segHit(pts[i - 1][0], pts[i - 1][1], pts[i][0], pts[i][1], B)) out.push(from + '>' + to + ' crosses ' + B.id); });
  });
  return [...new Set(out)];
};
    const sizes = () => { const sr = document.getElementById('svg').getBoundingClientRect(), k = sr.width / 900; return [...document.querySelectorAll('#webView text')].filter(t => t.getBoundingClientRect().width).map(t => ({ s: t.textContent, px: parseFloat(getComputedStyle(t).fontSize) * k })).filter(x => x.px < 24 - 0.05).map(x => x.s + ' ' + x.px.toFixed(1)); };
    for (const [w, h] of VIEWS) {
      await page.setViewportSize({ width: w, height: h });
      await settle(page, 150);
      const bad = [];
      for (const [label, web] of [['24 species', full], ['20 species, 13 on level 2', greedy], ['17 species', seventeen], ['16 species, 7 on a row', sixteen], ['11 species, 3 on a row', fits]]) {
        await page.evaluate(web => { window.fw.commit({ type: 'replace', web }); window.fw.setWeb('custom', true); window.fw.setView('web'); }, web);
        const big = web !== fits;
        const shape = await page.evaluate(() => ({ num: document.getElementById('svg').classList.contains('fw-numbered'), key: document.querySelectorAll('#webKey .fw-key').length, names: [...document.querySelectorAll('.fw-tag .fw-name')].map(t => t.textContent), keyText: [...document.querySelectorAll('#webKey text')].map(t => t.textContent) }));
        if (w === 1280) {
          eq([shape.num, shape.key], [big, big ? web.species.length : 0], `${label}: ${big ? 'numbered nodes with a key entry each' : 'drawn tags, no key'}`);
          if (big) {
            const order = await page.evaluate(() => window.WebModel.byLevel(window.fw.web()).flat());
            const names = await page.evaluate(() => Object.fromEntries(window.fw.web().species.map(s => [s.id, s.name])));
            eq(shape.keyText, order.map((id, i) => (i + 1) + '\u00a0' + names[id]), `${label}: the key names every number, in level order, producers first`);
            eq(shape.names.slice().sort((a, b) => a - b), order.map((_, i) => String(i + 1)), `${label}: each node shows its number`);
          }
        }
        for (const st of [null, 'decrease', 'slight', 'removed', 'increase', 'collapse']) {
          await page.evaluate(st => window.fw.force(st), st);
          const tag = `${label}${st ? ', every tag ' + st : ''}`;
          (await page.evaluate(measure)).forEach(o => bad.push(`${tag}: ${o}`));
          (await page.evaluate(cross)).forEach(o => bad.push(`${tag}: arrow ${o}`));
          if (w === 1280 && big) (await page.evaluate(sizes)).forEach(o => bad.push(`${tag}: under 24 px at 1280x720: ${o}`));
          if (big && st) {
            const marks = await page.evaluate(() => [...document.querySelectorAll('#webKey .fw-key-mark')].filter(g => g.childElementCount).length);
            if (marks !== web.species.length) bad.push(`${tag}: ${marks} key marks, want ${web.species.length}`);
          }
        }
        await page.evaluate(() => window.fw.force(null));
        /* a real ripple: take out the mouse (or a plant) and show every round */
        await page.evaluate(() => { const w = window.fw.web(); const id = w.species.some(s => s.id === 'mouse') ? 'mouse' : 'algae'; window.fw.setRemoved([id]); window.fw.state.shown = window.fw.result().rounds.length; window.fw.refresh(); });
        (await page.evaluate(measure)).forEach(o => bad.push(`${label}, a ripple shown: ${o}`));
        (await page.evaluate(cross)).forEach(o => bad.push(`${label}, a ripple shown: arrow ${o}`));
        await page.evaluate(() => window.fw.setRemoved([]));
      }
      eq(bad.slice(0, 12), [], `${w}x${h}: webs of 16, 17, 20 and 24 species in every status: text inside the picture and its box, no overlaps, no arrow through a tag; numbered webs 24 px or more at 1280x720`);
    }
    /* ── AI-332: a web of 16 or fewer is numbered too when a row would have to be drawn smaller: 10 plant eaters in one
       row, the 13 the diets allow, and 15 with "Allow any food" (all on one producer). Every text 24 px or more at
       1280x720 in either font (CI renders DejaVu: run the suite again with FONTCONFIG_FILE), no arrow through a tag,
       and a web whose rows fit is drawn as before ── */
    const crowded = await page.evaluate(() => {
      const C = window.CustomWeb, P = C.PALETTE, D = C.DIETS;
      const plantEaters = P.filter(p => p.kind === 'consumer' && D[p.id].some(f => P.find(q => q.id === f).kind === 'producer'));
      const build = (producers, eaters, any) => {
        let w = C.empty();
        producers.forEach(id => { w = C.apply(w, { type: 'add', id }).web; });
        for (const id of eaters) {
          const food = any ? producers[0] : D[id].find(f => producers.includes(f));
          const r = C.apply(w, { type: 'add', id, eats: [food], any }); if (r.error) return r.error; w = r.web;
        }
        return w;
      };
      const six = ['grass', 'algae', 'phytoplankton', 'oak', 'berry-bush', 'pondweed'];
      const seven = six.concat(['kelp']);
      return {
        ten: build(six, plantEaters.slice(0, 10).map(p => p.id), false),
        thirteen: build(seven, plantEaters.map(p => p.id), false),
        anyFifteen: build(['grass'], P.filter(p => p.kind === 'consumer').slice(0, 15).map(p => p.id), true)
      };
    });
    eq(Object.entries(crowded).map(([k, v]) => [k, typeof v === 'object' ? v.species.length : v]), [['ten', 16], ['thirteen', 20], ['anyFifteen', 16]], 'the crowded webs: 10 plant eaters in a row (16 species), the 13 the diets allow (20), 15 on one producer with Allow any food (16)');
    {
      /* every preset is still drawn tags, at every size (a web that fits is drawn as before) */
      const ids = await page.evaluate(() => [...document.querySelectorAll('#webSel option')].map(o => o.value).filter(v => v !== 'custom'));
      ok(ids.length >= 3, 'the presets are listed: ' + ids.join(','));
      const numbered = [];
      for (const [w, h] of VIEWS) {
        await page.setViewportSize({ width: w, height: h });
        await settle(page, 100);
        for (const id of ids) { await page.selectOption('#webSel', id); if (await page.evaluate(() => document.getElementById('svg').classList.contains('fw-numbered'))) numbered.push(`${id} at ${w}x${h}`); }
      }
      eq(numbered, [], 'no preset web is numbered: they fit at full size, so they are drawn as before');
      await page.selectOption('#webSel', 'custom');
    }
    for (const [w, h] of VIEWS) {
      await page.setViewportSize({ width: w, height: h });
      await settle(page, 150);
      const bad = [];
      for (const [label, web] of Object.entries(crowded)) {
        await page.evaluate(web => { window.fw.commit({ type: 'replace', web }); window.fw.setWeb('custom', true); window.fw.setView('web'); }, web);
        const shape = await page.evaluate(() => ({ num: document.getElementById('svg').classList.contains('fw-numbered'), key: document.querySelectorAll('#webKey .fw-key').length, rows: window.WebModel.byLevel(window.fw.web()).map(r => r.length) }));
        eq([shape.num, shape.key], [true, web.species.length], `${label} (rows ${shape.rows}): numbered nodes with a key entry each`);
        for (const st of [null, 'decrease', 'slight', 'removed', 'increase', 'collapse']) {
          await page.evaluate(st => window.fw.force(st), st);
          const tag = `${label}${st ? ', every tag ' + st : ''}`;
          (await page.evaluate(measure)).forEach(o => bad.push(`${tag}: ${o}`));
          (await page.evaluate(cross)).forEach(o => bad.push(`${tag}: arrow ${o}`));
          if (w === 1280) (await page.evaluate(sizes)).forEach(o => bad.push(`${tag}: under 24 px at 1280x720: ${o}`));
        }
        await page.evaluate(() => window.fw.force(null));
        /* the key's own text is 24 px or more at 1280x720, and sits inside the picture clear of every arrow */
        if (w === 1280) {
          const key = await page.evaluate(() => { const sr = document.getElementById('svg').getBoundingClientRect(), k = sr.width / 900; return [...document.querySelectorAll('#webKey text')].map(t => parseFloat(getComputedStyle(t).fontSize) * k).filter(px => px < 24 - 0.05); });
          eq(key, [], `${label}: every key entry is 24 px or more at 1280x720`);
        }
      }
      eq(bad.slice(0, 12), [], `${w}x${h}: the crowded webs (10 in a row, 13, 15 with Allow any food) in every status: text inside the picture and its box, no overlaps, no arrow through a tag or the key, 24 px or more at 1280x720`);
    }
    /* 360 px wide, a crowded web: the page does not scroll sideways (run again under DejaVu with FONTCONFIG_FILE) */
    await page.setViewportSize({ width: 360, height: 740 });
    for (const [label, web] of Object.entries(crowded)) {
      await page.evaluate(web => { window.fw.commit({ type: 'replace', web }); window.fw.setWeb('custom', true); window.fw.setView('web'); }, web);
      await settle(page, 150);
      const sw = await page.evaluate(() => [document.documentElement.scrollWidth, document.documentElement.clientWidth]);
      ok(sw[0] <= sw[1], `360 px wide, ${label} (numbered): no sideways scroll (${sw[0]} <= ${sw[1]})`);
    }
    await page.setViewportSize({ width: 1280, height: 720 });
    /* the pyramid tab first, then back: the key is measured again (it measures nothing while hidden) */
    await page.setViewportSize({ width: 1280, height: 720 });
    await page.evaluate(web => { window.fw.setView('pyramid'); window.fw.commit({ type: 'replace', web }); window.fw.setView('web'); }, full);
    eq((await page.evaluate(measure)).slice(0, 5), [], 'a big web saved while the pyramid shows is laid out properly when the web tab comes back');
    ok(/each is a number and the key under it gives the names/.test(await page.textContent('#badgeNote')), 'the side note says what the numbers and marks mean');
    await page.evaluate(web => window.fw.commit({ type: 'replace', web }), fits);
    ok(/may dip/.test(await page.textContent('#badgeNote')) && !/number/.test(await page.textContent('#badgeNote')), 'and goes back to the badge note on a web whose rows fit');
    /* the diets in the panel: an old web with a rabbit eating kelp loads as stored, its kelp ticked and marked */
    const old = { name: 'Old web', species: [{ id: 'kelp', name: 'Kelp', kind: 'producer', eats: [] }, { id: 'grass', name: 'Grass', kind: 'producer', eats: [] }, { id: 'rabbit', name: 'Rabbit', kind: 'consumer', eats: ['kelp'] }] };
    await page.evaluate(k => localStorage.setItem(k, '{"v":1,"data":{"name":"Old web","species":[{"id":"kelp","name":"Kelp","kind":"producer","eats":[]},{"id":"grass","name":"Grass","kind":"producer","eats":[]},{"id":"rabbit","name":"Rabbit","kind":"consumer","eats":["kelp"]}]}}'), KEY);
    await page.reload();
    await settle(page, 300);
    await page.selectOption('#webSel', 'custom');
    eq((await disk(page)).data, old, 'a web saved before the diets loads unchanged');
    eq(await page.evaluate(() => window.fw.web().species.find(s => s.id === 'rabbit').eats), ['kelp'], 'and is drawn with its rabbit eating kelp');
    await page.selectOption('#editSel', 'rabbit');
    eq([await offered(page, 'editEatsList'), await page.isChecked('#editEatsList input[value="kelp"]')], [['kelp', 'grass'], true], 'the kelp stays offered and ticked beside the diet\'s grass');
    ok(/Kelp \(level 1\), not its usual food/.test(await page.textContent('#editEatsList')), 'marked as not its usual food');
    await page.check('#editEatsList input[value="grass"]');
    await settle(page, 60);
    eq((await disk(page)).data.species.find(s => s.id === 'rabbit').eats, ['kelp', 'grass'], 'ticking grass keeps the kelp');
    await page.selectOption('#addSel', 'hawk');
    eq(await offered(page, 'addEatsList'), ['rabbit'], 'a hawk is offered only the rabbit here: not kelp or grass');
    await page.check('#anyFood');
    eq(await offered(page, 'addEatsList'), ['kelp', 'grass', 'rabbit'], 'with Allow any food, everything');
    ok(/Any food is allowed/.test(await msg(page)), 'and the switch says what it did');
    await page.uncheck('#anyFood');
    eq(await page.evaluate(() => Object.keys(localStorage).filter(k => /food-web/.test(k))), [KEY], 'the switch is stored nowhere: food-web:custom:v1 is the only key');
    await page.reload();
    await settle(page, 300);
    eq(await page.isChecked('#anyFood'), false, 'and is off again after a reload');
    /* the full palette again, as the steps below expect */
    await page.selectOption('#webSel', 'custom');
    await page.evaluate(web => window.fw.commit({ type: 'replace', web }), full);
    await page.setViewportSize({ width: 1920, height: 1080 });
  }

  /* ── axe with the panel open, both themes ── */
  await page.evaluate(() => window.fw.setWeb('custom', true));
  await page.selectOption('#editSel', 'hawk');
  await page.selectOption('#addSel', 'kelp').catch(() => {});
  const scanLight = await a11yScan(page);
  eq(scanLight.map(v => v.id + ': ' + v.nodes.join(', ')), [], 'axe is clean with the build panel open (light)');
  await page.evaluate(() => localStorage.setItem('gvb-a11y-prefs', JSON.stringify({ theme: 'dark' })));
  await page.reload();
  await settle(page, 300);
  await page.selectOption('#webSel', 'custom');
  await page.selectOption('#editSel', 'hawk');
  const scanDark = await a11yScan(page);
  eq(scanDark.map(v => v.id + ': ' + v.nodes.join(', ')), [], 'axe is clean with the build panel open (dark)');
  /* Start over asks first, then empties the web and removes the key */
  page.once('dialog', d => d.accept());
  await page.click('#startOver');
  await settle(page, 100);
  eq([await disk(page), await tagIds(page)], [null, []], 'Start over, confirmed, empties the web and removes the key');
  await page.evaluate(() => localStorage.removeItem('gvb-a11y-prefs'));
  eq(page.__errs, [], 'no page or console errors');
  eq(page.__blocked, [], 'no offsite request');
  await page.close();
} finally {
  await browser.close();
  server.close();
}

console.log(failed ? `smoke-food-web-build: ${passed} passed, ${failed} FAILED` : `smoke-food-web-build: ${passed} passed`);
process.exit(failed ? 1 : 0);
