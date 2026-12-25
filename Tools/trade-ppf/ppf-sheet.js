/* ppf-sheet.js — the worksheet and its key for 164 Trade & Opportunity Cost (PPF) (wishlist WH19, AI-490).
   `window.PpfSheet`. Pure: every number and sentence comes from ppf-model.js (PpfModel), so the key can never
   disagree with the board. build(spec, rate, lots) returns the structure the page prints: a table with the last four
   columns blank for the student, two blank graphs (axes that suit the numbers: the same scale PpfModel.chartScales
   gives the board, taken with the trade's points so the student's own points fit), the questions with room to work,
   and the key (its own page). With equal costs the trade questions are replaced by questions that ask why there is no
   gain. The straight frontier is called a simplification. The trade on the sheet is the rate and amount the teacher
   has chosen on the board when they are allowed, otherwise the page's default. */
(function (root) {
  'use strict';
  var M = root.PpfModel || (typeof require !== 'undefined' ? require('./ppf-model.js') : null);

  function nm(spec, i) { return M.cleanName(spec.countries[i].name); }
  function cap(t) { return t.charAt(0).toUpperCase() + t.slice(1); }
  function poss(name) { return /s$/i.test(name) ? name + '\u2019' : name + '\u2019s'; }

  /* The trade the sheet uses, or null when the costs are equal. */
  function pickTrade(spec, rate, lots) {
    if (!M.tradeRange(spec).exists) return null;
    if (rate && M.validRate(rate) && typeof lots === 'number') {
      var r = M.afterTrade(spec, rate, lots);
      if (r.ok && lots >= 1) return { rate: { p: rate.p, q: rate.q }, lots: lots, res: r, fromBoard: true };
    }
    var d = M.defaultTrade(spec);
    return { rate: d.rate, lots: d.lots, res: M.afterTrade(spec, d.rate, d.lots), fromBoard: false };
  }
  /* A rate below the lower cost, for the question "would they agree?": half of it. */
  function lowRate(spec) {
    var rg = M.tradeRange(spec);
    if (!rg.exists) return null;
    var f = M.div(rg.lo, M.F(2));
    return { p: f.n, q: f.d };
  }

  /* The answer to "is this country better off?", true in every case: yes only if it has no less of either good and is
     outside its frontier; "gains nothing" on its frontier; and where it has less of a good the comparison alone cannot say. */
  function betterOff(spec, res, i) {
    var name = nm(spec, i), less = M.lessOf(spec, res, i), g = res.gain[i];
    var diff = M.diffWords(spec.goods.a, g.a) + ' and ' + M.diffWords(spec.goods.b, g.b);
    if (res.side[i] === 'on') return 'No: ' + name + ' has ' + diff + ' than with no trade, and its point is on its own frontier, so it gains nothing from trade at ' + M.rateWords(spec, res.rate) + '.';
    if (less) return name + ' is outside its own frontier, but has ' + diff + ' than with no trade. With less of one good (' + less + ') it is not simply better off: the comparison with the no-trade point alone cannot say.';
    return 'Yes: ' + name + ' has ' + diff + ' than with no trade' + (res.moreOfBoth[i] ? ', more of both goods' : '') + ', and its point is outside its own frontier.';
  }
  function build(spec, rate, lots) {
    var A = spec.goods.a, B = spec.goods.b, n0 = nm(spec, 0), n1 = nm(spec, 1);
    var rg = M.tradeRange(spec), equal = !rg.exists;
    var trade = pickTrade(spec, rate, lots);
    var res = trade ? trade.res : null;
    var sc = M.chartScales(spec, res, !!res);
    var mo = [M.maxOutput(spec.countries[0]), M.maxOutput(spec.countries[1])];
    var oc = [M.opportunityCost(spec.countries[0]), M.opportunityCost(spec.countries[1])];

    var table = {
      head: ['Country', 'Workers', cap(A.short) + ' per worker', cap(B.short) + ' per worker', 'Most ' + A.short + ' (all workers)', 'Most ' + B.short + ' (all workers)',
        'Cost of 1 ' + A.one + ' (' + B.short + ' given up)', 'Cost of 1 ' + B.one + ' (' + A.short + ' given up)'],
      rows: [0, 1].map(function (i) {
        var c = spec.countries[i];
        return { given: [nm(spec, i), String(c.workers), String(c.perWorker.a), String(c.perWorker.b)],
          key: [String(mo[i].a), String(mo[i].b), M.fmt(oc[i].a), M.fmt(oc[i].b)] };
      })
    };
    var graphs = [0, 1].map(function (i) {
      return { name: nm(spec, i), xLabel: A.axis, yLabel: B.axis, xMax: sc.scales[i].x.max, xStep: sc.scales[i].x.step, yMax: sc.scales[i].y.max, yStep: sc.scales[i].y.step };
    });

    var q = [], k = [];
    function Q(text, lines, answer) { q.push({ n: q.length + 1, text: text, lines: lines }); k.push({ n: q.length, text: answer }); }

    Q('Complete the table. The cost of 1 ' + A.one + ' is the number of ' + B.many + ' given up to make it; the cost of 1 ' + B.one + ' is the number of ' + A.many + ' given up to make it.', 0,
      [0, 1].map(function (i) { return M.frontierWords(spec, i) + ' ' + M.costWords(spec, i); }).join(' '));
    Q('On each graph, mark the most ' + A.short + ' and the most ' + B.short + ' the country can make, and join the two points with a ruler. This line is its frontier: the most the country can make, and any point under it can be made too. (A straight line is a simplification: it assumes the cost of one good in terms of the other stays the same.) Then mark the point with no trade, where each country spends half its workers\u2019 time on each good, and write its amounts here for each country.', 2,
      'Each frontier joins its two end points. ' + M.startWords(spec, 0) + ' ' + M.startWords(spec, 1));
    Q('Which country has the absolute advantage in ' + A.short + '? In ' + B.short + '? Say what absolute advantage compares.', 3,
      M.absoluteWords(spec, 'a') + ' ' + M.absoluteWords(spec, 'b') + ' ' + M.absoluteNote() + (M.bothWords(spec) ? ' ' + M.bothWords(spec) : ''));
    if (equal) {
      Q('Compare the opportunity costs in the two countries. Does either country have the comparative advantage in either good? Explain.', 3,
        M.comparativeWords(spec, 'a') + ' ' + M.comparativeWords(spec, 'b'));
      Q('Would specialization and trade give either country more than it has with no trade? Explain.', 3,
        M.noGainWords(spec));
    } else {
      var E = rg.exporter;
      Q('Which country has the comparative advantage in ' + A.short + '? In ' + B.short + '? Use the opportunity costs to explain. Can one country have it in both goods?', 4,
        M.comparativeWords(spec, 'a') + ' ' + M.comparativeWords(spec, 'b') + ' A country can have the absolute advantage in both goods but never the comparative advantage in both, because the cost of one good is the reciprocal of the cost of the other.');
      Q('Each country now makes only the good it has the comparative advantage in. How much of each good does each country make? Mark each point on its graph.', 2,
        M.specializeWords(spec, 0) + ' ' + M.specializeWords(spec, 1) + (M.largerWarning(spec) ? ' ' + M.worldLossWords(spec) : ''));
      var lotText = trade.lots === 1 ? 'once' : trade.lots + ' times';
      Q('The countries trade at this rate: ' + M.rateWords(spec, trade.rate) + '. They make that trade ' + lotText + '. How much does ' + nm(spec, E) + ' sell, and how much does it get? How much of each good does each country have afterwards? Mark each new point on its graph.', 4,
        M.tradeWords(spec, res) + ' ' + M.worldWords(spec, res));
      Q('Is each country’s new point inside, on or outside its own frontier? What does that tell you?', 3,
        [0, 1].map(function (i) {
          var s = res.side[i];
          return poss(nm(spec, i)) + ' point is ' + (s === 'outside' ? 'outside' : s === 'on' ? 'on' : 'inside') + ' its own frontier' + (s === 'outside' ? ': it has a combination it could not make on its own.' : '.');
        }).join(' '));
      Q('Compare each country with its no-trade point. Is each country better off? How do you know?', 3,
        [0, 1].map(function (i) { return betterOff(spec, res, i); }).join(' ') + (M.largerWarning(spec) ? ' ' + M.worldLossWords(spec) : ''));
      var lr = lowRate(spec), chk = M.checkRate(spec, lr);
      Q('Would ' + nm(spec, E) + ' agree to trade at ' + M.rateWords(spec, lr) + '? Use opportunity cost to explain.', 3,
        'No. ' + chk.words.replace(/^Not allowed: /, '') + ' ' + M.rangeWords(spec));
    }
    Q('Name one thing this model leaves out.', 2, M.limitsWords());

    var pointRows = [0, 1].map(function (i) {
      var s = M.startPoint(spec.countries[i]);
      var row = [nm(spec, i), 'Frontier ends: (' + mo[i].a + ', 0) and (0, ' + mo[i].b + ')', 'No trade: (' + M.fmt(s.a) + ', ' + M.fmt(s.b) + ')'];
      if (res) {
        row.push('Specialized: (' + M.fmt(res.special[i].a) + ', ' + M.fmt(res.special[i].b) + ')');
        row.push('After trade: (' + M.fmt(res.after[i].a) + ', ' + M.fmt(res.after[i].b) + ')');
      }
      return row;
    });

    return {
      tradeNote: trade && !trade.fromBoard ? 'The trade on this sheet is the page\u2019s own example, because the amount on the board was 0 or not allowed.' : '',
      equal: equal, title: 'Trade and Opportunity Cost', countries: [n0, n1], goods: [A.short, B.short],
      intro: n0 + ' and ' + n1 + ' are made-up countries. Each makes ' + A.short + ' and ' + B.short + '. A worker can make one good or the other, and the numbers below are what one worker makes.',
      table: table, graphs: graphs, shared: sc.shared, scaleNote: sc.note || 'Both graphs use the same scale.',
      questions: q, key: { answers: k, tableRows: table.rows.map(function (r) { return r.given.concat(r.key); }), points: pointRows,
        numberRule: 'Numbers are whole when whole, a decimal when it is exact in two places, otherwise a fraction.',
        trade: trade ? { rate: trade.rate, lots: trade.lots } : null }
    };
  }

  root.PpfSheet = { build: build, pickTrade: pickTrade, lowRate: lowRate };
  if (typeof module !== 'undefined' && module.exports) module.exports = root.PpfSheet;
})(typeof window !== 'undefined' ? window : (typeof globalThis !== 'undefined' ? globalThis : this));
