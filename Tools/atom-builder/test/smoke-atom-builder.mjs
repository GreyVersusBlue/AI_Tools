// smoke-atom-builder.mjs — 143 Atom Builder in a real browser (S13 part 1, AI-237).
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
// Exits 1 on any failure.
//
// Port 9196.
/* global AtomData, AtomModel -- the page's own globals, read inside page.evaluate() */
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
  eq(await page.evaluate(() => document.getElementById('svg').getAttribute('aria-label')), 'A model of an atom. Carbon-12, neutral atom. 6 protons, 6 neutrons, 6 electrons. Electron shells 2-4.', 'the picture describes itself');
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
  await set(17, 18, 18);
  eq([await readout('shells'), (await picture()).shells, await readout('charge')], ['2-8-8', [2, 8, 8], '−1'], 'Cl- is 2-8-8');
  await set(26, 30, 24);
  eq([await readout('shells'), (await picture()).shells, await readout('charge'), await page.textContent('#supCharge')], ['2-8-14', [2, 8, 14], '+2', '2+'], 'Fe2+ is 2-8-14, written Fe2+');
  eq([await page.textContent('[data-sim-readout="valence"] dt'), await readout('valence'), await page.evaluate(() => document.getElementById('tmNote').hidden)], ['Outer shell', '14', false], 'iron says "Outer shell", never valence, and shows the simplification note');
  await set(26, 30, 26);
  eq([await page.textContent('[data-sim-readout="valence"] dt'), await readout('valence'), await page.evaluate(() => document.getElementById('tmNote').hidden)], ['Outer shell', '2', true], 'neutral iron: outer shell 2, no note');
  await set(7, 7, 10);
  eq([await readout('shells'), await readout('charge'), await page.textContent('[data-sim-readout="valence"] dt')], ['2-8', '−3', 'Valence electrons'], 'N3-: 2-8, charge -3');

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
          const BIG = ['ab-symbol', 'ab-sup', 'ab-name', 'ab-kind', 'ab-key', 'ab-count', 'ab-empty'];
          const texts = [...svg.querySelectorAll('text')].filter(t => t.textContent.trim()).map(t => ({ t, s: t.textContent, r: t.getBoundingClientRect(), px: parseFloat(getComputedStyle(t).fontSize) * k, big: BIG.some(c => t.classList.contains(c)) }));
          const out = [];
          const inside = (a, b, pad) => a.left >= b.left - pad && a.right <= b.right + pad && a.top >= b.top - pad && a.bottom <= b.bottom + pad;
          const hit = (a, b) => a.left < b.right - 0.5 && a.right > b.left + 0.5 && a.top < b.bottom - 0.5 && a.bottom > b.top + 0.5;
          const card = box(g.CARD_X, g.CARD_Y, g.CARD_W, g.CARD_H), key = box(g.KEY_X, g.CARD_Y + g.CARD_H, g.KEY_W, 600 - g.CARD_Y - g.CARD_H), left = box(0, 0, 530, 600);
          texts.forEach(x => {
            if (!inside(x.r, sr, 0.5)) out.push('outside the picture: ' + x.s);
            const where = x.t.closest('#card') ? ['card', card] : x.t.closest('#key') ? ['key', key] : ['the atom column', left];
            if (!inside(x.r, where[1], 0.5)) out.push(`outside ${where[0]}: ${x.s}`);
          });
          for (let i = 0; i < texts.length; i++) for (let j = i + 1; j < texts.length; j++) if (hit(texts[i].r, texts[j].r)) out.push('overlap: ' + texts[i].s + ' / ' + texts[j].s);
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
          const sizes = texts.map(x => ({ s: x.s, px: x.px, big: x.big }));
          const sidePx = [...document.querySelectorAll('#outs dt, #outs dd, #ctl .sim-stepper-row .sim-value')].map(e2 => parseFloat(getComputedStyle(e2).fontSize));
          return { out, sizes, sidePx, k };
        });
        m.out.forEach(o => bad.push(`${w}x${h} ${shellsOn ? 'shells' : 'counts'} ${p}/${n}/${e}: ${o}`));
        if (w === 1280) {
          m.sizes.filter(s => s.px < (s.big ? 24 : 16)).forEach(s => bad.push(`1280x720 ${p}/${n}/${e}: "${s.s}" is ${s.px.toFixed(1)} px as drawn (scale ${m.k.toFixed(3)})`));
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
