// smoke-plan-from-sim.mjs — "Plan an experiment" on 140 Forces & Motion, 126 Density and Buoyancy, 144 Energy Skate Ramp and 114 Wave Explorer
// -> a new plan in 059 (WS19 parts 1 and 2), in a real browser; and 059's refusal to overwrite stored data it cannot read.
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

  /* ---------- 059 refuses an arrival over data it cannot read (AI-397) ----------
     An arrival saves without a keystroke. If edp_planner_v1 holds something the page cannot read (Store.get gives
     its default and leaves it on disk), the arrival must not overwrite it: it says so and changes nothing. */
  for (const [what, raw] of [['unparseable text', 'this is not json {'], ['readable JSON with no plan in it', JSON.stringify({ v: 2, data: { current: 'x', list: [] } })]]) {
    const gp = await prepPage(browser, BASE, { width: 1280, height: 720 });
    await gp.goto(BASE + '/index.html');
    await gp.evaluate(([k, v]) => { localStorage.clear(); localStorage.setItem(k, v); }, [KEY, raw]);
    await gp.goto(link);
    await settle(gp, 500);
    eq(await gp.evaluate(k => localStorage.getItem(k), KEY), raw, `059 guard (${what}): the stored data is byte for byte as it was`);
    const gm = await gp.evaluate(() => ({ msg: document.getElementById('planMsg').textContent, url: location.search,
      plans: [...document.getElementById('planSelect').options].map(o => o.textContent), q: document.getElementById('question').value }));
    ok(/Nothing was added/.test(gm.msg) && /could not read/.test(gm.msg) && /Nothing was changed/.test(gm.msg), `059 guard (${what}): says nothing was added or changed: ${gm.msg}`);
    eq([gm.url, gm.plans, gm.q], ['', ['My plan'], ''], `059 guard (${what}): the link is cleared, no plan was added, nothing was filled in`);
    /* a refresh does not retry it, and a plain visit still works as before */
    await gp.reload(); await settle(gp, 400);
    eq(await gp.evaluate(k => localStorage.getItem(k), KEY), raw, `059 guard (${what}): still as it was after a refresh`);
    eq(gp.__errs, [], `059 guard (${what}): no errors`);
    await gp.close();
  }
  /* nothing on disk at all is not "unreadable": the arrival goes through (covered above, "059 fresh"); and a readable store is unchanged by the guard */

  /* ---------- 126, 144 and 114 (WS19 part 2): the button, the dialog, Send, and 059 shows the question ---------- */
  const SIM_FIXED_126 = 'The object is let go just above the liquid and measured once it has stopped moving';
  const SIMS = [
    { slug: 'density-buoyancy', file: '126-density-buoyancy.html', title: 'Density and Buoyancy',
      setup: async pg => { await pg.selectOption('#material', 'custom'); await settle(pg, 100);
        await pg.evaluate(() => { window.panel.set('mass', 120); window.panel.set('volume', 100); window.panel.set('salt', 3); }); await settle(pg, 100); },
      iv: ['Mass (g)', 'Volume (cm³)', 'Salt in the water (percent)'],
      dv: ['Sink, float or hover', 'Share of a floating object under the surface (percent)', 'Apparent mass of a sinking object in the liquid (g)'],
      firstQ: 'How does the mass of the object affect whether the object sinks, floats or hovers?',
      picks: [
        { iv: 'salt', dv: 'result', q: 'How does the amount of salt in the water affect whether the object sinks, floats or hovers?', ivName: 'Salt in the water (percent)', dvName: 'Sink, float or hover',
          controlled: ['Mass: 120 g', 'Volume: 100 cm³', 'Object: a custom object', 'Liquid: water', SIM_FIXED_126] },
        { iv: 'mass', dv: 'under', q: 'How does the mass of the object affect how much of a floating object is under the surface?', ivName: 'Mass (g)', dvName: 'Share of a floating object under the surface (percent)',
          controlled: ['Volume: 100 cm³', 'Salt in the water: 3 percent', 'Object: a custom object', 'Liquid: water', SIM_FIXED_126] },
        { iv: 'volume', dv: 'app', q: 'How does the volume of the object affect the apparent mass of a sinking object in the liquid?', ivName: 'Volume (cm³)', dvName: 'Apparent mass of a sinking object in the liquid (g)',
          controlled: ['Mass: 120 g', 'Salt in the water: 3 percent', 'Object: a custom object', 'Liquid: water', SIM_FIXED_126] }
      ],
      offers: async (pg, offered) => { /* the tank is oil here (extra ran first) */
        const oil = await offered(null);
        await pg.selectOption('#liquid', 'water'); await settle(pg, 100);
        const water = await offered(null);
        await pg.evaluate(() => window.panel.set('mode', 'column')); await settle(pg, 100);
        const withSalt = await offered(null);
        await pg.evaluate(() => window.panel.set('L_salt', false)); await settle(pg, 100);
        const noSaltLayer = await offered(null);
        const stNo = await pg.evaluate(() => window.simPlan.state('mass', 'result').controlled);
        return [['with oil in the tank, salt is not offered as the change', oil.ivs, ['mass', 'volume']], ['with water, salt is offered', water.ivs, ['mass', 'volume', 'salt']],
          ['a column with a salt-water layer: salt is offered', withSalt.ivs, ['mass', 'volume', 'salt']],
          ['a column of oil, water and syrup (plain water stays plain): salt is not offered', noSaltLayer.ivs, ['mass', 'volume']],
          ['and no salt line is in the controlled list', stNo.filter(c => /^Salt/.test(c)), []]]; },
      /* a liquid with no water in it has no salt to set: that line is left out */
      extra: async pg => { await pg.selectOption('#liquid', 'oil'); await settle(pg, 100); return { iv: 'mass', dv: 'result',
        controlled: ['Volume: 100 cm³', 'Object: a custom object', 'Liquid: oil', SIM_FIXED_126] }; } },
    { slug: 'energy-skate-ramp', file: '144-energy-skate-ramp.html', title: 'Energy Skate Ramp',
      setup: async () => {},
      iv: ['Starting height (m)', 'Friction coefficient', 'Skater mass (kg)', 'Place'],
      dv: ['Speed at the lowest point (m/s)', 'Kinetic energy at the lowest point (J)', 'Thermal energy made (J)', 'Greatest height after the lowest point (m)'],
      firstQ: 'How does the height the skater starts from affect the speed of the skater at the lowest point of the track?',
      picks: [
        { iv: 'start', dv: 'speed', q: 'How does the height the skater starts from affect the speed of the skater at the lowest point of the track?', ivName: 'Starting height (m)', dvName: 'Speed at the lowest point (m/s)',
          controlled: ['Friction coefficient: 0.00', 'Skater mass: 50 kg', 'Place: Earth (g = 9.81 m/s²)', 'Track: a half-pipe', 'The skater is let go from rest', 'Height is measured from the lowest point of the track'] },
        { iv: 'mu', dv: 'eth', q: 'How does the friction on the track affect the thermal energy made by the time the skater first reaches the lowest point?', ivName: 'Friction coefficient', dvName: 'Thermal energy made (J)',
          controlled: ['Starting height: 5.0 m', 'Skater mass: 50 kg', 'Place: Earth (g = 9.81 m/s²)', 'Track: a half-pipe', 'The skater is let go from rest', 'Height is measured from the lowest point of the track'] },
        { iv: 'place', dv: 'rise', q: 'How does the place (which sets the strength of gravity) affect the greatest height the skater reaches after passing the lowest point of the track?', ivName: 'Place', dvName: 'Greatest height after the lowest point (m)',
          controlled: ['Starting height: 5.0 m', 'Friction coefficient: 0.00', 'Skater mass: 50 kg', 'Track: a half-pipe', 'The skater is let go from rest', 'Height is measured from the lowest point of the track'] }
      ],
      extra: async pg => { await pg.evaluate(() => window.panel.set('place', 'jupiter')); await settle(pg, 100); return { iv: 'mass', dv: 'ke',
        controlled: ['Starting height: 5.0 m', 'Friction coefficient: 0.00', 'Place: Jupiter (g = 24.79 m/s²)', 'Track: a half-pipe', 'The skater is let go from rest', 'Height is measured from the lowest point of the track'] }; } },
    { slug: 'wave-explorer', file: '114-wave-explorer.html', title: 'Wave Explorer',
      setup: async () => {},
      iv: ['Amplitude (units)', 'Frequency (Hz)'],  /* the wavelength only in one medium */
      dv: ['Wave speed (m/s)', 'Period (s)', 'Relative energy'],  /* offered with the first change, the amplitude */
      firstQ: 'How does the amplitude of the wave affect the speed of the wave?',
      picks: [
        { iv: 'A', dv: 'E', q: 'How does the amplitude of the wave affect the relative energy of the wave (at the same frequency)?', ivName: 'Amplitude (units)', dvName: 'Relative energy',
          controlled: ['Frequency: 0.50 Hz', 'Wavelength: 2.0 m', 'Wave type: transverse'] },
        { iv: 'A', dv: 'v', q: 'How does the amplitude of the wave affect the speed of the wave?', ivName: 'Amplitude (units)', dvName: 'Wave speed (m/s)',
          controlled: ['Frequency: 0.50 Hz', 'Wavelength: 2.0 m', 'Wave type: transverse'] },
        { iv: 'f', dv: 'T', q: 'How does the frequency of the wave affect the period of the wave?', ivName: 'Frequency (Hz)', dvName: 'Period (s)',
          controlled: ['Amplitude: 1.5 units', 'Wavelength: 2.0 m', 'Wave type: transverse'] }
      ],
      offers: async (pg, offered) => { /* one medium is on here (extra ran first) */
        const on = [await offered('f'), await offered('lambda'), await offered('A')];
        const onIvs = (await offered(null)).ivs;
        await pg.evaluate(() => window.panel.set('linked', false)); await settle(pg, 100);
        const off = [await offered('f'), null, await offered('A')];
        return [['same medium, frequency: the wavelength or the period', on[0].dvs, ['T', 'lambdaOut']], ['same medium, wavelength: the frequency or the period', on[1].dvs, ['T', 'fOut']],
          ['same medium, amplitude: period and relative energy (the held speed is not offered as a measure)', on[2].dvs, ['T', 'E']],
          ['not one medium, frequency: only the period (never the wave speed or the energy)', off[0].dvs, ['T']], ['same medium: the wavelength is offered as a change', onIvs, ['A', 'f', 'lambda']], ['not one medium: the wavelength is not offered as a change (a new wavelength at a held frequency is another medium)', (await offered(null)).ivs, ['A', 'f']],
          ['not one medium, amplitude: speed, period, relative energy', off[2].dvs, ['v', 'T', 'E']],
          ['the question follows the pair (frequency, period)', [(await offered('f')).q], ['How does the frequency of the wave affect the period of the wave?']]]; },
      /* one medium: the frequency and the wavelength move together, so neither is called held */
      extra: async pg => { await pg.evaluate(() => window.panel.set('linked', true)); await settle(pg, 100); return { iv: 'f', dv: 'lambdaOut',
        controlled: ['Amplitude: 1.5 units', 'Wave type: transverse', 'Same medium: the wave speed stays at 1.00 m/s', 'Frequency and wavelength start at 0.50 Hz and 2.0 m (in one medium, changing one changes the other)'] }; } }
  ];
  for (const sm of SIMS) {
    const sp = await prepPage(browser, BASE, { width: 1280, height: 720 });
    await sp.goto(BASE + '/Tools/' + sm.file);
    await settle(sp, 400);
    const L = sm.slug + ': ';
    eq(await sp.evaluate(() => { const b = document.getElementById('plan'); return [b.textContent, b.hidden, b.disabled, b.getAttribute('data-sim-part')]; }),
      ['Plan an experiment', false, false, 'plan'], L + 'the button reads "Plan an experiment", shown and enabled');
    eq(await sp.evaluate(() => window.simPlan.entry.to), 'scientific-method-planner', L + 'its entry is the one to 059');
    eq(await sp.evaluate(() => window.simPlan.entry.from), sm.slug, L + 'under its own slug');
    await sm.setup(sp);
    await sp.evaluate(() => { window.__opened = []; window.open = u => { window.__opened.push(u); return {}; }; });
    await sp.click('#plan');
    const dl = await sp.evaluate(() => {
      const d = document.getElementById('simPlan1');
      const opts = id => [...document.getElementById(id).options].map(o => o.textContent);
      return { open: d.open, iv: opts('simPlan1Iv'), dv: opts('simPlan1Dv'), q: d.querySelector('[data-sim-part="plan-question"]').textContent, focus: document.activeElement.id };
    });
    eq([dl.open, dl.focus], [true, 'simPlan1Iv'], L + 'the button opens the dialog, focus on the first select');
    eq(dl.iv, sm.iv, L + 'what to change is the sliders (and the choice that sets gravity)');
    eq(dl.dv, sm.dv, L + 'what to measure is the readouts, each with its moment where it needs one');
    eq(dl.q, sm.firstQ, L + 'the question is shown as it will be sent');
    let link2 = null;
    for (const pk of sm.picks) {
      await sp.evaluate(() => { window.__opened.length = 0; });
      if (!(await sp.evaluate(() => document.getElementById('simPlan1').open))) await sp.click('#plan');
      await sp.selectOption('#simPlan1Iv', pk.iv);
      await sp.selectOption('#simPlan1Dv', pk.dv);
      eq(await sp.textContent('[data-sim-part="plan-question"]'), pk.q, L + `${pk.iv} / ${pk.dv}: the question`);
      await sp.click('[data-sim-part="plan-send"]');
      const op = await sp.evaluate(() => window.__opened);
      eq(op.length, 1, L + `${pk.iv} / ${pk.dv}: one tab`);
      ok(op[0] && op[0].startsWith(PLANNER + '?plan='), L + "at 059's page with ?plan=");
      const pl = await sp.evaluate(u => StateLink.decodeState(new URL(u).searchParams.get('plan')), op[0]);
      eq(Object.keys(pl).sort(), ['controlled', 'from', 'name', 'question', 'title', 'v', 'varDependent', 'varIndependent'], L + 'only these fields travel');
      eq([pl.v, pl.from, pl.name, pl.question, pl.varIndependent, pl.varDependent], [1, sm.slug, sm.title, pk.q, pk.ivName, pk.dvName], L + `${pk.iv} / ${pk.dv}: version, sender, sim title, question, the two variables with units`);
      eq(pl.controlled, pk.controlled, L + `${pk.iv} / ${pk.dv}: the other settings at their values now, then the fixed lines`);
      ok(pl.controlled.every(c => c.length <= 120) && pl.controlled.length <= 12, L + 'every controlled line is within 059\'s limits');
      ok(!/\d/.test(pl.question + pl.varIndependent + pl.varDependent + pl.title), L + 'no number travels in the question or the variables (no readout)');
      eq(await sp.evaluate(() => document.getElementById('simPlan1').open), false, L + 'Send closes the dialog');
      if (!link2) link2 = op[0];
      /* 059 shows it (the last pick's link is opened below; every pick's is decoded above) */
      const pp = await open059(null, op[0]);
      const pf = await fields(pp);
      eq([pf.name, pf.question, pf.iv, pf.dv, pf.controlled], ['From ' + sm.title, pk.q, pk.ivName, pk.dvName, pk.controlled], L + `${pk.iv} / ${pk.dv}: 059 shows the question, the two variables and the controlled lines`);
      ok(/saved here as a new plan/.test(pf.msg), L + '059 says so: ' + pf.msg);
      eq(pp.__errs, [], L + '059: no errors');
      await pp.close();
    }
    /* a setting that does not apply is left out, or changed to match */
    const ex = await sm.extra(sp);
    const st = await sp.evaluate(([a, b]) => window.simPlan.state(a, b), [ex.iv, ex.dv]);
    /* what the dialog offers follows the setup: only coherent pairs (AI-397 fix) */
    const offered = async (iv) => sp.evaluate(async (ivId) => {
      window.simPlan.close(); document.getElementById('plan').click();
      const ivSel = document.getElementById('simPlan1Iv'), dvSel = document.getElementById('simPlan1Dv');
      const ivs = [...ivSel.options].map(o => o.value);
      if (ivId) { ivSel.value = ivId; ivSel.dispatchEvent(new Event('change')); }
      const r = { ivs, dvs: [...dvSel.options].map(o => o.value), q: document.querySelector('[data-sim-part="plan-question"]').textContent };
      window.simPlan.close(); return r;
    }, iv);
    for (const [label, got, want] of sm.offers ? await sm.offers(sp, offered) : []) eq(got, want, L + label);
    eq(st.controlled, ex.controlled, L + 'a changed setup changes the controlled lines');
    eq(await sp.evaluate(() => Object.keys(localStorage).filter(k => !/a11y/.test(k))), [], L + 'the sim stores nothing');
    /* Escape and Cancel */
    await sp.click('#plan');
    await sp.keyboard.press('Escape');
    eq(await sp.evaluate(() => [document.getElementById('simPlan1').open, document.activeElement.id]), [false, 'plan'], L + 'Escape closes the dialog and focus returns to the button');
    await sp.click('#plan');
    await sp.click('[data-sim-part="plan-cancel"]');
    eq(await sp.evaluate(() => [document.getElementById('simPlan1').open, window.__opened.length]), [false, 1], L + 'Cancel closes it and sends nothing');
    /* layout: the button is in the window, its text in it, no sideways scroll, the dialog inside the window */
    for (const [w, h] of [[1280, 720], [1920, 1080], [1024, 768], [360, 740]]) {
      await sp.setViewportSize({ width: w, height: h });
      await settle(sp, 200);
      eq(await sp.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth), true, L + `${w}x${h}: no sideways scroll`);
      eq(await sp.evaluate(() => { const b = document.getElementById('plan'), r = b.getBoundingClientRect(), rg = document.createRange(); rg.selectNodeContents(b);
        return [...rg.getClientRects()].every(t => t.left >= r.left - 0.5 && t.right <= r.right + 0.5) && b.scrollWidth <= b.clientWidth + 1 && r.right <= document.documentElement.clientWidth + 0.5 && r.left >= -0.5; }), true, L + `${w}x${h}: the button's text is inside it and it is in the window`);
      if (w === 1280 || w === 1920) {
        eq(await sp.evaluate(() => { const r = document.getElementById('plan').getBoundingClientRect(); return r.top >= 0 && r.bottom <= window.innerHeight; }), true, L + `${w}x${h}: the button is visible without scrolling`);
      }
      await sp.click('#plan');
      await settle(sp, 100);
      eq(await dialogLayout(sp), [], L + `${w}x${h}: the dialog is inside the window; every text is inside its box; nothing overlaps`);
      /* the longest measure, with the last change */
      await sp.selectOption('#simPlan1Iv', sm.picks[sm.picks.length - 1].iv);
      await sp.selectOption('#simPlan1Dv', sm.picks[sm.picks.length - 1].dv);
      await settle(sp, 100);
      eq(await dialogLayout(sp), [], L + `${w}x${h}: with the longest choices, still inside`);
      await sp.keyboard.press('Escape');
    }
    await sp.setViewportSize({ width: 1280, height: 720 });
    await sp.click('#plan');
    for (const theme of ['light', 'dark']) {
      await sp.evaluate(t => document.documentElement.setAttribute('data-theme', t), theme);
      eq((await a11yScan(sp)).map(v => v.id + ': ' + v.nodes.join(', ')), [], L + `axe is clean with the dialog open (${theme})`);
    }
    await sp.keyboard.press('Escape');
    eq(sp.__errs, [], L + 'no page or console errors');
    eq(sp.__blocked, [], L + 'no offsite request');
    await sp.close();
  }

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
