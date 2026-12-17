/* qb-ss-economics.js — the question bank's read-only seed set "ss-econ": 60
   economics questions for the social studies classroom (wishlist 2026-12-13
   WH01, set 2 of 4, AI-402). `window.SsBankEconomics`. Pure data; nothing here
   touches storage or the page.

   No tool owns these questions: they exist only as a seed set. 030 Review Game
   Board, 018 QR Scavenger Hunt, 019 Escape Room, 020 Bracket Tournament and 040
   Vocabulary Flashcards load this file after qb-ss-civics.js, and on those
   pages a teacher plays from the set or copies single questions into their own
   bank (QuestionBank.registerSet; nothing is stored). On a page without
   _shared/question-bank.js it only publishes SsBankEconomics.

     SsBankEconomics.SET_ID      'ss-econ'  (ids become 'seed:ss-econ:ec01' ...)
     SsBankEconomics.UNITS       the seven units, in order, with their sizes
     SsBankEconomics.BANDS       ['Grades 6-8', 'Grades 9-12'] (decision A1)
     SsBankEconomics.rows()      copies of the rows [id, unit, band, prompt, answer]
     SsBankEconomics.questions() the rows as bank questions
                                 { id, prompt, answer, unit, tags: [band] }
     SsBankEconomics.registered  what registerSet returned, or null

   THE RULES THE ROWS KEEP (Tools/question-bank/test/ss-sets.test.mjs holds
   the ones a script can see): an answer is a word or a short phrase and is
   right for its own prompt only, so the boards can draw the other answers as
   wrong choices (so the minimum wage is not asked, since it is also a price
   floor); no row repeats one of 062 Geography Bee's economics questions
   (bi230-bi259: scarcity, opportunity cost, the law of demand, inflation, GDP,
   tariff, monopoly, profit, budget, interest, credit, comparative advantage
   and the rest) or a Civics row in substance; nothing argued over in politics
   is put as settled (taxes, trade and the national debt are defined, never
   judged); no rate, limit or threshold that changes is given as a number;
   personal finance is defined plainly, with no product or company named.
   About 80% of the rows are tagged "Grades 6-8", the rest "Grades 9-12".

   Sources: the standard terms of middle and high school economics (the
   Council for Economic Education's Voluntary National Content Standards in
   Economics), and the Federal Reserve, FDIC, BLS, BEA and Social Security
   Administration descriptions of their own work. Every prompt and answer was
   read against those by a second model before this shipped (HISTORY.md,
   AI-402).

   Plain global script; the Node suite runs it in a vm. */
(function (global) {
  'use strict';

  var SET_ID = 'ss-econ';
  var G68 = 'Grades 6-8', G912 = 'Grades 9-12';
  var BANDS = [G68, G912];

  var UNITS = [
    { name: 'Scarcity and choice', count: 8 },
    { name: 'Markets and prices', count: 10 },
    { name: 'Money and banking', count: 8 },
    { name: 'Personal finance', count: 10 },
    { name: 'Government and the economy', count: 8 },
    { name: 'Trade', count: 8 },
    { name: 'Measuring the economy', count: 8 }
  ];

  var U1 = 'Scarcity and choice', U2 = 'Markets and prices', U3 = 'Money and banking',
    U4 = 'Personal finance', U5 = 'Government and the economy', U6 = 'Trade',
    U7 = 'Measuring the economy';

  /* [id, unit, band, prompt, answer]. Ids are never reused or renumbered. */
  var ROWS = [
    // ---- Scarcity and choice (8) ----
    ['ec01', U1, G68, 'What are the physical things that are made and sold, such as shoes, bread and bicycles, called?', 'Goods'],
    ['ec02', U1, G68, 'What is work done for others and paid for, such as a haircut or a bus ride, called?', 'A service'],
    ['ec03', U1, G68, 'What is the word for giving up some of one thing in order to get more of something else?', 'A trade-off'],
    ['ec04', U1, G68, 'What is the method of listing what a choice would gain and what it would cost, then comparing the two?', 'Cost-benefit analysis'],
    ['ec05', U1, G68, 'What is something that encourages people to act in a certain way, such as a reward or a discount?', 'An incentive'],
    ['ec06', U1, G68, 'Which three basic questions must every economy answer?', 'What to produce, how, and for whom'],
    ['ec07', U1, G68, 'In what kind of economic system does the government decide what is made, how much is made and what it costs?', 'A command economy'],
    ['ec08', U1, G912, 'What graph shows the greatest amounts of two goods an economy can make when all of its resources are fully used?', 'A production possibilities curve (frontier)'],

    // ---- Markets and prices (10) ----
    ['ec09', U2, G68, 'What is the price at which the amount buyers want to buy equals the amount sellers want to sell called?', 'The equilibrium price'],
    ['ec10', U2, G68, 'By the law of supply, what do producers usually do when the price of their good rises?', 'Offer more of it for sale'],
    ['ec11', U2, G68, 'What is a good that buyers can use in place of another, such as butter in place of margarine, called?', 'A substitute'],
    ['ec12', U2, G68, 'What are goods that are usually bought and used together, such as cereal and milk, called?', 'Complements'],
    ['ec13', U2, G68, 'In what kind of economic system do buyers and sellers, with little or no government control, decide what is made and what it costs?', 'A market economy'],
    ['ec14', U2, G68, 'What is a business owned and run by one person called?', 'A sole proprietorship'],
    ['ec15', U2, G68, 'What is a minimum price set by law, below which a good or service may not be sold, such as the price of some farm products, called?', 'A price floor'],
    ['ec16', U2, G68, 'What is a maximum price set by law, above which a good or service may not be sold, such as a limit on rent, called?', 'A price ceiling'],
    ['ec17', U2, G912, 'What is a market with only a few large sellers, such as cell phone service in the United States in the 2020s, called?', 'An oligopoly'],
    ['ec18', U2, G912, 'When a small change in a good’s price makes buyers change how much they buy by a lot, what is the demand for that good called?', 'Elastic'],

    // ---- Money and banking (8) ----
    ['ec19', U3, G68, 'Money is a medium of exchange and a store of value; what is its third job, a common measure of what things are worth, called?', 'A unit of account'],
    ['ec20', U3, G68, 'What are the paper bills and coins that a government issues as money called?', 'Currency'],
    ['ec21', U3, G68, 'What kind of bank account is used mainly for paying bills and everyday spending, rather than for saving?', 'A checking account'],
    ['ec22', U3, G68, 'What kind of bank account is used mainly to keep money set aside and earn interest on it?', 'A savings account'],
    ['ec23', U3, G68, 'What is a not-for-profit financial institution, owned by its members, that offers accounts and loans like a bank?', 'A credit union'],
    ['ec24', U3, G68, 'Which federal agency insures deposits at member banks, up to a limit, so savers do not lose their money if a bank fails?', 'The FDIC'],
    ['ec25', U3, G912, 'What is money that has value because a government declares it legal money, not because it can be traded for gold or silver?', 'Fiat money'],
    ['ec26', U3, G912, 'What is the Federal Reserve’s work of changing the money supply and interest rates to keep prices steady and jobs plentiful called?', 'Monetary policy'],

    // ---- Personal finance (10) ----
    ['ec27', U4, G68, 'What is money set aside to pay for surprises, such as a car repair or a lost job, usually called?', 'An emergency fund'],
    ['ec28', U4, G68, 'What kind of card takes money straight out of the holder’s bank account when it is used to pay?', 'A debit card'],
    ['ec29', U4, G68, 'On a loan, what is the amount borrowed, not counting interest, called?', 'The principal'],
    ['ec30', U4, G68, 'What kind of interest is earned on both the money saved and the interest it has already earned?', 'Compound interest'],
    ['ec31', U4, G68, 'What number do lenders use to judge how likely a person is to pay back borrowed money?', 'A credit score'],
    ['ec32', U4, G68, 'What is a worker’s pay after taxes and other deductions are taken out called?', 'Net pay (take-home pay)'],
    ['ec33', U4, G68, 'What are shares of ownership in a company, which people can buy and sell, called?', 'Stock'],
    ['ec34', U4, G68, 'What is a loan used to buy a home, in which the lender can take the home if the loan is not repaid, called?', 'A mortgage'],
    ['ec35', U4, G68, 'What is the regular payment a person makes to keep an insurance policy in force called?', 'A premium'],
    ['ec36', U4, G912, 'What is spreading money across many different investments to lower the risk of a big loss called?', 'Diversification'],

    // ---- Government and the economy (8) ----
    ['ec37', U5, G68, 'What are goods and services, such as national defense and streetlights, that everyone can use and no one can easily be kept from using called?', 'Public goods'],
    ['ec38', U5, G68, 'What is an economy that combines private markets with some government rules and services, as the United States has, called?', 'A mixed economy'],
    ['ec39', U5, G68, 'Which federal program pays monthly benefits to retired workers and is paid for mainly by a tax on workers’ pay?', 'Social Security'],
    ['ec40', U5, G68, 'When a government spends more than it takes in during a year, what is the gap called?', 'A budget deficit'],
    ['ec41', U5, G68, 'What is the total amount the federal government owes, built up over years of borrowing, called?', 'The national debt'],
    ['ec42', U5, G68, 'What is a tax that takes a larger percentage of income from people with higher incomes called?', 'A progressive tax'],
    ['ec43', U5, G912, 'What is the government’s use of taxing and spending to influence the economy called?', 'Fiscal policy'],
    ['ec44', U5, G912, 'What is a cost or benefit of an activity that falls on people outside the deal, such as pollution from a factory, called?', 'An externality'],

    // ---- Trade (8) ----
    ['ec45', U6, G68, 'What is a legal maximum amount of a good that may be brought into a country called?', 'A quota'],
    ['ec46', U6, G68, 'What is a government ban on trade with a certain country called?', 'An embargo'],
    ['ec47', U6, G68, 'When the value of a country’s imports is greater than the value of its exports, what is that called?', 'A trade deficit'],
    ['ec48', U6, G68, 'What is an agreement between countries to lower or remove tariffs and other barriers to trade between them called?', 'A free trade agreement'],
    ['ec49', U6, G68, 'What is the price of one country’s money in another country’s money, such as dollars per euro, called?', 'The exchange rate'],
    ['ec50', U6, G68, 'When one country can make more of a good than another with the same amount of resources, what does it have?', 'An absolute advantage'],
    ['ec51', U6, G912, 'What is the policy of shielding a country’s own industries from foreign competition, often with tariffs or quotas, called?', 'Protectionism'],
    ['ec52', U6, G912, 'Which international organization, set up in 1995, oversees the rules of trade among its member countries?', 'The World Trade Organization'],

    // ---- Measuring the economy (8) ----
    ['ec53', U7, G68, 'What is the share of people in the labor force who are looking for work but do not have a job called?', 'The unemployment rate'],
    ['ec54', U7, G68, 'Which U.S. measure tracks the change in the price of a “basket” of goods and services that households buy?', 'The Consumer Price Index (CPI)'],
    ['ec55', U7, G68, 'What is a general fall in the prices of goods and services across an economy called?', 'Deflation'],
    ['ec56', U7, G68, 'What is the rise and fall of economic activity over time, through expansions and contractions, called?', 'The business cycle'],
    ['ec57', U7, G68, 'What is a country’s GDP divided by its population called?', 'GDP per capita'],
    ['ec58', U7, G68, 'What is the lowest point of the business cycle, just before the economy starts to grow again, called?', 'The trough'],
    ['ec59', U7, G912, 'What is GDP measured in the prices of a base year, so that rising prices are taken out, called?', 'Real GDP'],
    ['ec60', U7, G912, 'What are measures such as building permits and stock prices, which tend to change before the economy as a whole does, called?', 'Leading indicators']
  ];

  function rows() {
    return ROWS.map(function (r) { return r.slice(); });
  }

  function questions() {
    return ROWS.map(function (r) {
      return { id: r[0], prompt: r[3], answer: r[4], unit: r[1], tags: [r[2]] };
    });
  }

  var api = {
    SET_ID: SET_ID,
    TITLE: 'Economics',
    UNITS: UNITS.map(function (u) { return { name: u.name, count: u.count }; }),
    BANDS: BANDS.slice(),
    rows: rows,
    questions: questions,
    registered: null
  };
  global.SsBankEconomics = api;

  if (global.QuestionBank && global.QuestionBank.registerSet) {
    api.registered = global.QuestionBank.registerSet({
      id: SET_ID, title: 'Economics', source: 'the social studies question pack (AI_Tools)',
      note: 'Scarcity and choice, markets and prices, money and banking, personal finance, government and the economy, trade, and measuring the economy. Tagged by grade band.',
      questions: questions()
    });
  }
})(typeof window !== 'undefined' ? window : globalThis);
