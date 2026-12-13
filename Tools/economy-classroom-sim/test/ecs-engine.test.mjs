// ecs-engine.test.mjs — the data and arithmetic of 134 Budget / Economy Classroom Simulation (H23).
//
//   node Tools/economy-classroom-sim/test/ecs-engine.test.mjs   (npm run test:economy-sim)
//
// Pure Node, no browser. Pins: twelve archetypes with the spec's jobs and take-home pay, each with
// fixed costs 70% to 95% of pay and numbers that keep the cards' arithmetic whole; sixteen events
// with the spec's amounts; makeHouseholds() is deterministic, numbers 1..n, one archetype each,
// all twelve before any repeats and cycling above 12; drawEvents() deals different cards and is
// deterministic; each event's arithmetic (a 10% food rise on 520 is 52; 8% rent for two months; a
// quarter of pay; the insured medical bill; a sale and a free class on the wants); interest is 2%
// of the savings (4% with the savings bonus), rounded; and the ledger adds up.
//
// THE GAME IS POSSIBLE AND TIGHT. Every household is run through all four months for every ordered
// draw of four different events (16 x 15 x 14 x 13 = 43,680 draws, each with and without the
// coverage plan), its ledger sums recomputed by hand for each row. A household without children
// (and every household on the old figures) never ends a month short with no wants, so the worst
// draw can always be met from savings, and its goal is reachable with no events and one 25-dollar
// want a month. The best and worst draws are printed.
//
// CHILDCARE IS A REAL COST (AI-318, AI-324). Today's households with children pay childcare ($350 a
// school-age child a month) and get the Child Tax Credit ($183 a child a month), on the SAME
// take-home pay as before: having children leaves $167 a child a month less, never more. AI-318 had
// raised their pay to cover childcare, which taught the opposite; that raise is gone. So some of
// their draws run savings out: the number for each household is printed and pinned (SHORT below),
// so a change to the figures that moves it is seen, and every goal is still reachable on the best
// draw. archetype(id, 1) is each household as it was before childcare, which a class saved before
// then still uses; the spec's pay and the worked examples below (the bus driver's 2,900 and 2,410)
// are pinned on those old figures.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ctx = {}; ctx.globalThis = ctx; vm.createContext(ctx);
for (const f of ['ecs-data.js', 'ecs-engine.js']) vm.runInContext(fs.readFileSync(path.join(HERE, '..', f), 'utf8'), ctx, { filename: f });
const D = ctx.EcsData, E = ctx.EcsEngine;

let passed = 0, failed = 0;
const ok = (c, m) => { if (c) { passed++; return true; } failed++; console.log('  FAIL ' + m); return false; };
const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), `${m} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);
const OLD = id => D.archetype(id, 1);   // the figures before childcare (AI-318)
const A = OLD;                          // the spec's pins and worked examples below are on them
const ERAS = [['today', D.ARCHETYPES], ['before childcare', D.ARCHETYPES.map(a => OLD(a.id))]];

// ---- archetypes ---------------------------------------------------------------
eq(D.ARCHETYPES.length, 12, 'twelve archetypes');
eq(new Set(D.ARCHETYPES.map(a => a.id)).size, 12, 'archetype ids are unique');
const SPEC_PAY = { retail: 2100, nursing: 2600, delivery: 2400, teacher: 3400, electrician: 3900, tester: 4200,
  cook: 2300, busdriver: 2900, office: 3300, designer: 2800, student: 1400, farm: 3000 };
for (const [id, net] of Object.entries(SPEC_PAY)) eq(A(id) && A(id).net, net, `${id}: take-home pay is the spec's ${net}`);
eq(A('busdriver').costs, { housing: 1150, food: 520, transport: 260, utilities: 210, health: 180, phone: 90, childcare: 0 }, 'the bus driver is the spec\'s example card (before childcare)');
eq(E.fixedTotal(A('busdriver')), 2410, 'the bus driver\'s fixed costs are 2,410');
// ---- childcare (AI-318) -----------------------------------------------------------
eq(D.FIGURES, 2, 'today\'s figures are set 2');
eq(D.CHILDCARE.perChild, 350, 'childcare is $350 a child a month');
ok(/before- and after-school/.test(D.CHILDCARE.note) && /summer camp is not in it/.test(D.CHILDCARE.note) && /\$350/.test(D.CHILDCARE.note) && /without children pay none/.test(D.CHILDCARE.note), 'the childcare note says what it is, how much, and who pays none');
for (const [id, net] of Object.entries(SPEC_PAY)) eq(D.archetype(id).net, net, `${id}: today's take-home pay is the spec's ${net} too (no raise for childcare, AI-324)`);
eq(D.CHILD_CREDIT.perChild, Math.floor(2200 / 12), 'the Child Tax Credit is $2,200 a year a child, shown as $183 a month');
eq(D.CHILD_CREDIT.label, 'Child Tax Credit', 'the credit has its real name');
ok(/\$2,200 a year/.test(D.CHILD_CREDIT.note) && /under 17/.test(D.CHILD_CREDIT.note) && /files its taxes/.test(D.CHILD_CREDIT.note) && /\$183 a month/.test(D.CHILD_CREDIT.note) && /\$167 a month/.test(D.CHILD_CREDIT.note),
  'the credit note says how much, for whom, when it is paid, how the game shows it and what childcare still costs');
eq(D.CHILDCARE.perChild - D.CHILD_CREDIT.perChild, 167, 'childcare less the credit is $167 a child a month');
ok(/\$350/.test(D.CARE_DEBRIEF) && /\$183/.test(D.CARE_DEBRIEF) && /savings ran out/.test(D.CARE_DEBRIEF), 'the childcare debrief question names both figures and asks about running out');
for (const a of D.ARCHETYPES) {
  const kids = Number((a.household.match(/(\d+) child/) || [])[1] || 0);
  eq(a.children, kids, `${a.id}: children (${a.children}) matches "${a.household}"`);
  eq(a.costs.childcare, kids * D.CHILDCARE.perChild, `${a.id}: childcare is ${kids} x $350`);
  const old = OLD(a.id);
  eq(old.costs.childcare, 0, `${a.id}: the old figures have no childcare`);
  eq(old.net, a.net, `${a.id}: take-home pay is the same in both sets of figures`);
  ok(!('before' in a), `${a.id}: no raised pay is kept beside the old one`);
  eq(a.credit, kids * D.CHILD_CREDIT.perChild, `${a.id}: the Child Tax Credit is ${kids} x $183`);
  eq(old.credit, 0, `${a.id}: the old figures have no credit`);
  eq(E.income(a), a.net + a.credit, `${a.id}: money in is pay plus the credit`);
  eq(E.amounts(old).left - E.amounts(a).left, kids * 167, `${a.id}: having ${kids} child(ren) leaves ${kids * 167} a month less than the same household without childcare`);
  eq(E.amounts(a).week, a.net / 4, `${a.id}: a week without pay is a quarter of pay, not of the credit`);
  eq(D.COST_KEYS.filter(k => k !== 'childcare').map(k => old.costs[k]), D.COST_KEYS.filter(k => k !== 'childcare').map(k => a.costs[k]), `${a.id}: the other costs are the same in both`);
}
ok(D.archetype('busdriver', 1) !== D.archetype('busdriver') && D.archetype('busdriver').costs.childcare === 350, 'archetype(id, 1) is a copy: today\'s record is untouched');
eq(D.archetype('nope', 1), null, 'an unknown id is null in either set');
for (const [era, list] of ERAS) for (const a of list) {
  const fixed = E.fixedTotal(a) - a.costs.childcare, share = fixed / a.net;
  ok(a.net >= 1400 && a.net <= 4200 && a.net % 100 === 0, `${era}, ${a.id}: pay ${a.net} is 1,400 to 4,200, whole hundreds`);
  ok(share >= 0.70 && share <= 0.95, `${era}, ${a.id}: fixed costs before childcare are ${(share * 100).toFixed(1)}% of pay (70% to 95%)`);
  ok(E.amounts(a).left > 0, `${era}, ${a.id}: money in covers the fixed costs, childcare and all (left ${E.amounts(a).left})`);
  eq(Object.keys(a.costs), D.COST_KEYS, `${era}, ${a.id}: the seven cost lines, in order`);
  ok(D.COST_KEYS.every(k => Number.isInteger(a.costs[k]) && (a.costs[k] > 0 || k === 'childcare' && a.costs[k] === 0)), `${era}, ${a.id}: every cost is a positive whole number (childcare may be 0)`);
  ok(a.costs.housing % 25 === 0, `${a.id}: housing is a multiple of 25 (8% of it is whole)`);
  ok(a.costs.food % 10 === 0, `${a.id}: food is a multiple of 10 (10% of it is whole)`);
  ok(Number.isInteger(a.costs.housing * 0.08 * 100 / 100) || (a.costs.housing * 8) % 100 === 0, `${a.id}: 8% of housing is whole`);
  ok(typeof a.car === 'boolean' && a.goal && a.target > 0 && a.target % 50 === 0, `${a.id}: car, goal and a target in fifties`);
  ok(a.car ? a.costs.transport >= 200 : a.costs.transport <= 120, `${a.id}: transport matches having a car (${a.costs.transport})`);
  ok(!/[A-Z][a-z]+ [A-Z][a-z]+/.test(a.goal) && !/[<>]/.test(a.job + a.goal + a.household), `${a.id}: no names and no markup`);
}

// ---- events, wants, debrief --------------------------------------------------
eq(D.EVENTS.length, 16, 'sixteen event cards');
eq(new Set(D.EVENTS.map(e => e.id)).size, 16, 'event ids are unique');
ok(D.EVENTS.every(e => e.title && e.short && e.short.length <= 13 && e.text && e.rule && e.effect && e.effect.kind), 'every event has a title, a short name, text, rule and effect');
ok(D.EVENTS.filter(e => e.good === true).length >= 5 && D.EVENTS.filter(e => e.good === false).length >= 5, 'some events help and some cost');
eq(D.WANTS.map(w => w.price), [15, 25, 40, 60, 80, 150], 'the price sheet\'s six wants');
ok(D.WANTS.every(w => w.price % 5 === 0), 'every want is a multiple of 5 (20% off is whole)');
eq(D.DEBRIEF.length, 6, 'six debrief questions');
eq([D.START_SAVINGS, D.INTEREST_PCT, D.INSURANCE.cost, D.INSURANCE.medical, D.MONTHS], [600, 2, 40, 80, 4], 'start savings, interest, coverage plan, months');

// ---- makeHouseholds ------------------------------------------------------------
for (const seed of [1, 7, 42, 2026, 999999]) {
  for (const n of [1, 8, 12, 13, 24, 32]) {
    const h = E.makeHouseholds(n, seed);
    eq(h.length, n, `seed ${seed}: ${n} households`);
    eq(h.map(x => x.number), Array.from({ length: n }, (_, i) => i + 1), `seed ${seed}, n ${n}: numbered 1..${n}`);
    eq(JSON.stringify(E.makeHouseholds(n, seed)), JSON.stringify(h), `seed ${seed}, n ${n}: deterministic`);
    ok(h.every(x => A(x.archetype)), `seed ${seed}, n ${n}: one real archetype each`);
    const first = h.slice(0, 12).map(x => x.archetype);
    eq(new Set(first).size, Math.min(n, 12), `seed ${seed}, n ${n}: no archetype repeats in the first twelve`);
    ok(h.every((x, i) => i < 12 || x.archetype === h[i - 12].archetype), `seed ${seed}, n ${n}: households above 12 cycle the same order`);
  }
}
ok(E.makeHouseholds(12, 1).map(x => x.archetype).join() !== E.makeHouseholds(12, 2).map(x => x.archetype).join(), 'a different seed gives a different order');
eq(E.makeHouseholds(99, 1).length, 32, 'n is capped at 32');
eq(E.makeHouseholds(0, 1).length, 1, 'n is at least 1');
eq(E.makeHouseholds('x', 1).length, 24, 'junk n is the default 24');

// ---- drawEvents ----------------------------------------------------------------
for (const seed of [1, 5, 77, 31337]) {
  const d = E.drawEvents(seed, 4);
  eq(d.length, 4, `seed ${seed}: four events`);
  eq(new Set(d).size, 4, `seed ${seed}: four different events`);
  ok(d.every(id => D.event(id)), `seed ${seed}: real event ids`);
  eq(E.drawEvents(seed, 4), d, `seed ${seed}: deterministic`);
  eq(E.drawEvents(seed, 16).slice().sort(), D.EVENTS.map(e => e.id).sort(), `seed ${seed}: sixteen draws are the whole deck`);
}
const deal = E.dealEvents(32, 9, 4);
eq(deal.length, 32, 'dealEvents: one hand per household');
ok(deal.every(hand => hand.length === 4 && new Set(hand).size === 4), 'each hand is four different cards');
eq(E.dealEvents(8, 9, 4), deal.slice(0, 8), 'household 3\'s hand does not depend on how many households there are');
ok(new Set(deal.map(h => h.join())).size >= 30, 'hands differ between households');

// ---- event arithmetic ----------------------------------------------------------
const bus = A('busdriver'), student = A('student');
eq(E.eventValue(bus, 'food').amount, -52, 'a 10% food rise on a 520 food cost is 52');
eq(E.eventValue(bus, 'rent').amount, -92, '8% of 1,150 rent is 92');
eq(E.carryValue(bus, 'rent'), -92, 'the rent rise costs again the next month');
eq(E.carryValue(bus, 'food'), 0, 'the food rise is one month only');
eq(E.eventValue(bus, 'repair').amount, -300, 'a repair with a car is 300');
eq(E.eventValue(student, 'repair').amount, -60, 'a repair with no car is 60');
eq(E.eventValue(bus, 'medical').amount, -250, 'a medical bill is 250');
eq(E.eventValue(bus, 'medical', { insured: true }).amount, -80, 'with the coverage plan it is 80');
eq(E.eventValue(bus, 'jobloss').amount, -725, 'a week without pay is a quarter of 2,900: 725');
eq(E.eventValue(student, 'jobloss').amount, -350, 'and a quarter of 1,400: 350');
eq(['bonus', 'refund', 'overtime'].map(id => E.eventValue(bus, id).amount), [200, 150, 250], 'bonus 200, refund 150, overtime 250');
eq(['utility', 'schoolfee', 'phone', 'storm'].map(id => E.eventValue(bus, id).amount), [-90, -60, -180, -120], 'utility 90, school fee 60, phone 180, storm 120');
eq([E.eventValue(bus, 'fundraiser').amount, E.eventValue(bus, 'fundraiser', { gave: true }).amount], [0, -25], 'the fundraiser is 25 only if the household gives');
eq(E.eventValue(bus, 'savebonus').extraPct, 2, 'the savings bonus adds 2%');
eq(E.eventValue(bus, '').amount, 0, 'no event is nothing');
eq(E.wantsCost(['meal', 'shoes'], ''), 105, 'a meal and shoes are 105');
eq(E.wantsCost(['meal', 'shoes'], 'sale'), 84, 'and 84 in a sale (20% off)');
eq(E.wantsCost(['meal', 'shoes'], 'freeclass'), 25, 'and 25 with a free class (the dearer one free)');
eq(E.wantsCost([], 'freeclass'), 0, 'a free class with no wants is nothing');
for (const w of D.WANTS) eq(E.wantsCost([w.id], 'sale'), w.price * 0.8, `${w.name}: 20% off is ${w.price * 0.8}`);
for (const [, list] of ERAS) for (const a of list) {
  const m = E.amounts(a);
  eq([m.rent, m.food, m.week, m.repair], [a.costs.housing * 8 / 100, a.costs.food / 10, a.net / 4, a.car ? 300 : 60], `${a.id}: the card's event numbers`);
  eq(m.left, a.net + a.credit - m.fixed, `${a.id}: left over is pay and credit less fixed`);
  eq(m.goalTotal, 600 + a.target, `${a.id}: the goal total`);
}

// ---- interest and the ledger row -----------------------------------------------
{
  const r = E.ledgerRow(bus, { balance: 0, savings: 600 }, { event: 'bonus', wants: 25, save: 200 });
  eq([r.start, r.pay, r.fixed, r.event, r.wants, r.save, r.balance], [0, 2900, 2410, 200, 25, 200, 465], 'a month: 2,900 - 2,410 + 200 - 25 - 200 = 465');
  eq([r.savingsStart, r.interest, r.savings], [600, 16, 816], 'interest is 2% of 800 = 16');
  const b = E.ledgerRow(bus, { balance: 0, savings: 600 }, { event: 'savebonus', save: 0 });
  eq(b.interest, 24, 'with the savings bonus it is 4% of 600 = 24');
  const c = E.ledgerRow(bus, { balance: 0, savings: 333 }, {});
  eq(c.interest, 7, '2% of 333 is 6.66, rounded to 7');
  const i = E.ledgerRow(bus, null, { insured: true, event: 'medical' });
  eq([i.fixed, i.event, i.balance], [2450, -80, 370], 'the coverage plan adds 40 to fixed and makes the bill 80 (2,900 - 2,450 - 80 = 370)');
  const s = E.ledgerRow(student, null, { event: 'jobloss', save: -100 });
  eq([s.balance, s.savings, s.short], [55, 510, false], 'taking 100 out of savings covers a week without pay');
  ok(E.ledgerRow(student, null, { event: 'jobloss' }).short, 'not taking it out leaves the household short');
  ok(E.ledgerRow(student, { balance: 0, savings: 50 }, { save: -60 }).short, 'taking out more than is saved is short');
  const rows = E.run(bus, [{ event: 'rent', save: 300 }, { event: 'refund', save: 0 }]);
  eq(rows[1].event, 150 - 92, 'run(): the rent rise carries into month 2 beside the refund');
  eq(rows[1].start, rows[0].balance, 'run(): each month starts from the last balance');
  eq(rows[1].savingsStart, rows[0].savings, 'run(): and the last savings');
}

// ---- every household, every draw ------------------------------------------------
const IDS = D.EVENTS.map(e => e.id);
function check(arch, draw, insured) {
  // "Sensible": no wants, no gift, all left-over money into savings, a shortfall taken out of savings.
  let prev = { balance: 0, savings: D.START_SAVINGS }, low = Infinity;
  for (let m = 0; m < 4; m++) {
    const probe = E.ledgerRow(arch, prev, { event: draw[m], prevEvent: m ? draw[m - 1] : '', insured, save: 0 });
    const row = E.ledgerRow(arch, prev, { event: draw[m], prevEvent: m ? draw[m - 1] : '', insured, save: probe.balance });
    // the sums, by hand
    const evAmt = E.eventValue(arch, draw[m], { insured }).amount + E.carryValue(arch, m ? draw[m - 1] : '');
    const fixed = E.fixedTotal(arch) + (insured ? 40 : 0);
    if (row.balance !== prev.balance + arch.net + arch.credit - fixed + evAmt - 0 - row.save) return { bad: 'balance sum', m };
    const bonus = draw[m] === 'savebonus' ? 2 : 0;
    const moved = prev.savings + row.save;
    if (row.interest !== (moved > 0 ? Math.round(moved * (2 + bonus) / 100) : 0) || row.savings !== moved + row.interest) return { bad: 'interest sum', m };
    if (row.short) return { bad: 'short', m, row };
    low = Math.min(low, row.savings);
    prev = { balance: row.balance, savings: row.savings };
  }
  return { end: prev.savings, low };
}
// Today's households with children: how many of the 43,680 draws run savings out whichever way the
// coverage plan is chosen (with no wants). Pinned, so a change to the figures that moves it is seen.
// About one household in a class of 24 runs out (the electrician one draw in five, the teacher one in
// six); with the AI-318 raise it was none. The debrief's childcare question asks what such a family can do.
const SHORT = { nursing: 1405, teacher: 7457, electrician: 8694, tester: 0, cook: 535, busdriver: 0, farm: 4989 };
let draws = 0, shortAll = 0, shortBefore = 0;
const report = [];
for (const [era, arch] of ERAS.flatMap(([era, list]) => list.map(a => [era, a]))) {
  let worst = null, best = null, fails = 0, lost = 0, reach = 0;
  const kids = era === 'today' && arch.children > 0;
  for (const a of IDS) for (const b of IDS) { if (b === a) continue;
    for (const c of IDS) { if (c === a || c === b) continue;
      for (const d of IDS) { if (d === a || d === b || d === c) continue;
        let either = false;
        for (const insured of [false, true]) {
          const res = check(arch, [a, b, c, d], insured); draws++;
          if (res.bad === 'short') { fails++; continue; }
          if (res.bad) { ok(false, `${arch.id}: ${res.bad} in month ${res.m + 1} drawing ${[a, b, c, d]}${insured ? ' insured' : ''}`); continue; }
          either = true;
          if (res.end >= E.amounts(arch).goalTotal) reach++;
          if (!worst || res.low < worst.low) worst = { low: res.low, end: res.end, draw: [a, b, c, d], insured };
          if (!best || res.end > best.end) best = { end: res.end, draw: [a, b, c, d], insured };
        }
        if (!either) lost++;
      }
    }
  }
  if (era === 'today') shortAll += lost; else shortBefore += lost;
  if (kids) eq(lost, SHORT[arch.id], `today, ${arch.id}: ${lost} of the 43,680 draws run savings out whichever way the plan is chosen`);
  else {
    ok(fails === 0, `${era}, ${arch.id}: every one of the 87,360 runs finishes all four months without going short`);
    const calm = E.run(arch, [0, 1, 2, 3].map(() => ({ wants: 25, save: E.amounts(arch).left - 25 })));
    ok(calm.every(r => !r.short) && calm[3].savings >= E.amounts(arch).goalTotal, `${era}, ${arch.id}: with no events and a 25 want each month the goal (${E.amounts(arch).goalTotal}) is reached (${calm[3].savings})`);
  }
  ok(best.end >= E.amounts(arch).goalTotal, `${era}, ${arch.id}: the best draw reaches the goal`);
  report.push(`  ${(era === 'today' ? '' : 'old ') + arch.id.padEnd(12)} worst low point ${String(worst.low).padStart(5)} (${worst.draw.join(', ')}${worst.insured ? ', insured' : ''}); best end ${best.end} (${best.draw.join(', ')})` +
    (kids ? `; ${lost} of 43,680 draws run savings out; ${reach} of the ${87360 - fails} runs that stay out of trouble reach the goal` : ''));
}
eq(draws, 2 * 12 * 43680 * 2, 'every ordered draw of four, with and without the plan, for all twelve, in both sets of figures');
eq(shortBefore, 0, 'on the old figures no draw runs any household short');
console.log(report.join('\n'));
console.log(`  draws that run savings out (of ${12 * 43680}): today ${shortAll}, before childcare ${shortBefore}`);

console.log(`\necs-engine: ${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
