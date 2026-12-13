/* cedg-claims.js — sentence suggestions for 054's "Fact or opinion" sort.
   A plain script that publishes one global, `CedgClaims`, so the page can
   call it and a pure-Node suite can run it.

   suggest(text) splits a pasted article into sentences and gives each one
   hints, never a verdict:
     - "checkable": the sentence holds a number, a date or a proper noun, so
       a student could look it up;
     - "opinion words": it holds one of a fixed list of words that usually
       carry a judgement (should, best, unfair, "I think", ...).
   Each hint names the words that set it off, so the teacher can see why. A
   sentence can have both hints or neither. The tag (Fact, Opinion, Spin) is
   always the teacher's; the page labels every hint "suggestion, you decide".

   cleanPicks() is the shape of what the teacher ticked, as stored on a guide:
   [{ text, tag, article }], at most MAX_PICKS, tag one of TAGS or ''.

   Nothing here touches storage or the page, and nothing here is AI: it is a
   word list and three patterns. */
(function (global) {
  'use strict';

  var MAX_PICKS = 10;
  var TEXT_MAX = 400;
  var MIN_WORDS = 4;
  var TAGS = ['Fact', 'Opinion', 'Spin'];

  /* Words and phrases that usually carry a judgement. Phrases are matched as
     whole words, ignoring case. Kept short on purpose: a hint that fires on
     every sentence teaches nothing. Left out because news uses them for plain
     facts: must and need to (rules), great (Great Lakes), disaster (disaster
     relief), better and worse (reported change), good and bad (good news). */
  var OPINION_WORDS = [
    'should', "shouldn't", 'should not', 'ought to',
    'best', 'worst', 'wrong',
    'unfair', 'unjust', 'wonderful', 'terrible', 'awful', 'horrible', 'amazing',
    'excellent', 'outstanding', 'brilliant', 'fantastic',
    'disastrous', 'shameful', 'disgraceful', 'outrageous', 'ridiculous',
    'shocking', 'pointless', 'useless', 'foolish', 'reckless', 'wasteful',
    'beautiful', 'ugly', 'perfect',
    'deserve', 'deserves',
    'clearly', 'obviously', 'of course', 'sadly', 'hopefully', 'luckily', 'fortunately', 'unfortunately',
    'i think', 'i believe', 'i feel', 'we think', 'we believe', 'we feel', 'in my opinion', 'in our opinion'
  ];

  var MONTHS = ['January', 'February', 'March', 'April', 'June', 'July', 'August',
    'September', 'October', 'November', 'December'];
  var DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
  var NUMBER_WORDS = ['two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten',
    'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen',
    'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety',
    'hundred', 'thousand', 'million', 'billion', 'trillion',
    'dozen', 'percent'];
  /* Capitalised words that are not names wherever they sit in a sentence. */
  var NOT_NAMES = ['I', "I'm", "I've", "I'd", "I'll", 'I’m', 'I’ve', 'I’d', 'I’ll'];
  /* A full stop after one of these does not end a sentence. */
  var ABBREVIATIONS = ['Mr', 'Mrs', 'Ms', 'Dr', 'St', 'Jr', 'Sr', 'Gov', 'Sen', 'Rep', 'Lt', 'Gen', 'Capt',
    'Prof', 'Sgt', 'Supt', 'Dept', 'Mt', 'Ft', 'Ave', 'Rd', 'No', 'Inc', 'Co', 'Corp', 'vs', 'etc', 'Jan', 'Feb', 'Mar', 'Apr', 'Aug',
    'Sept', 'Sep', 'Oct', 'Nov', 'Dec'];

  function escapeRe(s) { return String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }
  var OPINION_RE = new RegExp('(^|[^A-Za-z’\'-])(' + OPINION_WORDS.slice().sort(function (a, b) { return b.length - a.length; })
    .map(function (w) { return escapeRe(w).replace(/'/g, "['’]").replace(/ /g, '\\s+'); }).join('|') + ')(?![A-Za-z’\'-])', 'gi');
  /* Uses of an opinion word that name a fact (a perfect score, a best-selling list,
     a wrong turn, the best record in the league): blanked out before the opinion words are
     looked for, so the hint does not fire on them. A wrong turn, way or road is a fact only
     when it is a real one: followed by on, about, over or with and then a topic ("took the
     wrong road on taxes") it is a judgment, and the hint stays (AI-313). What follows is a
     real one when it names a place, a time or a trip: a road word ("on Main Street", "on the
     I-95 ramp"), a day, a month or a time of day ("on Tuesday night"), a journey ("on the way
     home", "on purpose"), reached after at most a determiner and three capitalised, numbered
     or ordinal words (AI-322). A best record "of" something ("the best record of the year")
     is a judgment about an album. */
  /* Either case, letter by letter: the rule below is matched case-sensitively, since what
     marks a name ("Main Street", "Tuesday") is its capital. */
  function anyCase(words) {
    return words.map(function (w) {
      return escapeRe(w).replace(/[a-z]/g, function (c) { return '[' + c + c.toUpperCase() + ']'; });
    }).join('|');
  }
  var PLACES = anyCase(['road', 'roads', 'highway', 'highways', 'street', 'streets', 'st', 'avenue', 'avenues', 'ave',
    'boulevard', 'blvd', 'drive', 'parkway', 'turnpike', 'pike', 'expressway', 'causeway', 'beltway', 'freeway',
    'freeways', 'interstate', 'bridge', 'bridges', 'tunnel', 'trail', 'trails', 'route', 'routes', 'ramp', 'ramps',
    'exit', 'exits', 'lane', 'lanes', 'path', 'paths', 'track', 'tracks', 'river', 'one-way']) + '|[A-Z]{1,3}-\\d+';
  var WHEN = DAYS.concat(MONTHS, ['May']).join('|') + '|' + anyCase(['night', 'nights', 'morning', 'mornings',
    'afternoon', 'evening', 'weekend', 'day', 'days', 'date', 'holiday', 'tonight', 'today', 'yesterday']);
  var TRIP = anyCase(['way', 'trip', 'drive', 'ride', 'journey', 'commute', 'walk', 'flight', 'run', 'purpose',
    'foot', 'bike', 'map']) + '|GPS';
  /* What follows "on" when the wrong way is a real one: at most a determiner and three
     capitalised, numbered or ordinal words, then a place, a time or a trip. */
  var FACT_OBJECT = '(?:(?:the|a|an|this|that|its|his|her|their|our|my|your|last|next|every)\\s+)?' +
    '(?:(?:[A-Z][A-Za-z.’\'-]*|\\d[\\dA-Za-z]*|first|second|third|same|wrong|busy)\\s+){0,3}' +
    '(?:' + PLACES + '|' + WHEN + '|' + TRIP + ')(?![A-Za-z])';
  var FIGURATIVE = '\\s+(?:on|about|over|with|toward|towards)\\s+(?!' + FACT_OBJECT + ')';
  /* A wrong turn, way, road, path or direction that is a real one. */
  var WRONG_WAY_RE = new RegExp('(^|[^A-Za-z’\'-])(?:[Ww]rong\\s+(?:' + anyCase(['turns', 'turn', 'way', 'road', 'path', 'direction']) +
    ')(?!' + FIGURATIVE + '))(?![A-Za-z’\'-])', 'g');
  var FACTUAL_RE = new RegExp('(^|[^A-Za-z’\'-])(?:' + [
    'perfect\\s+(?:scores?|games?|attendance|records?|seasons?|brackets?|squares?|cubes?)',
    'best\\s+sellers?', 'best\\s+selling',
    'best\\s+(?:picture|actor|actress|director|friends?|buy|of\\s+(?:three|five|seven))',
    'best\\s+(?:win-loss\\s+|winning\\s+)?records?(?!\\s+of(?![A-Za-z]))', 'best\\s+finish(?:es)?',
    'personal\\s+best', 'worst\\s+case', 'best\\s+case',
    'wrong\\s+(?:numbers?|address|door|answers?|place)',
    '(?:go|goes|going|went|gone)\\s+wrong'
  ].join('|') + ')(?![A-Za-z’\'-])', 'gi');

  var MONTH_RE = new RegExp('\\b(' + MONTHS.join('|') + ')\\b|\\bMay(?=\\s+\\d)|\\b(?:in|on|since|until|by|last|next|this)\\s+(May)\\b', 'g');
  var DAY_RE = new RegExp('\\b(' + DAYS.join('|') + ')\\b', 'g');
  var NUMBER_RE = new RegExp('\\d[\\d,.]*%?|\\b(' + NUMBER_WORDS.join('|') + ')\\b', 'gi');

  function clean(s) { return String(s == null ? '' : s).replace(/\s+/g, ' ').trim(); }

  /** Sentences, with their closing punctuation kept (a projected sentence
      that has lost its question mark reads differently). A full stop after a
      title, a single initial or a short abbreviation does not end one. */
  function sentences(text) {
    var src = String(text == null ? '' : text).replace(/\r\n?/g, '\n');
    var out = [];
    src.split(/\n\s*\n/).forEach(function (para) {
      var p = clean(para);
      var start = 0;
      var re = /[.!?]+["”’')\]]*(?=\s|$)/g, m;
      while ((m = re.exec(p))) {
        var end = m.index + m[0].length;
        var before = p.slice(start, m.index);
        var last = (before.match(/([A-Za-z]+)$/) || [])[1] || '';
        var isAbbrev = m[0] === '.' && (ABBREVIATIONS.indexOf(last) !== -1 || /^[A-Z]$/.test(last) ||
          /(^|\s)([A-Za-z]\.)+[A-Za-z]$/.test(before));
        var next = p.slice(end).trim();
        if (isAbbrev || (next && /^[a-z]/.test(next))) continue;
        var s = p.slice(start, end).trim();
        if (s) out.push(s);
        start = end;
      }
      var tail = p.slice(start).trim();
      if (tail) out.push(tail);
    });
    return out;
  }

  function uniq(list) {
    var seen = {}, out = [];
    list.forEach(function (x) { var k = x.toLowerCase(); if (!seen[k]) { seen[k] = 1; out.push(x); } });
    return out;
  }

  function collect(re, s, group) {
    var out = [], m;
    re.lastIndex = 0;
    while ((m = re.exec(s))) out.push(group === undefined ? m[0] : (m[group] || m[0]));
    return out;
  }

  /** Capitalised words that are not the first word of the sentence (nor the
      first word after an opening quote or a colon), joined into runs, so
      "Fifth Street" is one name. */
  function properNouns(s) {
    var words = s.split(/\s+/);
    var out = [], run = [];
    function flush() { if (run.length) out.push(run.join(' ')); run = []; }
    for (var i = 0; i < words.length; i++) {
      var raw = words[i];
      var w = raw.replace(/^[^A-Za-z0-9]+|[^A-Za-z0-9’']+$/g, '').replace(/['’]s$/, '');
      var opensQuote = /^["“‘(]/.test(raw);
      var afterBreak = i === 0 || /[:;"“]$/.test(words[i - 1]) || opensQuote;
      var cap = /^[A-Z][A-Za-z’'-]*$/.test(w) && NOT_NAMES.indexOf(w) === -1;
      if (cap && !afterBreak) run.push(w); else flush();
      if (/[,.;:!?)"”]$/.test(raw)) flush();
    }
    flush();
    return uniq(out);
  }

  /** The hints for one sentence: [{ kind: 'checkable' | 'opinion', words: [...] }]. */
  function hintsFor(sentence) {
    var s = String(sentence == null ? '' : sentence);
    var hints = [];
    var dates = collect(MONTH_RE, s).map(function (x) { return x.replace(/^(in|on|since|until|by|last|next|this)\s+/, ''); })
      .concat(collect(DAY_RE, s));
    var numbers = collect(NUMBER_RE, s).map(function (x) { return x.replace(/[,.]$/, ''); });
    var names = properNouns(s).filter(function (n) { return dates.indexOf(n) === -1; });
    var checkable = uniq(numbers.concat(dates, names));
    if (checkable.length) hints.push({ kind: 'checkable', words: checkable });
    var plain = s.replace(FACTUAL_RE, function (m, pre) { return pre + ' '; })
      .replace(WRONG_WAY_RE, function (m, pre) { return pre + ' '; });
    var opinion = uniq(collect(OPINION_RE, plain, 2).map(function (x) { return x.replace(/\s+/g, ' '); }));
    if (opinion.length) hints.push({ kind: 'opinion', words: opinion });
    return hints;
  }

  /** Every sentence of at least MIN_WORDS words, in article order, with its hints. */
  function suggest(text) {
    var seen = {};
    return sentences(text).filter(function (s) {
      var k = s.toLowerCase();
      if (seen[k] || s.split(/\s+/).length < MIN_WORDS) return false;
      seen[k] = 1;
      return true;
    }).map(function (s) {
      var t = s.slice(0, TEXT_MAX);
      return { text: t, hints: hintsFor(t) };
    });
  }

  /** What a guide stores for the sort: plain text, a tag the teacher chose
      (or ''), which article; blanks and repeats go, capped at MAX_PICKS. */
  function cleanPicks(list) {
    var seen = {}, out = [];
    (Array.isArray(list) ? list : []).forEach(function (p) {
      if (!p || typeof p !== 'object' || typeof p.text !== 'string') return;
      var t = clean(p.text).slice(0, TEXT_MAX);
      if (!t || seen[t] || out.length >= MAX_PICKS) return;
      seen[t] = 1;
      out.push({ text: t, tag: TAGS.indexOf(p.tag) !== -1 ? p.tag : '', article: p.article === 'B' ? 'B' : 'A' });
    });
    return out;
  }

  global.CedgClaims = {
    MAX_PICKS: MAX_PICKS, TEXT_MAX: TEXT_MAX, MIN_WORDS: MIN_WORDS, TAGS: TAGS.slice(),
    OPINION_WORDS: OPINION_WORDS.slice(),
    sentences: sentences, hintsFor: hintsFor, suggest: suggest, cleanPicks: cleanPicks
  };
})(typeof globalThis !== 'undefined' ? globalThis : this);
