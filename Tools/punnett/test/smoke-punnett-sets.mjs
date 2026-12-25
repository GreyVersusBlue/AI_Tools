// smoke-punnett-sets.mjs — 103 Punnett Square Lab's newer sets in a real browser (WS10, AI-492):
// codominance (roan cattle), ABO blood type, X-linked color vision.
//
//   node Tools/punnett/test/smoke-punnett-sets.mjs   (npm run test:punnett-sets-smoke)
//   FONTCONFIG_FILE=<dejavu.conf> node ...           (CI draws with DejaVu Sans only: run it both ways)
//
// What it holds: each newer set opens and crosses as the model says (all 36 ABO pairs in the page's grid);
// real superscripts on screen (a <sup> on every allele that has one) read aloud as 'C R, C W'; the
// pictures carry a mark besides colour; the three predictions of the newer sets set up their cross, hold
// their answer until Reveal and have one right choice; a link round-trips and a stranger's genotype is
// refused; the snapshot and the printed sheet draw the superscripts and print as many pages as the preview
// says; every word of the stage is 24px or more at 1280x720 and 1024x768, inside its container and clear of its
// neighbours; in fullscreen the stage and an open question and its answer are inside the window without scrolling;
// at 360px wide the page does not scroll sideways. Exits 1 on any failure.

/* global PunnettModel -- the page's model (Tools/punnett/pn-model.js), read inside page.evaluate() */
import { serve, launch, prepPage, settle, a11yScan } from '../../board-check/harness.mjs';

const PORT = 11510;
const BASE = `http://127.0.0.1:${PORT}`;
const URL_PAGE = BASE + '/Tools/103-punnett-square-lab.html';

let passed = 0, failed = 0;
const ok = (cond, label) => {
  if (cond) { passed++; return true; }
  failed++; console.log('  FAIL ' + label); return false;
};
const eq = (a, b, label) => ok(JSON.stringify(a) === JSON.stringify(b), `${label} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);
const pdfPageCount = buf => (buf.toString('latin1').match(/\/Type\s*\/Page[^s]/g) || []).length;

import { stageReport, fitReport } from './_pn-measure.mjs';

const only = process.env.PN_ONLY || '';   // a section name, for working on one part: fit, ...
const want = name => !only || only === name;
const server = await serve(PORT);
const browser = await launch();
try {
  if (want('main')) {
  const page = await prepPage(browser, BASE, { width: 1920, height: 1080 });
  await page.goto(URL_PAGE);
  await settle(page, 300);

  const readout = id => page.textContent(`[data-sim-readout="${id}"] [data-sim-part="value"]`);
  const plain = id => page.getAttribute(`[data-sim-readout="${id}"] [data-sim-part="value"]`, 'data-plain');
  const cells = () => page.evaluate(() => [...document.querySelectorAll('#grid tbody td')].map(td => { const g = td.querySelector('.pn-gt'); return g ? g.getAttribute('data-g') : ''; }));
  const reveal = async () => { await page.click('.sim-predict button:has-text("Reveal the answer")'); await settle(page, 50); };
  const setSet = async (set, p1, p2, extra) => page.evaluate(([s, a, b, x]) => window.pn.setCross(Object.assign({ set: s, p1: a, p2: b, filled: true }, x || {})), [set, p1, p2, extra]);

  /* ── the sets are offered, in the set choice, after the five older ones ── */
  const offered = await page.evaluate(() => [...document.querySelectorAll('[data-sim-control="set"] input')].map(i => i.value));
  eq(offered.slice(0, 5), ['shape', 'colour', 'flower', 'snap', 'two'], 'the five older sets first');
  eq(offered.slice(5, 8), ['roan', 'abo', 'xlinked'], 'roan cattle, ABO blood type and x-linked color vision follow');
  eq(await page.evaluate(() => [...document.querySelectorAll('[data-sim-control="set"] label')].slice(5, 8).map(l => l.textContent)),
    ['Codominance: cattle coat color', 'Multiple alleles: ABO blood type', 'X-linked: color vision'], 'their words');

  /* ── roan cattle: codominance ── */
  await page.selectOption('#preset', 'roan-rr');
  await settle(page, 30);
  eq(await page.evaluate(() => [window.pn.state.set, window.pn.state.p1, window.pn.state.p2, window.pn.state.filled]), ['roan', 'RW', 'RW', false], 'the roan preset sets the cross and empties the grid');
  eq(await page.evaluate(() => document.querySelector('.pn-scene').classList.contains('pn-big')), true, 'a newer set draws the bigger stage');
  eq(await page.evaluate(() => [...document.querySelectorAll('#grid thead th')].map(th => th.textContent)), ['CR', 'CW'], 'gametes show C with a raised R or W');
  eq(await page.evaluate(() => [...document.querySelectorAll('#grid thead th .pn-al sup')].map(s => s.textContent)), ['R', 'W'], 'the R and W are real superscripts (<sup>)');
  eq(await page.evaluate(() => [...document.querySelectorAll('#grid thead th .pn-gt')].map(s => s.getAttribute('aria-label'))), ['C R', 'C W'], 'a gamete is read aloud as C R');
  eq(await page.evaluate(() => document.querySelector('#par1 .pn-geno-big .pn-gt').getAttribute('aria-label')), 'C R, C W', 'a genotype is read aloud as C R, C W');
  eq(await page.textContent('#par1 .pn-pheno'), 'roan cattle', 'the parent card says roan');
  eq(await page.textContent('#par1 figcaption'), 'Parent 1 (top)', 'and which parent it is');
  eq(await cells(), ['', '', '', ''], 'the cells are empty before a prediction');
  eq(await page.evaluate(() => document.getElementById('expBlock').textContent), 'Predict first, then show the grid.', 'the block beside the grid asks for a prediction first');
  await page.click('#showGrid');
  await settle(page, 50);
  eq(await page.textContent('.sim-predict [data-sim-part="question"]'), 'roan × roan: what fraction of the offspring do you expect to be white?', 'the question names the cross in words and the double recessive-like type');
  await page.click('.sim-predict [data-sim-choice="1/4"]');
  await reveal();
  eq(await page.textContent('.sim-predict [data-sim-part="answer"]'), 'Answer: 1/4', 'white is 1/4');
  ok(/1 of the 4 boxes is white \(two white alleles\), so each offspring has a 1\/4 chance/.test(await page.textContent('.sim-predict [data-sim-part="explain"]')), 'the explanation counts the boxes and says what they are');
  eq(await cells(), ['RR', 'RW', 'RW', 'WW'], 'the grid fills on Reveal');
  eq([await plain('genoRatio'), await readout('phenoRatio')], ['1 RR : 2 RW : 1 WW', '1 red : 2 roan : 1 white'], 'the expected ratios: 1 red : 2 roan : 1 white');
  eq(await page.evaluate(() => [...document.querySelectorAll('#expBlock p')].map(p => p.textContent.replace(/\s+/g, ' ').trim())).then(a => a[1]), 'Phenotypes: 1 red : 2 roan : 1 white', 'the stage says it too');
  eq(await page.evaluate(() => [...document.querySelectorAll('#grid tbody td .sim-sr')].map(s => s.textContent)), [', red', ', roan', ', roan', ', white'], 'a screen reader hears each box’s coat');
  const roanMarks = await page.evaluate(() => [...document.querySelectorAll('#tally tbody tr')].map(r => [r.querySelector('th .pn-gt').dataset.g, r.querySelector('td svg').querySelectorAll('line').length, r.querySelector('td svg rect').getAttribute('fill')]));
  eq(roanMarks.map(r => r[0]), ['RR', 'RW', 'WW'], 'the roan rows run red, roan, white');
  ok(roanMarks[1][1] > 0 && roanMarks[0][1] === 0 && roanMarks[2][1] === 0, 'a roan picture has white hairs through it; red and white have none (a mark besides colour)');
  ok(roanMarks[1][2] === roanMarks[0][2], 'and its coat is the same red with hairs through it, not a pink blend');
  await page.click('#make20');
  await settle(page, 50);
  eq(await page.evaluate(() => window.pn.children().every(g => ['RR', 'RW', 'WW'].includes(g)) && window.pn.children().length), 20, 'Make 20 draws 20 tidy roan offspring');
  eq(await page.evaluate(() => { const d = window.pn.state.draws; return JSON.stringify([].concat(...d.map(x => PunnettModel.draw('RW', 'RW', x.n, Grouping.rng(x.seed), 'roan')))) === JSON.stringify(window.pn.children()); }), true, 'the offspring are PunnettModel.draw with the set named');
  eq(await page.evaluate(() => [...document.querySelectorAll('#tally tbody tr td:last-child')].reduce((s, td) => s + Number(td.textContent), 0)), 20, 'the observed column adds to 20');
  eq(await page.evaluate(() => [document.getElementById('roanNote').hidden, document.getElementById('aboNote').hidden, document.getElementById('domNote').hidden, document.getElementById('snapNote').hidden]), [false, true, true, true], 'the roan note, and not the dominant or snapdragon one');
  ok(/both show at once/.test(await page.textContent('#roanNote')) && /snapdragons are different/i.test(await page.textContent('#roanNote')) && /in-between/.test(await page.textContent('#roanNote')), 'the note says how roan differs from the snapdragons');

  /* ── ABO: every one of the 36 ordered pairs in the page's own grid and tally ── */
  const ABO = ['AA', 'Ai', 'BB', 'Bi', 'AB', 'ii'];
  const aboRun = await page.evaluate(async abo => {
    const bad = [];
    for (const a of abo) for (const b of abo) {
      window.pn.setCross({ set: 'abo', p1: a, p2: b, filled: true, draws: [] });
      const c = PunnettModel.cross(a, b, 'abo');
      const got = [...document.querySelectorAll('#grid tbody td .pn-gt')].map(g => g.dataset.g);
      const want = [].concat(...c.grid);
      if (JSON.stringify(got) !== JSON.stringify(want)) bad.push(`${a}x${b} grid ${got} vs ${want}`);
      const rows = [...document.querySelectorAll('#tally tbody tr')].map(r => r.querySelector('th .pn-gt').dataset.g + '=' + r.children[2].textContent);
      const wantRows = PunnettModel.genotypeOrder('abo').filter(g => c.genotypes[g]).map(g => g + '=' + (c.genotypes[g] / 4 * 100) + '%');
      if (JSON.stringify(rows) !== JSON.stringify(wantRows)) bad.push(`${a}x${b} rows ${rows} vs ${wantRows}`);
      if (document.getElementById('par1').querySelector('.pn-pheno').textContent !== PunnettModel.phenotype(a, 'abo') + ' blood') bad.push(`${a} card`);
    }
    return bad;
  }, ABO);
  eq(aboRun, [], 'all 36 ABO pairs: the page’s grid and tally rows are the model’s');
  await page.selectOption('#preset', 'abo-ab-o');
  eq(await page.evaluate(() => [window.pn.state.set, window.pn.state.p1, window.pn.state.p2]), ['abo', 'AB', 'ii'], 'AB x O preset');
  await page.click('#showGrid'); await reveal();
  eq(await cells(), ['Ai', 'Bi', 'Ai', 'Bi'], 'AB x O gives A and B');
  eq([await plain('genoRatio'), await readout('phenoRatio')], ['1 Ai : 1 Bi', '1 type A : 1 type B'], 'AB x O: 1 type A : 1 type B');
  eq(await page.evaluate(() => [...document.querySelectorAll('#grid thead th .pn-gt')].map(s => s.getAttribute('aria-label'))), ['I A', 'I B'], 'I A and I B are read aloud');
  eq(await page.evaluate(() => [...document.querySelectorAll('#grid tbody th .pn-gt')].map(s => [s.getAttribute('aria-label'), s.querySelectorAll('sup').length])), [['i', 0], ['i', 0]], 'the i allele has no superscript');
  eq(await page.evaluate(() => [document.getElementById('aboNote').hidden, document.getElementById('roanNote').hidden]), [false, true], 'the blood type note');
  const aboNote = await page.textContent('#aboNote');
  ok(/Rh factor \(\+ or −\) is left out/.test(aboNote), 'the note says Rh is left out, in one line');
  ok(!/paternity|donor|transfus|personality|health/i.test(aboNote), 'the note says nothing about what a blood type says about a person');
  const aboPics = await page.evaluate(() => {
    const out = {};
    ['Ai', 'Bi', 'AB', 'ii'].forEach(g => { window.pn.setCross({ set: 'abo', p1: g, p2: g, filled: true }); });
    window.pn.setCross({ set: 'abo', p1: 'AB', p2: 'AB', filled: true });
    [...document.querySelectorAll('#tally tbody tr')].forEach(r => { out[r.querySelector('th .pn-gt').dataset.g] = r.querySelector('td svg').querySelectorAll('line').length; });
    return out;
  });
  ok(aboPics.AB > aboPics.AA && aboPics.BB > 0 && aboPics.AA > 0, 'type A, B and AB pictures carry stripes (AB both) and type O has none: ' + JSON.stringify(aboPics));
  await page.evaluate(() => window.pn.setCross({ set: 'abo', p1: 'Ai', p2: 'Bi', filled: true }));


  /* ── X-linked color vision: mother X X, father X Y; per-sex ratios; a son is never a carrier ── */
  const MOTHERS = ['BB', 'Bb', 'bb'], FATHERS = ['BY', 'bY'];
  const xrun = await page.evaluate(async ([ms, fs]) => {
    const bad = [];
    for (const a of ms) for (const b of fs) {
      window.pn.setCross({ set: 'xlinked', p1: a, p2: b, filled: true, draws: [] });
      const c = PunnettModel.cross(a, b, 'xlinked');
      const got = [...document.querySelectorAll('#grid tbody td .pn-gt')].map(g => g.dataset.g);
      if (JSON.stringify(got) !== JSON.stringify([].concat(...c.grid))) bad.push(`${a}x${b} grid ${got}`);
      const lines = [...document.querySelectorAll('#expBlock p')].map(p => p.textContent.replace(/\s+/g, ' ').trim());
      const want = ['Daughters: ' + PunnettModel.ratio(c.bySex.daughters.classes, PunnettModel.classOrder('xlinked', 'daughters')),
        'Sons: ' + PunnettModel.ratio(c.bySex.sons.classes, PunnettModel.classOrder('xlinked', 'sons')),
        'All children: ' + PunnettModel.ratio(c.phenotypes, PunnettModel.phenotypeOrder('xlinked'))];
      if (JSON.stringify(lines) !== JSON.stringify(want)) bad.push(`${a}x${b} lines ${lines} vs ${want}`);
      if (/son, [^|]*carrier/.test([...document.querySelectorAll('#tally tbody td:nth-child(2)')].map(t => t.textContent).join('|'))) bad.push(`${a}x${b} a son is called a carrier`);
      const rows = [...document.querySelectorAll('#tally tbody tr')].map(r => r.querySelector('th .pn-gt').dataset.g);
      if (JSON.stringify(rows) !== JSON.stringify(PunnettModel.genotypeOrder('xlinked').filter(g => c.genotypes[g]))) bad.push(`${a}x${b} rows ${rows}`);
    }
    return bad;
  }, [MOTHERS, FATHERS]);
  eq(xrun, [], 'all six x-linked parent pairs: the page’s grid, three ratio lines (daughters, sons, all children) and tally rows are the model’s');
  await page.selectOption('#preset', 'x-carrier');
  eq(await page.evaluate(() => [window.pn.state.set, window.pn.state.p1, window.pn.state.p2, window.pn.state.filled]), ['xlinked', 'Bb', 'BY', false], 'the carrier mother preset');
  eq(await page.textContent('#par1 figcaption'), 'Mother (top)', 'parent 1 is the mother');
  eq(await page.textContent('#par2 figcaption'), 'Father (side)', 'parent 2 is the father');
  eq(await page.textContent('#par1 .pn-pheno'), 'typical vision, carrier', 'a carrier mother has typical vision, and is a carrier');
  eq(await page.evaluate(() => [...document.querySelectorAll('[data-sim-control="p1_0"] [data-sim-part="option"]')].map(i => i.parentNode.textContent)),
    ['Typical vision (X with B, X with B)', 'Typical vision, a carrier (X with B, X with b)', 'Color vision deficiency (X with b, X with b)'], 'the mother is offered BB, Bb, bb in words');
  eq(await page.evaluate(() => [...document.querySelectorAll('[data-sim-control="p2_0"] [data-sim-part="option"]')].map(i => i.parentNode.textContent)),
    ['Typical vision (X with B, and the Y)', 'Color vision deficiency (X with b, and the Y)'], 'the father is offered two, never a carrier');
  eq(await page.evaluate(() => [...document.querySelectorAll('#grid thead th .pn-gt')].map(g => g.getAttribute('aria-label'))), ['X capital B', 'X lowercase b'], 'the mother’s gametes: X, X');
  eq(await page.evaluate(() => [...document.querySelectorAll('#grid tbody th .pn-gt')].map(g => [g.getAttribute('aria-label'), g.querySelectorAll('sup').length])), [['X capital B', 1], ['Y', 0]], 'the father’s gametes: X and Y (no raised letter on the Y)');
  await page.click('#showGrid'); await reveal();
  eq(await cells(), ['BB', 'Bb', 'BY', 'bY'], 'carrier mother x typical father: BB, Bb, BY, bY');
  eq(await page.evaluate(() => [...document.querySelectorAll('#expBlock p')].map(p => p.textContent.replace(/\s+/g, ' ').trim())),
    ['Daughters: 1 typical vision : 1 typical vision, carrier', 'Sons: 1 typical vision : 1 color vision deficiency', 'All children: 3 typical vision : 1 color vision deficiency'], 'ratios for daughters, for sons and for all children, each saying which');
  eq([await readout('daughtersRatio'), await readout('sonsRatio'), await readout('phenoRatio')],
    ['1 typical vision : 1 typical vision, carrier', '1 typical vision : 1 color vision deficiency', '3 typical vision : 1 color vision deficiency'], 'the side column says the same');
  eq(await page.evaluate(() => [...document.querySelectorAll('#grid tbody td .sim-sr')].map(s => s.textContent)),
    [', daughter, typical vision', ', daughter, typical vision, carrier', ', son, typical vision', ', son, color vision deficiency'], 'a screen reader hears sex, vision and carrier for every box');
  const sym = await page.evaluate(() => [...document.querySelectorAll('#tally tbody tr')].map(r => { const svg = r.querySelector('td svg'); return [r.querySelector('th .pn-gt').dataset.g, svg.querySelectorAll('circle').length, svg.querySelectorAll('rect').length, svg.querySelectorAll('path').length]; }));
  eq(sym, [['BB', 1, 0, 0], ['Bb', 1, 0, 1], ['BY', 0, 1, 0], ['bY', 0, 1, 0]], 'a circle for a daughter, a square for a son, a half-shaded half for the carrier');
  eq(await page.evaluate(() => [...document.querySelectorAll('#tally tbody tr')].map(r => r.querySelector('td svg').querySelector('circle, rect').getAttribute('fill'))), ['#ffffff', '#ffffff', '#ffffff', 'var(--ink)'], 'only the son with the deficiency is fully shaded: told apart by shape and shading, not colour');
  eq(await page.evaluate(() => [document.getElementById('xNote').hidden, document.getElementById('domNote').hidden, document.getElementById('roanNote').hidden]), [false, true, true], 'the x-linked note');
  const xn = await page.textContent('#xNote');
  ok(/never a carrier/.test(xn) && /carrier and has typical vision/.test(xn) && /not a promise about any four children/.test(xn) && !/red-green color vision deficiency|colorblind|color blind|defect|disorder|suffer/i.test(xn), 'the note: a son is never a carrier, a carrier has typical vision, chance is for each child, respectful words');
  eq(await page.evaluate(() => [...document.querySelectorAll('[data-sim-readout="daughtersRatio"], [data-sim-readout="sonsRatio"]')].map(r => r.hidden)), [false, false], 'the daughters and sons readouts show for x-linked');
  await page.selectOption('#preset', 'rr-rr');
  eq(await page.evaluate(() => [...document.querySelectorAll('[data-sim-readout="daughtersRatio"], [data-sim-readout="sonsRatio"]')].map(r => r.hidden)), [true, true], 'and are hidden for the other sets: no control for what is not there');
  eq(await page.evaluate(() => document.querySelector('[data-sim-readout="phenoRatio"] dt').textContent), 'Expected phenotypes', 'the label is as it was');
  await page.selectOption('#preset', 'x-both');
  await page.click('#make100'); await settle(page, 50);
  const xmade = await page.evaluate(() => window.pn.children());
  ok(xmade.length === 100 && xmade.every(g => ['BB', 'Bb', 'bb', 'BY', 'bY'].includes(g)) && xmade.every(g => g.endsWith('Y') ? g.length === 2 : g[1] !== 'Y'), 'Make 100 draws tidy x-linked children');
  eq(await page.evaluate(() => { const d = window.pn.state.draws; return JSON.stringify([].concat(...d.map(x => PunnettModel.draw('Bb', 'bY', x.n, Grouping.rng(x.seed), 'xlinked')))) === JSON.stringify(window.pn.children()); }), true, 'the offspring are PunnettModel.draw with the set named');

  /* ── the new predictions: set up their cross, hold the answer until Reveal, one right choice ── */
  await page.evaluate(() => window.gate.show('calf'));
  eq(await page.evaluate(() => [window.pn.state.set, window.pn.state.p1, window.pn.state.p2, window.pn.state.filled]), ['roan', 'RR', 'WW', false], 'the calf question sets up a red x white cross, grid empty');
  const calfQ = await page.textContent('.sim-predict [data-sim-part="question"]');
  eq(calfQ, 'A red cow and a white bull have a calf. The two coat alleles are codominant. What does the calf look like?', 'the calf question');
  const calfChoices = await page.evaluate(() => [...document.querySelectorAll('.sim-predict [data-sim-choice]')].map(b => b.textContent));
  eq(calfChoices.length, 4, 'four choices');
  ok(!/roan/i.test(calfQ), 'the question does not say the answer');
  eq(await cells(), ['', '', '', ''], 'nothing is filled in while the question is open');
  ok(!/roan/i.test(await page.evaluate(() => document.getElementById('grid').textContent + document.getElementById('expBlock').textContent + document.getElementById('par1').textContent + document.title)), 'no word of the answer on the page, its title or the grid before Reveal');
  ok(!/roan/i.test(await page.evaluate(() => document.querySelector('[role="status"]').textContent)), 'nor in the announcement');
  eq(await page.evaluate(() => document.getElementById('results').classList.contains('sim-veiled')), true, 'the results are veiled');
  await page.click('.sim-predict [data-sim-choice="pink"]');
  await reveal();
  eq(await page.textContent('.sim-predict [data-sim-part="answer"]'), 'Answer: Red and white hairs together', 'the answer is roan, whatever was chosen');
  ok(/not pink: nothing is blended/.test(await page.textContent('.sim-predict [data-sim-part="explain"]')), 'the explanation takes the pink misconception on');
  eq(await cells(), ['RW', 'RW', 'RW', 'RW'], 'the grid fills on Reveal: all roan');
  await page.evaluate(() => window.gate.show('bloodkids'));
  eq(await page.evaluate(() => [window.pn.state.set, window.pn.state.p1, window.pn.state.p2, window.pn.state.filled]), ['abo', 'AB', 'ii', false], 'the blood question sets up AB x O, grid empty');
  const bq = await page.textContent('.sim-predict [data-sim-part="question"]');
  eq(bq, 'One parent has type AB blood and the other has type O. Which blood types can their children have?', 'the blood type question');
  eq(await page.evaluate(() => [...document.querySelectorAll('.sim-predict [data-sim-choice]')].map(b => b.textContent)),
    ['Only type AB', 'Type AB or type O', 'Any of the four types', 'Type A or type B only'], 'its four choices, each a real misconception but one');
  await reveal();
  eq(await page.textContent('.sim-predict [data-sim-part="answer"]'), 'Answer: Type A or type B only', 'the answer');
  ok(!/\b[ABI] i\b|\bI [AB]\b|\bX [Bb]\b|\^/.test(await page.textContent('.sim-predict [data-sim-part="explain"]')), 'the explanation shows no allele as plain letters (a genotype is drawn with raised letters or said in words)');
  eq(await cells(), ['Ai', 'Bi', 'Ai', 'Bi'], 'AB x O fills as A or B');
  await page.evaluate(() => window.gate.show('sons'));
  eq(await page.evaluate(() => [window.pn.state.set, window.pn.state.p1, window.pn.state.p2, window.pn.state.filled]), ['xlinked', 'Bb', 'BY', false], 'the sons question sets up carrier mother x typical father, grid empty');
  const sq = await page.textContent('.sim-predict [data-sim-part="question"]');
  eq(sq, 'A carrier mother and a father with typical vision have a son. What is the chance he has color vision deficiency?', 'the sons question');
  eq(await page.evaluate(() => [...document.querySelectorAll('.sim-predict [data-sim-choice]')].map(b => b.textContent)),
    ['1/4: one box out of four', '1/2: half of the sons', '0: his father has typical vision', '1 (every son): his mother is a carrier'], 'its four choices: three misconceptions and the answer');
  eq(await page.evaluate(() => document.getElementById('expBlock').textContent), 'Predict first, then show the grid.', 'no ratio is on the stage while it is open');
  eq(await page.evaluate(() => getComputedStyle(document.getElementById('xNote')).visibility), 'hidden', 'the side note is veiled while the question is open');
  await reveal();
  eq(await page.textContent('.sim-predict [data-sim-part="answer"]'), 'Answer: 1/2: half of the sons', 'the answer');
  ok(/The 1\/4 counts all four boxes, daughters too/.test(await page.textContent('.sim-predict [data-sim-part="explain"]')), 'the explanation takes the 1/4 misconception on');
  const answerIds = await page.evaluate(() => ['calf', 'bloodkids', 'sons'].map(id => { window.gate.show(id); const ids = [...document.querySelectorAll('.sim-predict [data-sim-choice]')].map(b => b.dataset.simChoice); window.gate.close(); return ids.indexOf({ calf: 'roan', bloodkids: 'a-b', sons: '1/2' }[id]); }));
  ok(new Set(answerIds).size === 3, 'the right choice is in a different place in each of the three questions: ' + answerIds);
  /* the fraction question for x-linked asks about all the children and counts boxes */
  await page.evaluate(() => { window.gate.close(); window.pn.setCross({ set: 'xlinked', p1: 'Bb', p2: 'bY', filled: false, draws: [] }); });
  await page.click('#showGrid'); await settle(page, 50);
  eq(await page.textContent('.sim-predict [data-sim-part="question"]'), 'carrier mother × father with color vision deficiency: what fraction of all the children do you expect to have color vision deficiency?', 'the x-linked fraction question');
  await reveal();
  eq(await page.textContent('.sim-predict [data-sim-part="answer"]'), 'Answer: 1/2', 'half of all the children');
  eq(await page.textContent('.sim-predict [data-sim-part="explain"]'), '2 of the 4 boxes show color vision deficiency (two b alleles, or a b allele and the Y), so each offspring has a 1/2 chance. A chance, not a promise: make some offspring and see.', 'its explanation');

  /* ── a link carries the cross and every Make press, and refuses a stranger's genotype ── */
  await setSet('abo', 'Ai', 'Bi', { draws: [{ seed: 11, n: 20 }, { seed: 12, n: 100 }] });
  const sent = await page.evaluate(() => ({ kids: window.pn.children(), payload: window.simState.payload() }));
  const sp = await prepPage(browser, BASE, { width: 1280, height: 720 });
  await sp.goto(URL_PAGE + '?sim=' + await page.evaluate(p => StateLink.encodeState(p), sent.payload));
  await settle(sp, 300);
  eq(await sp.evaluate(() => [window.pn.state.set, window.pn.state.p1, window.pn.state.p2, window.pn.state.filled]), ['abo', 'Ai', 'Bi', true], 'a shared ABO cross opens as sent');
  eq(await sp.evaluate(() => JSON.stringify(window.pn.children())) === JSON.stringify(sent.kids), true, 'with exactly the same 120 offspring');
  const link = async values => URL_PAGE + '?sim=' + await page.evaluate(p => StateLink.encodeState(p), { schema: 1, values });
  await sp.goto(await link({ set: 'abo', p1: 'iA', p2: 'Bi', filled: false, draws: '' }));
  await settle(sp, 300);
  eq(await sp.evaluate(() => window.pn.state.p1), 'Ai', 'iA is tidied to Ai');
  await sp.goto(await link({ set: 'abo', p1: 'Rr', p2: 'Bi', filled: true, draws: '' }));
  await settle(sp, 300);
  eq(await sp.evaluate(() => [window.pn.state.set, document.getElementById('shareNote').hidden]), ['shape', false], 'a genotype of another set is refused, and the page says so');
  await sp.goto(await link({ set: 'xlinked', p1: 'bB', p2: 'Yb', filled: true, draws: '3*20' }));
  await settle(sp, 300);
  eq(await sp.evaluate(() => [window.pn.state.set, window.pn.state.p1, window.pn.state.p2, window.pn.children().length]), ['xlinked', 'Bb', 'bY', 20], 'an x-linked link is tidied (bB, Yb) and opens with its offspring');
  await sp.goto(await link({ set: 'xlinked', p1: 'BY', p2: 'BY', filled: true, draws: '' }));
  await settle(sp, 300);
  eq(await sp.evaluate(() => [window.pn.state.set, document.getElementById('shareNote').hidden]), ['shape', false], 'a father as the mother is refused');
  await sp.goto(await link({ set: 'roan', p1: 'RW', p2: 'WW', filled: true, draws: '3*20' }));
  await settle(sp, 300);
  eq(await sp.evaluate(() => [window.pn.state.set, window.pn.children().length]), ['roan', 20], 'a roan link opens with its 20 offspring');
  eq(await sp.evaluate(() => Object.keys(localStorage)), [], 'sharing stores nothing');
  eq(sp.__errs, [], 'no page or console errors on the shared page');
  await sp.close();

  /* ── the snapshot and the printed sheet draw the superscripts ── */
  await setSet('roan', 'RW', 'RW', { draws: [{ seed: 4, n: 20 }] });
  const snap = await page.evaluate(() => {
    const svg = window.pn.buildSnapshot();
    return { sup: svg.querySelectorAll('tspan[baseline-shift="super"]').length, text: [...svg.querySelectorAll('text')].map(t => t.getAttribute('aria-label') || '').filter(Boolean) };
  });
  ok(snap.sup > 0, 'the snapshot raises the R and the W (' + snap.sup + ' superscripts)');
  ok(snap.text.indexOf('Parent 1: C R, C W') >= 0, 'and says them aloud: ' + snap.text.join(' | '));
  await page.evaluate(() => window.sheet.render());
  const sheet = await page.evaluate(() => {
    const a = document.getElementById('printArea'), svg = a.querySelector('.sim-sheet-picture svg');
    return { title: a.querySelector('.sim-sheet-title').textContent, rects: svg.querySelectorAll('rect').length, sup: svg.querySelectorAll('tspan[baseline-shift="super"]').length,
      setup: [...a.querySelectorAll('.sim-sheet-setup td')].map(td => td.textContent), ratioRows: a.querySelectorAll('.sim-sheet-data:not(.pn-strip) tbody tr').length,
      tallyRows: a.querySelectorAll('.pn-strip tbody tr').length, prompt: [...a.querySelectorAll('.sim-sheet-h')].map(h => h.textContent)[0] };
  });
  eq(sheet.title, 'Punnett square: roan × roan', 'the sheet names the cross in words');
  eq([sheet.rects, sheet.sup > 0, sheet.ratioRows, sheet.tallyRows], [4, true, 3, 20], 'a blank 2 by 2 grid with raised letters, a ratio row per coat and a 20-row tally');
  eq(sheet.setup, ['coat color', 'roan', 'roan'], 'the setup table');
  ok(/white \(\)/.test(sheet.prompt) === false && /white\? Then fill/.test(sheet.prompt), 'the prediction line has no empty genotype brackets: ' + sheet.prompt);
  await setSet('xlinked', 'Bb', 'BY', { draws: [{ seed: 4, n: 20 }] });
  await page.evaluate(() => window.sheet.render());
  const xs = await page.evaluate(() => {
    const a = document.getElementById('printArea');
    return { title: a.querySelector('.sim-sheet-title').textContent, setup: [...a.querySelectorAll('.sim-sheet-setup th, .sim-sheet-setup td')].map(t => t.textContent),
      cols: [...a.querySelectorAll('.pn-strip thead th')].map(t => t.textContent), rows: [...a.querySelectorAll('.sim-sheet-data:not(.pn-strip) tbody tr')].map(r => r.children[0].textContent),
      svgText: [...a.querySelectorAll('.sim-sheet-picture svg text')].map(t => t.getAttribute('aria-label') || t.textContent).slice(0, 2), prompt: [...a.querySelectorAll('.sim-sheet-h')].map(h => h.textContent)[0] };
  });
  eq(xs.title, 'Punnett square: carrier mother × father with typical vision', 'the x-linked sheet names the cross in words');
  eq(xs.setup, ['Trait', 'color vision', 'Mother (top)', 'mother, typical vision, carrier', 'Father (side)', 'father, typical vision'], 'its setup table says mother and father');
  eq(xs.cols, ['#', 'Mother flip', 'Father flip', 'Genotype', 'Daughter or son? Vision?'], 'its coin-flip columns');
  eq(xs.rows, ['Daughters: typical vision', 'Daughters: typical vision, carrier', 'Daughters: color vision deficiency', 'Sons: typical vision', 'Sons: color vision deficiency'], 'its results table counts daughters and sons apart, a carrier as its own row');
  ok(/^Mother: /.test(xs.svgText[0]) && /^Father: /.test(xs.svgText[1]), 'its blank grid names the mother and the father: ' + xs.svgText.join(' | '));
  ok(/what fraction of all the children do you expect to have color vision deficiency\? Then fill/.test(xs.prompt), 'its prediction line: ' + xs.prompt);
  await page.click('#preview');
  await page.waitForFunction(() => /^Page 1 of \d+$/.test((document.querySelector('.pk-preview-status') || {}).textContent || ''), null, { timeout: 5000 });
  const previewPages = Number((await page.textContent('.pk-preview-status')).replace(/^Page 1 of /, ''));
  await page.click('.pk-preview-close');
  await page.emulateMedia({ media: 'print' });
  eq(pdfPageCount(await page.pdf({ format: 'Letter' })), previewPages, 'Chromium prints as many pages as the preview said (' + previewPages + ')');
  ok(previewPages <= 2, 'the sheet is at most two pages');
  await page.emulateMedia({ media: 'screen' });


  /* ── fix pass 1: what a press announces with a question open, genotype words, snapshot, sheet text ── */
  const liveText = () => page.evaluate(() => document.querySelector('[role="status"]').textContent);
  for (const q of ['fifth', 'calf', 'bloodkids', 'sons']) {
    await page.evaluate(i => window.gate.show(i), q);
    await page.evaluate(() => { document.querySelector('[role="status"]').textContent = ''; });
    await page.evaluate(() => window.pn.make(20));
    eq(await liveText(), 'Made 20 offspring.', `${q} open: Make 20 announces that it was made and nothing of the result`);
    await page.evaluate(() => window.gate.close());
  }
  await page.evaluate(() => { window.pn.setCross({ set: 'shape', p1: 'Rr', p2: 'Rr', draws: [] }); window.pn.make(20); });
  ok(/^Made 20 offspring, draw set \d+: /.test(await liveText()), 'with no question open the announcement still says the result');
  await setSet('abo', 'AA', 'Bi', {});
  await page.check('[data-sim-control="p1_0"] input[value="Ai"]');
  ok(/one A, one i allele/.test(await liveText()) && /type A/.test(await liveText()), 'a parent change that keeps the phenotype says the genotype: ' + await liveText());
  await page.evaluate(() => window.sheet.render());
  ok(/one A, one i allele/.test(await page.evaluate(() => document.querySelector('.sim-sheet-title').textContent)), 'and so does the ABO sheet title, in the picker’s words');
  eq(await page.evaluate(() => { window.gate.show('fraction') ; return document.querySelector('.sim-predict [data-sim-part="question"]').textContent.includes('one A, one i allele'); }), true, 'and the ABO question');
  await page.evaluate(() => window.gate.close());
  for (const [set, a, b, has] of [['roan', 'RW', 'RW', false], ['abo', 'Ai', 'Bi', false], ['xlinked', 'Bb', 'BY', true]]) {
    await setSet(set, a, b, {});
    await page.evaluate(() => window.sheet.render());
    const txt = await page.evaluate(() => [...document.querySelectorAll('#printArea .sim-sheet-h')].map(h => h.textContent).join(' | '));
    eq(/the Y is the second/.test(txt), has, `${set}: the "(for a father, the Y is the second)" note is on the x-linked sheet only`);
  }
  /* the snapshot: every text inside its picture, every set, the worst crosses */
  const snaps = await page.evaluate(async () => {
    const bad = [];
    const cases = [['shape', 'Rr', 'Rr'], ['two', 'RrYy', 'RrYy'], ['snap', 'Rr', 'Rr'], ['colour', 'Yy', 'Yy'], ['flower', 'Pp', 'Pp'], ['roan', 'RW', 'RW'], ['roan', 'RR', 'WW'],
      ['abo', 'Ai', 'Bi'], ['abo', 'AB', 'AB'], ['xlinked', 'Bb', 'bY'], ['xlinked', 'Bb', 'BY'], ['xlinked', 'bb', 'BY']];
    for (const [set, a, b] of cases) for (const n of [0, 100]) {
      window.pn.setCross({ set, p1: a, p2: b, filled: true, draws: n ? [{ seed: 4, n }] : [] });
      const svg = window.pn.buildSnapshot(), vb = svg.viewBox.baseVal;
      [...svg.querySelectorAll('text')].filter(t => !t.getAttribute('transform')).forEach(t => { const bb = t.getBBox(); if (bb.x + bb.width > vb.width - 2 || bb.x < 0 || bb.y + bb.height > vb.height || bb.y < 0) bad.push(`${set} ${a}x${b} n=${n}: ${t.textContent.slice(0, 40)} right ${Math.round(bb.x + bb.width)} bottom ${Math.round(bb.y + bb.height)}`); });
    }
    return bad;
  });
  eq(snaps, [], 'the snapshot of every set keeps its title, key and lines inside the picture');
  await setSet('xlinked', 'Bb', 'BY', { draws: [{ seed: 4, n: 20 }] });
  ok((await page.evaluate(() => [...window.pn.buildSnapshot().querySelectorAll('text')].map(t => t.textContent))).some(t => /^Expected, all children: /.test(t)), 'the x-linked snapshot says its expected ratio is for all children');

  /* ── axe in both themes, nothing stored, nothing offsite ── */
  await setSet('abo', 'Ai', 'Bi', { draws: [{ seed: 4, n: 20 }] });
  eq((await a11yScan(page)).map(v => v.id + ': ' + v.nodes.join(', ')), [], 'axe is clean (light), ABO with offspring');
  await setSet('roan', 'RW', 'RW', { draws: [{ seed: 4, n: 20 }] });
  eq((await a11yScan(page)).map(v => v.id + ': ' + v.nodes.join(', ')), [], 'axe is clean (light), roan with offspring');
  eq(await page.evaluate(() => Object.keys(localStorage)), [], 'the page has stored nothing');
  eq(page.__errs, [], 'no page or console errors');
  eq(page.__blocked, [], 'no offsite request');
  await page.evaluate(() => localStorage.setItem('gvb-a11y-prefs', JSON.stringify({ theme: 'dark' })));
  await page.reload(); await settle(page, 300);
  await setSet('abo', 'Ai', 'Bi', { draws: [{ seed: 4, n: 20 }] });
  eq((await a11yScan(page)).map(v => v.id + ': ' + v.nodes.join(', ')), [], 'axe is clean (dark), ABO with offspring');
  await page.evaluate(() => localStorage.removeItem('gvb-a11y-prefs'));
  await page.close();

  }

  if (want('fit')) {
  /* ── every word of the stage is 24px or more, inside its box, clear of its neighbours; fullscreen fits ── */
  const longest = [
    ['roan, grid shown, 100 offspring', { set: 'roan', p1: 'RW', p2: 'RW', filled: true, draws: [{ seed: 5, n: 100 }] }],
    ['ABO Ai x Bi, 20 offspring', { set: 'abo', p1: 'Ai', p2: 'Bi', filled: true, draws: [{ seed: 6, n: 20 }] }],
    ['ABO, grid empty', { set: 'abo', p1: 'AB', p2: 'AB', filled: false, draws: [] }],
    ['x-linked carrier x affected, 100 offspring (the longest rows)', { set: 'xlinked', p1: 'Bb', p2: 'bY', filled: true, draws: [{ seed: 5, n: 100 }] }],
    ['x-linked carrier x typical, 20 offspring', { set: 'xlinked', p1: 'Bb', p2: 'BY', filled: true, draws: [{ seed: 7, n: 20 }] }],
    ['x-linked mother with deficiency x typical, grid shown', { set: 'xlinked', p1: 'bb', p2: 'BY', filled: true, draws: [] }],
    ['x-linked, grid empty', { set: 'xlinked', p1: 'Bb', p2: 'bY', filled: false, draws: [] }]
  ];
  for (const [w, h] of [[1280, 720], [1024, 768]]) {
    const p = await prepPage(browser, BASE, { width: w, height: h });
    await p.goto(URL_PAGE); await settle(p, 300);
    for (const [name, c] of longest) {
      await p.evaluate(c => window.pn.setCross(c), c);
      await p.click('#full'); await settle(p, 250);
      const r = await stageReport(p), f = await fitReport(p);
      eq([r.small, r.outside, r.overlap], [[], [], []], `${w}x${h} ${name}: every word 24px or more, inside its box, clear of the others (${r.words} words)`);
      eq(f.bad, [], `${w}x${h} ${name}: the stage is inside the fullscreen window`);
      ok(f.fullscreen, `${w}x${h}: it is fullscreen`);
      await leave(p);
    }
    /* a question open in fullscreen: the stage, the question and its answer all in the window */
    await p.evaluate(() => window.pn.setCross({ set: 'abo', p1: 'Ai', p2: 'Bi', filled: false }));
    await p.click('#full'); await settle(p, 250);
    for (const id of ['bloodkids', 'sons', 'calf', 'fraction']) {
      if (id === 'fraction') await p.evaluate(() => { window.gate.close(); window.pn.setCross({ set: 'xlinked', p1: 'Bb', p2: 'bY', filled: false, draws: [] }); });
      await p.evaluate(i => window.gate.show(i), id);
      await settle(p, 150);
      let f = await fitReport(p);
      eq(f.bad, [], `${w}x${h} fullscreen with the ${id} question open: stage and question inside the window`);
      await reveal2(p);
      f = await fitReport(p);
      eq(f.bad, [], `${w}x${h} fullscreen after Reveal of ${id}: stage and the answer inside the window`);
      const r2 = await stageReport(p);
      eq([r2.small, r2.outside, r2.overlap], [[], [], []], `${w}x${h} after Reveal of ${id}: every word 24px or more, inside its box`);
      await p.evaluate(() => window.gate.close());
    }
    eq(p.__errs, [], `${w}x${h}: no page or console errors`);
    await leave(p);
    await p.close();
  }
  async function leave(p) {
    await p.evaluate(() => { if (document.fullscreenElement) return document.exitFullscreen(); if (window.mounted.stage.exit) window.mounted.stage.exit(); });
    await settle(p, 150);
  }
  async function reveal2(p) { await p.click('.sim-predict button:has-text("Reveal the answer")'); await settle(p, 100); }

  }

  if (want('allfit')) {
    /* every pair of every newer set, after Make 1, 20 and 100, then with a question open and answered: the stage and what the class reads inside the window */
    const SETPAIRS = { roan: [['RR', 'RW', 'WW'], ['RR', 'RW', 'WW']], abo: [['AA', 'Ai', 'BB', 'Bi', 'AB', 'ii'], ['AA', 'Ai', 'BB', 'Bi', 'AB', 'ii']], xlinked: [['BB', 'Bb', 'bb'], ['BY', 'bY']] };
    for (const [w, h] of [[1280, 720], [1024, 768]]) {
      const p = await prepPage(browser, BASE, { width: w, height: h });
      await p.goto(URL_PAGE); await settle(p, 300);
      await p.click('#full'); await settle(p, 250);
      const bad = [];
      for (const [set, [ms, fs]] of Object.entries(SETPAIRS)) for (const a of ms) for (const b of fs) {
        for (const n of [1, 20, 100]) {
          await p.evaluate(c => window.pn.setCross(c), { set, p1: a, p2: b, filled: true, draws: [{ seed: 3, n }] });
          const r = await stageReport(p), f = await fitReport(p);
          if (r.small.length || r.outside.length || r.overlap.length || f.bad.length) bad.push(`${set} ${a}x${b} Make ${n}: ${JSON.stringify([r.small, r.outside, r.overlap, f.bad]).slice(0, 200)}`);
        }
        await p.evaluate(c => { window.pn.setCross(c); window.gate.show('fraction'); }, { set, p1: a, p2: b, filled: false, draws: [] });
        let f = await fitReport(p);
        await p.click('.sim-predict button:has-text("Reveal the answer")'); await settle(p, 30);
        f = await fitReport(p);
        const r2 = await stageReport(p);
        if (f.bad.length || r2.small.length || r2.outside.length || r2.overlap.length) bad.push(`${set} ${a}x${b} answered: ${JSON.stringify([f.bad, r2.small, r2.outside, r2.overlap]).slice(0, 200)}`);
        await p.evaluate(() => window.gate.close());
      }
      eq(bad, [], `${w}x${h} fullscreen: every pair of every newer set, after Make 1, 20 and 100 and with a question open and answered, fits and reads at 24px`);
      await p.close();
    }
  }

  if (want('360')) {
  /* ── 360px wide: nothing scrolls sideways ── */
  const np = await prepPage(browser, BASE, { width: 360, height: 640 });
  await np.goto(URL_PAGE); await settle(np, 300);
  for (const c of [{ set: 'shape', p1: 'Rr', p2: 'Rr', filled: true }, { set: 'two', p1: 'RrYy', p2: 'RrYy', filled: true }, { set: 'roan', p1: 'RW', p2: 'RW', filled: true, draws: [{ seed: 5, n: 100 }] }, { set: 'abo', p1: 'Ai', p2: 'Bi', filled: true, draws: [{ seed: 5, n: 100 }] }, { set: 'xlinked', p1: 'Bb', p2: 'bY', filled: true, draws: [{ seed: 5, n: 100 }] }]) {
    await np.evaluate(c => window.pn.setCross(c), c); await settle(np, 100);
    eq(await np.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth), true, `360px wide, ${c.set}: the page does not scroll sideways`);
  }
  await np.close();
  }
} finally {
  await browser.close();
  server.close();
}

console.log(failed ? `smoke-punnett-sets: ${passed} passed, ${failed} FAILED` : `smoke-punnett-sets: ${passed} passed`);
process.exit(failed ? 1 : 0);
