// smoke-atom-builder.mjs — 143 Atom Builder in a real browser (S13 part 1, AI-237; part 2, AI-265).
//
//   node Tools/atom-builder/test/smoke-atom-builder.mjs   (npm run test:atom-builder-smoke)
//
// What it holds, for part 1 (the data, the model, the atom drawing and the steppers): the page opens at carbon-12,
// neutral, with every readout right; each stepper adds and takes away one, by its buttons and by Left/Right and +/-
// on the keyboard; a proton more makes a different element and a stepper moves the family (neon to sodium: noble
// gases to alkali metals); the electrons' stepper is held to max(0, p - 4) .. p + 3 and follows the protons; Make it
// neutral, Common isotope and Reset, by button and by key; building sodium gives shells 2-8-1 on the page, and Na+,
// Cl- and Fe2+ show [2,8], [2,8,8] and [2,8,14] (the last with "Outer shell", never "valence", and the simplification
// note); no protons is no element. THE PICTURE IS THE MODEL: for every element, neutral and at both ends of its
// electron range, the nucleus has p plus-signed protons and n dotted neutrons, there is one ring per shell, and each
// ring carries its shell's electrons; in "just counts" each ring's number is its shell's count. THE LAYOUT, FOR EVERY
// ONE OF THOSE ATOMS, in both views: at 1280x720, 1920x1080 and 1024x768 every SVG text is inside the picture and its
// own place (the card, the key, the notes' column), no two texts overlap, the notes touch no ring or electron, the
// counts' pills hold their numbers and cover no other, and the side column's text is inside the column; at 1280x720
// the notation, name, counts and key are 24 px or more as drawn, every other stage text 16 px or more, and the
// readouts and steppers 24 px or more. At 360 px wide the page does not scroll sideways. The three predictions veil
// and set the atom; fullscreen; the snapshot is the whole stage; axe clean in both themes; nothing stored, nothing
// offsite. Run it again with FONTCONFIG_FILE pointing at a DejaVu-only fonts.conf (as CI renders).
//
// Part 2 (AI-265): the table is the 36 elements in their real places (each tile where its period and group put it,
// none overlapping, the key and the mass panel in the table's gaps), each tile coloured with its family's fill AND
// hatched with its family's pattern, all eight different, the legend saying the same; the tiles are buttons in
// reading order (Tab goes H, He, Li, ... Kr; Enter and Space build); clicking Na builds 11/12/11 with shells 2-8-1 and
// rings Na; "Highlight family" keeps one family's colour and turns the rest plain, and on "This element's family" a
// stepper moves it (neon to sodium: noble gases to alkali metals); the nine presets; an ion says "Outer shell", never
// "Valence electrons"; the notes are 24 px or more at 1280x720; every tile's texts are inside it and stacked without
// their ink touching (measured with canvas measureText, not guessed); the worksheet is one page in the preview and in
// Chromium's PDF, with three Bohr diagrams whose rings match the shells, the counting table (row 1 the atom on the
// board), and the blank table of 36 with its key of eight, every text inside its box on paper.
// Exits 1 on any failure.
//
// Port 9196.
/* global AtomData, AtomModel, StateLink -- the page's own globals and the share encoder, read inside page.evaluate() */
import { serve, launch, prepPage, settle, a11yScan } from '../../board-check/harness.mjs';

const PORT = 9196;
const BASE = `http://127.0.0.1:${PORT}`;
const URL_PAGE = BASE + '/Tools/143-atom-builder.html';

let passed = 0, failed = 0;
const ok = (cond, label) => {
  if (cond) { passed++; return true; }
  failed++; console.log('  FAIL ' + label); return false;
};
const eq = (a, b, label) => ok(JSON.stringify(a) === JSON.stringify(b), `${label} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);

const VIEWS = [[1280, 720], [1920, 1080], [1024, 768]];
const READ = ['element', 'z', 'mass', 'charge', 'isotope', 'shells', 'valence', 'family', 'common'];

const server = await serve(PORT);
const browser = await launch();
try {
  const page = await prepPage(browser, BASE, { width: 1920, height: 1080 });
  await page.goto(URL_PAGE);
  await settle(page, 300);
  const readout = id => page.textContent(`[data-sim-readout="${id}"] [data-sim-part="value"]`);
  const readAll = () => Promise.all(READ.map(readout));
  const A = () => page.evaluate(() => { const a = window.ab.atom; return [a.p, a.n, a.e]; });
  const set = (p, n, e) => page.evaluate(([p, n, e]) => window.ab.setAtom({ p, n, e }), [p, n, e]);
  const btn = (id, part) => page.click(`[data-sim-control="${id}"] [data-sim-part="${part}"]`);
  const stepperShows = () => page.evaluate(() => ['p', 'n', 'e'].map(id => +document.querySelector(`[data-sim-control="${id}"] [data-sim-part="output"]`).textContent));
  /* what the picture shows: protons, neutrons, ring count, and each ring's electrons (by distance from the centre) */
  const picture = () => page.evaluate(() => {
    const g = window.ab.geometry;
    const rings = [...document.querySelectorAll('#rings circle')].map(c => +c.getAttribute('r'));
    const per = rings.map(() => 0);
    document.querySelectorAll('#electrons circle.ab-e').forEach(c => {
      const d = Math.hypot(+c.getAttribute('cx') - g.CX, +c.getAttribute('cy') - g.CY);
      let best = 0; rings.forEach((r, i) => { if (Math.abs(r - d) < Math.abs(rings[best] - d)) best = i; });
      if (Math.abs(rings[best] - d) < 0.5) per[best]++; else per.push('off-ring');
    });
    const protons = [...document.querySelectorAll('#nucleus circle.ab-p')];
    return {
      p: protons.length,
      plusSigns: document.querySelectorAll('#nucleus path.ab-p-sign').length,
      n: document.querySelectorAll('#nucleus circle.ab-n').length,
      dotted: [...document.querySelectorAll('#nucleus circle.ab-n')].every(c => getComputedStyle(c).strokeDasharray !== 'none'),
      minusSigns: document.querySelectorAll('#electrons path.ab-e-sign').length,
      shells: per,
      counts: [...document.querySelectorAll('#electrons .ab-shell-count text')].map(t => +t.textContent)
    };
  });

  /* ── opens at carbon-12 ── */
  eq(await A(), [6, 6, 6], 'opens at 6 protons, 6 neutrons, 6 electrons');
  eq(await readAll(), ['Carbon (C)', '6', '12', '0 (neutral)', 'carbon-12', '2-4', '4', 'Nonmetals', 'Yes'], 'the readouts at the start: carbon-12');
  eq(await stepperShows(), [6, 6, 6], 'the steppers show 6, 6, 6');
  eq(await page.evaluate(() => [document.getElementById('sym').textContent, document.getElementById('supMass').textContent, document.getElementById('subZ').textContent, document.getElementById('supCharge').textContent, document.getElementById('cardName').textContent, document.getElementById('cardKind').textContent]),
    ['C', '12', '6', '', 'Carbon', 'Neutral atom'], 'the card writes carbon-12 as a chemist does, and says neutral atom');
  eq(await picture(), { p: 6, plusSigns: 6, n: 6, dotted: true, minusSigns: 6, shells: [2, 4], counts: [] }, 'the picture: 6 protons with plus signs, 6 dotted neutrons, rings of 2 and 4 electrons');
  eq(await page.evaluate(() => [...document.querySelectorAll('#key text')].map(t => t.textContent)), ['6 protons', '6 neutrons', '6 electrons'], 'the key counts each particle');
  ok(/Not to scale: the real nucleus is about 1\/10,000 the width of the atom\. Electrons are better described as a cloud; rings are a simple model\./.test(await page.evaluate(() => [...document.querySelectorAll('#notes text')].map(t => t.textContent).join(' '))), 'the two notes: not to scale, and rings are a simple model');
  eq(await page.evaluate(() => document.getElementById('svg').getAttribute('aria-label')), 'A model of an atom and a table of the first 36 elements. Carbon-12, neutral atom. 6 protons, 6 neutrons, 6 electrons. Electron shells 2-4.', 'the picture describes itself');
  eq(await page.textContent('[data-sim-control="e"] .sim-hint'), 'From 2 to 9 with 6 protons.', 'the electrons\' range is shown');

  /* ── the steppers, by button ── */
  await btn('p', 'plus');
  eq(await A(), [7, 6, 6], 'Protons + adds one');
  eq(await readAll(), ['Nitrogen (N)', '7', '13', '+1', 'nitrogen-13', '2-4', '4', 'Nonmetals', 'No: the common isotope is nitrogen-14'], 'a proton more is nitrogen-13 with charge +1, a different element');
  ok(/a different element/.test(await page.evaluate(() => window.live.last())), 'and it is announced as a different element');
  await btn('p', 'minus');
  await btn('n', 'plus');
  eq([await A(), await readout('isotope'), await readout('element'), await readout('common')], [[6, 7, 6], 'carbon-13', 'Carbon (C)', 'No: the common isotope is carbon-12'], 'a neutron more: carbon-13, the same element');
  await btn('n', 'plus');
  eq([await readout('isotope'), await readout('mass')], ['carbon-14', '14'], 'another: carbon-14');
  await btn('e', 'minus');
  eq([await readout('charge'), await page.textContent('#cardKind'), await page.textContent('#supCharge')], ['+1', 'Positive ion', '+'], 'an electron fewer: charge +1, a positive ion, C+');
  await btn('e', 'plus'); await btn('e', 'plus');
  eq([await readout('charge'), await page.textContent('#cardKind'), await page.textContent('#supCharge')], ['−1', 'Negative ion', '−'], 'an electron more than protons: charge -1');

  /* a stepper moves the family */
  await set(10, 10, 10);
  eq([await readout('family'), await readout('valence')], ['Noble gases', '8'], 'neon: noble gases, 8 valence electrons');
  await btn('p', 'plus'); await btn('e', 'plus'); await btn('n', 'plus'); await btn('n', 'plus');
  eq([await A(), await readout('family'), await readout('shells'), await readout('valence')], [[11, 12, 11], 'Alkali metals', '2-8-1', '1'], 'a proton (and an electron) more: sodium, alkali metals, 2-8-1, 1 valence electron');
  eq((await picture()).shells, [2, 8, 1], 'building sodium draws shells 2-8-1');

  /* ── the electrons' range follows the protons ── */
  await set(6, 6, 9);
  eq(await page.evaluate(() => document.querySelector('[data-sim-control="e"] [data-sim-part="plus"]').disabled), true, 'at p + 3 electrons the + is disabled');
  await set(6, 6, 2);
  eq(await page.evaluate(() => document.querySelector('[data-sim-control="e"] [data-sim-part="minus"]').disabled), true, 'at p - 4 electrons the − is disabled');
  await set(11, 12, 14);
  await page.evaluate(() => window.panel.set('p', 6));
  await page.evaluate(() => { const b = document.querySelector('[data-sim-control="p"] [data-sim-part="minus"]'); b.click(); });
  eq(await A(), [5, 12, 8], 'taking protons away pulls the electrons into range (5 protons: at most 8)');
  eq(await stepperShows(), [5, 12, 8], 'and the steppers show it');
  eq(await page.textContent('[data-sim-control="e"] .sim-hint'), 'From 1 to 8 with 5 protons.', 'the range follows');
  await set(36, 50, 39);
  eq(await page.evaluate(() => ['p', 'n', 'e'].map(id => document.querySelector(`[data-sim-control="${id}"] [data-sim-part="plus"]`).disabled)), [true, true, true], 'at 36 protons, 50 neutrons, 39 electrons every + is disabled');
  await set(0, 0, 0);
  eq(await page.evaluate(() => ['p', 'n', 'e'].map(id => document.querySelector(`[data-sim-control="${id}"] [data-sim-part="minus"]`).disabled)), [true, true, true], 'at 0, 0, 0 every − is disabled');

  /* ── no protons, no element ── */
  eq(await readAll(), ['No element (no protons)', '0', '0', '0 (neutral)', '—', '0', '—', '—', '—'], 'no protons: no element');
  eq(await page.evaluate(() => [document.getElementById('cardName').textContent, !!document.getElementById('emptyNote')]), ['No element', true], 'the card says no element and the picture asks for a proton');
  await set(0, 1, 0);
  eq((await picture()).n, 1, 'a lone neutron is drawn');

  /* ── keys on a stepper: Left/Right and +/- ── */
  await set(6, 6, 6);
  await page.focus('[data-sim-control="n"] [data-sim-part="plus"]');
  await page.keyboard.press('ArrowRight');
  eq((await A())[1], 7, 'Right on the neutrons adds one');
  await page.keyboard.press('+');
  eq((await A())[1], 8, '+ adds one');
  await page.keyboard.press('-');
  eq((await A())[1], 7, '- takes one away');
  await page.keyboard.press('ArrowLeft');
  eq((await A())[1], 6, 'Left takes one away');
  await set(6, 6, 8);
  await page.focus('[data-sim-control="e"] [data-sim-part="plus"]');
  await page.keyboard.press('ArrowRight');
  eq([(await A())[2], await page.evaluate(() => document.activeElement.getAttribute('data-sim-part'))], [9, 'minus'], 'at the top of the range the focus moves to − rather than being lost');
  await page.keyboard.press('ArrowRight');
  eq((await A())[2], 9, 'and Right past the top does nothing');
  const tabOrder = await page.evaluate(() => [...document.querySelectorAll('#ctl button, #ctl input')].map(b => b.getAttribute('aria-label') || b.textContent.trim() || b.type));
  eq(tabOrder.slice(0, 6), ['Decrease Protons', 'Increase Protons', 'Decrease Neutrons', 'Increase Neutrons', 'Decrease Electrons', 'Increase Electrons'], 'the steppers are native buttons, in order');

  /* ── Make it neutral, Common isotope, Reset: buttons and keys ── */
  await set(17, 20, 20);
  await page.click('[data-sim-control="neutral"] button');
  eq(await A(), [17, 20, 17], 'Make it neutral sets the electrons to the protons');
  await page.click('[data-sim-control="common"] button');
  eq([await A(), await readout('isotope'), await readout('common')], [[17, 18, 17], 'chlorine-35', 'Yes'], 'Common isotope: chlorine-35');
  await page.click('[data-sim-control="reset"] button');
  eq(await A(), [6, 6, 6], 'Reset goes back to carbon-12');
  await set(26, 28, 24);
  await page.evaluate(() => document.activeElement && document.activeElement.blur());
  await page.keyboard.press('n');
  eq(await A(), [26, 28, 26], 'n makes it neutral');
  await page.keyboard.press('c');
  eq(await A(), [26, 30, 26], 'c gives the common isotope (iron-56)');
  await page.keyboard.press('r');
  eq(await A(), [6, 6, 6], 'r resets');
  await set(0, 3, 0);
  await page.click('[data-sim-control="common"] button');
  ok(/Add a proton first/.test(await page.evaluate(() => window.live.last())) && (await A())[1] === 3, 'Common isotope with no protons says so and changes nothing');

  /* ── ions ── */
  await set(11, 12, 10);
  eq([await readout('shells'), (await picture()).shells, await readout('charge'), await page.textContent('#supCharge')], ['2-8', [2, 8], '+1', '+'], 'Na+ is 2-8, charge +1, written Na+');
  eq([await page.textContent('[data-sim-readout="valence"] dt'), await readout('valence')], ['Outer shell', '8'], 'an ion says "Outer shell", not "Valence electrons" (part 1 verifier)');
  await set(17, 18, 18);
  eq([await readout('shells'), (await picture()).shells, await readout('charge')], ['2-8-8', [2, 8, 8], '−1'], 'Cl- is 2-8-8');
  await set(26, 30, 24);
  eq([await readout('shells'), (await picture()).shells, await readout('charge'), await page.textContent('#supCharge')], ['2-8-14', [2, 8, 14], '+2', '2+'], 'Fe2+ is 2-8-14, written Fe2+');
  eq([await page.textContent('[data-sim-readout="valence"] dt'), await readout('valence'), await page.evaluate(() => document.getElementById('tmNote').hidden)], ['Outer shell', '14', false], 'iron says "Outer shell", never valence, and shows the simplification note');
  await set(26, 30, 26);
  eq([await page.textContent('[data-sim-readout="valence"] dt'), await readout('valence'), await page.evaluate(() => document.getElementById('tmNote').hidden)], ['Outer shell', '2', true], 'neutral iron: outer shell 2, no note');
  await set(7, 7, 10);
  eq([await readout('shells'), await readout('charge'), await page.textContent('[data-sim-readout="valence"] dt')], ['2-8', '−3', 'Outer shell'], 'N3-: 2-8, charge -3, and "Outer shell" (an ion; part 1 said valence here)');
  await set(7, 7, 7);
  eq(await page.textContent('[data-sim-readout="valence"] dt'), 'Valence electrons', 'neutral nitrogen: "Valence electrons"');

  /* ── just counts ── */
  await set(11, 12, 11);
  await page.click('[data-sim-control="shells"] input');
  const counts = await picture();
  eq([counts.p, counts.n, counts.counts, counts.shells], [0, 0, [2, 8, 1], [0, 0, 0]], 'just counts: no particles drawn, the rings carry 2, 8, 1');
  eq(await page.evaluate(() => [document.getElementById('coreP').textContent, document.getElementById('coreN').textContent]), ['11 p+', '12 n'], 'and the nucleus says 11 p+ and 12 n');
  await page.click('[data-sim-control="shells"] input');
  eq((await picture()).shells, [2, 8, 1], 'switching back draws the electrons again');

  /* ── the predictions ── */
  await page.click('#ask');
  ok(await page.evaluate(() => document.getElementById('svg').classList.contains('sim-veiled') && window.outs.el.classList.contains('sim-veiled')), 'a question veils the picture and the readouts');
  eq(await A(), [6, 6, 6], 'question 1 starts from carbon-12');
  await page.evaluate(() => { window.gate.choose('nitrogen'); window.gate.reveal(); });
  eq([await A(), await readout('element')], [[7, 6, 6], 'Nitrogen (N)'], 'its reveal adds the proton: nitrogen');
  await page.click('#ask');
  await page.evaluate(() => window.gate.reveal());
  eq([await readout('isotope'), await readout('element')], ['carbon-13', 'Carbon (C)'], 'question 2 reveals carbon-13, still carbon');
  await page.click('#ask');
  eq(await A(), [11, 12, 11], 'question 3 starts from neutral sodium');
  await page.evaluate(() => window.gate.reveal());
  eq([await readout('charge'), await readout('shells')], ['+1', '2-8'], 'its reveal is Na+: +1, 2-8');
  ok(/\+1\. Sodium has 11 protons/.test(await page.evaluate(() => window.gate.el.textContent)), 'with the explanation');
  await page.evaluate(() => window.gate.close());

  /* ── the snapshot is the whole stage; fullscreen ── */
  const shot = await page.evaluate(() => SimKit.snapshot.stage(document.getElementById('stage'), { width: 900 }).then(b => createImageBitmap(b)).then(i => [i.width, i.height]));
  ok(shot[0] === 1800 && shot[1] >= 1190 && shot[1] <= 1210, 'the snapshot is the whole stage, 1800 by about 1200: ' + shot);
  await page.click('#full');
  await settle(page, 300);
  ok(await page.evaluate(() => document.getElementById('simApp').classList.contains('is-fullscreen')), 'Fullscreen puts the stage and its controls full screen');
  await page.evaluate(() => { if (document.fullscreenElement) return document.exitFullscreen(); if (window.mounted.stage.exit) window.mounted.stage.exit(); });
  await settle(page, 200);
  /* at 1280x720 full screen every readout is on screen (AI-297: the column was 1,527 px tall and only the first showed);
     the column scrolls by itself, so the steppers are still there */
  {
    const was = page.viewportSize();
    await page.setViewportSize({ width: 1280, height: 720 });
    await page.click('#full');
    await settle(page, 400);
    const f = await page.evaluate(() => ({ below: [...document.querySelectorAll('#outs dd')].filter(e => e.getBoundingClientRect().bottom > innerHeight + 0.5).length,
      n: document.querySelectorAll('#outs dd').length, scrolls: getComputedStyle(document.getElementById('panel')).overflowY,
      steppers: !!document.querySelector('#ctl .sim-stepper-row') }));
    eq(f, { below: 0, n: f.n, scrolls: 'auto', steppers: true }, `1280x720 full screen: all ${f.n} readouts on screen, the side column scrolls by itself, the steppers in it`);
    await page.evaluate(() => { if (document.fullscreenElement) return document.exitFullscreen(); if (window.mounted.stage.exit) window.mounted.stage.exit(); });
    await settle(page, 200);
    await page.setViewportSize(was);
    await settle(page, 200);
  }

  /* ── part 2: the table ── */
  await set(6, 6, 6);
  const table = await page.evaluate(() => {
    const g = window.ab.geometry, sr = document.getElementById('svg').getBoundingClientRect(), k = sr.width / 900;
    return [...document.querySelectorAll('#table .ab-tile')].map(t => {
      const z = +t.getAttribute('data-z'), e = AtomData.byZ(z), r = t.querySelector('.ab-tile-bg');
      const texts = [...t.querySelectorAll('text')].map(x => x.textContent);
      return { z, role: t.getAttribute('role'), tab: t.getAttribute('tabindex'), label: t.getAttribute('aria-label'), texts,
        want: [String(z), e.symbol, e.mass.toFixed(1)],
        place: Math.abs(+r.getAttribute('x') - (g.TX0 + (e.group - 1) * g.PX + 0.8)) < 0.01 && Math.abs(+r.getAttribute('y') - (g.TY0 + (e.period - 1) * g.PY)) < 0.01,
        inSvg: (b => b.left >= sr.left && b.right <= sr.right + 0.5 && b.bottom <= sr.bottom + 0.5)(r.getBoundingClientRect()), k };
    });
  });
  eq(table.length, 36, 'the table has 36 tiles');
  eq(table.map(t => t.z), Array.from({ length: 36 }, (_, i) => i + 1), 'the tiles are in reading order in the page (H, He, Li, ... Kr)');
  eq(table.filter(t => t.role !== 'button' || t.tab !== '0').map(t => t.z), [], 'every tile is a button in the tab order');
  eq(table.filter(t => JSON.stringify(t.texts) !== JSON.stringify(t.want)).map(t => t.z + ': ' + t.texts), [], 'every tile shows its atomic number, symbol and atomic mass (to one decimal place)');
  eq(table.filter(t => !t.place).map(t => t.z), [], 'every tile is where its period and group put it');
  eq(table.filter(t => !t.inSvg).map(t => t.z), [], 'every tile is inside the picture');
  eq(table[10].label, 'Sodium, Na, atomic number 11, atomic mass 22.990 u, alkali metal', 'a tile names itself (sodium)');
  eq([table[1].label, table[34].label], ['Helium, He, atomic number 2, atomic mass 4.0026 u, noble gas', 'Bromine, Br, atomic number 35, atomic mass 79.904 u, halogen'], 'helium and bromine name themselves (noble gas, halogen)');
  /* family colouring, for all 36: the fill is the family's, the hatching is the family's, all eight differ */
  const fams = await page.evaluate(() => {
    const probe = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
    document.getElementById('svg').appendChild(probe);
    const fillOf = f => { probe.style.fill = `var(--ab-f-${f})`; return getComputedStyle(probe).fill; };
    const want = Object.fromEntries(AtomData.FAMILIES.map(f => [f.id, fillOf(f.id)]));
    probe.remove();
    const sig = id => [...document.getElementById(id).children].map(c => c.tagName + ['x1', 'y1', 'x2', 'y2', 'cx', 'cy', 'r'].map(a => c.getAttribute(a)).join(',')).join(';');
    const tiles = [...document.querySelectorAll('#table .ab-tile')].map(t => {
      const e = AtomData.byZ(+t.getAttribute('data-z'));
      return { z: e.z, fam: e.family, fill: getComputedStyle(t.querySelector('.ab-tile-bg')).fill, hatch: t.querySelector('.ab-tile-hatch').getAttribute('fill'), cls: t.classList.contains('ab-fam-' + e.family) };
    });
    return { want, tiles, patterns: AtomData.FAMILIES.map(f => sig('abp-' + f.id)),
      legend: [...document.querySelectorAll('#legend li')].map(li => [li.getAttribute('data-family'), li.textContent.trim(), getComputedStyle(li.querySelector('rect')).fill, li.querySelectorAll('rect')[1].getAttribute('fill')]) };
  });
  eq(fams.tiles.filter(t => t.fill !== fams.want[t.fam] || t.hatch !== `url(#abp-${t.fam})` || !t.cls).map(t => t.z), [], 'all 36 tiles: the family\'s fill and the family\'s hatching');
  eq(new Set(Object.values(fams.want)).size, 8, 'the eight families have eight different fills');
  eq(new Set(fams.patterns).size, 8, 'and eight different hatchings (one of them plain), so colour is not the only signal');
  eq(fams.legend.map(l => l[0] + ' ' + l[1]), await page.evaluate(() => AtomData.FAMILIES.map(f => f.id + ' ' + f.name)), 'the legend lists the eight families in order');
  eq(fams.legend.filter(l => l[2] !== fams.want[l[0]] || l[3] !== `url(#abl-${l[0]})`).map(l => l[0]), [], 'each legend swatch has its family\'s fill and hatching');
  const ringed = () => page.evaluate(() => [[...document.querySelectorAll('.ab-tile-ring')].filter(r => r.getAttribute('visibility') === 'visible').map(r => +r.getAttribute('data-ring')), [...document.querySelectorAll('.ab-tile[aria-current="true"]')].map(t => +t.getAttribute('data-z'))]);
  eq(await ringed(), [[6], [6]], 'carbon is ringed and aria-current');
  /* clicking Na builds 2-8-1 */
  await page.click('#table .ab-tile[data-z="11"]');
  eq([await A(), await readout('shells'), (await picture()).shells, await readout('element')], [[11, 12, 11], '2-8-1', [2, 8, 1], 'Sodium (Na)'], 'clicking Na builds sodium-23, neutral, shells 2-8-1');
  eq(await ringed(), [[11], [11]], 'and rings Na');
  ok(/Sodium from the table/.test(await page.evaluate(() => window.live.last())), 'and says so');
  eq(await page.evaluate(() => [...document.querySelectorAll('#info text')].map(t => t.textContent)), ['Atomic mass 22.990 u', '(a weighted average of isotopes)', 'Alkali metals'], 'the gap says sodium\'s atomic mass and family');
  await set(26, 28, 24);
  await page.click('#table .ab-tile[data-z="26"]');
  eq(await A(), [26, 30, 26], 'clicking the current element\'s tile makes its common isotope, neutral');
  /* keyboard: Tab through the tiles in reading order; Enter and Space build */
  await page.focus('#table .ab-tile[data-z="1"]');
  const order = [1];
  for (let i = 0; i < 35; i++) { await page.keyboard.press('Tab'); order.push(await page.evaluate(() => +document.activeElement.getAttribute('data-z'))); }
  eq(order, Array.from({ length: 36 }, (_, i) => i + 1), 'Tab goes through the tiles H to Kr in reading order');
  await page.keyboard.press('Enter');
  eq(await A(), [36, 48, 36], 'Enter on Kr builds krypton-84');
  await page.keyboard.press('Shift+Tab');
  await page.keyboard.press(' ');
  eq(await A(), [35, 44, 35], 'Space on Br builds bromine-79');
  /* the family highlight */
  await page.selectOption('#famSel', 'halogen');
  const hi = () => page.evaluate(() => [[...document.querySelectorAll('.ab-tile.ab-hi')].map(t => +t.getAttribute('data-z')), document.querySelectorAll('.ab-tile.ab-dim').length,
    [...document.querySelectorAll('.ab-tile.ab-dim')].every(t => getComputedStyle(t.querySelector('.ab-tile-hatch')).display === 'none'),
    [...document.querySelectorAll('.ab-tile.ab-hi')].every(t => getComputedStyle(t.querySelector('.ab-tile-hatch')).display !== 'none')]);
  eq(await hi(), [[9, 17, 35], 33, true, true], 'Highlight halogens: F, Cl, Br keep colour and hatching, the other 33 turn plain');
  eq(await page.evaluate(() => document.querySelectorAll('#famSel option').length), 10, 'the select offers None, this element\'s family and the eight');
  await page.selectOption('#famSel', 'current');
  await set(10, 10, 10);
  eq((await hi())[0], [2, 10, 18, 36], 'This element\'s family on neon: the noble gases');
  await btn('p', 'plus');
  eq([(await A())[0], (await hi())[0], await readout('family')], [11, [3, 11, 19], 'Alkali metals'], 'a proton more (the stepper): sodium, and the highlight moves to the alkali metals');
  ok(/Highlighting the alkali metals/.test(await page.evaluate(() => window.live.last())), 'and the move is announced');
  await btn('p', 'minus');
  eq((await hi())[0], [2, 10, 18, 36], 'a proton fewer: back to the noble gases');
  await set(0, 0, 0);
  eq(await hi(), [[], 0, true, true], 'no element: nothing highlighted, nothing dimmed');
  await page.selectOption('#famSel', '');
  await set(6, 6, 6);
  eq((await hi()).slice(0, 2), [[], 0], 'None: every tile in its own colour');
  /* the presets */
  const PRE = { h1: [1, 0, 1], c12: [6, 6, 6], c14: [6, 8, 6], na: [11, 12, 11], naion: [11, 12, 10], cl: [17, 18, 17], clion: [17, 18, 18], ne: [10, 10, 10], fe: [26, 30, 26] };
  for (const [id, want] of Object.entries(PRE)) {
    await page.selectOption('#preset', id);
    eq([await A(), await page.inputValue('#preset')], [want, ''], `the preset ${id} builds ${want.join('/')} and the menu goes back to its prompt`);
  }
  await page.selectOption('#preset', 'naion');
  eq([await readout('charge'), await readout('shells'), await page.textContent('[data-sim-readout="valence"] dt')], ['+1', '2-8', 'Outer shell'], 'the sodium ion preset: +1, 2-8, outer shell');
  await page.selectOption('#preset', 'ne');
  eq([await readout('shells'), await readout('valence'), await readout('family')], ['2-8', '8', 'Noble gases'], 'neon: a full outer shell of 8');

  /* ── part 2: the worksheet ── */
  eq(await page.evaluate(() => document.getElementById('printArea').parentNode === document.body), true, '#printArea is a direct child of <body>');
  for (const [p, n, e, label] of [[6, 6, 6, 'carbon-12'], [11, 12, 10, 'Na+'], [36, 50, 39, 'krypton-86 with three extra electrons'], [10, 10, 10, 'neon (no ion: a third isotope)'], [0, 0, 0, 'no element']]) {
    await set(p, n, e);
    const sh = await page.evaluate(() => {
      window.sheet.render();
      const a = document.getElementById('printArea');
      return { rows: [...a.querySelectorAll('.sim-sheet-data tbody tr')].map(tr => [...tr.children].map(td => td.textContent)),
        bohr: [...a.querySelectorAll('.ab-bohr')].map(f => [f.querySelector('figcaption').textContent, f.querySelectorAll('circle').length - 1]),
        tiles: a.querySelectorAll('.ab-ptable rect').length, symbols: [...a.querySelectorAll('.ab-ptable text')].filter((t, i) => i % 2).map(t => t.textContent).join(''),
        key: [...a.querySelectorAll('.ab-pkey li')].map(li => li.textContent), fills: [...a.querySelectorAll('.ab-ptable rect')].every(r => r.getAttribute('fill') === '#fff'),
        want: AtomModel.sheetAtoms(window.ab.atom).map(t => AtomModel.identify(t)) };
    });
    const w = sh.want;
    eq(sh.rows.length, 3, `${label}: the counting table has three rows`);
    eq(sh.rows[0].slice(1), [String(w[0].p), String(w[0].n), String(w[0].e), String(w[0].massNumber), await page.evaluate(q => AtomModel.chargeText(q), w[0].charge)], `${label}: row 1 is the atom on the board, filled in`);
    eq(sh.rows.slice(1).map(r => r.slice(1).join('')), ['', ''], `${label}: rows 2 and 3 are left for the class`);
    eq(sh.bohr.map(b => b[1]), w.map(a => a.shells.length), `${label}: three Bohr diagrams, each with one ring per shell of its atom`);
    eq(sh.bohr.map(b => b[0]), sh.rows.map(r => r[0].replace(' (worked example)', '')), `${label}: each diagram is named for its line of the table`);
    eq([sh.tiles, sh.fills, sh.key.length], [36, true, 8], `${label}: the blank table of 36 (uncoloured) and a key of eight families`);
    ok(sh.symbols.startsWith('HHeLiBeBCNOFNe') && sh.symbols.endsWith('GaGeAsSeBrKr'), `${label}: the blank table's symbols in order`);
    await page.click('#preview');
    await page.waitForSelector('.pk-preview-status', { timeout: 5000 });
    await page.waitForFunction(() => /^Page 1 of \d+$/.test(document.querySelector('.pk-preview-status').textContent), null, { timeout: 5000 });
    eq(await page.textContent('.pk-preview-status'), 'Page 1 of 1', `${label}: the print preview is one page`);
    await page.click('.pk-preview-close');
    /* on paper: laid out at Letter's printable width (8.5in less two half-inch margins = 720 CSS px) */
    await page.setViewportSize({ width: 720, height: 960 });
    await page.emulateMedia({ media: 'print' });
    const paper = await page.evaluate(() => {
      const a = document.getElementById('printArea'), ar = a.getBoundingClientRect(), out = [];
      /* across, strictly; down, a line box may stand a pixel or two past its block (line-height under the font's height) */
      const inside = (r, b) => r.left >= b.left - 0.5 && r.right <= b.right + 0.5 && r.top >= b.top - 2 && r.bottom <= b.bottom + 2;
      const walker = document.createTreeWalker(a, NodeFilter.SHOW_TEXT);
      for (let nd; (nd = walker.nextNode());) {
        if (!nd.textContent.trim()) continue;
        const box = nd.parentElement.closest('td, th, figcaption, li, text, caption, h1, h2, p') || a;
        const range = document.createRange(); range.selectNodeContents(nd);
        for (const r of range.getClientRects()) {
          if (!r.width) continue;
          if (!inside(r, ar)) out.push('off the sheet: ' + nd.textContent.trim().slice(0, 30));
          if (box.tagName !== 'text' && !inside(r, box.getBoundingClientRect())) out.push('outside its box: ' + nd.textContent.trim().slice(0, 30));
        }
      }
      [...a.querySelectorAll('.ab-ptable text')].forEach(t => {
        const r = t.getBoundingClientRect(), cell = t.previousElementSibling.tagName === 'rect' ? t.previousElementSibling : t.previousElementSibling.previousElementSibling;
        if (!inside(r, cell.getBoundingClientRect())) out.push('a blank-table text outside its cell: ' + t.textContent);
      });
      [...a.querySelectorAll('*')].forEach(x => { if (x.scrollWidth > x.clientWidth + 1 && getComputedStyle(x).overflowX !== 'visible') out.push('scrolls: ' + x.className); });
      if (a.scrollWidth > 721) out.push('the sheet is wider than the paper: ' + a.scrollWidth);
      return { out, display: [getComputedStyle(a).display, getComputedStyle(document.querySelector('main')).display] };
    });
    eq(paper.out, [], `${label}: on paper every text is inside its box and the sheet`);
    eq(paper.display, ['block', 'none'], `${label}: on paper, the sheet alone`);
    const pdfPages = (buf => (buf.toString('latin1').match(/\/Type\s*\/Page[^s]/g) || []).length)(await page.pdf({ format: 'Letter' }));
    eq(pdfPages, 1, `${label}: Chromium prints one page, as the preview said`);
    await page.emulateMedia({ media: 'screen' });
    await page.setViewportSize({ width: 1920, height: 1080 });
  }
  eq(await page.evaluate(() => window.__printCalls === undefined ? 'n/a' : window.__printCalls), 'n/a', 'nothing called print() by itself');

  /* ── the picture is the model, and the layout holds, for every atom the page can build at its edges ── */
  const ATOMS = [[0, 0, 0], [0, 4, 3]];
  for (let z = 1; z <= 36; z++) {
    const n = await page.evaluate(z => AtomData.byZ(z).commonN, z);
    ATOMS.push([z, n, z], [z, z === 36 ? 50 : n, Math.max(0, z - 4)], [z, n, z + 3]);
  }
  const picBad = [];
  for (const [p, n, e] of ATOMS) {
    await set(p, n, e);
    const want = await page.evaluate(([p, n, e]) => AtomModel.identify({ p, n, e }).shells, [p, n, e]);
    const got = await picture();
    if (got.p !== p || got.plusSigns !== p || got.n !== n || !got.dotted || got.minusSigns !== e || JSON.stringify(got.shells) !== JSON.stringify(want))
      picBad.push(`${p}/${n}/${e}: ${JSON.stringify(got)} want shells ${JSON.stringify(want)}`);
  }
  eq(picBad.slice(0, 6), [], `the picture matches the model for all ${ATOMS.length} atoms (protons, neutrons, one ring per shell, electrons on their rings)`);

  for (const [w, h] of VIEWS) {
    await page.setViewportSize({ width: w, height: h });
    await settle(page, 200);
    const bad = [];
    for (const shellsOn of [true, false]) {
      if (await page.evaluate(() => window.ab.atom.shells) !== shellsOn) await page.click('[data-sim-control="shells"] input');
      for (const [p, n, e] of ATOMS) {
        await set(p, n, e);
        const m = await page.evaluate(() => {
          const svg = document.getElementById('svg'), sr = svg.getBoundingClientRect(), k = sr.width / 900, g = window.ab.geometry;
          const box = (x, y, wd, ht) => ({ left: sr.left + x * k, top: sr.top + y * k, right: sr.left + (x + wd) * k, bottom: sr.top + (y + ht) * k });
          const BIG = ['ab-symbol', 'ab-sup', 'ab-name', 'ab-kind', 'ab-key', 'ab-count', 'ab-empty', 'ab-note', 'ab-info', 'ab-tsym'];
          const SMALL = { 'ab-tz': 16, 'ab-tmass': 16 };   /* a tile's atomic number and mass: 16 px and up (ML-85; were 10 and 9) */
          const texts = [...svg.querySelectorAll('text')].filter(t => t.textContent.trim() && !t.closest('defs')).map(t => ({ t, s: t.textContent, r: t.getBoundingClientRect(), px: parseFloat(getComputedStyle(t).fontSize) * k, big: BIG.some(c => t.classList.contains(c)), small: Object.keys(SMALL).filter(c => t.classList.contains(c)).map(c => SMALL[c])[0], tile: t.closest('.ab-tile') }));
          const out = [];
          const inside = (a, b, pad) => a.left >= b.left - pad && a.right <= b.right + pad && a.top >= b.top - pad && a.bottom <= b.bottom + pad;
          const hit = (a, b) => a.left < b.right - 0.5 && a.right > b.left + 0.5 && a.top < b.bottom - 0.5 && a.bottom > b.top + 0.5;
          const bx = b => box(b.x, b.y, b.w, b.h);
          const card = box(g.CARD_X, g.CARD_Y, g.CARD_W, g.CARD_H), key = bx(g.KEY_BOX), notes = bx(g.NOTE_BOX), info = bx(g.INFO_BOX), left = box(0, 0, g.ATOM_W, g.ATOM_H);
          texts.forEach(x => {
            if (!inside(x.r, sr, 0.5)) out.push('outside the picture: ' + x.s);
            if (x.tile) return;   /* a tile's texts are held by their ink, below */
            const where = x.t.closest('#card') ? ['card', card] : x.t.closest('#key') ? ['key', key] : x.t.closest('#notes') ? ['notes', notes] : x.t.closest('#info') ? ['info', info] : ['the atom column', left];
            if (!inside(x.r, where[1], 0.5)) out.push(`outside ${where[0]}: ${x.s}`);
          });
          for (let i = 0; i < texts.length; i++) for (let j = i + 1; j < texts.length; j++) {
            /* a tile's texts are held by their ink, below: each inside its own tile, and the tiles do not overlap. Their
               font boxes (the line's full height) reach past a tile's edge since the tile numbers are 19 px (ML-85) */
            if (texts[i].tile && texts[j].tile) continue;
            if (hit(texts[i].r, texts[j].r)) out.push('overlap: ' + texts[i].s + ' / ' + texts[j].s);
          }
          /* the regions do not overlap one another or any tile */
          const tileRects = [...svg.querySelectorAll('.ab-tile-bg')].map(r => r.getBoundingClientRect());
          [['card', card], ['key', key], ['notes', notes], ['info', info], ['the atom column', left]].forEach(([nm, b]) => {
            tileRects.forEach((t, i) => { if (hit(t, b)) out.push(`${nm} covers tile ${i + 1}`); });
          });
          for (let i = 0; i < tileRects.length; i++) for (let j = i + 1; j < tileRects.length; j++) if (hit(tileRects[i], tileRects[j])) out.push(`tiles ${i + 1} and ${j + 1} overlap`);
          /* a tile's texts, by their ink as measured on a canvas in the same font: inside the tile, and stacked
             number, symbol, mass with no ink touching */
          const cv = document.createElement('canvas').getContext('2d');
          [...svg.querySelectorAll('.ab-tile')].forEach(tg => {
            const tr = tg.querySelector('.ab-tile-bg').getBoundingClientRect();
            const inks = [...tg.querySelectorAll('text')].map(t => {
              const cs = getComputedStyle(t);
              cv.font = `${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
              const mm = cv.measureText(t.textContent), base = sr.top + (+t.getAttribute('y')) * k, r = t.getBoundingClientRect();
              return { s: t.textContent, top: base - mm.actualBoundingBoxAscent * k, bottom: base + mm.actualBoundingBoxDescent * k, left: r.left, right: r.right };
            });
            inks.forEach(ik => { if (ik.top < tr.top || ik.bottom > tr.bottom || ik.left < tr.left - 0.5 || ik.right > tr.right + 0.5) out.push(`tile ${tg.getAttribute('data-z')}: "${ik.s}" leaves its tile`); });
            for (let i = 0; i + 1 < inks.length; i++) if (inks[i].bottom >= inks[i + 1].top) out.push(`tile ${tg.getAttribute('data-z')}: "${inks[i].s}" touches "${inks[i + 1].s}"`);
          });
          /* nothing drawn sits on a note; no particle or ring leaves the atom's column */
          const shapes = [...svg.querySelectorAll('#rings circle, #electrons circle, #electrons rect, #nucleus circle')].map(c => c.getBoundingClientRect());
          [...svg.querySelectorAll('#notes text')].forEach(t => { const r = t.getBoundingClientRect(); if (shapes.some(s => hit(s, r))) out.push('a ring or electron is on the note: ' + t.textContent); });
          shapes.forEach(s => { if (!inside(s, left, 0.5)) out.push('a ring or particle leaves the atom column'); });
          /* the counts' pills hold their numbers and cover no other pill or the nucleus's words */
          const pills = [...svg.querySelectorAll('.ab-shell-count')].map(gp => ({ r: gp.querySelector('rect').getBoundingClientRect(), t: gp.querySelector('text').getBoundingClientRect(), s: gp.textContent }));
          pills.forEach(pl => { if (!inside(pl.t, pl.r, 0)) out.push('a count outside its pill: ' + pl.s); });
          for (let i = 0; i < pills.length; i++) for (let j = i + 1; j < pills.length; j++) if (hit(pills[i].r, pills[j].r)) out.push('pills overlap: ' + pills[i].s + ' / ' + pills[j].s);
          const core = svg.querySelector('#core');
          if (core) {
            const cr = core.getBoundingClientRect();
            ['coreP', 'coreN'].forEach(id => { const r = document.getElementById(id).getBoundingClientRect(); if (!inside(r, cr, 0)) out.push('nucleus words outside the nucleus: ' + id); });
            pills.forEach(pl => { if (hit(pl.r, cr)) out.push('a pill on the nucleus'); });
          }
          /* the side column */
          const side = document.getElementById('panel'), pr = side.getBoundingClientRect();
          if (side.scrollWidth > side.clientWidth + 1) out.push('the side column scrolls sideways');
          const walker = document.createTreeWalker(side, NodeFilter.SHOW_TEXT);
          for (let nd; (nd = walker.nextNode());) {
            const pe = nd.parentElement;
            if (!nd.textContent.trim() || pe.closest('[hidden]') || pe.closest('.sim-sr')) continue;
            const range = document.createRange(); range.selectNodeContents(nd);
            for (const r of range.getClientRects()) if (r.width && !inside(r, pr, 0.5)) { out.push('side text outside the column: ' + nd.textContent.trim().slice(0, 30)); break; }
          }
          const sizes = texts.map(x => ({ s: x.s, px: x.px, big: x.big, small: x.small }));
          const sidePx = [...document.querySelectorAll('#outs dt, #outs dd, #ctl .sim-stepper-row .sim-value')].map(e2 => parseFloat(getComputedStyle(e2).fontSize));
          return { out, sizes, sidePx, k };
        });
        m.out.forEach(o => bad.push(`${w}x${h} ${shellsOn ? 'shells' : 'counts'} ${p}/${n}/${e}: ${o}`));
        if (w === 1280) {
          m.sizes.filter(s => s.px < (s.big ? 24 : s.small || 16)).forEach(s => bad.push(`1280x720 ${p}/${n}/${e}: "${s.s}" is ${s.px.toFixed(1)} px as drawn (scale ${m.k.toFixed(3)})`));
          m.sidePx.filter(px => px < 24).forEach(px => bad.push(`1280x720: a readout or stepper value is ${px} px`));
        }
      }
    }
    eq(bad.slice(0, 12), [], `${w}x${h}: every text inside its place, none overlapping, for all ${ATOMS.length} atoms in both views (${bad.length} problems)`);
    const bottom = await page.evaluate(() => document.getElementById('stage').getBoundingClientRect().bottom);
    ok(bottom <= h + 1, `${w}x${h}: the stage is whole on screen (bottom ${Math.round(bottom)})`);
  }
  if (!(await page.evaluate(() => window.ab.atom.shells))) await page.click('[data-sim-control="shells"] input');

  /* ── 360 px wide: no sideways scroll ── */
  await page.setViewportSize({ width: 360, height: 740 });
  await settle(page, 200);
  for (const [p, n, e] of [[6, 6, 6], [36, 50, 39], [26, 30, 24]]) {
    await set(p, n, e);
    const sw = await page.evaluate(() => [document.documentElement.scrollWidth, document.documentElement.clientWidth]);
    ok(sw[0] <= sw[1], `360 px wide, ${p}/${n}/${e}: the page does not scroll sideways (${sw[0]} <= ${sw[1]})`);
  }
  await page.setViewportSize({ width: 1920, height: 1080 });

  /* ── share (WS23): the atom rides in ?sim=, round-trips, clamps, refuses junk, and stays shut under a question ── */
  const enc = payload => page.evaluate(p => StateLink.encodeState(p), payload);
  const sh = await prepPage(browser, BASE, { width: 1280, height: 720 });
  const shared = () => sh.evaluate(() => { const a = window.ab.atom; return { p: a.p, n: a.n, e: a.e, shells: a.shells, highlight: a.highlight, fam: document.getElementById('famSel').value }; });
  for (const [p, n, e, shells, hl] of [[11, 12, 10, true, 'current'], [26, 30, 24, false, 'noble'], [0, 0, 0, true, ''], [36, 50, 39, true, 'halogen']]) {
    await set(p, n, e);
    await page.evaluate(([sh2, h]) => { window.panel.set('shells', sh2); const f = document.getElementById('famSel'); f.value = h; f.dispatchEvent(new Event('change', { bubbles: true })); }, [shells, hl]);
    const sent = await page.evaluate(() => window.simState.payload());
    eq(sent, { schema: 1, values: { p, n, e, shells, highlight: hl } }, `${p}/${n}/${e}: the link carries the counts, the shells switch and the family`);
    await sh.goto(URL_PAGE + '?sim=' + await enc(sent));
    await settle(sh, 300);
    eq(await shared(), { p, n, e, shells, highlight: hl, fam: hl }, `${p}/${n}/${e}: a fresh page opens the same atom (link round trip)`);
    eq(await sh.evaluate(() => [document.getElementById('shareNote').hidden, location.search]), [true, ''], `${p}/${n}/${e}: no complaint, parameter consumed`);
  }
  await sh.goto(URL_PAGE + '?sim=' + await enc({ schema: 1, values: { p: 999, n: -4, e: 500, highlight: 'plasma' } }));
  await settle(sh, 300);
  eq(await shared(), { p: 36, n: 0, e: 39, shells: true, highlight: '', fam: '' }, 'out-of-range counts are clamped (electrons to the protons\' range) and an unknown family falls back');
  await sh.goto(URL_PAGE + '?sim=' + await enc({ schema: 1, values: { n: 4 } }));
  await settle(sh, 300);
  eq(await sh.evaluate(() => [window.ab.atom.p, document.getElementById('shareNote').hidden]), [6, false], 'a link with no protons is refused and the page says so');
  await sh.goto(URL_PAGE + '?sim=' + await enc({ schema: 7, values: { p: 8 } }));
  await settle(sh, 300);
  eq(await sh.evaluate(() => window.ab.atom.p), 6, 'another schema is refused');
  await sh.goto(URL_PAGE + '?sim=junk');
  await settle(sh, 300);
  eq(await sh.evaluate(() => window.ab.atom.p), 6, 'a junk parameter changes nothing');
  eq(await sh.evaluate(() => Object.keys(localStorage)), [], 'sharing stores nothing');
  eq(sh.__errs, [], 'no page or console errors on the shared pages');
  await sh.close();
  await set(6, 6, 6);
  await page.evaluate(() => { window.gate.show('proton'); });
  await page.click('#share');
  eq(await page.evaluate(() => [!!document.querySelector('.share-sheet[role="dialog"]'), document.getElementById('shareNote').hidden]), [false, false],
    'while a question is up Share opens nothing and the page says why');
  await page.evaluate(() => { window.gate.reveal(); });
  await page.click('#share');
  ok(await page.evaluate(() => !!document.querySelector('.share-sheet[role="dialog"]')), 'after the reveal Share opens the sheet');
  await page.keyboard.press('Escape');
  await page.evaluate(() => { window.gate.close(); });
  await set(6, 6, 6);

  /* ── axe both themes; nothing stored; nothing offsite ── */
  await set(11, 12, 10);
  const scanLight = await a11yScan(page);
  eq(scanLight.map(v => v.id + ': ' + v.nodes.join(', ')), [], 'axe is clean (light)');
  eq(await page.evaluate(() => Object.keys(localStorage)), [], 'the page has stored nothing');
  eq(page.__errs, [], 'no page or console errors');
  eq(page.__blocked, [], 'no offsite request');
  await page.evaluate(() => localStorage.setItem('gvb-a11y-prefs', JSON.stringify({ theme: 'dark' })));
  await page.reload();
  await settle(page, 300);
  eq(await page.evaluate(() => document.documentElement.getAttribute('data-theme')), 'dark', 'the page is in the dark theme');
  await set(26, 30, 24);
  const scanDark = await a11yScan(page);
  eq(scanDark.map(v => v.id + ': ' + v.nodes.join(', ')), [], 'axe is clean (dark)');
  eq(page.__errs, [], 'no page or console errors in the dark theme');
  await page.evaluate(() => localStorage.removeItem('gvb-a11y-prefs'));

  /* ── reduced motion: nothing moves anyway; the page opens the same ── */
  const rp = await prepPage(browser, BASE, { width: 1280, height: 720 });
  await rp.emulateMedia({ reducedMotion: 'reduce' });
  await rp.goto(URL_PAGE);
  await settle(rp, 300);
  eq(await rp.evaluate(() => { const a = window.ab.atom; return [a.p, a.n, a.e, document.getAnimations().length]; }), [6, 6, 6, 0], 'under reduced motion it opens at carbon-12 with nothing animating');
  eq(rp.__errs, [], 'no page or console errors under reduced motion');
  await rp.close();
} finally {
  await browser.close();
  server.close();
}

console.log(failed ? `smoke-atom-builder: ${passed} passed, ${failed} FAILED` : `smoke-atom-builder: ${passed} passed`);
process.exit(failed ? 1 : 0);
