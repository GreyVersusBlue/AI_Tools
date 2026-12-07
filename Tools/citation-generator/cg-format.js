/* cg-format.js: the formatting of 082 Citation Generator, as CgFormat (Improvement list E14,
   session 1). Pure: no DOM, no storage. A classic script; the page loads it before its own.

   Moved out of the page's inline script byte for byte (test/golden-old.json is what the page's
   own formatters returned before the move, recorded by test/_record-golden.mjs; npm run
   test:citation-format holds this file to it).

     CgFormat.TYPES, TYPE_ORDER          the source types and the form's fields for each
     CgFormat.format(style, type, f)     one reference-list entry as HTML (<i> and escaped text)
     CgFormat.formatMLA/APA/Chicago      the same, per style
     CgFormat.headingFor(style)          Works Cited / References / Bibliography
     CgFormat.sortKeyFor(f)              the alphabetizing key
     CgFormat.parseAuthor(str)           "Last, First" -> person; no comma -> organization
     CgFormat.esc, escAttr, stripHtml    the escaping helpers the page shares

   A source is { id, type, fields }; fields are strings, author is ONE author ("Last, First" or an
   organization; multiple authors are not supported and the page says so). */
(function (root) {
  'use strict';

  /* A field put into the HTML without passing through esc() in the old code (dates, years, a
     Chicago volume, a joined publisher); kept raw here so the move is byte for byte. */
  function r(x) { return x ? String(x) : ''; }

  var MONTHS = [
    {n:1,full:'January',abbr:'Jan.'},{n:2,full:'February',abbr:'Feb.'},{n:3,full:'March',abbr:'Mar.'},
    {n:4,full:'April',abbr:'Apr.'},{n:5,full:'May',abbr:'May'},{n:6,full:'June',abbr:'June'},
    {n:7,full:'July',abbr:'July'},{n:8,full:'August',abbr:'Aug.'},{n:9,full:'September',abbr:'Sep.'},
    {n:10,full:'October',abbr:'Oct.'},{n:11,full:'November',abbr:'Nov.'},{n:12,full:'December',abbr:'Dec.'}
  ];

  function findMonth(v) {
    if (!v) return null;
    var s = String(v).trim().toLowerCase();
    if (!s) return null;
    var asNum = parseInt(s, 10);
    for (var i = 0; i < MONTHS.length; i++) {
      var m = MONTHS[i];
      if (asNum === m.n) return m;
      if (m.full.toLowerCase() === s) return m;
      if (m.abbr.toLowerCase().replace('.', '') === s.replace('.', '')) return m;
      if (s.length >= 3 && m.full.toLowerCase().indexOf(s) === 0) return m;
    }
    return null;
  }
  function monthAbbr(v) { var m = findMonth(v); return m ? m.abbr : (v || ''); }
  function monthFull(v) { var m = findMonth(v); return m ? m.full : (v || ''); }

  /* esc() was the page's `div.textContent = s; return div.innerHTML`, which is what a browser
     serializes a text node as: & < > and the no-break space escaped, quotes left alone. This is
     that, without a DOM, so the module runs in Node too (golden-old.json pins the equivalence). */
  function esc(s) {
    return (s == null ? '' : String(s)).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/\u00a0/g, '&nbsp;');
  }
  function escAttr(v) {
    v = v == null ? '' : String(v);
    return v.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }
  function italic(s) { return s ? '<i>' + esc(s) + '</i>' : ''; }
  function quote(s) { return s ? '“' + esc(s) + '”' : ''; }
  function joinComma(arr) {
    var out = [];
    for (var i = 0; i < arr.length; i++) { if (arr[i]) out.push(arr[i]); }
    return out.join(', ');
  }
  function stripHtml(s) { return (s || '').replace(/<[^>]+>/g, '').replace(/&ldquo;|“/g, '"').replace(/&rdquo;|”/g, '"'); }

  function parseAuthor(str) {
    str = (str || '').trim();
    if (!str) return null;
    var idx = str.indexOf(',');
    if (idx > -1) return { org: false, last: str.slice(0, idx).trim(), first: str.slice(idx + 1).trim() };
    return { org: true, name: str };
  }
  function initialsOf(first) {
    if (!first) return '';
    var words = first.trim().split(/\s+/), out = [];
    for (var i = 0; i < words.length; i++) {
      var w = words[i].replace(/\./g, '');
      if (w) out.push(w.charAt(0).toUpperCase() + '.');
    }
    return out.join(' ');
  }
  function authorMLA(str) {
    var a = parseAuthor(str);
    if (!a) return '';
    return a.org ? (esc(a.name) + '.') : (esc(a.last) + ', ' + esc(a.first) + '.');
  }
  function authorChicago(str) { return authorMLA(str); }
  function authorAPA(str) {
    var a = parseAuthor(str);
    if (!a) return '';
    return a.org ? (esc(a.name) + '.') : (esc(a.last) + ', ' + initialsOf(a.first) + '.');
  }
  function stripArticle(t) { return (t || '').replace(/^(a|an|the)\s+/i, ''); }
  function sortKeyFor(f) {
    var a = parseAuthor(f.author);
    if (a) return (a.org ? a.name : a.last).toLowerCase();
    return stripArticle(f.title || f.container || '').toLowerCase();
  }

  function mlaDate(f) {
    var parts = [];
    if (f.pubDay) parts.push(r(f.pubDay));
    if (f.pubMonth) parts.push(r(monthAbbr(f.pubMonth)));
    if (f.pubYear) parts.push(r(f.pubYear));
    return parts.join(' ');
  }
  function mlaAccessDate(f) {
    var parts = [];
    if (f.accessDay) parts.push(r(f.accessDay));
    if (f.accessMonth) parts.push(r(monthAbbr(f.accessMonth)));
    if (f.accessYear) parts.push(r(f.accessYear));
    return parts.join(' ');
  }
  function mlaUpdatedDate(f) {
    var parts = [];
    if (f.updatedDay) parts.push(r(f.updatedDay));
    if (f.updatedMonth) parts.push(r(monthAbbr(f.updatedMonth)));
    if (f.updatedYear) parts.push(r(f.updatedYear));
    return parts.join(' ');
  }
  function chicagoDate(f) {
    var mm = f.pubMonth ? monthFull(f.pubMonth) : '';
    var head = [mm, f.pubDay].join(' ').trim();
    return r((head ? head + ', ' : '') + (f.pubYear || ''));
  }
  function chicagoUpdatedDate(f) {
    var mm = f.updatedMonth ? monthFull(f.updatedMonth) : '';
    var head = [mm, f.updatedDay].join(' ').trim();
    return r((head ? head + ', ' : '') + (f.updatedYear || ''));
  }
  function apaDateParen(f) {
    if (!f.pubYear) return '';
    var mm = f.pubMonth ? monthFull(f.pubMonth) : '';
    var tail = [mm, f.pubDay].join(' ').trim();
    return '(' + r(f.pubYear + (tail ? ', ' + tail : '')) + ').';
  }
  function apaUpdatedParen(f) {
    if (!f.updatedYear) return '(n.d.).';
    var mm = f.updatedMonth ? monthFull(f.updatedMonth) : '';
    var tail = [mm, f.updatedDay].join(' ').trim();
    return '(' + r(f.updatedYear + (tail ? ', ' + tail : '')) + ').';
  }
  function apaInlineDate(f) {
    var mm = f.pubMonth ? monthFull(f.pubMonth) : '';
    var tail = [mm, f.pubDay].join(' ').trim();
    return r((tail ? tail : '') + (f.pubYear ? (tail ? ', ' : '') + f.pubYear : ''));
  }
  function yearOnlyAPA(y) { return y ? '(' + esc(y) + ').' : ''; }

  var TYPES = {
    book: { label: 'Book', fields: [
      {k:'author', label:'Author', ph:'Last, First (or organization)'},
      {k:'title', label:'Book title', ph:'The Giver'},
      {k:'publisher', label:'Publisher', ph:'HMH'},
      {k:'city', label:'City of publication (Chicago only, optional)', ph:'Boston'},
      {k:'year', label:'Year published', ph:'1993'}
    ]},
    bookChapter: { label: 'Book Chapter / Essay in a Collection', fields: [
      {k:'author', label:'Chapter author', ph:'Last, First'},
      {k:'title', label:'Chapter/essay title', ph:'The Roaring Twenties'},
      {k:'container', label:'Book title', ph:'An American History Reader'},
      {k:'editors', label:'Editor(s), optional', ph:'Last, First'},
      {k:'publisher', label:'Publisher', ph:''},
      {k:'city', label:'City of publication (Chicago only, optional)', ph:''},
      {k:'year', label:'Year', ph:''},
      {k:'pages', label:'Pages', ph:'45-60'}
    ]},
    magazine: { label: 'Magazine Article', fields: [
      {k:'author', label:'Author', ph:'Last, First'},
      {k:'title', label:'Article title', ph:''},
      {k:'container', label:'Magazine name', ph:'Time'},
      {k:'pub', label:'Publication date', kind:'date'},
      {k:'pages', label:'Pages, optional', ph:'22-25'},
      {k:'url', label:'URL, optional', ph:''}
    ]},
    newspaper: { label: 'Newspaper Article', fields: [
      {k:'author', label:'Author', ph:'Last, First'},
      {k:'title', label:'Article title', ph:''},
      {k:'container', label:'Newspaper name', ph:'The New York Times'},
      {k:'pub', label:'Publication date', kind:'date'},
      {k:'pages', label:'Pages, optional', ph:''},
      {k:'url', label:'URL, optional', ph:''}
    ]},
    journal: { label: 'Journal Article', fields: [
      {k:'author', label:'Author', ph:'Last, First'},
      {k:'title', label:'Article title', ph:''},
      {k:'container', label:'Journal name', ph:''},
      {k:'volume', label:'Volume', ph:'12'},
      {k:'issue', label:'Issue', ph:'3'},
      {k:'year', label:'Year', ph:''},
      {k:'pages', label:'Pages', ph:'110-125'},
      {k:'url', label:'URL, optional', ph:''}
    ]},
    website: { label: 'Website', fields: [
      {k:'author', label:'Author (org name if no individual author)', ph:''},
      {k:'title', label:'Page title', ph:''},
      {k:'container', label:'Website name', ph:''},
      {k:'publisher', label:'Publisher/sponsor, if different, optional', ph:''},
      {k:'pub', label:'Date published, optional', kind:'date'},
      {k:'url', label:'URL', ph:'https://'},
      {k:'access', label:'Date you accessed it', kind:'date'}
    ]},
    wikipedia: { label: 'Wikipedia Article', fields: [
      {k:'title', label:'Article title', ph:''},
      {k:'updated', label:'Date page last edited', kind:'date'},
      {k:'url', label:'URL', ph:'https://en.wikipedia.org/...'},
      {k:'access', label:'Date you accessed it', kind:'date'}
    ]},
    encyclopedia: { label: 'Encyclopedia Article', fields: [
      {k:'author', label:'Author, optional', ph:''},
      {k:'title', label:'Entry title', ph:''},
      {k:'container', label:'Encyclopedia name', ph:'Encyclopaedia Britannica'},
      {k:'edition', label:'Edition, optional', ph:'15th'},
      {k:'year', label:'Year', ph:''},
      {k:'url', label:'URL, optional', ph:''}
    ]},
    video: { label: 'Online Video / YouTube', fields: [
      {k:'author', label:'Uploaded by / channel name', ph:''},
      {k:'title', label:'Video title', ph:''},
      {k:'container', label:'Platform', ph:'YouTube'},
      {k:'pub', label:'Date posted', kind:'date'},
      {k:'url', label:'URL', ph:'https://'}
    ]},
    interview: { label: 'Interview', fields: [
      {k:'author', label:'Person interviewed (Last, First)', ph:''},
      {k:'interviewer', label:'Interviewer, leave blank if you conducted it', ph:''},
      {k:'pub', label:'Date of interview', kind:'date'}
    ]},
    image: { label: 'Image / Photograph', fields: [
      {k:'author', label:'Artist / creator', ph:''},
      {k:'title', label:'Title of work', ph:''},
      {k:'institution', label:'Museum / collection', ph:''},
      {k:'city', label:'City, optional', ph:''},
      {k:'year', label:'Year', ph:''},
      {k:'url', label:'URL, if viewed online, optional', ph:''}
    ]},
    govdoc: { label: 'Government / Court Document', fields: [
      {k:'author', label:'Government body / agency', ph:''},
      {k:'title', label:'Document title', ph:''},
      {k:'publisher', label:'Publisher (agency or GPO)', ph:''},
      {k:'city', label:'City, optional', ph:''},
      {k:'year', label:'Year', ph:''},
      {k:'url', label:'URL, optional', ph:''}
    ]}
  };
  var TYPE_ORDER = ['book','bookChapter','magazine','newspaper','journal','website','wikipedia','encyclopedia','video','interview','image','govdoc'];

  function formatMLA(type, f) {
    var A = authorMLA(f.author), out = [];
    function add(x) { if (x && x.replace(/[.\s]/g,'')) out.push(x); }
    switch (type) {
      case 'book':
        add(A); add(italic(f.title) + '.'); add(joinComma([r(f.publisher), r(f.year)]) + '.');
        break;
      case 'bookChapter':
        add(A); add(quote(f.title) + '.'); add(italic(f.container) + (f.editors ? ', edited by ' + esc(f.editors) : '') + ',');
        add(joinComma([r(f.publisher), r(f.year)]) + (f.pages ? ', pp. ' + esc(f.pages) : '') + '.');
        break;
      case 'magazine':
      case 'newspaper':
        add(A); add(quote(f.title) + '.'); add(italic(f.container) + ',');
        add(mlaDate(f) + (f.pages ? ', pp. ' + esc(f.pages) : '') + '.');
        if (f.url) add(esc(f.url) + '.');
        break;
      case 'journal':
        add(A); add(quote(f.title) + '.'); add(italic(f.container) + ',');
        var vi = [];
        if (f.volume) vi.push('vol. ' + esc(f.volume));
        if (f.issue) vi.push('no. ' + esc(f.issue));
        add((vi.length ? vi.join(', ') + ', ' : '') + r(f.year) + (f.pages ? ', pp. ' + esc(f.pages) : '') + '.');
        if (f.url) add(esc(f.url) + '.');
        break;
      case 'website':
        add(A); add(quote(f.title) + '.'); add(italic(f.container) + ',');
        add((f.publisher ? esc(f.publisher) + ', ' : '') + mlaDate(f) + ',');
        add(esc(f.url) + '.');
        if (f.accessYear) add('Accessed ' + mlaAccessDate(f) + '.');
        break;
      case 'wikipedia':
        add(quote(f.title) + '.'); add(italic('Wikipedia') + ', Wikimedia Foundation,');
        add((f.updatedYear ? mlaUpdatedDate(f) + ', ' : '') + esc(f.url) + '.');
        if (f.accessYear) add('Accessed ' + mlaAccessDate(f) + '.');
        break;
      case 'encyclopedia':
        add(A); add(quote(f.title) + '.');
        add(italic(f.container) + (f.edition ? ', ' + esc(f.edition) + ' ed.,' : ',') + ' ' + r(f.year) + '.');
        if (f.url) add(esc(f.url) + '.');
        break;
      case 'video':
        add(quote(f.title) + '.'); add(italic(f.container || 'YouTube') + ', uploaded by ' + esc(f.author || 'Unknown') + ',');
        add(mlaDate(f) + ', ' + esc(f.url) + '.');
        break;
      case 'interview':
        add(A); add((f.interviewer ? 'Interview by ' + esc(f.interviewer) : 'Personal interview') + '.');
        add(mlaDate(f) + '.');
        break;
      case 'image':
        add(A); add(italic(f.title) + '.');
        add(r(f.year) + ',' + (f.institution ? ' ' + esc(f.institution) + ',' : '') + (f.city ? ' ' + esc(f.city) + '.' : '.'));
        if (f.url) add(esc(f.url) + '.');
        break;
      case 'govdoc':
        add(A); add(italic(f.title) + '.'); add(joinComma([r(f.publisher), r(f.year)]) + '.');
        if (f.url) add(esc(f.url) + '.');
        break;
    }
    return out.join(' ').replace(/\s+/g, ' ').trim();
  }

  function formatAPA(type, f) {
    var A = authorAPA(f.author), out = [];
    function add(x) { if (x && x.replace(/[.\s]/g,'')) out.push(x); }
    switch (type) {
      case 'book':
        add(A); add(yearOnlyAPA(f.year)); add(esc(f.title) + '.'); add((f.publisher ? esc(f.publisher) + '.' : ''));
        break;
      case 'bookChapter':
        add(A); add(yearOnlyAPA(f.year)); add(esc(f.title) + '.');
        add('In ' + (f.editors ? esc(f.editors) + ' (Ed.), ' : '') + italic(f.container) + (f.pages ? ' (pp. ' + esc(f.pages) + ')' : '') + '.');
        add(f.publisher ? esc(f.publisher) + '.' : '');
        break;
      case 'magazine':
      case 'newspaper':
        add(A); add(apaDateParen(f)); add(esc(f.title) + '.');
        add(italic(f.container) + (f.pages ? ', ' + esc(f.pages) : '') + '.');
        if (f.url) add(esc(f.url));
        break;
      case 'journal':
        add(A); add(yearOnlyAPA(f.year)); add(esc(f.title) + '.');
        add(italic(f.container) + (f.volume ? ', ' + italic(f.volume) : '') + (f.issue ? '(' + esc(f.issue) + ')' : '') + (f.pages ? ', ' + esc(f.pages) : '') + '.');
        if (f.url) add(esc(f.url));
        break;
      case 'website':
        add(A || (f.container ? esc(f.container) + '.' : ''));
        add(apaDateParen(f)); add(esc(f.title) + '.');
        add(f.container ? italic(f.container) + '.' : '');
        if (f.url) add(esc(f.url));
        break;
      case 'wikipedia':
        add('Wikipedia.'); add(apaUpdatedParen(f)); add(esc(f.title) + '.'); add('In ' + italic('Wikipedia') + '.');
        if (f.url) add(esc(f.url));
        break;
      case 'encyclopedia':
        add(A || (f.container ? esc(f.container) + '.' : ''));
        add(yearOnlyAPA(f.year)); add(esc(f.title) + '.');
        add('In ' + italic(f.container) + (f.edition ? ' (' + esc(f.edition) + ' ed.)' : '') + '.');
        if (f.url) add(esc(f.url));
        break;
      case 'video':
        add(esc(f.author || 'Unknown') + '.'); add(apaDateParen(f));
        add(esc(f.title) + ' [Video].'); add(r(f.container || 'YouTube') + '.');
        if (f.url) add(esc(f.url));
        break;
      case 'interview':
        var who = parseAuthor(f.author);
        add('Personal communications like interviews are not part of an APA reference list &mdash; cite them in-text only, e.g. (' + esc(who ? (who.org ? who.name : who.last) : 'Name') + ', personal communication, ' + apaInlineDate(f) + ').');
        break;
      case 'image':
        add(A); add(yearOnlyAPA(f.year)); add(esc(f.title) + ' [Image].'); add(f.institution ? esc(f.institution) + '.' : '');
        if (f.url) add(esc(f.url));
        break;
      case 'govdoc':
        add(A); add(yearOnlyAPA(f.year)); add(italic(f.title) + '.'); add(f.publisher ? esc(f.publisher) + '.' : '');
        if (f.url) add(esc(f.url));
        break;
    }
    return out.join(' ').replace(/\s+/g, ' ').trim();
  }

  function formatChicago(type, f) {
    var A = authorChicago(f.author), out = [];
    function add(x) { if (x && x.replace(/[.\s]/g,'')) out.push(x); }
    var place;
    switch (type) {
      case 'book':
        add(A); add(italic(f.title) + '.');
        place = f.city ? esc(f.city) + ': ' : '';
        add(place + (f.publisher ? esc(f.publisher) : '') + ', ' + r(f.year) + '.');
        break;
      case 'bookChapter':
        add(A); add(quote(f.title) + '.');
        add('In ' + italic(f.container) + (f.editors ? ', edited by ' + esc(f.editors) : '') + (f.pages ? ', ' + esc(f.pages) : '') + '.');
        place = f.city ? esc(f.city) + ': ' : '';
        add(place + (f.publisher ? esc(f.publisher) : '') + ', ' + r(f.year) + '.');
        break;
      case 'magazine':
      case 'newspaper':
        add(A); add(quote(f.title) + '.'); add(italic(f.container) + ', ' + chicagoDate(f) + '.');
        if (f.url) add(esc(f.url) + '.');
        break;
      case 'journal':
        add(A); add(quote(f.title) + '.');
        add(italic(f.container) + ' ' + r(f.volume) + (f.issue ? ', no. ' + esc(f.issue) : '') + ' (' + r(f.year) + ')' + (f.pages ? ': ' + esc(f.pages) : '') + '.');
        if (f.url) add(esc(f.url) + '.');
        break;
      case 'website':
        add(A); add(quote(f.title) + '.');
        add(italic(f.container) + '.' + (f.publisher ? ' ' + esc(f.publisher) + ',' : '') + ' ' + chicagoDate(f) + '.');
        add(esc(f.url) + '.');
        break;
      case 'wikipedia':
        add(quote(f.title) + '.'); add(italic('Wikipedia') + '.');
        add('Last modified ' + chicagoUpdatedDate(f) + '.');
        add(esc(f.url) + '.');
        break;
      case 'encyclopedia':
        add(A); add(quote(f.title) + '.');
        add(italic(f.container) + (f.edition ? ', ' + esc(f.edition) + ' ed.' : '') + ', ' + r(f.year) + '.');
        if (f.url) add(esc(f.url) + '.');
        break;
      case 'video':
        add(quote(f.title) + '.'); add('YouTube video.');
        add('Posted by ' + esc(f.author || 'Unknown') + ', ' + chicagoDate(f) + '.');
        add(esc(f.url) + '.');
        break;
      case 'interview':
        add(A); add('Interview' + (f.interviewer ? ' by ' + esc(f.interviewer) : '') + '.');
        add(chicagoDate(f) + '.');
        break;
      case 'image':
        add(A); add(italic(f.title) + '.'); add(r(f.year) + '.');
        add((f.institution ? esc(f.institution) : '') + (f.city ? ', ' + esc(f.city) : '') + '.');
        if (f.url) add(esc(f.url) + '.');
        break;
      case 'govdoc':
        add(A); add(italic(f.title) + '.');
        place = f.city ? esc(f.city) + ': ' : '';
        add(place + (f.publisher ? esc(f.publisher) : '') + ', ' + r(f.year) + '.');
        if (f.url) add(esc(f.url) + '.');
        break;
    }
    return out.join(' ').replace(/\s+/g, ' ').trim();
  }

  function formatCitation(style, type, f) {
    if (style === 'apa') return formatAPA(type, f);
    if (style === 'chicago') return formatChicago(type, f);
    return formatMLA(type, f);
  }
  function headingFor(style) {
    if (style === 'apa') return 'References';
    if (style === 'chicago') return 'Bibliography';
    return 'Works Cited';
  }
  var api = {
    TYPES: TYPES, TYPE_ORDER: TYPE_ORDER, MONTHS: MONTHS,
    format: formatCitation, formatMLA: formatMLA, formatAPA: formatAPA, formatChicago: formatChicago,
    headingFor: headingFor, sortKeyFor: sortKeyFor,
    parseAuthor: parseAuthor, initialsOf: initialsOf, esc: esc, escAttr: escAttr,
    stripHtml: stripHtml
  };
  root.CgFormat = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
