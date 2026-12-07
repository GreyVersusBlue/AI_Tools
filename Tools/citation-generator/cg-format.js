/* cg-format.js: the formatting of 082 Citation Generator, as CgFormat (Improvement list E14,
   session 1). Pure: no DOM, no storage. A classic script; the page loads it before its own.

   Moved out of the page's inline script byte for byte (test/golden-old.json is what the page's
   own formatters returned before the move, recorded by test/_record-golden.mjs; npm run
   test:citation-format holds this file to it). Only one thing differs, on purpose: a date,
   a year, a volume or a publisher that holds & < > or a no-break space used to reach the
   page's innerHTML unescaped, and a share link can carry those fields, so they are escaped like
   every other field now (r() below), as is an APA initial. The visible text is unchanged.

     CgFormat.TYPES, TYPE_ORDER          the source types and the form's fields for each
     CgFormat.format(style, type, f)     one reference-list entry as HTML (<i> and escaped text)
     CgFormat.formatMLA/APA/Chicago      the same, per style
     CgFormat.intext(style, type, f)     the in-text citation; see intext() below
     CgFormat.headingFor(style)          Works Cited / References / Bibliography
     CgFormat.sortKeyFor(f)              the alphabetizing key
     CgFormat.parseAuthor(str)           "Last, First" -> person; no comma -> organization
     CgFormat.toPlain(html)              entry HTML -> clipboard text
     CgFormat.esc, escAttr, stripHtml    the escaping helpers the page shares

   A source is { id, type, fields }; fields are strings, author is ONE author ("Last, First" or an
   organization; multiple authors are not supported and the page says so). fields.intextPage is
   read by intext() only; no reference-list formatter reads it. */
(function (root) {
  'use strict';

  /* A field put into the HTML without passing through esc() on the way in the old code (dates,
     years, a Chicago volume, a joined publisher). Escaped now; see the header. */
  function r(x) { return x ? esc(x) : ''; }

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
    return a.org ? (esc(a.name) + '.') : (esc(a.last) + ', ' + esc(initialsOf(a.first)) + '.');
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
      {k:'year', label:'Year published', ph:'1993'},
      {k:'intextPage', label:'Page for the in-text citation, optional', ph:'45'}
    ]},
    bookChapter: { label: 'Book Chapter / Essay in a Collection', fields: [
      {k:'author', label:'Chapter author', ph:'Last, First'},
      {k:'title', label:'Chapter/essay title', ph:'The Roaring Twenties'},
      {k:'container', label:'Book title', ph:'An American History Reader'},
      {k:'editors', label:'Editor(s), optional', ph:'Last, First'},
      {k:'publisher', label:'Publisher', ph:''},
      {k:'city', label:'City of publication (Chicago only, optional)', ph:''},
      {k:'year', label:'Year', ph:''},
      {k:'pages', label:'Pages', ph:'45-60'},
      {k:'intextPage', label:'Page for the in-text citation, optional', ph:'45'}
    ]},
    magazine: { label: 'Magazine Article', fields: [
      {k:'author', label:'Author', ph:'Last, First'},
      {k:'title', label:'Article title', ph:''},
      {k:'container', label:'Magazine name', ph:'Time'},
      {k:'pub', label:'Publication date', kind:'date'},
      {k:'pages', label:'Pages, optional', ph:'22-25'},
      {k:'url', label:'URL, optional', ph:''},
      {k:'intextPage', label:'Page for the in-text citation, optional', ph:'45'}
    ]},
    newspaper: { label: 'Newspaper Article', fields: [
      {k:'author', label:'Author', ph:'Last, First'},
      {k:'title', label:'Article title', ph:''},
      {k:'container', label:'Newspaper name', ph:'The New York Times'},
      {k:'pub', label:'Publication date', kind:'date'},
      {k:'pages', label:'Pages, optional', ph:''},
      {k:'url', label:'URL, optional', ph:''},
      {k:'intextPage', label:'Page for the in-text citation, optional', ph:'45'}
    ]},
    journal: { label: 'Journal Article', fields: [
      {k:'author', label:'Author', ph:'Last, First'},
      {k:'title', label:'Article title', ph:''},
      {k:'container', label:'Journal name', ph:''},
      {k:'volume', label:'Volume', ph:'12'},
      {k:'issue', label:'Issue', ph:'3'},
      {k:'year', label:'Year', ph:''},
      {k:'pages', label:'Pages', ph:'110-125'},
      {k:'url', label:'URL, optional', ph:''},
      {k:'intextPage', label:'Page for the in-text citation, optional', ph:'45'}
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
      {k:'url', label:'URL, optional', ph:''},
      {k:'intextPage', label:'Page for the in-text citation, optional', ph:'45'}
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
      {k:'url', label:'URL, optional', ph:''},
      {k:'intextPage', label:'Page for the in-text citation, optional', ph:'45'}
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
  /* ---------- in-text citations (E14 session 1) ----------
     intext(style, type, f) -> { label, html, narrative, empty }
       label      what the line is: 'In text' (MLA, APA) or 'First footnote' (Chicago)
       html       the citation, escaped HTML (titles in <i> or curly quotes)
       narrative  APA only: the narrative form ("Rivera (2019)"), else null
       empty      true when there is nothing to cite yet (no author and no title); html then
                  says what to type
     MLA names whatever comes first in the entry this page writes (the author, the organization,
     or the title when the entry starts with it). APA names the author or organization, else the
     title (section 8.14), even where this page's APA entry still puts a site name first.

     MLA 9: (Last 45), (Organization 45), ("Short Title" 45) or (<i>Short Title</i> 45); no "p.".
     APA 7: (Last, 2019, p. 45), (Last, n.d.), narrative Last (2019); no author: the title in
            italics (a work that stands alone) or quotation marks (a part of a larger work).
            An interview is a personal communication: (M. Rivera, personal communication,
            April 12, 2024), cited in the text only.
     Chicago 17 notes and bibliography: the first full note for book, magazine, newspaper,
            journal and website; other types point to the bibliography entry. */

  var NOTE_TYPES = { book: true, magazine: true, newspaper: true, journal: true, website: true };

  // The titles the reference list sets in italics (a whole work) in each style; every other
  // titled type is a part of something larger and goes in quotation marks.
  var MLA_WHOLE = { book: true, image: true, govdoc: true };
  var APA_WHOLE = { book: true, image: true, govdoc: true, video: true, website: true };

  var LONG_TITLE = 5;   // words; a main title longer than this is shortened (shortTitle)
  var PREPS = ['of', 'in', 'on', 'at', 'to', 'for', 'from', 'with', 'by', 'about', 'and', 'or', 'during', 'after', 'before', 'under', 'over', 'between', 'through', 'into'];

  /* The title as an in-text citation names it: the subtitle (after a colon) dropped, and a main
     title of more than LONG_TITLE words cut before the first preposition or conjunction that
     comes after at least three words ("The Impact of Global Warming in North America" -> "The
     Impact of Global Warming"). A long title with no such word is kept whole rather than cut
     mid-phrase. A leading A, An or The is not counted; MLA drops it (its shortened titles begin
     with the word the entry is alphabetized by), APA keeps it. */
  function shortTitle(title, dropArticle) {
    var t = String(title || '').trim();
    var colon = t.indexOf(':');
    if (colon > 0) t = t.slice(0, colon).trim();
    var bare = stripArticle(t);
    var article = t.slice(0, t.length - bare.length);
    var words = bare.split(/\s+/);
    if (words.length > LONG_TITLE) {
      for (var i = 3; i < words.length; i++) {
        if (PREPS.indexOf(words[i].toLowerCase()) > -1) { bare = words.slice(0, i).join(' '); break; }
      }
    }
    return (dropArticle ? '' : article) + bare;
  }

  /* The page number as the teacher typed it, without a "p." or "pp." they may have added; only
     for a type whose form offers the field (a link could carry one for any type). */
  function hasPageField(type) {
    var fs = (TYPES[type] || {}).fields || [];
    for (var i = 0; i < fs.length; i++) { if (fs[i].k === 'intextPage') return true; }
    return false;
  }
  function pageOf(type, f) {
    if (!hasPageField(type)) return '';
    return String(f.intextPage || '').trim().replace(/^(pp?\.|pages?)\s*/i, '').trim();
  }
  /* "March 14, 2022", "September 2021", "2022" (CMOS 9.37: no comma between a month and a year).
     A month typed as "Jun." or "sept" is written out. */
  function noteDate(month, day, year) {
    var m = month ? findMonth(String(month).replace(/\.$/, '')) : null;
    var mm = m ? m.full : String(month || '').trim();
    day = String(day || '').trim(); year = String(year || '').trim();
    var s = mm ? mm + (day ? ' ' + day : '') + (year ? (day ? ', ' : ' ') + year : '') : year;
    return r(s.trim());
  }
  function stripArticleThe(t) { return String(t || '').replace(/^the\s+/i, ''); }
  function tidy(html) { return html == null ? html : html.replace(/\s+/g, ' ').trim(); }
  function isRange(p) { return /[-–—,]/.test(p); }

  function mlaTitleCite(type, title) {
    var t = shortTitle(title, true);
    if (!t) return '';
    return MLA_WHOLE[type] ? '<i>' + esc(t) + '</i>' : '“' + esc(t) + '”';
  }
  function apaTitleCite(type, title, comma) {
    var t = shortTitle(title, false);
    if (!t) return '';
    // In APA a comma after a quoted title goes inside the closing quotation mark.
    return APA_WHOLE[type] ? '<i>' + esc(t) + '</i>' + (comma ? ',' : '') : '“' + esc(t) + (comma ? ',' : '') + '”';
  }

  function nothingYet(label) {
    return { label: label, html: 'Type an author or a title to see it.', narrative: null, empty: true };
  }

  function intextMLA(type, f) {
    var label = 'In text';
    var a = parseAuthor(f.author);
    var lead;
    // Video and Wikipedia entries begin with the title, whoever made them.
    if (type === 'video' || type === 'wikipedia') lead = mlaTitleCite(type, f.title);
    else if (a) lead = esc(a.org ? a.name : a.last);
    else lead = mlaTitleCite(type, f.title);
    if (!lead) return nothingYet(label);
    var page = pageOf(type, f);
    return { label: label, html: '(' + lead + (page ? ' ' + esc(page) : '') + ')', narrative: null, empty: false };
  }

  function apaYear(type, f) {
    var y;
    if (type === 'magazine' || type === 'newspaper' || type === 'website' || type === 'video') y = f.pubYear;
    else if (type === 'wikipedia') y = f.updatedYear;
    else y = f.year;
    y = String(y || '').trim();
    return y ? esc(y) : 'n.d.';
  }

  function intextAPA(type, f) {
    var label = 'In text';
    var a = parseAuthor(f.author);
    if (type === 'interview') {
      if (!a) return nothingYet(label);
      var who = a.org ? esc(a.name) : (initialsOf(a.first) ? esc(initialsOf(a.first)) + ' ' : '') + esc(a.last);
      var when = apaInlineDate(f);
      var pc = 'personal communication' + (when ? ', ' + when : '');
      return { label: label, html: '(' + who + ', ' + pc + ')', narrative: who + ' (' + pc + ')', empty: false };
    }
    /* APA 7 section 8.14: with no author the title stands in the author's place; a site's,
       an encyclopedia's or a platform's name never does, and "Unknown" is never an author.
       (The reference entries this page writes for Wikipedia, an authorless website or
       encyclopedia entry, and a video with no channel do put such a name first; those are
       existing output, left for E14 session 2, and the in-text form follows the manual.) */
    var lead = null;
    if (type !== 'wikipedia' && a) lead = esc(a.org ? a.name : a.last);
    var year = apaYear(type, f);
    var page = pageOf(type, f);
    var pageBit = page ? ', ' + (isRange(page) ? 'pp. ' : 'p. ') + esc(page) : '';
    if (lead) {
      return { label: label, html: '(' + lead + ', ' + year + pageBit + ')',
        narrative: lead + ' (' + year + ')' + (page ? ' … (' + (isRange(page) ? 'pp. ' : 'p. ') + esc(page) + ')' : ''), empty: false };
    }
    var withComma = apaTitleCite(type, f.title, true), bare = apaTitleCite(type, f.title, false);
    if (!bare) return nothingYet(label);
    return { label: label, html: '(' + withComma + ' ' + year + pageBit + ')',
      narrative: bare + ' (' + year + ')' + (page ? ' … (' + (isRange(page) ? 'pp. ' : 'p. ') + esc(page) + ')' : ''), empty: false };
  }

  /* "Maya Rivera" from "Rivera, Maya"; an organization as written. */
  function noteName(a) { return a.org ? esc(a.name) : esc(a.first ? a.first + ' ' + a.last : a.last); }

  function intextChicago(type, f) {
    var label = 'First footnote';
    if (!NOTE_TYPES[type]) {
      return { label: label, html: 'Chicago: see the bibliography entry for this type of source.', narrative: null, empty: false, seeBib: true };
    }
    var a = parseAuthor(f.author);
    var page = pageOf(type, f);
    var parts = [];   // the note's elements, joined by commas
    if (a) parts.push(noteName(a));
    var title = String(f.title || '').trim();
    var body;
    if (type === 'book') {
      var pub = joinComma([r(f.publisher), r(f.year) || 'n.d.']);
      var place = String(f.city || '').trim();
      var facts = (place ? esc(place) + (pub ? ': ' : '') : '') + pub;
      body = (title ? '<i>' + esc(title) + '</i>' : '') + (facts ? (title ? ' ' : '') + '(' + facts + ')' : '');
      if (body) parts.push(body);
      if (page) parts.push(esc(page));
    } else if (type === 'journal') {
      if (title) parts.push('“' + esc(title) + ',”');
      var j = (f.container ? '<i>' + esc(f.container) + '</i>' : '') +
        (f.volume ? ' ' + esc(f.volume) : '') +
        (f.issue ? (f.container || f.volume ? ', ' : '') + 'no. ' + esc(f.issue) : '') +
        ' (' + (f.year ? esc(f.year) : 'n.d.') + ')' +
        (page ? ': ' + esc(page) : '');
      if (j.trim()) parts.push(j.trim());
      if (f.url) parts.push(esc(f.url));
    } else if (type === 'magazine' || type === 'newspaper') {
      if (title) parts.push('“' + esc(title) + ',”');
      // CMOS 14.191: a newspaper's name loses an initial "The" in a note.
      var paper = type === 'newspaper' ? stripArticleThe(f.container) : f.container;
      if (paper) parts.push('<i>' + esc(paper) + '</i>');
      var d = noteDate(f.pubMonth, f.pubDay, f.pubYear);
      if (d) parts.push(d);
      if (page) parts.push(esc(page));
      if (f.url) parts.push(esc(f.url));
    } else { // website: the site's name in roman (CMOS 14.206), then the date or the access date
      if (title) parts.push('“' + esc(title) + ',”');
      if (f.container) parts.push(esc(f.container));
      if (f.publisher) parts.push(esc(f.publisher));
      var wd = f.pubYear ? noteDate(f.pubMonth, f.pubDay, f.pubYear) : '';
      if (wd) parts.push(wd);
      else if (f.accessYear) parts.push('accessed ' + noteDate(f.accessMonth, f.accessDay, f.accessYear));
      if (f.url) parts.push(esc(f.url));
    }
    if (!parts.length || (!a && !title)) return nothingYet(label);
    // A quoted title already ends in its comma (inside the closing quotation mark).
    var text = '';
    for (var i = 0; i < parts.length; i++) {
      if (i > 0) text += /,”$/.test(parts[i - 1]) ? ' ' : ', ';
      text += parts[i];
    }
    text = text.replace(/,”$/, '.”');
    if (!/[.”]$/.test(text)) text += '.';
    return { label: label, html: '1. ' + text, narrative: null, empty: false };
  }

  function intext(style, type, f) {
    f = f || {};
    var out = style === 'apa' ? intextAPA(type, f) : style === 'chicago' ? intextChicago(type, f) : intextMLA(type, f);
    out.html = tidy(out.html);
    out.narrative = tidy(out.narrative);
    return out;
  }

  /* Entry HTML as text for the clipboard: tags dropped, the curly quotes straightened (as the
     page always copied), and the four entities esc() writes turned back into characters, which
     the page used to leave in the copied text as "&amp;". */
  function toPlain(html) {
    return stripHtml(html).replace(/&nbsp;/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&mdash;/g, '—').replace(/&amp;/g, '&');
  }

  var api = {
    TYPES: TYPES, TYPE_ORDER: TYPE_ORDER, MONTHS: MONTHS,
    format: formatCitation, formatMLA: formatMLA, formatAPA: formatAPA, formatChicago: formatChicago,
    intext: intext, shortTitle: shortTitle, headingFor: headingFor, sortKeyFor: sortKeyFor,
    parseAuthor: parseAuthor, initialsOf: initialsOf, esc: esc, escAttr: escAttr,
    stripHtml: stripHtml, toPlain: toPlain, NOTE_TYPES: NOTE_TYPES
  };
  root.CgFormat = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
