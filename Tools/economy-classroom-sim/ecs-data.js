/* ecs-data.js — the words and numbers of 134 Budget / Economy Classroom Simulation (H23, AI-209).

   Pure data, no DOM, no storage: a classic script that sets globalThis.EcsData, read by the page,
   by ecs-engine.js and by the tests (which run it in a vm).

   THE BASIS. Rough United States figures for 2026, in whole dollars a month, rounded so the
   arithmetic is easy to do by hand: take-home pay is pay after tax and deductions; housing is rent
   (or a share of it) and renter's insurance; transport is a car (payment or upkeep, gas and
   insurance) or a bus pass; health is the household's share of a basic health plan and its usual
   medicine. They are made up for a game, not a statement about any job or any family: the jobs are
   plain and varied, every household is numbered and never named, and no figure is a real person's.

   THE RULES THE TESTS HOLD (ecs-engine.test.mjs):
     - every archetype's fixed costs, childcare aside, are 70% to 95% of its take-home pay;
     - housing is a multiple of 25 and food a multiple of 10, so 8% of rent and 10% of food are
       whole dollars, and every net pay is a multiple of 100, so a quarter of it is too;
     - a household without children can finish all four months with the worst four events it could
       draw, in any order, by taking money out of savings (the 600 it starts with is what makes that
       possible), and its goal is reachable with no events and a 25-dollar want each month;
     - a household with children pays more for childcare than the Child Tax Credit gives back, so
       having children costs it money every month; some of its draws run its savings out (the test
       pins how many), and every one of its goals is reachable on a good enough draw.
*/
(function (root) {
  'use strict';

  var START_SAVINGS = 600;       // every household starts with this in savings: its emergency fund
  var INTEREST_PCT = 2;          // a month, on the savings balance, rounded to the nearest dollar; simplified for the game
  var INSURANCE = { cost: 40, medical: 80 };   // the extra coverage plan: 40 a month; a medical bill is then 80, not 250
  var MONTHS = 4;

  var COST_KEYS = ['housing', 'food', 'transport', 'utilities', 'health', 'phone', 'childcare'];
  var COST_LABELS = {
    housing: 'Housing', food: 'Food', transport: 'Transport', utilities: 'Utilities',
    health: 'Health plan', phone: 'Phone', childcare: 'Childcare'
  };

  /* CHILDCARE (AI-318, Devon 2026-12-12; AI-324). A household with children pays for after-school
     care: the children are school age, so this is a before- and after-school programme in term time,
     about $350 a month for each child when the year is averaged out (summer camp is not in it; the
     teacher's goal is a fortnight of it). A household without children pays none; in a two-adult
     household with children both adults work.

     THE CHILD TAX CREDIT (AI-324). Pay is the same as it was before childcare: AI-318 had raised the
     pay of every household with children by at least its childcare, which made childcare cost those
     families nothing, and nothing a student saw said why. What helps instead is real and labelled:
     the federal Child Tax Credit, about $2,200 a year for each child under 17, which a family gets
     when it files its taxes; the game shows it as $183 a month (2,200 / 12, rounded down) on its own
     line, so a child still costs $350 - $183 = $167 a month in childcare. It is not pay: a week
     without pay is a quarter of take-home pay only. The household is therefore much tighter than one
     without children, and on some draws its savings run out; ecs-engine.test.mjs prints how many, and
     the debrief asks about it.

     FIGURES. A class saved before childcare (a saved setup or a link with no `figures`) keeps the old
     numbers: archetype(id, 1) gives the household as it was, with no childcare and no credit, so the
     cards already printed and the key still agree. archetype(id) is today's figures (FIGURES = 2).
     Take-home pay is the same in both. */
  var FIGURES = 2;
  var CHILDCARE = {
    perChild: 350,
    note: 'Childcare is before- and after-school care for each school-age child: about $350 a month for each child, averaged over 12 months (summer camp is not in it). Households without children pay none.'
  };
  var CHILD_CREDIT = {
    perChild: 183,
    label: 'Child Tax Credit',
    note: 'The Child Tax Credit is about $2,200 a year for each child under 17. A family gets it when it files its taxes, as a smaller tax bill or a bigger refund; here it is shown as $183 a month. It is not part of a paycheck, so a week without pay does not change it. After it, childcare still costs about $167 a month for each child.'
  };

  /* Twelve households. `car` decides the repair card (300 with a car, 60 without). `target` is how
     much the goal adds to savings; the card says "end month 4 with START_SAVINGS + target". */
  var ARCHETYPES = [
    { id: 'retail', job: 'Retail sales associate', household: '1 adult', net: 2100, children: 0, credit: 0, car: false,
      costs: { housing: 950, food: 330, transport: 95, utilities: 130, health: 120, phone: 65, childcare: 0 },
      goal: 'a laptop for evening classes', target: 400 },
    { id: 'nursing', job: 'Nursing assistant', household: '1 adult, 1 child', net: 2600, children: 1, credit: 183, car: true,
      costs: { housing: 1100, food: 520, transport: 280, utilities: 170, health: 160, phone: 80, childcare: 350 },
      goal: 'a season of youth soccer for the child', target: 300 },
    { id: 'delivery', job: 'Delivery driver', household: '1 adult', net: 2400, children: 0, credit: 0, car: true,
      costs: { housing: 1000, food: 360, transport: 340, utilities: 140, health: 130, phone: 70, childcare: 0 },
      goal: 'new tires before winter', target: 400 },
    { id: 'teacher', job: 'Elementary teacher', household: '1 adult, 2 children', net: 3400, children: 2, credit: 366, car: true,
      costs: { housing: 1350, food: 780, transport: 300, utilities: 220, health: 220, phone: 90, childcare: 700 },
      goal: 'two weeks of summer day camp for one child', target: 500 },
    { id: 'electrician', job: 'Electrician', household: '2 adults, 2 children', net: 3900, children: 2, credit: 366, car: true,
      costs: { housing: 1500, food: 940, transport: 360, utilities: 260, health: 290, phone: 110, childcare: 700 },
      goal: 'a family weekend away', target: 500 },
    { id: 'tester', job: 'Software tester', household: '2 adults, 1 child', net: 4200, children: 1, credit: 183, car: true,
      costs: { housing: 1800, food: 780, transport: 320, utilities: 230, health: 290, phone: 110, childcare: 350 },
      goal: 'the security deposit on a bigger apartment', target: 1500 },
    { id: 'cook', job: 'Restaurant cook', household: '1 adult, 1 child', net: 2300, children: 1, credit: 183, car: false,
      costs: { housing: 1050, food: 520, transport: 95, utilities: 160, health: 150, phone: 65, childcare: 350 },
      goal: 'a birthday party and a bike for the child', target: 250 },
    { id: 'busdriver', job: 'Bus driver', household: '1 adult, 1 child', net: 2900, children: 1, credit: 183, car: true,
      costs: { housing: 1150, food: 520, transport: 260, utilities: 210, health: 180, phone: 90, childcare: 350 },
      goal: 'a family trip', target: 600 },
    { id: 'office', job: 'Office manager', household: '2 adults', net: 3300, children: 0, credit: 0, car: true,
      costs: { housing: 1300, food: 620, transport: 330, utilities: 200, health: 240, phone: 110, childcare: 0 },
      goal: 'a community college class for the other adult', target: 700 },
    { id: 'designer', job: 'Freelance designer (average month)', household: '1 adult', net: 2800, children: 0, credit: 0, car: false,
      costs: { housing: 1150, food: 380, transport: 110, utilities: 180, health: 310, phone: 85, childcare: 0 },
      goal: 'a new computer for work', target: 1000 },
    { id: 'student', job: 'Part-time student worker', household: '1 adult, shares an apartment', net: 1400, children: 0, credit: 0, car: false,
      costs: { housing: 600, food: 260, transport: 60, utilities: 70, health: 60, phone: 45, childcare: 0 },
      goal: 'next term’s textbooks', target: 250 },
    { id: 'farm', job: 'Farm manager', household: '2 adults, 1 child', net: 3000, children: 1, credit: 183, car: true,
      costs: { housing: 950, food: 720, transport: 420, utilities: 260, health: 260, phone: 100, childcare: 350 },
      goal: 'a new washing machine', target: 400 }
  ];

  /* Sixteen event cards. `effect.kind` is what ecs-engine.js does with it:
       cost     pay `amount` (repair: `car` or `noCar`; medical: `insured` with the plan)
       income   get `amount`
       pct      pay `pct`% of one fixed cost, for `months` months (this one and the next)
       payCut   lose `fraction` of one month's take-home pay
       optional may pay `amount` (the household chooses)
       wants    wants cost `off`% less this month
       freeWant one want this month costs nothing
       interest savings earn `extraPct`% more this month
     `short` is the name in the ledger's narrow event box.
     `good` sorts the deck for the key: true helps, false costs, null is the household's choice. */
  var EVENTS = [
    { id: 'repair', short: 'Repair', title: 'Repair bill', good: false, effect: { kind: 'cost', car: 300, noCar: 60 },
      text: 'Your car needs a repair. If your household has no car, you pay for a bike repair or a replacement bus pass instead.',
      rule: 'Pay $300 with a car. Pay $60 with no car.' },
    { id: 'medical', short: 'Medical', title: 'Medical bill', good: false, effect: { kind: 'cost', amount: 250, insured: 80 },
      text: 'Someone in your household needs an urgent-care visit and medicine.',
      rule: 'Pay $250. If you bought the extra coverage plan this month, pay $80 instead.' },
    { id: 'rent', short: 'Rent up', title: 'Rent goes up', good: false, effect: { kind: 'pct', of: 'housing', pct: 8, months: 2 },
      text: 'Your landlord raises the rent for two months, starting now.',
      rule: 'Pay 8% more for housing this month and next month (only this month if it is month 4). Your card shows 8% of your housing.' },
    { id: 'bonus', short: 'Bonus', title: 'Bonus', good: true, effect: { kind: 'income', amount: 200 },
      text: 'Your work gives you a bonus for a busy season.',
      rule: 'Get $200.' },
    { id: 'refund', short: 'Tax refund', title: 'Tax refund', good: true, effect: { kind: 'income', amount: 150 },
      text: 'Too much tax was taken from your pay last year, and some comes back.',
      rule: 'Get $150.' },
    { id: 'food', short: 'Food up', title: 'Food prices rise', good: false, effect: { kind: 'pct', of: 'food', pct: 10, months: 1 },
      text: 'Groceries cost more this month.',
      rule: 'Pay 10% more for food this month. Your card shows 10% of your food.' },
    { id: 'sale', short: 'Sale', title: 'Big sale', good: true, effect: { kind: 'wants', off: 20 },
      text: 'Stores near you are having a sale.',
      rule: 'Every want on the price sheet costs 20% less this month.' },
    { id: 'utility', short: 'Utilities', title: 'Utility bill spike', good: false, effect: { kind: 'cost', amount: 90 },
      text: 'A cold snap means the heating ran all month.',
      rule: 'Pay $90.' },
    { id: 'jobloss', short: 'Week unpaid', title: 'A week without pay', good: false, effect: { kind: 'payCut', fraction: 0.25 },
      text: 'Work stops for a week, and that week is unpaid.',
      rule: 'Lose a quarter of one month’s take-home pay. Your card shows the amount.' },
    { id: 'overtime', short: 'Overtime', title: 'Overtime week', good: true, effect: { kind: 'income', amount: 250 },
      text: 'You work extra hours for a week.',
      rule: 'Get $250.' },
    { id: 'fundraiser', short: 'Fundraiser', title: 'A friend’s fundraiser', good: null, effect: { kind: 'optional', amount: 25 },
      text: 'A friend is raising money for a charity walk and asks if you can give.',
      rule: 'Choose: give $25, or say no.' },
    { id: 'schoolfee', short: 'School fee', title: 'School fee', good: false, effect: { kind: 'cost', amount: 60 },
      text: 'A field trip, a sports fee or a class you are taking needs paying.',
      rule: 'Pay $60.' },
    { id: 'phone', short: 'Phone', title: 'Phone breaks', good: false, effect: { kind: 'cost', amount: 180 },
      text: 'Your phone stops working and needs replacing.',
      rule: 'Pay $180.' },
    { id: 'savebonus', short: 'Savings bonus', title: 'Savings bonus', good: true, effect: { kind: 'interest', extraPct: 2 },
      text: 'Your bank runs a promotion for savers.',
      rule: 'Your savings earn an extra 2% this month (4% in all).' },
    { id: 'storm', short: 'Storm', title: 'Storm', good: false, effect: { kind: 'cost', amount: 120 },
      text: 'A storm knocks the power out for two days, and the food in the fridge spoils.',
      rule: 'Pay $120 to replace it.' },
    { id: 'freeclass', short: 'Free class', title: 'Free community class', good: true, effect: { kind: 'freeWant' },
      text: 'The community center offers free classes and events this month, so you can skip paying for one want.',
      rule: 'The most expensive want you buy this month costs nothing.' }
  ];

  /* The price sheet. Every price is a multiple of 5 so 20% off is whole. */
  var WANTS = [
    { id: 'stream', name: 'A month of a streaming service', price: 15 },
    { id: 'meal', name: 'A restaurant meal', price: 25 },
    { id: 'game', name: 'A video game', price: 40 },
    { id: 'concert', name: 'Concert tickets', price: 60 },
    { id: 'shoes', name: 'New shoes', price: 80 },
    { id: 'trip', name: 'A weekend trip', price: 150 }
  ];

  var DEBRIEF = [
    'What did your household give up so it could save? Was it worth it?',
    'Which event card hit households hardest, and why did the same card cost some households more than others?',
    'What does scarcity mean in your budget? Name a choice you made because there was not enough money for everything.',
    'Bought every month, the plan costs $160, and it saves $170 only if you draw the medical bill, which about one household in four does. Did it pay for itself? If not, what did it buy?',
    'If your household got a raise of $200 a month, how would your choices change?',
    'What would you tell the household next door before they start their four months?'
  ];

  /* Asked on the debrief only on today's figures (AI-324): what childcare, net of the credit, did. */
  var CARE_DEBRIEF = 'Households with children paid $350 a month for each child’s childcare and got $183 a month from the Child Tax Credit. How did that change their four months? If a household’s savings ran out, what could it do, and what could have helped?';

  /* How a month runs, for the price sheet and the key. */
  var STEPS = [
    'Write what is left from last month, then add your take-home pay (and your Child Tax Credit, if your card has one).',
    'Pay your fixed costs (and $40 more if you buy the extra coverage plan this month).',
    'Draw one event card and do what it says. If last month’s card was Rent goes up, pay its 8% again.',
    'Choose any wants from the price sheet and pay for them.',
    'Choose how much to move into savings. If you are short, take money out of savings instead.',
    'Work out your balance. Then add the month’s interest to your savings: 2% of your savings (4% with a savings bonus).'
  ];

  var api = {
    START_SAVINGS: START_SAVINGS, INTEREST_PCT: INTEREST_PCT, INSURANCE: INSURANCE, MONTHS: MONTHS,
    COST_KEYS: COST_KEYS, COST_LABELS: COST_LABELS,
    ARCHETYPES: ARCHETYPES, EVENTS: EVENTS, WANTS: WANTS, DEBRIEF: DEBRIEF, CARE_DEBRIEF: CARE_DEBRIEF, STEPS: STEPS,
    BASIS: 'Rough United States figures for 2026, in whole dollars a month, rounded for easy arithmetic. Made up for a game: no real person, family or business. Savings interest of 2% a month is much higher than a real bank pays, so you can see it grow.',
    FIGURES: FIGURES, CHILDCARE: CHILDCARE, CHILD_CREDIT: CHILD_CREDIT,
    /* figures: 1 is the household as it was before childcare (old saved classes): no childcare and no
       Child Tax Credit, the same take-home pay. Anything else is today's. */
    archetype: function (id, figures) {
      var a = null;
      for (var i = 0; i < ARCHETYPES.length; i++) if (ARCHETYPES[i].id === id) a = ARCHETYPES[i];
      if (!a || figures !== 1) return a;
      var old = {}; Object.keys(a).forEach(function (k) { old[k] = a[k]; });
      old.costs = {}; Object.keys(a.costs).forEach(function (k) { old.costs[k] = a.costs[k]; });
      old.costs.childcare = 0;
      old.credit = 0;
      return old;
    },
    event: function (id) { for (var i = 0; i < EVENTS.length; i++) if (EVENTS[i].id === id) return EVENTS[i]; return null; },
    want: function (id) { for (var i = 0; i < WANTS.length; i++) if (WANTS[i].id === id) return WANTS[i]; return null; }
  };
  root.EcsData = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
