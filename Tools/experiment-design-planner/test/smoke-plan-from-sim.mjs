// smoke-plan-from-sim.mjs — "Plan an experiment" on 140 Forces & Motion -> a new plan in 059 (WS19 part 1), in a real browser.
//
//   node Tools/experiment-design-planner/test/smoke-plan-from-sim.mjs   (npm run test:plan-from-sim, port 10180)
//
// What it holds: 140 has the button, mounted by SimKit.mountPlan under its slug; it opens a native dialog with two
// selects (what to change: mass, push force, friction coefficient; what to measure: acceleration, velocity, distance)
// and the question as it will be sent; Send opens 059's page with ?plan= (window.open stubbed) whose payload is exactly
// { v, from, name, title, question, varIndependent, varDependent, controlled } with the two other sliders (and
// only those) as the controlled list at their values now and no readout number anywhere; changing a slider or a select
// changes what is sent; Escape and Cancel close the dialog and give focus back. 059 reads the link: on a fresh browser
// the arrival is the only plan ("From Forces & Motion", the page's untouched blank is not kept); beside stored plans
// (v2, and a v1 bare plan) every stored plan is byte for byte as it was, the arrival is added, made current and named
// "From Forces & Motion (2)" the second time; a junk link says so and changes nothing; the param is cleared so a
// refresh adds nothing; a real (unstubbed) new tab does the same. 140 stores nothing. Layout at 1280x720, 1920x1080,
// 1024x768 and 360x740: the dialog is inside the window, every text in it is inside its box and none overlap, 059's
// new plan has no sideways scroll, and 140 has none at 360. Axe is clean with the dialog open (light and dark). Nothing
// offsite, no errors. Run it again with FONTCONFIG_FILE pointing at a DejaVu-only fonts.conf (as CI renders).
//
// Exits 1 on any failure. Every word here is invented or the sim's own.

import { serve, launch, prepPage, settle, a11yScan } from '../../board-check/harness.mjs';

const PORT = 10180;
const BASE = `http://127.0.0.1:${PORT}`;
const SIM = BASE + '/Tools/140-forces-and-motion.html';
const PLANNER = BASE + '/Tools/059-experiment-design-planner.html';
const KEY = 'edp_planner_v1';

let passed = 0, failed = 0;
const ok = (c, l) => { if (c) { passed++; return true; } failed++; console.log('  FAIL ' + l); return false; };
const eq = (a, b, l) => ok(JSON.stringify(a) === JSON.stringify(b), `${l} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);

const STORED = {
  current: 'pb',
  list: [
    { id: 'pa', name: 'Soil drainage', title: 'Does soil type change drainage?', question: 'How does soil type change drainage?', hypIf: 'sandy', hypThen: 'faster', hypBecause: 'gaps',
      varIndependent: 'type of soil', varDependent: 'seconds to drain', controlled: [{ id: 'c1', text: 'same water' }], materials: [{ id: 'm1', text: 'cups' }], procedure: [{ id: 's1', text: 'Pour.' }] },
    { id: 'pb', name: 'Plant light', title: 'Light and growth', question: 'How does light change growth?', hypIf: '', hypThen: '', hypBecause: '',
      varIndependent: 'hours of light', varDependent: 'height', controlled: [{ id: 'c2', text: 'same soil' }], materials: [{ id: 'm2', text: 'pots' }], procedure: [{ id: 's2', text: 'Water.' }], trials: 3 }
  ]
};
const FIXED = ['The cart starts at rest', 'The push is held for the whole run', 'The push is over 1.25 times the friction force, so the cart starts'];
const V1 = {
  title: 'Old plan', question: 'How does heat change melting?', hypIf: 'hotter', hypThen: 'faster', hypBecause: 'energy',
  varIndependent: 'heat', varDependent: 'time', controlled: [{ id: 'c1', text: 'same ice' }],
  materials: [{ id: 'm1', text: 'ice' }], procedure: [{ id: 's1', text: 'Melt it.' }]
};

console.log('Plan an experiment: 140 -> 059');
const server = await serve(PORT);
const browser = await launch();
try {
  /* ---------- 140: the button, the dialog, what is sent ---------- */
  const page = await prepPage(browser, BASE, { width: 1280, height: 720 });
  await page.goto(SIM);
  await settle(page, 300);
  eq(await page.evaluate(() => { const b = document.getElementById('plan'); return [b.textContent, b.hidden, b.disabled, b.getAttribute('data-sim-part')]; }),
    ['Plan an experiment', false, false, 'plan'], '140: the button reads "Plan an experiment", shown and enabled');
  eq(await page.evaluate(() => window.simPlan.entry.to), 'scientific-method-planner', '140: its entry is the one to 059');
  eq(await page.evaluate(() => document.getElementById('simPlan1').open), false, '140: the dialog is closed to begin with');

  await page.click('#plan');
  eq(await page.evaluate(() => document.getElementById('simPlan1').open), true, '140: the button opens the dialog');
  const dlg = await page.evaluate(() => {
    const d = document.getElementById('simPlan1');
    const opts = id => [...document.getElementById(id).options].map(o => o.textContent);
    return { name: d.getAttribute('aria-labelledby') && document.getElementById(d.getAttribute('aria-labelledby')).textContent,
      iv: opts('simPlan1Iv'), dv: opts('simPlan1Dv'), q: d.querySelector('[data-sim-part="plan-question"]').textContent,
      focus: document.activeElement && document.activeElement.id };
  });
  eq(dlg.name, 'Plan an experiment', '140: the dialog is named');
  eq(dlg.iv, ['Mass (kg)', 'Push force (N)', 'Friction coefficient'], '140: what to change is the three sliders');
  eq(dlg.dv, ['Acceleration (m/s²)', 'Velocity (m/s)', 'Distance travelled (m)'], '140: what to measure is the three readouts');
  eq(dlg.q, 'How does the mass of the cart affect the acceleration of the cart?', '140: the question is shown as it will be sent');
  eq(dlg.focus, 'simPlan1Iv', '140: focus is on the first select');

  /* the sliders' values now go in as the controlled variables */
  await page.evaluate(() => { window.__opened = []; window.open = u => { window.__opened.push(u); return {}; }; });
  await page.evaluate(() => window.fm.setParams({ m: 3.5 }));
  await page.selectOption('#simPlan1Iv', 'mass');
  await page.selectOption('#simPlan1Dv', 'dist');
  eq(await page.textContent('[data-sim-part="plan-question"]'), 'How does the mass of the cart affect the distance the cart travels in a set time?', '140: choosing a measure changes the question');
  await page.click('[data-sim-part="plan-send"]');
  const opened = await page.evaluate(() => window.__opened);
  eq(opened.length, 1, '140: one tab');
  ok(opened[0] && opened[0].startsWith(PLANNER + '?plan='), "140: at 059's page with ?plan=: " + (opened[0] || '').slice(0, 90));
  const payload = await page.evaluate(u => StateLink.decodeState(new URL(u).searchParams.get('plan')), opened[0]);
  eq(Object.keys(payload).sort(), ['controlled', 'from', 'name', 'question', 'title', 'v', 'varDependent', 'varIndependent'], '140: only these fields travel');
  eq([payload.v, payload.from, payload.name], [1, 'forces-and-motion', 'Forces & Motion'], '140: version, sender and sim title');
  eq(payload.question, 'How does the mass of the cart affect the distance the cart travels in a set time?', '140: the question');
  eq([payload.varIndependent, payload.varDependent], ['Mass (kg)', 'Distance travelled (m)'], '140: the two variables with units');
  const pushNow = await page.evaluate(() => window.fm.params().F.toFixed(1)), muNow = await page.evaluate(() => window.fm.params().mu.toFixed(2));
  eq(payload.controlled, ['Push force: ' + pushNow + ' N', 'Friction coefficient: ' + muNow, ...FIXED], '140: the two other sliders, at their values now, are the controlled variables');
  ok(!/(velocity|acceleration|distance|position)[^,]*: *-?\d/i.test(JSON.stringify(payload)), '140: no readout value travels');
  ok(/Opened a new plan in the Experiment Design Planner in a new tab/.test(await page.textContent('#shareNote')), '140: the note says so');
  eq(await page.evaluate(() => document.getElementById('simPlan1').open), false, '140: Send closes the dialog');
  eq(await page.evaluate(() => document.activeElement.id), 'plan', '140: focus is back on the button');

  /* another slider changes what is sent; another choice of change moves that slider into the controlled list */
  await page.evaluate(() => window.fm.setParams({ F: 7 }));
  await page.click('#plan');
  await page.selectOption('#simPlan1Iv', 'push');
  await page.click('[data-sim-part="plan-send"]');
  const second = await page.evaluate(() => StateLink.decodeState(new URL(window.__opened[1]).searchParams.get('plan')));
  eq(second.varIndependent, 'Push force (N)', '140: the chosen change is the independent variable');
  ok(second.controlled.length === 2 + FIXED.length && second.controlled[0].startsWith('Mass: 3.5 kg'), '140: the mass is now a controlled variable at 3.5 kg: ' + JSON.stringify(second.controlled));
  ok(!second.controlled.some(c => /^Push force/.test(c)), '140: the push force is not in its own controlled list');

  /* Escape and Cancel */
  await page.click('#plan');
  await page.keyboard.press('Escape');
  eq(await page.evaluate(() => [document.getElementById('simPlan1').open, document.activeElement.id]), [false, 'plan'], '140: Escape closes the dialog and focus returns to the button');
  await page.click('#plan');
  await page.click('[data-sim-part="plan-cancel"]');
  eq(await page.evaluate(() => [document.getElementById('simPlan1').open, window.__opened.length]), [false, 2], '140: Cancel closes it and sends nothing');
  eq(await page.evaluate(() => Object.keys(localStorage).filter(k => !/a11y/.test(k))), [], '140: the sim stores nothing');
  const link = opened[0];

  /* ---------- 059 receives ---------- */
  const open059 = async (seed, url) => {
    const p = await prepPage(browser, BASE, { width: 1280, height: 720 });
    await p.goto(BASE + '/index.html');
    await p.evaluate(([k, v]) => { localStorage.clear(); if (v !== null) localStorage.setItem(k, v); }, [KEY, seed === null ? null : JSON.stringify(seed)]);
    await p.goto(url);
    await settle(p, 500);
    return p;
  };
  const storedDoc = p => p.evaluate(k => JSON.parse(localStorage.getItem(k)), KEY);
  const fields = p => p.evaluate(() => ({
    name: document.getElementById('planSelect').selectedOptions[0].textContent,
    title: document.getElementById('expTitle').value, question: document.getElementById('question').value,
    iv: document.getElementById('varIndependent').value, dv: document.getElementById('varDependent').value,
    controlled: [...document.querySelectorAll('#controlledWrap input')].map(i => i.value),
    msg: document.getElementById('planMsg').textContent, url: location.search
  }));

  /* a fresh browser */
  let p = await open059(null, link);
  let f = await fields(p);
  eq(f.name, 'From Forces & Motion', '059 fresh: the plan is named "From Forces & Motion"');
  eq(f.question, 'How does the mass of the cart affect the distance the cart travels in a set time?', '059 fresh: the question is filled in');
  eq([f.iv, f.dv], ['Mass (kg)', 'Distance travelled (m)'], '059 fresh: the independent and dependent variables');
  eq(f.controlled, payload.controlled, '059 fresh: the controlled variables are the sim\'s other settings');
  ok(/saved here as a new plan/.test(f.msg) && /Your other plans were not changed/.test(f.msg), '059 fresh: it says so: ' + f.msg);
  eq(f.url, '', '059 fresh: the ?plan= is cleared from the address');
  let d = await storedDoc(p);
  eq([d.v, d.data.list.length, d.data.list[0].name, d.data.current === d.data.list[0].id], [2, 1, 'From Forces & Motion', true], '059 fresh: stored as the only plan (the page\'s own blank is not kept), current');
  eq(await p.evaluate(() => [document.getElementById('hypIf').value, document.querySelectorAll('#materialsWrap input').length]), ['', 1], '059 fresh: hypothesis blank, one empty materials row to fill');
  await p.reload(); await settle(p, 400);
  eq((await storedDoc(p)).data.list.length, 1, '059 fresh: a refresh adds nothing');
  eq(p.__errs, [], '059 fresh: no errors');
  await p.close();

  /* beside stored plans */
  p = await open059({ v: 2, data: STORED }, link);
  d = await storedDoc(p);
  eq(d.data.list.slice(0, 2), STORED.list, '059 stored: both stored plans are byte for byte as they were');
  eq([d.data.list.length, d.data.list[2].name, d.data.current === d.data.list[2].id], [3, 'From Forces & Motion', true], '059 stored: the arrival is a third plan, current');
  eq((await fields(p)).name, 'From Forces & Motion', '059 stored: and shown');
  /* the same link again from a second sim visit: a second plan, never over the first */
  await p.goto(link); await settle(p, 500);
  d = await storedDoc(p);
  eq(d.data.list.map(x => x.name), ['Soil drainage', 'Plant light', 'From Forces & Motion', 'From Forces & Motion (2)'], '059 stored: a second arrival is "(2)", the first is untouched');
  eq(d.data.list.slice(0, 2), STORED.list, '059 stored: the stored plans are still as they were');
  /* typing in the arrival edits only it */
  await p.fill('#question', 'My own question?'); await settle(p, 150);
  d = await storedDoc(p);
  eq([d.data.list[2].question, d.data.list[3].question], ['How does the mass of the cart affect the distance the cart travels in a set time?', 'My own question?'], '059 stored: editing the new plan changes only it');
  await p.close();

  /* a v1 bare plan */
  p = await open059({ v: 1, data: V1 }, link);
  d = await storedDoc(p);
  eq(d.data.list.length, 2, '059 v1: the old plan and the arrival');
  eq(d.data.list[0].name, 'My plan', '059 v1: the old plan is "My plan"');
  ok(Object.keys(V1).every(k => JSON.stringify(d.data.list[0][k]) === JSON.stringify(V1[k])), '059 v1: with every field as it was');
  await p.close();

  /* a junk link */
  p = await open059({ v: 2, data: STORED }, PLANNER + '?plan=not-a-plan');
  f = await fields(p);
  ok(/could not be read/.test(f.msg), '059 junk: says it could not be read: ' + f.msg);
  eq((await storedDoc(p)).data, STORED, '059 junk: nothing stored changed');
  await p.close();
  p = await open059({ v: 2, data: STORED }, PLANNER + '?plan=' + encodeURIComponent(await page.evaluate(() => StateLink.encodeState({ v: 1, name: 'x', question: '' }))));
  eq((await storedDoc(p)).data, STORED, '059 empty question: nothing stored changed');
  await p.close();

  /* clipping */
  const long = 'x'.repeat(400);
  const enc = await page.evaluate(([l]) => StateLink.encodeState({ v: 1, from: 'forces-and-motion', name: l, title: l, question: l, varIndependent: l, varDependent: l, controlled: Array.from({ length: 20 }, () => l) }), [long]);
  p = await open059(null, PLANNER + '?plan=' + encodeURIComponent(enc));
  d = await storedDoc(p);
  const made = d.data.list[0];
  eq([made.name.length, made.title.length, made.question.length, made.varIndependent.length, made.varDependent.length, made.controlled.length, made.controlled[0].text.length], ['From '.length + 100, 200, 300, 120, 120, 12, 120], '059 clip: name 100, title 200, question 300, variables 120, 12 controlled of 120');
  await p.close();

  /* a real new tab from the sim */
  const real = await prepPage(browser, BASE, { width: 1280, height: 720 });
  await real.goto(SIM); await settle(real, 300);
  await real.click('#plan');
  const [tab] = await Promise.all([real.context().waitForEvent('page'), real.click('[data-sim-part="plan-send"]')]);
  await tab.waitForLoadState('domcontentloaded'); await settle(tab, 700);
  eq(await tab.evaluate(() => document.getElementById('planSelect').selectedOptions[0].textContent), 'From Forces & Motion', 'real tab: 059 opens with the new plan');
  ok(!/blocked/i.test(await real.textContent('#shareNote')), 'real tab: and no "blocked" sentence');
  await tab.close(); await real.close();

  /* ---------- layout ---------- */
  const dialogLayout = pg => pg.evaluate(() => {
    const out = [];
    const d = document.getElementById('simPlan1');
    const dr = d.getBoundingClientRect();
    const vw = document.documentElement.clientWidth, vh = window.innerHeight;
    if (dr.left < -0.5 || dr.top < -0.5 || dr.right > vw + 0.5 || dr.bottom > vh + 0.5) out.push('dialog outside the window ' + [dr.left, dr.top, dr.right, dr.bottom].map(Math.round));
    if (d.scrollWidth > d.clientWidth + 1) out.push('dialog scrolls sideways');
    const kids = [...d.querySelectorAll('h2, p, label, select, button')];
    const rects = kids.map(k => k.getBoundingClientRect());
    kids.forEach((k, i) => {
      const r = rects[i];
      if (r.left < dr.left - 0.5 || r.right > dr.right + 0.5) out.push('outside the dialog: ' + k.textContent.slice(0, 30));
      const rg = document.createRange(); rg.selectNodeContents(k);
      for (const t of rg.getClientRects()) if (t.right > r.right + 0.5 || t.left < r.left - 0.5) { out.push('text outside its box: ' + k.textContent.slice(0, 30)); break; }
      const own = k.tagName === 'SELECT' ? 0 : 0;
      if (k.scrollWidth > k.clientWidth + 1 + own && k.tagName !== 'SELECT') out.push('clipped: ' + k.textContent.slice(0, 30));
    });
    for (let i = 0; i < kids.length; i++) for (let j = i + 1; j < kids.length; j++) {
      const a = rects[i], b = rects[j];
      if (kids[i].contains(kids[j]) || kids[j].contains(kids[i])) continue;
      if (a.left < b.right - 0.5 && a.right > b.left + 0.5 && a.top < b.bottom - 0.5 && a.bottom > b.top + 0.5) out.push('overlap: ' + kids[i].textContent.slice(0, 20) + ' / ' + kids[j].textContent.slice(0, 20));
    }
    return out;
  });
  const lp = await prepPage(browser, BASE, { width: 1280, height: 720 });
  await lp.goto(SIM); await settle(lp, 300);
  for (const [w, h] of [[1280, 720], [1920, 1080], [1024, 768], [360, 740]]) {
    await lp.setViewportSize({ width: w, height: h });
    await settle(lp, 150);
    eq(await lp.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth), true, `140 ${w}x${h}: no sideways scroll`);
    eq(await lp.evaluate(() => { const b = document.getElementById('plan'), r = b.getBoundingClientRect(), rg = document.createRange(); rg.selectNodeContents(b);
      return [...rg.getClientRects()].every(t => t.left >= r.left - 0.5 && t.right <= r.right + 0.5) && b.scrollWidth <= b.clientWidth + 1; }), true, `140 ${w}x${h}: the button's text is inside it`);
    await lp.click('#plan');
    await settle(lp, 100);
    eq(await dialogLayout(lp), [], `${w}x${h}: the dialog is inside the window; every text is inside its box; nothing overlaps`);
    /* the longest option, and the question at its longest, must fit too */
    await lp.selectOption('#simPlan1Iv', 'mu');
    await lp.selectOption('#simPlan1Dv', 'dist');
    await settle(lp, 100);
    eq(await dialogLayout(lp), [], `${w}x${h}: with the longest choices, still inside`);
    await lp.keyboard.press('Escape');
  }
  /* axe with the dialog open, both themes */
  await lp.setViewportSize({ width: 1280, height: 720 });
  await lp.click('#plan');
  for (const theme of ['light', 'dark']) {
    await lp.evaluate(t => document.documentElement.setAttribute('data-theme', t), theme);
    eq((await a11yScan(lp)).map(v => v.id + ': ' + v.nodes.join(', ')), [], `140: axe is clean with the dialog open (${theme})`);
  }
  await lp.keyboard.press('Escape');
  eq(lp.__errs, [], '140: no page or console errors');
  eq(lp.__blocked, [], '140: no offsite request');
  await lp.close();

  /* 059's new plan at four sizes */
  for (const [w, h] of [[1280, 720], [1920, 1080], [1024, 768], [360, 740]]) {
    const q = await open059({ v: 2, data: STORED }, link);
    await q.setViewportSize({ width: w, height: h });
    await settle(q, 200);
    eq(await q.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth), true, `059 ${w}x${h}: no sideways scroll`);
    eq(await q.evaluate(() => {
      const bad = [];
      for (const el of document.querySelectorAll('#planSelect, #planMsg, #question, #varIndependent, #varDependent, #controlledWrap input, #expTitle')) {
        const r = el.getBoundingClientRect();
        if (r.right > document.documentElement.clientWidth + 0.5 || r.left < -0.5) bad.push('outside the window: ' + el.id);
        if (el.tagName !== 'INPUT' && el.tagName !== 'TEXTAREA' && el.tagName !== 'SELECT') {
          const rg = document.createRange(); rg.selectNodeContents(el);
          for (const t of rg.getClientRects()) if (t.right > r.right + 0.5) { bad.push('text outside: ' + el.id); break; }
        }
      }
      return bad;
    }), [], `059 ${w}x${h}: the new plan's fields and message are inside the window`);
    if (w === 360) {
      for (const theme of ['light', 'dark']) {
        await q.evaluate(t => document.documentElement.setAttribute('data-theme', t), theme);
        eq((await a11yScan(q)).map(v => v.id + ': ' + v.nodes.join(', ')), [], `059: axe is clean on the new plan (${theme})`);
      }
    }
    eq(q.__errs, [], `059 ${w}x${h}: no errors`);
    eq(q.__blocked, [], `059 ${w}x${h}: no offsite request`);
    await q.close();
  }
  await page.close();
} catch (e) {
  failed++; console.log('  CRASH ' + (e && e.stack || e));
} finally {
  await browser.close();
  server.close();
}
console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
