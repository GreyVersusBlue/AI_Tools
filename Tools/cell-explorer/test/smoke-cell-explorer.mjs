// smoke-cell-explorer.mjs — 104 Cell Explorer in a real browser (S15, AI-127).
//
//   node Tools/cell-explorer/test/smoke-cell-explorer.mjs   (npm run test:cell-explorer-smoke)
//
// What it holds, in the spec's words: clicking the nucleus shows its card and `aria-pressed`;
// Quiz mode hides every text label; Compare marks the three differences; a keyboard-only run
// visits every organelle (Tab outside in, Enter selects, Left and Right move); the print sheet
// has as many numbered blanks as the cell has parts. And beyond them: the drawing's text is at
// least 18 logical px and the stage is whole on a 1920 by 1080 screen; the Highlight menu
// selects; the quiz order repeats for its seed, Show name and Show job reveal in turn and no
// score is shown; the quiz ring pulses, and is a thick still ring under reduced motion; the
// predict gate veils the labels and the card; a shared cell opens as sent (and a bad link is
// clamped); Chromium's PDF has the pages the preview says (2 for one cell, 3 for Compare); axe
// is clean in both themes; the page stores nothing and asks for nothing offsite. Exits 1 on
// any failure.
// WS13 (AI-447) adds the bacterium and the yeast cell: every part of each is tapped with a real
// click, Tab visits each outside in, the quiz runs on each, each prints a sheet and a key (two
// pages), the predict question "Which of these cells has no nucleus?" answers bacterium, a shared
// link opens each (and is clamped when it names another cell's part), and every label sits inside
// the drawing, clear of the next label, with the card and the page whole at 1280 by 720, 1920 by
// 1080 and 1024 by 768 and no sideways scroll at 360 px wide. Run it a second time with
// FONTCONFIG_FILE=~/.cache/selector-scratch/op/dejavu-fonts.conf (GitHub's CI draws in DejaVu Sans only).

/* global CellData -- 104's data file (Tools/cell-explorer/ce-data.js), read inside page.evaluate() */
import { serve, launch, prepPage, settle, a11yScan } from '../../board-check/harness.mjs';

const PORT = 8818;
const BASE = `http://127.0.0.1:${PORT}`;
const URL_PAGE = BASE + '/Tools/104-cell-explorer.html';

let passed = 0, failed = 0;
const ok = (cond, label) => {
  if (cond) { passed++; return true; }
  failed++; console.log('  FAIL ' + label); return false;
};
const eq = (a, b, label) => ok(JSON.stringify(a) === JSON.stringify(b), `${label} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);
const pdfPageCount = buf => (buf.toString('latin1').match(/\/Type\s*\/Page[^s]/g) || []).length;

/* WS13: the cells added after animal and plant (AI-447): part 1 bacterium and yeast, part 2 the five specialized cells */
const NEW = ['bacterium', 'yeast', 'neuron', 'rbc', 'roothair', 'guard', 'muscle'];

const server = await serve(PORT);
const browser = await launch();
try {
  const page = await prepPage(browser, BASE, { width: 1920, height: 1080 });
  await page.goto(URL_PAGE);
  await settle(page, 300);

  const cardName = () => page.textContent('#cardName');
  const readout = id => page.textContent(`[data-sim-readout="${id}"] [data-sim-part="value"]`);
  const labels = () => page.evaluate(() => [...document.querySelectorAll('#labels [data-label]')].map(g => g.getAttribute('data-label')));
  const pressed = () => page.evaluate(() => [...document.querySelectorAll('#svg .ce-part[aria-pressed="true"]')].map(p => p.getAttribute('data-cell') + ':' + p.getAttribute('data-part')));

  /* ── the standard layout; opens on the animal cell, labels on, nothing chosen ── */
  eq(await page.evaluate(() => document.getElementById('printArea').parentNode === document.body), true, '#printArea is a direct child of <body>');
  const st = await page.evaluate(() => document.getElementById('stage').getBoundingClientRect().bottom);
  ok(st <= 1080, 'the drawing and its caption are whole on a 1920 by 1080 screen (bottom ' + Math.round(st) + ')');
  ok(await page.evaluate(() => [...document.querySelectorAll('#svg text')].every(t => parseFloat(getComputedStyle(t).fontSize) >= 18)), 'drawing text is at least 18 logical px');
  for (const type of NEW) {
    await page.evaluate(t => window.ce.setType(t, 'quiet'), type);
    ok(await page.evaluate(() => [...document.querySelectorAll('#svg text')].every(t => parseFloat(getComputedStyle(t).fontSize) >= 18)), `${type}: drawing text is at least 18 logical px`);
  }
  await page.evaluate(() => window.ce.setType('animal', 'quiet'));
  eq(await page.evaluate(() => [window.ce.state.type, window.ce.state.labels, window.ce.state.quiz, window.ce.state.sel]), ['animal', true, false, ''], 'opens on the animal cell, labels on, nothing selected');
  eq((await labels()).sort(), (await page.evaluate(() => CellData.ids('animal'))).sort(), 'every animal part has a label');
  eq(await readout('count'), 'This cell shows 9 of the parts.', 'the count readout');
  ok(/Not to scale/.test(await page.textContent('#caption')) && /many shapes/.test(await page.textContent('#caption')), 'the not-to-scale and many-shapes notes are shown');
  eq(await page.evaluate(() => document.getElementById('svg').getAttribute('role')), 'group', 'the svg holding the buttons is a group');

  /* ── clicking the nucleus shows its card and aria-pressed ── */
  await page.click('#svg .ce-part[data-part="nucleus"] .ce-sh >> nth=0');
  await settle(page, 50);
  eq(await cardName(), 'Nucleus', 'clicking the nucleus shows its card');
  ok(/DNA/.test(await page.textContent('#cardJob')), 'its job names the DNA');
  ok(!(await page.isHidden('#cardStopped')) && (await page.textContent('#cardStoppedText')).length > 10, 'and its "if this stopped" line');
  eq(await pressed(), ['animal:nucleus'], 'the nucleus is aria-pressed, and nothing else');
  eq(await readout('found'), 'Animal cells and plant cells', 'found in both');
  ok(await page.evaluate(() => document.querySelector('#labels [data-label="nucleus"] .ce-label').classList.contains('is-sel')), 'its label is marked');
  ok(/thick|7/.test(await page.evaluate(() => getComputedStyle(document.querySelector('.ce-part.is-sel .ce-sh')).strokeWidth)), 'the selection is a thick ring, not only a colour');
  ok((await page.evaluate(() => window.live.el.textContent)).indexOf('Nucleus') === 0, 'the selection is announced');

  /* the Highlight menu does the same */
  await page.selectOption('#highlight', 'golgi');
  await settle(page, 50);
  eq(await cardName(), 'Golgi apparatus', 'Highlight selects by name');
  eq(await pressed(), ['animal:golgi'], 'and presses that part');

  /* the lysosome card says where plant cells do the job; the mitochondrion card says plants have them */
  await page.click('#svg .ce-part[data-part="lysosome"] .ce-sh >> nth=0');
  ok(/vacuole/.test(await page.textContent('#cardNote')), 'the lysosome note: plant cells do much of this job in the vacuole');
  await page.click('#svg .ce-part[data-part="mitochondrion"] .ce-sh >> nth=0');
  ok(/mitochondria too/.test(await page.textContent('#cardNote')), 'the mitochondrion note: plant cells have them too');

  /* ── keyboard only: Tab visits every part outside in, Enter selects, Left and Right move ── */
  for (const type of ['animal', 'plant', ...NEW]) {
    await page.evaluate(t => window.ce.setType(t, 'quiet'), type);
    await page.evaluate(() => { document.getElementById('full').focus(); });
    const want = await page.evaluate(t => CellData.ids(t), type);
    const names = await page.evaluate(t => CellData.ids(t).map(id => CellData.view(id, t).name), type);
    let first = null;
    for (let i = 0; i < 40 && !first; i++) {
      await page.keyboard.press('Tab');
      first = await page.evaluate(() => document.activeElement && document.activeElement.getAttribute('data-part'));
    }
    const visited = [], cards = [];
    for (let i = 0; i < want.length; i++) {
      const id = await page.evaluate(() => document.activeElement.getAttribute('data-part'));
      visited.push(id);
      await page.keyboard.press('Enter');
      await settle(page, 20);
      cards.push(await cardName());
      await page.keyboard.press('Tab');
    }
    eq(visited, want, `${type}: Tab visits every part, outside in`);
    eq(cards, names, `${type}: Enter selects each, and its card shows`);
    await page.evaluate(id => { window.ce.select(id, null, 'quiet'); document.querySelector(`#svg .ce-part[data-part="${id}"]`).focus(); }, want[want.length - 1]);
    await page.keyboard.press('ArrowLeft');
    await settle(page, 20);
    eq(await page.evaluate(() => [document.activeElement.getAttribute('data-part'), window.ce.state.sel]), [want[want.length - 2], want[want.length - 2]], `${type}: Left moves to the previous part`);
    await page.keyboard.press('ArrowRight');
    await page.keyboard.press('ArrowRight');
    await settle(page, 20);
    eq(await page.evaluate(() => window.ce.state.sel), want[0], `${type}: Right from the last goes round to the first`);
  }
  await page.evaluate(() => window.ce.setType('plant', 'quiet'));
  eq(await readout('count'), 'This cell shows 10 of the parts.', 'the plant count readout');
  await page.click('#svg .ce-part[data-part="vacuole"] .ce-sh >> nth=0');
  eq(await cardName(), 'Large central vacuole', 'the plant cell names its large central vacuole');

  /* ── WS13: the bacterium and the yeast cell ── */
  const tap = async (type, id) => {
    await settle(page, 60);
    /* a real click on a point of the part that the part itself answers (the hit test, not a guess) */
    const pt = await page.evaluate(([t, i]) => {
      const g = document.querySelector(`#svg .ce-part[data-part="${i}"][data-cell="${t}"]`);
      for (const n of g.querySelectorAll('path, ellipse, circle')) {
        const m = n.getScreenCTM();
        const bb = n.getBBox();
        const spots = n.tagName === 'path'
          ? Array.from({ length: 49 }, (_, k) => ({ x: bb.x + bb.width * (Math.floor(k / 7) + 0.5) / 7, y: bb.y + bb.height * ((k % 7) + 0.5) / 7 }))
              .concat(Array.from({ length: 24 }, (_, k) => n.getPointAtLength(n.getTotalLength() * (k + 0.5) / 24)))
          : [{ x: +n.getAttribute('cx'), y: +n.getAttribute('cy') }];
        for (const sp of spots) {
          const x = m.a * sp.x + m.c * sp.y + m.e, y = m.b * sp.x + m.d * sp.y + m.f;
          const hit = document.elementFromPoint(x, y);
          const p = hit && hit.closest && hit.closest('.ce-part');
          if (p === g) return { x, y };
        }
      }
      return null;
    }, [type, id]);
    if (!pt) return false;
    await page.mouse.click(pt.x, pt.y);
    return true;
  };
  for (const type of NEW) {
    await page.evaluate(t => window.ce.setType(t, 'quiet'), type);
    const want = await page.evaluate(t => CellData.ids(t), type);
    eq((await labels()).sort(), [...want].sort(), `${type}: every part has a label`);
    eq(await page.evaluate(() => [...document.querySelectorAll('#svg .ce-part')].map(p => p.getAttribute('data-part'))), want, `${type}: the drawing holds exactly the parts in the data, outside in`);
    eq(await page.evaluate(() => document.getElementById('cardName').textContent), 'Click a part of the cell', `${type}: nothing is chosen at first`);
    for (const id of want) {
      const hit = await tap(type, id);
      ok(hit, `${type}/${id}: a click lands on the part`);
      if (!hit) continue;
      await settle(page, 20);
      const v = await page.evaluate(([i, t]) => CellData.view(i, t), [id, type]);
      eq(await cardName(), v.name, `${type}/${id}: tapping it shows its card`);
      eq(await pressed(), [`${type}:${id}`], `${type}/${id}: it is aria-pressed, and nothing else`);
      ok((await page.textContent('#cardJob')) === v.job && (await page.textContent('#cardStoppedText')) === v.stopped, `${type}/${id}: the card has its job and its "if this stopped" line`);
      eq(await readout('found'), v.foundIn, `${type}/${id}: the found-in readout`);
      ok(v.note ? (await page.textContent('#cardNote')) === v.note : await page.isHidden('#cardNote'), `${type}/${id}: the note is shown only when there is one`);
    }
    if (type === 'bacterium' || type === 'yeast') ok(/DNA/.test(await page.evaluate(([i, t]) => CellData.view(i, t).job, [type === 'bacterium' ? 'nucleoid' : 'nucleus', type])), `${type}: the DNA part says DNA`);
    eq(await readout('count'), `This cell shows ${want.length} of the parts.`, `${type}: the count readout`);
    eq(await page.textContent('#caption'), await page.evaluate(() => CellData.NOTES.scale + ' ' + CellData.NOTES.shape), `${type}: the caption is the same two notes as animal and plant (the drawing is as large)`);
    eq(await page.textContent('#levelsAbout'), await page.evaluate(t => { const c = CellData.cell(t); return c.about + (c.shape ? ' ' + c.shape : ''); }, type), `${type}: the About box says what kind of cell it is`);
    await page.evaluate(() => window.ce.select(CellData.ids(window.ce.state.type)[0], null, 'quiet'));
    await page.selectOption('#highlight', want[want.length - 1]);
    eq(await cardName(), (await page.evaluate(([i, t]) => CellData.view(i, t).name, [want[want.length - 1], type])), `${type}: Highlight selects by name`);
    /* the quiz runs on it */
    await page.selectOption('#preset', 'quiz-' + type);
    await settle(page, 50);
    eq(await page.evaluate(() => [window.ce.state.type, window.ce.state.quiz]), [type, true], `${type}: the Quiz preset`);
    eq(await page.evaluate(() => document.querySelectorAll('#labels text').length), 0, `${type}: quiz mode hides every text label`);
    const order = await page.evaluate(() => window.ce.quizList());
    eq(order, await page.evaluate(([t, sd]) => CellData.quizOrder(t, sd), [type, await page.evaluate(() => window.ce.state.seed)]), `${type}: the quiz order is the seeded one`);
    const walked = [];
    for (let i = 0; i < order.length; i++) {
      await page.click('#quizNext');
      walked.push(await page.evaluate(() => document.querySelector('#svg .ce-part.is-quiz').getAttribute('data-part')));
    }
    eq(walked, order, `${type}: Next organelle walks every part`);
    await page.click('#quizName');
    await page.click('#quizJob');
    ok(!(await page.isHidden('#cardStopped')), `${type}: Show name and Show job reveal the last part`);
    await page.selectOption('#preset', type);
    await settle(page, 50);
    eq(await page.evaluate(() => window.ce.state.quiz), false, `${type}: leaving the quiz`);
  }
  /* the new question */
  await page.evaluate(() => window.gate.show('nonucleus'));
  ok(/no nucleus/.test(await page.textContent('.sim-predict-q')), 'the new predict question asks which cell has no nucleus');
  await page.click('.sim-predict-choice[data-sim-choice="bacterium"]');
  await page.click('.sim-predict-actions button >> text=Reveal');
  ok(/Bacterium/.test(await page.textContent('.sim-predict-answer')) && /nucleoid/.test(await page.textContent('.sim-predict-explain')), 'its answer is the bacterium, with the nucleoid in the explanation');
  await page.click('.sim-predict-actions button >> text=Close');
  await page.click('#ask');
  ok(/root hair cell long and thin/.test(await page.textContent('.sim-predict-q')), 'the Predict button goes on to the root hair question');
  await page.click('.sim-predict-choice[data-sim-choice="surface"]');
  await page.click('.sim-predict-actions button >> text=Reveal');
  ok(/more surface/.test(await page.textContent('.sim-predict-answer')) && /surface/.test(await page.textContent('.sim-predict-explain')), 'its answer is more surface for taking in water');
  await page.click('.sim-predict-actions button >> text=Close');

  /* ── every label inside the drawing and clear of the next; the card and the page whole; at three screens ── */
  const fit = async label => {
    for (const type of ['animal', 'plant', ...NEW]) {
      await page.evaluate(t => { window.ce.setType(t, 'quiet'); window.ce.setQuiz(false, 'quiet'); window.ce.state.labels = true; }, type);
      await settle(page, 30);
      const r = await page.evaluate(() => {
        const svg = document.getElementById('svg');
        const box = svg.getBoundingClientRect();
        const t = [...svg.querySelectorAll('#labels .ce-label')].map(n => ({ id: n.parentNode.getAttribute('data-label'), r: n.getBoundingClientRect() }));
        const bad = [];
        for (const a of t) if (a.r.left < box.left || a.r.right > box.right - 2 || a.r.top < box.top || a.r.bottom > box.bottom) bad.push('outside ' + a.id);
        t.sort((a, b) => a.r.top - b.r.top);
        for (let i = 1; i < t.length; i++) if (t[i].r.top < t[i - 1].r.bottom - 0.5) bad.push('overlap ' + t[i - 1].id + '/' + t[i].id);
        return { bad, n: t.length };
      });
      eq(r.bad, [], `${label} ${type}: every label inside the drawing, none touching the next`);
      const lv = await page.evaluate(() => {
        const box = document.getElementById('levels');
        if (box.hidden) return { hidden: true };
        const li = [...document.querySelectorAll('#levelsList li')];
        const b = box.getBoundingClientRect(), bad = [];
        if (b.right > document.documentElement.clientWidth + 0.5) bad.push('strip wider than the window');
        for (const n of li) {
          const r = n.getBoundingClientRect();
          for (const t of n.querySelectorAll('.ce-lv-name, .ce-lv-eg')) {
            const tr = t.getBoundingClientRect();
            if (tr.left < r.left - 0.5 || tr.right > r.right + 0.5 || t.scrollWidth > t.clientWidth + 1) bad.push('text outside its level: ' + t.textContent);
            if (parseFloat(getComputedStyle(t).fontSize) < 24) bad.push('level text under 24 px: ' + t.textContent);
          }
          if (r.left < b.left - 0.5 || r.right > b.right + 0.5) bad.push('level outside the strip');
        }
        for (let i = 1; i < li.length; i++) {
          const a = li[i - 1].getBoundingClientRect(), c = li[i].getBoundingClientRect();
          if (a.top < c.bottom - 1 && c.top < a.bottom - 1 && a.right > c.left + 0.5 && c.right > a.left + 0.5) bad.push('levels overlap');
        }
        return { hidden: false, n: li.length, names: li.map(n => n.querySelector('.ce-lv-name').textContent), egs: li.map(n => n.querySelector('.ce-lv-eg').textContent), note: !document.getElementById('levelsNote').hidden, bad };
      });
      const rec = await page.evaluate(t => CellData.cell(t), type);
      if (rec.special) {
        eq(lv.bad, [], `${label} ${type}: the Levels strip holds its text`);
        eq(lv.names, ['Cell', 'Tissue', 'Organ', 'Organ system', 'Organism'], `${label} ${type}: five levels, zooming out`);
        eq(lv.egs, [rec.name, rec.levels.tissue, rec.levels.organ, rec.levels.system, rec.levels.body], `${label} ${type}: the levels are the data's chain`);
      } else if (type === 'bacterium' || type === 'yeast') {
        eq([lv.hidden, lv.n, lv.note], [false, 0, true], `${label} ${type}: the strip says it is one cell and one organism`);
      } else eq(lv.hidden, true, `${label} ${type}: no Levels strip`);
      /* the card, whatever part is chosen, keeps its words inside it, and the page does not scroll sideways */
      for (const id of await page.evaluate(t => CellData.ids(t), type)) {
        await page.evaluate(([i, t]) => window.ce.select(i, t, 'quiet'), [id, type]);
        const c = await page.evaluate(() => {
          const card = document.getElementById('card');
          const over = [...card.querySelectorAll('h2, p')].filter(n => n.scrollWidth > n.clientWidth + 1).map(n => n.id);
          return { over, page: document.documentElement.scrollWidth - document.documentElement.clientWidth };
        });
        if (c.over.length || c.page > 0) eq(c, { over: [], page: 0 }, `${label} ${type}/${id}: the card holds its words and the page does not scroll sideways`);
        else passed++;
      }
    }
  };
  for (const [w, h] of [[1920, 1080], [1280, 720], [1024, 768]]) {
    await page.setViewportSize({ width: w, height: h });
    await settle(page, 100);
    await fit(`${w}x${h}`);
  }
  await page.setViewportSize({ width: 1920, height: 1080 });
  await page.evaluate(() => window.ce.setType('animal', 'quiet'));
  await settle(page, 100);

  /* ── Compare marks the three differences ── */
  await page.check('[data-sim-control="type"] input[value="compare"]');
  await settle(page, 50);
  eq(await page.evaluate(() => [...document.querySelectorAll('#svg .ce-part.is-diff')].map(p => p.getAttribute('data-cell') + ':' + p.getAttribute('data-part')).sort()),
    ['plant:chloroplast', 'plant:vacuole', 'plant:wall'], 'Compare marks the cell wall, the chloroplasts and the large vacuole, in the plant cell');
  eq(await page.evaluate(() => document.querySelectorAll('#labels [data-diff]').length), 3, 'with three numbered tags');
  ok(await page.evaluate(() => getComputedStyle(document.querySelector('.ce-part.is-diff .ce-sh')).strokeDasharray !== 'none'), 'the mark is dashed, not only coloured');
  eq(await page.evaluate(() => [document.querySelectorAll('.ce-cell[data-cell="animal"] .ce-part').length, document.querySelectorAll('.ce-cell[data-cell="plant"] .ce-part').length]), [9, 10], 'both cells drawn side by side');
  ok(await page.evaluate(() => { const r = [...document.querySelectorAll('.ce-cell')].map(c => c.getBoundingClientRect()); return r[0].right <= r[1].left; }), 'side by side, not overlapping');
  eq(await page.evaluate(() => document.querySelector('[data-sim-control="quiz"] input').disabled), true, 'Quiz mode needs one cell');
  await page.click('.ce-cell[data-cell="animal"] .ce-part[data-part="lysosome"] .ce-sh >> nth=0');
  eq(await pressed(), ['animal:lysosome'], 'a part only one cell shows is pressed in that cell');
  await page.click('.ce-cell[data-cell="plant"] .ce-part[data-part="mitochondrion"] .ce-sh >> nth=0');
  eq((await pressed()).sort(), ['animal:mitochondrion', 'plant:mitochondrion'], 'a shared part is pressed in both cells');

  /* ── Quiz mode hides every text label; the order repeats for its seed ── */
  await page.selectOption('#preset', 'quiz-animal');
  await settle(page, 50);
  eq(await page.evaluate(() => [window.ce.state.type, window.ce.state.quiz]), ['animal', true], 'the Quiz: animal preset');
  eq(await page.evaluate(() => document.querySelectorAll('#labels text').length), 0, 'Quiz mode hides every text label');
  ok(await page.evaluate(() => [...document.querySelectorAll('#svg .ce-part')].every(p => /^Cell part \d+$/.test(p.getAttribute('aria-label')))), 'and the parts\' names');
  const order = await page.evaluate(() => window.ce.quizList());
  eq(order, await page.evaluate(() => CellData.quizOrder('animal', window.ce.state.seed)), 'the quiz order is Grouping.rng\'s for the seed');
  const got = [];
  for (let i = 0; i < order.length; i++) {
    await page.click('#quizNext');
    got.push(await page.evaluate(() => document.querySelector('#svg .ce-part.is-quiz').getAttribute('data-part')));
    if (i === 2) {
      eq(await cardName(), 'Which part is this?', 'the name is hidden until asked');
      eq(await page.evaluate(() => document.querySelectorAll('#labels text').length), 0, 'still no label');
      await page.click('#quizName');
      eq(await cardName(), (await page.evaluate(id => CellData.view(id, 'animal').name, got[2])), 'Show name reveals it');
      eq(await labels(), [got[2]], 'and labels that one part only');
      ok(await page.isHidden('#cardStopped'), 'the job is still hidden');
      await page.click('#quizJob');
      ok(!(await page.isHidden('#cardStopped')), 'Show job reveals the card');
      ok(/Organelle 3 of 9/.test(await page.textContent('#quizWhere')), 'the quiz says where it is');
      ok(!/score|correct|points/i.test(await page.textContent('#quizBox')), 'no score is kept or shown');
    }
  }
  eq(got, order, 'Next organelle walks the seeded order');
  ok(await page.evaluate(() => getComputedStyle(document.querySelector('.ce-part.is-quiz .ce-sh')).animationName) === 'ce-pulse', 'the quiz ring pulses');
  await page.click('#quizNew');
  ok(await page.evaluate(() => window.ce.state.qi === -1 && document.querySelectorAll('.ce-part.is-quiz').length === 0), 'New order starts again');
  await page.uncheck('[data-sim-control="quiz"] input');
  eq((await labels()).length, 9, 'Quiz off brings the labels back');

  /* ── predict veils the labels, the card and the readouts ── */
  await page.evaluate(() => { window.gate.show('chloroplast'); });
  await settle(page, 50);
  ok(await page.evaluate(() => ['labels', 'card'].every(id => document.getElementById(id).classList.contains('sim-veiled'))), 'a question veils the labels and the card');
  await page.click('.sim-predict-choice >> text=Chloroplast');
  await page.click('.sim-predict-actions button >> text=Reveal');
  ok(await page.evaluate(() => !document.getElementById('labels').classList.contains('sim-veiled')), 'Reveal unveils them');
  ok(/Chloroplast/.test(await page.textContent('.sim-predict-answer')), 'and gives the answer');
  await page.click('.sim-predict-actions button >> text=Close');

  /* ── print: numbered blanks equal to the cell's count; the key on a page of its own ── */
  for (const [type, n] of [['animal', 9], ['plant', 10], ['bacterium', 9], ['yeast', 11], ['neuron', 4], ['rbc', 3], ['roothair', 4], ['guard', 4], ['muscle', 4]]) {
    await page.evaluate(t => window.ce.setType(t, 'quiet'), type);
    await page.evaluate(() => window.sheet.render());
    const sh = await page.evaluate(() => {
      const a = document.getElementById('printArea');
      return {
        nums: [...a.querySelectorAll('.sim-sheet-picture [data-num]')].map(g => g.getAttribute('data-num')),
        jobs: a.querySelectorAll('.sim-sheet-data tbody tr').length,
        words: a.querySelectorAll('.sim-sheet-words li').length,
        keyRows: a.querySelectorAll('.ce-key tbody tr').length,
        text: [...a.querySelectorAll('.sim-sheet-picture text')].map(t => t.textContent)
      };
    });
    eq(sh.nums, Array.from({ length: n }, (_, i) => String(i + 1)), `${type}: ${n} numbered blanks on the diagram`);
    ok(sh.text.length === n && sh.text.every(t => /^\d+$/.test(t)), `${type}: the diagram on paper names no part (${sh.text.join(' ')})`);
    eq([sh.jobs, sh.words, sh.keyRows], [n, n, n], `${type}: a match-the-job row, a word-bank word and a key row per part`);
    await page.emulateMedia({ media: 'print' });
    /* Ctrl+P builds the sheet on beforeprint, after print-area.css has hidden the page: the
       picture must still be drawn (SimKit copies visibility only where a node differs from its
       parent, AI-132, so print-area.css's hiding does not reach the copy). */
    const hiddenOnPaper = await page.evaluate(() => {
      window.dispatchEvent(new Event('beforeprint'));
      const s = document.querySelector('#printArea .sim-sheet-picture svg');
      return [...s.querySelectorAll('path, circle, text')].filter(n => getComputedStyle(n).visibility !== 'visible').length;
    });
    eq(hiddenOnPaper, 0, `${type}: a Ctrl+P sheet's picture is drawn, not hidden`);
    eq(pdfPageCount(await page.pdf({ format: 'Letter' })), 2, `${type}: Chromium prints two pages, the sheet and its key`);
    await page.emulateMedia({ media: 'screen' });
  }
  await page.evaluate(() => window.ce.setType('compare', 'quiet'));
  await page.click('#preview');
  await page.waitForSelector('.pk-preview-status', { timeout: 5000 });
  await page.waitForFunction(() => /^Page 1 of \d+$/.test(document.querySelector('.pk-preview-status').textContent), null, { timeout: 5000 });
  eq(await page.textContent('.pk-preview-status'), 'Page 1 of 3', 'Compare: the preview shows the animal sheet, the plant sheet and the key');
  await page.click('.pk-preview-close');
  await settle(page, 100);
  await page.emulateMedia({ media: 'print' });
  eq(pdfPageCount(await page.pdf({ format: 'Letter' })), 3, 'Compare: Chromium prints three pages, as the preview said');
  await page.emulateMedia({ media: 'screen' });

  /* ── axe both themes; nothing stored; nothing offsite ── */
  await page.evaluate(() => { window.ce.setType('animal', 'quiet'); window.ce.select('nucleus', 'animal', 'quiet'); });
  const scanLight = await a11yScan(page);
  eq(scanLight.map(v => v.id + ': ' + v.nodes.join(', ')), [], 'axe is clean (light)');
  for (const type of NEW) {
    await page.evaluate(t => { window.ce.setType(t, 'quiet'); window.ce.select(CellData.ids(t)[1], t, 'quiet'); }, type);
    eq((await a11yScan(page)).map(v => v.id + ': ' + v.nodes.join(', ')), [], `axe is clean (${type})`);
  }
  await page.evaluate(() => window.ce.setType('animal', 'quiet'));
  await page.evaluate(() => window.ce.select('nucleus', 'animal', 'quiet'));
  await page.evaluate(() => window.ce.setQuiz(true, 'quiet'));
  await page.click('#quizNext');
  const scanQuiz = await a11yScan(page);
  eq(scanQuiz.map(v => v.id + ': ' + v.nodes.join(', ')), [], 'axe is clean in quiz mode');
  eq(await page.evaluate(() => Object.keys(localStorage)), [], 'the page has stored nothing');
  eq(page.__errs, [], 'no page or console errors');
  eq(page.__blocked, [], 'no offsite request');
  await page.evaluate(() => localStorage.setItem('gvb-a11y-prefs', JSON.stringify({ theme: 'dark' })));
  await page.reload();
  await settle(page, 200);
  eq(await page.evaluate(() => document.documentElement.getAttribute('data-theme')), 'dark', 'the page is in the dark theme');
  await page.check('[data-sim-control="type"] input[value="compare"]');
  const scanDark = await a11yScan(page);
  eq(scanDark.map(v => v.id + ': ' + v.nodes.join(', ')), [], 'axe is clean (dark)');
  eq(page.__errs, [], 'no page or console errors in the dark theme');

  /* ── a shared cell: ?sim= ── */
  const link = async payload => URL_PAGE + '?sim=' + await page.evaluate(p => StateLink.encodeState(p), payload);
  const sp = await prepPage(browser, BASE, { width: 1280, height: 720 });
  await sp.goto(await link({ schema: 1, values: { type: 'plant', labels: true, quiz: true, sel: '', side: 'plant', seed: 77, qi: 4, name: true, job: false } }));
  await settle(sp, 300);
  eq(await sp.evaluate(() => [window.ce.state.type, window.ce.state.quiz, window.ce.state.seed, window.ce.state.qi, window.ce.state.shownName]), ['plant', true, 77, 4, true], 'a shared quiz opens where it was');
  eq(await sp.evaluate(() => document.querySelector('#svg .ce-part.is-quiz').getAttribute('data-part')), await sp.evaluate(() => CellData.quizOrder('plant', 77)[4]), 'on the same part, from the same seed');
  await sp.goto(await link({ schema: 1, values: { type: 'animal', labels: false, quiz: false, sel: 'chloroplast', side: 'plant', seed: -5, qi: 99 } }));
  await settle(sp, 300);
  eq(await sp.evaluate(() => [window.ce.state.type, window.ce.state.labels, window.ce.state.sel, window.ce.state.seed, window.ce.state.qi]), ['animal', false, '', 0, -1], 'a link naming a part the cell does not show is clamped');
  for (const [type, sel, ok1] of [['bacterium', 'plasmid', 'plasmid'], ['yeast', 'budscar', 'budscar'], ['bacterium', 'nucleus', ''], ['yeast', 'chloroplast', ''], ['plant', 'flagellum', '']]) {
    await sp.goto(await link({ schema: 1, values: { type, labels: true, quiz: false, sel, side: type } }));
    await settle(sp, 300);
    eq(await sp.evaluate(() => [window.ce.state.type, window.ce.state.sel]), [type, ok1], `a shared ${type} cell opens with ${ok1 || 'nothing'} chosen (asked for ${sel})`);
  }
  await sp.goto(await link({ schema: 1, values: { type: 'yeast', labels: true, quiz: true, sel: '', side: 'yeast', seed: 5, qi: 10, name: true, job: true } }));
  await settle(sp, 300);
  eq(await sp.evaluate(() => [window.ce.state.type, window.ce.state.quiz, window.ce.state.qi]), ['yeast', true, 10], 'a shared yeast quiz opens on its eleventh part');
  await sp.goto(await link({ schema: 1, values: { type: 'bacterium', quiz: true, qi: 40 } }));
  await settle(sp, 300);
  eq(await sp.evaluate(() => window.ce.state.qi), 8, 'a quiz step past the last part is clamped to the bacterium\'s ninth');
  await sp.goto(await link({ schema: 1, values: { type: 'fungus' } }));
  await settle(sp, 300);
  eq(await sp.evaluate(() => window.ce.state.type), 'animal', 'a link with no cell type it knows is refused');
  eq(await sp.evaluate(() => Object.keys(localStorage)), [], 'sharing stores nothing');
  await sp.close();

  /* ── 360 px wide: the page does not scroll sideways, for any cell, with a part chosen ── */
  const np = await prepPage(browser, BASE, { width: 360, height: 740 });
  await np.goto(URL_PAGE);
  await settle(np, 300);
  for (const type of ['animal', 'plant', 'compare', ...NEW]) {
    await np.evaluate(t => window.ce.setType(t, 'quiet'), type);
    await settle(np, 50);
    for (const id of type === 'compare' ? [''] : await np.evaluate(t => CellData.ids(t), type)) {
      if (id) await np.evaluate(([i, t]) => window.ce.select(i, t, 'quiet'), [id, type]);
      const w = await np.evaluate(() => [document.documentElement.scrollWidth, document.documentElement.clientWidth]);
      if (w[0] > w[1]) eq(w[0], w[1], `360 px: ${type}${id ? '/' + id : ''} scrolls sideways`);
      else passed++;
    }
  }
  eq(np.__errs, [], 'no page or console errors at 360 px');
  await np.close();

  /* ── reduced motion: the quiz ring is a thick still ring ── */
  const rp = await prepPage(browser, BASE, { width: 1280, height: 720 });
  await rp.emulateMedia({ reducedMotion: 'reduce' });
  await rp.goto(URL_PAGE);
  await settle(rp, 300);
  await rp.selectOption('#preset', 'quiz-plant');
  await rp.click('#quizNext');
  const still = await rp.evaluate(() => { const c = getComputedStyle(document.querySelector('.ce-part.is-quiz .ce-sh')); return [c.animationName, parseFloat(c.strokeWidth)]; });
  ok(still[0] === 'none' && still[1] >= 7, 'under reduced motion the quiz ring is still and thick (' + still.join(', ') + ')');
  eq(rp.__errs, [], 'no page or console errors under reduced motion');
} finally {
  await browser.close();
  server.close();
}

console.log(failed ? `smoke-cell-explorer: ${passed} passed, ${failed} FAILED` : `smoke-cell-explorer: ${passed} passed`);
process.exit(failed ? 1 : 0);
